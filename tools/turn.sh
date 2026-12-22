#!/bin/bash
# Do the sky and mist hold still as the visitor turns? Shoots one spot at two headings 0.5 rad apart,
# lines the pictures up by direction, and fails if the shared part of the sky differs.
HERE="$(cd "$(dirname "$0")" && pwd)"
MOBILE=1 "$HERE/shoot.sh" '{"a":{"x":0,"z":56,"y":1.7,"yaw":2.6,"pitch":0,"t":10,"fov":60},"b":{"x":0,"z":56,"y":1.7,"yaw":3.1,"pitch":0,"t":10,"fov":60}}' 900x700
python3 - <<'PY'
import sys, numpy as np
from PIL import Image
W, H = 900, 700; f = H / 2 / np.tan(np.radians(30))
A, B = (np.asarray(Image.open(f"/tmp/o/o-900x700-{n}.jpg").convert("RGB")).astype(float) for n in "ab")
Y, X = np.mgrid[70:300, 0:W]
az = np.arctan((X - W / 2) / f); el = (H / 2 - Y) / f * np.cos(az); az2 = az + 0.5
ok = az2 < 1.0; az2 = np.clip(az2, -1.2, 1.2)
x = np.tan(az2) * f + W / 2; y = H / 2 - el / np.cos(az2) * f
ok &= (x > 2) & (x < W - 3) & (y > 2) & (y < H - 3)
d = np.abs(A[Y[ok], X[ok]] - B[y[ok].astype(int), x[ok].astype(int)]).mean()
print(f"sky difference when turning: {d:.2f} (limit 3)"); sys.exit(int(d > 3))
PY
