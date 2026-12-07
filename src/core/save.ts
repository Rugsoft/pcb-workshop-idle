import { BALANCE_CONSTANTS } from '../data/balance';
import { D, Decimal } from './decimal';
import { tick } from './state';
import type { GameState, OfflineSummary, SaveLoadResult, WorkshopStageId } from './types';

export const CURRENT_SAVE_VERSION = 1;

/** On-disk shape of a v1 save. Decimals are canonical strings for exact roundtrips. */
export interface SerializedSaveV1 {
  schemaVersion: number;
  money: string;
  lifetimeBoards: string;
  boardsThisRun: string;
  rdPoints: string;
  patents: string;
  stage: number;
  stations: Record<string, number>;
  upgrades: string[];
  research: string[];
  prestigeUpgrades: string[];
  activeOrder: { orderIndex: number; produced: string };
  prestigeCount: number;
  clickHeat: number;
  lastSavedAt: number;
  settings: { muted: boolean; volume: number };
}

type SaveMigration = (raw: Record<string, unknown>) => Record<string, unknown>;

/**
 * Sequential migrations keyed by the version they upgrade FROM.
 * Empty until a v2 schema exists; an unmigratable old save fails cleanly.
 */
const MIGRATIONS: Partial<Record<number, SaveMigration>> = {};

export function serializeState(state: GameState, nowMs: number): SerializedSaveV1 {
  return {
    schemaVersion: CURRENT_SAVE_VERSION,
    money: state.money.toString(),
    lifetimeBoards: state.lifetimeBoards.toString(),
    boardsThisRun: state.boardsThisRun.toString(),
    rdPoints: state.rdPoints.toString(),
    patents: state.patents.toString(),
    stage: state.stage,
    stations: { ...state.stations },
    upgrades: [...state.upgrades],
    research: [...state.research],
    prestigeUpgrades: [...state.prestigeUpgrades],
    activeOrder: {
      orderIndex: state.activeOrder.orderIndex,
      produced: state.activeOrder.produced.toString(),
    },
    prestigeCount: state.prestigeCount,
    clickHeat: state.clickHeat,
    lastSavedAt: nowMs,
    settings: { ...state.settings },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readDecimal(value: unknown): Decimal | null {
  if (typeof value !== 'string') return null;
  const decimal = D(value);
  if (!Number.isFinite(decimal.mantissa) || !Number.isFinite(decimal.exponent)) return null;
  if (decimal.lt(0)) return null;
  return decimal;
}

function readCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return null;
  return value;
}

function readNonNegativeNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return value;
}

function readStage(value: unknown): WorkshopStageId | null {
  return value === 1 || value === 2 || value === 3 ? value : null;
}

function readStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const items: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    items.push(item);
  }
  return items;
}

function parseState(raw: Record<string, unknown>): GameState | null {
  const money = readDecimal(raw['money']);
  const lifetimeBoards = readDecimal(raw['lifetimeBoards']);
  const boardsThisRun = readDecimal(raw['boardsThisRun']);
  const rdPoints = readDecimal(raw['rdPoints']);
  const patents = readDecimal(raw['patents']);
  const stage = readStage(raw['stage']);
  const upgrades = readStringArray(raw['upgrades']);
  const research = readStringArray(raw['research']);
  const prestigeUpgrades = readStringArray(raw['prestigeUpgrades']);
  const prestigeCount = readCount(raw['prestigeCount']);
  const clickHeat = readNonNegativeNumber(raw['clickHeat']);
  const lastSavedAt = readNonNegativeNumber(raw['lastSavedAt']);

  if (
    money === null ||
    lifetimeBoards === null ||
    boardsThisRun === null ||
    rdPoints === null ||
    patents === null ||
    stage === null ||
    upgrades === null ||
    research === null ||
    prestigeUpgrades === null ||
    prestigeCount === null ||
    clickHeat === null ||
    lastSavedAt === null
  ) {
    return null;
  }

  const stationsRaw = raw['stations'];
  if (!isRecord(stationsRaw)) return null;
  const stations: Record<string, number> = {};
  for (const [stationId, value] of Object.entries(stationsRaw)) {
    const owned = readCount(value);
    if (owned === null) return null;
    stations[stationId] = owned;
  }

  const orderRaw = raw['activeOrder'];
  if (!isRecord(orderRaw)) return null;
  const orderIndex = readCount(orderRaw['orderIndex']);
  const produced = readDecimal(orderRaw['produced']);
  if (orderIndex === null || produced === null) return null;

  const settingsRaw = raw['settings'];
  if (!isRecord(settingsRaw)) return null;
  const muted = settingsRaw['muted'];
  const volume = settingsRaw['volume'];
  if (
    typeof muted !== 'boolean' ||
    typeof volume !== 'number' ||
    !Number.isFinite(volume) ||
    volume < 0 ||
    volume > 1
  ) {
    return null;
  }

  return {
    money,
    lifetimeBoards,
    boardsThisRun,
    rdPoints,
    patents,
    stage,
    stations,
    upgrades,
    research,
    prestigeUpgrades,
    activeOrder: { orderIndex, produced },
    prestigeCount,
    clickHeat,
    lastSavedAt,
    settings: { muted, volume },
  };
}

