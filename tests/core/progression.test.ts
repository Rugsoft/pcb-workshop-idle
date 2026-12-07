import { describe, expect, it } from 'vitest';
import { D, Decimal } from '../../src/core/decimal';
import {
  canClaimActiveOrder,
  canTriggerPrestige,
  computeDerivedStats,
  computePendingPatents,
  getStationCost,
} from '../../src/core/formulas';
import { createInitialState, dispatchAction, tick } from '../../src/core/state';
import type { GameState } from '../../src/core/types';
import {
  ORDERS,
  PRESTIGE_UPGRADES,
  RESEARCH_NODES,
  STATIONS,
  UPGRADES,
} from '../../src/data/balance';

function stateWith(overrides: Partial<GameState>): GameState {
  return { ...createInitialState(0), ...overrides };
}

describe('BUY_RESEARCH', () => {
  it('spends money on the stage 2 gateway and advances the stage', () => {
    const gateway = RESEARCH_NODES.find((node) => node.id === 'unlock_stage_2');
    if (!gateway) throw new Error('missing stage 2 gateway research');

    const state = stateWith({ money: gateway.cost });
    const next = dispatchAction(state, { type: 'BUY_RESEARCH', researchId: 'unlock_stage_2' });

    expect(next.money.eq(0)).toBe(true);
    expect(next.stage).toBe(2);
    expect(next.research).toEqual(['unlock_stage_2']);
  });

  it('spends R&D points and unlocks stage 3', () => {
    const stageThree = RESEARCH_NODES.find((node) => node.id === 'unlock_stage_3');
    if (!stageThree) throw new Error('missing stage 3 research');

    const state = stateWith({
      stage: 2,
      rdPoints: stageThree.cost,
      research: ['unlock_stage_2', 'oscilloscope_analytics'],
    });
    const next = dispatchAction(state, { type: 'BUY_RESEARCH', researchId: 'unlock_stage_3' });

    expect(next.rdPoints.eq(0)).toBe(true);
    expect(next.stage).toBe(3);
  });

  it('is a strict no-op without funds, prerequisites or new work', () => {
    const gateway = RESEARCH_NODES.find((node) => node.id === 'unlock_stage_2');
    const transistor = RESEARCH_NODES.find((node) => node.id === 'transistor_mini');
    if (!gateway || !transistor) throw new Error('missing research definitions');

    const poor = stateWith({ money: gateway.cost.sub(1) });
    expect(dispatchAction(poor, { type: 'BUY_RESEARCH', researchId: 'unlock_stage_2' })).toBe(poor);

    const noPrerequisites = stateWith({ rdPoints: transistor.cost });
    expect(
      dispatchAction(noPrerequisites, { type: 'BUY_RESEARCH', researchId: 'transistor_mini' }),
    ).toBe(noPrerequisites);

    const poorRd = stateWith({
      stage: 2,
      rdPoints: transistor.cost.sub(1),
      research: ['unlock_stage_2'],
    });
    expect(dispatchAction(poorRd, { type: 'BUY_RESEARCH', researchId: 'transistor_mini' })).toBe(
      poorRd,
    );

    const completed = stateWith({ stage: 2, money: D(1), research: ['unlock_stage_2'] });
    expect(dispatchAction(completed, { type: 'BUY_RESEARCH', researchId: 'unlock_stage_2' })).toBe(
      completed,
    );

    const unknown = stateWith({ money: D(1_000_000), rdPoints: D(1_000_000), stage: 3 });
    expect(dispatchAction(unknown, { type: 'BUY_RESEARCH', researchId: 'nope' })).toBe(unknown);
  });
});

describe('CLAIM_ORDER', () => {
  const firstOrder = ORDERS[0];

  it('rejects incomplete contracts and unstable workshops as strict no-ops', () => {
    if (!firstOrder) throw new Error('missing first order');

    const incomplete = stateWith({
      activeOrder: { orderIndex: 0, produced: firstOrder.targetBoards.sub(1) },
    });
    expect(canClaimActiveOrder(incomplete)).toBe(false);
    expect(dispatchAction(incomplete, { type: 'CLAIM_ORDER' })).toBe(incomplete);

    const unstable = stateWith({
      activeOrder: { orderIndex: 0, produced: firstOrder.targetBoards },
      clickHeat: 999,
    });
    expect(canClaimActiveOrder(unstable)).toBe(false);
    expect(dispatchAction(unstable, { type: 'CLAIM_ORDER' })).toBe(unstable);
  });

  it('awards money and R&D, then advances to the next contract', () => {
    if (!firstOrder) throw new Error('missing first order');

    const state = stateWith({ activeOrder: { orderIndex: 0, produced: firstOrder.targetBoards } });
    expect(canClaimActiveOrder(state)).toBe(true);

    const next = dispatchAction(state, { type: 'CLAIM_ORDER' });
    expect(next.money.eq(firstOrder.rewardMoney)).toBe(true);
    expect(next.rdPoints.eq(firstOrder.rewardRd)).toBe(true);
    expect(next.activeOrder.orderIndex).toBe(1);
    expect(next.activeOrder.produced.eq(0)).toBe(true);
  });

  it('rejects claims once every contract is done', () => {
    const finished = stateWith({
      activeOrder: { orderIndex: ORDERS.length, produced: D(0) },
    });
    expect(canClaimActiveOrder(finished)).toBe(false);
    expect(dispatchAction(finished, { type: 'CLAIM_ORDER' })).toBe(finished);
  });
});

