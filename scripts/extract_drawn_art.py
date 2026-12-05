"""Extract the art team's hand-drawn game pieces from 'Drawn Pictures Game Design.pdf'
into transparent PNGs. Text labels are redacted (graphics and images are kept)."""
import pymupdf, numpy as np, cv2, sys
from PIL import Image
SRC = "reference/Art Assets/Drawn Pictures Game Design.pdf"
d = pymupdf.open(SRC)
for pg in d:
    for b in pg.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            for s in l["spans"]:
                pg.add_redact_annot(pymupdf.Rect(s["bbox"]))
    pg.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=pymupdf.PDF_REDACT_LINE_ART_NONE)
# name -> (page, approx bbox at 4x: x, y, w, h), output folder
ITEMS = {
  "volcano":      (0, (24,132,730,797), "characters"),
  "bird":         (0, (1346,171,1081,866), "birds"),
  "tourist":      (0, (1215,1233,434,562), "characters"),
  "corp":         (0, (26,1237,679,1271), "characters"),
  "nest":         (0, (1105,2143,901,779), "structures"),
  "locals":       (0, (208,2623,610,430), "characters"),
  "vp_coin":      (1, (53,65,275,275), "ui"),
  "vermin":       (1, (974,99,1008,651), "characters"),
  "pesticide":    (1, (11,525,818,781), "ui"),
  "egg":          (1, (1053,745,399,581), "structures"),
  "coins":        (1, (1640,776,377,261), "ui"),
  "repellent":    (1, (117,1272,1354,588), "ui"),
  "factory":      (1, (1553,1710,794,942), "structures"),
  "farm":         (1, (40,1795,1128,966), "structures"),
  "food":         (1, (851,2741,571,414), "ui"),
}
CLEAR_ENCLOSED = {'farm', 'factory', 'corp', 'pesticide'}
pages = []
for pi in range(2):
    pix = d[pi].get_pixmap(matrix=pymupdf.Matrix(4, 4), alpha=False)
    pages.append(np.frombuffer(pix.samples, np.uint8).reshape(pix.h, pix.w, 3).copy())
for name, (pi, (x, y, w, h), folder) in ITEMS.items():
    im = pages[pi]
    pad = 30
    x0, y0 = max(0, x - pad), max(0, y - pad)
    crop = im[y0:y + h + pad, x0:x + w + pad].copy()
    dist = 255 - crop.min(axis=2).astype(np.int16)
    near_white = (dist < 10).astype(np.uint8)
    n, lab = cv2.connectedComponents(near_white)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])).tolist()) - {0}
    bg = np.isin(lab, list(border))
    fg = (~bg).astype(np.uint8)
    # treat large enclosed white areas as background where the drawing has see-through gaps
    if name in CLEAR_ENCLOSED:
        n3, lab3, st3, _ = cv2.connectedComponentsWithStats(near_white)
        for i in range(1, n3):
            if st3[i, 4] > 1500: fg[lab3 == i] = 0
    # keep the main drawing: drop text remnants, specks and fragments of neighbouring drawings
    n2, lab2, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(fg, np.ones((9, 9), np.uint8)))
    keep = np.zeros_like(fg)
    biggest = st[1:, 4].max()
    hh_, ww_ = fg.shape
    for i in range(1, n2):
        x_, y_, w_, h_, a_ = st[i]
        touches = x_ <= 1 or y_ <= 1 or x_ + w_ >= ww_ - 1 or y_ + h_ >= hh_ - 1
        if a_ >= 0.04 * biggest and not (touches and a_ < 0.5 * biggest):
            keep[(lab2 == i) & (fg > 0)] = 1
    # soft alpha: anti-aliased fringe uses distance-from-white
    alpha = keep.astype(np.float32)
    fringe = cv2.dilate(keep, np.ones((3, 3), np.uint8)) & (~keep.astype(bool)).astype(np.uint8)
    alpha[fringe.astype(bool)] = np.clip(dist[fringe.astype(bool)] / 60.0, 0, 1)
    alpha = cv2.GaussianBlur(alpha, (3, 3), 0) * np.maximum(alpha, cv2.dilate(keep, np.ones((3,3),np.uint8)).astype(np.float32))
    ys, xs = np.where(alpha > 0.02)
    yy0, yy1, xx0, xx1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([crop, (alpha * 255).astype(np.uint8)])[yy0 - 0:yy1, xx0:xx1]
    img = Image.fromarray(rgba, "RGBA")
    img.thumbnail((640, 640), Image.LANCZOS)
    out = f"public/assets/{folder}/{name}.png"
    img.save(out, optimize=True)
    print(name, out, img.size)
