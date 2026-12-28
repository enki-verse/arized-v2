"""Bake the light on Ouranos.

Takes the buildings exported from the website (tools/export-bake.mjs), softens their edges, unwraps them and
calculates two kinds of light on every surface with Cycles: light from the open sky (plus the glazed roofs), and
sunlight bounced off everything around it. Direct sun is left out: the website draws that live.

  python bake.py court [size] [samples] [folder, default /tmp/bake]
      areas: court rotunda hall-e hall-w outer ground columns, and on the second land benches house wings great library study garden cloister studio theatre caverns glasshouse courtyard far-ground
  python bake_pack.py          mixes the two lights and writes public/light and public/models/baked-*.glb
"""
import bpy, bmesh, sys, os, json, math, time
import numpy as np
from mathutils import Matrix, Vector

area = sys.argv[1]
SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 32
DIR = sys.argv[4] if len(sys.argv) > 4 else "/tmp/bake"
HERE = os.path.dirname(os.path.abspath(__file__))
GROUND = {"ground": (0, 0, 272), "far-ground": (-42, -130, 352)}       # x and z of the middle, and the width, as in src/scripts/ouranos/baked.ts
HOME, FAR = ("court", "rotunda", "hall-e", "hall-w", "outer"), ("benches", "house", "wings", "great", "library", "study", "garden", "cloister", "studio", "theatre", "caverns", "glasshouse", "courtyard")
SUN_DIR = Vector((-0.55, -0.52, 0.66)).normalized()       # the website's sun, in Blender's axes
ALBEDO = {"hedge": (.07, .11, .03), "marble": (.78, .72, .62), "stone": (.55, .45, .32), "wall": (.83, .80, .74), "plaster": (.80, .74, .65), "gold": (.65, .38, .06),
          "roof": (.42, .16, .07), "slabs": (.52, .42, .30), "hallfloor": (.36, .20, .10), "paintred": (.32, .07, .04), "paintgreen": (.09, .16, .11), "paintblue": (.045, .10, .19), "paintochre": (.48, .25, .065), "paintrose": (.55, .25, .15), "frieze": (.74, .68, .56),
          "coffer": (.70, .64, .52), "inlay": (.68, .60, .48), "glass": (.02, .02, .03),
          "bark": (.2, .17, .13), "whitewash": (.86, .84, .79), "lining": (.72, .76, .80), "blue": (.08, .17, .27), "dark": (.03, .03, .05), "tiles": (.62, .58, .50), "stars": (.06, .14, .30),
          "dusk": (.36, .24, .37), "bronze": (.06, .13, .15), "niche": (.3, .22, .2), "timber": (.30, .20, .12), "slate": (.028, .037, .032), "teal": (.048, .127, .162), "plum": (.15, .10, .19), "coral": (.48, .21, .15), "violet": (.13, .067, .19), "rosestone": (.46, .13, .08), "roomstone": (.48, .35, .25), "oak": (.36, .13, .03), "walnut": (.11, .035, .015),
          "brass": (.55, .33, .07), "vault": (.09, .03, .09), "caverock": (.5, .37, .24), "ashlar": (.6, .48, .34), "dressed": (.64, .57, .45), "limewash": (.86, .83, .76), "lanternglass": (.3, .2, .1), "pot": (.45, .22, .12), "glaze": (.07, .12, .09), "iron": (.03, .03, .03), "brick": (.42, .19, .12), "soil": (.08, .055, .035), "ironwhite": (.8, .8, .76), "hollow": (.12, .08, .05), "earth": (.3, .24, .16), "ash": (.22, .2, .19), "charred": (.05, .04, .03), "starfloor": (.11, .075, .09), "rosecloth": (.33, .05, .035), "quilt": (.42, .11, .03), "sofabase": (.05, .035, .1), "rug": (.2, .22, .05), "shade": (.05, .3, .18)}
