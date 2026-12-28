"""The carved and living figures of the garden, shaped as soft solids (signed distances) and turned into meshes; no Blender needed.
  python figures.py [out folder, default /tmp]     (numpy, scikit-image)     writes scan-figures.glb; then tools/pack.mjs, to .glbz
Meshes: statue (small, robed, water in its cupped hands), wanderer (hooded, life size), heron, heronhead (turns about its own origin, HEAD),
bird and birdhead. y is up and z is where they look. Vertex colours hold how sheltered each point is, and for the birds their markings."""
import sys, json, struct, numpy as np
from skimage import measure
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp"

V = lambda *a: np.array(a, np.float32)
L = lambda v: np.sqrt((v * v).sum(-1))
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def egg(p, c, r):
    """An ellipsoid, nearly true to distance."""
    r = np.array(r, np.float32); q = p - V(*c); a = L(q / r); b = L(q / (r * r)); return a * (a - 1) / np.maximum(b, 1e-6)
def limb(p, a, b, ra, rb):
    a, b = V(*a), V(*b); ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return L(p - a - t[..., None] * ab) - (ra + (rb - ra) * t)
def turned(p, c, ax, a):
    c = V(*c); q = p - c; i, j = {"x": (1, 2), "y": (2, 0), "z": (0, 1)}[ax]; o = q.copy(); s, k = np.sin(a), np.cos(a); o[..., i] = q[..., i] * k + q[..., j] * s; o[..., j] = -q[..., i] * s + q[..., j] * k; return o + c

def mesh(f, lo, hi, cell, tint=None, ao=.12, keep=1.):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / cell).astype(int) + 1
    ax = [lo[i] + cell * np.arange(n[i], dtype=np.float32) for i in range(3)]; vol = np.empty(n, np.float32)
    for i in range(0, n[0], 24): vol[i:i + 24] = f(np.stack(np.meshgrid(ax[0][i:i + 24], ax[1], ax[2], indexing="ij"), -1))
    v, t, _, _ = measure.marching_cubes(vol, 0, spacing=(cell,) * 3); v = (v + lo).astype(np.float32)
    v, t = thin(v, t, keep)
    e = cell * .8; g = np.stack([f(v + V(*(e * (np.arange(3) == i)))) - f(v - V(*(e * (np.arange(3) == i)))) for i in range(3)], -1); nr = g / np.maximum(L(g), 1e-9)[:, None]
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); flip = (fn * nr[t[:, 0]]).sum(1) < 0; t[flip] = t[flip][:, ::-1]
    shade = np.ones(len(v), np.float32) # how open the space before each point is
    for k in range(1, 6): d = ao * k / 5; shade -= .42 / 1.6 ** (k - 1) * np.clip(d - f(v + nr * d), 0, None) / d * .62
    c = np.repeat(np.clip(shade, .12, 1)[:, None], 3, 1)
    if tint is not None: c = c * tint(v, nr)
    print(len(v), "points", len(t), "faces", flush=True); return v, nr.astype(np.float32), np.clip(c, 0, 1).astype(np.float32), t.astype(np.uint32)
