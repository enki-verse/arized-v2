# Grows and lights the cumulus clouds for the Ouranos sky. Needs numpy, scipy, numba and pillow (no Blender).
#   python cumulus.py <out folder> [scale] [names...]
# Modelled on the cloud in Ari's painting "I of the storm": a few huge round domes with softer ones budding from
# them, edges that thin out into the blue, and a foot that melts away instead of ending in a flat base. Light is then carried through the block along the real direction
# of the Ouranos sun. A cloud standing toward the sun is lit from behind, one opposite it from the front, so each
# is made for one bearing (`sun`: 0 = sun behind the cloud, 180 = sun behind the viewer; sun always on the right,
# the website mirrors the card for the other side).
# The picture holds light, not colour: R sunlight, G light from the open sky, B light from a lamp near the viewer's
# side (for the creature), A cover. The website turns those into colours.
import sys, math, time
import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter
from PIL import Image

HALO = 46                                 # how far mist reaches beyond the domes, in pixels
NX, NY, NZ = 1024, 512, 704              # right, away, up
SUN_UP = 0.66 / math.hypot(0.66, math.hypot(0.55, 0.52))
CLOUDS = {                               # name: seed, sun bearing, shape
    "a1": (11, 18, "tower"), "a2": (12, 18, "bank"),
    "b1": (21, 54, "heap"), "b2": (22, 54, "tower"),
    "c1": (31, 90, "tower"), "c2": (32, 90, "bank"),
    "d1": (41, 126, "heap"), "d2": (42, 126, "tower"),
    "e1": (51, 162, "tower"), "e2": (52, 162, "heap"),
}

def grow(seed, shape):
    """Spheres (x, y, z, r) in units of the block's width, base at z = 0."""
    R = np.random.default_rng(seed)
    out = []
    if shape == "tower": n, half, top = 8, 0.27, 0.46
    elif shape == "bank": n, half, top = 10, 0.36, 0.22
    else: n, half, top = 9, 0.32, 0.33
    peak = R.uniform(-0.35, 0.35) * half
    second = -np.sign(peak) * R.uniform(0.4, 0.7) * half
    for i in range(n):
        x = (i + 0.5) / n * 2 - 1
        x = x * half + R.uniform(-0.02, 0.02)
        lift = max(math.exp(-((x - peak) / (half * 0.42)) ** 2), 0.8 * math.exp(-((x - second) / (half * 0.36)) ** 2), 0.3 * R.uniform(0.3, 1) * (1 - abs(x / half) ** 3))
        r = (0.062 + 0.075 * lift) * R.uniform(0.85, 1.2)
        h = top * lift * R.uniform(0.75, 1.0)
        y = R.uniform(-0.06, 0.06)
        # a column of domes up to the height this part of the cloud reaches
        z = r * 0.55
        while True:
            out.append((x + R.uniform(-0.3, 0.3) * r, y + R.uniform(-0.5, 0.5) * r, z, r))
            if z + r * 0.9 > h: break
            z += r * R.uniform(0.7, 1.0); r *= R.uniform(0.84, 1.0)
    first = list(out)
    level = np.array(first)
    all_ = [level]
    for count, k0, k1 in ((9, 0.5, 0.78), (9, 0.36, 0.62)):
        kids = []
        every = np.concatenate(all_)
        for (x, y, z, r) in level:
            turn = R.uniform(0, 2 * math.pi)
            for m in range(count):                       # spread evenly, so no dome is left bare
                th = turn + m * 2.399963 + R.uniform(-0.5, 0.5); s = -0.3 + 1.3 * (m + R.uniform(0.1, 0.9)) / count
                c = math.sqrt(max(0, 1 - s * s))
                q = r * R.uniform(k0, k1); d = r * 0.92
                kids.append((x + math.cos(th) * c * d, y + math.sin(th) * c * d, z + s * d, q))
        kids = np.array(kids)
        keep = shown(kids, every)
        level = kids[keep & (kids[:, 1] < 0.12) & (kids[:, 2] > 0.004)]
        if len(level) > 60000: level = level[R.choice(len(level), 60000, replace=False)]
        all_.append(level)
    return np.concatenate(all_).astype(np.float32)

