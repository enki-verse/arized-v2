# Builds the three Ouranos tree species as GLB: a branching bark mesh and leaf cards at the twigs.
import bpy, math, random
from mathutils import Vector, Matrix, Quaternion

OUT = "/home/user/arized-v2/public/models/"

class Mesh:
    def __init__(s): s.v, s.f, s.uv = [], [], []
    def tube(s, pts, radii, sides=7):
        n = len(pts); base = len(s.v)
        # parallel-transported frames
        t0 = (pts[1] - pts[0]).normalized()
        ref = Vector((0, 0, 1)) if abs(t0.z) < 0.9 else Vector((1, 0, 0))
        nrm = t0.cross(ref).normalized()
        length = 0
        for i in range(n):
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            nrm = (nrm - t * nrm.dot(t)).normalized()
            bi = t.cross(nrm)
            if i > 0: length += (pts[i] - pts[i - 1]).length
            for j in range(sides + 1):
                a = j / sides * 2 * math.pi
                d = nrm * math.cos(a) + bi * math.sin(a)
                s.v.append(tuple(pts[i] + d * radii[i]))
                s.uv.append((j / sides, length / (2 * math.pi * max(radii[0], 0.05))))
        for i in range(n - 1):
            for j in range(sides):
                a = base + i * (sides + 1) + j; b = a + sides + 1
                s.f.append((a, a + 1, b + 1, b))
    K = 4  # small cards per old big card
    def card(s, c, nrm, up, size):
        # Small sprig cards scattered through the volume one big spray card used to fill: no leaf
        # "sheets", and each card shows only a single twig of leaves.
        for i in range(Mesh.K):
            off = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 0.7))) * size * 0.22
            n2 = (nrm.normalized() + Vector((rnd(-1, 1), rnd(-1, 1), rnd(-0.6, 1))) * 0.9).normalized()
            s.one_card(c + off, n2, Vector((rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))).normalized(), size * rnd(0.36, 0.48))
    def one_card(s, c, nrm, up, size):
        if abs(up.normalized().dot(nrm.normalized())) > 0.95: up = Vector((0, 0, 1)) if abs(nrm.z) < 0.9 else Vector((1, 0, 0))
        nrm = nrm.normalized(); right = up.cross(nrm).normalized(); up2 = nrm.cross(right).normalized()
        h = size / 2; base = len(s.v)
        for (x, y, u, v) in ((-1, -1, 0, 0), (1, -1, 1, 0), (1, 1, 1, 1), (-1, 1, 0, 1)):
            s.v.append(tuple(c + right * (x * h) + up2 * (y * h))); s.uv.append((u, v))
        s.f.append((base, base + 1, base + 2, base + 3))
    def obj(s, name):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update()
        uvl = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            for li in poly.loop_indices: uvl.data[li].uv = s.uv[me.loops[li].vertex_index]
        for p in me.polygons: p.use_smooth = True
        ob = bpy.data.objects.new(name, me)
        ob.data.materials.append(bpy.data.materials.get(name) or bpy.data.materials.new(name))
        bpy.context.scene.collection.objects.link(ob)
        return ob

def curve(p0, d, length, bend, segs, droop=0.0):
    pts = [p0.copy()]; p = p0.copy(); d = d.normalized()
    for i in range(segs):
        d = (d + bend * (1.0 / segs) + Vector((0, 0, -droop / segs))).normalized()
        p = p + d * (length / segs); pts.append(p.copy())
    return pts

def rnd(a, b): return a + random.random() * (b - a)
def az(a, el): return Vector((math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)))

def stone_pine(seed):
    random.seed(seed); bark, leaves = Mesh(), Mesh()
    trunk = curve(Vector((0, 0, -0.3)), Vector((0.08, 0, 1)), 7.0, Vector((0.25, 0.05, 0)), 10)
    bark.tube(trunk, [0.3 - 0.13 * (i / 10) ** 0.7 for i in range(11)], 9)
    top = trunk[-1]
    nl = 5
    for k in range(nl):
        a = k / nl * 2 * math.pi + rnd(-0.3, 0.3)
        limb = curve(top - Vector((0, 0, rnd(0, 0.9))), az(a, rnd(0.6, 0.85)), rnd(2.2, 3.0), az(a, -0.4) * 0.6, 6)
        bark.tube(limb, [0.15 - 0.09 * i / 6 for i in range(7)], 7)
        for m in range(4):
            b = a + (m - 1.5) * rnd(0.35, 0.55)
            st = limb[random.randint(3, 6)]
            br = curve(st, az(b, rnd(0.2, 0.45)), rnd(1.2, 1.9), Vector((0, 0, -0.2)), 4)
            bark.tube(br, [0.06 - 0.04 * i / 4 for i in range(5)], 5)
            tip = br[-1]
            for q in range(int(rnd(18, 24))):
                rr_, aa = 1.1 * math.sqrt(random.random()), rnd(0, 6.283)
                c = tip + Vector((math.cos(aa) * rr_, math.sin(aa) * rr_, rnd(-0.25, 0.4) * (1.2 - rr_)))
                n = (Vector((0, 0, 1)) + Vector((rnd(-0.6, 0.6), rnd(-0.6, 0.6), 0))).normalized()
                leaves.card(c, n, az(rnd(0, 6.28), 0), rnd(1.2, 1.7))
            for mid in (br[1], br[2], br[3]):
                for q in range(2):
                    leaves.card(mid + Vector((rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(0, 0.35))), Vector((rnd(-.5, .5), rnd(-.5, .5), 1)), az(rnd(0, 6.28), 0), rnd(1.0, 1.4))
    return bark, leaves

