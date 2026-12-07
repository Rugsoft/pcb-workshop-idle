import {
  BALANCE_CONSTANTS,
  ORDERS,
  PRESTIGE_UPGRADES,
  RESEARCH_NODES,
  STAGES,
  STATIONS,
  UPGRADES,
} from '../data/balance';
import { D, Decimal } from './decimal';
import type {
  DerivedStats,
  EffectDef,
  EffectKind,
  GameState,
  PrestigeUpgradeDef,
  ResearchDef,
  StationDef,
  UpgradeDef,
} from './types';

/** Permanent production bonus granted by each banked patent (before patent upgrades). */
const PATENT_BONUS_PER_PATENT = 0.05;

const STATION_BY_ID = new Map<string, StationDef>(
  STATIONS.map((station): [string, StationDef] => [station.id, station]),
);
const UPGRADE_BY_ID = new Map<string, UpgradeDef>(
  UPGRADES.map((upgrade): [string, UpgradeDef] => [upgrade.id, upgrade]),
);
const RESEARCH_BY_ID = new Map<string, ResearchDef>(
  RESEARCH_NODES.map((node): [string, ResearchDef] => [node.id, node]),
);
const PRESTIGE_UPGRADE_BY_ID = new Map<string, PrestigeUpgradeDef>(
  PRESTIGE_UPGRADES.map((upgrade): [string, PrestigeUpgradeDef] => [upgrade.id, upgrade]),
);

export function getStationDef(stationId: string): StationDef | undefined {
  return STATION_BY_ID.get(stationId);
}

export function getUpgradeDef(upgradeId: string): UpgradeDef | undefined {
  return UPGRADE_BY_ID.get(upgradeId);
}

export function getResearchDef(researchId: string): ResearchDef | undefined {
  return RESEARCH_BY_ID.get(researchId);
}

export function getPrestigeUpgradeDef(upgradeId: string): PrestigeUpgradeDef | undefined {
  return PRESTIGE_UPGRADE_BY_ID.get(upgradeId);
}