@njit(parallel=True, cache=True)
def shown(kids, every):
    """Buds that would come out buried inside other domes are dropped."""
    keep = np.ones(len(kids), np.bool_)
    for i in prange(len(kids)):
        x, y, z, q = kids[i]
        for j in range(len(every)):
            d = math.sqrt((x - every[j, 0]) ** 2 + (y - every[j, 1]) ** 2 + (z - every[j, 2]) ** 2)
            if d < every[j, 3] - q * 0.35: keep[i] = False; break
    return keep

@njit(parallel=True, cache=True)
def carve(S, nx, ny, nz, z0):
    """Depth inside the union of spheres, in voxels (positive inside)."""
    D = np.full((nz, ny, nx), -HALO * nx / 1024, np.float32)
    order = np.argsort(S[:, 2])
    for k in prange(nz):
        for m in order:
            x, y, z, r = S[m, 0] * nx + nx / 2, S[m, 1] * nx + ny * 0.5, S[m, 2] * nx + z0, S[m, 3] * nx
            R = r + HALO * nx / 1024
            dz = k - z
            if abs(dz) > R: continue
            w = math.sqrt(R * R - dz * dz)
            for j in range(max(0, int(y - w)), min(ny, int(y + w) + 1)):
                dy = j - y; ww = R * R - dz * dz - dy * dy
                if ww <= 0: continue
                ww = math.sqrt(ww)
                for i in range(max(0, int(x - ww)), min(nx, int(x + ww) + 1)):
                    d = r - math.sqrt(dz * dz + dy * dy + (i - x) ** 2)
                    if d > D[k, j, i]: D[k, j, i] = d
    return D

@njit(cache=True)
def h3(i, j, k):
    n = (i * 73856093) ^ (j * 19349663) ^ (k * 83492791)
    n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFF) / 16777215.0

@njit(cache=True)
def vnoise(x, y, z):
    i, j, k = int(math.floor(x)), int(math.floor(y)), int(math.floor(z))
    fx, fy, fz = x - i, y - j, z - k
    fx, fy, fz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
    a = 0.0
    for dk in (0, 1):
        for dj in (0, 1):
            for di in (0, 1):
                a += h3(i + di, j + dj, k + dk) * (fx if di else 1 - fx) * (fy if dj else 1 - fy) * (fz if dk else 1 - fz)
    return a

@njit(parallel=True, cache=True)
def wear(B, scale, z0, seed):
    """Domes pushed out of round, then edges worn by noise: crisp on the domes, ragged and thin round the base."""
    nz, ny, nx = B.shape
    D = np.zeros_like(B)
    for k in prange(nz):
        up = (k - z0) / nx
        low = max(0.0, 1 - max(0.0, up) / 0.16)          # 1 at the base, 0 higher up
        for j in range(ny):
            for i in range(nx):
                x, y, z = i / scale + seed * 91, j / scale, k / scale
                e = int(26 * scale); c0 = B[k, j, i]                 # empty air is skipped
                for dk, dj, di in ((e, 0, 0), (-e, 0, 0), (0, e, 0), (0, -e, 0), (0, 0, e), (0, 0, -e)):
                    c0 = max(c0, B[min(nz - 1, max(0, k + dk)), min(ny - 1, max(0, j + dj)), min(nx - 1, max(0, i + di))])
                if c0 <= (1 - HALO) * scale: continue
                wx = 30 * (vnoise(x / 70, y / 70, z / 70) - 0.5) + 9 * (vnoise(x / 24, y / 24, z / 24) - 0.5) + 3.5 * (vnoise(x / 10, y / 10, z / 10) - 0.5)
                wy = 30 * (vnoise(x / 70 + 40, y / 70, z / 70) - 0.5)
                wz = 24 * (vnoise(x / 70, y / 70 + 40, z / 70) - 0.5) + 9 * (vnoise(x / 24, y / 24 + 40, z / 24) - 0.5) + 3.5 * (vnoise(x / 10, y / 10 + 40, z / 10) - 0.5)
                u, v, t = min(nx - 1.001, max(0.0, i + wx * scale)), min(ny - 1.001, max(0.0, j + wy * scale)), min(nz - 1.001, max(0.0, k + wz * scale))
                a, b, c = int(u), int(v), int(t); u -= a; v -= b; t -= c
                d = 0.0
                for dk in (0, 1):
                    for dj in (0, 1):
                        for di in (0, 1): d += B[c + dk, b + dj, a + di] * (u if di else 1 - u) * (v if dj else 1 - v) * (t if dk else 1 - t)
                d /= scale
                if d <= -HALO + 1: continue
                n = 0.0; a = 0.5; f = 1 / 80.0
                for o in range(5):
                    n += a * vnoise(x * f, y * f, z * f); a *= 0.5; f *= 2.1
                n = n / 0.97 - 0.5
                # a soft skin that thickens slowly inward, with patches worn thinner than others
                q = min(1.0, max(0.0, (d + 12 + n * 62) / (30 + 40 * low + 60 * max(0.0, n + 0.12))))
                q = q * q * (3 - 2 * q)
                # a breath of mist beyond it
                m = min(1.0, max(0.0, (d + HALO + n * 26) / (HALO + 10)))
                q = max(q, 0.11 * m * m * m)
                # the foot melts away
                foot = min(1.0, max(0.0, up / 0.24 + 0.22 + n * 1.5))
                D[k, j, i] = q * foot * foot * (3 - 2 * foot)
    return D

