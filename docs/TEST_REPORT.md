# Test report — 2026-12-08 (Dec 7 revisions), updated 2026-12-09

**2026-12-09 vermin follow-up: 70 / 70 passed.** Two new tests:
- With no vermin left, exactly 2 new infestations appear at the start of the next round. This was checked over 40 seeds, and they never landed on 1, 4, 10, 20, a factory, or a repellent or pesticide tile. Each was logged as "Vermin return".
- While any infestation remains, the vermin spread as usual and do not respawn.


## Summary
- **Vitest: 68 / 68 passed.** That is `tests/engine.test.ts` (43) and `tests/guidance.test.ts` (25). The earlier suite's cases were updated to the revised rules (REV7).
- **Browser audit (`node scripts/ux_audit.mjs`): all checks passed.** It covers all four factions at 1440, 1280, 1920 and 1024 px wide, and 3 random-click games:
  - seed 101: 989 clicks, winner in round 14;
  - seed 102: 345 clicks, round 6;
  - seed 103: 418 clicks, round 8.
  - None had an unanswered click or a refused click that changed the game.
  - Seed 102 first stopped once on a 30-second browser timeout while the machine was heavily loaded. It passed when re-run on its own.
- **Layout check (`node scripts/layout_check.mjs`, new): all passed.** It tests 1366×640, 1280×600, 1024×600, 800×560 and 1440×900. The same script against the live site reproduced the reported bug with 11 failures: the Next button could not be reached on story pages 3 and 12 (and 6, 8 and 11 at 800×560).
- `npm run lint` clean · `tsc -b` + `npm run build` succeed.

## New and changed cases for the Dec 7 revisions
| Revision | Test |
|---|---|
| Vermin spread 1 tile per round | from round 2 exactly one new adjacent vermin tile; pesticide still blocks; nests still destroyed |
| Corpteva +1 pesticide every turn | round-1 stock is 1 start + 1 produced; income and production every turn |
| Tourists 20 coins | setup; purchase and visit arithmetic use `startCoins` |
| Tourists travel anywhere | far tile and vermin tile allowed; own tile refused; one trip per turn; guide lists the open attractions with the most valuable first; vermin attraction not highlighted and its hover says it cannot be visited |
| Scoring tiles | `ATTRACTIONS` keys are exactly 2, 3, 5, 7, 9, 11, 15, 17, 21, 24; 17 can be visited; a non-attraction and a vermin attraction cannot |
| Locals move anywhere / stay | any tile legal; staying is logged and the piece can act there; clicking the selected piece's tile keeps it there; clicking another piece's tile switches to it; tiles with something to do are featured |
| Back button | store undo steps back through the turn and restores the exact earlier state, with a higher `eventSeq` and no events (nothing replays); with nothing left it explains and changes nothing; End turn clears the history; a dice challenge cannot be taken back |
| Dice fairness (REV7 question) | 2,000 seeded challenges: Corpteva wins 46–54 % |
| Interaction contract (6 random games, >10,000 clicks) | still holds with free movement and staying: every click is a legal action, a selection change or an explanation; no softlock |

Browser walkthrough additions: Back with nothing to take back; Tourists travel to Waiʻaleʻale (24) and Back returns them to Kapaʻa; a Locals piece stays at the research center, Back takes it back, then it moves; the hover preview for a far tile; the fuzzer also presses Back. After reviewing screenshots I fixed one layout problem: the Locals "selected piece" row overflowed the panel once the "Keep it here" button was added.

## Not yet verified
- A playtest of the revised rules with people. In all three random-click games Corpteva won, by round 6–14. Random clicks are not a balance test, but Corpteva now has twice the round-1 pesticide to sell, and the Tourists no longer need several turns to reach Waiʻaleʻale. Worth watching in the next playtest.
- Real audio output; physical touch devices; Safari/Firefox; screen readers.

---

# Previous report — 2026-12-05 (interaction & usability audit)

## Automated (Vitest) — `npm test`
**62 / 62 passed** — `tests/engine.test.ts` (40, rules) + `tests/guidance.test.ts` (22, new). The two long simulation tests have a 120 s timeout so they also pass on a busy machine.

