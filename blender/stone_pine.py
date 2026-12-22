"""An umbrella pine (Pinus pinea) with needles as real geometry, in three weights.
  python stone_pine.py [out folder, default /tmp]    writes scan-pine-hi.glb (lod 0) and scan-pine.glb (lods 1, 2); then tools/pack.mjs, to .glbz
Meshes are named like the scans (leavesN, barkN) so src/scripts/ouranos/scanned.ts can plant them."""
import bpy, sys, math, numpy as np
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
rng = np.random.default_rng(5)
U = rng.uniform
unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
R, BASE, RISE = 5.0, 7.0, 2.1                                   # crown radius, height of its underside, height of its dome

def bez(a, b, c, d, n):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
tubes = []                                                     # (points, radii, importance)
trunk = bez(np.array([0, 0, -.3]), np.array([.25, .1, 2.2]), np.array([-.2, .05, 4.4]), np.array([.15, 0, 6.3]), 15)
rad = .27 - .11 * np.linspace(0, 1, 15) ** .8; rad[0] = .42; rad[1] = .31
tubes.append((trunk, rad, 3))
# pads: flat cushions of foliage spread over the dome of the crown, on limbs that sweep up and out like umbrella spokes
pads, golden = [], math.pi * (3 - math.sqrt(5))
for i in range(64):
    r = R * .93 * math.sqrt((i + .5) / 64) + U(-.18, .18); a = i * golden + U(-.15, .15)
    pads.append([r * math.cos(a), r * math.sin(a), BASE + .45 + RISE * math.sqrt(max(0, 1 - (r / (R * 1.04)) ** 2)) + U(-.2, .15)])
pads = np.array(pads)
NL = 7; limbs = []
for k in range(NL):
    a = k / NL * 2 * math.pi + U(-.2, .2); d = np.array([math.cos(a), math.sin(a), 0]); s = trunk[-1 - (k % 3)] * [1, 1, 1]
    reach = R * (.72 if k % 2 else .5); end = d * reach + [0, 0, BASE + .1 + (1.0 if k % 2 == 0 else .45)]
    p = bez(s, s + d * .35 + [0, 0, .7], end - d * .8 - [0, 0, .5], end, 11); tubes.append((p, .15 - .1 * np.linspace(0, 1, 11), 2)); limbs.append(p)
nodes = np.concatenate([l[3:] for l in limbs] + [trunk[-1:]])
for p in pads:
    j = np.argmin(np.linalg.norm((nodes - p) * [1, 1, .7], axis=1) + .6 * np.maximum(0, np.linalg.norm(nodes[:, :2], axis=1) - np.linalg.norm(p[:2]))); s = nodes[j]
    e = p - [0, 0, .25]; mid = (s + e) / 2 + [U(-.12, .12), U(-.12, .12), -.12]
    q = bez(s, s * .6 + mid * .4, mid * .5 + e * .5, e, 7); tubes.append((q, .055 - .035 * np.linspace(0, 1, 7), 1))
    for _ in range(4):
        t = p + rng.normal(0, 1, 3) * [.42, .42, .1]; tubes.append((bez(q[4], q[5], (q[6] + t) / 2, t, 4), np.array([.018, .015, .012, .008]), 0))

def tube_mesh(level):
    V, F, T = [], [], []; n = 0
    for pts, r, imp in tubes:
        sides = {0: {3: 14, 2: 8, 1: 5, 0: 3}, 1: {3: 9, 2: 5, 1: 4}, 2: {3: 5, 2: 3}}[level].get(imp)
        if not sides: continue
        if level: pts, r = pts[::2 if level == 1 else 3], r[::2 if level == 1 else 3]
        tan = unit(np.gradient(pts, axis=0)); nrm = unit(np.cross(tan[0], [.3, 1, .1])); run = 0
        for i in range(len(pts)):
            nrm = unit(nrm - tan[i] * (nrm @ tan[i])); bi = np.cross(tan[i], nrm)
            if i: run += np.linalg.norm(pts[i] - pts[i - 1])
            a = np.linspace(0, 2 * math.pi, sides + 1)[:, None]
            V.append(pts[i] + (nrm * np.cos(a) + bi * np.sin(a)) * r[i]); T.append(np.c_[a[:, 0] / (2 * math.pi) * max(1, round(2 * math.pi * r[0] / .7)), np.full(sides + 1, run / .7)])
            if i:
                j = np.arange(sides); b0, b1 = n - sides - 1, n
                F += [np.c_[b0 + j, b0 + j + 1, b1 + j + 1], np.c_[b0 + j, b1 + j + 1, b1 + j]]
            n += sides + 1
    return np.concatenate(V), np.concatenate(F), np.concatenate(T)