def thin(v, t, keep):
    """Fewer faces where the shape is plain (Blender's collapse)."""
    if keep >= 1: return v, t
    import bpy
    me = bpy.data.meshes.new("m"); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new("m", me); bpy.context.scene.collection.objects.link(o)
    d = o.modifiers.new("d", "DECIMATE"); d.ratio = keep; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    a = np.zeros(len(e.vertices) * 3, np.float32); e.vertices.foreach_get("co", a); b = np.zeros(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get("vertices", b); bpy.data.objects.remove(o)
    return a.reshape(-1, 3), b.reshape(-1, 3)

def robe(p, prof, folds, depth, seed, flat=.82, lean=0.):
    """Cloth hanging round a body: a turned shape whose folds deepen towards the hem."""
    y = p[..., 1]; x = p[..., 0]; z = (p[..., 2] - lean * y) / flat; a = np.arctan2(x, z); r = np.sqrt(x * x + z * z); hy, hr = np.array(prof, np.float32).T
    R = np.interp(y, hy, hr); low = np.clip(1 - y / hy[-1], 0, 1) ** .8; u = 1 - np.abs(np.sin(folds * .5 * a + seed + .55 * np.sin(2 * a + seed) + .5 * y)); w = np.sin((folds * .5 + 2.5) * a + 2 * seed - .8 * y)
    d = r - R - depth * low * (1.25 * u - .55 + .35 * w); return smax(d * .62, np.maximum(-y + hy[0], y - hy[-1]), .03)

# ---- the statue: 1.2 m, worn smooth
def statue(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; q = p.copy(); q[..., 0] = np.abs(x)
    d = robe(p, [(.03, .235), (.12, .215), (.4, .165), (.62, .138), (.74, .142), (.86, .135), (.95, .085), (1.0, .05)], 13, .034, .7)
    d = smin(d, egg(p, (0, .86, -.005), (.165, .09, .092)), .06)                                      # shoulders
    d = smin(d, limb(p, (0, .9, 0), (0, 1.02, .012), .047, .042), .035)
    d = smin(d, limb(q, (.142, .86, .0), (.176, .7, .13), .056, .052), .045)                         # sleeves, wide and open at the wrist
    d = smin(d, limb(q, (.176, .7, .13), (.1, .775, .315), .052, .066), .045)
    d = smin(d, egg(q, (.132, .685, .245), (.05, .085, .075)), .06); d = smax(d, -egg(q, (.088, .775, .345), (.036, .042, .05)), .012)
    d = smin(d, limb(q, (.1, .77, .3), (.062, .79, .39), .029, .027), .018)
    grooves = .0045 * np.abs(np.sin(np.arctan2(x, z - .36) * 6.5)); d = smin(d, egg(p, (0, .797, .45), (.125, .07, .1)) + grooves, .018)      # two hands held together
    d = smax(d, -egg(p, (0, .846, .45), (.108, .068, .083)), .01)
    head = egg(p, (0, 1.095, .018), (.071, .096, .084)); face = smin(head, limb(p, (0, 1.115, .094), (0, 1.075, .106), .007, .011), .03)
    face = smax(face, -egg(q, (.032, 1.108, .112), (.022, .013, .014)), .022)                             # all that is left of a face
    hair = smin(egg(p, (0, 1.112, -.014), (.083, .096, .088)), limb(p, (0, 1.06, -.07), (0, .86, -.085), .062, .05), .05); hair = smax(hair, z - .045, .03)
    d = smin(d, smin(face, hair, .012), .022)
    base = np.maximum(np.maximum(np.sqrt(x * x + z * z) - .27, y - .03), -y - .12); return smin(d, base - .008, .012)
stone = lambda v, n: (np.array([1, .985, .95]) * (1 - .14 * np.clip(1 - v[:, 1:2] / .35, 0, 1)) * (.93 + .07 * np.sin(v[:, :1] * 31) * np.sin(v[:, 1:2] * 23 + v[:, 2:3] * 17)))

# ---- the wanderer from the painting: a hooded robe on a hillside, hands together, head bowed
def wanderer(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; q = p.copy(); q[..., 0] = np.abs(x)
    d = robe(p, [(.0, .37), (.1, .345), (.5, .27), (.95, .218), (1.2, .222), (1.36, .2), (1.47, .13), (1.53, .08)], 15, .06, 2.1, .84)
    d = smin(d, egg(p, (0, 1.36, -.005), (.255, .125, .14)), .09)
    d = smin(d, limb(q, (.215, 1.36, 0), (.262, 1.07, .08), .085, .08), .06); d = smin(d, limb(q, (.262, 1.07, .08), (.075, 1.13, .235), .078, .095), .06)
    d = smin(d, egg(q, (.13, 1.03, .2), (.105, .175, .085)), .1)                                          # sleeves meeting before the breast
    d = smin(d, egg(p, (0, 1.155, .278), (.06, .055, .05)), .02)
    h = turned(p, (0, 1.58, 0), "x", -.34); hood = smin(egg(h, (0, 1.655, .0), (.128, .165, .15)), egg(h, (0, 1.77, -.06), (.07, .075, .09)), .09); hood = smin(hood, egg(p, (0, 1.44, -.02), (.19, .1, .15)), .08)
    hood = smax(hood, -egg(h, (0, 1.635, .12), (.088, .125, .15)), .022); face = egg(h, (0, 1.63, .0), (.07, .1, .072)); face = smin(face, limb(h, (0, 1.65, .066), (0, 1.612, .082), .008, .012), .03); face = smax(face, -egg(np.stack([np.abs(h[..., 0]), h[..., 1], h[..., 2]], -1), (.03, 1.652, .085), (.022, .014, .022)), .02)
    return smin(smin(d, hood, .05), face, .008)
ochre = lambda v, n: np.array([1, .93, .84]) * (.9 + .1 * np.sin(v[:, 1:2] * 19 + np.sin(v[:, :1] * 24)))

# ---- a grey heron, 0.95 m, upright and watching. Its body is a soft solid; feathers, plumes, legs and toes are laid on it one by one
def spline(pts, n):
    """A smooth line through points (any number of values each)."""
    q = np.array(pts, np.float32); q = np.vstack([2 * q[0] - q[1], q, 2 * q[-1] - q[-2]]); u = np.linspace(0, len(pts) - 1, n); i = np.minimum(u.astype(int), len(pts) - 2); t = (u - i)[:, None]; a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
    return (.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)).astype(np.float32)
def chain(p, line, flat=1.):
    """Round a line whose fourth value is its thickness."""
    q = p / V(flat, 1, 1); l = line / V(flat, 1, 1, 1); d = np.full(p.shape[:-1], 9., np.float32)
    for a, b in zip(l[:-1], l[1:]): d = np.minimum(d, limb(q, a[:3], b[:3], a[3], b[3]))
    return d * flat if flat < 1 else d
HEAD = (0, .905, .128)
TRUNK = spline([(0, .572, .15, .03), (0, .55, .11, .068), (0, .525, .04, .092), (0, .495, -.05, .088), (0, .462, -.14, .062), (0, .43, -.22, .034), (0, .405, -.29, .014)], 26)
NECK = spline([(0, .56, .1, .062), (0, .6, .158, .046), (0, .652, .19, .034), (0, .705, .183, .0275), (0, .752, .15, .0245), (0, .8, .122, .023), (0, .85, .114, .022), (*HEAD, .0215)], 34)
def heron(p):
    q = p.copy(); q[..., 0] = np.abs(p[..., 0]); d = smin(chain(p, TRUNK, .78), chain(p, NECK, .9), .03)
    return smin(d, limb(q, (.036, .475, .01), (.041, .345, .012), .046, .0125), .03)                    # and its feathered thighs
SLATE, PALE, INK, SNOW = V(.17, .2, .245), V(.36, .39, .43), V(.018, .02, .028), V(.68, .67, .63)
def grey(v, n):
    x, y, z = v.T; c = np.tile(SLATE * 1.1, (len(v), 1)); S = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1)[:, None]
    under = S(.0, .05, .505 - y + .22 * z) * S(-.24, -.1, z); c += (SNOW * .8 - c) * under
    neck = S(.545, .6, y) * S(.06, .1, z); c += (SNOW * (1 - .22 * S(.0, .02, NECK[np.abs(NECK[:, 1][None] - y[:, None]).argmin(1), 2] - z)) - c) * neck
    dash = (np.abs(np.abs(x) - .0075) < .0052) & (np.sin(y * 210 + np.sign(x) * .9) > -.25) & (y > .575) & (y < .83) & (n[:, 2] > .35); c[dash] = INK * 1.6
    side = S(.0, .02, np.abs(x) - .035) * S(.0, .02, .5 - y) * S(-.02, .03, z) * S(0, .03, .13 - z); c += (INK - c) * side * .85          # the black of its flanks
    return c * (1 + .1 * np.sin(z * 190 + 9 * np.sin(y * 60)) * np.sin(y * 170 + x * 90))[:, None]
def tube(line, k=7, tint=(.3, .27, .17)):
    """A thin round thing along a line (x, y, z, thickness)."""
    l = np.array(line, np.float32); t = np.gradient(l[:, :3], axis=0); t /= L(t)[:, None]; a = np.cross(t, V(1, .02, .03)); a /= L(a)[:, None]; b = np.cross(t, a); w = np.arange(k) / k * 2 * np.pi; n = (a[:, None] * np.cos(w)[None, :, None] + b[:, None] * np.sin(w)[None, :, None]).reshape(-1, 3)
    v = np.repeat(l[:, :3], k, 0) + n * np.repeat(l[:, 3], k)[:, None]; f = []
    for i in range(len(l) - 1):
        for j in range(k): p, q = i * k + j, i * k + (j + 1) % k; f += [(p, q, p + k), (q, q + k, p + k)]
    f = np.array(f); g = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); wrong = (g * n[f[:, 0]]).sum(1) < 0; f[wrong] = f[wrong][:, ::-1]
    return v.astype(np.float32), n.astype(np.float32), np.tile(np.array(tint, np.float32), (len(v), 1)), f.astype(np.uint32)
