# PCB Workshop Idle v1 Implementation Plan

> **Execution Note (Harness-Agnostic):** Execute Tasks 1 through 7 sequentially in native mode (preferred by the user), strictly following TDD (`red -> green -> verify -> commit`). If your harness provides a dedicated execution skill (such as `superpowers:executing-plans`), follow it; otherwise work directly through the checkboxes below in order.

**Goal:** Build a complete, playable v1 of *PCB Workshop Idle* — a pixel-art electronics workshop incremental game with a 30–60 minute active progression loop to first Prestige, Spanish UI, pure unit-tested TypeScript simulation, versioned persistence, and a procedural `320x180` Canvas diorama ready for Phase 2 PNG sprites.

**Architecture:** Strict separation between a pure deterministic TypeScript simulation (`src/core/`, `src/data/` — zero DOM or browser globals), an abstracted storage layer (`src/storage/`), a centralized Spanish i18n table (`src/i18n/`), a Web Audio retro SFX module (`src/audio/`), a `320x180` pixel-perfect procedural Canvas renderer with a `SpriteRegistry` seam (`src/render/`), and a thin Vanilla TS/CSS UI presenter (`src/ui/`).

**Tech Stack:** Vite, TypeScript (strict mode), Vitest (`node` default + `happy-dom` for UI tests), `break_infinity.js`, Vanilla HTML/CSS, Canvas 2D, Web Audio API.

**Spec:** [2026-12-06-pcb-workshop-idle-design.md](../specs/2026-12-06-pcb-workshop-idle-design.md)

---

## Global Constraints

- TypeScript strict mode (`"strict": true`, no `any`, no implicit returns) across all source and test files.
- `src/core/` and `src/data/` MUST have zero imports from DOM, Canvas, `window`, `localStorage`, or browser APIs (core tests run in Vitest's `node` environment).
- No UI framework (Vanilla TypeScript + CSS only in v1).
- Game UI copy MUST be neutral/professional Spanish loaded exclusively via `src/i18n/es.ts` and `t(key, params?)`; source code, identifiers, types, comments, tests, and docs MUST be English.
- Large numbers MUST use `break_infinity.js` (`Decimal`) behind `src/core/decimal.ts`.
- Diorama internal resolution MUST be `320x180` rendered with `imageSmoothingEnabled = false` and CSS `image-rendering: pixelated`.
- Stability MUST be purely passive mitigation in v1 and clamped strictly to `[0.50, 1.00]`.
- Unified `Boards` stream MUST auto-sell continuously into `Money`; Workshop Orders act as parallel bonus contracts without diverting regular sales.
- Fonts/assets MUST be CC0/OFL or code-generated (no unverified third-party binaries).
- Use Conventional Commits (`feat:`, `test:`, `chore:`, `fix:`) with NO `Co-Authored-By` or AI attribution lines.
- **Shell compatibility note:** On Windows PowerShell 5.1, separate chained commands with `;` rather than `&&` (and check `$LASTEXITCODE` if needed).

---

## Review Focus

1. **Corrupted, truncated, or future-version saves & invalid Base64 imports:** Never crash or overwrite an active session; return typed failure results and fall back cleanly on startup. *(Tested in Task 4 & Task 7)*
2. **System clock rollback (`nowMs < lastSavedAt`) or extreme offline gaps (> 4 hours):** Negative elapsed time clamps to `0`; massive gaps clamp strictly to `14400` seconds without NaN/Infinity or CPU stalls. *(Tested in Task 4)*
3. **Exact-cost boundaries & illegal/duplicate actions:** `money === cost` succeeds; `money < cost`, duplicate single upgrades/research, premature prestige, or claiming incomplete/low-stability orders are strict no-ops leaving state unchanged. *(Tested in Task 2 & Task 3)*
4. **Thermal load extremes & click bursts:** Stability clamps strictly to `[0.50, 1.00]` under arbitrarily large station counts or rapid click bursts, and click-induced heat decays smoothly back to baseline over time. *(Tested in Task 2)*
5. **High `dt` frame spikes & viewport resizing:** Tab-backgrounding spikes (e.g. `dt = 30s`) clamp safely without runaway particle counts or skipped renderer updates; canvas keeps crisp nearest-neighbor scaling at any aspect ratio. *(Tested in Task 6 & Task 7)*

---

## File Structure

```text
pcb-workshop-idle/
├── .gitignore                       (already initialized)
├── AGENTS.md                        (already initialized)
├── CLAUDE.md                        (already initialized)
├── README.md                        (already initialized)
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
├── docs/superpowers/
│   ├── specs/2026-12-06-pcb-workshop-idle-design.md   (already initialized)
│   └── plans/2026-12-06-pcb-workshop-idle-plan.md     (already initialized)
├── src/
│   ├── main.ts                      # Composition root, loop, autosave, wiring
│   ├── core/
│   │   ├── decimal.ts               # break_infinity.js wrapper & formatting helpers
│   │   ├── types.ts                 # Domain types, GameState, GameAction, DerivedStats
│   │   ├── formulas.ts              # Pure economy, stability, R&D & prestige math
│   │   ├── state.ts                 # Initial state, dispatchAction reducer, tick()
│   │   └── save.ts                  # Versioned serialization, migrations, Base64, offline sim
│   ├── data/
│   │   ├── palette.ts               # Locked 16-color electronics pixel palette
│   │   └── balance.ts               # Stages, stations, upgrades, R&D, orders, prestige defs
│   ├── storage/
│   │   └── saveAdapter.ts           # SaveAdapter interface + LocalStorageAdapter
│   ├── i18n/
│   │   ├── es.ts                    # Neutral Spanish UI string table
│   │   └── index.ts                 # Typed t(key, params?) translator
│   ├── audio/
│   │   └── sfx.ts                   # Web Audio retro 8-bit/16-bit synthesizer
│   ├── render/
│   │   ├── spriteRegistry.ts        # Phase 2 PNG sprite slot registry w/ procedural fallback
│   │   └── dioramaRenderer.ts       # 320x180 pixel-perfect canvas renderer + effects
│   ├── ui/
│   │   └── appView.ts               # Thin DOM presenter for HUD, tabs, orders, modals
│   └── styles/
│       └── main.css                 # Retro workshop UI theme & pixelated canvas layout
└── tests/
    ├── core/
    │   ├── decimal.test.ts
    │   ├── formulas.test.ts
    │   ├── state.test.ts
    │   ├── progression.test.ts
    │   └── save.test.ts
    ├── data/
    │   └── balance.test.ts
    ├── i18n/
    │   └── es.test.ts
    ├── audio/
    │   └── sfx.test.ts
    ├── render/
    │   ├── spriteRegistry.test.ts
    │   └── dioramaRenderer.test.ts
    └── ui/
        └── appView.test.ts
```

---

### Task 1: Project Scaffold, Decimal Utilities & Balance Catalog

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`
- Create: `src/core/decimal.ts`, `src/core/types.ts`, `src/data/palette.ts`, `src/data/balance.ts`
- Test: `tests/core/decimal.test.ts`, `tests/data/balance.test.ts`

*(Note: Git repository, `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `README.md`, and `docs/superpowers/` are already initialized in the repository root.)*

