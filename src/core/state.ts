import { BALANCE_CONSTANTS, ORDERS } from '../data/balance';
import { D } from './decimal';
import {
  canClaimActiveOrder,
  canTriggerPrestige,
  computeDerivedStats,
  computePendingPatents,
  computeStartingMoney,
  getPrestigeUpgradeDef,
  getResearchDef,
  getStationCost,
  getStationDef,
  getUpgradeDef,
} from './formulas';
import type { GameAction, GameSettings, GameState } from './types';

export function createInitialState(nowMs: number): GameState {
  return {
    money: D(0),
    lifetimeBoards: D(0),
    boardsThisRun: D(0),
    rdPoints: D(0),
    patents: D(0),
    stage: 1,
    stations: {},
    upgrades: [],
    research: [],
    prestigeUpgrades: [],
    activeOrder: { orderIndex: 0, produced: D(0) },
    prestigeCount: 0,
    clickHeat: 0,
    lastSavedAt: nowMs,
    settings: { muted: false, volume: 0.6 },
  };
}

function clickSolder(state: GameState): GameState {
  const derived = computeDerivedStats(state);
  const boards = derived.boardsPerClick;

  return {
    ...state,
    money: state.money.add(boards.mul(derived.boardUnitValue)),
    boardsThisRun: state.boardsThisRun.add(boards),
    lifetimeBoards: state.lifetimeBoards.add(boards),
    activeOrder: {
      ...state.activeOrder,
      produced: state.activeOrder.produced.add(boards),
    },
    clickHeat: Math.min(
      BALANCE_CONSTANTS.MAX_CLICK_HEAT,
      state.clickHeat + BALANCE_CONSTANTS.CLICK_HEAT_PER_CLICK,
    ),
  };
}

function buyStation(state: GameState, stationId: string): GameState {
  const station = getStationDef(stationId);
  if (!station || station.stage > state.stage) return state;

  const owned = state.stations[station.id] ?? 0;
  const cost = getStationCost(station.id, owned);
  if (state.money.lt(cost)) return state;

  return {
    ...state,
    money: state.money.sub(cost),
    stations: { ...state.stations, [station.id]: owned + 1 },
  };
}

function buyUpgrade(state: GameState, upgradeId: string): GameState {
  const upgrade = getUpgradeDef(upgradeId);
  if (!upgrade) return state;
  if (state.upgrades.includes(upgrade.id)) return state;
  if (upgrade.stage > state.stage) return state;
  if (state.money.lt(upgrade.cost)) return state;

  return {
    ...state,
    money: state.money.sub(upgrade.cost),
    upgrades: [...state.upgrades, upgrade.id],
  };
}

function buyResearch(state: GameState, researchId: string): GameState {
  const research = getResearchDef(researchId);
  if (!research) return state;
  if (state.research.includes(research.id)) return state;
  if (research.requires.some((required) => !state.research.includes(required))) return state;

  if (research.currency === 'money') {
    if (state.money.lt(research.cost)) return state;
  } else if (state.rdPoints.lt(research.cost)) {
    return state;
  }

  const nextStage =
    research.unlocksStage !== undefined && research.unlocksStage > state.stage
      ? research.unlocksStage
      : state.stage;

  return {
    ...state,
    money: research.currency === 'money' ? state.money.sub(research.cost) : state.money,
    rdPoints: research.currency === 'rd' ? state.rdPoints.sub(research.cost) : state.rdPoints,
    research: [...state.research, research.id],
    stage: nextStage,
  };
}

function claimOrder(state: GameState): GameState {
  if (!canClaimActiveOrder(state)) return state;

  const order = ORDERS[state.activeOrder.orderIndex];
  if (!order) return state;

  return {
    ...state,
    money: state.money.add(order.rewardMoney),
    rdPoints: state.rdPoints.add(order.rewardRd),
    activeOrder: { orderIndex: state.activeOrder.orderIndex + 1, produced: D(0) },
  };
}