def feather(line, out, wide, root, tip, edge=None, blunt=.35, curl=.25):
    """One feather: along a line, facing `out`, with its own colour from root to tip and a paler or darker rim."""
    l = np.array(line, np.float32); m = len(l); u = np.linspace(0, 1, m); t = np.gradient(l, axis=0); t /= L(t)[:, None]; o = np.array(out, np.float32) * np.ones((m, 1)); s = np.cross(t, o); s /= np.maximum(L(s), 1e-6)[:, None]; o = np.cross(s, t)
    w = wide * np.clip(u / .22, .25, 1) ** .6 * np.clip((1 - u) / blunt, .02, 1) ** .55; v, n, c = [], [], []; root, tip = np.array(root), np.array(tip); edge = tip * .75 if edge is None else np.array(edge)
    for k in (-1, 0, 1): v.append(l + s * (k * w)[:, None] - o * (abs(k) * curl * w)[:, None]); q = o + s * k * .55; n.append(q / L(q)[:, None]); mid = root + (tip - root) * u[:, None]; c.append(np.tile(edge * (.9 + .1 * k), (m, 1)) if k else mid)
    f = []
    for i in range(m - 1):
        for k in (0, 1): a, b = k * m + i, (k + 1) * m + i; f += [(a, a + 1, b), (b, a + 1, b + 1)]
    v, n, c, f = np.vstack(v), np.vstack(n), np.vstack(c), np.array(f); g = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); wrong = (g * n[f[:, 0]]).sum(1) < 0; f[wrong] = f[wrong][:, ::-1]
    return v.astype(np.float32), n.astype(np.float32), np.clip(c, 0, 1).astype(np.float32), f.astype(np.uint32)
