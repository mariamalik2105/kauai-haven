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
- **Action card** `.action`: art icon + title + description + cost; dashed border and a red reason line when unavailable; tinted when "armed" (awaiting a board click); muted with a check when done.
- **Dock**: faction-coloured header with the team portrait, resources (2-column), steps, end-turn button in the faction colour.
- **Turn card**: full-screen hand-over between players, listing the island's events since the last turn.
- **Coach bubble**: speech bubble with the faction's or Waiʻaleʻale's portrait.
- **Chips**: small labelled facts; **Die**: pip die with roll animation.

## Board rendering
- Board art at native 2048×1611, island-framed camera, drag to pan, wheel/buttons/keys (+ − 0) to zoom.
- Tile states: vermin = brown haze + darker outline + vermin drawing; repellent = pale blue wash + the repellent cloud with rounds-left badge; pesticide = the tile swaps to a desaturated cut-out of itself (team request) + bottle marker.
- Legal targets pulse in the active faction's colour; contested factory sites pulse white; hover = cream outline.
- Pieces sit on a ring around each numeral so numbers stay readable.
- Motion: bird flies along an arc with wing flaps; walkers hop; new pieces pop in; removed pieces shrink away; events ripple the tile; VP gains float up with the team's VP coin. "Reduce motion" (or the OS setting) disables all of it.

## Layout
Desktop/laptop first. Under 1100 px wide the dock moves to the bottom and side panels hide; under 560 px a note recommends a larger screen.
