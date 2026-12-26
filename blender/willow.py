"""A weeping willow (Salix babylonica) grown from nothing: trunk, limbs, arching boughs, and tresses of thin shoots hung with narrow leaves.
  python willow.py [out folder, default /tmp]    writes scan-willow-hi.glb (lod 0, for computers) and scan-willow.glb (lods 1, 2); then tools/pack.mjs, to .glbz
Meshes are named like the scans (leavesN, barkN). A leaf's UV is not for a picture: u is how far down its shoot it hangs, in metres / 8, for
the wind, and v is a number of the shoot's own. The tree stands at the origin; +x (Blender) is where it leans, out over the water."""
import bpy, sys, math, numpy as np
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
rng = np.random.default_rng(11); U = rng.uniform
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
ang = lambda a: np.array([math.cos(a), math.sin(a), 0.])
UP = np.array([0, 0, 1.])
def bez(a, b, c, d, n):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
tubes = []                                                        # points, radii, importance (3 trunk … 0 the shoots that carry leaves)

# an old trunk, stout and leaning a little, with roots spreading at its foot
trunk = bez(np.array([-.25, 0, -.4]), np.array([-.2, .05, .9]), np.array([.2, -.08, 1.7]), np.array([.42, .05, 2.75]), 14)
rad = np.interp(np.linspace(0, 1, 14), [0, .16, .3, .6, 1], [.86, .58, .47, .42, .40]); tubes.append((trunk, rad, 3))
for k in range(7):
    a = k * .9 + U(-.2, .2); d = ang(a); s = trunk[2] + d * .22; e = trunk[0] * [1, 1, 0] + d * U(1.0, 1.7) + [0, 0, -.28]
    tubes.append((bez(s + [0, 0, .25], s + d * .28 - [0, 0, .1], e - d * .45 + [0, 0, .2], e, 7), np.linspace(.2, .07, 7), 2))
# limbs climb steeply and spread; boughs leave them, go on up, then arch over like the water of a fountain
limbs = []
for k in range(6):
    a = k * 2 * math.pi / 6 + U(-.25, .25) + .2; d = ang(a); s = trunk[-1 - (k % 3)]
    e = np.array([.45, 0, 0]) + d * U(2.0, 3.1) + [0, 0, U(6.3, 7.9)]
    p = bez(s, s + d * .55 + [0, 0, .9], e - d * U(.5, 1.0) - [0, 0, 2.2], e, 15); p[2:-1] += rng.normal(0, .06, (12, 3))
    tubes.append((p, .27 - .17 * np.linspace(0, 1, 15) ** .8, 2)); limbs.append((a, p))
boughs = []
for a, p in limbs:
    for j in range(9):
        i = [4, 6, 7, 8, 9, 10, 11, 13, 14][j]; s = p[i]; b = a + (j % 2 * 2 - 1) * U(.25, 1.15) * (1 if j < 8 else .1); d = ang(b)
        reach, lift = U(1.5, 2.9) * (1.2 if j < 4 else .85), U(.9, 1.7)
        q = bez(s, s + d * reach * .3 + UP * lift, s + d * reach * .85 + UP * lift * 1.05, s + d * reach * 1.12 - UP * U(.2, .9), 11)
        tubes.append((q, .085 - .062 * np.linspace(0, 1, 11), 1)); boughs.append((b, q))
strands = []                                                      # points every 0.12 m, how thick with leaves, its own number
def hang(s, d, top):
    """A shoot that leaves its twig along `d` and gives in to its weight."""
    floor = U(.3, 1.4) if U() < .6 else U(1.5, 4.4); long = min(U(2.6, 7.2), max(.9, top - floor)); n = max(6, int(long / .12))
    t = np.arange(n) * .12; w = (1 - np.exp(-t / U(.28, .6)))[:, None]; go = unit(d * (1 - w) - UP * w * 1.0 + d * .05)
    P = s + np.cumsum(go * .12, 0); ph = U(0, 6.28, 2); P[:, 0] += .05 * np.sin(t * 1.1 + ph[0]) * w[:, 0]; P[:, 1] += .05 * np.sin(t * .9 + ph[1]) * w[:, 0]
    strands.append((P, U(.8, 1.15), U()))