EMIT = {"lantern": (34.0, 19.0, 6.5), "skylight": (11.0, 11.0, 11.0), "oculus": (62.0, 62.0, 66.0), "lamp": (46.0, 30.0, 15.0), "glow": (6.5, 6.2, 5.8), "northlight": (2.4, 2.55, 2.8), "courtlight": (1.9, 1.95, 2.0)}       # brighter than the eye sees them, so the rooms feel day-lit
EMIT.update({"pane7": (5.6, 4.6, 1.3), "pane6": (4.6, 3.5, .8), "pane5": (3.5, 2.2, .4), "pane4": (2.7, 1.2, .23), "pane3": (2.3, .65, .2), "pane2": (2.0, .38, .17), "pane1": (1.6, .2, .2)})   # the library's windows, from yellow round to red
BEVEL = {"marble", "stone", "wall", "plaster", "paintred", "paintgreen", "paintblue", "paintochre", "paintrose", "frieze", "slabs", "whitewash", "blue", "rosestone", "roomstone", "oak", "walnut"}
PLAIN = {"garden", "cloister", "studio", "theatre", "caverns", "glasshouse", "courtyard"}       # many round and thin pieces: only blocks and slabs get worn edges there, or the models grow too large for a phone
t0 = time.time()
say = lambda *a: print(f"[{time.time() - t0:5.0f}s]", *a, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=f"{DIR}/scene.glb")
objs = [o for o in bpy.data.objects if o.type == "MESH" and o.name.count("|") == 3]

def material(name, color, emit=None, vcol=False, through=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    if emit:
        e = nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (*emit, 1); 
        # shines one way only, into the room; from behind it is not there
        geo, clear, mix = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeBsdfTransparent"), nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(geo.outputs["Backfacing"], mix.inputs[0]); nt.links.new(e.outputs[0], mix.inputs[1]); nt.links.new(clear.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0]); return m
    d = nt.nodes.new("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (*color, 1); last = d
    if vcol:
        a = nt.nodes.new("ShaderNodeVertexColor"); nt.links.new(a.outputs[0], d.inputs[0])
    if through:
        t = nt.nodes.new("ShaderNodeBsdfTranslucent"); t.inputs[0].default_value = (*color, 1)
        mix = nt.nodes.new("ShaderNodeMixShader"); mix.inputs[0].default_value = through
        nt.links.new(d.outputs[0], mix.inputs[1]); nt.links.new(t.outputs[0], mix.inputs[2]); last = mix
    nt.links.new(last.outputs[0], out.inputs[0]); return m
mats = {k: material(k, v) for k, v in ALBEDO.items()}
mats.update({k: material(k, None, emit=v) for k, v in EMIT.items()})
mats["ground"] = material("ground", (.3, .3, .2), vcol=True)

groups, strips = {}, {}
for o in objs:
    ar, mat, kind, n = o.name.split("|")
    n = int(n.split(".")[0])
    if o.data.users > 1 and kind != "column": o.data = o.data.copy()
    o.data.materials.clear(); o.data.materials.append(mats[mat])
    if mat == "hedge":                                                    # leaves let a good deal of light through: a hedge shades like a wall of two fifths its height
        inv, low = o.matrix_world.inverted(), min((o.matrix_world @ v.co).z for v in o.data.vertices)
        for v in o.data.vertices: w = o.matrix_world @ v.co; w.z = low + (w.z - low) * .4; v.co = inv @ w
    if kind.startswith("strip"): strips[o] = int(kind[5:])
    groups.setdefault("columns" if kind == "column" else "lights" if mat in EMIT else ar, []).append((n, o, mat))

def soften(o, mat):
    """Weld the piece, then give its hard edges a small worn bevel."""
    me = o.data; me.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    if mat in ("coffer", "lining", "stars"): bmesh.ops.reverse_faces(bm, faces=bm.faces)      # the inside of the dome
    dim = np.ptp(np.array([v.co for v in bm.verts]), axis=0)
    if o in strips:                                                       # remember which strip each face belongs to
        tag = bm.faces.layers.int.new("strip"); k = 1 + list(strips).index(o)
        for f in bm.faces: f[tag] = k
    elif mat in BEVEL and len(bm.faces) < (120 if area in PLAIN else 900) and dim.min() > 0.05 and sorted(dim)[1] > 0.15:
        bm.normal_update()
        hard = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(38)]
        if hard: bmesh.ops.bevel(bm, geom=hard, offset=min(0.018, 0.2 * dim.min()), segments=2, profile=0.6, affect="EDGES", clamp_overlap=True)
    for e in bm.edges: e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(50))
    for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free()
    if "custom_normal" in me.attributes: me.attributes.remove(me.attributes["custom_normal"])

