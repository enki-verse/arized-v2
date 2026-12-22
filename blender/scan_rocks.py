"""Lighten scanned rocks and pots (Poly Haven, CC0): decimate, stand them on the origin, export with UVs.
  python scan_rocks.py out-name faces source[:object-regex] [source ...]   ->  public/models/<out>.glb (meshes r0, r1, ...)"""
import bpy, sys, os, glob, re
out, faces, srcs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
PH = os.environ.get("PH", os.path.expanduser("~/ph")); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/models")
bpy.ops.wm.read_factory_settings(use_empty=True)
for i, s in enumerate(srcs):
    s, _, rx = s.partition(":")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glob.glob(f"{PH}/{s}/*.gltf")[0])
    new = [o for o in bpy.data.objects if o not in before]; ob = [o for o in new if o.type == "MESH" and re.search(rx or ".", o.name)]
    bpy.ops.object.select_all(action="DESELECT")
    for o in ob: o.select_set(True)
    bpy.context.view_layer.objects.active = ob[0]
    if len(ob) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    for o in new:
        try:
            if o != ob: bpy.data.objects.remove(o)
        except ReferenceError: pass
    bpy.ops.object.transform_apply()
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode="OBJECT")
    d = ob.modifiers.new("d", "DECIMATE"); d.ratio = min(1, faces / len(ob.data.polygons)); bpy.ops.object.modifier_apply(modifier="d")
    ob.name = ob.data.name = f"r{i}"; ob.data.materials.clear()
    print(ob.name, s, len(ob.data.polygons), tuple(round(v, 2) for v in ob.dimensions), "min z", round(min(v.co.z for v in ob.data.vertices), 2), flush=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=f"{OUT}/{out}.glb", export_format="GLB", export_materials="NONE", export_normals=True)