def join(*parts):
    v, n, c, t, k = [], [], [], [], 0
    for a, b, d, f in parts: v.append(a); n.append(b); c.append(d); t.append(f + k); k += len(a)
    return np.vstack(v), np.vstack(n), np.vstack(c), np.vstack(t).astype(np.uint32)
def plumes():
    rng = np.random.default_rng(5); out = []; r = lambda a, b: a + (b - a) * rng.random()
    axis = spline([(.562, .125), (.54, .05), (.505, -.05), (.462, -.16), (.412, -.29)], 60); back = np.array([axis[-1] - axis[0]])[0]; back /= np.hypot(*back)      # y, z: from the shoulder to the tail
    def on(s, h):
        """A spot on its flank: so far from shoulder to tail, so high above the middle of the body."""
        i = min(59., max(0, s * 59)); a = axis[int(i)] + (axis[min(59, int(i) + 1)] - axis[int(i)]) * (i % 1); y, z = a[0] + h, a[1] + h * .35; x = np.linspace(.13, 0, 90, dtype=np.float32); d = heron(np.stack([x, np.full(90, y), np.full(90, z)], -1).astype(np.float32)); hit = np.nonzero(d < 0)[0]
        return (x[hit[0]] if len(hit) else 0.), y, z
    def lay(e, s0, h0, long, fall, wide, lift, root, tip, edge=None, blunt=.35, n=6):
        pts, x0 = [], None
        for k in range(n):
            t = k / (n - 1); x, y, z = on(s0 + long / .47 * t, h0 - fall * t); x0 = x if x0 is None else max(x, x0 - .012); pts.append((e * (x0 + lift * (.4 + .6 * t)), y, z))
        out.append(feather(pts, V(e, .35, .05), wide, root, tip, edge, blunt))
    for e in (-1, 1):
        for i in range(6): lay(e, .4 + .035 * i, -.012 - .003 * i, .2 + .008 * i, .012, .0135, .006, INK * 2, INK, INK * .8)                                        # flight feathers, nearly black
        for i in range(8): s = i / 7; lay(e, .2 + .3 * s, -.028 + .02 * s + r(-.003, .003), .15 + .03 * s, .016, .0165, .009, SLATE * .8, SLATE * .62, INK * 2.4)                   # and the grey ones that cover them
        for row, (h, a, b, m) in enumerate([(-.03, .06, .34, 6), (-.004, .03, .4, 8), (.021, .01, .46, 9), (.043, .0, .5, 9)]):
            for i in range(m): t = i / (m - 1); k = r(.9, 1.2); lay(e, a + (b - a) * t + r(-.01, .01), h + r(-.003, .003) - .012 * t, r(.062, .078), .012, .0165, .012 + row * .0022, SLATE * 1.05 * k, SLATE * 1.3 * k, PALE * k * .85, .5)
        for i in range(4): lay(e, .0 + .02 * i, -.012 + .014 * i, .055, .012, .015, .02, INK * 1.2, INK, INK * 1.5, .5)                                                  # the black patch where the wing bends
        for i in range(9): t = i / 8; lay(e, .16 + .3 * t, .05 - .012 * t + r(-.004, .004), r(.15, .2), .035 + r(0, .02), .0042, .024 + r(0, .004), PALE * 1.05, PALE * 1.35, PALE, .8, 7)     # long loose plumes over its back
    for i in range(7): a = (i - 3) * .011; out.append(feather([(a * .3, .447, -.2), (a * .7, .428, -.26), (a, .402, -.33 + abs(a) * .6)], V(0, 1, -.35), .015, SLATE, SLATE * .7, INK * 3))  # tail
    for i in range(16): # and the beard of plumes on its breast
        a = (i / 15 - .5) * 2; y = .635 - r(0, .05); z = .19 + .16 * (.635 - y) * -1 - .018 * a * a; x = a * .03; g = r(.09, .15); out.append(feather([(x, y, z + .006), (x * 1.25, y - g * .35, z + .008 + .004 * (1 - abs(a))), (x * 1.3, y - g * .7, z + .002), (x * 1.2, y - g, z - .012)], V(a * .5, .1, 1), .0045, SNOW * .95, SNOW * 1.05, SNOW * .8, .8))
    for e in (-1, 1): # legs: a bare shin, the joint that bends backwards, and long toes
        x = e * .041; out.append(tube(spline([(x, .37, .012, .0085), (x, .3, .008, .0072), (x, .222, -.006, .0088), (x, .206, -.008, .0095), (x, .188, -.005, .0076), (x, .1, .006, .0062), (x, .022, .016, .0068), (x, .008, .02, .006)], 18)))
        for a, l in ((-.42, .078), (.02, .088), (.48, .074), (3.0, .046)): d = V(np.sin(a) * 1., 0, np.cos(a)); o = V(x, .009, .018); out.append(tube([(*(o + d * l * t + V(0, .005 * np.sin(np.pi * t) - .003 * t, 0)), .0052 * (1 - .62 * t)) for t in np.linspace(0, 1, 5)], 6))
    return out
