# Design Document: Electronics Workshop Incremental (Working Title: PCB Workshop Idle)

**Date:** 2026-12-06  
**Status:** Approved (2026-12-06)  
**Project Size:** Project (tightly scoped v1 vertical slice built for learning and clean future expansion)

---

## 1. Intent & Why

Build a PC pixel-art incremental game themed around an electronics workshop scaling into an automated PCB/SMD manufacturing line, grounded in the creator's real background in electronics (PCBs, resistors, capacitors, transistors, soldering).

**Primary motivations:**
- **Learn by building** with AI assistance while understanding every layer of the codebase (building on existing knowledge of HTML, CSS, JavaScript, and basics of C/Python/Java).
- **Strict scope discipline** so v1 ships complete and playable instead of spiraling out of control.
- **Future commercial optionality:** Keep architecture, storage, localization, and art layers cleanly separated so v1 can grow into a larger game and be packaged/sold on itch.io or Steam without a rewrite.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals (v1)
1. **Complete, punchy 30–60 minute active loop:** Manual soldering, automated workshop stations, upgrades, R&D unlocks, workshop client orders, stability/quality management, and a rewarding first Prestige reset within ~30–60 minutes of active play.
2. **Authentic electronics identity:** Visual and mechanical progression across 3 workshop stages (Home Desk → Equipped Workshop → Mini SMD Line).
3. **Clean architectural separation:** 100% pure TypeScript simulation engine (`src/core/`) with zero DOM/browser dependencies and full automated unit tests (`Vitest`), so AI-assisted iterations never silently break game math or saves.
4. **Reliable persistence:** Versioned JSON save schema with sequential migrations, autosave, manual export/import, and deterministic offline progress.
5. **Playable procedural pixel art + Phase 2 sprite seam:** v1 ships with crisp procedural pixel art rendered on a `320x180` internal canvas using a locked palette and code-driven animations, behind a renderer abstraction ready to drop in processed PNG sprites in Phase 2 without rewriting game logic.
6. **Clean path to PC distribution:** Runs immediately in the browser and builds cleanly for itch.io; storage is abstracted behind an adapter interface so wrapping as a native PC executable (Electron or Tauri) later requires zero core changes.

### Non-Goals (explicitly out of scope for v1)
- AI pixel-art generation, downscale/quantization CLI scripting, and final PNG sprites (explicitly deferred to **Phase 2** after v1 is playable and fun).
- Spatial grid / tile placement gameplay (Factorio-style workshop floor or PCB trace routing). Deferred to a possible v2 expansion.
- Real electrical circuit simulation (SPICE / Kirchhoff solvers).
- Native desktop packaging (Electron/Tauri) and Steamworks SDK integration during v1 initial build.
- Multiplayer, cloud saves, leaderboards, or accounts.
- Hand-drawn multi-frame character animations.

### Anti-Goals (what would count as failure)
- Expanding scope before a complete, fun v1 loop is playable end-to-end.
- Mixing economy formulas or state mutation into DOM or Canvas rendering code.
- Breaking existing player saves when adding stations, upgrades, or balance tweaks.
- Blurry anti-aliased scaling or inconsistent pixel sizes ("mixels").
- Heavy UI frameworks or over-engineered abstractions that obscure fundamentals and slow down learning.

---

## 3. Constraints

- **Developer profile:** Solo developer directing AI. Comfortable with HTML, CSS, JS, PHP, and fundamentals of Python/Java/C; electronics background; **no drawing skills**.
- **UI & Code Language Split (Decided):**
  - **v1 Game UI:** Neutral/professional **Spanish only**, stored in a dedicated string table (`src/i18n/es.ts`) behind a thin `t(key)` helper so adding English (`en.ts`) and a language switcher later requires no logic refactoring.
  - **Source Code, Tests & Technical Docs:** English (identifiers, types, comments, tests, commit messages).
- **Testing discipline:** Core simulation ticks, economy formulas, stability yield math, order progression, prestige resets, save migrations, and offline calculations must all have automated unit tests.
- **Commercial/legal hygiene:** Fonts and base UI elements use CC0/OFL or commercially permissive licenses. Phase 2 AI-assisted art will live isolated under `assets/` with an asset provenance manifest (ready for Steam AI disclosure or artist replacement).

---

## 4. Approaches Considered

### Approach A (Selected): Web-First + Desktop Packaging Later (TypeScript + Vite + Vanilla HTML/CSS + Canvas 2D)
- **How it works:** Pure TypeScript simulation (`src/core/`) tested with `Vitest`; management panels in semantic HTML/CSS (no heavy UI framework); pixel-perfect `<canvas>` diorama (`320x180` internal resolution scaled via integer/nearest-neighbor rendering) with code-driven effects (sparks, solder smoke, blinking LEDs, oscilloscope sine wave). Ships first as a web build / itch.io release, then wraps for PC (`.exe` / Steam) via Electron or Tauri when ready.
- **Why chosen:** Directly leverages the user's HTML/CSS/JS background for genuine learning; fastest possible UI authoring for a panel-heavy incremental; highest AI code accuracy; instant itch.io sharing; proven path to commercial Steam releases.
- **Tradeoffs:** Less turnkey than a native 2D engine if a future v3 pivots to heavy 2D physics or thousands of moving entities (though PixiJS remains an easy drop-in upgrade inside the same stack).

