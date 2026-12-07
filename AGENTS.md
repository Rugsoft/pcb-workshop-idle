# Agent Instructions — PCB Workshop Idle

## Project Status

- **Current Phase:** Design and implementation plan are **approved**. **Zero application code has been written yet.**
- **Starting Point:** Begin at **Task 1** in `docs/superpowers/plans/2026-12-06-pcb-workshop-idle-plan.md`.

## Source of Truth (Read Before Coding)

1. **Design Specification:** `docs/superpowers/specs/2026-12-06-pcb-workshop-idle-design.md`
2. **Implementation Plan:** `docs/superpowers/plans/2026-12-06-pcb-workshop-idle-plan.md`

## Execution Mode

- Execute Tasks **1 through 7** sequentially in **native mode** (one task at a time, in order).
- Follow strict **TDD**: write failing tests -> confirm failure -> implement minimal passing code -> run tests and `npm run typecheck` -> make a Conventional Commit.
- **Learning-oriented pacing:** The creator is learning while building. If the user asks to go step-by-step or stop after a task to review/learn, complete only that task, explain what was built clearly, and wait before moving on.

## Non-Negotiable Architecture & Product Constraints

- **Tech Stack:** Vite + TypeScript (`"strict": true`, no `any`) + Vitest + `break_infinity.js` + Vanilla HTML/CSS + Canvas 2D + Web Audio API. **No React/Vue/Svelte or heavy UI frameworks in v1.**
- **Strict Separation:** `src/core/` and `src/data/` MUST contain pure TypeScript only — **zero imports** from DOM, Canvas, `window`, or `localStorage`.
- **Language Split:**
  - All game UI strings: **neutral Spanish only**, exclusively through `src/i18n/es.ts` and `t(key, params?)`.
  - All source code, identifiers, comments, tests, documentation, and commit messages: **English**.
- **Core Game Rules:**
  - Unified `Boards` stream continuously auto-sells into `Money`; Workshop Orders run in parallel without diverting regular sales.
  - Stability is passive mitigation via upgrades only in v1, strictly clamped to `[0.50, 1.00]`.
  - Pacing target: **30–60 active minutes** to Stage 3 and first Prestige (verified by headless progression test in Task 3).
  - Diorama Canvas internal resolution: `320x180`, `imageSmoothingEnabled = false`, CSS `image-rendering: pixelated`, behind a `SpriteRegistry` seam for Phase 2 PNGs.
- **Scope Guard (Do NOT Build in v1):**
  - Do NOT build the Phase 2 AI pixel-art CLI pipeline or generate PNG assets yet (v1 uses crisp procedural pixel art).
  - Do NOT add Electron/Tauri desktop packaging, Steamworks, or spatial PCB/floor grid mechanics in v1.
- **Git Discipline:** Use Conventional Commits (`chore:`, `feat:`, `test:`, `fix:`). Never include `Co-Authored-By` or AI attribution lines in commit messages.

## Environment Notes

- Primary OS: Windows (PowerShell 5.1, Node v26+, npm 11+, Git 2.56+).
- In PowerShell 5.1, separate sequential commands with `;` instead of `&&`.