def heronhead(p):
    d = limb(p, (0, -.016, -.006), (0, .012, .012), .0212, .022); d = smin(d, egg(p, (0, .021, .024), (.0205, .0205, .042)), .014)
    return np.minimum(smin(d, limb(p, (0, .021, .052), (0, .013, .19), .0115, .0022), .006), smin(limb(p, (0, .0125, .05), (0, .0085, .18), .0092, .0018), d, .004))
def capped(v, n):
    x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; c = np.tile(SNOW * 1.05, (len(v), 1)); beak = z > .064 - .25 * np.abs(y - .017); c[beak] = [.62, .36, .07]; c[beak & (y > .0165 + (.13 - z) * .02)] = [.42, .27, .08]; c[beak & (np.abs(y - (.0165 - .02 * (z - .06))) < .0013)] = [.12, .08, .04]
    top = y - .034 + 1.2 * np.maximum(0, z - .03) ** 1.2; stripe = (~beak) & (np.abs(y - .031 - .05 * (z - .03)) < .0062) & (z < .034) & (x > .007) | (~beak) & (z < -.004) & (y > .012) & (y < .036); c[stripe] = INK
    e = L(np.c_[x - .0185, y - .0235, z - .04]); c[e < .0062] = [.02, .02, .02]; c[e < .0052] = [.78, .55, .05]; c[e < .0026] = [.005, .005, .005]; return c