### Approach B (Rejected for v1): Godot 4 + GDScript
- **How it works:** Native 2D engine using scene trees (`.tscn`), GDScript, and `Control` nodes for UI, exporting directly to Windows/Linux/Mac/Web with `GodotSteam`.
- **Tradeoffs:** Strong native foundation for traditional 2D action/grid games, but introduces heavy upfront learning overhead (Godot editor, node trees, GDScript, slower data-heavy UI layout than CSS) and higher friction for AI editing `.tscn` scene files.

### Rejected Earlier: Unity / Unreal Engine
- Excessive overhead, complexity, and build weight for a 2D pixel-art incremental.

---

## 5. Decided Game & System Design

### 5.1 Pacing & Progression Horizon (Decided)
- **Target v1 run length:** **30–60 active minutes** from fresh start to unlocking Stage 3 and triggering the first Prestige reset.
- **Pacing feel:** Continuous, tactile progression (new unlock or meaningful upgrade every 1–3 minutes) rather than multi-hour idle walls. Still supports safe capped offline progress (e.g., up to 4 hours) so stepping away feels rewarding without turning v1 into a multi-day idle grind.
- **Repeat runs:** First Prestige unlocks permanent **Patent** multipliers and quality-of-life meta-upgrades (e.g., faster starting output, auto-claim completed orders, stronger stability baseline) so Run 2 visibly accelerates.

### 5.2 Three Workshop Stages
1. **Stage 1 — Escritorio Casero (Home Desk):** Manual soldering iron, breadboard, resistors, LEDs. Active bench clicks solder basic circuits; early passive stations automate simple assembly (component organizer, dual-tip iron stand, test jig).
2. **Stage 2 — Taller Equipado (Equipped Workshop):** Etched/perforated PCBs, capacitors, transistors, regulated bench PSU, oscilloscope, desktop CNC drill. Unlocks **R&D Points** and thermal/quality control upgrades.
3. **Stage 3 — Mini Línea SMD (Mini SMD Line):** Solder paste stencil station, compact pick-and-place, reflow oven, optical inspection camera. High throughput leading to the **Prestige** milestone ("Patentar Arquitectura").

### 5.3 Resources, Boards & Workshop Orders *(Includes Architect Call #1)*
- **Boards (Unified Production Stream) — Architect Call:** Rather than tracking multiple separate board inventories or requiring manual selling, `Boards` is a single unified throughput stream (manual clicks + automated stations). Every board produced **automatically converts into Money continuously** at the current effective board unit value (which increases as the player unlocks higher component tiers and workshop stages). Total boards produced is tracked both per-run and lifetime.
- **Money:** Primary currency earned continuously from board sales and lump-sum contract bonuses. Used to purchase stations and workshop upgrades.
- **R&D Points:** Secondary resource unlocked in Stage 2 (generated passively by testing/oscilloscope stations and awarded by select contracts). Spent to unlock new component tiers, workshop stages, and core efficiency tech.
- **Workshop Orders (Contracts) — Architect Call:** Optional client contracts displayed in the bottom strip (e.g., *"Fabricar 500 placas con estabilidad ≥ 85%"*). They track production progress automatically without pausing or diverting regular income; once completed, the player clicks to claim a lump-sum **Money + R&D** bonus and receive the next contract.
- **Patents (Prestige Currency):** Permanent meta-currency earned when resetting the workshop after reaching the Stage 3 milestone. Grants a permanent global production/value multiplier and unlocks permanent meta-upgrades.

### 5.4 Signature Electronics Mechanic: Stability / Yield *(Includes Architect Call #2)*
- **Passive Thermal & Quality Strain — Architect Call:** In v1, Stability is managed **passively through upgrades** rather than manual overdrive/throttling toggles (keeping the HUD clean and offline progress 100% deterministic).
- **How it works:** Scaling up high-throughput stations and sustained burst clicking gradually raise thermal/quality load, lowering `Stability %` (representing cold solder joints and heat drift). Stability acts as a smooth multiplier on effective yield with a **safe floor of 50%** (never destroys stations, never causes game over).
- **Mitigation:** Players install authentic electronics upgrades—heatsinks, cooling fans, regulated bench PSU, oscilloscope QA, optical inspection—to raise stability capacity and keep yield near 100%.

