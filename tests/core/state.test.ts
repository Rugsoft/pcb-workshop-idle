import { describe, expect, it } from 'vitest';
import { D } from '../../src/core/decimal';
import { computeDerivedStats, getStationCost } from '../../src/core/formulas';
import { createInitialState, dispatchAction, tick } from '../../src/core/state';
import type { GameState } from '../../src/core/types';
import { BALANCE_CONSTANTS, UPGRADES } from '../../src/data/balance';

function stateWith(overrides: Partial<GameState>): GameState {
  return { ...createInitialState(0), ...overrides };
}

describe('CLICK_SOLDER', () => {
  it('adds boards, auto-sells them into money and tracks order progress', () => {
    const state = stateWith({});
    const derived = computeDerivedStats(state);

    const next = dispatchAction(state, { type: 'CLICK_SOLDER' });

    expect(next).not.toBe(state);
    expect(next.boardsThisRun.eq(derived.boardsPerClick)).toBe(true);
    expect(next.lifetimeBoards.eq(derived.boardsPerClick)).toBe(true);
    expect(next.activeOrder.produced.eq(derived.boardsPerClick)).toBe(true);
    expect(next.money.eq(derived.boardsPerClick.mul(derived.boardUnitValue))).toBe(true);
    expect(next.clickHeat).toBeCloseTo(BALANCE_CONSTANTS.CLICK_HEAT_PER_CLICK, 10);
  });

  it('keeps burst-click heat bounded', () => {
    let state = stateWith({});
    for (let click = 0; click < 2000; click += 1) {
      state = dispatchAction(state, { type: 'CLICK_SOLDER' });
    }
    expect(state.clickHeat).toBe(BALANCE_CONSTANTS.MAX_CLICK_HEAT);
  });
});

describe('BUY_STATION', () => {
  it('is a strict no-op below cost and succeeds at exact cost', () => {
    const cost = getStationCost('component_tray', 0);
    const poor = stateWith({ money: cost.sub(1) });
    expect(dispatchAction(poor, { type: 'BUY_STATION', stationId: 'component_tray' })).toBe(poor);

    const exact = stateWith({ money: cost });
    const bought = dispatchAction(exact, { type: 'BUY_STATION', stationId: 'component_tray' });
    expect(bought).not.toBe(exact);
    expect(bought.money.eq(0)).toBe(true);
    expect(bought.stations['component_tray']).toBe(1);
  });

  it('rejects unknown stations and stations locked behind a later stage', () => {
    const rich = stateWith({ money: D(1_000_000_000) });
    expect(dispatchAction(rich, { type: 'BUY_STATION', stationId: 'nope' })).toBe(rich);
    expect(dispatchAction(rich, { type: 'BUY_STATION', stationId: 'pcb_etch_tank' })).toBe(rich);
  });
});

describe('BUY_UPGRADE', () => {
  it('rejects locked-stage, unaffordable, duplicate and unknown upgrades as strict no-ops', () => {
    const toolkit = UPGRADES.find((upgrade) => upgrade.id === 'workshop_toolkit');
    if (!toolkit) throw new Error('missing workshop toolkit');

    const rich = stateWith({ money: D(1_000_000) });
    expect(dispatchAction(rich, { type: 'BUY_UPGRADE', upgradeId: 'magnifier_lamp' })).toBe(rich);

    const poor = stateWith({ money: toolkit.cost.sub(1) });
    expect(dispatchAction(poor, { type: 'BUY_UPGRADE', upgradeId: 'workshop_toolkit' })).toBe(poor);

    const owned = stateWith({ money: D(1_000_000), upgrades: ['workshop_toolkit'] });
    expect(dispatchAction(owned, { type: 'BUY_UPGRADE', upgradeId: 'workshop_toolkit' })).toBe(owned);

    expect(dispatchAction(rich, { type: 'BUY_UPGRADE', upgradeId: 'nope' })).toBe(rich);
  });

  it('buys an affordable upgrade exactly once', () => {
    const toolkit = UPGRADES.find((upgrade) => upgrade.id === 'workshop_toolkit');
    if (!toolkit) throw new Error('missing workshop toolkit');

    const state = stateWith({ money: toolkit.cost });
    const next = dispatchAction(state, { type: 'BUY_UPGRADE', upgradeId: 'workshop_toolkit' });
    expect(next.money.eq(0)).toBe(true);
    expect(next.upgrades).toEqual(['workshop_toolkit']);
  });
});

describe('UPDATE_SETTINGS', () => {
  it('clamps volume and skips no-op patches', () => {
    const state = stateWith({});
    const loud = dispatchAction(state, { type: 'UPDATE_SETTINGS', settings: { volume: 2 } });
    expect(loud.settings.volume).toBe(1);

    const quiet = dispatchAction(state, { type: 'UPDATE_SETTINGS', settings: { muted: true } });
    expect(quiet.settings.muted).toBe(true);
    expect(dispatchAction(state, { type: 'UPDATE_SETTINGS', settings: {} })).toBe(state);
  });
});

describe('tick', () => {
  it('ignores zero and negative time steps', () => {
    const state = stateWith({ stations: { component_tray: 1 } });
    expect(tick(state, 0)).toBe(state);
    expect(tick(state, -5)).toBe(state);
  });

  it('decays click heat smoothly back to zero', () => {
    const state = stateWith({ clickHeat: 1 });
    const cooled = tick(state, 1);
    expect(cooled.clickHeat).toBeCloseTo(1 - BALANCE_CONSTANTS.CLICK_HEAT_DECAY_PER_SEC, 10);

    const settled = tick(cooled, 10);
    expect(settled.clickHeat).toBe(0);
  });

  it('produces boards, auto-sells them, credits R&D and advances the contract', () => {
    const state = stateWith({ stage: 2, stations: { component_tray: 2, bench_oscilloscope: 1 } });
    const derived = computeDerivedStats(state);

    const next = tick(state, 10);
    const expectedBoards = derived.effectiveBoardsPerSecond.mul(10);
    expect(next.boardsThisRun.eq(expectedBoards)).toBe(true);
    expect(next.lifetimeBoards.eq(expectedBoards)).toBe(true);
    expect(next.activeOrder.produced.eq(expectedBoards)).toBe(true);
    expect(next.money.eq(expectedBoards.mul(derived.boardUnitValue))).toBe(true);
    expect(next.rdPoints.gt(0)).toBe(true);
    expect(next.rdPoints.eq(derived.rdPerSecond.mul(10))).toBe(true);
  });

  it('does not generate R&D points before stage 2', () => {
    const state = stateWith({ stations: { component_tray: 2 } });
    expect(tick(state, 10).rdPoints.eq(0)).toBe(true);
  });
});
