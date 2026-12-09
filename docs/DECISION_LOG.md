# Decision log

"Team" = taken from team materials. "Dev" = developer judgement (provisional unless confirmed).

| ID | Date | Decision | Origin | Why |
|---|---|---|---|---|
| D-001 | 2026-12-04 | Dec 1 "Systems Layout for Programming" is the mechanics authority; Dec 3 workbook is the dialogue authority | Dev (from document purpose) | Dec 1 is addressed to programming; workbook is a tutorial script |
| D-002 | 2026-12-04 | Board = `board-print.pdf` image; hit areas = PSD layers 1–24 | Team art, Dev method | Pixel-aligned (IoU 0.9995); keeps the art team's exact shapes |
| D-003 | 2026-12-04 | Adjacent = drawn outlines within 28 board px | Dev | Tiles are separate ovals; 28 px separates touching borders from open valleys/bays. Graph is connected. Editable in `export_board_assets.py` |
| D-004 | 2026-12-04 | Turn order: island phase → Corpteva → Tourists → Locals → Birds | Dev from DECK 6 + INIT | RULE_CONFLICTS #4 |
| D-005 | 2026-12-04 | All numeric gaps filled in `config.ts` and marked PROVISIONAL | Dev | Single place for Mechanics to change |
| D-006 | 2026-12-04 | Local hot-seat play, no AI, no network | Dev | Design says 4 players; no networking specified |
| D-007 | 2026-12-04 | ʻokina U+02BB and kahakō in Hawaiian words | Dev + cultural brief | Sources type apostrophes; correct orthography is respectful and standard |
| D-008 | 2026-12-04 | Team drawings used as the game pieces, unchanged in style | Team art | Fidelity to the art team; flat discs only frame them |
| D-009 | 2026-12-04 | No YouTube/Macaulay audio downloaded; procedural Web Audio + drop-in slots | Dev | Licences do not allow redistribution; see AUDIO_MANIFEST |
| D-010 | 2026-12-04 | Unnamed tiles shown as "Tile N" | Dev | Do not invent place names |
| D-011 | 2026-12-04 | Tutorial = Waiʻaleʻale + each faction speaking the writers' round 1/2 lines during a real game, plus How to Play reference | Team text, Dev format | Writers wrote exactly these beats; keeps tutorial true to rules |
| D-012 | 2026-12-04 | Tourist round-1 line: "$860" → "12 coins"; airport sentence omitted | Dev | Dec 1 rules: 12 coins, tourists start on tile 10 (no airport on the board). RULE_CONFLICTS #8 |
| D-013 | 2026-12-04 | Pesticide-harmed tiles use pre-rendered desaturated cut-outs | Team request (DEC1L), Dev method | Exact "less colourful" look without runtime masks |
| D-014 | 2026-12-04 | Research center marker drawn by developer (SVG) | Dev | No team art exists; flagged temporary (G-2) |
| D-015 | 2026-12-04 | Corpteva factory confirmation dialog; End-turn confirmation when nothing was done | Dev | Prevent accidental irreversible actions |
| D-016 | 2026-12-04 | Phaser board lazy-loaded | Dev | Menus load ~330 kB instead of 1.7 MB |
| D-017 | 2026-12-04 | Keyboard picker lists lit tiles by name | Dev | Board actions usable without a mouse |
| D-018 | 2026-12-05 | Turn guidance is computed from engine state (`src/engine/guidance.ts`) and shown every turn, not only rounds 1–2 | Dev | Playtest: players did not know what to do. Deriving it from `validate`/`legalTargets` means it can never disagree with the rules |
| D-019 | 2026-12-05 | Every board click resolves to an action, a selection change or an explanation (`src/store/interaction.ts`); refusals use the engine's reason | Dev | Playtest: clicks did nothing. Rejected clicks never reach `applyAction` |
| D-020 | 2026-12-05 | Corpteva's factory targeting is armed automatically whenever a factory can still be started this turn (no "Build" button press needed) | Dev | The required round-1 factory was the most common dead end; the confirmation dialog still guards the irreversible choice |
| D-021 | 2026-12-05 | Spraying a tile on or next to a farm asks for confirmation | Dev | Extends D-015: destroying a Locals farm is irreversible |
| D-022 | 2026-12-05 | Removed the fixed tile inspector and the floating coach; replaced by a pointer-following hover card and the in-dock guide | Dev | Both panels covered tiles (1, 2, 8, 9, 18) and made them unclickable |
| D-023 | 2026-12-05 | Characters speak only the writers' text; all developer instructions are plain UI text. Waiʻaleʻale's vermin line (XLSX B12) is now shown at the start of round 2 | Dev + cultural guidelines | Avoid inventing words for a culturally significant figure |
| D-024 | 2026-12-05 | Disabled controls use `aria-disabled` and explain themselves when pressed | Dev | A disabled button that does nothing is itself a silent failure |
| D-025 | 2026-12-05 | First-time tips (one per mechanic, remembered per device) and a "Less help" toggle | Dev | Teach mechanics when they first appear; experienced players keep only the next-step line |
| D-026 | 2026-12-05 | `TurnFlags.actedWith` records which one-per-turn action was taken | Dev | Lets the panel mark exactly that action done; optional field, older saves still load |
| D-027 | 2026-12-08 | The Dec 7 revisions document (REV7) overrides DEC1 where they differ | Team (REV7) | It is the team's own correction after playtesting the online version; logged as RULE_CONFLICTS #26–33 |
| D-028 | 2026-12-08 | Back = per-turn undo stack of whole GameStates in the store (not in the engine or the save file) | Dev | States are immutable, so undo is exact; restored states get a new `eventSeq` and no events so the board and sounds never replay. Reloading a saved game starts a fresh history |
| D-029 | 2026-12-08 | A dice challenge locks the turn's history (cannot be taken back) | Dev, PROVISIONAL | Otherwise Corpteva could cancel a lost challenge and its cost. RULE_CONFLICTS #28 |
| D-030 | 2026-12-08 | With free movement, "featured" tiles get the full highlight (unvisited, affordable, vermin-free attractions for Tourists; tiles with something to do for Locals); every other legal tile gets a thin outline | Dev | Lighting all 24 tiles would carry no information |
| D-031 | 2026-12-08 | Locals: clicking a tile holding another Locals piece switches to it; clicking the selected piece's own tile keeps it there | Dev | Keeps piece selection by clicking. Moving onto another piece's tile is never needed to act there (that piece can stay and act), and remains available from the tile list |
| D-032 | 2026-12-08 | Story pages and hand-over cards scroll inside the window; navigation stays fixed; art shrinks on short windows | Dev | REV7 bug: the story page was taller than the window and the Next button could not be reached |
| D-033 | 2026-12-08 | Dice challenge left fair; `challengeCorptevaBonus` knob added at 0 | Dev | REV7 asked whether Corpteva can roll higher; the dice were verified fair; changing the odds is a Mechanics decision (RULE_CONFLICTS #33) |
| D-034 | 2026-12-09 | Vermin respawn: 2 new random infestations at the start of a round when none are left | Programming lead (request) | Without it the vermin could be cleared for good in rounds 1–2, removing a core threat. RULE_CONFLICTS #34 |
| D-035 | 2026-12-09 | Writers' vermin line (XLSX B12) "2 tiles at a time" shows the current spread rate (1) | Programming lead (request) | Same treatment as "$860" (D-012): dialogue numbers follow the rules |