def holm_oak(seed):
    random.seed(seed); bark, leaves = Mesh(), Mesh()
    centre = Vector((0, 0, 3.9))
    trunk = curve(Vector((0, 0, -0.3)), Vector((0, 0, 1)), 2.3, Vector((rnd(-.2, .2), rnd(-.2, .2), 0)), 4)
    bark.tube(trunk, [0.26, 0.23, 0.21, 0.19, 0.17], 9)
    def grow(p, d, length, r, depth):
        pts = curve(p, d, length, Vector((rnd(-.4, .4), rnd(-.4, .4), 0.2)), 4)
        bark.tube(pts, [r * (1 - 0.45 * i / 4) for i in range(5)], 7 if depth > 1 else 5)
        tip = pts[-1]
        if depth == 0:
            for q in range(13):
                c = tip + Vector((rnd(-0.7, 0.7), rnd(-0.7, 0.7), rnd(-0.45, 0.6)))
                out = (c - centre); out.z *= 0.6
                n = (out.normalized() + Vector((rnd(-.6, .6), rnd(-.6, .6), rnd(-.3, .6)))).normalized()
                leaves.card(c, n, Vector((rnd(-.3, .3), rnd(-.3, .3), 1)), rnd(1.0, 1.45))
            return
        kids = 3 if depth > 1 else random.choice((2, 3))
        for k in range(kids):
            a = math.atan2(d.y, d.x) + (k - (kids - 1) / 2) * rnd(0.7, 1.1) + rnd(-.3, .3)
            el = max(0.15, math.asin(max(-1, min(1, d.z))) - rnd(0.1, 0.4))
            grow(pts[random.randint(2, 4)], az(a, el), length * rnd(0.62, 0.78), r * 0.6, depth - 1)
    top = trunk[-1]
    for k in range(3):
        a = k / 3 * 6.283 + rnd(-.3, .3)
        grow(top, az(a, rnd(0.75, 1.0)), rnd(1.5, 1.9), 0.13, 3)
    return bark, leaves

def cypress(seed):
    random.seed(seed); bark, leaves = Mesh(), Mesh()
    H = 9.2
    trunk = curve(Vector((0, 0, -0.3)), Vector((0, 0, 1)), H + 0.3, Vector((rnd(-.05, .05), rnd(-.05, .05), 0)), 12)
    bark.tube(trunk, [0.2 * (1 - i / 12) ** 0.8 + 0.02 for i in range(13)], 7)
    prof = lambda z: 0.95 * math.sin(math.pi * min(1, max(0, (z - 0.5) / (H - 0.3)))) ** 0.8 * (1 - 0.35 * z / H)
    z = 0.7
    while z < H - 0.2:
        for b in range(2):
            a = rnd(0, 6.283)
            L = prof(z) * rnd(0.8, 1.1) + 0.15
            base = Vector((0, 0, z))
            br = curve(base, az(a, rnd(1.0, 1.25)), L * 1.3, Vector((0, 0, 0.3)), 3)
            if z < H * 0.8: bark.tube(br, [0.035, 0.025, 0.018, 0.01], 4)
            for q in range(5):
                t = (q + 0.5) / 5
                c = base + (br[-1] - base) * t + az(a, 0) * rnd(0.05, 0.2)
                n = az(a + rnd(-0.6, 0.6), rnd(-0.1, 0.3))
                leaves.card(c, n, Vector((0, 0, 1)), rnd(0.85, 1.15) * (0.7 + 0.3 * min(1, prof(z) / 0.6)))
        z += 0.17
    return bark, leaves

for name, fn, seeds in (("pine", stone_pine, (11, 12)), ("round", holm_oak, (21, 22)), ("cypress", cypress, (31,))):
    for vi, seed in enumerate(seeds):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        Mesh.K = {"pine": 5, "round": 5, "cypress": 4}[name]
        bark, leaves = fn(seed)
        bark.obj("bark"); leaves.obj("leaves")
        path = f"{OUT}tree-{name}-{vi}.glb"
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_materials="PLACEHOLDER", export_normals=True, export_texcoords=True, export_yup=True)
        print("exported", path, len(bark.f), "bark faces", len(leaves.f), "cards")
