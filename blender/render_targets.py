"""Renders one judged shot with Cycles as the reference photograph of the model.

    blender -b --factory-startup -P blender/render_targets.py -- --dir blender/work/shots/S01 --out cook/refs/T01_overview.png [--samples 160]

The folder holds what the page exported for the shot (src/scene/bake/exportScene.ts):
scene.glb (every solid in the frame, floor pattern as a texture), overlay.exr (the
shader-drawn layers seen from the shot camera, linear and premultiplied) and shot.json
(camera, light rig, materials).

Colour: the paint in the export is calibrated for the realtime rig, which lights an
open upward surface with key + fill + sky = exposureUp * pi. The rig below reproduces
that irradiance term by term (sun strength = key intensity, a soft second sun for the
fill, a sky dome of radiance skyIntensity / pi), so the same albedos land on the same
token colours through the same Khronos PBR Neutral curve. What Cycles adds on top is
what the realtime rig cannot do: blocked sky, bounce between surfaces, penumbrae.
"""
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

SENSOR_HEIGHT_MM = 24.0
# Angular size of the key: small enough that a figure keeps one defined shadow at its feet, as on the page.
KEY_ANGLE_DEG = 2.5
FILL_ANGLE_DEG = 50.0
SHEEN = 0.125
# Name prefix the shot export gives a mesh that casts no shadow on the page (src/scene/bake/exportScene.ts).
NO_SHADOW_PREFIX = "ns__"


