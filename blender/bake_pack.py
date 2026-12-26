"""Mix the two baked lights, smooth out the render grain and write the web files.
  python bake_pack.py [folder, default /tmp/bake]
Light maps hold irradiance / RANGE as sRGB."""
import numpy as np, os, sys, glob
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, label

DIR = sys.argv[1] if len(sys.argv) > 1 else "/tmp/bake"
PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public")
RANGE, SKY, SUN = 6.0, 1.15, 1.25        # RANGE matches src/scripts/ouranos/baked.ts; the others balance cool sky against warm bounce
os.makedirs(f"{PUB}/light", exist_ok=True)

def mix(sky, sun):
    l = sky @ np.array([.3, .5, .2], np.float32)
    sky = sky * .55 + l[..., None] * .45                 # much of our sky is white cloud
    return np.pi * (sky * SKY + sun * SUN)
def smooth(x, mask, r):
    """Blur within the unwrapped pieces only, never across the gaps between them."""
    w = gaussian_filter(mask.astype(np.float32), r) + 1e-6
    return np.stack([gaussian_filter(x[..., c] * mask, r) / w for c in range(3)], -1)
def fill(x, mask):
    """Carry each piece's edge colour outward, so filtering at its border never picks up black."""
    i = distance_transform_edt(~mask, return_distances=False, return_indices=True); return x[i[0], i[1]]
srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-8) ** (1 / 2.4) - .055)

for area in ("court", "rotunda", "hall-e", "hall-w", "outer", "ground", "benches", "house", "wings", "great", "library", "study", "garden", "cloister", "studio", "theatre", "caverns", "glasshouse", "courtyard", "far-ground"):
    f = f"{DIR}/{area}_sun.npy"
    if not os.path.exists(f): continue
    sky, sun = np.load(f"{DIR}/{area}_sky.npy"), np.load(f)
    mask = sky[..., 3] > .5
    k = sky.shape[0] / 1024
    s1, s2 = smooth(sky[..., :3], mask, 1.3 * k), smooth(sun[..., :3], mask, 2.2 * k)
    x = fill(mix(s1, s2), mask)
    if area == "far-ground": x = np.sqrt(x ** 2 + np.array([.13, .155, .2]) ** 2)      # the eye settles under the cedars and beside the walls: their grass stays green
    # a little grain hides the 8-bit steps in soft shade
    v = srgb(np.clip(x / RANGE, 0, 1)) * 255 + np.random.default_rng(1).uniform(-.5, .5, x.shape[:2])[..., None]
    im = Image.fromarray(np.clip(v + .5, 0, 255).astype(np.uint8))
    im.save(f"{PUB}/light/{area}.webp", quality=88, method=6)
    im.resize((im.width // 2,) * 2, Image.BOX).save(f"{PUB}/light/{area}-s.webp", quality=88, method=6)
    print(area, "mean light", x[mask].mean(0).round(2), "brightest", np.percentile(x[mask], 99.5).round(2), os.path.getsize(f"{PUB}/light/{area}.webp") // 1024, "KB")
if os.path.exists(f"{DIR}/columns_sun.npy"):
    # each column's light becomes a small strip: angle across, height upward; strips are stacked in one picture
    W, H = 32, 48
    c, at = mix(np.load(f"{DIR}/columns_sky.npy"), np.load(f"{DIR}/columns_sun.npy")), np.load(f"{DIR}/columns_at.npy")
    N = int(at[-1, 0]) + 1; out = np.zeros((N * H, W, 3))
    for i in range(N):
        m = at[:, 0] == i; p = at[m]; ok = np.isfinite(c[m]).all(1)
        l = c[m].sum(1); ok &= l > .25 * np.median(l[ok & (l > 0)])      # stone buried inside the base or capital is black: leave it out
        u = ((p[:, 1] / (2 * np.pi)) % 1 * W).astype(int) % W; v = np.clip(p[:, 2] * H, 0, H - 1).astype(int)
        s, n = np.zeros((H, W, 3)), np.zeros((H, W))
        np.add.at(s, (v[ok], u[ok]), c[m][ok]); np.add.at(n, (v[ok], u[ok]), 1)
        s, n = (np.tile(a, (1, 3) + (1,) * (a.ndim - 2)) for a in (s, n))      # light wraps around the column
        g = lambda r: gaussian_filter(s, (r, r, 0)) / (gaussian_filter(n, r)[..., None] + 1e-9)
        out[i * H:(i + 1) * H] = np.where(gaussian_filter(n, .7)[..., None] > .05, g(.7), g(3))[:, W:2 * W]
    Image.fromarray((np.clip(srgb(np.clip(out / RANGE, 0, 1)), 0, 1) * 255 + .5).astype(np.uint8)).save(f"{PUB}/light/columns.webp", quality=92, method=6)
    print("columns", N, "mean", out.mean((0, 1)).round(2))
