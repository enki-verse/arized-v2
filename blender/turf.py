"""Paints the turf that lies between the modelled blades of grass: a square seen from straight above, that joins up with itself.
Plain Python with Pillow and numpy, no Blender:  python blender/turf.py public/tex/turf_col.webp
Only its light and shade and a little of its colour are used; the greens themselves come from the land's own patches."""
import math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

N, K = 1024, 2  # size, and how much larger it is drawn
SIDE = N * K
rnd = np.random.default_rng(7)
im = Image.new("RGB", (SIDE, SIDE), (30, 34, 14))
d = ImageDraw.Draw(im)
COUNT = 30000
for i in range(COUNT):
    up = i / COUNT  # the later ones lie on top and catch more light
    x, y, a = rnd.random() * SIDE, rnd.random() * SIDE, rnd.random() * 2 * math.pi
    long = (28 + 95 * rnd.random() ** 1.5) * K * (0.75 + 0.35 * up)
    wide, bend = (2.0 + 2.6 * rnd.random()) * K, (rnd.random() - 0.5) * 1.5
    straw = rnd.random() < 0.13
    tip = np.array([178, 160, 92] if straw else [112 + 45 * rnd.random(), 142 + 34 * rnd.random(), 48 + 20 * rnd.random()]) * (0.3 + 0.7 * up ** 0.8) * (0.8 + 0.4 * rnd.random())
    root, px, py = np.array([26, 32, 12]), x, y
    STEPS = 5
    for s in range(STEPS):
        t = (s + 1) / STEPS
        b = a + bend * t
        qx, qy = px + math.cos(b) * long / STEPS, py + math.sin(b) * long / STEPS
        c = tuple(int(v) for v in np.clip(root + (tip - root) * min(1, 0.25 + t), 0, 255))
        w = max(1, int(round(wide * (1.05 - t * 0.75))))
        for ox in (-SIDE, 0, SIDE):
            for oy in (-SIDE, 0, SIDE):
                if -9 < max(px, qx) + ox and min(px, qx) + ox < SIDE + 9 and -9 < max(py, qy) + oy and min(py, qy) + oy < SIDE + 9:
                    d.line([(px + ox, py + oy), (qx + ox, qy + oy)], fill=c, width=w)
        px, py = qx, qy
im = im.resize((N, N), Image.LANCZOS)
f = np.asarray(im).astype(np.float32)
# even out what is broad, so that the square does not show when it is laid many times side by side
wide = np.asarray(Image.fromarray(np.tile(f, (3, 3, 1)).astype(np.uint8)).resize((192, 192), Image.BOX).filter(ImageFilter.GaussianBlur(9)).resize((3 * N, 3 * N), Image.BICUBIC)).astype(np.float32)[N:2 * N, N:2 * N]
f = np.clip(f * (f.mean((0, 1)) / np.maximum(wide, 1)) ** 0.85, 0, 255)
Image.fromarray(f.astype(np.uint8)).save(sys.argv[1], quality=78, method=6)
lin = np.where(f / 255 <= 0.04045, f / 255 / 12.92, ((f / 255 + 0.055) / 1.055) ** 2.4)
print("mean, linear:", lin.mean((0, 1)).round(4))
