"""Derive interactive tile geometry from the art team's board files.
- Tile masks: layers '1'..'24' of board_psd_format.psd (white fills drawn by the art team)
- Board coordinate space: the 2048x1611 board image embedded in board-print.pdf
  (verified pixel-aligned with the PSD canvas scaled by 2048/2646, IoU 0.9995)
- Label anchors: the Comfortaa-Bold numerals in board-print.pdf
Outputs src/data/boardGeometry.json and a pairwise gap table for adjacency review."""
import json, numpy as np, cv2, pymupdf
from psd_tools import PSDImage
from PIL import Image
W, H = 2048, 1611
psd = PSDImage.open("reference/Art Assets/Map/board_psd_format.psd")
layers = {l.name: l for l in psd}
pdf = pymupdf.open("reference/Art Assets/Map/board-print.pdf")
pg = pdf[0]
info = [i for i in pg.get_image_info(xrefs=True) if i["xref"] == 12][0]
bx0, by0, bx1, by1 = info["bbox"]
def page_to_img(x, y):
    return ((x - bx0) / (bx1 - bx0) * W, (y - by0) / (by1 - by0) * H)
labels = {}
for b in pg.get_text("dict")["blocks"]:
    for l in b.get("lines", []):
        for s in l["spans"]:
            t = s["text"].strip()
            if t.isdigit():
                x0, y0, x1, y1 = s["bbox"]
                labels[int(t)] = page_to_img((x0 + x1) / 2, (y0 + y1) / 2)
masks = {}
tiles = []
for n in range(1, 25):
    a = np.array(layers[str(n)].topil().convert("RGBA"))[..., 3]
    a = np.array(Image.fromarray(a).resize((W, H), Image.BILINEAR)) > 100
    cnt, lab, st, cen = cv2.connectedComponentsWithStats(a.astype(np.uint8))
    big = 1 + np.argmax(st[1:, 4])
    m = (lab == big).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    masks[n] = m
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)
    poly = cv2.approxPolyDP(c, 2.0, True)[:, 0, :]
    M = cv2.moments(m, binaryImage=True)
    cx, cy = M["m10"] / M["m00"], M["m01"] / M["m00"]
    # pole of inaccessibility: best point for tokens (far from edges)
    dt = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    py, px = np.unravel_index(np.argmax(dt), dt.shape)
    lx, ly = labels[n]
    tiles.append({"id": n, "polygon": poly.astype(int).flatten().tolist(),
                  "centroid": [round(cx), round(cy)], "anchor": [int(px), int(py)],
                  "inradius": round(float(dt.max())), "label": [round(lx), round(ly)],
                  "area": int(m.sum()), "dropped_px": int(st[1:, 4].sum() - st[big, 4])})
# pairwise gaps (px in board space)
gaps = {}
dts = {n: cv2.distanceTransform(1 - masks[n], cv2.DIST_L2, 5) for n in masks}
for i in range(1, 25):
    for j in range(i + 1, 25):
        g = float(dts[i][masks[j] > 0].min())
        gaps[f"{i}-{j}"] = round(g, 1)
json.dump({"width": W, "height": H, "tiles": tiles}, open("docs/extracted/board_geometry_raw.json", "w"))
json.dump(gaps, open("docs/extracted/board_gaps.json", "w"), indent=0)
for t in tiles: print(t["id"], "pts", len(t["polygon"]) // 2, "anchor", t["anchor"], "label", t["label"], "r", t["inradius"], "dropped", t["dropped_px"])
close = sorted([(v, k) for k, v in gaps.items() if v < 120])
print(close)
