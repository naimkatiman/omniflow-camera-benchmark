"""Assembles one deck GLB from the product's exports, with a keyframed camera and a queue that forms.

    blender -b --factory-startup -P build_deck.py -- \
        --static  <static.glb>            the code-built shell with lightmap coordinates (blender/work/static.glb)
        --shot    <shots/S01>             folder with scene.glb + shot.json (the frozen frame: crowd, lanterns, floor texture)
        --shot-to <shots/S02>             folder whose shot.json holds the camera pose the move ends on
        --figures-json <figures.json>     triangles per figure variant, to cut single figures out of the merged crowd
        --out     <dir>                   deck.glb, deck-draco.glb, deck-draco-webp.glb, deck.blend, build.json
        [--seconds 4] [--fps 24] [--tmp <dir>]

What it does
  1. imports static.glb (shell_matte, shell_satin keep the lightmap uv the baked sky.png addresses)
  2. imports the shot scene.glb, drops its copy of the shell and the flat floor of static.glb
  3. cuts every shopper standing in the checkout line out of the merged crowd meshes into an object of its own
  4. keys those figures from the walkway to their place (a queue forming) and a camera glide from overview to checkout
  5. adds the product's light rig (for Blender renders) and saves deck.blend
  6. exports the store, the figures and the camera as GLB, plain and Draco-compressed

Axes: three.js / glTF is y up, Blender is z up: (x, y, z) three = (x, -z, y) Blender.
"""
import json
import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

SENSOR_HEIGHT_MM = 24.0
KEY_ANGLE_DEG = 2.5
FILL_ANGLE_DEG = 50.0
NO_SHADOW_PREFIX = "ns__"
# The checkout line in plan metres (src/sim/layout.ts QUEUE_PATH_LINE runs south from [10.4, 0.2]).
QUEUE_RECT = {"x0": 9.7, "x1": 11.1, "z0": -0.5, "z1": 10.3}
WALKWAY_MID_Z = 7.0
MOVE_SECONDS = 1.6
STAFF_VARIANTS = (11, 12)


def log(message):
    print(f"[deck] {message}", flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    opts = {"seconds": "4", "fps": "24"}
    for i in range(0, len(argv), 2):
        opts[argv[i].lstrip("-").replace("-", "_")] = argv[i + 1]
    for need in ("static", "shot", "shot_to", "figures_json", "out"):
        if need not in opts:
            raise SystemExit(f"build_deck.py: missing --{need.replace('_', '-')}")
    return opts


def to_blender(v):
    return Vector((v[0], -v[2], v[1]))


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3.0 - 2.0 * t)


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def remove(obj):
    data = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    if data is not None and data.users == 0 and isinstance(data, bpy.types.Mesh):
        bpy.data.meshes.remove(data)


def block_stats(mesh, triangles_per_figure):
    """Centre and feet height of every figure in a merged crowd mesh. Figures are consecutive runs of triangles."""
    polys = len(mesh.polygons)
    if polys % triangles_per_figure:
        raise SystemExit(f"{mesh.name}: {polys} faces is not a multiple of {triangles_per_figure}")
    count = polys // triangles_per_figure
    loop_start = np.empty(polys, dtype=np.int32)
    loop_total = np.empty(polys, dtype=np.int32)
    mesh.polygons.foreach_get("loop_start", loop_start)
    mesh.polygons.foreach_get("loop_total", loop_total)
    if not (loop_total == 3).all() or not (loop_start == np.arange(polys) * 3).all():
        raise SystemExit(f"{mesh.name}: faces are not plain consecutive triangles")
    corner = np.empty(polys * 3, dtype=np.int32)
    mesh.loops.foreach_get("vertex_index", corner)
    co = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", co)
    points = co.reshape(-1, 3)[corner].reshape(count, triangles_per_figure * 3, 3)
    lo = points.min(axis=1)
    hi = points.max(axis=1)
    return count, lo, hi


