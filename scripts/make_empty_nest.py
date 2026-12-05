"""Derive an empty-nest image from the art team's nest drawing (eggs removed, hollow shaded)."""
import numpy as np, cv2
from PIL import Image
im = np.array(Image.open("public/assets/structures/nest.png").convert("RGBA"))
rgb = im[..., :3].copy(); a = im[..., 3]
white = ((rgb.min(axis=2) > 185) & (a > 0)).astype(np.uint8)
white = cv2.dilate(white, np.ones((11, 11), np.uint8))
ys, xs = np.where(white > 0)
cx, cy = xs.mean(), ys.mean(); rx, ry = (xs.max() - xs.min()) * 0.62, (ys.max() - ys.min()) * 0.55
yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]]
ell = np.clip(1 - (((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2), 0, 1)
# fill with nest texture sampled by inpainting, then smooth hollow shading
fill = cv2.inpaint(rgb, (white * 255).astype(np.uint8), 15, cv2.INPAINT_TELEA)
blend = cv2.GaussianBlur(white.astype(np.float32), (21, 21), 0)[..., None]
out = rgb * (1 - blend) + fill * blend
shade = (ell ** 0.6)[..., None]
out = out * (1 - 0.45 * shade) + np.array([70, 40, 15]) * 0.45 * shade
Image.fromarray(np.dstack([np.clip(out, 0, 255).astype(np.uint8), a])).save("public/assets/structures/nest_empty.png", optimize=True)
