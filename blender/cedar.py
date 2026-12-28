"""A tall cedar (Cedrus libani) in storeys, with needles as real geometry, in three weights.
  python cedar.py [out folder, default /tmp]    writes scan-cedar-hi.glb (lod 0) and scan-cedar.glb (lods 1, 2); then tools/pack.mjs, to .glbz
Meshes are named like the scans (leavesN, barkN) so src/scripts/ouranos/scanned.ts can plant them."""
import bpy, sys, math, numpy as np
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
rng = np.random.default_rng(8)
U = rng.uniform
unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
R, BASE, TOP = 4.6, 5.0, 15.0                                   # crown radius, height of its lowest limbs, height of its tip

def bez(a, b, c, d, n):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
golden = math.pi * (3 - math.sqrt(5))
tubes = []                                                     # (points, radii, importance)
trunk = bez(np.array([0, 0, -.4]), np.array([.12, .06, 4.5]), np.array([-.12, .04, 9.5]), np.array([.1, 0, TOP]), 24)
rad = .46 * (1 - np.linspace(0, 1, 24)) ** .72 + .03; rad[0] = .78; rad[1] = .55
tubes.append((trunk, rad, 3))
for k in range(6):                                             # roots spreading at its foot
    a = k * 1.05 + U(-.2, .2); d = np.array([math.cos(a), math.sin(a), 0]); tubes.append((bez(d * .2 + [0, 0, .75], d * .5 + [0, 0, .3], d * .85 + [0, 0, .06], d * U(1.1, 1.5) - [0, 0, .22], 6), np.linspace(.2, .06, 6), 2))
# storeys: limbs that leave the trunk level, each carrying flat plates of foliage like a table
pads, spread, turn = [], [], 0.
for z in np.r_[5.6, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5, 12.5, 13.4, 14.2]:
    up = (z - 5.6) / (TOP - 5.6); reach = R * (.78 + .5 * up - 1.12 * up ** 2); n = 5 if up < .55 else 4; turn += .75
    s0 = np.array([np.interp(z, trunk[:, 2], trunk[:, 0]), np.interp(z, trunk[:, 2], trunk[:, 1]), z])
    for k in range(n):
        a = turn + k * 2 * math.pi / n + U(-.22, .22); d = np.array([math.cos(a), math.sin(a), 0]); L = reach * U(.72, 1.08); side = np.array([-d[1], d[0], 0])
        s = s0 + [0, 0, U(-.35, .35)]; e = s + d * L + [0, 0, U(.15, .5)]
        p = bez(s, s + d * L * .3 + [0, 0, .5], e - d * L * .35 + [0, 0, .12], e, 10); tubes.append((p, (.13 - .06 * up) * (1 - .82 * np.linspace(0, 1, 10)), 2))
        for t in np.arange(.34, 1.03, .62 / max(1.6, L)):      # plates along the limb, widest in its middle
            w = L * .36 * math.sin(math.pi * min(1, .18 + .72 * t)); c = p[min(9, int(t * 9))]
            for o in ((-.62, .62) if w > .75 else (0,)):
                q = c + side * w * o + d * U(-.2, .2) + [0, 0, .1]; pads.append(q); spread.append(np.clip(w * .52, .3, .62))
                if o: tubes.append((bez(c, c + side * w * o * .4 + [0, 0, .04], q - [0, 0, .06], q - [0, 0, .05], 5), np.linspace(.03, .01, 5), 1))
pads.append(trunk[-1] + [0, 0, .1]); spread.append(.35); pads.append(trunk[-1] - [0, 0, .5]); spread.append(.45)
pads, spread = np.array(pads), np.array(spread); print(len(pads), "plates", flush=True)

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

# tufts of needles on the short shoots, thick along the top of each plate and thin below
NT = 34; at = np.repeat(pads, NT, 0); tp = at + rng.normal(0, 1, (len(at), 3)) * np.c_[np.repeat(spread, NT), np.repeat(spread, NT), np.full(len(at), .055)]
td = unit(rng.normal(0, .3, tp.shape) + [0, 0, .9] + unit((tp - at) * [1, 1, 0] + 1e-6) * .45)
depth = np.clip((tp[:, 2] - at[:, 2] + .1) / .2, 0, 1) * .6 + .4 * np.clip(np.linalg.norm(tp[:, :2], axis=1) / 4, 0, 1)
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
for lod, (count, length, width, share) in enumerate([(16, .17, .017, 1), (7, .24, .056, .6), (4, .32, .15, .34)]):
    V, F, T = tube_mesh(lod); shade = np.where(V[:, 2] > BASE, .55, .9)[:, None] * np.ones(3)
    obs[lod] = [add(f"leaves{lod}", *needles(count, length, width, share)), add(f"bark{lod}", V, F, T, shade)]
for f, lods in (("scan-cedar-hi", [0]), ("scan-cedar", [1, 2])):
    bpy.ops.object.select_all(action="DESELECT")
    for l in lods: [o.select_set(True) for o in obs[l]]
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{f}.glb", export_format="GLB", use_selection=True, export_vertex_color="ACTIVE", export_materials="NONE", export_normals=True)