@njit(parallel=True, cache=True)
def carry(D, sx, sy, sz, sig):
    """Optical depth from each voxel toward a light at (sx, sy, sz), sz > 0, carried down layer by layer."""
    nz, ny, nx = D.shape
    T = np.zeros_like(D)
    ox, oy, step = sx / sz, sy / sz, sig / sz
    ix, iy = int(math.floor(ox)), int(math.floor(oy)); fx, fy = ox - ix, oy - iy
    for k in range(nz - 2, -1, -1):
        for j in prange(ny):
            for i in range(nx):
                t = 0.0
                for dj in (0, 1):
                    jj = j + iy + dj
                    if jj < 0 or jj >= ny: continue
                    for di in (0, 1):
                        ii = i + ix + di
                        if ii < 0 or ii >= nx: continue
                        t += (fx if di else 1 - fx) * (fy if dj else 1 - fy) * (T[k + 1, jj, ii] + D[k + 1, jj, ii] * step)
                T[k, j, i] = t
    return T

def hg(g, c): return (1 - g * g) / (1 + g * g - 2 * g * c) ** 1.5

@njit(parallel=True, cache=True)
def see(D, T, A, q, sig, w, b):
    """March away from the viewer, gathering light. A is the sky's light, on a grid q times coarser."""
    nz, ny, nx = D.shape
    out = np.zeros((nz, nx, 4), np.float32)
    az, ay, ax = A.shape
    for k in prange(nz):
        for i in range(nx):
            tr = 1.0; s = g = f = 0.0; tau = 0.0
            for j in range(ny):
                d = D[k, j, i]
                if d <= 0: continue
                a = 1 - math.exp(-d * sig)
                t = T[k, j, i]
                l = 0.0
                for m in range(len(w)): l += w[m] * math.exp(-t * b[m])
                # trilinear read of the sky's light
                z, y, x = min(k / q, az - 1.001), min(j / q, ay - 1.001), min(i / q, ax - 1.001)
                kk, jj, ii = int(z), int(y), int(x); fz, fy, fx = z - kk, y - jj, x - ii
                v = 0.0
                for dk in (0, 1):
                    for dj in (0, 1):
                        for di in (0, 1):
                            v += A[kk + dk, jj + dj, ii + di] * (fz if dk else 1 - fz) * (fy if dj else 1 - fy) * (fx if di else 1 - fx)
                s += tr * a * l; g += tr * a * v
                f += tr * a * (0.5 * math.exp(-tau * 0.5) + 0.5 * math.exp(-tau * 0.12)) * (0.35 + 0.65 * v)
                tr *= 1 - a; tau += d * sig
                if tr < 0.004: break
            c = 1 - tr
            if c > 1e-4: out[k, i, 0] = s / c; out[k, i, 1] = g / c; out[k, i, 2] = f / c
            out[k, i, 3] = c
    return out

TOP = 1.25                                                  # brightest light a picture can hold

