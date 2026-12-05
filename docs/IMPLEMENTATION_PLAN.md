# Implementation plan

| Phase | Scope | Acceptance criteria | Status |
|---|---|---|---|
| 1 Source discovery | Inspect all reference files; extract text, art, links | RESOURCE_INVENTORY, GAME_SPECIFICATION, RULE_CONFLICTS written; every rule traceable | Done |
| 2 Planning | Architecture, data model, board representation, design system | CLAUDE.md, DESIGN_SYSTEM, DECISION_LOG | Done |
| 3 Assets | Board image, tile masks/adjacency, team drawings as transparent pieces, overlays | ASSET_MANIFEST; geometry JSON; pieces render cleanly | Done (gaps G-1, G-2, T-1 open) |
| 4 Engine | All four factions, vermin, rounds, victory, save | Vitest suite green incl. simulations | Done |
| 5 Board & UI | Phaser board, interactions, faction docks, feedback | Every action reachable by mouse and keyboard; illegal actions explained | Done |
| 6 Full experience | Title/menu, setup, story, guidance, rules, results, settings, credits | Complete game from title to results | Done |
| 7 Polish | Animation, audio, typography, transitions | Screenshot review clean; reduced-motion respected | Done for this build; continue with team art |
| 8 QA | Tests, browser playthroughs, accessibility, rule fidelity | TEST_REPORT | Done (see "Not yet verified") |
| 9 Deployment | Production build, hosting guide, permissions | DEPLOYMENT checklist | Build ready; public release blocked on T-1 |

## Next milestones (need team input)
1. Mechanics answers to RULE_CONFLICTS #1–#7, #12–#15 → update `src/engine/config.ts` and tests.
2. Art: species illustrations (G-1), research center (G-2), terrain source (T-1).
3. Audio: licensed files for the team's chosen tracks.
4. Cultural review of the checklist items in CULTURAL_GUIDELINES.