def cut_figures(obj, triangles_per_figure, rect, world):
    """Splits the figures inside `rect` off `obj` into objects of their own, origin between the feet."""
    mesh = obj.data
    count, lo, hi = block_stats(mesh, triangles_per_figure)
    size = hi - lo
    if size.max() > 2.6:
        raise SystemExit(f"{obj.name}: a figure block is {size.max():.2f} m across, the block size must be wrong")
    picked = []
    for j in range(count):
        cx = (lo[j, 0] + hi[j, 0]) / 2
        cy = (lo[j, 1] + hi[j, 1]) / 2
        plan_x, plan_z = cx, -cy
        if rect["x0"] <= plan_x <= rect["x1"] and rect["z0"] <= plan_z <= rect["z1"]:
            picked.append((j, Vector((cx, cy, float(lo[j, 2])))))
    made = []
    for j, origin in picked:
        single = obj.copy()
        single.data = mesh.copy()
        single.name = f"queue_{obj.name.replace('figures_', '')}_{j}"
        single.data.name = single.name
        world.objects.link(single)
        bm = bmesh.new()
        bm.from_mesh(single.data)
        bm.faces.ensure_lookup_table()
        first = j * triangles_per_figure
        doomed = [f for f in bm.faces if not (first <= f.index < first + triangles_per_figure)]
        bmesh.ops.delete(bm, geom=doomed, context="FACES")
        bmesh.ops.translate(bm, verts=bm.verts, vec=-origin)
        bm.to_mesh(single.data)
        bm.free()
        single.location = origin
        made.append(single)
    if picked:
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bm.faces.ensure_lookup_table()
        blocks = {j for j, _ in picked}
        doomed = [f for f in bm.faces if f.index // triangles_per_figure in blocks]
        bmesh.ops.delete(bm, geom=doomed, context="FACES")
        bm.to_mesh(mesh)
        bm.free()
    return made, count


def key_transform(obj, frame, location, rotation):
    obj.location = location
    obj.rotation_quaternion = rotation
    obj.keyframe_insert(data_path="location", frame=frame)
    obj.keyframe_insert(data_path="rotation_quaternion", frame=frame)


def animate_queue(figures, fps, frames):
    """Each figure waits on the walkway, then walks east along it and north up the line to where the shot has it."""
    # Head of the line first, so nobody walks through somebody already standing.
    figures.sort(key=lambda o: o.location.y, reverse=True)
    n = len(figures)
    total = frames / fps
    last_start = max(0.1, total - 0.2 - MOVE_SECONDS)
    plans = []
    for k, obj in enumerate(figures):
        final = obj.location.copy()
        plan_x, plan_z = final.x, -final.y
        side = 0.35 if k % 2 else -0.35
        start = Vector((plan_x - 2.2 - 0.5 * k, -(WALKWAY_MID_Z + side), final.z))
        points = [start]
        if plan_z < WALKWAY_MID_Z - 0.4:
            points.append(Vector((plan_x, -(WALKWAY_MID_Z + side), final.z)))
        points.append(final)
        lengths = [(points[i + 1] - points[i]).length for i in range(len(points) - 1)]
        t0 = 0.1 + (last_start - 0.1) * (k / max(1, n - 1))
        plans.append((obj, points, lengths, t0))
        obj.rotation_mode = "QUATERNION"
        base = obj.rotation_quaternion.copy()
        previous = None
        for frame in range(0, frames + 1, 2):
            t = frame / fps
            u = smooth((t - t0) / MOVE_SECONDS)
            travelled = u * sum(lengths)
            position = points[-1].copy()
            heading = None
            walked = 0.0
            for i, length in enumerate(lengths):
                if travelled <= walked + length or i == len(lengths) - 1:
                    share = 0.0 if length < 1e-6 else min(1.0, (travelled - walked) / length)
                    position = points[i].lerp(points[i + 1], share)
                    leg = points[i + 1] - points[i]
                    heading = math.atan2(leg.x, -leg.y)  # three.js heading: 0 faces +z (south), pi/2 faces +x (east)
                    break
                walked += length
            # The shot posed these people facing up the line (north, heading pi). Turn them to their direction of
            # travel while they walk and ease back to the posed heading over the last stretch.
            extra = 0.0 if heading is None else (heading - math.pi)
            extra = (extra + math.pi) % (2 * math.pi) - math.pi
            extra *= 1.0 - smooth((u - 0.7) / 0.3)
            rotation = Quaternion((0.0, 0.0, 1.0), extra) @ base
            if previous is not None and rotation.dot(previous) < 0.0:
                rotation.negate()
            previous = rotation.copy()
            key_transform(obj, frame, position, rotation)
    return [{"name": o.name, "start": [round(v, 3) for v in p[0]], "final": [round(v, 3) for v in p[-1]], "t0": round(t0, 3)} for o, p, _, t0 in plans]


def add_camera(scene, name):
    data = bpy.data.cameras.new(name)
    data.sensor_fit = "VERTICAL"
    data.sensor_height = SENSOR_HEIGHT_MM
    data.clip_start = 0.3
    data.clip_end = 800.0
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.rotation_mode = "QUATERNION"
    return obj


def look_rotation(position, target):
    """Blender camera looks down its local -z with +y up."""
    forward = (target - position).normalized()
    up = Vector((0.0, 0.0, 1.0))
    right = forward.cross(up).normalized()
    up = right.cross(forward).normalized()
    return Matrix((right, up, -forward)).transposed().to_quaternion()


def animate_camera(camera, pose_a, pose_b, fps, frames):
    eye_a, eye_b = to_blender(pose_a["position"]), to_blender(pose_b["position"])
    aim_a, aim_b = to_blender(pose_a["target"]), to_blender(pose_b["target"])
    previous = None
    for frame in range(0, frames + 1, 2):
        u = smooth(frame / frames)
        eye = eye_a.lerp(eye_b, u)
        rotation = look_rotation(eye, aim_a.lerp(aim_b, u))
        if previous is not None and rotation.dot(previous) < 0.0:
            rotation.negate()
        previous = rotation.copy()
        key_transform(camera, frame, eye, rotation)
        # Core glTF cannot animate a field of view: this track is used by Blender renders only.
        camera.data.angle_y = math.radians(pose_a["fov"] + (pose_b["fov"] - pose_a["fov"]) * u)
        camera.data.keyframe_insert(data_path="lens", frame=frame)


def add_sun(name, direction, strength, colour, angle_deg, shadow):
    data = bpy.data.lights.new(name, "SUN")
    data.energy = strength
    data.color = colour
    data.angle = math.radians(angle_deg)
    data.use_shadow = shadow
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.rotation_euler = to_blender(direction).to_track_quat("Z", "Y").to_euler()
    return obj


def studio_world(scene, sky, backdrop):
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputWorld")
    light = nodes.new("ShaderNodeBackground")
    light.inputs["Color"].default_value = (*sky, 1.0)
    seen = nodes.new("ShaderNodeBackground")
    seen.inputs["Color"].default_value = (*backdrop, 1.0)
    path = nodes.new("ShaderNodeLightPath")
    mix = nodes.new("ShaderNodeMixShader")
    links.new(path.outputs["Is Camera Ray"], mix.inputs["Fac"])
    links.new(light.outputs["Background"], mix.inputs[1])
    links.new(seen.outputs["Background"], mix.inputs[2])
    links.new(mix.outputs["Shader"], out.inputs["Surface"])
    scene.world = world


def flat_material(name, colour, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*colour, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def export_glb(path, objects, **overrides):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    wanted = dict(
        filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=False,
        export_cameras=True, export_lights=False, export_extras=False,
        export_animations=True, export_animation_mode="SCENE", export_force_sampling=True, export_frame_range=True,
        export_optimize_animation_size=True,
        export_vertex_color="MATERIAL", export_all_vertex_colors=False, export_attributes=False,
        export_image_format="AUTO",
    )
    wanted.update(overrides)
    known = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    skipped = sorted(k for k in wanted if k not in known)
    if skipped:
        log(f"export options this build does not know: {skipped}")
    started = time.time()
    bpy.ops.export_scene.gltf(**{k: v for k, v in wanted.items() if k in known})
    return {"file": path, "bytes": os.path.getsize(path), "seconds": round(time.time() - started, 1)}


def main():
    opts = parse_args()
    out_dir = os.path.abspath(opts["out"])
    os.makedirs(out_dir, exist_ok=True)
    fps = int(opts["fps"])
    frames = int(round(float(opts["seconds"]) * fps))
    started = time.time()

    bpy.ops.wm.read_factory_settings(use_empty=True)
    if opts.get("tmp"):
        bpy.context.preferences.filepaths.temporary_directory = opts["tmp"]
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    scene = bpy.context.scene
    scene.render.fps = fps
    scene.frame_start = 0
    scene.frame_end = frames

    with open(os.path.join(opts["shot"], "shot.json"), encoding="utf-8") as handle:
        meta = json.load(handle)
    with open(os.path.join(opts["shot_to"], "shot.json"), encoding="utf-8") as handle:
        meta_to = json.load(handle)
    with open(opts["figures_json"], encoding="utf-8") as handle:
        variants = json.load(handle)["variants"]

    # 1. the shell, with the uv set the baked sky addresses
    shell = {o.name: o for o in import_glb(opts["static"])}
    shell["matte"].name = "shell_matte"
    shell["satin"].name = "shell_satin"
    remove(shell["floor"])
    shell_objects = [shell["matte"], shell["satin"]]

    # 2. everything else in the frame
    shot_objects = import_glb(os.path.join(opts["shot"], "scene.glb"))
    kept = []
    crowd = []
    hidden = []
    notes = meta["materials"]
    for obj in shot_objects:
        if obj.type != "MESH":
            kept.append(obj)
            continue
        material = obj.data.materials[0] if obj.data.materials else None
        note = notes.get(material.name) if material else None
        if obj.name in ("BufferGeometry_0", "BufferGeometry_1"):
            remove(obj)
        elif note and note["transparent"] and note["opacity"] < 0.02:
            # A layer the page had faded out (the other face of a cross-fading sign). The glTF round trip through
            # Blender loses a zero alpha on an unlit textured material and would show it.
            hidden.append(obj.name)
            remove(obj)
        elif obj.name.startswith("figures_"):
            crowd.append(obj)
        else:
            if obj.name.startswith("floor_"):
                obj.name = "floor"
            kept.append(obj)

    # 3. the people standing in the checkout line, as objects of their own
    queue = []
    crowd_total = 0
    for obj in crowd:
        index = int(obj.name.rsplit("_", 1)[1])
        made, count = cut_figures(obj, variants[index]["triangles"], QUEUE_RECT, scene.collection) if index not in STAFF_VARIANTS else ([], block_stats(obj.data, variants[index]["triangles"])[0])
        crowd_total += count
        queue.extend(made)
    log(f"crowd: {crowd_total} figures in {len(crowd)} merged meshes, {len(queue)} cut out for the queue")

    # 4. motion
    plans = animate_queue(queue, fps, frames)
    camera = add_camera(scene, "deck_cam")
    animate_camera(camera, meta["camera"], meta_to["camera"], fps, frames)
    scene.camera = camera

    # 5. the product's light rig, for renders made from the saved file
    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=260.0, fill_type="NGON", location=(0.0, 0.0, meta["tableY"]))
    table = bpy.context.view_layer.objects.active
    table.name = "table"
    table.data.materials.append(flat_material("table", meta["tableColor"], 0.95))
    strength = meta["skyIntensity"] / math.pi
    studio_world(scene, [c * strength for c in meta["skyColor"]], meta["backdrop"])
    add_sun("key", meta["keyDir"], meta["keyIntensity"], meta["keyColor"], KEY_ANGLE_DEG, True)
    add_sun("fill", meta["fillDir"], meta["fillIntensity"], meta["fillColor"], FILL_ANGLE_DEG, False)
    for obj in scene.objects:
        if obj.type == "MESH" and obj.name.startswith(NO_SHADOW_PREFIX):
            obj.visible_shadow = False
    try:
        scene.view_settings.view_transform = "Khronos PBR Neutral"
    except TypeError as error:
        log(f"view transform not set: {error}")
    scene.view_settings.look = "None"
    scene.display_settings.display_device = "sRGB"
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720

    blend_path = os.path.join(out_dir, "deck.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)

    # 6. export
    export_objects = shell_objects + kept + crowd + queue + [camera]
    exports = [
        export_glb(os.path.join(out_dir, "deck.glb"), export_objects),
        export_glb(os.path.join(out_dir, "deck-draco.glb"), export_objects, export_draco_mesh_compression_enable=True,
                   export_draco_mesh_compression_level=6, export_draco_position_quantization=14, export_draco_normal_quantization=10,
                   export_draco_texcoord_quantization=14, export_draco_color_quantization=10),
        export_glb(os.path.join(out_dir, "deck-draco-webp.glb"), export_objects, export_draco_mesh_compression_enable=True,
                   export_draco_mesh_compression_level=6, export_draco_position_quantization=14, export_draco_normal_quantization=10,
                   export_draco_texcoord_quantization=14, export_draco_color_quantization=10, export_image_format="WEBP"),
    ]
    report = {
        "blender": bpy.app.version_string,
        "fps": fps, "frames": frames, "seconds": frames / fps,
        "objects": len(scene.objects), "exported": len(export_objects),
        "crowdFigures": crowd_total, "queueFigures": len(queue), "queue": plans, "hiddenLayersDropped": hidden,
        "cameraFrom": meta["camera"], "cameraTo": meta_to["camera"],
        "blend": {"file": blend_path, "bytes": os.path.getsize(blend_path)},
        "exports": exports,
        "totalSeconds": round(time.time() - started, 1),
    }
    with open(os.path.join(out_dir, "build.json"), "w", encoding="utf-8") as handle:
        json.dump(report, handle, indent=2)
    log(f"report {json.dumps({k: report[k] for k in ('objects', 'exported', 'crowdFigures', 'queueFigures', 'exports', 'totalSeconds')})}")


main()
