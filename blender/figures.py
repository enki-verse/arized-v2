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

# ---- a grey heron, 0.95 m, neck drawn into an S
HEAD = (0, .845, .135)
def heron(p):
    q = p.copy(); q[..., 0] = np.abs(p[..., 0]); b = turned(p, (0, .53, 0), "x", -.42)
    d = egg(b, (0, .53, -.02), (.078, .088, .2)); d = smin(d, egg(turned(q, (0, .53, 0), "x", -.42), (.055, .545, -.06), (.036, .07, .2)), .02)                # body and folded wings
    d = smin(d, limb(p, (0, .46, -.17), (0, .405, -.3), .034, .016), .05)
    pts = [(0, .6, .13), (0, .685, .205), (0, .765, .175), (0, .8, .105), HEAD]; r = [.05, .035, .027, .024, .022]
    for i in range(4): d = smin(d, limb(p, pts[i], pts[i + 1], r[i], r[i + 1]), .025)
    d = smin(d, limb(p, (0, .585, .15), (0, .49, .2), .026, .008), .03)                                        # the plumes on its breast
    return smin(d, limb(q, (.035, .47, .015), (.038, .37, .02), .032, .014), .03)
def grey(v, n):
    c = np.tile([.46, .5, .56], (len(v), 1)); front = np.clip((v[:, 2] - .085) / .05, 0, 1) * np.clip((v[:, 1] - .5) / .06, 0, 1); c += (np.array([.9, .89, .86]) - c) * front[:, None]
    dark = np.clip((-.13 - v[:, 2]) / .05, 0, 1) * np.clip((.47 - v[:, 1]) / .05, 0, 1) + np.clip((np.abs(v[:, 0]) - .06) / .02, 0, 1) * np.clip((v[:, 1] - .53) / .05, 0, 1) * np.clip((v[:, 2] - .03) / .03, 0, 1) * .8; c += (np.array([.09, .1, .13]) - c) * np.clip(dark, 0, 1)[:, None]
    belly = np.clip((.47 - v[:, 1]) / .06, 0, 1) * np.clip((v[:, 2] + .1) / .08, 0, 1); return c + (np.array([.72, .72, .7]) - c) * belly[:, None]
def heronhead(p):
    d = limb(p, (0, -.012, -.004), (0, .018, .02), .022, .024); d = smin(d, egg(p, (0, .024, .03), (.022, .023, .042)), .015)
    d = smin(d, limb(p, (0, .022, .06), (0, .008, .2), .0125, .0025), .006); return smin(d, limb(p, (0, .036, .0), (0, .012, -.1), .009, .003), .008)
def capped(v, n):
    c = np.tile([.93, .92, .9], (len(v), 1)); beak = np.clip((v[:, 2] - .066) / .006, 0, 1); c += (np.array([.86, .56, .14]) - c) * beak[:, None]
    stripe = (np.abs(v[:, 1] - .036 + .06 * np.clip(-v[:, 2], 0, 1)) < .0085) & (v[:, 2] < .045) & (np.abs(v[:, 0]) > .008) | (v[:, 2] < -.02); c[stripe] = [.06, .06, .08]
    eye = L(np.c_[np.abs(v[:, 0]) - .02, v[:, 1] - .027, v[:, 2] - .047]) < .0065; c[eye] = [.75, .6, .1]; return c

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
  "heron": mesh(heron, (-.13, .3, -.36), (.13, .9, .27), .0068, grey, .05, .35), "heronhead": mesh(heronhead, (-.05, -.05, -.12), (.05, .07, .22), .0034, capped, .02, .45),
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
