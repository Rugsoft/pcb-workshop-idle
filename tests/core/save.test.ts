import { describe, expect, it } from 'vitest';
import { D, Decimal } from '../../src/core/decimal';
import { computeDerivedStats } from '../../src/core/formulas';
import {
  CURRENT_SAVE_VERSION,
  applyOfflineProgress,
  decodeSaveBase64,
  deserializeSave,
  encodeSaveBase64,
  migrateSave,
  serializeState,
} from '../../src/core/save';
import { createInitialState } from '../../src/core/state';
import type { GameState } from '../../src/core/types';
import { BALANCE_CONSTANTS } from '../../src/data/balance';

function stateWith(overrides: Partial<GameState>): GameState {
  return { ...createInitialState(0), ...overrides };
}

describe('save serialization', () => {
  it('preserves exact Decimals, progress, contracts, settings and timestamp', () => {
    const state = stateWith({
      money: D(3.2e8).mul(Decimal.pow(1.36, 120)).mul(1.2345678901234),
      lifetimeBoards: D(3_500_000),
      boardsThisRun: D(1234.5678),
      rdPoints: D(87.5),
      patents: D(3),
      stage: 2,
      stations: { component_tray: 7, bench_oscilloscope: 2 },
      upgrades: ['solder_tips'],
      research: ['unlock_stage_2'],
      prestigeUpgrades: ['auto_claim_orders'],
      activeOrder: { orderIndex: 3, produced: D(4321) },
      prestigeCount: 1,
      clickHeat: 12.5,
      settings: { muted: true, volume: 0.35 },
    });

    const serialized = serializeState(state, 777_000);
    expect(serialized.schemaVersion).toBe(CURRENT_SAVE_VERSION);

    const result = deserializeSave(JSON.stringify(serialized));
    if (!result.ok) throw new Error(`expected a valid save, got ${result.reason}`);

    const restored = result.state;
    expect(restored.money.eq(state.money)).toBe(true);
    expect(restored.lifetimeBoards.eq(state.lifetimeBoards)).toBe(true);
    expect(restored.boardsThisRun.eq(state.boardsThisRun)).toBe(true);
    expect(restored.rdPoints.eq(state.rdPoints)).toBe(true);
    expect(restored.patents.eq(state.patents)).toBe(true);
    expect(restored.stage).toBe(state.stage);
    expect(restored.stations).toEqual(state.stations);
    expect(restored.upgrades).toEqual(state.upgrades);
    expect(restored.research).toEqual(state.research);
    expect(restored.prestigeUpgrades).toEqual(state.prestigeUpgrades);
    expect(restored.activeOrder.orderIndex).toBe(state.activeOrder.orderIndex);
    expect(restored.activeOrder.produced.eq(state.activeOrder.produced)).toBe(true);
    expect(restored.prestigeCount).toBe(state.prestigeCount);
    expect(restored.clickHeat).toBe(state.clickHeat);
    expect(restored.settings).toEqual(state.settings);
    expect(restored.lastSavedAt).toBe(777_000);
  });

  it('rejects future and unmigratable schema versions', () => {
    const future = { ...serializeState(createInitialState(0), 0), schemaVersion: CURRENT_SAVE_VERSION + 1 };
    expect(deserializeSave(JSON.stringify(future))).toEqual({
      ok: false,
      reason: 'unsupported_version',
    });
    expect(migrateSave(future)).toEqual({ ok: false, reason: 'unsupported_version' });
    expect(migrateSave({ schemaVersion: 0 })).toEqual({ ok: false, reason: 'unsupported_version' });
  });

  it('never throws on corrupt or malformed input', () => {
    expect(deserializeSave('')).toEqual({ ok: false, reason: 'invalid_json' });
    expect(deserializeSave('{')).toEqual({ ok: false, reason: 'invalid_json' });
    expect(deserializeSave('null')).toEqual({ ok: false, reason: 'invalid_schema' });
    expect(deserializeSave('42')).toEqual({ ok: false, reason: 'invalid_schema' });
    expect(deserializeSave('[]')).toEqual({ ok: false, reason: 'invalid_schema' });
    expect(deserializeSave('{"schemaVersion":1}')).toEqual({ ok: false, reason: 'invalid_schema' });
  });

  it('rejects negative, non-finite and out-of-range fields', () => {
    const base = serializeState(createInitialState(0), 0);

    expect(deserializeSave(JSON.stringify({ ...base, money: '-5' }))).toEqual({
      ok: false,
      reason: 'invalid_schema',
    });
    expect(deserializeSave(JSON.stringify({ ...base, money: 'NaN' }))).toEqual({
      ok: false,
      reason: 'invalid_schema',
    });
    expect(deserializeSave(JSON.stringify({ ...base, clickHeat: -1 }))).toEqual({
      ok: false,
      reason: 'invalid_schema',
    });
    expect(deserializeSave(JSON.stringify({ ...base, stage: 9 }))).toEqual({
      ok: false,
      reason: 'invalid_schema',
    });
    expect(
      deserializeSave(JSON.stringify({ ...base, stations: { component_tray: -2 } })),
    ).toEqual({ ok: false, reason: 'invalid_schema' });
    expect(
      deserializeSave(JSON.stringify({ ...base, settings: { muted: false, volume: 3 } })),
    ).toEqual({ ok: false, reason: 'invalid_schema' });
  });

  it('roundtrips through base64 and rejects garbage', () => {
    const state = stateWith({ money: D(987.25), stage: 3, upgrades: ['solder_tips'] });
    const encoded = encodeSaveBase64(state, 5000);
    expect(encoded).toMatch(/^[A-Za-z0-9+/]+=*$/);

    const decoded = decodeSaveBase64(encoded);
    if (!decoded.ok) throw new Error(`expected a valid save, got ${decoded.reason}`);
    expect(decoded.state.money.eq(state.money)).toBe(true);
    expect(decoded.state.stage).toBe(3);
    expect(decoded.state.lastSavedAt).toBe(5000);

    expect(decodeSaveBase64('%%%')).toEqual({ ok: false, reason: 'invalid_json' });
    expect(decodeSaveBase64('')).toEqual({ ok: false, reason: 'invalid_json' });
    expect(decodeSaveBase64('aGVsbG8=')).toEqual({ ok: false, reason: 'invalid_json' });
  });
});

