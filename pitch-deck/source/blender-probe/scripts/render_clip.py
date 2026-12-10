"""Renders frames of the saved deck scene to PNG and times every frame.

    blender -b --factory-startup <deck.blend> -P render_clip.py -- --engine eevee|cycles --samples 16 \
        --start 0 --end 96 --step 4 --size 1280x720 --out <framesDir> [--tmp <dir>] [--device gpu|cpu] [--raytrace 1]

Writes <framesDir>/f0000.png ... and <framesDir>/timing.json. The first frame carries shader compilation or the
Cycles kernel load and scene build, so it is reported apart from the rest.
"""
import json
import os
import statistics
import sys
import time

import bpy

SHEEN = 0.125


def log(message):
    print(f"[clip] {message}", flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    opts = {"engine": "eevee", "samples": "16", "start": "0", "end": "96", "step": "4", "size": "1280x720", "device": "gpu", "raytrace": "0"}
    for i in range(0, len(argv), 2):
        opts[argv[i].lstrip("-")] = argv[i + 1]
    if "out" not in opts:
        raise SystemExit("render_clip.py: missing --out")
    return opts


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


def main():
    opts = parse_args()
    out_dir = os.path.abspath(opts["out"])
    os.makedirs(out_dir, exist_ok=True)
    if opts.get("tmp"):
        bpy.context.preferences.filepaths.temporary_directory = opts["tmp"]
    scene = bpy.context.scene
    width, height = (int(v) for v in opts["size"].split("x"))
    samples = int(opts["samples"])
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.film_transparent = False

    # The page has no sky reflection, so its ink stays ink: the product's own target renders use a quarter sheen.
    for material in bpy.data.materials:
        if not material.node_tree:
            continue
        for node in material.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED" and "Specular IOR Level" in node.inputs:
                node.inputs["Specular IOR Level"].default_value = SHEEN

    device = "GPU (EEVEE)"
    if opts["engine"] == "cycles":
        scene.render.engine = "CYCLES"
        device = use_gpu(scene) if opts["device"] == "gpu" else "CPU"
        if opts["device"] != "gpu":
            scene.cycles.device = "CPU"
        scene.cycles.samples = samples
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
        # Keeps the scene and its acceleration structure on the device between frames: only what moved is rebuilt.
        scene.render.use_persistent_data = opts.get("persistent", "0") == "1"
    else:
        scene.render.engine = "BLENDER_EEVEE"
        scene.eevee.taa_render_samples = samples
        if opts["raytrace"] == "1" and hasattr(scene.eevee, "use_raytracing"):
            scene.eevee.use_raytracing = True

    log(f"engine {scene.render.engine}, device {device}, {width}x{height}, {samples} samples, view transform {scene.view_settings.view_transform}")
    frames = list(range(int(opts["start"]), int(opts["end"]) + 1, int(opts["step"])))
    times = []
    for frame in frames:
        scene.frame_set(frame)
        scene.render.filepath = os.path.join(out_dir, f"f{frame:04d}.png")
        started = time.time()
        bpy.ops.render.render(write_still=True)
        times.append(round(time.time() - started, 2))
        log(f"frame {frame}: {times[-1]} s")
    rest = times[1:] or times
    stats = {
        "engine": scene.render.engine, "device": device, "width": width, "height": height, "samples": samples,
        "raytrace": opts["raytrace"] == "1", "frames": frames, "seconds": times,
        "firstFrameSeconds": times[0], "medianSecondsAfterFirst": round(statistics.median(rest), 2),
        "meanSecondsAfterFirst": round(sum(rest) / len(rest), 2), "totalSeconds": round(sum(times), 1),
        "blender": bpy.app.version_string,
    }
    with open(os.path.join(out_dir, "timing.json"), "w", encoding="utf-8") as handle:
        json.dump(stats, handle, indent=2)
    log(f"timing {json.dumps({k: stats[k] for k in ('engine', 'device', 'samples', 'firstFrameSeconds', 'medianSecondsAfterFirst', 'totalSeconds')})}")


main()
