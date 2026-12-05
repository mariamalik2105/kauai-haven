# Test report — 2026-12-05

## Automated (Vitest) — `npm test`
**40 / 40 passed** (`tests/engine.test.ts`).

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
| Simulation | 60 seeded random games of legal moves: every listed legal action applies; coins/stock never negative; Locals pieces = standing structures; eggs only in nests; no nests on factories; games progress |
| Save/resume | round-trip; corrupt JSON, wrong version and invalid tile rejected |

## Browser checks (Microsoft Edge via playwright-core)
- `scripts/shoot.mjs` (dev): title → menu → setup → Corpteva build-mode → factory confirm → Tourists buy/travel/visit → Locals select/move → Birds fly/nest → zoom. **No console errors.**
- `scripts/autoplay.mjs` (dev, seed 11): full game to the results screen in 11 rounds (Corpteva 12, Birds 8, Tourists 6, Locals 3), including a dice challenge with a tied re-roll. **No console errors.**
- `scripts/check_prod.mjs` (production build via `vite preview`): flow to Corpteva's first turn + keyboard picker. **No errors, no failed requests, dev hook absent.**
- Screenshots reviewed at 1600×900, 1440×900 and 1280×800. Fixed after review: Enter on the title skipped the menu; invisible back arrow; tokens covering numerals; camera framing; "Corpteva’ turn"/"The Corpteva win" grammar; truncated resource labels.

## Lint / types / build
`npm run lint` clean · `tsc -b` clean · `npm run build` succeeds (main 332 kB, Phaser chunk 1.38 MB lazy).

## Not yet verified
- Real audio output (headless browser; WebAudio code paths run without errors but were not listened to).
- Physical touch devices and Safari/Firefox.
- Screen-reader walkthrough.
- Balance: random play shows Corpteva tends to win; balance depends on the provisional factory cost (RULE_CONFLICTS #5) and was deliberately not tuned without the Mechanics team.

## Known issues
- When the action dock is taller than the window it scrolls; at 1280×800 the resources can scroll out of view while acting.
- The research-center marker is a developer stand-in (ASSET_MANIFEST G-2).