**Interfaces:**
- Consumes: `break_infinity.js`
- Produces:
  - `src/core/decimal.ts`: `Decimal`, `D(value: DecimalSource): Decimal`, `formatNumber(value: Decimal): string`, `formatRate(value: Decimal): string`, `formatPercent(ratio: number): string`
  - `src/core/types.ts`: `WorkshopStageId`, `StationDef`, `UpgradeDef`, `ResearchDef`, `OrderDef`, `PrestigeUpgradeDef`, `GameSettings`, `OrderProgress`, `GameState`, `DerivedStats`, `GameAction`, `OfflineSummary`, `SaveLoadResult`
  - `src/data/palette.ts`: `PALETTE` (16 named hex colors for PCB green, copper, solder tin, dark bench slate, LED accents)
  - `src/data/balance.ts`: `STAGES`, `STATIONS` (9 stations: 3 per stage), `UPGRADES` (12 upgrades across click, station boost, board value, and stability/cooling/QA), `RESEARCH_NODES` (6 R&D nodes including Stage 2 & Stage 3 unlocks), `ORDERS` (8 sequential client contracts), `PRESTIGE_UPGRADES` (5 permanent patent upgrades), `BALANCE_CONSTANTS` (`MIN_STABILITY = 0.5`, `MAX_STABILITY = 1.0`, `MAX_OFFLINE_SECONDS = 14400`, `CLICK_HEAT_DECAY_PER_SEC`, `PRESTIGE_UNLOCK_LIFETIME_BOARDS`)

- [ ] **Step 1: Initialize `package.json`, `tsconfig.json`, `vite.config.ts` and install dependencies**
  Create `package.json` with scripts `dev` (`vite`), `build` (`vite build`), `preview` (`vite preview`), `typecheck` (`tsc --noEmit`), and `test` (`vitest`), install `break_infinity.js` (runtime) and `vite`, `typescript`, `vitest`, `happy-dom` (devDependencies). Configure strict `tsconfig.json` (`"strict": true`, `"noImplicitReturns": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`) and `vite.config.ts` (Vitest default environment `node`).

