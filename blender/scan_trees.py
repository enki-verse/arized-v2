"""Turn a scanned tree (Poly Haven, CC0, 1-2 million triangles) into three light versions for the web.

Every scanned leaf is re-made as a tiny folded polygon that keeps its place, tilt, size and texture, so no
alpha cut-outs are needed. Lighter versions keep fewer, larger leaves. Trunk and twigs are decimated.
Shade inside the crown is baked into vertex colours.

  python scan_trees.py searsia_lucida laurel 4
  python scan_trees.py island_tree_02 olive      ->  public/models/scan-olive.glb  (leaves0..2, bark0..2, twigs0..1)
  LEAVES=0.45 CARDS=1 python scan_trees.py jacaranda_tree blossom      the violet trees
Source glTFs are downloaded to $PH (default ~/ph).
"""
import bpy, sys, os, glob, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

src, name = sys.argv[1:3]
PH = os.environ.get("PH", os.path.expanduser("~/ph"))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/models")
CARDS = bool(os.environ.get("CARDS"))             # leaves carry a picture of a whole truss of blossom instead of their own texture
rng = np.random.default_rng(4)
K = float(os.environ.get("LEAVES", 1))              # of a tree with very many leaves, only this share
LEAVES = [(K, 4), (0.3 * K, 2), (0.075 * K, 2)]  # share of leaves kept, triangles per leaf
BARK = [9000, 2600, 700]
TWIGS = [22000, 3500]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glob.glob(f"{PH}/{src}/*.gltf")[0])
obs = sorted((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: -len(o.data.polygons))
JOIN = int(sys.argv[3]) if len(sys.argv) > 3 else 1                        # stand several scanned plants together as one dense bush
bpy.ops.object.select_all(action="DESELECT")
for i, o in enumerate(obs[:JOIN]):
    if JOIN > 1: o.parent = None; o.location = (0, 0, 0); o.rotation_mode = "XYZ"; o.rotation_euler = (0, 0, i * 2.1); o.scale = (1, 1, 0.8)
    o.select_set(True)
for o in obs[JOIN:]: bpy.data.objects.remove(o)
ob = obs[0]; bpy.context.view_layer.objects.active = ob
if JOIN > 1: bpy.ops.object.join()
bpy.ops.object.transform_apply()
me = ob.data
n = len(me.polygons)
mi = np.zeros(n, int); me.polygons.foreach_get("material_index", mi)
lv = np.zeros(len(me.loops), int); me.loops.foreach_get("vertex_index", lv); tri = lv.reshape(-1, 3)
co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
uvl = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get("uv", uvl); uvl = uvl.reshape(-1, 2)
uvv = np.zeros((len(co), 2)); uvv[lv] = uvl                                    # the importer splits vertices at uv seams
mats = [m.name for m in me.materials]
kind = {("leaves" if "leaves" in m else "twigs" if ("branches" in m or "twigs" in m) else "bark"): i for i, m in enumerate(mats)}

def islands(t):
    V = len(co)
    g = coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(V, V))
    _, l = connected_components(g, False)
    u, inv = np.unique(l[t[:, 0]], return_inverse=True)
    return inv, len(u)

def mesh(nm, verts, faces, uvs, mat):
    m = bpy.data.meshes.new(nm); m.from_pydata(verts.tolist(), [], faces.tolist()); m.materials.append(mat)
    l = m.uv_layers.new(name="UVMap"); idx = np.zeros(len(m.loops), int); m.loops.foreach_get("vertex_index", idx)
    l.data.foreach_set("uv", uvs[idx].ravel())
    m.shade_smooth() if hasattr(m, "shade_smooth") else None
    o = bpy.data.objects.new(nm, m); bpy.context.scene.collection.objects.link(o); return o