### 5.5 Screen Layout (Diorama + Management Panels)
```text
+-----------------------------------------------------------+
|  $ 1.24K   |  +42 placas/s  |  I+D: 18    |  Estab.: 94%  |
+-------------------------------+---------------------------+
|                               | [Taller] [Mejoras] [I+D]  |
|      DIORAMA PIXEL ART        | ------------------------- |
|   (320x180 escalado exacto)   | > Soldador Pro     $120   |
|   [Clic en mesa para soldar]  | > Condensadores    $350   |
|                               | > Osciloscopio    $1.5K   |
|   Etapa 1: Escritorio casero  | > Horno Reflow    $8.0K   |
|                               | [Prestigio al desbloquear]|
+-------------------------------+---------------------------+
|  Pedido activo: 320/500 placas [Reclamar] | Guardar | Adj |
+-----------------------------------------------------------+
```

### 5.6 Software Architecture *(Architect Calls)*
- **Tooling:** `Vite` + `TypeScript` (strict mode) + `Vitest`. **Vanilla TypeScript + CSS** (no React/Vue/Svelte) so the user learns clean state-to-DOM patterns directly on top of HTML/CSS/JS fundamentals.
- **Big Numbers:** `break_infinity.js` wrapped behind a small number-formatting module (`1.24K`, `3.50M`, `1.20e15`) so scaling math is safe and extensible for future expansions.
- **Strict Module Boundaries:**
  - `src/core/` — Pure deterministic simulation: typed `GameState`, `tick(state, dtSeconds)`, typed action dispatcher (`CLICK_SOLDER`, `BUY_STATION`, `BUY_UPGRADE`, `BUY_RESEARCH`, `CLAIM_ORDER`, `TRIGGER_PRESTIGE`, `BUY_PRESTIGE_UPGRADE`), economy/stability math, capped offline simulator, and versioned save serializer/migrator (`schemaVersion`). **Zero DOM, Canvas, or `window` imports.**
  - `src/data/` — Declarative balance tables (stages, stations, upgrades, R&D tech tree, contract templates, prestige upgrades).
  - `src/i18n/` — Centralized Spanish string table (`es.ts`) + `t(key, params)` helper ready for future languages.
  - `src/render/` — Pixel-perfect `<canvas>` diorama renderer (`320x180` internal buffer, `imageSmoothingEnabled = false`, CSS `image-rendering: pixelated`). Uses a `VisualLayer` / `SpriteSlot` abstraction that draws crisp procedural pixel-art shapes in v1 and can seamlessly load PNG sprites in Phase 2, plus code-driven effects (solder sparks, floating `+1` popups, blinking LEDs, live oscilloscope wave).
  - `src/ui/` — Thin DOM presenter rendering HUD, tabs, order bar, offline-earnings modal, and settings from `GameState` snapshots and dispatching typed actions.
  - `src/storage/` — `SaveAdapter` interface (`load`, `save`, `exportBase64`, `importBase64`) implemented via `LocalStorageAdapter` in v1 (ready for desktop filesystem / Steam Cloud later).
  - `src/audio/` — Retro SFX module (Web Audio synthesized 8-bit/16-bit clicks, purchase chimes, order fanfare, prestige sound) with mute & volume controls persisted in settings.

---

## 6. Explicitly Left to the Builder / Implementation Plan

The implementation plan and builder may settle these details without further product input:
- Project workspace folder path (default proposed: `C:\Users\Friki\.gemini\antigravity\scratch\pcb-workshop-idle`, subject to user preference).
- Exact numeric balance constants in `src/data/` (station base costs, cost growth curves, board base values, stability load/mitigation curves, R&D generation rates, contract targets, and prestige patent formula), validated via a headless progression simulation test targeting 30–60 minutes to first Prestige.
- Specific Lospec 16–32 color palette and CC0/OFL pixel font selection.
- Exact autosave cadence (e.g., every 20 seconds + on major actions like prestige/stage unlock) and offline progress cap (e.g., 4 hours).
- Exact procedural pixel-art layouts and particle counts for the 3 diorama stages in v1.
- Exact milestone breakdown and file structure within the agreed module boundaries.

---

## 7. Future Roadmap (Post-v1, Out of Current Scope)
- **Phase 2 — AI Pixel Art Pipeline:** CLI post-processing tool (nearest-neighbor downscale + locked-palette quantization + transparency cleanup), PNG sprite loading into `src/render/`'s `SpriteSlot` seam, and asset provenance manifest.
- **Phase 3 — Desktop & Storefront Release:** Wrap web build with Electron or Tauri (`SaveAdapter` desktop backend), optional English translation (`src/i18n/en.ts`), itch.io downloadable build, and potential Steam release prep.
- **Phase 4 — Gameplay Expansion (Optional):** Interactive PCB/workshop grid mode or soldering/QA mini-games built on top of the same `src/core/` architecture.
