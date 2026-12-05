# Development progress

_Last updated 2026-12-05 (branch `feature/kauai-haven`)._

## Done
- All reference files inspected (Program/ empty); docs in `docs/`.
- Asset pipeline: team drawings → transparent PNGs; board art + PSD tile masks → hit polygons, labels, adjacency; desaturated tile cut-outs; empty-nest variant.
- Rules engine (`src/engine`) per Dec 1 systems doc, all gaps configurable; 40 passing tests incl. 60 random full-game simulations.
- Phaser 4 board: pan/zoom, hover, legal-target highlighting, pieces, tile-state overlays, animations, event effects.
- React UI: title → menu → setup → game → results; story & factions; how to play; settings (audio buses, guidance, hand-over cards, reduced motion); credits; autosave + continue; dice challenge; factory confirmation; keyboard tile picker.
- Procedural audio with faction turn cues; drop-in slots for licensed files.
- Browser walkthroughs (dev + production) with screenshot review.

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
