import { describe, expect, it } from 'vitest';
import { computeDerivedStats, computeStability, getStationCost } from '../../src/core/formulas';
import { createInitialState } from '../../src/core/state';
import type { GameState } from '../../src/core/types';
import { BALANCE_CONSTANTS, STATIONS } from '../../src/data/balance';

function stateWith(overrides: Partial<GameState>): GameState {
  return { ...createInitialState(0), ...overrides };
}

describe('station costs', () => {
  it('starts at the base cost and scales exponentially per owned unit', () => {
    const tray = STATIONS.find((station) => station.id === 'component_tray');
    if (!tray) throw new Error('missing component tray');

    const base = getStationCost('component_tray', 0);
    expect(base.eq(tray.baseCost)).toBe(true);

    const first = getStationCost('component_tray', 1);
    expect(first.div(base).toNumber()).toBeCloseTo(tray.costGrowth, 6);

    const earlier = getStationCost('component_tray', 9);
    const later = getStationCost('component_tray', 10);
    expect(later.div(earlier).toNumber()).toBeCloseTo(tray.costGrowth, 6);
  });

  it('keeps growing past number range without losing finiteness', () => {
    const huge = getStationCost('reflow_oven', 10_000);
    expect(Number.isFinite(huge.mantissa)).toBe(true);
    expect(huge.exponent).toBeGreaterThan(100);
  });
});

describe('thermal stability', () => {
  it('returns full stability when the thermal load fits the cooling capacity', () => {
    const idle = computeStability(stateWith({}));
    expect(idle.stability).toBe(BALANCE_CONSTANTS.MAX_STABILITY);

    const atCapacity = computeStability(stateWith({ clickHeat: BALANCE_CONSTANTS.BASE_COOLING_CAPACITY }));
    expect(atCapacity.thermalLoad).toBe(BALANCE_CONSTANTS.BASE_COOLING_CAPACITY);
    expect(atCapacity.stability).toBe(1);
  });

  it('clamps extreme station counts and click heat to the 0.50 floor without NaN', () => {
    const extreme = computeStability(stateWith({ stations: { breadboard_jig: 10_000 }, clickHeat: 999 }));
    expect(extreme.stability).toBe(BALANCE_CONSTANTS.MIN_STABILITY);
    expect(Number.isNaN(extreme.stability)).toBe(false);
    expect(extreme.thermalLoad).toBeGreaterThan(extreme.coolingCapacity);
  });

  it('raises cooling capacity and recovers stability with QA upgrades', () => {
    const strained = stateWith({ stations: { dual_iron_rig: 40 } });
    const before = computeStability(strained);
    expect(before.stability).toBeLessThan(BALANCE_CONSTANTS.MAX_STABILITY);
    expect(before.stability).toBeGreaterThanOrEqual(BALANCE_CONSTANTS.MIN_STABILITY);

    const cooled = computeStability({ ...strained, upgrades: ['heatsink_pack'] });
    expect(cooled.coolingCapacity).toBeGreaterThan(before.coolingCapacity);
    expect(cooled.stability).toBe(BALANCE_CONSTANTS.MAX_STABILITY);
  });
});

describe('derived stats', () => {
  it('combines stage value, stability and station output consistently', () => {
    const stageOne = computeDerivedStats(stateWith({ stations: { component_tray: 2 } }));
    expect(stageOne.effectiveBoardsPerSecond.eq(stageOne.rawBoardsPerSecond.mul(stageOne.stability))).toBe(true);
    expect(stageOne.moneyPerSecond.eq(stageOne.effectiveBoardsPerSecond.mul(stageOne.boardUnitValue))).toBe(true);

    const stageTwo = computeDerivedStats(stateWith({ stage: 2, stations: { component_tray: 2 } }));
    expect(stageTwo.boardUnitValue.gt(stageOne.boardUnitValue)).toBe(true);
  });
});
