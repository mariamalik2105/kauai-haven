# Asset manifest

Status key: **Original** = team artwork, unaltered except cut-out/resizing · **Derived** = produced from team artwork by a script · **Developer** = made by the developer as a stand-in · **Generated** = drawn procedurally at runtime.
All raster cut-outs keep transparency. Scripts are in `scripts/` and are deterministic.

| ID | File | Source | Category / use | Size (px) | Status | Processing | Permission |
|---|---|---|---|---|---|---|---|
| board | `public/assets/terrain/board.webp` | `Map/board-print.pdf` embedded image xref 12 + soft mask | Playable board | 2048×1611 | Original | Alpha mask applied, WebP q90 (`export_board_assets.py`) | Team art — **see note T-1** |
| board_full | `public/assets/terrain/board_full.jpg` | same, composited on the print's ocean colour #45818E | Title/menu backdrop | 1984×1403 | Derived | Numerals omitted, JPEG q86 | Team art — T-1 |
| desat_1…24 | `public/assets/terrain/tiles/desat_<n>.webp` | board.webp masked by PSD layers `1`…`24` | Pesticide-harmed tile look (DEC1L "less colorful") | per tile | Derived | Saturation 12%, warm cast (`export_tile_overlays.py`) | Team art |
| geometry | `src/data/boardGeometry.json` | PSD layers `1`…`24` + print numeral positions | Hit areas, anchors, labels, adjacency | — | Derived | Contours (ε=2px), pole of inaccessibility, gap ≤ 28px adjacency (`build_board_geometry.py`) | — |
| bird | `public/assets/birds/bird.png` | `Drawn Pictures Game Design.pdf` p1 | Birds token & portrait | 640×504 | Original | 4× render, background flood-filled out, label redacted (`extract_drawn_art.py`) | Team art |
| volcano | `public/assets/characters/volcano.png` | same, p1 | Waiʻaleʻale narrator | 581×640 | Original | same | Team art |
| corp | `public/assets/characters/corp.png` | p1 | Corpteva portrait | 327×640 | Original | same | Team art |
| tourist | `public/assets/characters/tourist.png` | p1 | Tourists token & portrait | 366×421 | Original | same + caption strokes removed (`clean_art_labels.py`) | Team art |
| locals | `public/assets/characters/locals.png` | p1 | Locals token & portrait | 543×353 | Original | same | Team art |
| nest | `public/assets/structures/nest.png` | p1 | Nest with egg | 640×546 | Original | same | Team art |
| nest_empty | `public/assets/structures/nest_empty.png` | nest.png | Nest without egg | 640×546 | Derived | Eggs inpainted, hollow shaded (`make_empty_nest.py`) | Team art |
| vermin | `public/assets/characters/vermin.png` | p2 "vernom logo" | Vermin marker | 640×391 | Original | same | Team art |
| egg | `public/assets/structures/egg.png` | p2 | Egg icon | 331×513 | Original | same | Team art |
| factory | `public/assets/structures/factory.png` | p2 "coorporation building" | Factory piece | 532×640 | Original | enclosed white cleared | Team art |
| farm | `public/assets/structures/farm.png` | p2 | Farm piece; "Restore" action icon | 640×548 | Original | enclosed white cleared | Team art |
| pesticide | `public/assets/ui/pesticide.png` | p2 | Pesticide item & marker | 640×597 | Original | caption removed | Team art |
| repellent | `public/assets/ui/repellent.png` | p2 | Repellent cloud | 640×307 | Original | same | Team art |
| coins | `public/assets/ui/coins.png` | p2 "money/tokens" | Coins | 292×162 | Original | caption removed | Team art |
| vp_coin | `public/assets/ui/vp_coin.png` | p2 | Victory point token | 207×207 | Original | same | Team art |
| food | `public/assets/ui/food.png` | p2 (papaya) | **Unused** — no food mechanic in the Dec 1 rules | 503×346 | Original | same | Team art |
| research_center | `public/assets/structures/research_center.svg` | — | Research center marker | vector | **Developer (temporary)** | Drawn in the team's flat thick-outline style | Replace with team art (gap G-2) |
| favicon | `public/favicon.png` | bird.png | Browser icon | 64×64 | Derived | Downscaled | Team art |
| waves | runtime canvas texture | — | Ocean surface | 512² | Generated | `BoardScene.makeWaveTexture` | — |
| fonts | `@fontsource/comfortaa`, `@fontsource-variable/fraunces` | npm | Comfortaa = the board-print numeral face; Fraunces for display text | — | Third-party | Self-hosted | SIL OFL 1.1 |

## Notes and gaps
- **T-1 (must resolve before public release):** the shaded-relief terrain under the board outlines was placed by the art team as an "Inserted Image" layer in `board_psd_format.psd`. Its original source (e.g. a map service or stock render) is not recorded. Ask the art team for the source and licence before hosting the game publicly.
- **Not used (copyright):** `Initial_Map_Sketch_Bettocchi.*` and `kauai unedited map.pdf` are drawn on a © 1980 United Airlines souvenir map; the mood board contains third-party photographs. They informed layout and style only.
- **G-1 Species art:** the writers name ʻakikiki, ʻakekeʻe, puaiohi and ʻiʻiwi, and the art team researched their nests, but there is one generic bird drawing. Spec for the art team: one illustration per species in the existing flat style — ʻakikiki (grey-brown back, pale underside, pink bill and legs, small creeper shape); ʻakekeʻe (yellow-green body, black mask around eyes and bill, slightly crossed bill tip, notched tail); puaiohi (thrush: dark olive-brown above, grey below, pinkish legs, pale eye-ring); ʻiʻiwi (scarlet body, black wings and tail, long down-curved salmon bill). Transparent PNG ≥ 600 px.
- **G-2 Research center:** team illustration wanted (the Juliet Rice Wichman Botanical Research Center), same format.
- **G-3 Tile illustrations:** the Dec 1 doc has an empty "Tile Attributes (Types of Tags)" heading; no per-tile terrain art exists. The board art already carries the landscape.