/** Validate the schema version and run sequential migrations before parsing. */
export function migrateSave(raw: unknown): SaveLoadResult {
  if (!isRecord(raw)) return { ok: false, reason: 'invalid_schema' };

  const version = raw['schemaVersion'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) {
    return { ok: false, reason: 'invalid_schema' };
  }
  if (version > CURRENT_SAVE_VERSION) return { ok: false, reason: 'unsupported_version' };

  let data = raw;
  let currentVersion = version;
  while (currentVersion < CURRENT_SAVE_VERSION) {
    const migration = MIGRATIONS[currentVersion];
    if (!migration) return { ok: false, reason: 'unsupported_version' };
    data = migration(data);
    currentVersion += 1;
  }

  const state = parseState(data);
  return state ? { ok: true, state } : { ok: false, reason: 'invalid_schema' };
}

export function deserializeSave(rawJson: string): SaveLoadResult {
  if (typeof rawJson !== 'string' || rawJson.trim() === '') {
    return { ok: false, reason: 'invalid_json' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }

  return migrateSave(parsed);
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const BASE64_VALUES = new Map<string, number>(
  [...BASE64_ALPHABET].map((character, index): [string, number] => [character, index]),
);

function encodeBase64(bytes: Uint8Array): string {
  let output = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    const triple = (first << 16) | ((second ?? 0) << 8) | (third ?? 0);

    output += BASE64_ALPHABET[(triple >> 18) & 0x3f] ?? '';
    output += BASE64_ALPHABET[(triple >> 12) & 0x3f] ?? '';
    output += second === undefined ? '=' : BASE64_ALPHABET[(triple >> 6) & 0x3f] ?? '';
    output += third === undefined ? '=' : BASE64_ALPHABET[triple & 0x3f] ?? '';
  }
  return output;
}

function decodeBase64(encoded: string): Uint8Array | null {
  const clean = encoded.replace(/\s+/g, '');
  if (clean === '' || clean.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) return null;

  const values: number[] = [];
  for (const character of clean) {
    if (character === '=') break;
    const value = BASE64_VALUES.get(character);
    if (value === undefined) return null;
    values.push(value);
  }

  const bytes = new Uint8Array(Math.floor((values.length * 6) / 8));
  let buffer = 0;
  let bits = 0;
  let index = 0;
  for (const value of values) {
    buffer = ((buffer << 6) | value) & 0xffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      const byte = (buffer >> bits) & 0xff;
      if (index < bytes.length) bytes[index] = byte;
      index += 1;
    }
  }
  return bytes;
}

/** Encode a save as URL-safe transport text for manual copy/paste. */
export function encodeSaveBase64(state: GameState, nowMs: number): string {
  const json = JSON.stringify(serializeState(state, nowMs));
  return encodeBase64(new TextEncoder().encode(json));
}

export function decodeSaveBase64(encoded: string): SaveLoadResult {
  if (typeof encoded !== 'string') return { ok: false, reason: 'invalid_json' };

  const bytes = decodeBase64(encoded);
  if (!bytes) return { ok: false, reason: 'invalid_json' };

  return deserializeSave(new TextDecoder().decode(bytes));
}

/**
 * Settle click heat, then credit one steady-state production batch for the offline
 * window (capped at `maxOfflineSeconds`). Clock rollback is a friendly no-op.
 */
export function applyOfflineProgress(
  state: GameState,
  nowMs: number,
  maxOfflineSeconds: number = BALANCE_CONSTANTS.MAX_OFFLINE_SECONDS,
): { state: GameState; summary: OfflineSummary } {
  const savedAt = Number.isFinite(state.lastSavedAt) ? state.lastSavedAt : nowMs;
  const now = Number.isFinite(nowMs) ? nowMs : savedAt;
  const rawElapsedSeconds = Math.max(0, (now - savedAt) / 1000);
  const limit = Number.isFinite(maxOfflineSeconds) ? Math.max(0, maxOfflineSeconds) : 0;
  const elapsedSeconds = Math.min(rawElapsedSeconds, limit);
  const wasCapped = rawElapsedSeconds > elapsedSeconds;
  const nextSavedAt = Math.max(savedAt, now);

  if (elapsedSeconds <= 0) {
    return {
      state: { ...state, lastSavedAt: nextSavedAt },
      summary: {
        elapsedSeconds: 0,
        wasCapped: false,
        boardsSold: D(0),
        moneyEarned: D(0),
        rdEarned: D(0),
      },
    };
  }

  const advanced = tick(state, elapsedSeconds);
  return {
    state: { ...advanced, lastSavedAt: nextSavedAt },
    summary: {
      elapsedSeconds,
      wasCapped,
      boardsSold: advanced.boardsThisRun.sub(state.boardsThisRun),
      moneyEarned: advanced.money.sub(state.money),
      rdEarned: advanced.rdPoints.sub(state.rdPoints),
    },
  };
}