describe('TRIGGER_PRESTIGE', () => {
  it('rejects prestige before stage 3 or without pending patents', () => {
    const early = stateWith({ stations: { component_tray: 2 } });
    expect(canTriggerPrestige(early)).toBe(false);
    expect(dispatchAction(early, { type: 'TRIGGER_PRESTIGE' })).toBe(early);

    const stage3WithoutPatents = stateWith({ stage: 3 });
    expect(canTriggerPrestige(stage3WithoutPatents)).toBe(false);
    expect(dispatchAction(stage3WithoutPatents, { type: 'TRIGGER_PRESTIGE' })).toBe(
      stage3WithoutPatents,
    );
  });

  it('awards patents, resets the run and preserves meta progression', () => {
    const state = stateWith({
      stage: 3,
      lifetimeBoards: D(4_000_000),
      money: D(123),
      boardsThisRun: D(999),
      rdPoints: D(50),
      stations: { component_tray: 3 },
      upgrades: ['workshop_toolkit'],
      research: ['unlock_stage_2'],
      prestigeUpgrades: ['starting_capital'],
      patents: D(1),
      settings: { muted: true, volume: 0.25 },
      activeOrder: { orderIndex: 2, produced: D(100) },
      clickHeat: 5,
    });
    expect(computePendingPatents(state).eq(2)).toBe(true);

    const next = dispatchAction(state, { type: 'TRIGGER_PRESTIGE' });

    expect(next.patents.eq(3)).toBe(true);
    expect(next.prestigeCount).toBe(1);
    expect(next.money.eq(5000)).toBe(true);
    expect(next.boardsThisRun.eq(0)).toBe(true);
    expect(next.rdPoints.eq(0)).toBe(true);
    expect(next.stage).toBe(1);
    expect(next.stations).toEqual({});
    expect(next.upgrades).toEqual([]);
    expect(next.research).toEqual([]);
    expect(next.activeOrder.orderIndex).toBe(0);
    expect(next.activeOrder.produced.eq(0)).toBe(true);
    expect(next.clickHeat).toBe(0);
    expect(next.lifetimeBoards.eq(4_000_000)).toBe(true);
    expect(next.prestigeUpgrades).toEqual(['starting_capital']);
    expect(next.settings).toEqual({ muted: true, volume: 0.25 });
  });
});

describe('BUY_PRESTIGE_UPGRADE', () => {
  it('spends patents and applies permanent run-2 multipliers', () => {
    const state = stateWith({ patents: D(4) });
    const next = dispatchAction(state, { type: 'BUY_PRESTIGE_UPGRADE', upgradeId: 'elite_stations' });
    expect(next.patents.eq(0)).toBe(true);
    expect(next.prestigeUpgrades).toEqual(['elite_stations']);

    const base = stateWith({ stations: { component_tray: 1 } });
    const boosted = computeDerivedStats({ ...base, prestigeUpgrades: ['elite_stations'] });
    expect(boosted.rawBoardsPerSecond.gt(computeDerivedStats(base).rawBoardsPerSecond)).toBe(true);
  });

  it('rejects unaffordable, duplicate and unknown upgrades as strict no-ops', () => {
    const poor = stateWith({ patents: D(3) });
    expect(
      dispatchAction(poor, { type: 'BUY_PRESTIGE_UPGRADE', upgradeId: 'elite_stations' }),
    ).toBe(poor);

    const duplicate = stateWith({ patents: D(10), prestigeUpgrades: ['elite_stations'] });
    expect(
      dispatchAction(duplicate, { type: 'BUY_PRESTIGE_UPGRADE', upgradeId: 'elite_stations' }),
    ).toBe(duplicate);

    const unknown = stateWith({ patents: D(10) });
    expect(dispatchAction(unknown, { type: 'BUY_PRESTIGE_UPGRADE', upgradeId: 'nope' })).toBe(
      unknown,
    );
  });
});

describe('auto_claim_orders', () => {
  it('claims eligible contracts during tick only when the prestige upgrade is owned', () => {
    const firstOrder = ORDERS[0];
    if (!firstOrder) throw new Error('missing first order');

    const state = stateWith({
      stations: { breadboard_jig: 8 },
      activeOrder: { orderIndex: 0, produced: firstOrder.targetBoards },
    });

    const idle = tick(state, 1);
    expect(idle.activeOrder.orderIndex).toBe(0);

    const automated = tick({ ...state, prestigeUpgrades: ['auto_claim_orders'] }, 1);
    expect(automated.activeOrder.orderIndex).toBe(1);
    expect(automated.money.gte(firstOrder.rewardMoney)).toBe(true);
    expect(automated.activeOrder.produced.eq(0)).toBe(true);
  });
});