function sanitizeUnits(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

/**
 * Cost of the next unit: `baseCost * costGrowth^owned`.
 * Unknown station ids are priced at the Decimal ceiling so they are never affordable.
 */
export function getStationCost(stationId: string, owned: number): Decimal {
  const station = getStationDef(stationId);
  if (!station) return Decimal.MAX_VALUE;
  return station.baseCost.mul(Decimal.pow(station.costGrowth, sanitizeUnits(owned)));
}

/** Visits every effect granted by purchased upgrades, research and prestige upgrades. */
function forEachOwnedEffect(
  state: GameState,
  visit: (effect: EffectDef, targetStationId?: string) => void,
): void {
  for (const upgradeId of state.upgrades) {
    const upgrade = getUpgradeDef(upgradeId);
    if (upgrade) visit(upgrade.effect, upgrade.targetStationId);
  }
  for (const researchId of state.research) {
    const research = getResearchDef(researchId);
    if (research?.effect) visit(research.effect);
  }
  for (const upgradeId of state.prestigeUpgrades) {
    const prestigeUpgrade = getPrestigeUpgradeDef(upgradeId);
    if (prestigeUpgrade) visit(prestigeUpgrade.effect);
  }
}

function productForKind(state: GameState, kind: EffectKind): Decimal {
  let product = D(1);
  forEachOwnedEffect(state, (effect) => {
    if (effect.kind === kind) product = product.mul(effect.value);
  });
  return product;
}

/** Total patents ever earned: the current wallet plus everything spent on meta upgrades. */
function computeTotalPatents(state: GameState): Decimal {
  let total = state.patents;
  for (const upgradeId of state.prestigeUpgrades) {
    const upgrade = getPrestigeUpgradeDef(upgradeId);
    if (upgrade) total = total.add(upgrade.costPatents);
  }
  return total;
}

/** Money granted at the start of a fresh run by prestige meta upgrades. */
export function computeStartingMoney(state: GameState): Decimal {
  let money = D(0);
  forEachOwnedEffect(state, (effect) => {
    if (effect.kind === 'starting_money') money = money.add(effect.value);
  });
  return money;
}

function computeThermalLoad(state: GameState): number {
  let load = Number.isFinite(state.clickHeat) ? Math.max(0, state.clickHeat) : 0;
  for (const station of STATIONS) {
    const owned = sanitizeUnits(state.stations[station.id]);
    if (owned > 0) load += station.thermalLoad * owned;
  }
  return load;
}

function computeCoolingCapacity(state: GameState): number {
  const stage = STAGES.find((candidate) => candidate.id === state.stage);
  let capacity = BALANCE_CONSTANTS.BASE_COOLING_CAPACITY + (stage?.coolingBonus ?? 0);
  forEachOwnedEffect(state, (effect) => {
    if (effect.kind === 'cooling') capacity += effect.value;
  });
  return capacity;
}

/**
 * Passive stability: full yield while load fits cooling, then a smooth falloff
 * clamped to the 50% safe floor. Never returns NaN.
 */
export function computeStability(state: GameState): {
  stability: number;
  thermalLoad: number;
  coolingCapacity: number;
} {
  const rawLoad = computeThermalLoad(state);
  const rawCooling = computeCoolingCapacity(state);
  const thermalLoad = Number.isFinite(rawLoad) ? Math.max(0, rawLoad) : 0;
  const coolingCapacity = Number.isFinite(rawCooling) ? Math.max(0, rawCooling) : 0;

  if (thermalLoad <= coolingCapacity) {
    return { stability: BALANCE_CONSTANTS.MAX_STABILITY, thermalLoad, coolingCapacity };
  }

  const overload = thermalLoad - coolingCapacity;
  const denominator = overload + coolingCapacity * 1.5;
  const rawStability = denominator > 0 ? 1 - overload / denominator : 0;
  const stability = Math.min(
    BALANCE_CONSTANTS.MAX_STABILITY,
    Math.max(BALANCE_CONSTANTS.MIN_STABILITY, rawStability),
  );
  return { stability, thermalLoad, coolingCapacity };
}

export function computeDerivedStats(state: GameState): DerivedStats {
  const { stability, thermalLoad, coolingCapacity } = computeStability(state);

  let clickMultiplier = 1;
  let globalStationMultiplier = 1;
  let boardValueMultiplier = 1;
  let rdMultiplier = 1;
  let patentEffectMultiplier = 1;
  const stationMultipliers = new Map<string, number>();

  forEachOwnedEffect(state, (effect, targetStationId) => {
    switch (effect.kind) {
      case 'click_multiplier':
        clickMultiplier *= effect.value;
        break;
      case 'station_multiplier':
        if (targetStationId) {
          stationMultipliers.set(
            targetStationId,
            (stationMultipliers.get(targetStationId) ?? 1) * effect.value,
          );
        } else {
          globalStationMultiplier *= effect.value;
        }
        break;
      case 'board_value_multiplier':
        boardValueMultiplier *= effect.value;
        break;
      case 'rd_multiplier':
        rdMultiplier *= effect.value;
        break;
      case 'patent_multiplier':
        patentEffectMultiplier *= effect.value;
        break;
      case 'cooling':
      case 'auto_claim':
      case 'starting_money':
        // Cooling feeds computeStability; the rest are run-reset or tick hooks.
        break;
    }
  });

  const patentMultiplier = D(1)
    .add(computeTotalPatents(state).mul(PATENT_BONUS_PER_PATENT))
    .mul(patentEffectMultiplier);

  let rawBoardsPerSecond = D(0);
  let rdPerSecond = D(0);
  for (const station of STATIONS) {
    const owned = sanitizeUnits(state.stations[station.id]);
    if (owned <= 0 || station.stage > state.stage) continue;

    const localMultiplier = stationMultipliers.get(station.id) ?? 1;
    const multiplier = D(globalStationMultiplier * localMultiplier);
    rawBoardsPerSecond = rawBoardsPerSecond.add(station.boardsPerSecond.mul(owned).mul(multiplier));

    if (state.stage >= 2) {
      rdPerSecond = rdPerSecond.add(station.rdPerSecond.mul(owned));
    }
  }

  rawBoardsPerSecond = rawBoardsPerSecond.mul(patentMultiplier);
  rdPerSecond = rdPerSecond.mul(rdMultiplier).mul(patentMultiplier);

  const stage = STAGES.find((candidate) => candidate.id === state.stage);
  const boardsPerClick = D(BALANCE_CONSTANTS.BASE_CLICK_BOARDS)
    .mul(clickMultiplier)
    .mul(patentMultiplier);
  const boardUnitValue = D(BALANCE_CONSTANTS.BASE_BOARD_VALUE)
    .mul(stage?.boardValueMultiplier ?? 1)
    .mul(boardValueMultiplier);
  const effectiveBoardsPerSecond = rawBoardsPerSecond.mul(stability);

  return {
    boardsPerClick,
    rawBoardsPerSecond,
    effectiveBoardsPerSecond,
    boardUnitValue,
    moneyPerSecond: effectiveBoardsPerSecond.mul(boardUnitValue),
    rdPerSecond,
    stability,
    thermalLoad,
    coolingCapacity,
    patentMultiplier,
  };
}

/** Patents earned by resetting now, scaled by lifetime boards and patent upgrades. */
export function computePendingPatents(state: GameState): Decimal {
  const lifetime = state.lifetimeBoards;
  if (!Number.isFinite(lifetime.mantissa) || !Number.isFinite(lifetime.exponent)) return D(0);

  const threshold = D(BALANCE_CONSTANTS.PRESTIGE_UNLOCK_LIFETIME_BOARDS);
  if (lifetime.lt(threshold)) return D(0);

  return lifetime.div(threshold).sqrt().floor().mul(productForKind(state, 'patent_multiplier'));
}

/** The active contract can be claimed once it is filled and the bench is stable enough. */
export function canClaimActiveOrder(state: GameState): boolean {
  const order = ORDERS[state.activeOrder.orderIndex];
  if (!order) return false;

  const { stability } = computeStability(state);
  return state.activeOrder.produced.gte(order.targetBoards) && stability >= order.minStability;
}

/** Prestige requires the stage 3 milestone and at least one whole pending patent. */
export function canTriggerPrestige(state: GameState): boolean {
  return state.stage >= 3 && computePendingPatents(state).gte(1);
}
