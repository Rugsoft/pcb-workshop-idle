import './styles/main.css';
import { SfxPlayer } from './audio/sfx';
import { formatNumber } from './core/decimal';
import { computeDerivedStats } from './core/formulas';
import {
  applyOfflineProgress,
  decodeSaveBase64,
  deserializeSave,
  encodeSaveBase64,
  serializeState,
} from './core/save';
import { createInitialState, dispatchAction, tick } from './core/state';
import type { GameAction, GameState } from './core/types';
import { DioramaRenderer } from './render/dioramaRenderer';
import { LocalStorageAdapter } from './storage/saveAdapter';
import { AppView } from './ui/appView';

const FIXED_STEP_SECONDS = 1 / 60;
const MAX_FRAME_SECONDS = 0.1;
const MAX_SIMULATION_STEPS_PER_FRAME = 12;
const AUTOSAVE_SECONDS = 20;
const UI_SYNC_SECONDS = 1 / 12;
const OFFLINE_MODAL_THRESHOLD_SECONDS = 30;

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing #app mount point');

const adapter = new LocalStorageAdapter();
const sfx = new SfxPlayer();

let state: GameState = createInitialState(Date.now());

function saveNow(): void {
  adapter.save(JSON.stringify(serializeState(state, Date.now())));
}

function applyAction(action: GameAction): void {
  const previous = state;
  const next = dispatchAction(state, action);

  if (next === previous) {
    view.render(state, computeDerivedStats(state));
    return;
  }

  state = next;

  switch (action.type) {
    case 'CLICK_SOLDER':
      sfx.playSolderClick();
      break;
    case 'CLAIM_ORDER':
      sfx.playOrderClaim();
      break;
    case 'BUY_STATION':
    case 'BUY_UPGRADE':
    case 'BUY_RESEARCH':
    case 'BUY_PRESTIGE_UPGRADE':
      sfx.playPurchase();
      break;
    case 'TRIGGER_PRESTIGE':
      sfx.playPrestige();
      break;
    default:
      break;
  }

  if (next.stage > previous.stage) {
    sfx.playStageUnlock();
    saveNow();
  }

  if (next.prestigeCount > previous.prestigeCount) {
    saveNow();
  }

  view.render(state, computeDerivedStats(state));
}

const view = new AppView(root, {
  dispatch: (action: GameAction) => applyAction(action),
  onSave: () => saveNow(),
  onExport: () => encodeSaveBase64(state, Date.now()),
  onImport: (payload: string) => {
    const result = decodeSaveBase64(payload);
    if (!result.ok) return false;

    state = result.state;
    saveNow();
    view.render(state, computeDerivedStats(state));
    return true;
  },
  onReset: () => {
    state = createInitialState(Date.now());
    adapter.clear();
    saveNow();
    view.render(state, computeDerivedStats(state));
  },
  onMuteChange: (muted: boolean) => {
    state = dispatchAction(state, { type: 'UPDATE_SETTINGS', settings: { muted } });
    sfx.setMuted(muted);
    saveNow();
  },
  onVolumeChange: (volume: number) => {
    state = dispatchAction(state, { type: 'UPDATE_SETTINGS', settings: { volume } });
    sfx.setVolume(state.settings.volume);
    saveNow();
  },
  onDioramaClick: (x: number, y: number) => {
    renderer.spawnSolderBurst(
      x,
      y,
      `+${formatNumber(computeDerivedStats(state).boardsPerClick)}`,
    );
  },
});

const renderer = new DioramaRenderer(view.dioramaCanvas);

const stored = adapter.load();
if (stored) {
  const loaded = deserializeSave(stored);
  if (loaded.ok) state = loaded.state;
}

const offline = applyOfflineProgress(state, Date.now());
state = offline.state;
if (offline.summary.elapsedSeconds >= OFFLINE_MODAL_THRESHOLD_SECONDS) {
  view.showOfflineSummary(offline.summary);
}

sfx.setMuted(state.settings.muted);
sfx.setVolume(state.settings.volume);

let lastTimestamp = performance.now();
let accumulatorSeconds = 0;
let uiElapsedSeconds = 0;
let autosaveElapsedSeconds = 0;

function frame(timestamp: number): void {
  const rawSeconds = (timestamp - lastTimestamp) / 1000;
  lastTimestamp = timestamp;

  const frameSeconds = Math.min(
    Math.max(Number.isFinite(rawSeconds) ? rawSeconds : 0, 0),
    MAX_FRAME_SECONDS,
  );

  accumulatorSeconds += frameSeconds;
  let steps = 0;
  while (accumulatorSeconds >= FIXED_STEP_SECONDS && steps < MAX_SIMULATION_STEPS_PER_FRAME) {
    state = tick(state, FIXED_STEP_SECONDS);
    accumulatorSeconds -= FIXED_STEP_SECONDS;
    steps += 1;
  }
  if (steps === MAX_SIMULATION_STEPS_PER_FRAME) accumulatorSeconds = 0;

  const derived = computeDerivedStats(state);
  renderer.update(frameSeconds, state, derived);
  renderer.render(state, derived);

  uiElapsedSeconds += frameSeconds;
  if (uiElapsedSeconds >= UI_SYNC_SECONDS) {
    uiElapsedSeconds = 0;
    view.render(state, derived);
  }

  autosaveElapsedSeconds += frameSeconds;
  if (autosaveElapsedSeconds >= AUTOSAVE_SECONDS) {
    autosaveElapsedSeconds = 0;
    saveNow();
  }

  requestAnimationFrame(frame);
}

view.render(state, computeDerivedStats(state));
requestAnimationFrame(frame);
window.addEventListener('beforeunload', () => saveNow());