- [ ] **Step 2: Write failing tests for decimal formatting and catalog integrity**
  In `tests/core/decimal.test.ts`:
  ```ts
  import { describe, expect, it } from 'vitest';
  import { D, formatNumber, formatPercent, formatRate } from '../../src/core/decimal';

  describe('decimal helpers', () => {
    it('formats small, suffixed, and scientific numbers cleanly', () => {
      expect(formatNumber(D(0))).toBe('0');
      expect(formatNumber(D(42.4))).toBe('42');
      expect(formatNumber(D(1240))).toBe('1.24K');
      expect(formatNumber(D(3_500_000))).toBe('3.50M');
      expect(formatNumber(D('1.2e15'))).toBe('1.20e15');
    });

    it('formats rates and clamped percentages', () => {
      expect(formatRate(D(0.5))).toBe('0.5/s');
      expect(formatRate(D(42))).toBe('42.0/s');
      expect(formatPercent(0.942)).toBe('94%');
    });
  });
  ```
  In `tests/data/balance.test.ts`:
  ```ts
  import { describe, expect, it } from 'vitest';
  import {
    BALANCE_CONSTANTS,
    ORDERS,
    PRESTIGE_UPGRADES,
    RESEARCH_NODES,
    STAGES,
    STATIONS,
    UPGRADES,
  } from '../../src/data/balance';

  describe('balance catalog integrity', () => {
    it('defines 3 stages with at least 3 stations per stage and unique IDs', () => {
      expect(STAGES.map((s) => s.id)).toEqual([1, 2, 3]);
      for (const stage of STAGES) {
        expect(STATIONS.filter((st) => st.stage === stage.id).length).toBeGreaterThanOrEqual(3);
      }
      const allIds = [
        ...STATIONS.map((x) => x.id),
        ...UPGRADES.map((x) => x.id),
        ...RESEARCH_NODES.map((x) => x.id),
        ...ORDERS.map((x) => x.id),
        ...PRESTIGE_UPGRADES.map((x) => x.id),
      ];
      expect(new Set(allIds).size).toBe(allIds.length);
    });

    it('pins stability floor and offline cap from spec', () => {
      expect(BALANCE_CONSTANTS.MIN_STABILITY).toBe(0.5);
      expect(BALANCE_CONSTANTS.MAX_STABILITY).toBe(1.0);
      expect(BALANCE_CONSTANTS.MAX_OFFLINE_SECONDS).toBe(14400);
    });

    it('ensures every prerequisite and target station reference exists', () => {
      const stationIds = new Set(STATIONS.map((s) => s.id));
      const researchIds = new Set(RESEARCH_NODES.map((r) => r.id));
      for (const u of UPGRADES) {
        if (u.targetStationId) expect(stationIds.has(u.targetStationId)).toBe(true);
      }
      for (const r of RESEARCH_NODES) {
        for (const req of r.requires) expect(researchIds.has(req)).toBe(true);
      }
    });
  });
  ```

- [ ] **Step 3: Run tests to verify they fail**
  Run: `npm test -- --run`
  Expected: FAIL (missing modules `src/core/decimal.ts`, `src/data/balance.ts`).

- [ ] **Step 4: Implement `src/core/decimal.ts`, `src/core/types.ts`, `src/data/palette.ts`, `src/data/balance.ts`**
  - `src/core/decimal.ts`: Wrap `break_infinity.js`; suffixes `K`, `M`, `B`, `T` up to `1e15`, then exponential `X.XXeN`.
  - `src/core/types.ts`: Define clean, strict interfaces for every state slice and action (`CLICK_SOLDER`, `BUY_STATION`, `BUY_UPGRADE`, `BUY_RESEARCH`, `CLAIM_ORDER`, `TRIGGER_PRESTIGE`, `BUY_PRESTIGE_UPGRADE`, `UPDATE_SETTINGS`). Include `clickHeat: number` in `GameState` for burst-click thermal strain.
  - `src/data/palette.ts`: 16-color cohesive electronics bench palette (PCB dark/mid/light green, gold copper traces, tin solder, dark charcoal chassis, ceramic beige, red/amber/cyan LED colors).
  - `src/data/balance.ts`: Populate 3 stages, 9 stations (Stage 1: `component_tray`, `dual_iron_rig`, `breadboard_jig`; Stage 2: `pcb_etch_tank`, `bench_oscilloscope`, `desktop_cnc`; Stage 3: `paste_stencil`, `pick_and_place`, `reflow_oven`), 12 upgrades (including thermal/QA mitigation: `heatsink_pack`, `bench_fan`, `regulated_psu`, `optical_qa`), 6 R&D nodes (`unlock_stage_2`, `transistor_mini`, `oscilloscope_analytics`, `unlock_stage_3`, `smd_yield_opt`, `patent_blueprint`), 8 progressive contracts, and 5 prestige upgrades (including `auto_claim_orders`).

