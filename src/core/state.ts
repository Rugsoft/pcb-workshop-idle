import { BALANCE_CONSTANTS } from '../data/balance';
import { D } from './decimal';
import { computeDerivedStats, getStationCost, getStationDef, getUpgradeDef } from './formulas';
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

function updateSettings(state: GameState, patch: Partial<GameSettings>): GameState {
  const muted = patch.muted ?? state.settings.muted;
  const requestedVolume = patch.volume ?? state.settings.volume;
  const volume = Number.isFinite(requestedVolume)
    ? Math.min(1, Math.max(0, requestedVolume))
    : state.settings.volume;

  if (muted === state.settings.muted && volume === state.settings.volume) return state;
  return { ...state, settings: { ...state.settings, muted, volume } };
}

export function dispatchAction(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'CLICK_SOLDER':
      return clickSolder(state);
    case 'BUY_STATION':
      return buyStation(state, action.stationId);
    case 'BUY_UPGRADE':
      return buyUpgrade(state, action.upgradeId);
    case 'UPDATE_SETTINGS':
      return updateSettings(state, action.settings);
    case 'BUY_RESEARCH':
    case 'CLAIM_ORDER':
    case 'TRIGGER_PRESTIGE':
    case 'BUY_PRESTIGE_UPGRADE':
      // Implemented in Task 3 (R&D tree, workshop orders and the prestige loop).
      return state;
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
  const cooled: GameState = decayedHeat === state.clickHeat ? state : { ...state, clickHeat: decayedHeat };

  const derived = computeDerivedStats(cooled);
  const boardsProduced = derived.effectiveBoardsPerSecond.mul(dtSeconds);

  return {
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
}
