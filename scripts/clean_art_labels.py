"""Remove the handwritten caption strokes that sit beside three drawings.
Zones are fractions of the image (x0, y0, x1, y1); alpha components lying fully
inside the zone are erased, and the image is re-trimmed."""
import numpy as np, cv2
from PIL import Image
ZONES = {
    "public/assets/characters/tourist.png": (0.0, 0.86, 1.0, 1.0),
    "public/assets/ui/coins.png": (0.35, 0.68, 1.0, 1.0),
    "public/assets/ui/pesticide.png": (0.36, 0.76, 1.0, 1.0),
}
for path, (fx0, fy0, fx1, fy1) in ZONES.items():
    im = np.array(Image.open(path).convert("RGBA"))
    h, w = im.shape[:2]
    a = (im[..., 3] > 0).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(a)
    for i in range(1, n):
        x, y, ww, hh, _ = st[i]
        if x >= fx0 * w and y >= fy0 * h and x + ww <= fx1 * w + 1 and y + hh <= fy1 * h + 1:
            im[lab == i, 3] = 0
    ys, xs = np.where(im[..., 3] > 0)
    im = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    Image.fromarray(im).save(path, optimize=True)
    print(path, im.shape)