def log(message):
    print(f"[omni] {message}", flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    opts = {"samples": "160", "exposure": "0"}
    for i in range(0, len(argv), 2):
        opts[argv[i].lstrip("-")] = argv[i + 1]
    for need in ("dir", "out"):
        if need not in opts:
            raise SystemExit(f"render_targets.py: missing --{need}")
    return opts


def to_blender(v):
    """three.js is y up with -z into the screen; Blender is z up."""
    return Vector((v[0], -v[2], v[1]))


def use_gpu(scene):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "ONEAPI", "HIP", "METAL"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
        except Exception:
            continue
        gpus = [d for d in prefs.devices if d.type == kind]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == kind
            scene.cycles.device = "GPU"
            return f"{kind}: {gpus[0].name}"
    scene.cycles.device = "CPU"
    return "CPU"


def first_image(material):
    if not material.node_tree:
        return None
    for node in material.node_tree.nodes:
        if node.type == "TEX_IMAGE" and node.image:
            return node.image
    return None


def rebuild_material(material, note):
    """Replaces what the importer made with a graph built from the page's own description of the material."""
    image = first_image(material) if note["map"] else None
    tree = material.node_tree
    nodes = tree.nodes
    links = tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    colour = None

    def times(socket):
        nonlocal colour
        if colour is None:
            colour = socket
            return
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        links.new(colour, mix.inputs["A"])
        links.new(socket, mix.inputs["B"])
        colour = mix.outputs["Result"]

    base = nodes.new("ShaderNodeRGB")
    base.outputs[0].default_value = (*note["color"], 1.0)
    times(base.outputs[0])
    if note["vertexColors"]:
        paint = nodes.new("ShaderNodeVertexColor")
        times(paint.outputs["Color"])
    if image is not None:
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = image
        times(tex.outputs["Color"])
    saturation = note.get("saturation", 1.0)
    if saturation < 0.999:
        # A festive prop while the link is down: its colour is pulled towards its own grey, as on the page.
        grey = nodes.new("ShaderNodeRGBToBW")
        links.new(colour, grey.inputs["Color"])
        keep = nodes.new("ShaderNodeMix")
        keep.data_type = "RGBA"
        keep.blend_type = "MIX"
        keep.inputs["Factor"].default_value = saturation
        links.new(grey.outputs["Val"], keep.inputs["A"])
        links.new(colour, keep.inputs["B"])
        colour = keep.outputs["Result"]

    if note["kind"] == "unlit":
        shader = nodes.new("ShaderNodeEmission")
        links.new(colour, shader.inputs["Color"])
        shader.inputs["Strength"].default_value = 1.0
        surface = shader.outputs["Emission"]
    else:
        shader = nodes.new("ShaderNodeBsdfPrincipled")
        links.new(colour, shader.inputs["Base Color"])
        shader.inputs["Roughness"].default_value = note["roughness"]
        shader.inputs["Metallic"].default_value = 0.0
        # The page has no sky reflection, so its ink stays ink. A quarter of the usual sheen keeps the
        # dark tokens within a few levels of the page and still lets a satin top catch the light.
        shader.inputs["Specular IOR Level"].default_value = SHEEN
        surface = shader.outputs["BSDF"]
    if note["transparent"] and note["opacity"] < 0.999:
        clear = nodes.new("ShaderNodeBsdfTransparent")
        mix = nodes.new("ShaderNodeMixShader")
        mix.inputs["Fac"].default_value = note["opacity"]
        links.new(clear.outputs["BSDF"], mix.inputs[1])
        links.new(surface, mix.inputs[2])
        surface = mix.outputs["Shader"]
    links.new(surface, out.inputs["Surface"])


def flat_material(name, colour, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*colour, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    mat.node_tree.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def studio_world(scene, sky, backdrop):
    """Sky dome for light; the camera itself sees the paper backdrop, so there is no horizon."""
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


def add_sun(name, direction, strength, colour, angle_deg):
    data = bpy.data.lights.new(name, "SUN")
    data.energy = strength
    data.color = colour
    data.angle = math.radians(angle_deg)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    # A sun shines along its local -z: point +z from the model towards the light.
    obj.rotation_euler = to_blender(direction).to_track_quat("Z", "Y").to_euler()
    return obj


def add_camera(scene, cam, width, height):
    data = bpy.data.cameras.new("shot")
    data.sensor_fit = "VERTICAL"
    data.sensor_height = SENSOR_HEIGHT_MM
    data.angle_y = math.radians(cam["fov"])
    data.clip_start = 0.3
    data.clip_end = 800.0
    obj = bpy.data.objects.new("shot", data)
    scene.collection.objects.link(obj)
    position = to_blender(cam["position"])
    forward = to_blender(cam["forward"]).normalized()
    up = to_blender(cam["up"]).normalized()
    right = forward.cross(up).normalized()
    up = right.cross(forward).normalized()
    rotation = Matrix((right, up, -forward)).transposed()
    obj.matrix_world = Matrix.Translation(position) @ rotation.to_4x4()
    scene.camera = obj
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    return obj, position, forward, up, right


def floor_depth(position, forward, up, right, fov_deg, width, height):
    """Depth along the view axis of the floor plane under every pixel. Rows run top to bottom."""
    tan_y = math.tan(math.radians(fov_deg) / 2)
    tan_x = tan_y * width / height
    xs = (np.arange(width, dtype=np.float32) + 0.5) / width * 2 - 1
    ys = 1 - (np.arange(height, dtype=np.float32) + 0.5) / height * 2
    gx, gy = np.meshgrid(xs * tan_x, ys * tan_y)
    # Ray direction per pixel with unit depth along the view axis; only its height matters here.
    dz = forward.z + gx * right.z + gy * up.z
    with np.errstate(divide="ignore", invalid="ignore"):
        depth = np.where(dz < -1e-6, -position.z / dz, 1e6)
    return np.clip(depth, 0.5, 1e6).astype(np.float32)


def blur_circle_px(depth, focus, focal_m, fstop, height):
    """Diameter of the circle of confusion in pixels for a thin lens focused at `focus`."""
    sensor_m = SENSOR_HEIGHT_MM / 1000.0
    circle = (focal_m * focal_m / (fstop * (focus - focal_m))) * np.abs(depth - focus) / depth
    return circle / sensor_m * height


def gaussian(image, sigma):
    if sigma <= 0.05:
        return image
    radius = max(1, int(math.ceil(sigma * 3)))
    offsets = np.arange(-radius, radius + 1)
    kernel = np.exp(-(offsets ** 2) / (2 * sigma * sigma))
    kernel /= kernel.sum()
    out = image
    for axis in (0, 1):
        padded = np.concatenate([np.repeat(out.take([0], axis=axis), radius, axis=axis), out, np.repeat(out.take([-1], axis=axis), radius, axis=axis)], axis=axis)
        acc = np.zeros_like(out)
        length = out.shape[axis]
        for k, weight in enumerate(kernel):
            acc += weight * padded.take(range(k, k + length), axis=axis)
        out = acc
    return out


def defocus(layer, circle_px):
    """Blurs a layer by a per-pixel circle of confusion, blending a few fixed blur levels."""
    sigmas = [0.0, 0.8, 1.6, 3.2, 6.4]
    want = np.clip(circle_px / 2.4, 0.0, sigmas[-1])
    levels = [gaussian(layer, s) for s in sigmas]
    out = levels[0]
    for i in range(len(sigmas) - 1):
        t = np.clip((want - sigmas[i]) / (sigmas[i + 1] - sigmas[i]), 0.0, 1.0)[..., None]
        out = out * (1 - t) + levels[i + 1] * t
    return out


def load_linear(path, width, height):
    image = bpy.data.images.load(path)
    if image.size[0] != width or image.size[1] != height:
        raise SystemExit(f"render_targets.py: {path} is {image.size[0]}x{image.size[1]}, expected {width}x{height}")
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    # Blender keeps the bottom row first.
    return pixels.reshape(height, width, 4)[::-1].copy()


def main():
    opts = parse_args()
    # Blender resolves a relative path against the blend file, and there is none here.
    folder = os.path.abspath(opts["dir"])
    opts["out"] = os.path.abspath(opts["out"])
    with open(os.path.join(folder, "shot.json"), encoding="utf-8") as handle:
        meta = json.load(handle)
    started = time.time()

    bpy.ops.wm.read_factory_settings(use_empty=True)
    if os.environ.get("OMNI_TEMP"):
        bpy.context.preferences.filepaths.temporary_directory = os.environ["OMNI_TEMP"]
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    device = use_gpu(scene)

    bpy.ops.import_scene.gltf(filepath=os.path.join(folder, "scene.glb"))
    notes = meta["materials"]
    for material in bpy.data.materials:
        note = notes.get(material.name)
        if note:
            rebuild_material(material, note)
    for obj in scene.objects:
        if obj.type != "MESH" or not obj.data.materials:
            continue
        note = notes.get(obj.data.materials[0].name if obj.data.materials[0] else "")
        if obj.name.startswith(NO_SHADOW_PREFIX):
            # The page draws this without a cast shadow (ornaments, hairline threads, lamps): so does the target.
            obj.visible_shadow = False
        if note and (note["kind"] == "unlit" or (note["transparent"] and note["opacity"] < 0.999)):
            # Signals and ghosts are seen, but they neither shade nor light the model.
            obj.visible_shadow = False
            obj.visible_diffuse = False
            obj.visible_glossy = False

    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=260.0, fill_type="NGON", location=(0.0, 0.0, meta["tableY"]))
    table = bpy.context.view_layer.objects.active
    table.name = "table"
    table.data.materials.append(flat_material("table", meta["tableColor"], 0.95))

    strength = meta["skyIntensity"] / math.pi
    studio_world(scene, [c * strength for c in meta["skyColor"]], meta["backdrop"])
    add_sun("key", meta["keyDir"], meta["keyIntensity"], meta["keyColor"], KEY_ANGLE_DEG)
    add_sun("fill", meta["fillDir"], meta["fillIntensity"], meta["fillColor"], FILL_ANGLE_DEG)

    cam = meta["camera"]
    width, height = int(meta["width"]), int(meta["height"])
    camera, position, forward, up, right = add_camera(scene, cam, width, height)
    if cam.get("target"):
        focus = max(1.0, (to_blender(cam["target"]) - position).dot(forward))
    else:
        focus = max(1.0, -position.z / forward.z) if forward.z < -1e-6 else 30.0
    # A scale model photographed close: the blur at the near and far floor edges sets the aperture.
    depth = floor_depth(position, forward, up, right, cam["fov"], width, height)
    focal_m = (SENSOR_HEIGHT_MM / 1000.0) / (2 * math.tan(math.radians(cam["fov"]) / 2))
    edge_px = 2.5 + 4.5 * float(cam.get("tiltShift") or 0.0)
    centre = width // 2
    edges = np.array([depth[2, centre], depth[height - 3, centre]])
    edges = edges[edges < 1e5]
    unit = float(blur_circle_px(edges, focus, focal_m, 1.0, height).max()) if len(edges) else 1.0
    fstop = max(0.01, unit / edge_px)
    camera.data.dof.use_dof = True
    camera.data.dof.focus_distance = focus
    camera.data.dof.aperture_fstop = fstop
    camera.data.dof.aperture_blades = 0

    scene.cycles.samples = int(opts["samples"])
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 5
    scene.cycles.glossy_bounces = 3
    scene.cycles.transparent_max_bounces = 12
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.filter_width = 1.5
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = float(opts["exposure"])
    scene.view_settings.gamma = 1.0
    scene.display_settings.display_device = "sRGB"

    beauty_path = os.path.join(folder, "beauty.exr")
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "32"
    scene.render.filepath = beauty_path
    log(f"{meta.get('shot', '?')}: {len(scene.objects)} objects, device {device}, focus {focus:.1f} m, f/{fstop:.3f}, edge blur {edge_px:.1f} px")
    bpy.ops.render.render(write_still=True)
    render_seconds = time.time() - started

    beauty = load_linear(beauty_path, width, height)
    overlay = load_linear(os.path.join(folder, "overlay.exr"), width, height)
    circle = blur_circle_px(depth, focus, focal_m, fstop, height)
    overlay = defocus(overlay, circle)
    alpha = np.clip(overlay[..., 3:4], 0.0, 1.0)
    frame = beauty.copy()
    frame[..., :3] = beauty[..., :3] * (1.0 - alpha) + overlay[..., :3]
    frame[..., 3] = 1.0

    final = bpy.data.images.new("final", width, height, alpha=False, float_buffer=True)
    final.pixels.foreach_set(frame[::-1].reshape(-1))
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.compression = 60
    final.save_render(opts["out"], scene=scene)
    stats = {"shot": meta.get("shot"), "renderSeconds": round(render_seconds, 1), "totalSeconds": round(time.time() - started, 1), "samples": int(opts["samples"]), "device": device, "fstop": round(fstop, 4), "focus": round(focus, 2)}
    with open(os.path.join(folder, "render.json"), "w", encoding="utf-8") as handle:
        json.dump(stats, handle)
    log(f"render stats {json.dumps(stats)}")
    log(f"wrote {opts['out']}")


main()