- [ ] **Step 5: Run tests and typecheck to verify pass**
  Run: `npm test -- --run; npm run typecheck`
  Expected: All tests PASS, zero TypeScript errors.

- [ ] **Step 6: Commit**
  Run: `git add package.json package-lock.json tsconfig.json vite.config.ts src/core/decimal.ts src/core/types.ts src/data/palette.ts src/data/balance.ts tests/core/decimal.test.ts tests/data/balance.test.ts; git commit -m "chore: scaffold vite typescript project and game balance catalog"`

---

### Task 2: Core Economy, Stability Formulas & Deterministic Tick/Click Engine

**Files:**
- Create: `src/core/formulas.ts`, `src/core/state.ts`
- Test: `tests/core/formulas.test.ts`, `tests/core/state.test.ts`

**Interfaces:**
- Consumes: `src/core/decimal.ts`, `src/core/types.ts`, `src/data/balance.ts`
- Produces:
  - `src/core/formulas.ts`:
    - `getStationCost(stationId: string, owned: number): Decimal`
    - `computeStability(state: GameState): { stability: number; thermalLoad: number; coolingCapacity: number }`
    - `computeDerivedStats(state: GameState): DerivedStats` (returns `boardsPerClick`, `rawBoardsPerSecond`, `effectiveBoardsPerSecond`, `boardUnitValue`, `moneyPerSecond`, `rdPerSecond`, `stability`, `thermalLoad`, `coolingCapacity`, `patentMultiplier`)
    - `computePendingPatents(state: GameState): Decimal`
  - `src/core/state.ts`:
    - `createInitialState(nowMs: number): GameState`
    - `tick(state: GameState, dtSeconds: number): GameState`
    - `dispatchAction(state: GameState, action: GameAction): GameState`

