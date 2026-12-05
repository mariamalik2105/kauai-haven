# Development progress

_Last updated 2026-12-05 (interaction & usability audit)._

## Done
- All reference files inspected (Program/ empty); docs in `docs/`.
- Asset pipeline: team drawings → transparent PNGs; board art + PSD tile masks → hit polygons, labels, adjacency; desaturated tile cut-outs; empty-nest variant.
- Rules engine (`src/engine`) per Dec 1 systems doc, all gaps configurable; 62 passing tests incl. 60 random full-game simulations and the interaction contract.
- Phaser 4 board: pan/zoom, hover, legal-target highlighting, pieces, tile-state overlays, animations, event effects.
- React UI: title → menu → setup → game → results; story & factions; how to play; settings (audio buses, guidance, hand-over cards, reduced motion); credits; autosave + continue; dice challenge; factory confirmation; keyboard tile picker.
- Procedural audio with faction turn cues; drop-in slots for licensed files.
- Browser walkthroughs (dev + production) with screenshot review.

## Interaction & usability audit (2026-12-05)
Triggered by the first playtest of the deployed build: on several turns the player did not know what to do, and clicking tiles did nothing.

### Bugs found (all fixed, with regression tests)
1. **Corpteva's tile clicks were silently ignored** unless the "Build a factory" card had been pressed first — on the required round-1 turn the board looked clickable but nothing happened. Factory targeting is now armed automatically while a factory can still be started (D-020).
2. **Tile 1 (Kīlauea) could not be clicked at 1440×900**: hovering it made the fixed tile panel grow over the tile, so the click landed on the panel. Tile 2 was covered by the same panel.
3. **The round-1/2 coach bubble covered tiles 8, 9 and 18** (and parts of 7 and 19).
4. **Every faction dropped invalid clicks silently** (`clickTile` simply returned): Birds after flying, Locals without a selected piece or after moving, Tourists on non-neighbours or after travelling, Corpteva outside build mode or on illegal sites. Disabled buttons and the locked End-turn button also did nothing when pressed.
5. Locals: clicking the selected piece's tile while a move was pending could silently do nothing; the selection could not be cancelled except by clicking the same piece again.
6. Engine reasons were generic in places ("Not enough coins.", "Locals move one tile at a time…" without saying which tiles); Tourists clicking their own tile were told to move to an adjacent tile.

### Changes
- `src/engine/guidance.ts` — turn guide per faction (next step, Required/Optional/Done/Not-available steps with engine reasons, board task and legal targets, End-turn status), tile previews for hover, tourist route hints. Memoised per state.
- `src/store/interaction.ts` — click resolution: act, confirm, select, put down, refuse with reason + hint, or inspect.
- Store: feedback callouts, confirmation for factory sites and farm-destroying sprays, Esc/Cancel, board flash and target nudge.
- Board: legal targets with dark-halo/faction/white outlines and a light veil on everything else; hover state; selected/selectable Locals pieces; rust flash on refusal; "not-allowed"/"help" cursors; camera leaves room for the prompt banner.
- UI: guide card in the dock (headline, detail, writers' lines, first-time tips, Less/More help), status pills on every action, explanatory End turn, prompt banner above the board, pointer-following hover card, click callouts, Help (`H`) opening on the active faction's live turn, turn card showing goal + first step, settings for detail level and tip reset. Inspector and coach removed (they covered tiles).
- Engine: more specific `validate` messages; `TurnFlags.actedWith` (optional).
- Tests: `tests/guidance.test.ts` (22). Browser: `scripts/ux_audit.mjs`.
- Rule ambiguities logged: RULE_CONFLICTS #22–25 (nothing invented; no rule changed).

### Unresolved
- Needs a real first-time-player playtest.
- RULE_CONFLICTS #22 (free factory after a lost first challenge) and #23 (Birds sharing a tile humans walk onto) need Mechanics' answer.
- Narrow screens (< 1100 px) work but the island is small.
- **Not deployed**: the live site still runs the previous build until reviewed.

## Open / blocked on the team
- Rule numbers marked PROVISIONAL (RULE_CONFLICTS) — especially factory cost (#5).
- Terrain image licence (ASSET_MANIFEST T-1) before public hosting.
- Species art, research-center art.
- Licensed audio files.
- Cultural review items.

## Possible next work
- Market price history sparkline for Corpteva.
- Per-faction "what changed since your last turn" diff on the hand-over card (currently shows the latest island events).
- Touch gestures (pinch zoom) for tablets.
- Screen-reader pass on the board picker and dock.
