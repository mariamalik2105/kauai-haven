"""Export the playable board art and tile data.
Inputs : board-print.pdf (final board, embedded 2048x1611 image with alpha mask)
         docs/extracted/board_geometry_raw.json + board_gaps.json (scripts/build_board_geometry.py)
Outputs: public/assets/terrain/board.webp, public/assets/terrain/board_full.jpg (title backdrop)
         src/data/boardGeometry.json (polygons, anchors, labels, adjacency)"""
import json, pymupdf
from PIL import Image
ADJ_GAP_PX = 28  # tiles whose drawn outlines are within this many board px are adjacent (developer decision, see DECISION_LOG)
d = pymupdf.open("reference/Art Assets/Map/board-print.pdf")
base = pymupdf.Pixmap(d, 12); mask = pymupdf.Pixmap(d, d.extract_image(12)["smask"])
rgba = pymupdf.Pixmap(base, mask)
img = Image.frombytes("RGBA", (rgba.width, rgba.height), rgba.samples)
img.save("public/assets/terrain/board.webp", "WEBP", quality=90, method=6)
pg = d[0]; pix = pg.get_pixmap(matrix=pymupdf.Matrix(0.8, 0.8))
# backdrop without numerals: composite board image on the print's ocean colour
bg = Image.new("RGBA", (2480, 1754), (69, 129, 142, 255))
info = [i for i in pg.get_image_info(xrefs=True) if i["xref"] == 12][0]
x0, y0, x1, y1 = info["bbox"]
bg.alpha_composite(img.resize((round(x1 - x0), round(y1 - y0)), Image.LANCZOS), (round(x0), round(y0)))
bg.convert("RGB").resize((1984, 1403), Image.LANCZOS).save("public/assets/terrain/board_full.jpg", quality=86)
g = json.load(open("docs/extracted/board_geometry_raw.json"))
gaps = json.load(open("docs/extracted/board_gaps.json"))
adj = {t["id"]: [] for t in g["tiles"]}
for k, v in gaps.items():
    a, b = map(int, k.split("-"))
    if v <= ADJ_GAP_PX:
        adj[a].append(b); adj[b].append(a)
for t in g["tiles"]:
    t["adjacent"] = sorted(adj[t["id"]])
    t.pop("dropped_px", None)
g["adjacencyGapPx"] = ADJ_GAP_PX
g["source"] = "board_psd_format.psd layers 1-24 aligned to board-print.pdf embedded image"
json.dump(g, open("src/data/boardGeometry.json", "w"), separators=(",", ":"))
# connectivity check
seen = {1}; st = [1]
while st:
    n = st.pop()
    for m in adj[n]:
        if m not in seen: seen.add(m); st.append(m)
print("connected:", len(seen) == 24)
for t in g["tiles"]: print(t["id"], t["adjacent"])