function triggerPrestige(state: GameState): GameState {
  if (!canTriggerPrestige(state)) return state;

  return {
    ...state,
    money: computeStartingMoney(state),
    boardsThisRun: D(0),
    rdPoints: D(0),
    patents: state.patents.add(computePendingPatents(state)),
    stage: 1,
    stations: {},
    upgrades: [],
    research: [],
    activeOrder: { orderIndex: 0, produced: D(0) },
    prestigeCount: state.prestigeCount + 1,
    clickHeat: 0,
  };
}

function buyPrestigeUpgrade(state: GameState, upgradeId: string): GameState {
  const upgrade = getPrestigeUpgradeDef(upgradeId);
  if (!upgrade) return state;
  if (state.prestigeUpgrades.includes(upgrade.id)) return state;
  if (state.patents.lt(upgrade.costPatents)) return state;

  return {
    ...state,
    patents: state.patents.sub(upgrade.costPatents),
    prestigeUpgrades: [...state.prestigeUpgrades, upgrade.id],
  };
}

function updateSettings(state: GameState, patch: Partial<GameSettings>): GameState {
  const muted = patch.muted ?? state.settings.muted;
  const requestedVolume = patch.volume ?? state.settings.volume;
  const volume = Number.isFinite(requestedVolume)
    ? Math.min(1, Math.max(0, requestedVolume))
    : state.settings.volume;

  if (muted === state.settings.muted && volume === state.settings.volume) return state;
  return { ...state, settings: { ...state.settings, muted, volume } };
}

function hasAutoClaim(state: GameState): boolean {
  for (const upgradeId of state.prestigeUpgrades) {
    const upgrade = getPrestigeUpgradeDef(upgradeId);
    if (upgrade?.effect.kind === 'auto_claim') return true;
  }
  return false;
}

export function dispatchAction(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'CLICK_SOLDER':
      return clickSolder(state);
    case 'BUY_STATION':
      return buyStation(state, action.stationId);
    case 'BUY_UPGRADE':
      return buyUpgrade(state, action.upgradeId);
    case 'BUY_RESEARCH':
      return buyResearch(state, action.researchId);
    case 'CLAIM_ORDER':
      return claimOrder(state);
    case 'TRIGGER_PRESTIGE':
      return triggerPrestige(state);
    case 'BUY_PRESTIGE_UPGRADE':
      return buyPrestigeUpgrade(state, action.upgradeId);
    case 'UPDATE_SETTINGS':
      return updateSettings(state, action.settings);
  }
}

/**
 * Deterministic simulation step. Non-positive or non-finite steps are strict no-ops.
 * Boards produced by active stations auto-sell into money at the current unit value.
 */
export function tick(state: GameState, dtSeconds: number): GameState {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return state;

  const decayedHeat = Math.max(
    0,
    state.clickHeat - BALANCE_CONSTANTS.CLICK_HEAT_DECAY_PER_SEC * dtSeconds,
  );
  const cooled: GameState =
    decayedHeat === state.clickHeat ? state : { ...state, clickHeat: decayedHeat };

  const derived = computeDerivedStats(cooled);
  const boardsProduced = derived.effectiveBoardsPerSecond.mul(dtSeconds);
  const advanced: GameState = {
    ...cooled,
    money: cooled.money.add(boardsProduced.mul(derived.boardUnitValue)),
    boardsThisRun: cooled.boardsThisRun.add(boardsProduced),
    lifetimeBoards: cooled.lifetimeBoards.add(boardsProduced),
    rdPoints: cooled.rdPoints.add(derived.rdPerSecond.mul(dtSeconds)),
    activeOrder: {
      ...cooled.activeOrder,
      produced: cooled.activeOrder.produced.add(boardsProduced),
    },
  };

  return hasAutoClaim(advanced) ? claimOrder(advanced) : advanced;
}