const CLICKS_PER_SECOND = 2;
const MAX_SIMULATION_SECONDS = 7200;
const PURCHASE_PASSES_PER_SECOND = 8;
const MIN_ACTIVE_MINUTES = 30 * 60;
const MAX_ACTIVE_MINUTES = 60 * 60;

interface SimulationResult {
  state: GameState;
  stage2AtSeconds: number;
  prestigeAtSeconds: number;
}

function buyNextResearch(state: GameState): GameState {
  for (const node of RESEARCH_NODES) {
    if (state.research.includes(node.id)) continue;
    if (!node.requires.every((required) => state.research.includes(required))) continue;

    const affordable =
      node.currency === 'money' ? state.money.gte(node.cost) : state.rdPoints.gte(node.cost);
    if (!affordable) continue;

    return dispatchAction(state, { type: 'BUY_RESEARCH', researchId: node.id });
  }
  return state;
}

function buyCheapestUpgrade(state: GameState): GameState {
  let bestId: string | null = null;
  let bestCost: Decimal | null = null;

  for (const upgrade of UPGRADES) {
    if (state.upgrades.includes(upgrade.id)) continue;
    if (upgrade.stage > state.stage) continue;
    if (state.money.lt(upgrade.cost)) continue;
    if (bestCost === null || upgrade.cost.lt(bestCost)) {
      bestId = upgrade.id;
      bestCost = upgrade.cost;
    }
  }

  return bestId === null ? state : dispatchAction(state, { type: 'BUY_UPGRADE', upgradeId: bestId });
}

function buyCheapestStation(state: GameState): GameState {
  let bestId: string | null = null;
  let bestCost: Decimal | null = null;

  for (const station of STATIONS) {
    if (station.stage > state.stage) continue;
    const owned = state.stations[station.id] ?? 0;
    const cost = getStationCost(station.id, owned);
    if (state.money.lt(cost)) continue;
    if (bestCost === null || cost.lt(bestCost)) {
      bestId = station.id;
      bestCost = cost;
    }
  }

  return bestId === null ? state : dispatchAction(state, { type: 'BUY_STATION', stationId: bestId });
}

function spendGreedily(state: GameState): GameState {
  let current = state;
  for (let pass = 0; pass < PURCHASE_PASSES_PER_SECOND; pass += 1) {
    const before = current;
    current = buyNextResearch(current);
    current = buyCheapestUpgrade(current);
    current = buyCheapestStation(current);
    if (current === before) break;
  }
  return current;
}

function simulateActiveRun(initialState: GameState): SimulationResult {
  let state = initialState;
  let stage2AtSeconds = -1;

  for (let second = 1; second <= MAX_SIMULATION_SECONDS; second += 1) {
    for (let click = 0; click < CLICKS_PER_SECOND; click += 1) {
      state = dispatchAction(state, { type: 'CLICK_SOLDER' });
    }

    state = tick(state, 1);
    state = spendGreedily(state);

    if (state.stage >= 2 && stage2AtSeconds < 0) stage2AtSeconds = second;

    if (canClaimActiveOrder(state)) {
      state = dispatchAction(state, { type: 'CLAIM_ORDER' });
    }

    if (canTriggerPrestige(state)) {
      return {
        state: dispatchAction(state, { type: 'TRIGGER_PRESTIGE' }),
        stage2AtSeconds,
        prestigeAtSeconds: second,
      };
    }
  }

  return { state, stage2AtSeconds, prestigeAtSeconds: -1 };
}

function buyAffordablePrestigeUpgrades(state: GameState): GameState {
  let current = state;
  for (const upgrade of PRESTIGE_UPGRADES) {
    if (current.prestigeUpgrades.includes(upgrade.id)) continue;
    if (current.patents.lt(upgrade.costPatents)) continue;
    current = dispatchAction(current, {
      type: 'BUY_PRESTIGE_UPGRADE',
      upgradeId: upgrade.id,
    });
  }
  return current;
}

describe('headless pacing simulation', () => {
  it('reaches stage 3 and the first prestige within 30 to 60 active minutes', () => {
    const firstRun = simulateActiveRun(createInitialState(0));

    expect(firstRun.prestigeAtSeconds).toBeGreaterThanOrEqual(MIN_ACTIVE_MINUTES);
    expect(firstRun.prestigeAtSeconds).toBeLessThanOrEqual(MAX_ACTIVE_MINUTES);
  });

  it('reaches stage 2 strictly faster on the second run', () => {
    const firstRun = simulateActiveRun(createInitialState(0));
    expect(firstRun.prestigeAtSeconds).toBeGreaterThan(0);

    const prepared = buyAffordablePrestigeUpgrades(firstRun.state);
    expect(prepared.prestigeUpgrades.length).toBeGreaterThan(0);

    const secondRun = simulateActiveRun(prepared);
    expect(secondRun.stage2AtSeconds).toBeGreaterThan(0);
    expect(secondRun.stage2AtSeconds).toBeLessThan(firstRun.stage2AtSeconds);
  });
});