| Area | Cases |
|---|---|
| Board data | 24 tiles; symmetric, connected adjacency |
| Setup (DEC1) | starting VP 7/0/0/0; Locals on 1/4/10/20 with structures; Corpteva factory on 6 + 1 pesticide; Tourists on 10 with 12 coins; vermin on exactly 2 tiles never 1/4/10/20 (200 seeds); deterministic seeds; Corpteva first with income |
| Turn control | out-of-turn actions rejected; Corpteva must place 2nd factory on turn 1; order and round advance |
| Corpteva | free first factory +3 VP; tile 6/occupied/second-build rejected; later cost; factory destroys nest+egg; dice challenge always decisive, winner effects (40 seeds); open-market sale once per turn; income & production |
| Tourists | buy (coins move to Corpteva, once per turn); adjacent travel; vermin blocks; visit once, cost/VP; Waiʻaleʻale 5/5; spray clears vermin, poisons tile, destroys adjacent farm and its piece; spray without pesticide / out of range rejected |
| Locals | must move before ending; one adjacent move per turn; repel +1 VP & 3-round block; restore +1 VP; collect egg +1 VP only with research center; one action per turn |
| Birds | humans/factory/pesticide block flight; any-distance flight into vermin allowed; nest then egg on later turn; no egg on vermin; hatch after 3 Birds turns +1 VP |
| Vermin | spread 2 adjacent from round 2; blocked by pesticide; destroy nests spread into |
| Victory | game ends at 10 VP; no further actions |
| Simulation | 60 seeded random games of legal moves: invariants hold |
| Save/resume | round-trip; corrupt JSON, wrong version and invalid tile rejected; **saves from before `actedWith` still load and guide** |
| **Regression: Corpteva clicks ignored** | a legal site click on turn 1 opens the confirmation; an illegal one explains why; the build step is Required and lights every legal site; after building, clicks are inspections naming what is left |
| **Locals** | click before selecting → reason + which pieces can reach the tile; select / put down / switch; non-adjacent destination names both tiles; only the action actually taken is marked done |
| **Tourists** | own tile → "already here"; after travelling, a click explains and points to Spray; spraying beside a farm asks for confirmation and previews the loss; nearest affordable attraction is named |
| **Birds** | first flight is "Land on the island"; occupied tile names who is there; guide advances to the nest |
| **Interaction contract** (6 random games, every state, every UI selection, all 24 tiles: >10 000 clicks) | every click is a legal action, a selection change or a non-empty explanation; dispatched/confirmed actions always validate; End-turn state matches the engine; **if the turn cannot end, a required step is available now (no softlock)**; every unavailable step has a reason; `legalActions` is never empty |
| **Nothing left to do** | Locals with no pieces are told to pass and can; Corpteva with no coins/stock is told nothing is available, and a tile click says what a factory costs |
| **Restrictions** | Tourists refused on vermin tiles and Birds on pesticide tiles, with the cause named |
| Tips | every tip text resolves (no `undefined`/`NaN`); tips stop once seen |

## Browser — `node scripts/ux_audit.mjs` (Microsoft Edge via playwright-core, dev build)
Real mouse clicks on board tiles (positions from the camera) and on panel controls.

**Scripted walkthrough of all four factions at 1440×900, 1280×800, 1920×1080 and 1024×768 — all checks passed.** Each step asserts the click changed the game, changed the selection, or showed feedback; that warnings never coincide with a state change; and that **no tile is covered by an HTML element before or during hover** (this is the check that caught bug 2 below).

| Faction | Exercised |
|---|---|
| Corpteva (round 1) | End turn blocked with reason; tile 6 and an occupied tile refused with reasons; contested site → confirmation → cancel; quiet site → build; post-build click → inspection |
| Tourists | non-adjacent and own tile refused; Spray without pesticide explained; Buy; second Buy explained; hover preview of an attraction; travel; post-travel inspection; Visit |
| Locals | End turn blocked; tile click before selecting explained; Repel before moving explained; select piece; non-adjacent destination refused; Esc puts the piece down; reselect and move; post-move inspection |
| Birds | Build nest before landing explained; humans and factory tiles refused; land; Lay egg without nest explained; Build nest |
| Help | `H` opens Help on the active faction's live turn guide |

**Random-click games** (seeds 101–103, hand-over cards off): 289, 209 and 454 clicks mixing random tiles, lit tiles, action cards and End turn, through factory challenges, confirmations and the dice dialog, to a **winner every time** (rounds 6, 6, 10). **0 silent clicks, 0 refused clicks that changed state, 0 console errors.**

Screenshots of every step are written to `docs/extracted/shots/ux/` (git-ignored) and were reviewed; fixes made after review: guide card scrolled off when a new turn began; narration pushing the action cards below the fold; "Victory" label truncated; inspection text that read as Waiʻaleʻale speaking; banner overlapping the score strip at 1024 px; hover preview contradicting the click for the selected piece's own tile.

Older checks (`scripts/shoot.mjs`, `scripts/autoplay.mjs`, `scripts/check_prod.mjs`) were updated for the renamed round-1 factory card.

## Lint / types / build
`npm run lint` clean · `tsc -b` clean · `npm run build` succeeds (see DEVELOPMENT_PROGRESS for sizes).

## Not yet verified
- A playtest with people who have never seen the game (the audit simulates this but is not a substitute).
- Real audio output; physical touch devices; Safari/Firefox; screen-reader walkthrough.
- Balance: random play still favours Corpteva (depends on provisional factory cost, RULE_CONFLICTS #5, and #22).

## Known issues
- Under 1100 px wide the island is small while the dock occupies the bottom 46 %; zoom works but the layout is laptop-first.
- The research-center marker is a developer stand-in (ASSET_MANIFEST G-2).