def save(im, path):
    a = im[..., 3:]
    # colour carried out past the edge, so no dark fringe shows where the cloud thins out
    rgb = im[..., :3].copy(); hard = np.clip(a * 4, 0, 1)
    for s in (2, 6, 20, 80):
        k = gaussian_filter(hard, (s, s, 0)) + 1e-6
        fill = gaussian_filter(im[..., :3] * hard, (s, s, 0)) / k
        known = np.clip(k * 8, 0, 1) if s < 80 else 1
        base = fill * known if s == 2 else base + fill * known * (1 - done)
        done = known if s == 2 else done + known * (1 - done)
    rgb = im[..., :3] * hard + base * (1 - hard)
    px = np.concatenate([np.sqrt(np.clip(rgb / TOP, 0, 1)), a], 2)
    pic = Image.fromarray((np.clip(px, 0, 1) * 255 + 0.5).astype(np.uint8))
    pic.save(path + ".webp", quality=74, alpha_quality=80, method=6, exact=True)

def make(name, scale, out):
    seed, bearing, shape = CLOUDS[name]
    t0 = time.time()
    nx, ny, nz = int(NX * scale), int(NY * scale), int(NZ * scale)
    z0 = nz * 0.09
    S = grow(seed, shape)
    # stand the cloud in the middle and make sure it fits
    lo, hi = (S[:, 0] - S[:, 3]).min(), (S[:, 0] + S[:, 3]).max()
    fit = min(0.93 / (hi - lo), (0.86 * nz / nx) / (S[:, 2] + S[:, 3]).max())
    S[:, 0] -= (lo + hi) / 2; S *= fit
    S[:, 1] *= min(1.0, 0.215 / np.abs(S[:, 1]).max())     # not deeper than the block
    D = wear(gaussian_filter(carve(S, nx, ny, nz, z0), 5 * scale), scale, z0, seed)   # creases between domes rounded off
    sig = 0.045 / scale                                    # how thick the cloud is, per voxel
    p = math.radians(bearing); h = math.sqrt(1 - SUN_UP ** 2)
    sun = (math.sin(p) * h, math.cos(p) * h, SUN_UP)
    T = carry(D, *sun, sig)
    # light scattered once, twice, four times...: each round reaches deeper and forgets its direction
    c = sun[1]                                             # angle between the light's travel and the way to the eye
    w, b = [], []
    for m in range(5):
        g = 0.75 * 0.5 ** m
        w.append(0.74 ** m * (0.72 * min(3.2, hg(g, c)) + 0.28 * hg(-0.25 * 0.5 ** m, c))); b.append(0.33 ** m)
    w = np.array(w); b = np.array(b)
    w *= 1 / w.sum() * (1.0 + 0.25 * max(0, c))
    # the open sky: light from many directions, with the bright sea of cloud underneath, on a coarser grid
    q = 4
    C = D[: nz // q * q, : ny // q * q, : nx // q * q].reshape(nz // q, q, ny // q, q, nx // q, q).mean((1, 3, 5)).astype(np.float32)
    A = np.zeros_like(C); tot = 0
    dirs = [(0, 0, 1.0, 1.0)] + [(math.sin(a) * 0.7, math.cos(a) * 0.7, 0.71, 0.8) for a in np.arange(6) * math.pi / 3] + [(math.sin(a) * 0.93, math.cos(a) * 0.93, 0.36, 0.55) for a in np.arange(6) * math.pi / 3 + 0.5]
    for x, y, z, k in dirs:
        t = carry(C, x, y, z, sig * q); A += k * (0.6 * np.exp(-t * 0.55) + 0.4 * np.exp(-t * 0.1)); tot += k
        t = carry(C[::-1].copy(), x, y, z, sig * q)[::-1]; A += 0.32 * k * (0.6 * np.exp(-t * 0.55) + 0.4 * np.exp(-t * 0.1)); tot += 0.32 * k
    A /= tot
    im = see(D, T, A.astype(np.float32), q, sig, w, b)[::-1]
    save(im, f"{out}/cumulus-{name}")
    print(name, shape, bearing, "spheres", len(S), "sun max", np.percentile(im[..., 0][im[..., 3] > .5], [5, 50, 99]).round(2), "sky", np.percentile(im[..., 1][im[..., 3] > .5], [5, 50, 99]).round(2), "lamp", np.percentile(im[..., 2][im[..., 3] > .5], [5, 50, 99]).round(2), f"{time.time() - t0:.0f}s", flush=True)
    return im

if __name__ == "__main__":
    out = sys.argv[1]; scale = float(sys.argv[2]) if len(sys.argv) > 2 else 0.75
    for name in sys.argv[3:] or CLOUDS: make(name, scale, out)