def crest(): return [feather([(e * .008, .029, -.004), (e * .011, .02, -.035), (e * .013, .003, -.07), (e * .012, -.02, -.105 - .012 * e)], V(e * .6, 1, -.2), .0042, INK, INK, INK, .8) for e in (-1, 1)]

# ---- a small songbird, 13 cm; white where its own colour goes
def bird(p):
    q = p.copy(); q[..., 0] = np.abs(p[..., 0]); b = turned(p, (0, .05, 0), "x", -.5); d = egg(b, (0, .052, 0), (.024, .026, .041)); d = smin(d, egg(turned(q, (0, .05, 0), "x", -.42), (.019, .054, -.012), (.0085, .019, .04)), .006)
    d = smin(d, egg(p, (0, .074, .017), (.017, .017, .017)), .014); tail = np.maximum(np.maximum(np.abs(p[..., 0]) - .008 - .06 * np.clip(-p[..., 2] - .03, 0, 1), np.abs(p[..., 1] - .03 - .5 * (p[..., 2] + .035)) - .0028), np.maximum(p[..., 2] + .025, -p[..., 2] - .088)); return smin(d, tail * .8, .006)
def plumage(v, n):
    c = np.ones((len(v), 3)); wing = np.clip((np.abs(v[:, 0]) - .0205) / .003, 0, 1) * np.clip((-v[:, 2] + .012) / .01, 0, 1); c += (np.array([.24, .22, .26]) - c) * wing[:, None]; c[v[:, 2] < -.05] *= .3
    belly = np.clip((.036 - v[:, 1]) / .012, 0, 1) * np.clip((v[:, 2] + .025) / .01, 0, 1); return c + (np.array([.95, .93, .86]) * 1.0 - c) * (belly * .8)[:, None]
def birdhead(p):
    d = egg(p, (0, .008, .002), (.0165, .016, .0185)); return smin(d, limb(p, (0, .006, .018), (0, .003, .03), .0045, .0008), .003)
def masked(v, n):
    c = np.ones((len(v), 3)); c[v[:, 2] > .0195] = [.2, .16, .1]; e = L(np.c_[np.abs(v[:, 0]) - .0145, v[:, 1] - .011, v[:, 2] - .0095]); c[e < .0042] = [.012, .01, .012]; return c

made = {
  "statue": mesh(statue, (-.32, -.1, -.32), (.32, 1.24, .6), .0068, stone, .1, .2), "wanderer": mesh(wanderer, (-.5, -.02, -.5), (.5, 1.9, .5), .0125, ochre, .16, .3),
  "heron": join(mesh(heron, (-.12, .31, -.33), (.12, .95, .27), .0058, grey, .05, .4), *plumes()), "heronhead": join(mesh(heronhead, (-.04, -.05, -.05), (.04, .06, .21), .0024, capped, .015, .5), *crest()),
  "bird": mesh(bird, (-.045, .005, -.1), (.045, .1, .055), .0042, plumage, .012, .45), "birdhead": mesh(birdhead, (-.025, -.015, -.025), (.025, .03, .035), .0026, masked, .006, .5),
}
blob, views, acc, meshes, nodes = b"", [], [], [], []
def put(a, kind, target):
    global blob
    blob += b"\0" * (-len(blob) % 4); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob += a.tobytes()
    d = dict(bufferView=len(views) - 1, componentType=5125 if a.dtype == np.uint32 else 5126, count=a.size if kind == "SCALAR" else len(a), type=kind)
    if target == 34962: d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
    acc.append(d); return len(acc) - 1
for name, (v, n, c, t) in made.items():
    meshes.append(dict(name=name, primitives=[dict(attributes=dict(POSITION=put(v, "VEC3", 34962), NORMAL=put(n, "VEC3", 34962), COLOR_0=put(c, "VEC3", 34962)), indices=put(t.ravel().astype(np.uint32), "SCALAR", 34963))])); nodes.append(dict(name=name, mesh=len(meshes) - 1))
head = json.dumps(dict(asset=dict(version="2.0"), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))])).encode(); head += b" " * (-len(head) % 4); blob += b"\0" * (-len(blob) % 4)
open(f"{OUT}/scan-figures.glb", "wb").write(struct.pack("<III", 0x46546C67, 2, 28 + len(head) + len(blob)) + struct.pack("<II", len(head), 0x4E4F534A) + head + struct.pack("<II", len(blob), 0x004E4942) + blob)
