# Renders leaf-spray textures (RGBA) for the Ouranos trees with Cycles.
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix, Euler

OUT = "/home/user/blender/out/"

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = 1024
    sc.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w"); sc.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.85, 0.9, 1.0, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.32
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 2.6; sun.data.angle = 0.05; sun.rotation_euler = Euler((0.55, 0.3, 0.3))
    sc.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"; cam.location = (0, 0, 5)
    sc.collection.objects.link(cam); sc.camera = cam
    return sc, cam

def leaf_material(name, under=(0.4, 0.44, 0.34, 1), rough=0.45):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes["Principled BSDF"]
    attr = nt.nodes.new("ShaderNodeVertexColor"); attr.layer_name = "Col"
    # leaf undersides are paler and duller (silvery on a holm oak)
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    nt.links.new(geo.outputs["Backfacing"], mix.inputs[0])
    nt.links.new(attr.outputs["Color"], mix.inputs[6])
    mix.inputs[7].default_value = under
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    # thin leaves let light through
    tr = bsdf.inputs.get("Transmission Weight") or bsdf.inputs.get("Transmission")
    if tr: tr.default_value = 0.0
    return m

def add_mesh(name, verts, faces, cols, mat):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    ca = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    for poly in me.polygons:
        for li in poly.loop_indices:
            ca.data[li].color = cols[me.loops[li].vertex_index]
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); ob.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(ob)
    return ob

class Builder:
    def __init__(s): s.v, s.f, s.c = [], [], []
    def quad_strip(s, pts, widths, side, col0, col1):
        # a flat ribbon along pts, width direction 'side' per point
        base = len(s.v); n = len(pts)
        for i, (p, w, sd) in enumerate(zip(pts, widths, side)):
            t = i / max(1, n - 1)
            col = tuple(col0[k] * (1 - t) + col1[k] * t for k in range(3)) + (1,)
            s.v += [tuple(p - sd * w), tuple(p + sd * w)]; s.c += [col, col]
        for i in range(n - 1):
            a = base + i * 2; s.f.append((a, a + 1, a + 3, a + 2))
    def leaf(s, origin, direction, normal, length, width, col, fold=0.25, tip=1.0):
        d = direction.normalized(); nrm = normal.normalized(); side = d.cross(nrm).normalized()
        pts, ws, sides = [], [], []
        N = 7
        for i in range(N + 1):
            t = i / N
            w = width * math.sin(math.pi * min(1, t ** 0.85)) * (1 - 0.25 * t) if t < 1 else 0.0005
            p = origin + d * (length * t) + nrm * (fold * width * math.sin(math.pi * t) * 0.3 - 0.02 * length * t * t)
            pts.append(p); ws.append(max(w, 0.0005)); sides.append(side)
        dark = tuple(x * 0.75 for x in col)
        s.quad_strip(pts, ws, sides, dark, col)
    def stem(s, a, b, r, col):
        d = (b - a); side = d.cross(Vector((0, 0, 1))).normalized() * r
        s.quad_strip([a, b], [r, r * 0.6], [side.normalized(), side.normalized()], col, col)

def jitter(c, amt=0.08):
    return tuple(max(0, min(1, x * (1 + (random.random() - 0.5) * amt * 2))) for x in c)

def broadleaf(seed=1, small=False):
    # holm-oak / olive spray: a forked twig with small glossy elliptic leaves
    random.seed(seed); B = Builder()
    up = Vector((0, 0, 1))
    def twig(p, d, length, depth):
        segs = 9
        prev = p
        for i in range(1, segs + 1):
            t = i / segs
            d = (d + Vector(((random.random() - .5) * .25, (random.random() - .5) * .25, 0))).normalized()
            q = prev + d * (length / segs)
            B.stem(prev, q, 0.0035 * (1 - t * 0.6) * (1 + depth), (0.3, 0.24, 0.17))
            for sgn in (-1, 1):
                if random.random() < 0.9:
                    ld = (d * 0.55 + d.cross(up) * sgn * (0.8 + random.random() * 0.4)).normalized()
                    base = (0.09, 0.19, 0.06) if random.random() < 0.65 else (0.17, 0.30, 0.09)
                    B.leaf(q, ld, up + Vector(((random.random() - .5), (random.random() - .5), (random.random() - .5) * 0.6)) * 1.3,
                           0.045 + random.random() * 0.025, 0.011 + random.random() * 0.006, jitter(base, 0.2))
            if depth > 0 and i in (2, 4, 6):
                nd = (d + d.cross(up) * (1 if i == 2 else -1) * 0.9).normalized()
                twig(q, nd, length * 0.55, depth - 1)
            prev = q
        # a terminal rosette
        for k in range(5):
            a = k / 5 * 6.283 + random.random()
            ld = (d * 0.8 + Vector((math.cos(a), math.sin(a), 0)) * 0.6).normalized()
            B.leaf(prev, ld, up + Vector(((random.random() - .5), (random.random() - .5), 0)), 0.055 + random.random() * 0.02, 0.012, jitter((0.2, 0.34, 0.1), 0.15))
    if small:
        # one twig: a single sprig of a few leaves, for small cards
        twig(Vector((0, -0.17, 0)), Vector((0.05, 1, 0)).normalized(), 0.26, 0)
        return B, 0.42
    for k in range(5):
        twig(Vector(((k - 2) * 0.04, -0.27, (k % 3) * 0.04)), Vector(((k - 2) * 0.3, 1, 0.06 - (k % 3) * 0.05)).normalized(), 0.34, 1)
    for k in range(0):
        twig(Vector((0, -0.24, 0)) + Vector(((k - 1) * 0.05, 0, 0)), Vector((math.cos(a + 3.14159 / 2 * 2), math.sin(-a), 0)).normalized() if False else Vector(((k - 1) * 0.45, 1, 0)).normalized(), 0.42, 1)
    return B, 0.62

