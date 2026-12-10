"""Renders the title clip: a slow crane and push over the store that lands exactly on the overview pose and holds.

    blender -b --factory-startup <store.blend> -P title.py -- --tracks <tracks.json> --out <framesDir> \
        [--size 1920x1080] [--samples 32] [--start 0] [--end 131] [--step 1] [--tmp <dir>]

The store is in its rest state (queue at the end of queue_spill, every other group at its rest), so the last frame is
what the live stage shows on the title slide. 132 frames at 24 fps (5.5 s): the move takes frames 0 to 119 and lands
on the overview pose; frames 120 to 131 hold it. Writes f0000.png ... and timing.json.

Overview pose (the product's S01, three.js): position 19.998, 30.048, 47.145; target 0.439, 0, 3.215; vertical FOV 24.
The move runs in orbit space round the target: radius x1.30, 14 degrees higher and 14 degrees further round at the
start, target 1.6 m further back; smootherstep easing, so it starts and lands with zero speed.
"""
import json
import math
import os
import statistics
import sys
import time

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import posed  # noqa: E402

FPS = 24
MOVE_FRAMES = 120   # frames 0..119 move, 119 is the pose
TOTAL_FRAMES = 132  # 120..131 hold (12 frames)
END_POS = (19.998, 30.048, 47.145)
END_TARGET = (0.439, 0.0, 3.215)
FOV = 24.0
START = {"radius": 1.30, "polar": -14.0, "azimuth": 14.0, "target": (-0.4, 0.0, -1.6)}


def smootherstep(t):
    t = min(1.0, max(0.0, t))
    return t * t * t * (t * (t * 6 - 15) + 10)


def orbit(pos, target):
    dx, dy, dz = (pos[i] - target[i] for i in range(3))
    r = math.sqrt(dx * dx + dy * dy + dz * dz)
    return r, math.acos(dy / r), math.atan2(dx, dz)


def pose_at(frame):
    u = smootherstep(frame / (MOVE_FRAMES - 1))
    r1, p1, a1 = orbit(END_POS, END_TARGET)
    r0 = r1 * START["radius"]
    p0 = p1 + math.radians(START["polar"])
    a0 = a1 + math.radians(START["azimuth"])
    t0 = tuple(END_TARGET[i] + START["target"][i] for i in range(3))
    r = r0 + (r1 - r0) * u
    p = p0 + (p1 - p0) * u
    a = a0 + (a1 - a0) * u
    target = tuple(t0[i] + (END_TARGET[i] - t0[i]) * u for i in range(3))
    if frame >= MOVE_FRAMES - 1:
        return END_POS, END_TARGET
    pos = (target[0] + r * math.sin(p) * math.sin(a), target[1] + r * math.cos(p), target[2] + r * math.sin(p) * math.cos(a))
    return pos, target


def main():
    opts = posed.parse_args(sys.argv, {"size": "1920x1080", "samples": "32", "start": "0", "end": str(TOTAL_FRAMES - 1), "step": "1"})
    out = os.path.abspath(opts["out"])
    os.makedirs(out, exist_ok=True)
    width, height = (int(v) for v in opts["size"].split("x"))
    scene = posed.setup_render(width, height, int(opts["samples"]), opts.get("tmp"))
    groups = posed.Groups(opts["tracks"])
    groups.set({})  # every group at its rest time
    camera = scene.camera
    times = []
    frames = list(range(int(opts["start"]), int(opts["end"]) + 1, int(opts["step"])))
    for frame in frames:
        pos, target = pose_at(frame)
        posed.look_at(camera, pos, target, FOV)
        scene.render.filepath = os.path.join(out, f"f{frame:04d}.png")
        started = time.time()
        bpy.ops.render.render(write_still=True)
        times.append(round(time.time() - started, 2))
        print(f"[title] frame {frame}: {times[-1]} s", flush=True)
    rest = times[1:] or times
    stats = {"width": width, "height": height, "samples": int(opts["samples"]), "frames": frames, "seconds": times,
             "firstFrameSeconds": times[0], "medianSecondsAfterFirst": round(statistics.median(rest), 2),
             "totalSeconds": round(sum(times), 1), "blender": bpy.app.version_string,
             "endPose": {"position": END_POS, "target": END_TARGET, "fov": FOV}}
    with open(os.path.join(out, "timing.json"), "w", encoding="utf-8") as handle:
        json.dump(stats, handle, indent=2)
    print(f"[title] timing {json.dumps({k: stats[k] for k in ('samples', 'firstFrameSeconds', 'medianSecondsAfterFirst', 'totalSeconds')})}", flush=True)


main()