- [ ] **Step 1: Write failing unit tests for formulas, stability clamping, exact-cost buys, and ticking**
  In `tests/core/formulas.test.ts`:
  - Assert exponential cost scaling `baseCost * growthRate^owned`.
  - Assert `computeStability` returns `1.0` when `thermalLoad <= coolingCapacity`.
  - Assert Review Focus #4: extreme station counts (`owned = 10000`) and high `clickHeat = 999` clamp `stability` strictly to `0.50`, never `< 0.50` or `NaN`.
  - Assert cooling/QA upgrades raise `coolingCapacity` and recover `stability` toward `1.00`.
  In `tests/core/state.test.ts`:
  - Assert `CLICK_SOLDER` increases `boardsThisRun`, `lifetimeBoards`, auto-sells for `money`, and adds bounded `clickHeat`.
  - Assert `tick(state, dt)` decays `clickHeat` smoothly back to `0` and produces `effectiveBoardsPerSecond * dt` boards auto-sold into `money`.
  - Assert Review Focus #3: `BUY_STATION` with `money` strictly less than cost is a no-op; `money` equal to exact cost (`money.eq(cost)`) succeeds leaving `money = 0` and `owned = 1`.
  - Assert `BUY_UPGRADE` rejects locked-stage, insufficient-money, and already-purchased upgrades as strict no-ops.
  - Assert `tick(state, 0)` and `tick(state, -5)` are no-ops.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test -- --run tests/core/formulas.test.ts tests/core/state.test.ts`
  Expected: FAIL (missing `formulas.ts` and `state.ts`).

- [ ] **Step 3: Implement `src/core/formulas.ts` and initial `src/core/state.ts`**
  - Thermal stability formula:
    - `thermalLoad = sum(station.thermalLoad * owned) + state.clickHeat`
    - `coolingCapacity = BASE_COOLING_CAPACITY + sum(ownedStabilityUpgrades) + stageCoolingBonus + prestigeCoolingBonus`
    - If `thermalLoad <= coolingCapacity`, `stability = 1.0`. Otherwise `overload = thermalLoad - coolingCapacity`, `stability = Math.max(0.5, 1.0 - overload / (overload + coolingCapacity * 1.5))`.
  - `tick(state, dtSeconds)`: ignore `dtSeconds <= 0`; decay `clickHeat = Math.max(0, state.clickHeat - CLICK_HEAT_DECAY_PER_SEC * dtSeconds)`; compute derived stats; credit boards (auto-converted to money at `boardUnitValue`), credit R&D (when unlocked in Stage >= 2); advance active order progress.
  - `dispatchAction`: handle `CLICK_SOLDER`, `BUY_STATION`, `BUY_UPGRADE`, `UPDATE_SETTINGS` purely (returning a new immutable state object or same reference on no-op).

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm test -- --run; npm run typecheck`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/core/formulas.ts src/core/state.ts tests/core/formulas.test.ts tests/core/state.test.ts; git commit -m "feat(core): add economy, stability formulas, and deterministic tick engine"`

---

### Task 3: R&D Tree, Workshop Orders, Prestige Loop & 30–60 Min Pacing Verification

**Files:**
- Modify: `src/core/state.ts`, `src/core/formulas.ts`, `src/data/balance.ts` (tune constants if simulation reveals pacing outside 30–60 min)
- Test: `tests/core/progression.test.ts`

**Interfaces:**
- Consumes: `src/core/state.ts`, `src/core/formulas.ts`, `src/data/balance.ts`
- Produces:
  - Full `dispatchAction` handling for `BUY_RESEARCH`, `CLAIM_ORDER`, `TRIGGER_PRESTIGE`, `BUY_PRESTIGE_UPGRADE`
  - Auto-claim completed orders inside `tick()` when the `auto_claim_orders` prestige upgrade is owned
  - Exported helpers `canTriggerPrestige(state: GameState): boolean` and `canClaimActiveOrder(state: GameState): boolean` in `src/core/formulas.ts`

- [ ] **Step 1: Write failing tests for R&D, orders, prestige, and 30–60 min pacing simulation**
  In `tests/core/progression.test.ts`:
  - Assert `BUY_RESEARCH` spends R&D (or Money for the Stage 2 gateway research if applicable), respects `requires` prerequisites, rejects duplicates (Review Focus #3), and advances `state.stage` when `unlock_stage_2` / `unlock_stage_3` are purchased.
  - Assert `CLAIM_ORDER`:
    - Rejected as no-op when `activeOrder.produced < targetBoards` OR `derived.stability < order.minStability` (Review Focus #3).
    - Succeeds when both met: awards `rewardMoney` + `rewardRd`, increments `activeOrderIndex`, resets `orderBoardsProduced = 0`.
  - Assert `TRIGGER_PRESTIGE`:
    - Rejected as no-op before Stage 3 / `computePendingPatents(state).lt(1)` (Review Focus #3).
    - Succeeds when eligible: adds pending patents, increments `prestigeCount`, resets `money`, `boardsThisRun`, `rdPoints`, `stations`, `upgrades`, `research`, `stage = 1`, `activeOrderIndex = 0`, while preserving `patents`, `prestigeUpgrades`, `lifetimeBoards`, `settings`.
  - Assert `BUY_PRESTIGE_UPGRADE` spends `patents`, applies permanent multipliers in Run 2, and `auto_claim_orders` automatically claims eligible orders during `tick()`.
  - **Headless Pacing Simulation Test (`reaches Stage 3 and first Prestige within 30 to 60 active minutes`):** Simulate a realistic player loop (e.g. 2 clicks/sec early, buying affordable stations/upgrades/research/orders greedily every simulated second) and assert `firstPrestigeTimeSeconds >= 1800 && firstPrestigeTimeSeconds <= 3600` (30–60 min), AND verify Run 2 reaches Stage 2 strictly faster than Run 1.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test -- --run tests/core/progression.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement R&D, orders, prestige reducers and calibrate `src/data/balance.ts`**
  - Implement `canClaimActiveOrder`, `canTriggerPrestige`, `BUY_RESEARCH`, `CLAIM_ORDER`, `TRIGGER_PRESTIGE`, `BUY_PRESTIGE_UPGRADE`, and `auto_claim_orders` tick hook.
  - Run the pacing simulation test and tune `src/data/balance.ts` coefficients cleanly until the simulated active player consistently hits first Prestige right inside the 30–60 minute window (target ~35–45 minutes) with smooth unlocks every 1–3 minutes.

- [ ] **Step 4: Run full test suite and typecheck**
  Run: `npm test -- --run; npm run typecheck`
  Expected: All unit + pacing simulation tests PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/core/state.ts src/core/formulas.ts src/data/balance.ts tests/core/progression.test.ts; git commit -m "feat(core): add R&D tree, workshop orders, prestige loop, and calibrated pacing"`