for b, q in boughs:
    for j in range(8):
        i = min(10, 1 + int(j * 1.32)); s = q[i]; c = b + (j % 2 * 2 - 1) * U(.3, 1.2) * (0 if j == 7 else 1); d = ang(c); L = U(.5, 1.25)
        w = bez(s, s + d * L * .4 + UP * .16, s + d * L * .85 + UP * .06, s + d * L * 1.1 - UP * .3, 7); tubes.append((w, .018 - .011 * np.linspace(0, 1, 7), 0))
        for m in range(9):                                        # a tress: a few shoots close together, so that light falls between it and the next
            o = w[1 + int(m * .62)] + rng.normal(0, .06, 3); hang(o, unit(ang(c + U(-.9, .9)) * U(.4, 1) + UP * U(-.1, .3)), o[2])
print(len(boughs), "boughs", len(strands), "shoots", flush=True)

def tube_mesh(level):
    V, F, T, S = [], [], [], []; n = 0
    for pts, r, imp in tubes:
        sides = {0: {3: 20, 2: 10, 1: 6, 0: 3}, 1: {3: 11, 2: 6, 1: 3}, 2: {3: 6, 2: 4}}[level].get(imp)
        if not sides: continue
        if level and len(pts) > 7: k = np.unique(np.r_[np.arange(0, len(pts), 1 + level), len(pts) - 1]); pts, r = pts[k], r[k]
        tan = unit(np.gradient(pts, axis=0)); nrm = unit(np.cross(tan[0], [.3, 1, .1])); run = 0
        for i in range(len(pts)):
            nrm = unit(nrm - tan[i] * (nrm @ tan[i])); bi = np.cross(tan[i], nrm)
            if i: run += np.linalg.norm(pts[i] - pts[i - 1])
            a = np.linspace(0, 2 * math.pi, sides + 1)[:, None]
            lump = 1 + (.07 * np.sin(a * 3 + run * 1.3 + 1) + .05 * np.sin(a * 5 - run * 2.1) if imp == 3 else 0)
            V.append(pts[i] + (nrm * np.cos(a) + bi * np.sin(a)) * r[i] * lump); T.append(np.c_[a[:, 0] / (2 * math.pi) * max(1, round(2 * math.pi * r[0] / .8)), np.full(sides + 1, run / .8)])
            S.append(np.full(sides + 1, np.interp(pts[i][2], [0, .5, 2.5, 5, 8], [.55, .85, .8, .6, .7])))
            if i:
                j = np.arange(sides); b0, b1 = n - sides - 1, n; F += [np.c_[b0 + j, b0 + j + 1, b1 + j + 1], np.c_[b0 + j, b1 + j + 1, b1 + j]]
            n += sides + 1
    return np.concatenate(V), np.concatenate(F), np.concatenate(T), np.concatenate(S)[:, None] * np.ones(3)

