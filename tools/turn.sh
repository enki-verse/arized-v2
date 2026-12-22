#!/bin/bash
# Do the sky and mist hold still as the visitor turns? Shoots one spot at two headings 0.5 rad apart,
# lines the pictures up by direction, and fails if the shared part of the sky differs.
HERE="$(cd "$(dirname "$0")" && pwd)"
MOBILE=1 "$HERE/shoot.sh" '{"a":{"x":0,"z":56,"y":1.7,"yaw":2.6,"pitch":0,"t":10,"fov":60},"b":{"x":0,"z":56,"y":1.7,"yaw":3.1,"pitch":0,"t":10,"fov":60}}' 900x700
python3 - <<'PY'
import sys, numpy as np
from PIL import Image, ImageFilter
W, H = 900, 700; f = H / 2 / np.tan(np.radians(30))
A, B = (np.asarray(Image.open(f"/tmp/o/o-900x700-{n}.jpg").convert("RGB")).astype(float) for n in "ab")
Y, X = np.mgrid[70:300, 0:W]
az = np.arctan((X - W / 2) / f); el = (H / 2 - Y) / f * np.cos(az); az2 = az + 0.5
ok = az2 < 1.0; az2 = np.clip(az2, -1.2, 1.2)
x = np.tan(az2) * f + W / 2; y = H / 2 - el / np.cos(az2) * f
ok &= (x > 2) & (x < W - 3) & (y > 2) & (y < H - 3)
# branches sway in front of the sky and pass at a different angle, so compare only sky and cloud (never warmer than neutral)
def sky(im):
    leaf = (im[..., 0] > im[..., 2] + 8) | (im.sum(2) < 200)
    return np.asarray(Image.fromarray(leaf).convert("L").filter(ImageFilter.MaxFilter(9))) == 0
yi, xi = np.clip(y, 0, H - 1).astype(int), np.clip(x, 0, W - 1).astype(int)
ok &= sky(A)[Y, X] & sky(B)[yi, xi]
def diff(dx): return np.abs(A[Y[ok], X[ok]] - B[yi[ok], np.clip(xi[ok] + dx, 0, W - 1)]).mean()
d = diff(0)
print(f"sky difference when turning: {d:.2f} (limit 3) over {ok.mean():.0%} of the band; a 20 pixel slide would read {diff(20):.2f}")
sys.exit(int(d > 3 or ok.mean() < 0.1))
PY
