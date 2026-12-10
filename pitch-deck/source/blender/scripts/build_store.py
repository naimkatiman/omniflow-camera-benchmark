"""Builds the deck's store model with its four choreography groups, checks every path, and exports it.

    blender -b --factory-startup -P build_store.py -- \
        --static  <static.glb>          shell with the lightmap uv the baked sky.png addresses
        --shot    <shots/S01>           scene.glb + shot.json: the frozen frame (crowd, lanterns, floor texture)
        --figures <figures.glb>         rest meshes of the 13 figure variants (to find each figure's heading)
        --figures-json <figures.json>   triangles per variant, to cut single figures out of the merged crowd
        --out     <dir>                 store.glb, store-draco-webp.glb, store.blend, choreo.json, routes.json,
                                        tracks.json, build.json, plan-*.png
        [--tmp <dir>]

Groups (node name prefix, one timeline each, seconds at 24 fps):
  queue_     queue_spill: the checkout line forms and runs out into the walkway (ends in the product's S01 frame)
             queue_fold:  the old rail is taken up, the people in the walkway walk into a serpentine inside zone D,
                          the stopped passer-by walks out of the exit, and the serpentine's posts and ropes are set out
  staff_     staff_dispatch / staff_return: one blue staff member from the sales floor to counter 3 and back
  arr_       arrivals: ten shoppers come in through the entrance to their places, three leave through the exit
  peel_      peel_to_b: five shoppers walk from zone A to zone B; zone A keeps the rest of its crowd

Every route is found by A* on an occupancy grid rasterised from the real geometry (body height band) with the
standing people as discs, then pulled straight and rounded. The build then samples every group over its timeline and
fails loudly if a figure comes within reach of geometry or of another figure.

Axes: three.js / glTF is y up, Blender is z up: (x, y, z) three = (x, -z, y) Blender. Plan (x, z) is three.js.
"""
import itertools
import json
import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan as P  # noqa: E402

FPS = 24
TIMELINE = {
    "queue": {"nodePrefix": "queue_", "rest": 6.0, "segments": {"queue_spill": [0.0, 6.0], "queue_fold": [7.0, 13.0]}},
    "staff": {"nodePrefix": "staff_", "rest": 0.0, "segments": {"staff_dispatch": [0.0, 6.0], "staff_return": [7.0, 13.0]}},
    "arrivals": {"nodePrefix": "arr_", "rest": 7.0, "segments": {"arrivals": [0.0, 7.0]}},
    "peel": {"nodePrefix": "peel_", "rest": 0.0, "segments": {"peel_to_b": [0.0, 6.0]}},
}
END_TIME = 13.0
NO_SHADOW_PREFIX = "ns__"
SENSOR_HEIGHT_MM = 24.0
KEY_ANGLE_DEG = 2.5
FILL_ANGLE_DEG = 50.0

# Floor plan (src/sim/layout.ts)
QUEUE_RECT = {"x0": 9.7, "x1": 11.1, "z0": -0.5, "z1": 10.3}
STAFF_VARIANTS = (11, 12)
STAFF_HOME = (-1.0, 4.6)
COUNTER3_CASHIER = (13.5, 3.6)
ZONE_A = (-14.0, -3.0, -1.5, 4.5)
ZONE_B = (0.5, -9.3, 9.0, -3.0)
ZONE_D = (5.0, -2.0, 14.3, 5.2)
WALKWAY = (-14.5, 5.5, 14.5, 8.5)
RACKS_B = [(2.4, -8.0, 2.4, 0.7), (6.0, -8.0, 2.4, 0.7), (2.4, -5.6, 2.4, 0.7), (6.0, -5.6, 2.4, 0.7), (4.2, -3.9, 2.2, 1.1)]
SERPENTINE = [(10.4, 0.2), (10.4, 4.7), (9.0, 4.7), (9.0, -1.4), (7.6, -1.4), (7.6, 4.7), (6.2, 4.7), (6.2, -1.4)]
QUEUE_SPACING = 0.75
STANCHION_MAX_SPACING = 1.6
STANCHION_SOUTH_LIMIT = ZONE_D[3] + 0.1
DOOR_IN = [-12.2, -11.4, -10.6, -9.8]  # inside the entrance counter's poles at x -12.94 and -9.06
DOOR_INSIDE_Z = 9.0  # people cross the doorway straight, from here to OUTSIDE_Z
DOOR_OUT = [10.2, 11.3, 12.4]
OUTSIDE_Z = 10.42
BELT_HEIGHT = 0.87

# Body-height band for obstacles (Blender z, metres) and clearances.
BAND = (0.12, 1.95)
GRID_RES = 0.1
MIN_GEO = 0.10          # hard floor, anywhere on a route (people stand this close to racks)
MIN_FIG = 0.42          # hard floor between two people's centres while either is moving
SAMPLE_DT = 1.0 / 48.0


def log(message):
    print(f"[store] {message}", flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    opts = {}
    for i in range(0, len(argv), 2):
        opts[argv[i].lstrip("-").replace("-", "_")] = argv[i + 1]
    for need in ("static", "shot", "figures", "figures_json", "out"):
        if need not in opts:
            raise SystemExit(f"build_store.py: missing --{need.replace('_', '-')}")
    return opts


def bl(x, z, h=0.0):
    return Vector((x, -z, h))


def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]


def remove(obj):
    data = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    if data is not None and data.users == 0 and isinstance(data, bpy.types.Mesh):
        bpy.data.meshes.remove(data)


# ---------------------------------------------------------------------------------------------- figures in the crowd

def corners(mesh):
    polys = len(mesh.polygons)
    corner = np.empty(polys * 3, dtype=np.int32)
    mesh.loops.foreach_get("vertex_index", corner)
    co = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
    mesh.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)[corner]


def fit_heading(rest, posed):
    """Angle about the vertical that turns the rest figure onto the posed one (three.js heading)."""
    a = rest[:, :2] - rest[:, :2].mean(axis=0)
    b = posed[:, :2] - posed[:, :2].mean(axis=0)
    s = float((a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]).sum())
    c = float((a[:, 0] * b[:, 0] + a[:, 1] * b[:, 1]).sum())
    return math.atan2(s, c)


def crowd_table(crowd, variants, rest):
    """Every figure in the merged crowd meshes: mesh, block, plan centre, feet height, posed heading."""
    table = []
    for obj in crowd:
        index = int(obj.name.rsplit("_", 1)[1])
        per = variants[index]["triangles"]
        mesh = obj.data
        polys = len(mesh.polygons)
        if polys % per:
            raise SystemExit(f"{obj.name}: {polys} faces is not a multiple of {per}")
        pts = corners(mesh)
        count = polys // per
        blocks = pts.reshape(count, per * 3, 3)
        for j in range(count):
            block = blocks[j]
            lo, hi = block.min(axis=0), block.max(axis=0)
            if (hi - lo).max() > 2.6:
                raise SystemExit(f"{obj.name}: block {j} is {(hi - lo).max():.2f} m across")
            table.append({
                "mesh": obj, "variant": index, "block": j, "kind": variants[index]["kind"],
                "base": obj.name.replace("figures_", ""),
                "x": float((lo[0] + hi[0]) / 2), "z": float(-(lo[1] + hi[1]) / 2), "feet": float(lo[2]),
                "h0": fit_heading(rest[index], block) if len(rest[index]) == len(block) else 0.0,
            })
    return table


