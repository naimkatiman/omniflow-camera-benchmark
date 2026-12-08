"""Bakes sky light for the realtime store model.

    blender -b --factory-startup -P blender/bake.py -- --glb static.glb --meta static.json --out sky.png [--samples 96] [--size 4096] [--tiles 4] [--contrast 1.5]

The page exports the code-built store with its lightmap coordinates already in
place (src/scene/bake/atlas.ts), so nothing here unwraps or re-indexes: Cycles
only fills the texture.

What is baked: the realtime rig lights its ambient term with a flat two-tone
hemisphere (sky above, table bounce below). This script lights the model with
that same sky, lets it be blocked by and bounce between the real surfaces, and
stores, per texel, the light that arrives as a fraction of what the flat
hemisphere would have given that surface. An open surface bakes to 1, so the
calibrated paint colours do not move; corners, undersides and cubicle
interiors bake darker. In the page the texture is the aoMap of the shared
materials, which scales the ambient term only: the key light and its shadow
stay realtime and nothing is lit or shadowed twice.
"""
import json
import math
import os
import struct
import sys
import time
import zlib

import bpy
import numpy as np

LUMA = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)


def log(message):
    print(f"[omni] {message}", flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    opts = {"samples": "96", "size": None, "tiles": "4", "contrast": "1.5"}
    for i in range(0, len(argv), 2):
        opts[argv[i].lstrip("-")] = argv[i + 1]
    for need in ("glb", "meta", "out"):
        if need not in opts:
            raise SystemExit(f"bake.py: missing --{need}")
    return opts


def use_gpu(scene):
    """Cycles on the best device this machine offers; the CPU when none answers."""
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


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Scratch files go where the driving script says, never to the system drive.
    if os.environ.get("OMNI_TEMP"):
        bpy.context.preferences.filepaths.temporary_directory = os.environ["OMNI_TEMP"]
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    return scene


def paint_material(name, image):
    """Pure diffuse in the part's own paint colour, with the bake image as the active texture."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfDiffuse")
    attr = nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "bake_albedo"
    links.new(attr.outputs["Color"], bsdf.inputs["Color"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    nodes.active = tex
    return mat


def flat_material(name, colour):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfDiffuse")
    bsdf.inputs["Color"].default_value = (*colour, 1.0)
    mat.node_tree.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def sky_world(scene, sky, ground):
    """The realtime hemisphere light as an environment: one colour above the horizon, one below."""
    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputWorld")
    background = nodes.new("ShaderNodeBackground")
    coord = nodes.new("ShaderNodeTexCoord")
    split = nodes.new("ShaderNodeSeparateXYZ")
    above = nodes.new("ShaderNodeMath")
    above.operation = "GREATER_THAN"
    above.inputs[1].default_value = 0.0
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (*ground, 1.0)
    mix.inputs["B"].default_value = (*sky, 1.0)
    links.new(coord.outputs["Generated"], split.inputs["Vector"])
    links.new(split.outputs["Z"], above.inputs[0])
    links.new(above.outputs["Value"], mix.inputs["Factor"])
    links.new(mix.outputs["Result"], background.inputs["Color"])
    links.new(background.outputs["Background"], out.inputs["Surface"])
    scene.world = world


def copy_albedo(obj, fallback):
    """One colour attribute name on every part, so a single material serves the joined mesh."""
    mesh = obj.data
    source = mesh.color_attributes[0] if len(mesh.color_attributes) else None
    target = mesh.color_attributes.new("bake_albedo", "FLOAT_COLOR", "CORNER")
    count = len(mesh.loops)
    values = np.ones(count * 4, dtype=np.float32)
    if source is not None and source.name != "bake_albedo":
        if source.domain == "CORNER":
            source.data.foreach_get("color", values)
        else:
            per_vertex = np.ones(len(mesh.vertices) * 4, dtype=np.float32)
            source.data.foreach_get("color", per_vertex)
            loop_vertex = np.zeros(count, dtype=np.int32)
            mesh.loops.foreach_get("vertex_index", loop_vertex)
            values = per_vertex.reshape(-1, 4)[loop_vertex].reshape(-1)
    else:
        values = np.tile(np.array([*fallback, 1.0], dtype=np.float32), count)
    target.data.foreach_set("color", values)


def bake_pass(kind, image, **extra):
    image.generated_color = (0.0, 0.0, 0.0, 0.0)
    pixels = np.zeros(image.size[0] * image.size[1] * 4, dtype=np.float32)
    image.pixels.foreach_set(pixels)
    bpy.ops.object.bake(type=kind, margin=0, use_clear=False, **extra)
    out = np.empty(image.size[0] * image.size[1] * 4, dtype=np.float32)
    image.pixels.foreach_get(out)
    # Blender stores the bottom row first; the atlas counts rows from the top.
    return out.reshape(image.size[1], image.size[0], 4)[::-1]


def bake_tiled(model, image, size, tiles, sky, ground, started):
    """Bakes the atlas in tiles x tiles squares, so a full-size frame never has to fit in memory at once.

    Returns the light as a fraction of the flat hemisphere, and which texels a chart covers.
    """
    uv_layer = model.data.uv_layers.active
    original = np.empty(len(uv_layer.uv) * 2, dtype=np.float32)
    uv_layer.uv.foreach_get("vector", original)
    original = original.reshape(-1, 2)
    step = size // tiles
    ratio = np.zeros((size, size), dtype=np.float32)
    known = np.zeros((size, size), dtype=bool)
    sky_luma = float(np.array(sky, dtype=np.float32) @ LUMA)
    ground_luma = float(np.array(ground, dtype=np.float32) @ LUMA)
    for row in range(tiles):
        for column in range(tiles):
            # Blender counts v from the bottom: the top row of the atlas is the highest v.
            shifted = original * tiles - np.array([column, tiles - 1 - row], dtype=np.float32)
            uv_layer.uv.foreach_set("vector", shifted.reshape(-1))
            model.data.update()
            normal = bake_pass("NORMAL", image, normal_space="OBJECT")
            up = np.clip(normal[..., 2] * 2.0 - 1.0, -1.0, 1.0)
            del normal
            light = bake_pass("DIFFUSE", image, pass_filter={"DIRECT", "INDIRECT"})
            blend = 0.5 + 0.5 * up
            reference = ground_luma * (1.0 - blend) + sky_luma * blend
            block = (slice(row * step, (row + 1) * step), slice(column * step, (column + 1) * step))
            ratio[block] = np.clip((light[..., :3] @ LUMA) / np.maximum(reference, 1e-6), 0.0, 1.0)
            known[block] = light[..., 3] > 0.5
            del light
            log(f"tile {row * tiles + column + 1} of {tiles * tiles} baked at {time.time() - started:.0f} s")
    uv_layer.uv.foreach_set("vector", original.reshape(-1))
    return ratio, known


def dilate(values, known, passes):
    """Grows baked texels into the padding around each chart, so a bilinear tap at an edge finds its own chart."""
    values = values.copy()
    known = known.copy()
    for _ in range(passes):
        total = np.zeros_like(values)
        weight = np.zeros(values.shape, dtype=np.uint8)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                shifted_k = np.roll(known, (dy, dx), axis=(0, 1))
                total += np.roll(values, (dy, dx), axis=(0, 1)) * shifted_k
                weight += shifted_k
        grow = (~known) & (weight > 0)
        values[grow] = total[grow] / weight[grow]
        known |= grow
    return values, known


def smooth(values, known, passes):
    """Averages each baked texel with its baked neighbours (a 1-2-1 tent, both ways) to take the sampling grain out.

    Texels outside a chart carry no weight, and charts are packed at least two texels apart, so a chart only
    ever averages with itself.
    """
    weight = known.astype(np.float32)
    values = values * weight
    for _ in range(passes):
        total = np.zeros_like(values)
        share = np.zeros_like(values)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                k = (2 - abs(dy)) * (2 - abs(dx))
                total += k * np.roll(values, (dy, dx), axis=(0, 1))
                share += k * np.roll(weight, (dy, dx), axis=(0, 1))
        values = np.where(known, total / np.maximum(share, 1e-6), 0.0).astype(np.float32)
    return values


def write_grey_png(path, grey):
    """8 bit single channel PNG, written here so no colour management touches the data."""
    height, width = grey.shape
    rows = np.empty((height, width + 1), dtype=np.uint8)
    rows[:, 0] = 2  # the Up filter: rows of a smooth image differ little from the row above
    rows[0, 1:] = grey[0]
    rows[1:, 1:] = grey[1:] - grey[:-1]

    def chunk(tag, data):
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    header = struct.pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0)
    with open(path, "wb") as handle:
        handle.write(b"\x89PNG\r\n\x1a\n")
        handle.write(chunk(b"IHDR", header))
        handle.write(chunk(b"IDAT", zlib.compress(rows.tobytes(), 9)))
        handle.write(chunk(b"IEND", b""))


def main():
    opts = parse_args()
    with open(opts["meta"], encoding="utf-8") as handle:
        meta = json.load(handle)
    size = int(opts["size"] or meta["atlasSize"])
    samples = int(opts["samples"])
    tiles = int(opts["tiles"])
    started = time.time()

    scene = reset_scene()
    device = use_gpu(scene)
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 5
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.render.bake.target = "IMAGE_TEXTURES"
    scene.render.bake.use_selected_to_active = False

    bpy.ops.import_scene.gltf(filepath=opts["glb"])
    parts = [o for o in scene.objects if o.type == "MESH"]
    names = sorted(o.name for o in parts)
    if names != ["floor", "matte", "satin"]:
        raise SystemExit(f"bake.py: unexpected parts in the export: {names}")

    image = bpy.data.images.new("sky", size // tiles, size // tiles, alpha=True, float_buffer=True, is_data=True)
    material = paint_material("paint", image)
    for obj in parts:
        copy_albedo(obj, meta["floorColor"])
        obj.data.materials.clear()
        obj.data.materials.append(material)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    model = bpy.context.view_layer.objects.active
    model.data.uv_layers.active = model.data.uv_layers[0]
    log(f"model: {len(model.data.polygons)} faces, uv layer {model.data.uv_layers[0].name}, device {device}")

    # The table: three.js y is up, Blender z is up. It blocks the sky from below and returns its bounce.
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=260.0, fill_type="NGON", location=(0.0, 0.0, meta["tableY"]))
    table = bpy.context.view_layer.objects.active
    table.data.materials.append(flat_material("table", meta["tableColor"]))

    strength = meta["skyIntensity"] / math.pi
    sky = [c * strength for c in meta["skyColor"]]
    ground = [c * strength for c in meta["groundColor"]]
    sky_world(scene, sky, ground)

    bpy.ops.object.select_all(action="DESELECT")
    model.select_set(True)
    bpy.context.view_layer.objects.active = model

    ratio, known = bake_tiled(model, image, size, tiles, sky, ground, started)
    log(f"sky light baked at {time.time() - started:.0f} s ({samples} samples, {size} px in {tiles * tiles} tiles)")
    # The page no longer runs a screen-space occlusion pass, so this texture is all the contact shade the
    # model has. White card bounces so much light that the true ratio barely darkens a corner: the curve
    # deepens it. An open surface is 1 and stays 1.
    contrast = float(opts["contrast"])
    ratio = smooth(np.clip(ratio, 0.0, 1.0), known, 3)
    ratio = np.power(np.clip(ratio, 0.0, 1.0), contrast)
    ratio[~known] = 0.0
    covered = float(known.mean())
    spread, reach = dilate(ratio, known, 3)
    # Texels no chart reaches stay white, and so does the corner block that unmapped geometry samples.
    spread[~reach] = 1.0
    spread[:4, :4] = 1.0
    grey = np.clip(np.rint(spread * 255.0), 0, 255).astype(np.uint8)
    write_grey_png(opts["out"], grey)
    stats = {
        "size": size, "samples": samples, "contrast": contrast, "device": device, "seconds": round(time.time() - started, 1),
        "coverage": round(covered, 4), "mean": round(float(ratio[known].mean()), 4),
        "p05": round(float(np.percentile(ratio[known], 5)), 4), "p50": round(float(np.percentile(ratio[known], 50)), 4),
    }
    with open(opts["out"] + ".json", "w", encoding="utf-8") as handle:
        json.dump(stats, handle)
    log(f"bake stats {json.dumps(stats)}")
    log(f"wrote {opts['out']}")


main()
