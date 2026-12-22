# Renders cumulus cloud sprites (RGBA) for the Ouranos sky: metaball cumulus filled with a
# noise-broken volume, lit by a low sun with multiple scattering, seen from the side.
import bpy, math, random, sys
from mathutils import Vector, Euler

OUT = "/home/user/blender/out/"
SEEDS = [int(a) for a in sys.argv[sys.argv.index("--") + 1:]] if "--" in sys.argv else [1, 2, 3, 4]

def build(seed):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(seed)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
    sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.cycles.volume_bounces = 6; sc.cycles.max_bounces = 8; sc.cycles.transparent_max_bounces = 8
    sc.cycles.volume_step_rate = 2.0
    sc.render.film_transparent = True
    sc.render.resolution_x = 640; sc.render.resolution_y = 448
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Punchy"; sc.view_settings.exposure = 0.7
    world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
    bg = world.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.45, 0.62, 1.0, 1); bg.inputs[1].default_value = 1.5
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 14.0; sun.data.angle = 0.02; sun.data.color = (1.0, 0.97, 0.9)
    # sunlight travelling right, down and a little away from us: lit from the upper left
    sun.rotation_euler = Vector((0.55, 0.35, -0.75)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(sun)
    # metaball cumulus: a flat base with rising domes, biggest near the middle
    mb = bpy.data.metaballs.new("cloud"); mb.resolution = 0.07; mb.threshold = 0.6
    ob = bpy.data.objects.new("cloud", mb); sc.collection.objects.link(ob)
    W = 6.0 + (seed % 3 - 1) * 0.8
    els = []
    def add(co, r):
        e = mb.elements.new(); e.co = co; e.radius = r; els.append((Vector(co), r))
    # big domes along a base, tallest near the middle
    for i in range(16):
        x = (random.random() - 0.5) * W
        mid = math.cos(x / W * math.pi) ** 1.5
        r = 0.6 + 1.0 * mid * (0.6 + random.random() * 0.5)
        add((x, (random.random() - 0.5) * 1.2 * (0.5 + mid), r * (0.2 + random.random() * 0.6) * (0.4 + mid)), r)
    # cauliflower: smaller billows budding off the upper surface of earlier ones, twice over
    for level, (count, k) in enumerate(((40, 0.5), (90, 0.28))):
        base = list(els)
        for i in range(count):
            c, r = random.choice(base)
            th = random.random() * 2 * math.pi; el = random.uniform(0.15, 1.4)
            d = Vector((math.cos(th) * math.cos(el), math.sin(th) * math.cos(el) * 0.7, math.sin(el)))
            add(tuple(c + d * r * 0.62), r * k * random.uniform(0.7, 1.2))
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.active_object
    # cut the base flat, as cumulus sit on a level condensation line
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data)
    for v in bm.verts:
        if v.co.z < -0.15: v.co.z = -0.15 - (v.co.z + 0.15) * 0.15
    bm.to_mesh(ob.data); bm.free()
    # small billows over the whole surface
    ob.modifiers.new("sub", "SUBSURF").levels = 1
    tex = bpy.data.textures.new("billow", "CLOUDS"); tex.noise_scale = 0.35; tex.noise_depth = 3; tex.noise_basis = "VORONOI_F1"
    dm = ob.modifiers.new("disp", "DISPLACE"); dm.texture = tex; dm.strength = 0.35; dm.mid_level = 0.3
    m = bpy.data.materials.new("vol"); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = (1, 1, 1, 1)
    vol.inputs["Anisotropy"].default_value = 0.55
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 1.6; noise.inputs["Detail"].default_value = 8; noise.inputs["Roughness"].default_value = 0.62
    noise.noise_dimensions = "4D"; noise.inputs["W"].default_value = seed * 1.7
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.26; ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    ramp.color_ramp.elements[1].position = 0.56; ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = 14.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], mul.inputs[0])
    nt.links.new(mul.outputs[0], vol.inputs["Density"])
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    ob.data.materials.append(m)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"; cam.data.ortho_scale = W * 1.45
    cam.location = (0, -20, 1.15); cam.rotation_euler = Euler((math.radians(90), 0, 0))
    sc.collection.objects.link(cam); sc.camera = cam
    return sc

for seed in SEEDS:
    sc = build(seed)
    sc.render.filepath = f"{OUT}cloud-{seed}.png"
    bpy.ops.render.render(write_still=True)
    print("rendered cloud", seed)