def cut_out(fig, name, collection, keep_in_crowd=False):
    """A figure of the merged crowd as an object of its own, origin between the feet, mesh in its posed orientation."""
    src = fig["mesh"]
    per = len(src.data.polygons) // fig["_count"]
    single = src.copy()
    single.data = src.data.copy()
    single.name = name
    single.data.name = name
    collection.objects.link(single)
    bm = bmesh.new()
    bm.from_mesh(single.data)
    bm.faces.ensure_lookup_table()
    first = fig["block"] * per
    doomed = [f for f in bm.faces if not (first <= f.index < first + per)]
    bmesh.ops.delete(bm, geom=doomed, context="FACES")
    origin = bl(fig["x"], fig["z"], fig["feet"])
    bmesh.ops.translate(bm, verts=bm.verts, vec=-origin)
    bm.to_mesh(single.data)
    bm.free()
    single.matrix_world = Matrix.Translation(origin)
    single.rotation_mode = "QUATERNION"
    single.rotation_quaternion = Quaternion()
    single.scale = (1.0, 1.0, 1.0)
    if not keep_in_crowd:
        fig["_cut"] = True
    return single


def drop_cut_blocks(crowd, table):
    for obj in crowd:
        blocks = {f["block"] for f in table if f["mesh"] is obj and f.get("_cut")}
        if not blocks:
            continue
        per = len(obj.data.polygons) // sum(1 for f in table if f["mesh"] is obj)
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bm.faces.ensure_lookup_table()
        doomed = [f for f in bm.faces if f.index // per in blocks]
        bmesh.ops.delete(bm, geom=doomed, context="FACES")
        bm.to_mesh(obj.data)
        bm.free()


# ------------------------------------------------------------------------------------------------- occupancy grid

def world_coords(obj):
    me = obj.data
    co = np.empty(len(me.vertices) * 3, dtype=np.float64)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    m = np.array(obj.matrix_world)
    return co @ m[:3, :3].T + m[:3, 3]


def rasterise(grid, obj):
    co = world_coords(obj)
    if len(obj.data.edges) == 0:
        return 0
    ed = np.empty(len(obj.data.edges) * 2, dtype=np.int64)
    obj.data.edges.foreach_get("vertices", ed)
    ed = ed.reshape(-1, 2)
    a, b = co[ed[:, 0]], co[ed[:, 1]]
    lo = np.minimum(a[:, 2], b[:, 2])
    hi = np.maximum(a[:, 2], b[:, 2])
    keep = (hi >= BAND[0]) & (lo <= BAND[1])
    a, b = a[keep], b[keep]
    if len(a) == 0:
        return 0
    n = np.maximum(2, np.ceil(np.linalg.norm(b - a, axis=1) / 0.04).astype(np.int64) + 1)
    idx = np.repeat(np.arange(len(a)), n)
    starts = np.repeat(np.cumsum(n) - n, n)
    t = (np.arange(int(n.sum())) - starts) / np.repeat(n - 1, n)
    p = a[idx] + (b - a)[idx] * t[:, None]
    inside = (p[:, 2] >= BAND[0]) & (p[:, 2] <= BAND[1])
    grid.mark_points(p[inside, 0], -p[inside, 1])
    return int(inside.sum())


def make_grid(geometry):
    grid = P.Grid(-15.6, -10.6, 15.6, 10.6, GRID_RES)
    marked = sum(rasterise(grid, o) for o in geometry)
    # The slab lip outside the shopfront is not a place to walk, except straight through the two doors.
    lip = (grid.cz > 10.12) & ~(((grid.cx > -13.0) & (grid.cx < -9.0)) | ((grid.cx > 9.0) & (grid.cx < 13.0)))
    grid.occ |= lip
    grid.occ |= grid.cz > 10.55
    log(f"grid {grid.nx} x {grid.nz} cells, {marked} geometry samples, {int(grid.occ.sum())} cells occupied")
    return grid


def with_rails(grid, rails):
    """A copy of the grid with stanchion posts (discs) and ropes (segments) added."""
    g = grid.copy()
    for kind, data in rails:
        if kind == "post":
            g.mark_disc(data[0], data[1], 0.19)
        else:
            g.mark_segment(data[0][0], data[0][1], data[1][0], data[1][1], 0.04)
    return g


# ------------------------------------------------------------------------------------------------ stanchion plans

def plan_serpentine_stanchions(path):
    """Port of planSerpentine in the product's src/scene/live/stanchions.ts."""
    posts, belts = [], []

    def post(x, z):
        for i, (px, pz) in enumerate(posts):
            if math.hypot(px - x, pz - z) < 0.06:
                return i
        posts.append((x, z))
        return len(posts) - 1

    def chain(points):
        prev = post(*points[0])
        for i in range(1, len(points)):
            (ax, az), (bx, bz) = points[i - 1], points[i]
            steps = max(1, math.ceil(math.hypot(bx - ax, bz - az) / STANCHION_MAX_SPACING))
            for s in range(1, steps + 1):
                nxt = post(ax + (bx - ax) * s / steps, az + (bz - az) * s / steps)
                if nxt != prev:
                    belts.append((prev, nxt))
                prev = nxt

    runs = []
    for x, _ in path:
        if not runs or abs(runs[-1] - x) > 0.05:
            runs.append(x)
    z_south = max(z for _, z in path[1:])
    z_north = min(z for _, z in path[1:])
    h = abs(runs[0] - runs[1]) / 2
    d = math.copysign(1.0, runs[1] - runs[0])
    edge = lambda i: runs[i] + d * h  # noqa: E731
    south = min(z_south + h, STANCHION_SOUTH_LIMIT)
    last = len(runs) - 1
    chain([(edge(0), z_south - h), (edge(0), z_north - h), (edge(2), z_north - h), (edge(2), z_south - h)])
    chain([(runs[0] - d * h, z_south - h), (runs[0] - d * h, south), (edge(last), south), (edge(last), z_north)])
    chain([(edge(1), south), (edge(1), z_north + h)])
    return posts, belts


def path_points(path, spacing, count):
    """`count` places along a polyline, `spacing` apart from its start, with the direction towards the start."""
    out = []
    length = P.polyline_length(path)
    for k in range(count):
        s = min(length, k * spacing)
        pos, tangent = P.point_at(path, s)
        out.append((pos, P.heading_of(-tangent[0], -tangent[1])))
    return out


# ----------------------------------------------------------------------------------------------------- the build

class Mover:
    """An animated object: a sequence of walks (figures) or a function of time (posts, ropes)."""

    def __init__(self, obj, group, h0=0.0, feet=0.0, x=0.0, z=0.0, kind="figure"):
        self.obj, self.group, self.h0, self.feet, self.kind = obj, group, h0, feet, kind
        self.x, self.z = x, z
        self.walks = []
        self.scale_fn = None
        self.func = None

    def state(self, t):
        """(x, z, heading) at time t."""
        if not self.walks:
            return self.x, self.z, self.h0
        if t <= self.walks[0].t0:
            (x, z), h, _ = self.walks[0].at(t)
            return x, z, h
        for k, w in enumerate(self.walks):
            nxt = self.walks[k + 1].t0 if k + 1 < len(self.walks) else 1e9
            if t < nxt:
                (x, z), h, _ = w.at(t)
                return x, z, h
        (x, z), h, _ = self.walks[-1].at(t)
        return x, z, h

    def moving(self, t):
        return any(w.t0 < t < w.t1 for w in self.walks)

    def scale(self, t):
        if self.scale_fn is None:
            return 1.0
        x, z, _ = self.state(t)
        return self.scale_fn(x, z)


def door_scale(x, z):
    """Figures grow in as they step through a door from outside, and shrink away as they step out."""
    return P.smooth((OUTSIDE_Z - 0.08 - z) / 0.45)


def door_path(pts, door_x, inward):
    """A route that ends (or starts) at DOOR_INSIDE_Z, extended straight through the doorway to outside."""
    outside = (door_x, OUTSIDE_Z)
    pts = list(pts) if inward else list(pts)[::-1]
    # Round only the corner at the doorway; the rest of the route is already smoothed and checked for clearance.
    head = P.chaikin([outside, pts[0], pts[1]], 2) if len(pts) > 1 else [outside, pts[0]]
    out = head[:-1] + pts[1:]
    return out if inward else out[::-1]


def schedule(movers_walks, segment, delay_step=0.1, max_rounds=40):
    """Tags the walks with their segment and delays later walks until no two people of the group come closer than
    they already stand (or 0.5 m). movers_walks: list of (mover, walk). Returns the conflicts it could not clear."""
    name, (t_lo, t_hi) = segment
    for _, w in movers_walks:
        w.segment = name
    pairs = list(itertools.combinations([m for m, _ in movers_walks], 2))
    baseline = {}
    for ma, mb in pairs:
        ends = []
        for t in (t_lo, t_hi):
            xa, za, _ = ma.state(t)
            xb, zb, _ = mb.state(t)
            if ma.scale(t) >= 0.5 and mb.scale(t) >= 0.5:
                ends.append(math.hypot(xa - xb, za - zb))
        baseline[(id(ma), id(mb))] = min(ends) if ends else 9.0
    for _ in range(max_rounds):
        worst = None
        for t in np.arange(t_lo, t_hi + 1e-6, SAMPLE_DT):
            for ma, mb in pairs:
                if not (ma.moving(t) or mb.moving(t)) or ma.scale(t) < 0.5 or mb.scale(t) < 0.5:
                    continue
                xa, za, _ = ma.state(t)
                xb, zb, _ = mb.state(t)
                d = math.hypot(xa - xb, za - zb)
                if d < min(0.5, baseline[(id(ma), id(mb))] - 0.03):
                    worst = (t, ma, mb, d)
                    break
            if worst:
                break
        if not worst:
            return []
        t, ma, mb, d = worst
        wa = next(w for m, w in movers_walks if m is ma)
        wb = next(w for m, w in movers_walks if m is mb)
        late = wa if wa.t0 >= wb.t0 else wb
        if t < late.t0:
            # The later one is still waiting at its start and the other passes it: waiting longer cannot help.
            return [f"{ma.obj.name} / {mb.obj.name} {d:.2f} m at {t:.2f} s (one of them still waiting)"]
        late.t0 += delay_step
    return [f"{ma.obj.name} / {mb.obj.name} {d:.2f} m at {t:.2f} s (not cleared by delays)"]


def main():
    opts = parse_args()
    out_dir = os.path.abspath(opts["out"])
    os.makedirs(out_dir, exist_ok=True)
    started = time.time()
    frames = int(round(END_TIME * FPS))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    if opts.get("tmp"):
        bpy.context.preferences.filepaths.temporary_directory = opts["tmp"]
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 0
    scene.frame_end = frames

    with open(os.path.join(opts["shot"], "shot.json"), encoding="utf-8") as handle:
        meta = json.load(handle)
    with open(opts["figures_json"], encoding="utf-8") as handle:
        variants = json.load(handle)["variants"]

    # rest meshes of the variants, to measure each posed figure's heading
    rest = {}
    for obj in import_glb(opts["figures"]):
        if obj.type == "MESH":
            rest[int(obj.name.split("_")[1])] = corners(obj.data)
    for obj in [o for o in bpy.data.objects]:
        remove(obj)

    # 1. the shell, with the uv set the baked sky addresses
    shell = {o.name: o for o in import_glb(opts["static"])}
    shell["matte"].name = "shell_matte"
    shell["satin"].name = "shell_satin"
    remove(shell["floor"])
    shell_objects = [shell["matte"], shell["satin"]]

    # 2. everything else in the frame
    kept, crowd, posts, belts, hidden = [], [], [], [], []
    notes = meta["materials"]
    for obj in import_glb(os.path.join(opts["shot"], "scene.glb")):
        if obj.type != "MESH":
            kept.append(obj)
            continue
        material = obj.data.materials[0] if obj.data.materials else None
        note = notes.get(material.name) if material else None
        if obj.name in ("BufferGeometry_0", "BufferGeometry_1"):
            remove(obj)
        elif note and note["transparent"] and note["opacity"] < 0.02:
            hidden.append(obj.name)
            remove(obj)
        elif obj.name.startswith("figures_"):
            crowd.append(obj)
        elif obj.name.startswith("BufferGeometry_21_"):
            posts.append(obj)
        elif obj.name.startswith("BoxGeometry_22_"):
            belts.append(obj)
        else:
            if obj.name.startswith("floor_"):
                obj.name = "floor"
            kept.append(obj)
    log(f"shot: {len(crowd)} crowd meshes, {len(posts)} stanchion posts, {len(belts)} ropes, {len(kept)} other objects, dropped {hidden}")

    table = crowd_table(crowd, variants, rest)
    per_mesh = {}
    for f in table:
        per_mesh[f["mesh"].name] = per_mesh.get(f["mesh"].name, 0) + 1
    for f in table:
        f["_count"] = per_mesh[f["mesh"].name]
    log(f"crowd: {len(table)} figures in {len(crowd)} merged meshes")

    # 3. the obstacle grid from the real geometry
    geometry = shell_objects + [o for o in kept if o.type == "MESH" and o.name != "floor"]
    base_grid = make_grid(geometry)

    # stanchions as they stand in the frame (the straight line's rail)
    def plan_box(obj):
        box = np.array([list(obj.matrix_world @ Vector(c)) for c in obj.bound_box])
        return box.min(axis=0), box.max(axis=0)

    standing = []
    for obj in posts:
        lo, hi = plan_box(obj)
        if hi[2] - lo[2] > 0.5:
            standing.append(obj)
    standing.sort(key=lambda o: -o.matrix_world.translation.y)  # head of the line (north) first
    line_posts = [(o.matrix_world.translation.x, -o.matrix_world.translation.y) for o in standing]
    line_belts = []
    for obj in belts:
        lo, hi = plan_box(obj)
        if hi[0] - lo[0] > hi[1] - lo[1]:
            line_belts.append(((lo[0], -(lo[1] + hi[1]) / 2), (hi[0], -(lo[1] + hi[1]) / 2)))
        else:
            line_belts.append((((lo[0] + hi[0]) / 2, -hi[1]), ((lo[0] + hi[0]) / 2, -lo[1])))
    rail_line = [("post", p) for p in line_posts] + [("belt", b) for b in line_belts]
    serp_posts, serp_belts = plan_serpentine_stanchions(SERPENTINE)
    rail_serp = [("post", p) for p in serp_posts] + [("belt", (serp_posts[a], serp_posts[b])) for a, b in serp_belts]
    log(f"stanchions: line {len(line_posts)} posts {len(line_belts)} ropes; serpentine {len(serp_posts)} posts {len(serp_belts)} ropes")
    if len(serp_posts) > len(posts):
        raise SystemExit(f"serpentine needs {len(serp_posts)} posts, the frame has {len(posts)}")

    grid_line = with_rails(base_grid, rail_line)
    grid_serp = with_rails(base_grid, rail_serp)
    geo_line = grid_line.distance()
    geo_serp = grid_serp.distance()
    geo_none = base_grid.distance()

    # 4. who moves
    def in_rect(f, r):
        return r[0] <= f["x"] <= r[2] and r[1] <= f["z"] <= r[3]

    queue = [f for f in table if f["variant"] not in STAFF_VARIANTS and QUEUE_RECT["x0"] <= f["x"] <= QUEUE_RECT["x1"] and QUEUE_RECT["z0"] <= f["z"] <= QUEUE_RECT["z1"]]
    staff_fig = min((f for f in table if f["kind"] == "staff"), key=lambda f: math.hypot(f["x"] - STAFF_HOME[0], f["z"] - STAFF_HOME[1]))
    zone_a = [f for f in table if f["kind"] == "shopper" and in_rect(f, ZONE_A)]
    peel = sorted(zone_a, key=lambda f: math.hypot(f["x"] - (-2.2), f["z"] - (-0.6)))[:5]
    taken = {id(f) for f in queue + peel} | {id(staff_fig)}
    entrance = (-11.0, 9.4)
    candidates = sorted((f for f in zone_a if id(f) not in taken), key=lambda f: math.hypot(f["x"] - entrance[0], f["z"] - entrance[1]))
    candidates = [f for f in candidates if math.hypot(f["x"] - entrance[0], f["z"] - entrance[1]) >= 4.5][:20]
    arrivals = [candidates[int(round(k))] for k in np.linspace(0, len(candidates) - 1, 10)]
    clone_sources = []
    for v in (4, 3, 9):
        clone_sources.append(next(f for f in table if f["variant"] == v and id(f) not in taken and f not in arrivals))
    log(f"zone A: {len(zone_a)} shoppers in the frame; {len(arrivals)} of them arrive, {len(peel)} peel to zone B, {len(zone_a) - len(peel)} stay at the end of peel")

    # 5. objects
    col = scene.collection
    def mk(f, prefix):
        return cut_out(f, f"{prefix}{f['base']}_{f['block']}", col)

    movers = {}
    for f in queue:
        m = Mover(mk(f, "queue_"), "queue", f["h0"], f["feet"], f["x"], f["z"])
        movers[m.obj.name] = m
        f["_mover"] = m
    m = Mover(mk(staff_fig, "staff_"), "staff", staff_fig["h0"], staff_fig["feet"], staff_fig["x"], staff_fig["z"])
    movers[m.obj.name] = m
    staff_fig["_mover"] = m
    for f in arrivals:
        m = Mover(mk(f, "arr_"), "arrivals", f["h0"], f["feet"], f["x"], f["z"])
        movers[m.obj.name] = m
        f["_mover"] = m
    for f in peel:
        m = Mover(mk(f, "peel_"), "peel", f["h0"], f["feet"], f["x"], f["z"])
        movers[m.obj.name] = m
        f["_mover"] = m
    leavers = []
    for k, f in enumerate(clone_sources):
        obj = cut_out(f, f"arr_out_{k}_{f['base']}", col, keep_in_crowd=True)
        m = Mover(obj, "arrivals", f["h0"], f["feet"], f["x"], f["z"])
        movers[obj.name] = m
        leavers.append(m)
    drop_cut_blocks(crowd, table)

    s01 = [(f["x"], f["z"]) for f in table]  # every person where the frame has them
    def others(exclude, extra=()):
        ids = {id(f) for f in exclude}
        return [(f["x"], f["z"]) for f in table if id(f) not in ids] + list(extra)

    routes = {}
    report = {"groups": {}, "warnings": []}
    sched_issues = []

    def planner_for(grid, geo, points, **kw):
        return P.Planner(grid, geo, P.figure_distance(grid, points), **kw)

    def route(grid, geo, points, start, goal, name, **kw):
        pts = planner_for(grid, geo, points, **kw).route(start, goal)
        if pts is None:
            pts = planner_for(grid, geo, points, fig_min=0.5, geo_min=0.24).route(start, goal)
            report["warnings"].append(f"{name}: route only found with tighter clearances")
        if pts is None:
            raise SystemExit(f"no route for {name} from {start} to {goal}")
        routes.setdefault(name, []).append([[round(x, 3), round(z, 3)] for x, z in pts])
        return pts

    # ---- queue: spill (the line forms and runs out into the walkway)
    q_line = sorted(queue, key=lambda f: f["z"])
    passer = [f for f in queue if f["z"] > 8.0]
    off_line = [f for f in queue if abs(f["x"] - 10.4) > 0.4 and f not in passer]
    in_line = [f for f in q_line if f not in passer and f not in off_line]
    spill_movers = [f for f in in_line if f["z"] > 2.0]
    log(f"queue: {len(in_line)} in the line, {len(spill_movers)} join it during queue_spill, off the line {[f['base'] for f in off_line]}, passer-by {[f['base'] for f in passer]}")
    # A column of shoppers heading east along the walkway; the front of it turns into the line first.
    spill_starts = [(8.7 - 1.0 * j, 7.0) for j in range(len(spill_movers))]
    passer_start = (4.2, 8.1)
    group_walks = []
    for j, f in enumerate(spill_movers):
        blockers = others(queue) + [(g["x"], g["z"]) for g in queue if g not in spill_movers and g not in passer]
        blockers += [(g["x"], g["z"]) for g in spill_movers[:j]] + spill_starts[j + 1:]
        blockers += [passer_start]
        pts = route(grid_line, geo_line, blockers, spill_starts[j], (f["x"], f["z"]), f["_mover"].obj.name)
        length = P.polyline_length(pts)
        t0 = 0.15 + 0.3 * j
        speed = max(2.2, length / (5.8 - t0 - 0.55))
        w = P.Walk(pts, t0, speed, P.tangent_heading(pts, 0.0, length), f["h0"])
        f["_mover"].walks.append(w)
        group_walks.append((f["_mover"], w))
    for f in passer:
        blockers = others(queue) + [(g["x"], g["z"]) for g in queue if g not in passer]
        pts = route(grid_line, geo_line, blockers, passer_start, (f["x"], f["z"]), f["_mover"].obj.name)
        length = P.polyline_length(pts)
        w = P.Walk(pts, 2.2, max(1.8, length / (5.8 - 2.2 - 0.55)), P.tangent_heading(pts, 0.0, length), f["h0"])
        f["_mover"].walks.append(w)
        group_walks.append((f["_mover"], w))
    sched_issues += schedule(group_walks, ("queue_spill", (0.0, 6.0)))

    # ---- queue: fold (the line moves into the serpentine inside zone D)
    slots = path_points(SERPENTINE, QUEUE_SPACING, len(in_line))
    fold_walks = []
    fold_movers = [(f, slots[k]) for k, f in enumerate(in_line) if math.hypot(f["x"] - slots[k][0][0], f["z"] - slots[k][0][1]) > 0.2]
    fold_movers.sort(key=lambda pair: -in_line.index(pair[0]))  # deepest place first
    placed = []
    for f, (slot, slot_h) in fold_movers:
        blockers = others(queue) + [(g["x"], g["z"]) for g in queue if g is not f and g not in [p for p, _ in placed]]
        blockers += [s for _, s in placed]
        pts = route(base_grid, geo_none, blockers, (f["x"], f["z"]), slot, f["_mover"].obj.name)
        w = P.Walk(pts, 7.35 + 0.5 * len(placed), 1.7, f["h0"], slot_h)
        f["_mover"].walks.append(w)
        fold_walks.append((f["_mover"], w))
        placed.append((f, slot))
    fold_end = {id(f): slot for f, slot in placed}
    for f in passer:
        blockers = others(queue) + [fold_end.get(id(g), (g["x"], g["z"])) for g in queue if g is not f]
        goal = (DOOR_OUT[1], DOOR_INSIDE_Z)
        pts = door_path(route(base_grid, geo_none, blockers, (f["x"], f["z"]), goal, f["_mover"].obj.name), DOOR_OUT[1], inward=False)
        w = P.Walk(pts, 8.6, 1.8, f["h0"], 0.0)
        f["_mover"].walks.append(w)
        f["_mover"].scale_fn = door_scale
        fold_walks.append((f["_mover"], w))
    sched_issues += schedule(fold_walks, ("queue_fold", (7.0, 13.0)))
    queue_fold_people = [fold_end.get(id(g), (g["x"], g["z"])) for g in queue if g not in passer]

    # ---- staff: dispatch to counter 3 along the walkway, and back (the queue stands in its serpentine)
    sm = staff_fig["_mover"]
    blockers = others(queue + [staff_fig]) + queue_fold_people
    # The product's walk graph: aisleS, walkMid along the walkway to walkE, then round counter 3 to its cashier place.
    stops = [(staff_fig["x"], staff_fig["z"]), (0.0, 7.0), (11.0, 7.0), COUNTER3_CASHIER]
    pts = [stops[0]]
    for a, b in zip(stops, stops[1:]):
        pts += route(grid_serp, geo_serp, blockers, a, b, sm.obj.name)[1:]
    pts = P.chaikin(pts, 1)
    routes[sm.obj.name] = [[[round(x, 3), round(z, 3)] for x, z in pts]]
    length = P.polyline_length(pts)
    speed = max(3.0, length / (6.0 - 0.3 - 0.25 - 0.55))
    sm.walks.append(P.Walk(pts, 0.3, speed, staff_fig["h0"], -math.pi / 2))
    sm.walks.append(P.Walk(pts[::-1], 7.3, speed, -math.pi / 2, staff_fig["h0"]))
    sm.walks[0].segment, sm.walks[1].segment = "staff_dispatch", "staff_return"
    report["groups"]["staff"] = {"routeMetres": round(length, 2), "speed": round(speed, 2)}

    # ---- arrivals: in through the entrance to their places in the frame; three out through the exit
    arr_walks = []
    arr_plans = []
    for f in arrivals:
        door = min(DOOR_IN, key=lambda x: abs(x - f["x"]))
        arr_plans.append((f, door))
    # farthest first, so nobody walks through someone already in place
    arr_plans.sort(key=lambda p: -math.hypot(p[0]["x"] - p[1], p[0]["z"] - OUTSIDE_Z))
    placed = []
    for k, (f, door) in enumerate(arr_plans):
        blockers = others(arrivals) + [(g["x"], g["z"]) for g in placed]
        pts = door_path(route(base_grid, geo_none, blockers, (door, DOOR_INSIDE_Z), (f["x"], f["z"]), f["_mover"].obj.name), door, inward=True)
        length = P.polyline_length(pts)
        t0 = 0.1 + 0.42 * k
        speed = max(2.3, length / max(0.8, 6.85 - t0 - 0.55))
        w = P.Walk(pts, t0, speed, P.tangent_heading(pts, 0.0, length), f["h0"])
        f["_mover"].walks.append(w)
        f["_mover"].scale_fn = door_scale
        arr_walks.append((f["_mover"], w))
        placed.append(f)
    leaver_starts = [(11.45, 2.75), (12.9, 5.95), (14.0, 7.6)]
    for k, m in enumerate(leavers):
        sx, sz = leaver_starts[k]
        blockers = others([]) + [ls for i, ls in enumerate(leaver_starts) if i != k]
        pts = door_path(route(base_grid, geo_line, blockers, (sx, sz), (DOOR_OUT[k], DOOR_INSIDE_Z), m.obj.name), DOOR_OUT[k], inward=False)
        length = P.polyline_length(pts)
        h = P.tangent_heading(pts, 0.0, length)
        m.x, m.z, m.h0 = sx, sz, m.h0
        w = P.Walk(pts, 0.5 + 1.3 * k, 1.9, h, h)
        m.walks.append(w)
        m.scale_fn = door_scale
        m.start_heading = h
        arr_walks.append((m, w))
    sched_issues += schedule(arr_walks, ("arrivals", (0.0, 7.0)))

    # ---- peel: five shoppers from zone A to zone B
    stay = others(peel)
    fig_field = P.figure_distance(base_grid, stay)
    cand = []
    for z in np.arange(ZONE_B[1] + 0.5, ZONE_B[3] - 0.4, 0.1):
        for x in np.arange(ZONE_B[0] + 0.5, ZONE_B[2] - 0.5, 0.1):
            geo = float(base_grid.sample(geo_none, x, z))
            fig = float(base_grid.sample(fig_field, x, z))
            if 0.32 <= geo <= 0.6 and fig >= 1.0:
                cand.append((fig, x, z))
    chosen = []
    for _ in range(len(peel)):
        best = max(cand, key=lambda c: min([c[0]] + [math.hypot(c[1] - x, c[2] - z) for x, z in chosen]))
        chosen.append((best[1], best[2]))
    best_perm = min(itertools.permutations(range(len(peel))), key=lambda perm: sum(math.hypot(peel[i]["x"] - chosen[perm[i]][0], peel[i]["z"] - chosen[perm[i]][1]) for i in range(len(peel))))
    peel_plans = sorted([(peel[i], chosen[best_perm[i]]) for i in range(len(peel))], key=lambda p: -math.hypot(p[0]["x"] - p[1][0], p[0]["z"] - p[1][1]))
    peel_walks = []
    placed = []
    for k, (f, goal) in enumerate(peel_plans):
        blockers = others(peel) + [g for g in placed] + [(g["x"], g["z"]) for g, _ in peel_plans[k + 1:]]
        pts = route(base_grid, geo_none, blockers, (f["x"], f["z"]), goal, f["_mover"].obj.name)
        # browse: face the nearest rack in zone B
        def face(p):
            best = None
            for rx, rz, rw, rd in RACKS_B:
                qx = min(max(p[0], rx - rw / 2), rx + rw / 2)
                qz = min(max(p[1], rz - rd / 2), rz + rd / 2)
                d = math.hypot(qx - p[0], qz - p[1])
                if best is None or d < best[0]:
                    best = (d, P.heading_of(qx - p[0], qz - p[1]))
            return best[1]
        length = P.polyline_length(pts)
        t0 = 0.2 + 0.55 * k
        speed = max(2.1, length / max(0.8, 5.85 - t0 - 0.55))
        w = P.Walk(pts, t0, speed, f["h0"], face(goal))
        f["_mover"].walks.append(w)
        peel_walks.append((f["_mover"], w))
        placed.append(goal)
    sched_issues += schedule(peel_walks, ("peel_to_b", (0.0, 6.0)))

    # 6. stanchion posts and ropes become part of the queue group
    ref = max(standing, key=lambda o: o.dimensions.z)
    post_scale = ref.scale.copy()
    post_rot = ref.rotation_quaternion.copy() if ref.rotation_mode == "QUATERNION" else ref.rotation_euler.to_quaternion()
    by_name = sorted(posts, key=lambda o: (o not in standing, standing.index(o) if o in standing else int(o.name.rsplit("_", 1)[1])))
    post_movers = []
    for i, obj in enumerate(by_name):
        obj.data = ref.data
        obj.name = f"queue_post_{i:02d}"
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = post_rot
        pm = Mover(obj, "queue", kind="post")
        line_pos = line_posts[i] if i < len(line_posts) else None
        serp_pos = serp_posts[i] if i < len(serp_posts) else None
        rise = 9.7 + 0.1 * i
        pm.info = {"line": line_pos, "serp": serp_pos, "rise": rise}

        def post_fn(t, line_pos=line_pos, serp_pos=serp_pos, rise=rise):
            if t < 7.45:
                if line_pos is None:
                    return (5.6, -1.5), 0.0
                return line_pos, 1.0 - P.smooth((t - 7.0) / 0.4)
            if serp_pos is None:
                return (5.6, -1.5), 0.0
            return serp_pos, P.smooth((t - rise) / 0.45)
        pm.func = post_fn
        post_movers.append(pm)
        movers[obj.name] = pm
    belt_material = belts[0].data.materials[0]
    rope_mesh = bpy.data.meshes.new("queue_rope")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(1.0, 0.04, 0.05), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0.5, 0.0, 0.0), verts=bm.verts)
    bm.to_mesh(rope_mesh)
    bm.free()
    rope_mesh.materials.append(belt_material)
    rope_movers = []
    for k, obj in enumerate(sorted(belts, key=lambda o: o.name)):
        obj.name = f"queue_rope_line_{k}"
        rm = Mover(obj, "queue", kind="rope_line")
        base = obj.scale.copy()
        rm.func = lambda t, base=base: (None, 1.0 - P.smooth((t - 7.0) / 0.25))
        rm.base_scale = base
        rope_movers.append(rm)
        movers[obj.name] = rm
    for k, (a, b) in enumerate(serp_belts):
        obj = bpy.data.objects.new(f"queue_rope_{k:02d}", rope_mesh)
        col.objects.link(obj)
        (ax, az), (bx, bz) = serp_posts[a], serp_posts[b]
        obj.location = bl(ax, az, BELT_HEIGHT)
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = Quaternion((0.0, 0.0, 1.0), math.atan2(-(bz - az), bx - ax))
        rm = Mover(obj, "queue", kind="rope")
        hook = max(post_movers[a].info["rise"], post_movers[b].info["rise"]) + 0.5
        length = math.hypot(bx - ax, bz - az)
        rm.func = lambda t, hook=hook, length=length: (None, length * P.smooth((t - hook) / 0.25))
        rm.ends = ((ax, az), (bx, bz))
        rm.hook = hook
        rope_movers.append(rm)
        movers[obj.name] = rm

    # 7. checks: sample every group over its whole timeline against everything that stands still around it
    def rails_at(t):
        """Standing posts and hooked ropes of the queue group at time t (plan)."""
        out_posts, out_ropes = [], []
        for pm in post_movers:
            pos, s = pm.func(t)
            if s > 0.3:
                out_posts.append(pos)
        for rm in rope_movers:
            if rm.kind == "rope" and rm.func(t)[1] > 0.3:
                out_ropes.append(rm.ends)
        if t < 7.25:
            out_ropes.extend(line_belts)
        return out_posts, out_ropes

    def seg_dist(p, a, b):
        ax, az = a
        bx, bz = b
        dx, dz = bx - ax, bz - az
        L2 = dx * dx + dz * dz
        u = 0.0 if L2 < 1e-12 else max(0.0, min(1.0, ((p[0] - ax) * dx + (p[1] - az) * dz) / L2))
        return math.hypot(p[0] - (ax + dx * u), p[1] - (az + dz * u))

    checks = {}
    for group, info in TIMELINE.items():
        members = [m for m in movers.values() if m.group == group and m.kind == "figure"]
        member_ids = {id(f) for f in table if f.get("_mover") in members}
        if group == "staff":
            still = others(queue + [staff_fig]) + queue_fold_people
            geo_field, geo_grid = geo_serp, grid_serp
        else:
            still = [(f["x"], f["z"]) for f in table if id(f) not in member_ids and not (group != "queue" and f in queue and False)]
            still = [(f["x"], f["z"]) for f in table if id(f) not in member_ids]
            geo_field, geo_grid = geo_none, base_grid
        still_arr = np.array(still)
        for m in members:
            checks[m.obj.name] = {"minGeo": 9.0, "minFig": 9.0, "minRail": 9.0, "at": {}}
        for t in np.arange(0.0, END_TIME + 1e-6, SAMPLE_DT):
            states = {m.obj.name: (m.state(t), m.scale(t), m.moving(t)) for m in members}
            # The queue's own rails follow its timeline; the other groups play while the queue sits at its rest
            # (the straight line), except staff, which plays beside the folded serpentine.
            if group == "queue":
                posts_now, ropes_now = rails_at(t)
            elif group == "staff":
                posts_now, ropes_now = list(serp_posts), [(serp_posts[a], serp_posts[b]) for a, b in serp_belts]
            else:
                posts_now, ropes_now = rails_at(TIMELINE["queue"]["rest"])
            for m in members:
                (x, z, _), s, moving = states[m.obj.name]
                if s < 0.5:
                    continue
                c = checks[m.obj.name]
                if moving:
                    geo = float(geo_grid.sample(geo_field, x, z))
                    if geo < c["minGeo"]:
                        c["minGeo"], c["at"]["geo"] = geo, round(float(t), 3)
                    d = float(np.min(np.hypot(still_arr[:, 0] - x, still_arr[:, 1] - z)))
                    for other in members:
                        if other is m:
                            continue
                        (ox, oz, _), os_, _ = states[other.obj.name]
                        if os_ >= 0.5:
                            d = min(d, math.hypot(ox - x, oz - z))
                    if d < c["minFig"]:
                        c["minFig"], c["at"]["fig"] = d, round(float(t), 3)
                rail = min([math.hypot(px - x, pz - z) - 0.19 for px, pz in posts_now] + [seg_dist((x, z), a, b) for a, b in ropes_now] + [9.0])
                if rail < c["minRail"]:
                    c["minRail"], c["at"]["rail"] = rail, round(float(t), 3)
    failures = []
    # Every walk must finish inside its segment, or the stage would hold a figure mid-stride at the segment's end.
    failures.extend(f"schedule: {s}" for s in sched_issues)
    for m in movers.values():
        for w in m.walks:
            seg = getattr(w, "segment", None)
            a, b = TIMELINE[m.group]["segments"].get(seg, (0.0, -1.0))
            if not (a - 1e-6 <= w.t0 and w.t1 <= b + 1e-6):
                failures.append(f"{m.obj.name}: walk {w.t0:.2f}..{w.t1:.2f} s is not inside {seg} {a}..{b} s")
    for name, c in checks.items():
        for key in ("minGeo", "minFig", "minRail"):
            c[key] = round(c[key], 3)
        moved = any(m.walks for m in movers.values() if m.obj.name == name)
        if not moved:
            continue
        if c["minGeo"] < MIN_GEO or c["minFig"] < MIN_FIG or c["minRail"] < 0.18:
            failures.append(f"{name}: {c}")
    report["checks"] = checks
    for line in failures:
        log(f"CHECK FAIL {line}")

    # 8. keyframes
    def key(obj, frame, loc=None, rot=None, scl=None):
        if loc is not None:
            obj.location = loc
            obj.keyframe_insert(data_path="location", frame=frame)
        if rot is not None:
            obj.rotation_quaternion = rot
            obj.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        if scl is not None:
            obj.scale = scl
            obj.keyframe_insert(data_path="scale", frame=frame)

    tracks = {}
    for m in movers.values():
        obj = m.obj
        samples = []
        prev_q = None
        for frame in range(frames + 1):
            t = frame / FPS
            if m.kind == "figure":
                x, z, h = m.state(t)
                q = Quaternion((0.0, 0.0, 1.0), P.wrap(h - m.h0))
                if prev_q is not None and q.dot(prev_q) < 0:
                    q.negate()
                prev_q = q
                s = m.scale(t)
                samples.append((tuple(bl(x, z, m.feet)), tuple(q), (s, s, s)))
            elif m.kind == "post":
                (px, pz), s = m.func(t)
                xy = P.smooth(s / 0.25)
                samples.append((tuple(bl(px, pz, 0.0)), tuple(obj.rotation_quaternion), (post_scale.x * xy, post_scale.y * xy, post_scale.z * s)))
            elif m.kind == "rope_line":
                _, s = m.func(t)
                b = m.base_scale
                samples.append((tuple(obj.location), None, (b.x * s, b.y * s, b.z * s)))
            else:
                _, length = m.func(t)
                on = 1.0 if length > 1e-4 else 0.0
                samples.append((tuple(obj.location), None, (length, on, on)))
        if all(np.allclose(np.array(samples[0][0] + samples[0][2]), np.array(s[0] + s[2]), atol=1e-6) and (s[1] is None or np.allclose(samples[0][1], s[1], atol=1e-6)) for s in samples):
            loc, rot, scl = samples[0]
            obj.location = loc
            if rot is not None:
                obj.rotation_quaternion = rot
            obj.scale = scl
            continue
        tracks[obj.name] = {"group": m.group, "frames": [[*map(lambda v: round(v, 5), s[0]), *(map(lambda v: round(v, 6), s[1]) if s[1] else map(lambda v: round(v, 6), obj.rotation_quaternion)), *map(lambda v: round(v, 5), s[2])] for s in samples]}
        for frame, (loc, rot, scl) in enumerate(samples):
            keep = frame in (0, frames)
            if not keep:
                a, b, c = samples[frame - 1], samples[frame], samples[frame + 1]
                va = np.array(a[0] + a[2] + (a[1] or ()))
                vb = np.array(b[0] + b[2] + (b[1] or ()))
                vc = np.array(c[0] + c[2] + (c[1] or ()))
                keep = not (np.allclose(va, vb, atol=1e-6) and np.allclose(vb, vc, atol=1e-6))
            if keep:
                key(obj, frame, Vector(loc), Quaternion(rot) if rot else None, Vector(scl))
        if obj.animation_data and obj.animation_data.action:
            obj.animation_data.action.name = obj.name
    # rest state in the saved file's frame 0 is not the deck's rest: tracks.json carries per-group rest times
    log(f"animated objects: {len(tracks)}")

    # 9. camera at the overview pose (static), light rig for renders
    cam_data = bpy.data.cameras.new("deck_cam")
    cam_data.sensor_fit = "VERTICAL"
    cam_data.sensor_height = SENSOR_HEIGHT_MM
    cam_data.angle_y = math.radians(meta["camera"]["fov"])
    cam_data.clip_start = 0.3
    cam_data.clip_end = 800.0
    camera = bpy.data.objects.new("deck_cam", cam_data)
    col.objects.link(camera)
    eye = bl(meta["camera"]["position"][0], meta["camera"]["position"][2], meta["camera"]["position"][1])
    aim = bl(meta["camera"]["target"][0], meta["camera"]["target"][2], meta["camera"]["target"][1])
    forward = (aim - eye).normalized()
    right = forward.cross(Vector((0.0, 0.0, 1.0))).normalized()
    up = right.cross(forward).normalized()
    camera.rotation_mode = "QUATERNION"
    camera.rotation_quaternion = Matrix((right, up, -forward)).transposed().to_quaternion()
    camera.location = eye
    scene.camera = camera

    bpy.ops.mesh.primitive_circle_add(vertices=128, radius=260.0, fill_type="NGON", location=(0.0, 0.0, meta["tableY"]))
    tableobj = bpy.context.view_layer.objects.active
    tableobj.name = "table"
    mat = bpy.data.materials.new("table")
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*meta["tableColor"], 1.0)
    bsdf.inputs["Roughness"].default_value = 0.95
    tableobj.data.materials.append(mat)
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputWorld")
    light = nodes.new("ShaderNodeBackground")
    strength = meta["skyIntensity"] / math.pi
    light.inputs["Color"].default_value = (*[c * strength for c in meta["skyColor"]], 1.0)
    seen = nodes.new("ShaderNodeBackground")
    seen.inputs["Color"].default_value = (*meta["backdrop"], 1.0)
    path = nodes.new("ShaderNodeLightPath")
    mix = nodes.new("ShaderNodeMixShader")
    links.new(path.outputs["Is Camera Ray"], mix.inputs["Fac"])
    links.new(light.outputs["Background"], mix.inputs[1])
    links.new(seen.outputs["Background"], mix.inputs[2])
    links.new(mix.outputs["Shader"], out.inputs["Surface"])
    scene.world = world
    for name, direction, energy, colour, angle, shadow in (
        ("key", meta["keyDir"], meta["keyIntensity"], meta["keyColor"], KEY_ANGLE_DEG, True),
        ("fill", meta["fillDir"], meta["fillIntensity"], meta["fillColor"], FILL_ANGLE_DEG, False),
    ):
        data = bpy.data.lights.new(name, "SUN")
        data.energy = energy
        data.color = colour
        data.angle = math.radians(angle)
        data.use_shadow = shadow
        sun = bpy.data.objects.new(name, data)
        col.objects.link(sun)
        sun.rotation_euler = Vector((direction[0], -direction[2], direction[1])).to_track_quat("Z", "Y").to_euler()
    for obj in scene.objects:
        if obj.type == "MESH" and obj.name.startswith(NO_SHADOW_PREFIX):
            obj.visible_shadow = False
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.view_settings.look = "None"
    scene.display_settings.display_device = "sRGB"
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080

    blend_path = os.path.join(out_dir, "store.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)

    # 10. export
    animated = [m.obj for m in movers.values()]
    export_objects = shell_objects + kept + crowd + animated + [camera]
    names = [o.name for o in export_objects]
    dupes = sorted({n for n in names if names.count(n) > 1})
    if dupes:
        raise SystemExit(f"duplicate node names: {dupes}")
    bad = [o.name for o in animated if not o.name.startswith(("queue_", "staff_", "arr_", "peel_"))]
    if bad:
        raise SystemExit(f"animated objects outside the group prefixes: {bad}")

    def export_glb(path, **overrides):
        bpy.ops.object.select_all(action="DESELECT")
        for obj in export_objects:
            obj.select_set(True)
        wanted = dict(
            filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=False,
            export_cameras=True, export_lights=False, export_extras=False,
            export_animations=True, export_animation_mode="ACTIONS", export_force_sampling=True, export_frame_range=True,
            export_optimize_animation_size=True, export_anim_single_armature=False,
            export_vertex_color="MATERIAL", export_all_vertex_colors=False, export_attributes=False,
            export_image_format="AUTO",
        )
        wanted.update(overrides)
        known = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
        t = time.time()
        bpy.ops.export_scene.gltf(**{k: v for k, v in wanted.items() if k in known})
        return {"file": path, "bytes": os.path.getsize(path), "seconds": round(time.time() - t, 1), "unknownOptions": sorted(k for k in wanted if k not in known)}

    draco = dict(export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_draco_position_quantization=14,
                 export_draco_normal_quantization=10, export_draco_texcoord_quantization=14, export_draco_color_quantization=10)
    exports = [
        export_glb(os.path.join(out_dir, "store-plain.glb")),
        export_glb(os.path.join(out_dir, "store.glb"), **draco, export_image_format="WEBP"),
    ]

    # 11. side files
    choreo = {"fps": FPS, "groups": {g: {"nodePrefix": v["nodePrefix"], "rest": v["rest"], "segments": v["segments"]} for g, v in TIMELINE.items()}}
    with open(os.path.join(out_dir, "choreo.json"), "w", encoding="utf-8") as handle:
        json.dump(choreo, handle, indent=2)
    with open(os.path.join(out_dir, "routes.json"), "w", encoding="utf-8") as handle:
        json.dump({"note": "Plan routes (three.js x, z metres) each animated figure follows, per walk.", "routes": routes,
                   "serpentine": {"posts": [[round(x, 3), round(z, 3)] for x, z in serp_posts], "ropes": serp_belts}}, handle, indent=1)
    with open(os.path.join(out_dir, "tracks.json"), "w", encoding="utf-8") as handle:
        json.dump({"fps": FPS, "frames": frames, "layout": "x y z (Blender) qw qx qy qz sx sy sz", "timeline": TIMELINE, "tracks": tracks}, handle)
    walks = {m.obj.name: [{"t0": round(w.t0, 3), "t1": round(w.t1, 3), "metres": round(w.length, 2)} for w in m.walks] for m in movers.values() if m.walks}
    report.update({
        "blender": bpy.app.version_string, "fps": FPS, "frames": frames, "timeline": TIMELINE,
        "crowdFigures": len(table), "moved": {g: sorted(m.obj.name for m in movers.values() if m.group == g) for g in TIMELINE},
        "walks": walks, "failures": failures, "exports": exports, "blend": blend_path,
        "totalSeconds": round(time.time() - started, 1),
    })
    with open(os.path.join(out_dir, "build.json"), "w", encoding="utf-8") as handle:
        json.dump(report, handle, indent=1)

    # 12. plan pictures: occupancy, people, routes
    plan_images(out_dir, base_grid, grid_serp, table, movers, routes, serp_posts, serp_belts, line_posts, queue_fold_people)
    log(f"done in {report['totalSeconds']} s; exports {[(e['file'], e['bytes']) for e in exports]}; failures {len(failures)}")
    if failures:
        raise SystemExit(f"{len(failures)} check failures, see build.json")


def plan_images(out_dir, grid, grid_serp, table, movers, routes, serp_posts, serp_belts, line_posts, queue_fold_people):
    ppm = 30
    width, height = int(31.2 * ppm), int(21.2 * ppm)
    colours = {"queue": (0.95, 0.42, 0.11), "staff": (0.18, 0.36, 0.92), "arrivals": (0.12, 0.62, 0.42), "peel": (0.85, 0.2, 0.6)}

    def px(x, z):
        return int((x - grid.x0) * ppm), int((z - grid.z0) * ppm)

    def draw_disc(img, x, z, r, colour):
        cx, cz = px(x, z)
        rr = max(1, int(r * ppm))
        for dz in range(-rr, rr + 1):
            for dx in range(-rr, rr + 1):
                if dx * dx + dz * dz <= rr * rr and 0 <= cx + dx < width and 0 <= cz + dz < height:
                    img[cz + dz, cx + dx, :3] = colour

    def draw_line(img, pts, colour, r=0.04):
        for k in range(len(pts) - 1):
            (ax, az), (bx, bz) = pts[k], pts[k + 1]
            n = max(2, int(math.hypot(bx - ax, bz - az) * ppm))
            for t in np.linspace(0, 1, n):
                draw_disc(img, ax + (bx - ax) * t, az + (bz - az) * t, r, colour)

    for group in ("queue", "staff", "arrivals", "peel"):
        img = np.ones((height, width, 4), dtype=np.float32)
        g = grid_serp if group == "staff" else grid
        occ = g.occ
        ys, xs = np.nonzero(occ)
        for j, i in zip(ys, xs):
            x0, z0 = px(g.x0 + i * g.res, g.z0 + j * g.res)
            img[z0:z0 + int(g.res * ppm) + 1, x0:x0 + int(g.res * ppm) + 1, :3] = (0.55, 0.57, 0.6)
        for f in table:
            if f.get("_cut") and f["_mover"].group == group:
                continue
            if group == "staff" and f.get("_mover") is not None and f["_mover"].group == "queue":
                continue
            draw_disc(img, f["x"], f["z"], 0.22, (0.2, 0.2, 0.22))
        if group == "staff":
            for x, z in queue_fold_people:
                draw_disc(img, x, z, 0.22, (0.2, 0.2, 0.22))
        for m in movers.values():
            if m.group != group or m.kind != "figure":
                continue
            for w in m.walks:
                draw_line(img, w.pts, colours[group])
                draw_disc(img, w.pts[0][0], w.pts[0][1], 0.16, (0.9, 0.75, 0.1))
                draw_disc(img, w.pts[-1][0], w.pts[-1][1], 0.22, colours[group])
        if group == "queue":
            for x, z in serp_posts:
                draw_disc(img, x, z, 0.12, (0.42, 0.07, 0.16))
            for a, b in serp_belts:
                draw_line(img, [serp_posts[a], serp_posts[b]], (0.42, 0.07, 0.16), 0.02)
        image = bpy.data.images.new(f"plan-{group}", width, height, alpha=True)
        image.pixels.foreach_set(img[::-1].ravel())
        image.filepath_raw = os.path.join(out_dir, f"plan-{group}.png")
        image.file_format = "PNG"
        image.save()


main()