# ---- things that shade the buildings: trees, shrubs, rocks
planted = json.load(open(f"{DIR}/planted.json"))
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
leaf, bark, rock = material("leaf", (.17, .2, .05), through=.35), material("bark", (.2, .17, .13)), material("rock", (.4, .28, .16))
def stand(src, wanted, mats_, kind):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=src)
    new = [o for o in bpy.data.objects if o not in before]; ms = []
    for o in new:
        if o.type == "MESH" and o.name.split(".")[0] in wanted:
            me = o.data; me.transform(o.matrix_world); me.materials.clear(); me.materials.append(mats_[wanted.index(o.name.split(".")[0])]); ms.append(me)
    for o in new: bpy.data.objects.remove(o)
    for el in planted[kind]:
        M = C @ Matrix([el[i::4] for i in range(4)]) @ C.inverted()
        for me in ms: i = bpy.data.objects.new(kind, me); i.matrix_world = M; sc.collection.objects.link(i)
for k in ("olive", "fig", "laurel", "pine"): stand(f"{DIR}/scan-{k}.glb", ["leaves1", "bark1"], [leaf, bark], k)
if planted.get("willow"): stand(f"{DIR}/scan-willow.glb", ["leaves1", "bark1"], [leaf, bark], "willow")
if planted.get("cedar"): stand(f"{DIR}/scan-cedar.glb", ["leaves1", "bark1"], [leaf, bark], "cedar")
if planted.get("violet"): stand(f"{DIR}/scan-blossom.glb", ["leaves1", "bark1"], [material("petal", (.36, .22, .55), through=.35), bark], "violet")
stand(f"{DIR}/scan-rocks.glb", ["r1"], [rock], "rock")

