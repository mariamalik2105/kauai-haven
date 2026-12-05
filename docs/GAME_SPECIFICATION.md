# Kauaʻi Haven — consolidated game specification

Implemented in `src/engine/` with every number in `src/engine/config.ts`.
Sources: **DEC1** = Dec 1 rules doc, top section "Systems Layout for Programming"; **DEC1L** = same doc, carried-over lower sections; **XLSX** = Dec 3 tutorial workbook (cell refs); **DECK** = 12_1 character deck (slide numbers). ⚠ = provisional developer decision (see RULE_CONFLICTS.md).

## Overview
- Four players, local hot-seat, ages 10+ (UNTITLED BIRD GAME.docx). Factions: **Birds** (yellow), **Locals** (blue), **Corpteva** (green), **Tourists** (red). **Vermin** (brown) are automated, "introduced by the Volcano" (orange). Colours: DEC1 §2.
- Narrator: **Mount Waiʻaleʻale**, the cooled volcano (XLSX B2, DECK 22).
- **Goal:** first faction to **10 victory points** wins (DEC1 §1). The game ends immediately.
- Board: 24 numbered tiles on the art team's map; adjacency derived from the drawn outlines (DECISION_LOG D-003).

## Starting set-up
| Item | Value | Source |
|---|---|---|
| Starting VP | Birds 7, Locals 0, Corpteva 0, Tourists 0 | DEC1 §1 (XLSX F5 says Corpteva 1 — conflict #1) |
| Vermin | 2 random tiles, never 1, 4, 10, 20 | DEC1 Vermin |
| Locals | 4 pieces on 1 Kīlauea (farm), 4 Hanalei (farm), 10 Kapaʻa (farm), 20 Research Center | DEC1 Locals |
| Corpteva | Factory on 6, 1 pesticide, 0 coins ⚠ | DEC1 Corpteva |
| Tourists | On tile 10, 12 coins | DEC1 Tourists, DEC1L Cost |
| Birds | Not yet on the board; first flight may go anywhere legal ⚠ | DEC1 ("Birds Start in tile." — number missing), XLSX D3 |

## Round structure ⚠
1. **Island phase** (from round 2): repellent timers −1; Corpteva market price moves ±1 within 0–3 ⚠; vermin spread.
2. Corpteva → Tourists → Locals → Birds (DECK 6 "Birds… move last"; INIT order; conflict #4).

## Vermin (automated)
- Each round spread to **2 random tiles adjacent** to existing vermin, farms included (DEC1; NOV24 "every round").
- Cannot spread into pesticide tiles (XLSX A12) or repellent-protected tiles (DEC1 Locals).
- Spreading onto a nest removes the nest (and its egg) (DEC1).
- Birds cannot lay eggs on vermin tiles; Tourists cannot enter or visit them (DEC1, XLSX A12).
- One pesticide or one repellent removes vermin from a tile (DEC1).

## Birds
- Per turn: **fly once** to any tile (not only adjacent) that is not occupied by Locals or Tourists (DEC1, XLSX D2), not pesticide-poisoned (XLSX I8), not a factory ⚠; and **one action**: build a nest, or lay an egg in a nest on the current tile (XLSX D3/D4, DECK 8–9).
- Eggs hatch after **3 Birds turns**: +1 VP (DEC1). Vermin, Locals collection or a factory remove eggs first.

## Locals
- Pieces = surviving farms + research center; losing a structure loses its piece (DEC1).
- Per turn: **move one piece to an adjacent tile** (required), then optionally one action where it lands (DEC1):
  - **Repel vermin** — remove vermin, tile protected 3 rounds, +1 VP.
  - **Restore** a pesticide tile, +1 VP.
  - **Collect an egg**, +1 VP — only while the research center stands.
- Pesticide used on or next to a farm destroys that farm (DEC1).

## Corpteva
- Start of turn: +1 coin (DEC1); +1 pesticide from round 2 (DECK 15, XLSX F2) ⚠ timing.
- First turn: **must place a second factory**, free ⚠, +3 VP (DEC1).
- Build a factory (one per turn) anywhere except tile 6, not on a tile with a player piece ⚠; destroys whatever is on the tile; +3 VP. Later factories cost **5 coins** ⚠ (no source gives a cost — conflict #5).
- **Challenge:** a factory on or next to a Locals farm/research center triggers a die roll, higher wins, ties re-rolled ⚠ (DEC1L, XLSX I4). Locals win → no factory, cost still paid. Corpteva wins → factory built, contested structures destroyed.
- Sell 1 pesticide per turn to the **open market** at the fluctuating price ⚠ (DEC1L "pseudorandom fluctuating stock market").
- Tourists' purchases pay Corpteva 1 coin each (DEC1).

## Tourists
- Each turn they may **buy 1 pesticide for 1 coin** from Corpteva's stock (DEC1).
- **Travel** one adjacent tile per turn ⚠, never into vermin.
- **Spray** pesticide on their tile or an adjacent vermin tile ⚠ range: removes vermin, poisons the tile (blocks Birds and vermin until restored).
- **Visit** the attraction on their tile once per game: tiles 2, 3, 5, 7, 9, 11, 15, 21 cost 1 coin → 1 VP; 24 Waiʻaleʻale costs 5 → 5 VP (DEC1).

## Tiles (DEC1 numbered list)
1 Kīlauea (farm) · 2 Kīlauea Lighthouse · 3 ʻAnini Beach · 4 Hanalei (farm) · 5 Keʻe Beach · 6 Corpteva's starting factory · 7 Polihale Beach · 8 Kauaʻi coffee farm · 9 Spouting Horn · 10 Kapaʻa (farm) · 11 Sleeping Giant Trail · 15 Waimea Canyon · 17 Red Dirt Waterfall (no price given → not visitable) · 20 Juliet Rice Wichman Botanical Research Center · 21 Wailua Falls · 24 Waiʻaleʻale. Tiles 12–14, 16, 18, 19, 22, 23 are unnamed.

## Interface requirements from the team (DEC1L "Coding Systems")
- Light up available spaces when a player moves → legal-target highlighting.
- Spaces harmed by pesticide look less colourful → desaturated tile overlay.
- Fluctuating market for Corpteva → market price panel.
- Turn sound cues (bird calls, crowd murmur, machinery, fire) → `src/audio`.
- A model for each player in occupied spaces → team-drawn tokens.