describe('applyOfflineProgress', () => {
  it('ignores clock rollback and leaves balances untouched', () => {
    const state = stateWith({ money: D(100), lastSavedAt: 1_000_000, clickHeat: 5 });
    const { state: next, summary } = applyOfflineProgress(state, 940_000);

    expect(summary.elapsedSeconds).toBe(0);
    expect(summary.wasCapped).toBe(false);
    expect(next.money.eq(100)).toBe(true);
    expect(next.clickHeat).toBe(5);
    expect(next.lastSavedAt).toBe(1_000_000);
  });

  it('clamps a ten-hour gap to four hours with deterministic gains', () => {
    const state = stateWith({
      stage: 2,
      stations: { breadboard_jig: 2, bench_oscilloscope: 1 },
      lastSavedAt: 0,
    });
    const derived = computeDerivedStats(state);
    const { state: next, summary } = applyOfflineProgress(state, 10 * 60 * 60 * 1000);

    expect(summary.elapsedSeconds).toBe(BALANCE_CONSTANTS.MAX_OFFLINE_SECONDS);
    expect(summary.wasCapped).toBe(true);

    const expectedBoards = derived.effectiveBoardsPerSecond.mul(
      BALANCE_CONSTANTS.MAX_OFFLINE_SECONDS,
    );
    expect(summary.boardsSold.eq(expectedBoards)).toBe(true);
    expect(summary.moneyEarned.eq(expectedBoards.mul(derived.boardUnitValue))).toBe(true);
    expect(summary.rdEarned.eq(derived.rdPerSecond.mul(BALANCE_CONSTANTS.MAX_OFFLINE_SECONDS))).toBe(
      true,
    );
    expect(next.boardsThisRun.eq(expectedBoards)).toBe(true);
    expect(next.money.eq(expectedBoards.mul(derived.boardUnitValue))).toBe(true);
    expect(next.clickHeat).toBe(0);
    expect(next.lastSavedAt).toBe(10 * 60 * 60 * 1000);
  });

  it('applies a five-minute gap without capping', () => {
    const state = stateWith({ stage: 2, stations: { bench_oscilloscope: 1 }, lastSavedAt: 0 });
    const derived = computeDerivedStats(state);
    const { state: next, summary } = applyOfflineProgress(state, 300_000);

    expect(summary.elapsedSeconds).toBe(300);
    expect(summary.wasCapped).toBe(false);

    const expectedBoards = derived.effectiveBoardsPerSecond.mul(300);
    expect(next.boardsThisRun.eq(expectedBoards)).toBe(true);
    expect(next.money.eq(expectedBoards.mul(derived.boardUnitValue))).toBe(true);
  });
});