# ---- light: a bright cloudy sky all around (the island floats among clouds) and a warm sun
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; nt = w.node_tree
bg = nt.nodes["Background"]; tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); ramp = nt.nodes.new("ShaderNodeValToRGB"); mp = nt.nodes.new("ShaderNodeMapRange")
mp.inputs[1].default_value = -1; nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs[2], mp.inputs[0]); nt.links.new(mp.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
cr = ramp.color_ramp; cr.elements[0].position = 0; cr.elements[0].color = (.42, .45, .52, 1); cr.elements[1].position = 1; cr.elements[1].color = (.20, .33, .62, 1)
e = cr.elements.new(.52); e.color = (.52, .56, .64, 1); e = cr.elements.new(.75); e.color = (.36, .46, .66, 1)
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sun.data.energy = 3.5; sun.data.color = (1.0, .672, .352); sun.data.angle = .02
sun.rotation_euler = SUN_DIR.to_track_quat("Z", "Y").to_euler(); sc.collection.objects.link(sun)

sc.render.engine = "CYCLES"; sc.cycles.samples = SAMPLES; sc.cycles.use_adaptive_sampling = False
sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 4; sc.cycles.transparent_max_bounces = 4; sc.cycles.sample_clamp_indirect = 6
sc.render.bake.margin = 6

for ar, lst in groups.items():
    if (ar == area and ar != "columns") or (ar in HOME and area not in FAR):                    # what stands on the other land only casts its shade, and can stay as it is
        for _, o, mat in lst: soften(o, mat)
say("scene ready,", len(bpy.data.objects), "objects")

def only(obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
def two_lights(run):
    """Sky light with its bounces, then only the bounces of the sun."""
    lamps = [o for _, o, _ in groups["lights"]]
    if area in GROUND:                                                    # those two only help rooms; the grass has the sky itself
        for o in lamps: o.hide_render = o.name.split("|")[1] in ("northlight", "courtlight")
    b = sc.render.bake; b.use_pass_color = False
    sun.hide_render = True; bg.inputs[1].default_value = 1
    b.use_pass_direct = b.use_pass_indirect = True; run("sky"); say("sky light done")
    sun.hide_render = False; bg.inputs[1].default_value = 0
    for o in lamps: o.hide_render = True
    b.use_pass_direct = False; run("sun"); say("bounced sun done")

if area == "columns":
    obs = [o for _, o, _ in sorted(groups["columns"], key=lambda x: x[0])]
    for o in obs:
        o.data = o.data.copy(); a = o.data.color_attributes.new("L", "FLOAT_COLOR", "POINT"); o.data.color_attributes.active_color = a
    # where each point sits on its own column: (column, angle around it, height up it)
    loc = [np.array([v.co for v in o.data.vertices], np.float32) for o in obs]
    np.save(f"{DIR}/columns_at.npy", np.concatenate([np.c_[np.full(len(p), i), np.arctan2(p[:, 0], -p[:, 1]), p[:, 2] / p[:, 2].max()] for i, p in enumerate(loc)]).astype(np.float32))
    if SAMPLES == 0: sys.exit()
    sc.render.bake.target = "VERTEX_COLORS"
    def run(tag):
        only(obs); bpy.ops.object.bake(type="DIFFUSE"); res = []
        for o in obs:
            a = o.data.color_attributes["L"]; v = np.zeros(len(a.data) * 4, np.float32); a.data.foreach_get("color", v); res.append(v.reshape(-1, 4)[:, :3])
        np.save(f"{DIR}/columns_{tag}.npy", np.concatenate(res)); say(tag, sum(map(len, res)), "points")
    two_lights(run); sys.exit()

if area in GROUND:
    cx, cz, span = GROUND[area]; ob = groups[area][0][1]; me = ob.data; me.transform(ob.matrix_world); ob.parent = None; ob.matrix_world = Matrix()
    uv = me.uv_layers.new(name="Light"); co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    vi = np.zeros(len(me.loops), int); me.loops.foreach_get("vertex_index", vi)
    # image row 0 is the top in the website, where v runs with +z, that is with Blender's -y
    uv.data.foreach_set("uv", np.c_[(co[vi, 0] - cx) / span + .5, .5 + (co[vi, 1] + cz) / span].ravel())
else:
    only([o for _, o, _ in groups[area]]); bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.name = area
    mod = ob.modifiers.new("wn", "WEIGHTED_NORMAL"); mod.keep_sharp = True; mod.weight = 60; bpy.ops.object.modifier_apply(modifier="wn")
    me = ob.data; uv = me.uv_layers.new(name="Light"); me.uv_layers.active = uv
    tag = me.attributes.get("strip"); tags = np.zeros(len(me.polygons), np.int32)
    if tag: tag.data.foreach_get("value", tags)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_mode(type="FACE"); bpy.ops.mesh.select_all(action="DESELECT"); bpy.ops.object.mode_set(mode="OBJECT")
    me.polygons.foreach_set("select", tags == 0); me.update()
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_mode(type="FACE")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=2.5 / SIZE, margin_method="FRACTION", area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    if tags.any():
        # round things get a band of their own at the top of the picture, so their light runs around them unbroken
        def loops(l): a = np.zeros(len(l.data) * 2, np.float32); l.data.foreach_get("uv", a); return a.reshape(-1, 2)
        uv = me.uv_layers["Light"]; own, new = loops(me.uv_layers[0]), loops(uv)
        lt = np.zeros(len(me.polygons), np.int32); me.polygons.foreach_get("loop_total", lt); lt = np.repeat(tags, lt)
        px, gap, rows = 1 / SIZE, 4 / SIZE, [r * SIZE / 1536 for r in strips.values()]
        here = [k for k in range(1, len(rows) + 1) if (tags == k).any()]
        y = 1 - gap; free = 1 - sum(rows[k - 1] * px + gap for k in here) - gap
        new[lt == 0, 1] *= free
        for k in here:
            h = rows[k - 1] * px; m = lt == k; y -= h
            new[m, 0] = 2 * px + own[m, 0] * (1 - 4 * px); new[m, 1] = y + px + own[m, 1] * (h - 2 * px); y -= gap
        uv.data.foreach_set("uv", new.ravel())
    say(area, len(me.polygons), "faces unwrapped")
uv = me.uv_layers["Light"]; me.uv_layers.active = uv; uv.active_render = True

img = bpy.data.images.new("L", SIZE, SIZE, float_buffer=True, alpha=True); img.colorspace_settings.name = "Non-Color"
for m in {s.material for s in ob.material_slots}:
    n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n
def run(tag):
    only([ob]); bpy.ops.object.bake(type="DIFFUSE")
    px = np.zeros(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(px); np.save(f"{DIR}/{area}_{tag}.npy", px.reshape(SIZE, SIZE, 4)[::-1])
two_lights(run)

if area not in GROUND:
    me.uv_layers.active = me.uv_layers[0]; me.uv_layers[0].active_render = True
    only([ob]); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.separate(type="MATERIAL"); bpy.ops.object.mode_set(mode="OBJECT")
    parts = list(bpy.context.selected_objects)
    for i, o in enumerate(parts):
        used = o.data.materials[o.data.polygons[0].material_index].name; o.name = o.data.name = f"{area}_{used}_{i}"; o.data.materials.clear()
    only(parts)
    bpy.ops.export_scene.gltf(filepath=f"{DIR}/baked-{area}.glb", export_format="GLB", use_selection=True, export_materials="NONE", export_normals=True, export_vertex_color="ACTIVE" if area in ("caverns", "courtyard") else "NONE")       # the caverns' rock keeps the colours of its beds, the old tree its hollow
say("finished", area)
