"""Prints what this Blender build offers for the deck pipeline: engines, glTF operator options, attribute import.

    blender -b --factory-startup -P bl_probe.py -- --figures <figures.glb> --static <static.glb>
"""
import sys

import bpy


def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return {argv[i].lstrip("-"): argv[i + 1] for i in range(0, len(argv), 2)}


opts = args()
print("[probe] blender", bpy.app.version_string, "python", sys.version.split()[0])
scene = bpy.context.scene
engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
print("[probe] engines", engines)
print("[probe] view transforms", [e.identifier for e in bpy.types.ColorManagedViewSettings.bl_rna.properties["view_transform"].enum_items])

for op, name in ((bpy.ops.export_scene.gltf, "export"), (bpy.ops.import_scene.gltf, "import")):
    rna = op.get_rna_type()
    for prop in rna.properties:
        if prop.identifier == "rna_type":
            continue
        default = getattr(prop, "default", None)
        extra = ""
        if prop.type == "ENUM":
            extra = " {" + ",".join(e.identifier for e in prop.enum_items) + "}"
        print(f"[probe] {name}.{prop.identifier} = {default!r}{extra}")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=opts["figures"])
for obj in list(bpy.context.scene.objects)[:2]:
    mesh = obj.data
    print("[probe] figure", obj.name, "verts", len(mesh.vertices), "attributes", [(a.name, a.domain, a.data_type) for a in mesh.attributes],
          "rotation_mode", obj.rotation_mode, "loc", tuple(round(v, 3) for v in obj.location), "materials", len(mesh.materials))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=opts["static"])
for obj in bpy.context.scene.objects:
    mesh = obj.data
    print("[probe] static", obj.name, "verts", len(mesh.vertices), "polys", len(mesh.polygons),
          "attributes", [(a.name, a.domain, a.data_type) for a in mesh.attributes],
          "color_attributes", [(a.name, a.domain, a.data_type) for a in mesh.color_attributes],
          "uv", [u.name for u in mesh.uv_layers], "materials", [m.name for m in mesh.materials])
    for mat in mesh.materials:
        print("[probe]   material", mat.name, [(n.type, n.name) for n in mat.node_tree.nodes])
        for link in mat.node_tree.links:
            print("[probe]     link", link.from_node.name, link.from_socket.name, "->", link.to_node.name, link.to_socket.name)
