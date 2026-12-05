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
