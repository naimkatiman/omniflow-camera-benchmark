"""Lists every figure and every other object of a product shot export, in plan metres, for planning choreography.

    blender -b --factory-startup -P survey.py -- --shot <shots/S01> --figures <figures.glb> --figures-json <figures.json> --out <survey.json>

Per figure: the merged crowd mesh it lives in, its block index, where its feet are (plan x, z), and its heading
(three.js rotation.y: 0 faces +z, the shopfront; pi/2 faces +x, east), found by fitting the rest mesh of its variant
onto the posed block. Per other object: its plan bounding box and height range.

Axes: three.js / glTF is y up, Blender is z up: (x, y, z) three = (x, -z, y) Blender.
"""
import json
import math
import os
import sys

import bpy
import numpy as np


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    opts = {}
    for i in range(0, len(argv), 2):
        opts[argv[i].lstrip("-").replace("-", "_")] = argv[i + 1]
    for need in ("shot", "figures", "figures_json", "out"):
        if need not in opts:
            raise SystemExit(f"survey.py: missing --{need.replace('_', '-')}")
    return opts


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def corners(mesh):
    polys = len(mesh.polygons)
    corner = np.empty(polys * 3, dtype=np.int32)
    mesh.loops.foreach_get("vertex_index", corner)
    co = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)[corner]


def fit_heading(rest, posed):
    """Angle about the vertical that best turns the rest corners onto the posed ones, and what is left over (m)."""
    a = rest[:, :2] - rest[:, :2].mean(axis=0)
    b = posed[:, :2] - posed[:, :2].mean(axis=0)
    s = float((a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum())
    c = float((a[:, 0] * b[:, 0] + a[:, 1] * b[:, 1]).sum())
    angle = math.atan2(s, c)
    cs, sn = math.cos(angle), math.sin(angle)
    turned = np.stack([a[:, 0] * cs - a[:, 1] * sn, a[:, 0] * sn + a[:, 1] * cs], axis=1)
    return angle, float(np.sqrt(((turned - b) ** 2).sum(axis=1).mean()))


def main():
    opts = parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with open(opts["figures_json"], encoding="utf-8") as handle:
        variants = json.load(handle)["variants"]

    rest = {}
    for obj in import_glb(opts["figures"]):
        if obj.type == "MESH":
            index = int(obj.name.split("_")[1])
            rest[index] = corners(obj.data)

    figures = []
    others = []
    for obj in import_glb(os.path.join(opts["shot"], "scene.glb")):
        if obj.type != "MESH":
            continue
        world = obj.matrix_world
        if obj.name.startswith("figures_"):
            index = int(obj.name.rsplit("_", 1)[1])
            per = variants[index]["triangles"]
            pts = corners(obj.data)
            count = len(pts) // (per * 3)
            blocks = pts.reshape(count, per * 3, 3)
            for j in range(count):
                block = blocks[j]
                lo, hi = block.min(axis=0), block.max(axis=0)
                heading, residual = fit_heading(rest[index], block) if len(rest[index]) == len(block) else (None, None)
                figures.append({
                    "mesh": obj.name, "variant": index, "variantName": variants[index]["name"], "block": j,
                    "kind": variants[index]["kind"],
                    "x": round(float((lo[0] + hi[0]) / 2), 3), "z": round(float(-(lo[1] + hi[1]) / 2), 3),
                    "feet": round(float(lo[2]), 3), "top": round(float(hi[2]), 3),
                    "wx": round(float(hi[0] - lo[0]), 3), "wz": round(float(hi[1] - lo[1]), 3),
                    "heading": None if heading is None else round(heading, 3),
                    "fitResidual": None if residual is None else round(residual, 3),
                })
        else:
            box = np.array([list(world @ __import__("mathutils").Vector(c)) for c in obj.bound_box])
            lo, hi = box.min(axis=0), box.max(axis=0)
            material = obj.data.materials[0].name if obj.data.materials else None
            others.append({
                "name": obj.name, "material": material, "polys": len(obj.data.polygons),
                "x0": round(float(lo[0]), 3), "x1": round(float(hi[0]), 3),
                "z0": round(float(-hi[1]), 3), "z1": round(float(-lo[1]), 3),
                "y0": round(float(lo[2]), 3), "y1": round(float(hi[2]), 3),
                "origin": [round(v, 3) for v in (world.translation.x, world.translation.z, -world.translation.y)],
            })

    figures.sort(key=lambda f: (f["variant"], f["block"]))
    with open(opts["out"], "w", encoding="utf-8") as handle:
        json.dump({"figures": figures, "objects": others}, handle, indent=1)
    print(f"[survey] {len(figures)} figures, {len(others)} other objects -> {opts['out']}", flush=True)


main()