axis = np.array([.45, 0])
def leaves(level):
    """Narrow leaves in two loose rows down each shoot, hanging, each folded a little along its rib; with them the shoot itself."""
    step, length, width, share = [(.115, .155, .027, 1), (.27, .3, .078, .62), (.55, .62, .19, .4)][level]; V, F, T, C = [], [], [], []; n = 0
    for k, (P, thick, own) in enumerate(strands):
        if share < 1 and (k * .618) % 1 > share: continue
        run = np.arange(len(P)) * .12; m = int(run[-1] / step * thick); t = np.sort(U(.05, run[-1], m)) if level else np.arange(m) * run[-1] / m + U(0, step, m); t = np.minimum(t, run[-1] - 1e-3)
        at = np.stack([np.interp(t, run, P[:, i]) for i in range(3)], 1); down = unit(np.stack([np.interp(t, run, np.gradient(P[:, i])) for i in range(3)], 1))
        turn = (np.arange(m) % 2) * math.pi + own * 6.28 + rng.normal(0, .55, m) + t * .8; out = np.c_[np.cos(turn), np.sin(turn), np.zeros(m)]
        lie = unit(down + out * U(.25, .75, (m, 1)) - UP * .35); side = unit(np.cross(lie, out + rng.normal(0, .35, (m, 3)))); face = np.cross(side, lie)
        size = (U(.7, 1.12, m) * np.interp(t / run[-1], [0, .12, .8, 1], [.7, 1, 1, .5]))[:, None]; L, W = length * size, width * size * .5
        bend = face * L * U(-.12, .12, (m, 1)); mid = at + lie * L * .42 + bend
        if level < 2: pts = np.stack([at, mid - side * W, mid + face * W * .55, mid + side * W, at + lie * L], 1); tri = [[0, 1, 2], [0, 2, 3], [1, 4, 2], [2, 4, 3]] if level == 0 else [[0, 1, 3], [1, 4, 3]]
        else: pts = np.stack([at, mid - side * W, mid + side * W, at + lie * L], 1); tri = [[0, 1, 2], [1, 3, 2]]
        if level == 1: pts = pts[:, [0, 1, 3, 4]]; tri = [[0, 1, 2], [1, 3, 2]]
        q = pts.shape[1]
        # shade: under the crown it is dim, outside and high up bright; the young ends are yellower
        deep = np.clip(np.linalg.norm(at[:, :2] - axis, axis=1) / 4.6, 0, 1); lit = .42 + .44 * deep + .16 * np.clip(at[:, 2] / 9, 0, 1); lit *= U(.86, 1.12, m); young = np.clip(t / run[-1] * 1.3 - .4, 0, 1) * .5 + own * .35
        col = np.c_[(.74 + .26 * young) * lit, (.92 + .08 * young) * lit, (.80 - .30 * young) * lit]
        V.append(pts.reshape(-1, 3)); F.append((np.arange(m)[:, None, None] * q + np.array(tri)[None]).reshape(-1, 3) + n); C.append(np.repeat(col, q, 0)); T.append(np.repeat(np.c_[t / 8, np.full(m, own)], q, 0)); n += m * q
        if level < 2:                                             # the shoot: a ribbon of three sides near by, a flat one from afar
            keep = slice(None, None, 2 + level * 2); S, s = P[keep], run[keep]; r = np.interp(s / run[-1], [0, 1], [.0055, .0018]) * (1.5 if level else 1); e = 3 if level == 0 else 2
            a = np.arange(e) * 2 * math.pi / e + own * 6; ring = np.stack([np.cos(a), np.sin(a), a * 0], 1); V.append((S[:, None] + ring[None] * r[:, None, None]).reshape(-1, 3)); c = len(S)
            i, j = np.meshgrid(np.arange(c - 1), np.arange(e if e == 3 else 1), indexing="ij"); x, y = (i * e + j).ravel() + n, (i * e + (j + 1) % e).ravel() + n
            F.append(np.r_[np.c_[x, y, x + e], np.c_[y, y + e, x + e]]); C.append(np.tile([.62, .50, .22], (c * e, 1))); T.append(np.repeat(np.c_[s / 8, np.full(c, own)], e, 0)); n += c * e
    return np.concatenate(V), np.concatenate(F), np.concatenate(T), np.concatenate(C)

bpy.ops.wm.read_factory_settings(use_empty=True)
def add(name, V, F, T, C):
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set("co", V.ravel().astype(np.float32)); me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.ravel().astype(np.int32))
    me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, F.size, 3, dtype=np.int32)); me.update(calc_edges=True)
    uv = me.uv_layers.new(name="UVMap"); uv.data.foreach_set("uv", T[F.ravel()].ravel().astype(np.float32))
    a = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[np.clip(C, 0, 1), np.ones(len(C))].ravel().astype(np.float32)); me.color_attributes.active_color = a
    me.polygons.foreach_set("use_smooth", np.ones(len(F), bool)); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); print(name, len(F), "tris", len(V), "points", flush=True); return o
obs = {l: [add(f"leaves{l}", *leaves(l)), add(f"bark{l}", *tube_mesh(l))] for l in range(3)}
for f, lods in (("scan-willow-hi", [0]), ("scan-willow", [1, 2])):
    bpy.ops.object.select_all(action="DESELECT")
    for l in lods: [o.select_set(True) for o in obs[l]]
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{f}.glb", export_format="GLB", use_selection=True, export_vertex_color="ACTIVE", export_materials="NONE", export_normals=True)
