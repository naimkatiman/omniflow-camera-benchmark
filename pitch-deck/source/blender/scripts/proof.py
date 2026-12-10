"""Renders the start, middle and end of every choreography segment from a camera that shows it, plus contact sheets.

    blender -b --factory-startup <store.blend> -P proof.py -- --tracks <tracks.json> --poses <product-camera-poses.json> \
        --out <dir> [--size 960x540] [--samples 8] [--tmp <dir>] [--only queue_fold]

Every other group sits at its rest time, as on the deck's slides; staff plays beside the folded queue, as on slide 7.
Writes <out>/<segment>-<start|mid|end>.png and <out>/sheet-<segment>.png (the three side by side).
"""
import json
import os
import sys
import time

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import posed  # noqa: E402

# segment -> (group, product camera pose, other groups' times)
SHOTS = {
    "queue_spill": ("queue", "S02", {}),
    "queue_fold": ("queue", "S02", {}),
    "staff_dispatch": ("staff", "S05", {"queue": 13.0}),
    "staff_return": ("staff", "S05", {"queue": 13.0}),
    "arrivals": ("arrivals", "S08", {}),
    "arrivals_overview": ("arrivals", "S01", {}),
    "peel_to_b": ("peel", "S03", {}),
    # closer looks, not product poses
    "peel_to_b_close": ("peel", {"position": [-6.0, 16.0, 9.0], "target": [2.0, 0.0, -4.5], "fov": 40}, {}),
    "staff_dispatch_close": ("staff", "S02", {"queue": 13.0}),
    "staff_return_close": ("staff", "S02", {"queue": 13.0}),
}


def main():
    opts = posed.parse_args(sys.argv, {"size": "960x540", "samples": "8", "only": ""})
    out = os.path.abspath(opts["out"])
    os.makedirs(out, exist_ok=True)
    width, height = (int(v) for v in opts["size"].split("x"))
    scene = posed.setup_render(width, height, int(opts["samples"]), opts.get("tmp"))
    groups = posed.Groups(opts["tracks"])
    with open(opts["poses"], encoding="utf-8") as handle:
        poses = json.load(handle)["poses"]
    camera = scene.camera
    wanted = [s for s in opts["only"].split(",") if s] or list(SHOTS)
    for segment in wanted:
        group, pose, others = SHOTS[segment]
        seg_name = segment.replace("_overview", "").replace("_close", "")
        a, b = groups.timeline[group]["segments"][seg_name]
        p = poses[pose] if isinstance(pose, str) else pose
        posed.look_at(camera, p["position"], p["target"], p["fov"])
        files = []
        for label, t in (("start", a), ("mid", (a + b) / 2), ("end", b)):
            times = dict(others)
            times[group] = t
            groups.set(times)
            path = os.path.join(out, f"{segment}-{label}.png")
            scene.render.filepath = path
            started = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"[proof] {segment} {label} t={t:.2f} s: {time.time() - started:.1f} s", flush=True)
            files.append(path)
        sheet(files, os.path.join(out, f"sheet-{segment}.png"), width, height)


def sheet(files, path, width, height):
    gap = 8
    w = width * len(files) + gap * (len(files) - 1)
    canvas = np.ones((height, w, 4), dtype=np.float32)
    for k, f in enumerate(files):
        img = bpy.data.images.load(f)
        px = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)
        canvas[:, k * (width + gap):k * (width + gap) + width] = px
        bpy.data.images.remove(img)
    out = bpy.data.images.new("sheet", w, height, alpha=False)
    out.pixels.foreach_set(canvas.ravel())
    out.filepath_raw = path
    out.file_format = "PNG"
    out.save()
    bpy.data.images.remove(out)


main()
