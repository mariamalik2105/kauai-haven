# Kauaʻi Haven

A four-player asymmetrical digital board game set on the island of Kauaʻi, made for the Decolonial Game Design course (Fall 2026). Birds, Locals, Corpteva and Tourists share one island while vermin spread across it; the first faction to 10 victory points wins.

## Play
```powershell
npm install
npm run dev
```
Open the printed URL, press any key, choose **New game**, and pass the device between the four players. The panel on the left always says what to do next; lit tiles are the ones you can choose, and hovering any tile shows what a click would do. **Help** (or `H`) explains the current turn for the active faction.

### Controls
| Action | Mouse | Keyboard |
|---|---|---|
| Act on a lit tile | Click it | Action panel → "Choose a tile by name" |
| Take back the last action this turn | Back (next to End turn) | `Ctrl+Z` |
| Cancel a selection (piece, spray, pending choice) | Cancel button above the board | `Esc` |
| Help for the current turn | Help button | `H` |
| Pan / zoom | Drag / scroll wheel or the ± buttons | `+` `-`, `0` shows the whole island |
| Inspect a tile | Hover (or click when no board action is pending) | Focus a tile name in the picker |
| Continue a hand-over card | Begin turn | `Enter` / `Space` |

## Factions
- **Birds** (start at 7 VP) — fly anywhere open, build nests, lay eggs; each hatch is +1 VP.
- **Locals** — move one piece a turn (anywhere, or keep it where it is) to repel vermin, restore pesticide-harmed land, or carry eggs to the research center (+1 VP each).
- **Corpteva** — earn coins, produce pesticide, sell it, and build factories (+3 VP each); building next to the Locals triggers a dice challenge.
- **Tourists** — 20 coins to buy pesticide, travel anywhere and visit attractions (tiles 2, 3, 5, 7, 9, 11, 15, 17, 21: 1 VP each; Waiʻaleʻale 5 VP).

Full rules: in-game **How to play**, or [docs/GAME_SPECIFICATION.md](docs/GAME_SPECIFICATION.md). Values the team has not finalised are listed in [docs/RULE_CONFLICTS.md](docs/RULE_CONFLICTS.md) and live in [src/engine/config.ts](src/engine/config.ts).

## Architecture
- `src/engine/` — pure TypeScript rules engine (seeded RNG, validation with player-facing reasons, versioned saves).
- `src/game/BoardScene.ts` — Phaser 4 renderer of the team's board; reads state, never owns it.
- `src/store/` — Zustand stores bridging engine, React and Phaser.
- `src/screens/`, `src/components/` — React interface. `src/audio/` — Web Audio manager.
- `scripts/` — Python asset pipeline and Edge-based browser checks.

```powershell
npm test         # engine + guidance/interaction tests
node scripts/ux_audit.mjs   # with `npx vite --port 5199` running: real-click interaction audit
npm run lint
npm run build
```
Deployment: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Credits
Project leads: Eliane Bettocchi and Evan Torner · Art & Assets: Grace Mangiacarne, Julia Semple, Brooke Stephenson · Programming: Maria Malik · Mechanics & Systems: Carter James · Writing: Zach Shultz, Elise Meyer · Cultural Research & Outreach: Farangiz Khabibullaeva, Swastik Sapkota.

Fonts: Comfortaa and Fraunces (SIL OFL). Audio is synthesized in the browser; see [docs/AUDIO_MANIFEST.md](docs/AUDIO_MANIFEST.md).