out = []
# ---- leaves
t = tri[mi == kind["leaves"]]; inv, N = islands(t)
order = np.argsort(inv, kind="stable"); t, inv = t[order], inv[order]
start = np.searchsorted(inv, np.arange(N)); cnt = np.bincount(inv)
hexa = np.zeros((N, 6), int); area = np.zeros(N); card = np.zeros((N, 6, 2))
for k in range(N):
    vs = np.unique(t[start[k]:start[k] + cnt[k]])
    P, Q = co[vs], uvv[vs]
    c = P - P.mean(0); w = np.linalg.svd(c, full_matrices=False)[2]           # long axis, width axis, normal
    a, b = c @ w[0], c @ w[1]; L = np.ptp(a) + 1e-9; s = (a - a.min()) / L
    area[k] = L * np.ptp(b)
    pick = lambda lo, hi, sg: vs[np.argmax(np.where((s >= lo) & (s <= hi), sg * b, -9))]
    hexa[k] = [vs[np.argmin(a)], pick(.15, .5, 1), pick(.5, .85, 1), vs[np.argmax(a)], pick(.5, .85, -1), pick(.15, .5, -1)]
    if CARDS: at = np.searchsorted(vs, hexa[k]); card[k] = np.c_[s[at], np.clip(b[at] / (np.ptp(b) + 1e-9), -.5, .5) + .5]
print(src, "leaves", N, flush=True)
perm = rng.permutation(N)
for lod, (share, tris) in enumerate(LEAVES):
    keep = perm[: max(1, int(N * share))]; g = (share ** -0.44 if share < 1 else 1.06) * (1.7 if JOIN > 1 else 1)
    H = hexa[keep]; P = co[H]; ctr = P.mean(1, keepdims=True); P = ctr + (P - ctr) * g; U = card[keep] if CARDS else uvv[H]
    if tris == 2: P, U, f = P[:, [0, 1, 3, 4]], U[:, [0, 1, 3, 4]], np.array([[0, 1, 2], [0, 2, 3]])
    else: f = np.array([[0, 1, 5], [1, 2, 5], [2, 4, 5], [2, 3, 4]])
    q = P.shape[1]; F = (f[None] + (np.arange(len(keep)) * q)[:, None, None]).reshape(-1, 3)
    out.append(mesh(f"leaves{lod}", P.reshape(-1, 3), F, U.reshape(-1, 2), me.materials[kind["leaves"]]))
# ---- trunk and twigs
def part(nm, k, target, keep_share):
    t = tri[mi == kind[k]]; inv, N = islands(t)
    if keep_share < 1:
        size = np.zeros(N)
        lo = np.full((N, 3), 1e9); hi = -lo
        for j in range(3): np.minimum.at(lo, inv, co[t[:, j]]); np.maximum.at(hi, inv, co[t[:, j]])
        size = np.linalg.norm(hi - lo, axis=1); t = t[(size >= np.quantile(size, 1 - keep_share))[inv]]
    u, ix = np.unique(t, return_inverse=True)
    o = mesh(nm, co[u], ix.reshape(-1, 3), uvv[u], me.materials[kind[k]])
    r = target / len(t)
    if r < 1:
        d = o.modifiers.new("d", "DECIMATE"); d.ratio = r
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="d")
    out.append(o)
for i, b in enumerate(BARK): part(f"bark{i}", "bark", b, 1)
if "twigs" in kind:
    for i, b in enumerate(TWIGS): part(f"twigs{i}", "twigs", b, [0.6, 0.15][i])
bpy.data.objects.remove(ob)

# ---- shade inside the crown
sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.render.bake.target = "VERTEX_COLORS"
w = bpy.data.worlds.new("w"); sc.world = w; w.light_settings.distance = 1.6
for lod in range(3):
    grp = [o for o in out if o.name.endswith(str(lod))]
    for o in out: o.hide_render = o not in grp
    for o in grp:
        a = o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT"); o.data.color_attributes.active_color = a
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type="AO")
        v = np.zeros(len(a.data) * 4); a.data.foreach_get("color", v)
        print(o.name, len(o.data.polygons), "tris, shade", v.reshape(-1, 4)[:, 0].mean().round(2), flush=True)
for o in out:
    o.hide_render = False; o.data.materials.clear(); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f"{OUT}/scan-{name}.glb", export_format="GLB", use_selection=True, export_vertex_color="ACTIVE", export_materials="NONE", export_normals=True)
print(name, os.path.getsize(f"{OUT}/scan-{name}.glb") // 1024, "KB")
