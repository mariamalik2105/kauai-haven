# Kauaʻi Haven — project instructions

Digital 4-player asymmetrical board game for a Decolonial Game Design course. Programming lead: Maria Malik.
The job is to implement the **team's** design faithfully, not to redesign it.

## Golden rules
- `reference/` holds the departments' original files. **Read-only. Never modify, rename or delete. Never commit it** (it is git-ignored).
- `docs/extracted/` holds text/image extractions of reference files (private consultation notes, copyrighted mood-board photos). Git-ignored; never publish.
- Never invent mechanics silently. Gaps are filled in `src/engine/config.ts`, marked `PROVISIONAL`, and logged in `docs/RULE_CONFLICTS.md` + `docs/DECISION_LOG.md`.
- No emoji or placeholder shapes as game pieces. Pieces use the art team's drawings (`public/assets/**`, extracted by `scripts/extract_drawn_art.py`).
- Hawaiian words use the ʻokina (U+02BB) and kahakō: Kauaʻi, Waiʻaleʻale, Kīlauea, Kapaʻa, Keʻe, ʻAnini, ʻakikiki, ʻakekeʻe, ʻiʻiwi. See `docs/CULTURAL_GUIDELINES.md`.
- Audio sources the team linked are YouTube/Macaulay pages: **do not download or redistribute them**. The game synthesizes its own audio (`src/audio/`), and accepts licensed drop-in files (see `docs/AUDIO_MANIFEST.md`).

## Authority of sources (see docs/RULE_CONFLICTS.md)
0. `Program/Revisions to the Online Version -- Dec 7 2026.docx` ("REV7") — the team's playtest corrections; overrides (1) on the points it covers (RULE_CONFLICTS #26–33).
1. `Rules and System/December 1 2026 Kauai Haven System - Copy.docx`, top section "Systems Layout for Programming" — mechanics authority.
2. `Written Materials/Kaua'i Haven1203newest.xlsx` (Dec 3) — tutorial/dialogue authority; its numbers lose to (1) where they conflict.
3. `Written Materials/12_1 Character Introductions and Game Background.pptx` — character text.
4. Board: `Art Assets/Map/board-print.pdf` (visual) + `board_psd_format.psd` layers 1–24 (tile masks).

## Architecture
- `src/engine/` pure TypeScript rules: `config.ts` (all numbers), `types.ts`, `game.ts` (createGame / validate / applyAction / legalActions), `rng.ts` (seeded), `save.ts` (versioned saves). No DOM.
- `src/data/` board geometry (generated JSON), tile names, narrative text.
- `src/store/` Zustand stores: game (authoritative GameState + UI selection), settings (persisted).
- `src/game/` Phaser 4 board scene; renders GameState, never owns rules state.
- `src/screens/`, `src/components/` React UI. `src/audio/` WebAudio manager.
- `scripts/*.py` asset pipeline (run with `.venv/Scripts/python.exe`).

## Commands
- `npm run dev` · `npm test` · `npm run build` · `npm run lint`
- Rebuild board data: `python scripts/build_board_geometry.py && python scripts/export_board_assets.py`

## Phaser 4 notes
Phaser 4.2.1 — filters via `gameObject.enableFilters().filters.internal.addColorMatrix()` (no `preFX`). Verify APIs in `node_modules/phaser/types/phaser.d.ts` before using Phaser 3 examples.

## Keep updated
`docs/DEVELOPMENT_PROGRESS.md` (status/next steps), `docs/DECISION_LOG.md`, `docs/TEST_REPORT.md` after every work session.