# tufts of needles at the ends of the shoots, crowding the top and rim of each pad
NT = 64; tp = np.repeat(pads, NT, 0) + rng.normal(0, 1, (len(pads) * NT, 3)) * [.46, .46, .17]
td = unit((tp - np.repeat(pads, NT, 0)) * [1, 1, 1.6] + [0, 0, .55] + unit(tp * [1, 1, 0] + 1e-6) * .35 + rng.normal(0, .25, tp.shape))
depth = np.clip((tp[:, 2] - np.repeat(pads, NT, 0)[:, 2] + .3) / .6, 0, 1)
hue = rng.uniform(0, 1, len(tp))
def needles(count, length, width, share):
    keep = rng.permutation(len(tp))[: int(len(tp) * share)]; p, d = tp[keep], td[keep]; m = len(keep)
    e1 = unit(np.cross(d, [.2, .9, .3])); e2 = np.cross(d, e1)
    phi = (np.arange(count)[None] * golden + U(0, 6.28, (m, 1)))[..., None]; th = (np.sqrt((np.arange(count) + .5) / count)[None] * 1.35 + rng.normal(0, .08, (m, count)))[..., None]
    out = d[:, None] * np.cos(th) + (e1[:, None] * np.cos(phi) + e2[:, None] * np.sin(phi)) * np.sin(th)
    L = length * U(.8, 1.1, (m, count, 1)); side = unit(np.cross(out, rng.normal(0, 1, out.shape))) * width / 2
    b = p[:, None] - d[:, None] * U(0, .1, (m, count, 1)); P = np.stack([b - side + out * L * .06, b + side + out * L * .06, b + out * L], 2).reshape(-1, 3)
    # shade: deep in the pad is dark, tips and tops are bright
    s = (.42 + .5 * depth[keep])[:, None, None] * np.array([.62, .62, 1.0]); h = hue[keep][:, None, None]
    c = np.stack([(.80 + .20 * h) * s, (.93 + .07 * h) * s, (.72 - .1 * h) * s], -1); c = np.broadcast_to(c, (m, count, 3, 3)).reshape(-1, 3)
    return P, np.arange(len(P)).reshape(-1, 3), np.full((len(P), 2), .5), c

bpy.ops.wm.read_factory_settings(use_empty=True)
def add(name, V, F, T, C):
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F.tolist()); me.update()
    uv = me.uv_layers.new(name="UVMap"); uv.data.foreach_set("uv", T[F.ravel()].ravel().astype(np.float32))
    a = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[np.clip(C, 0, 1), np.ones(len(C))].ravel().astype(np.float32)); me.color_attributes.active_color = a
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); print(name, len(F), "tris", flush=True); return o
obs = {}
for lod, (count, length, width, share) in enumerate([(18, .29, .021, 1), (8, .31, .046, 1), (6, .38, .11, .5)]):
    V, F, T = tube_mesh(lod); shade = np.where(V[:, 2] > BASE, .55, .9)[:, None] * np.ones(3)
    obs[lod] = [add(f"leaves{lod}", *needles(count, length, width, share)), add(f"bark{lod}", V, F, T, shade)]
for f, lods in (("scan-pine-hi", [0]), ("scan-pine", [1, 2])):
    bpy.ops.object.select_all(action="DESELECT")
    for l in lods: [o.select_set(True) for o in obs[l]]
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{f}.glb", export_format="GLB", use_selection=True, export_vertex_color="ACTIVE", export_materials="NONE", export_normals=True)
