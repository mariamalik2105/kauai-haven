# Deployment

## Run locally
```powershell
npm install
npm run dev        # http://localhost:5173
npm test           # engine tests
npm run build      # production build to dist/
npm run preview    # serve dist/ at http://localhost:4173
```
Node 20+ recommended. The game is a static site: no server or API keys.

## Host publicly
Any static host works (GitHub Pages, Netlify, Vercel, university web space). Upload the contents of `dist/`.
- Hosting under a sub-path (e.g. `https://user.github.io/kauai-haven/`):
  ```powershell
  $env:BASE_PATH = '/kauai-haven/'; npm run build
  ```
- Saves and settings use the browser's localStorage (per device/browser).

## Before making it public — checklist
- [ ] Confirm the source and licence of the board's terrain imagery with the art team (ASSET_MANIFEST T-1).
- [ ] Confirm the art team is happy for their drawings to be published.
- [ ] Do not publish `reference/` or `docs/extracted/` (both git-ignored).
- [ ] If licensed audio files are added to `public/assets/music|sounds`, add their attribution to the Credits screen.
- [ ] Run `npm test`, `npm run lint`, `npm run build`, then `node scripts/check_prod.mjs` against `npm run preview` (needs Microsoft Edge).

## Asset pipeline (only needed if team source files change)
```powershell
python -m venv .venv; .venv\Scripts\pip install python-docx python-pptx openpyxl pymupdf pillow psd-tools opencv-python-headless scipy
.venv\Scripts\python scripts\extract_drawn_art.py
.venv\Scripts\python scripts\clean_art_labels.py
.venv\Scripts\python scripts\make_empty_nest.py
.venv\Scripts\python scripts\build_board_geometry.py
.venv\Scripts\python scripts\export_board_assets.py
.venv\Scripts\python scripts\export_tile_overlays.py
```
