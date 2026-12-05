"""Per-tile overlays cut from the board art using the PSD tile masks:
- tiles/desat_<id>.webp : desaturated, slightly dimmed terrain (pesticide-harmed look, DEC1 'Coding Systems')
Bounding boxes are written back into src/data/boardGeometry.json as tile.overlay = [x, y, w, h]."""
import json, numpy as np, cv2
from PIL import Image, ImageEnhance
from psd_tools import PSDImage
W, H = 2048, 1611
board = Image.open("public/assets/terrain/board.webp").convert("RGBA")
desat = ImageEnhance.Brightness(ImageEnhance.Color(board).enhance(0.12)).enhance(0.92)
d = np.array(desat)
# warm-grey cast reads as "poisoned" rather than plain grey
d[..., 0] = np.clip(d[..., 0] * 1.04 + 6, 0, 255); d[..., 2] = np.clip(d[..., 2] * 0.9, 0, 255)
psd = PSDImage.open("reference/Art Assets/Map/board_psd_format.psd")
layers = {l.name: l for l in psd}
geo = json.load(open("src/data/boardGeometry.json"))
for t in geo["tiles"]:
    a = np.array(layers[str(t["id"])].topil().convert("RGBA"))[..., 3]
    m = np.array(Image.fromarray(a).resize((W, H), Image.BILINEAR)) > 100
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8))
    m = (lab == 1 + np.argmax(st[1:, 4])).astype(np.float32)
    m = cv2.GaussianBlur(m, (7, 7), 0)
    ys, xs = np.where(m > 0.01)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    rgba = d[y0:y1, x0:x1].copy()
    rgba[..., 3] = (rgba[..., 3] / 255.0 * m[y0:y1, x0:x1] * 255).astype(np.uint8)
    Image.fromarray(rgba).save(f"public/assets/terrain/tiles/desat_{t['id']}.webp", "WEBP", quality=85)
    t["overlay"] = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]
json.dump(geo, open("src/data/boardGeometry.json", "w"), separators=(",", ":"))
print("ok", len(geo["tiles"]))