def pine(seed=2, small=False):
    # stone-pine needle tufts: bundles of long thin needles fanning from twig tips
    random.seed(seed); B = Builder()
    for t in range(2 if small else 16):
        sp = 0.06 if small else 0.5
        c = Vector(((random.random() - .5) * sp, (random.random() - .5) * sp, random.random() * 0.12))
        B.stem(c - Vector((0.03, 0.03, 0)), c, 0.008, (0.35, 0.26, 0.18))
        for n in range(70):
            a = random.random() * 6.283
            el = random.random() * 1.2
            d = Vector((math.cos(a) * math.cos(el * 0.5), math.sin(a) * math.cos(el * 0.5), math.sin(el) * 0.3))
            ln = 0.09 + random.random() * 0.06
            col = jitter((0.1, 0.22, 0.08) if random.random() < 0.7 else (0.2, 0.33, 0.12), 0.2)
            pts = [c + d * (ln * i / 4) + Vector((0, 0, -0.01 * (i / 4) ** 2)) for i in range(5)]
            side = d.cross(Vector((0, 0, 1))).normalized()
            B.quad_strip(pts, [0.0022, 0.002, 0.0017, 0.0012, 0.0004], [side] * 5, tuple(x * 0.7 for x in col), col)
    return B, (0.36 if small else 0.72)

def cypress(seed=3, small=False):
    # Italian-cypress spray: irregular, feathery branchlets clothed in tiny overlapping scales
    random.seed(seed); B = Builder()
    up = Vector((0, 0, 1))
    def frond(p, d, length, depth, z):
        segs = max(4, int(length / 0.018)); prev = p; side = 1 if random.random() < 0.5 else -1
        for i in range(1, segs + 1):
            t = i / segs
            d = (d + Vector(((random.random() - .5) * .3, (random.random() - .5) * .3, 0))).normalized()
            q = prev + d * (length / segs)
            tone = random.random()
            col = jitter((0.05, 0.13, 0.04) if tone < 0.55 else (0.1, 0.21, 0.06) if tone < 0.9 else (0.2, 0.3, 0.1), 0.15)
            nrm = up + Vector(((random.random() - .5), (random.random() - .5), 0)) * 0.8
            w = (0.0075 if depth < 2 else 0.006) * (1.25 - t * 0.6)
            B.leaf(prev + Vector((0, 0, z)), d, nrm, length / segs * 1.9, w, col, fold=0.6)
            if depth > 0 and random.random() < 0.55 and 0.08 < t < 0.92:
                side = -side
                nd = (d + d.cross(up) * side * (0.6 + random.random() * 0.7)).normalized()
                frond(q, nd, length * (0.35 + random.random() * 0.25) * (1 - t * 0.4), depth - 1, z + 0.004 * (random.random() - 0.3))
            prev = q
    if small:
        frond(Vector((0, -0.2, 0)), Vector((0, 1, 0)), 0.36, 3, 0)
        return B, 0.46
    for k in range(6):
        a = (k - 2.5) * 0.16 + (random.random() - .5) * 0.15
        frond(Vector(((k - 2.5) * 0.03, -0.33, 0)), Vector((math.sin(a), math.cos(a), 0)), 0.4 + random.random() * 0.06, 3, (k % 3) * 0.02)
    return B, 0.66

import functools
JOBS = [("leaf-broad", broadleaf), ("leaf-pine", pine), ("leaf-cypress", cypress)]
JOBS += [(n + "-s", functools.partial(f, small=True)) for n, f in JOBS]
if "--small" in sys.argv: JOBS = JOBS[3:]
for name, fn in JOBS:
    sc, cam = reset()
    B, size = fn()
    mat = leaf_material("leaf", *(((0.42, 0.46, 0.36, 1), 0.38) if name.startswith("leaf-broad") else ((0.2, 0.3, 0.14, 1), 0.55)))
    add_mesh(name, B.v, B.f, B.c, mat)
    cam.data.ortho_scale = size * (1.18 if name == "leaf-broad" else 1.0)
    if name.endswith("-s"): sc.render.resolution_x = sc.render.resolution_y = 512
    sc.render.filepath = OUT + name + ".png"
    bpy.ops.render.render(write_still=True)
    print("rendered", name, len(B.f), "faces")