---

### Task 4: Versioned Persistence, Migrations, Offline Progress & SaveAdapter

**Files:**
- Create: `src/core/save.ts`, `src/storage/saveAdapter.ts`
- Test: `tests/core/save.test.ts`

**Interfaces:**
- Consumes: `src/core/types.ts`, `src/core/decimal.ts`, `src/core/state.ts`, `src/core/formulas.ts`
- Produces:
  - `src/core/save.ts`:
    - `CURRENT_SAVE_VERSION = 1`
    - `serializeState(state: GameState, nowMs: number): SerializedSaveV1`
    - `deserializeSave(rawJson: string): SaveLoadResult` (`{ ok: true; state: GameState } | { ok: false; reason: 'invalid_json' | 'unsupported_version' | 'invalid_schema' }`)
    - `encodeSaveBase64(state: GameState, nowMs: number): string`
    - `decodeSaveBase64(encoded: string): SaveLoadResult`
    - `applyOfflineProgress(state: GameState, nowMs: number, maxOfflineSeconds?: number): { state: GameState; summary: OfflineSummary }`
  - `src/storage/saveAdapter.ts`:
    - `interface SaveAdapter { load(): string | null; save(payload: string): void; clear(): void; }`
    - `class LocalStorageAdapter implements SaveAdapter`

