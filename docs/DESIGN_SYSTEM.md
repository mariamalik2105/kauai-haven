# Design system

## Art direction
The game looks like the team's physical board brought to a table: the art team's shaded-relief island with hand-drawn region outlines, their flat hand-drawn pieces, and warm paper panels around it. Polish comes from composition, typography, motion and consistency — not from repainting the team's art in another style.

## Colour
| Token | Hex | Source / use |
|---|---|---|
| `--ocean` | #45818E | board-print.pdf background fill; procedural wave texture |
| `--ocean-deep` / `--ocean-night` | #21505A / #12323A | page background, overlays |
| `--paper` / `--paper-2` / `--paper-edge` | #F5EDDC / #EBDFC5 / #D6C39D | panels (with SVG grain) |
| `--ink` / `--ink-soft` / `--muted` | #1F2A28 / #4A5653 / #6D746E | text, outlines (matches the drawings' black outlines) |
| Birds | #E8B21F | DEC1: YELLOW |
| Locals | #2786C4 | DEC1: BLUE (XLSX header 00B0F0 deepened for contrast with white text) |
| Corpteva | #4C8A35 | DEC1: GREEN |
| Tourists | #CF3F33 | DEC1: RED |
| Vermin | #7A4A26 | DEC1: BROWN (tile haze + outline) |
| Volcano | #E2700E | DEC1: ORANGE (narrator) |

Colour is never the only cue: every faction also has its drawn portrait, its name, and a distinct token form (bird drawing; blue-ring disc with the hand; red-ring disc with the tourist; factory drawing).

## Typography
- **Comfortaa** 400/700 — UI and board numerals. It is the font of the numerals in `board-print.pdf`, so the board labels match the team's print exactly.
- **Fraunces** (variable, incl. italic) — titles, headings, numbers in stat blocks, quoted character dialogue.
- Minimum UI text 12.5 px; body 15–16 px; board numerals 46 px in board space.

## Components
- **Paper panel** `.paper`: grain + soft shadow, 16 px radius.
- **Buttons** `.btn`: pill, 2 px ink border, 3 px "pressed card" drop; `primary` (ink), `faction` (faction colour, white text). Icon buttons are 44 px circles.
- **Action card** `.action`: art icon + title + status pill + effect + cost. Pills: **Required** (ink), **Optional** (outline), **Done** (green), **Not available** (rust, with the engine's reason underneath). Unavailable cards use `aria-disabled`, stay focusable and explain themselves when pressed. Required cards get a faction-colour ring; cards acted on the board say "On the board" / "Choose a lit tile on the board" while armed.
- **Dock**: faction-coloured header (portrait, "Round N · your turn", goal) → **guide card** ("Next" headline, optional detail, writers' tutorial line or a first-time tip; "Less help / More help" toggle) → action cards → compact resources → faction extras (hatching list, market, itinerary with steps-away) → End-turn button with a status line ("Required: …" in rust, or what is still optional). Keyed per turn so each player starts at the top.
- **Back button** `.back-btn`: left of End turn in the dock footer, with an undo arrow. It takes back the last action of the current turn (also Ctrl+Z). It is dimmed with `aria-disabled` when there is nothing to take back, and pressing it then explains why (nothing done yet, or the dice were rolled).
- **Vermin note** `.vermin-note`: on every hand-over card, with the vermin drawing: where vermin spread this round and how fast they spread.
- **Prompt banner** `.prompt`: pill above the board with the faction chip, the current instruction, the number of lit tiles and a Cancel button while a selection is open. The camera reserves room for it.
- **Hover card** `.hover-card`: follows the pointer (flips at edges, `pointer-events: none`): tile number/name, what is there, and a green "Click: …" or rust "Cannot …" preview with cost and consequences.
- **Callout** `.callout`: feedback for every click — green (done; the chronicle line), rust (refused; the engine's reason + a hint), neutral (selection / inspection). Anchored at the click point, or under the banner for panel actions. Never blocks input.
- **Turn card**: full-screen hand-over between players, listing the island's events since the last turn.
- **Voice bubble** (inside the guide card): the writers' lines only — Waiʻaleʻale's welcome (round 1) and vermin introduction (round 2), each faction's round-1/round-2 line. Clamped to 4 lines with "Read all". Developer-written instructions are never put in a character's mouth.
- **Chips**: small labelled facts; **Die**: pip die with roll animation.

## Board rendering
- Board art at native 2048×1611, island-framed camera, drag to pan, wheel/buttons/keys (+ − 0) to zoom.
- Tile states: vermin = brown haze + darker outline + vermin drawing; repellent = pale blue wash + the repellent cloud with rounds-left badge; pesticide = the tile swaps to a desaturated cut-out of itself (team request) + bottle marker.
- While a tile must be chosen, non-target tiles get a light ink veil (20 %) and legal targets a pulsing fill plus a three-layer outline (dark halo, faction colour, white hairline) so they read on any terrain; contested factory sites are white. When almost every tile is legal (Tourists and Locals move anywhere, REV7), only the *featured* tiles get that treatment (attractions still open to the Tourists; tiles where a Locals piece could act) and every other legal tile gets a thin faction-colour outline. Hovering a target brightens it; hovering a non-target shows a muted outline and a not-allowed cursor. A refused click flashes the tile rust.
- Locals: selectable pieces have pulsing faction rings; the selected piece gets a white ring and its tile a white outline; the others dim.
- Pieces sit on a ring around each numeral so numbers stay readable.
- Motion: bird flies along an arc with wing flaps; walkers hop; new pieces pop in; removed pieces shrink away; events ripple the tile; VP gains float up with the team's VP coin. "Reduce motion" (or the OS setting) disables all of it.

## Layout
Desktop/laptop first. Nothing that reacts to hover sits over the island: the old fixed tile panel (which grew over tile 1 on hover) and the round-1 coach bubble (which covered tiles 8, 9 and 18) were removed. The chronicle starts collapsed to one line; zoom buttons sit at the right edge. Under 1100 px wide the dock moves to the bottom and the chronicle hides; under 560 px a note recommends a larger screen.