- [ ] **Step 1: Write failing tests for save roundtrip, corrupt/future saves, Base64, and offline clamping**
  In `tests/core/save.test.ts`:
  - Roundtrip test: `serializeState` -> JSON -> `deserializeSave` preserves exact `Decimal` balances, station counts, upgrades, research, orders, patents, settings, and `lastSavedAt`.
  - Migration pipeline test: verify `migrateSave` handles version checks cleanly and returns `{ ok: false, reason: 'unsupported_version' }` when `schemaVersion > CURRENT_SAVE_VERSION` (Review Focus #1).
  - Corrupt inputs test (Review Focus #1): truncated JSON, empty string, non-object JSON, negative/NaN fields, and garbage Base64 strings return `{ ok: false, reason: ... }` without throwing.
  - Offline progress tests (Review Focus #2):
    - `nowMs < state.lastSavedAt` (clock rollback) clamps `elapsedSeconds = 0` and leaves balances untouched.
    - 10-hour gap clamps strictly to `14400` seconds (`wasCapped: true`) with exact deterministic money/boards/R&D gains and `clickHeat` decayed to `0`.
    - 5-minute gap simulates exact 300s earnings (`wasCapped: false`).

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test -- --run tests/core/save.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/core/save.ts` and `src/storage/saveAdapter.ts`**
  - Store `Decimal` fields as canonical strings (`d.toString()`), validate finite non-negative values on load, run sequential migration registry (`MIGRATIONS`), use UTF-8 safe Base64 helpers that work in both Node and browser environments without relying on `window` inside `src/core/`.
  - `applyOfflineProgress`: compute `rawElapsed = Math.max(0, (nowMs - state.lastSavedAt) / 1000)`, clamp to `maxOfflineSeconds` (`BALANCE_CONSTANTS.MAX_OFFLINE_SECONDS`), advance simulation cleanly in bounded step(s) (settling `clickHeat` first, then advancing steady-state income so stability & auto-orders are accurate and O(1) fast), update `lastSavedAt = nowMs`, and return `OfflineSummary`.
  - `LocalStorageAdapter`: wrap `localStorage.getItem/setItem/removeItem` safely (guarding quota/security exceptions).

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm test -- --run; npm run typecheck`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/core/save.ts src/storage/saveAdapter.ts tests/core/save.test.ts; git commit -m "feat(save): add versioned save migrations, base64 export/import, and capped offline progress"`

---

### Task 5: Spanish i18n String Table & Retro Web Audio Synthesizer

**Files:**
- Create: `src/i18n/es.ts`, `src/i18n/index.ts`, `src/audio/sfx.ts`
- Test: `tests/i18n/es.test.ts`, `tests/audio/sfx.test.ts`

**Interfaces:**
- Consumes: `src/data/balance.ts`
- Produces:
  - `src/i18n/index.ts`: `TranslationKey`, `t(key: TranslationKey, params?: Record<string, string | number>): string`
  - `src/audio/sfx.ts`: `class SfxPlayer` with `playSolderClick()`, `playPurchase()`, `playOrderClaim()`, `playStageUnlock()`, `playPrestige()`, `setMuted(muted: boolean)`, `setVolume(volume: number)`, `isMuted(): boolean`, `getVolume(): number`

- [ ] **Step 1: Write failing tests for Spanish i18n completeness and SfxPlayer safety**
  In `tests/i18n/es.test.ts`:
  - Assert every stage, station, upgrade, research node, order, and prestige upgrade in `src/data/balance.ts` has non-empty Spanish `name` and `description` entries in `es.ts`.
  - Assert `t('hud.rate', { value: '42.0/s' })` interpolates `{value}` cleanly and leaves zero stray `{...}` tokens.
  In `tests/audio/sfx.test.ts`:
  - Assert `SfxPlayer` clamps volume to `[0, 1]`, toggles mute cleanly, and never throws when invoked in Node (where `AudioContext` is undefined) or when muted.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test -- --run tests/i18n/es.test.ts tests/audio/sfx.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/i18n/es.ts`, `src/i18n/index.ts`, and `src/audio/sfx.ts`**
  - `src/i18n/es.ts`: Crisp, authentic neutral Spanish copy for all HUD labels, tabs (`Taller`, `Mejoras`, `I+D`, `Prestigio`), stages, electronics components/machines, contracts, workshop log events, offline summary modal, and settings controls.
  - `src/audio/sfx.ts`: Lazily initialize `AudioContext` on first user gesture; synthesize distinct short retro square/triangle/noise envelopes for solder spark click, cash register / purchase blip, contract fanfare arpeggio, stage unlock chord, and prestige sweep.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm test -- --run; npm run typecheck`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/i18n/ src/audio/ tests/i18n/ tests/audio/; git commit -m "feat(i18n,audio): add Spanish UI string table and retro Web Audio SFX player"`

---

### Task 6: Pixel-Perfect `320x180` Procedural Diorama Renderer & Phase 2 Sprite Seam

**Files:**
- Create: `src/render/spriteRegistry.ts`, `src/render/dioramaRenderer.ts`
- Test: `tests/render/spriteRegistry.test.ts`, `tests/render/dioramaRenderer.test.ts`

**Interfaces:**
- Consumes: `src/core/types.ts`, `src/data/palette.ts`
- Produces:
  - `src/render/spriteRegistry.ts`: `SpriteSlotId`, `ProceduralDrawer`, `class SpriteRegistry` (`registerImage(slot, img)`, `drawSlot(ctx, slot, x, y, w, h, fallback)`)
  - `src/render/dioramaRenderer.ts`: `DIORAMA_WIDTH = 320`, `DIORAMA_HEIGHT = 180`, `class DioramaRenderer` (`constructor(canvas, registry?)`, `spawnSolderBurst(canvasX, canvasY, label)`, `update(dtSeconds, state, derived)`, `render(state, derived)`)

- [ ] **Step 1: Write failing tests for sprite fallback seam, pixel-perfect flags, and bounded effects**
  In `tests/render/spriteRegistry.test.ts`:
  - Assert `drawSlot` invokes procedural `fallback` when no PNG image is registered for a slot.
  - Assert `drawSlot` calls `ctx.drawImage` and skips `fallback` once an image is registered for that slot.
  In `tests/render/dioramaRenderer.test.ts`:
  - Pass a lightweight mocked `HTMLCanvasElement` / `CanvasRenderingContext2D`.
  - Assert constructor locks canvas internal buffer to `320x180` and sets `ctx.imageSmoothingEnabled = false`.
  - Assert `render()` succeeds across Stages 1, 2, and 3 with varying station ownership without throwing.
  - Assert Review Focus #5: spawning 200 rapid solder bursts caps active particles/popups at safe maximums (`MAX_PARTICLES = 60`, `MAX_POPUPS = 16`), and calling `update(30, state, derived)` (large tab-resume spike) clamps `dt` cleanly and expires old particles without NaN coordinates.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test -- --run tests/render/spriteRegistry.test.ts tests/render/dioramaRenderer.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/render/spriteRegistry.ts` and `src/render/dioramaRenderer.ts`**
  - All drawing uses integer pixel coordinates (`Math.floor`) and colors exclusively from `PALETTE`.
  - Draw 3 visually distinct procedural pixel-art rooms/benches:
    - Stage 1: Warm desk lamp, green cutting mat, breadboard with glowing LEDs, soldering iron stand, resistor reels (appearing as stations are owned).
    - Stage 2: Shelved electronics bench, PCB etching bath, regulated bench PSU with pixel voltage bars, live oscilloscope screen rendering a scrolling sine wave (smooth green at >= 90% stability, noisy amber/red jitter as stability drops), desktop CNC gantry.
    - Stage 3: Clean industrial mini-SMT table with conveyor track, animated moving PCB rectangles, stencil station, pick-and-place head cycling across the board, reflow oven with glowing status LEDs.
  - Code-driven juice: pixel spark particles on click, rising solder smoke wisps, floating `+X` text popups, and pulsing activity LEDs scaled by production rate.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npm test -- --run; npm run typecheck`
  Expected: PASS.

- [ ] **Step 5: Commit**
  Run: `git add src/render/ tests/render/; git commit -m "feat(render): add 320x180 pixel-perfect diorama renderer and Phase 2 sprite seam"`

---

### Task 7: Management Panels UI, App Wiring, Integration Tests & Production Build

**Files:**
- Create: `index.html`, `src/styles/main.css`, `src/ui/appView.ts`, `src/main.ts`
- Test: `tests/ui/appView.test.ts` (uses `// @vitest-environment happy-dom`)

**Interfaces:**
- Consumes: all prior modules (`src/core/*`, `src/data/*`, `src/storage/*`, `src/i18n/*`, `src/audio/*`, `src/render/*`)
- Produces: Complete browser application runnable via `npm run dev` and buildable into static itch.io-ready `dist/` via `npm run build`

- [ ] **Step 1: Write failing DOM integration tests for `AppView`**
  In `tests/ui/appView.test.ts` (`// @vitest-environment happy-dom`):
  - Mount `AppView` into a root container with callbacks wired to real `createInitialState` + `dispatchAction`.
  - Assert top HUD displays formatted Money, Boards/s, R&D, and Stability % in Spanish.
  - Assert clicking the diorama click zone triggers `CLICK_SOLDER` and updates displayed Money/Boards.
  - Assert switching tabs (`Taller`, `Mejoras`, `I+D`, and `Prestigio` once Stage 3 reached) renders only the active tab's items, and clicking an affordable station button buys it and updates count/cost.
  - Assert Review Focus #1 in UI: pasting an invalid Base64 string into the Settings import box shows a Spanish error banner and leaves current game state untouched.
  - Assert offline-earnings modal displays formatted elapsed time & gains and closes cleanly on confirm.

- [ ] **Step 2: Run tests to verify they fail**
  Run: `npm test -- --run tests/ui/appView.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `index.html`, `src/styles/main.css`, `src/ui/appView.ts`, and `src/main.ts`**
  - `index.html`: Spanish `<html lang="es">`, title `PCB Workshop Idle`, clean `<div id="app"></div>` mount, module script `/src/main.ts`.
  - `src/styles/main.css`: Dark electronics-bench aesthetic derived from `PALETTE`, crisp monospace/pixel typography (CC0/OFL font or crisp pixel-styled system monospace stack with zero broken external dependencies), CSS `image-rendering: pixelated`, responsive two-column layout matching the wireframe in the spec (top HUD bar, left diorama canvas + stage caption, right tabbed panel, bottom contract strip + Save/Settings buttons), plus clean modals for Offline Summary and Settings (manual save, Base64 export/copy, Base64 import, audio volume/mute, confirmed hard reset).
  - `src/ui/appView.ts`: Efficient DOM updates (avoid destroying/recreating interactive buttons every frame so clicks never drop during 60 FPS ticks — update text/disabled classes in place and rebuild lists only when tab/unlock structure changes).
  - `src/main.ts`:
    - Load save via `LocalStorageAdapter` -> `deserializeSave` -> if valid, run `applyOfflineProgress(state, Date.now())` and open offline modal when elapsed >= 30s; if corrupt/absent, start fresh without crashing.
    - Fixed-timestep simulation accumulator with frame `dt` clamped to `<= 0.1s` (Review Focus #5) feeding `tick()`, `DioramaRenderer.update/render`, and throttled UI sync (e.g., 10–15 Hz for HUD numbers + immediate sync on player action).
    - Autosave every 20 seconds, on `beforeunload`, and immediately after stage unlocks / prestige resets.

- [ ] **Step 4: Run full automated verification (tests, typecheck, production build)**
  Run: `npm test -- --run; npm run typecheck; npm run build`
  Expected:
  - Every test suite in `tests/` PASSES (0 failures).
  - `tsc --noEmit` exits 0 with zero errors.
  - `vite build` exits 0 and emits self-contained static bundle in `dist/`.

- [ ] **Step 5: Commit**
  Run: `git add index.html src/styles/ src/ui/ src/main.ts tests/ui/; git commit -m "feat(ui): implement management panels, app wiring, and production bundle"`
