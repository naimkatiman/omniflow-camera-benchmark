"""Walk planning on the store floor: an occupancy grid, clearance fields, A*, string pulling, rounding and timing.

Pure numpy, no bpy, so build_store.py can import it. Plan coordinates are three.js metres: x west to east, z back
wall (-10) to shopfront (+10). Headings are three.js rotation.y: 0 faces +z, pi/2 faces +x.
"""
import heapq
import math

import numpy as np

SQRT2 = math.sqrt(2.0)


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3.0 - 2.0 * t)


def heading_of(dx, dz):
    return math.atan2(dx, dz)


def wrap(a):
    return (a + math.pi) % (2.0 * math.pi) - math.pi


def lerp_angle(a, b, u):
    return a + wrap(b - a) * u


class Grid:
    """Boolean occupancy over a plan rectangle; row j is z, column i is x."""

    def __init__(self, x0, z0, x1, z1, res):
        self.x0, self.z0, self.res = x0, z0, res
        self.nx = int(round((x1 - x0) / res))
        self.nz = int(round((z1 - z0) / res))
        self.occ = np.zeros((self.nz, self.nx), dtype=bool)
        xs = x0 + (np.arange(self.nx) + 0.5) * res
        zs = z0 + (np.arange(self.nz) + 0.5) * res
        self.cx, self.cz = np.meshgrid(xs, zs)

    def copy(self):
        other = Grid.__new__(Grid)
        other.__dict__.update(self.__dict__)
        other.occ = self.occ.copy()
        return other

    def cell(self, x, z):
        i = int(math.floor((x - self.x0) / self.res))
        j = int(math.floor((z - self.z0) / self.res))
        return min(self.nx - 1, max(0, i)), min(self.nz - 1, max(0, j))

    def centre(self, i, j):
        return self.x0 + (i + 0.5) * self.res, self.z0 + (j + 0.5) * self.res

    def mark_points(self, xs, zs):
        i = np.floor((np.asarray(xs) - self.x0) / self.res).astype(np.int64)
        j = np.floor((np.asarray(zs) - self.z0) / self.res).astype(np.int64)
        ok = (i >= 0) & (i < self.nx) & (j >= 0) & (j < self.nz)
        self.occ[j[ok], i[ok]] = True

    def mark_disc(self, x, z, r):
        self.occ |= (self.cx - x) ** 2 + (self.cz - z) ** 2 <= r * r

    def mark_segment(self, ax, az, bx, bz, r):
        n = max(2, int(math.hypot(bx - ax, bz - az) / (self.res * 0.5)) + 1)
        for t in np.linspace(0.0, 1.0, n):
            self.mark_disc(ax + (bx - ax) * t, az + (bz - az) * t, r)

    def mark_rect(self, x0, z0, x1, z1):
        self.occ |= (self.cx >= x0) & (self.cx <= x1) & (self.cz >= z0) & (self.cz <= z1)

    def distance(self, cap=1.6):
        """Euclidean distance (m) from every cell centre to the nearest occupied cell centre, capped."""
        nz, nx = self.occ.shape
        reach = int(cap / self.res)
        out = np.full(self.occ.shape, cap, dtype=np.float32)
        pad = np.pad(self.occ, reach, constant_values=False)
        for dj in range(-reach, reach + 1):
            for di in range(-reach, reach + 1):
                d = math.hypot(di, dj) * self.res
                if d >= cap:
                    continue
                shifted = pad[reach + dj:reach + dj + nz, reach + di:reach + di + nx]
                np.minimum(out, np.where(shifted, np.float32(d), np.float32(cap)), out=out)
        return out

    def sample(self, field, x, z):
        """Bilinear lookup of a per-cell field at plan points."""
        fx = (np.asarray(x, dtype=np.float64) - self.x0) / self.res - 0.5
        fz = (np.asarray(z, dtype=np.float64) - self.z0) / self.res - 0.5
        i0 = np.clip(np.floor(fx).astype(np.int64), 0, self.nx - 2)
        j0 = np.clip(np.floor(fz).astype(np.int64), 0, self.nz - 2)
        tx = np.clip(fx - i0, 0.0, 1.0)
        tz = np.clip(fz - j0, 0.0, 1.0)
        a = field[j0, i0] * (1 - tx) + field[j0, i0 + 1] * tx
        b = field[j0 + 1, i0] * (1 - tx) + field[j0 + 1, i0 + 1] * tx
        return a * (1 - tz) + b * tz


def figure_distance(grid, points, cap=3.0):
    """Distance from every cell centre to the nearest of `points` (x, z), capped."""
    out = np.full((grid.nz, grid.nx), cap, dtype=np.float32)
    for x, z in points:
        np.minimum(out, np.sqrt((grid.cx - x) ** 2 + (grid.cz - z) ** 2).astype(np.float32), out=out)
    return out


class Planner:
    """A* over one fixed set of obstacles: geometry clearance `geo` and distance to standing people `fig`."""

    def __init__(self, grid, geo, fig, geo_min=0.30, fig_min=0.56, near_end=0.5, geo_end=0.12, fig_end=0.46):
        self.g, self.geo, self.fig = grid, geo, fig
        self.geo_min, self.fig_min = geo_min, fig_min
        self.near_end, self.geo_end, self.fig_end = near_end, geo_end, fig_end

    def _limits(self, ends):
        """Per-cell required clearances, relaxed close to the start and goal (people stand close to racks and to each other)."""
        g = self.g
        near = np.full((g.nz, g.nx), 99.0, dtype=np.float32)
        for x, z in ends:
            np.minimum(near, np.sqrt((g.cx - x) ** 2 + (g.cz - z) ** 2).astype(np.float32), out=near)
        w = np.clip(near / self.near_end, 0.0, 1.0)
        geo_req = self.geo_end + (self.geo_min - self.geo_end) * w
        fig_req = self.fig_end + (self.fig_min - self.fig_end) * w
        return geo_req, fig_req

    def route(self, start, goal):
        g = self.g
        geo_req, fig_req = self._limits([start, goal])
        passable = (self.geo >= geo_req) & (self.fig >= fig_req)
        # Prefer the middle of aisles and a little room from people.
        penalty = 1.0 + 2.5 * np.clip(0.75 - self.geo, 0.0, None) + 1.5 * np.clip(1.1 - self.fig, 0.0, None)
        si, sj = g.cell(*start)
        gi, gj = g.cell(*goal)
        passable[sj, si] = True
        passable[gj, gi] = True
        cells = self._astar(passable, penalty, (si, sj), (gi, gj))
        if cells is None:
            return None
        pts = [start] + [g.centre(i, j) for i, j in cells[1:-1]] + [goal]
        ok = lambda p, q: self._clear_line(p, q, geo_req, fig_req)
        pulled = string_pull(pts, ok)
        rounded = chaikin(pulled, 2)
        if all(ok(rounded[k], rounded[k + 1]) for k in range(len(rounded) - 1)):
            return rounded
        return pulled

    def _clear_line(self, p, q, geo_req, fig_req, step=0.04):
        g = self.g
        n = max(2, int(math.hypot(q[0] - p[0], q[1] - p[1]) / step) + 1)
        t = np.linspace(0.0, 1.0, n)
        xs = p[0] + (q[0] - p[0]) * t
        zs = p[1] + (q[1] - p[1]) * t
        geo = g.sample(self.geo, xs, zs)
        fig = g.sample(self.fig, xs, zs)
        i = np.clip(np.floor((xs - g.x0) / g.res).astype(np.int64), 0, g.nx - 1)
        j = np.clip(np.floor((zs - g.z0) / g.res).astype(np.int64), 0, g.nz - 1)
        return bool(np.all(geo >= geo_req[j, i] - 0.02) and np.all(fig >= fig_req[j, i] - 0.02))

    @staticmethod
    def _astar(passable, penalty, start, goal):
        nz, nx = passable.shape
        gi, gj = goal
        best = {start: 0.0}
        came = {}
        heap = [(0.0, 0.0, start)]
        moves = [(1, 0, 1.0), (-1, 0, 1.0), (0, 1, 1.0), (0, -1, 1.0), (1, 1, SQRT2), (1, -1, SQRT2), (-1, 1, SQRT2), (-1, -1, SQRT2)]
        while heap:
            _, cost, node = heapq.heappop(heap)
            if node == goal:
                path = [node]
                while node in came:
                    node = came[node]
                    path.append(node)
                return path[::-1]
            if cost > best.get(node, 1e18):
                continue
            i, j = node
            for di, dj, step in moves:
                a, b = i + di, j + dj
                if a < 0 or b < 0 or a >= nx or b >= nz or not passable[b, a]:
                    continue
                if di and dj and not (passable[j, a] and passable[b, i]):
                    continue
                c = cost + step * 0.5 * (penalty[j, i] + penalty[b, a])
                if c < best.get((a, b), 1e18):
                    best[(a, b)] = c
                    came[(a, b)] = node
                    heapq.heappush(heap, (c + math.hypot(gi - a, gj - b), c, (a, b)))
        return None


def string_pull(pts, ok):
    out = [pts[0]]
    k = 0
    while k < len(pts) - 1:
        far = k + 1
        for m in range(len(pts) - 1, k + 1, -1):
            if ok(pts[k], pts[m]):
                far = m
                break
        out.append(pts[far])
        k = far
    return out


def chaikin(pts, iterations=2, cut=0.25):
    for _ in range(iterations):
        if len(pts) < 3:
            return pts
        out = [pts[0]]
        for k in range(len(pts) - 1):
            p, q = pts[k], pts[k + 1]
            if k > 0:
                out.append((p[0] + (q[0] - p[0]) * cut, p[1] + (q[1] - p[1]) * cut))
            if k < len(pts) - 2:
                out.append((p[0] + (q[0] - p[0]) * (1 - cut), p[1] + (q[1] - p[1]) * (1 - cut)))
        out.append(pts[-1])
        pts = out
    return pts


def polyline_length(pts):
    return sum(math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]) for k in range(len(pts) - 1))


def point_at(pts, s):
    """Point and unit tangent at arc length s."""
    walked = 0.0
    for k in range(len(pts) - 1):
        ax, az = pts[k]
        bx, bz = pts[k + 1]
        seg = math.hypot(bx - ax, bz - az)
        if seg < 1e-9:
            continue
        if s <= walked + seg or k == len(pts) - 2:
            u = min(1.0, max(0.0, (s - walked) / seg))
            return (ax + (bx - ax) * u, az + (bz - az) * u), ((bx - ax) / seg, (bz - az) * 1.0 / seg)
        walked += seg
    return pts[-1], (0.0, 1.0)


def tangent_heading(pts, s, length, reach=0.35):
    a, _ = point_at(pts, max(0.0, s - reach))
    b, _ = point_at(pts, min(length, s + reach))
    if math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6:
        _, t = point_at(pts, s)
        return heading_of(*t)
    return heading_of(b[0] - a[0], b[1] - a[1])


class Walk:
    """One figure gliding along a path: eased start and stop, cruise speed, turns to face where it goes."""

    def __init__(self, pts, t0, speed, h_start, h_end, ramp=0.55, turn=0.4, min_duration=0.9):
        self.pts = pts
        self.length = polyline_length(pts)
        self.t0 = t0
        self.ramp = ramp
        self.turn = turn
        self.duration = max(min_duration, self.length / speed + ramp)
        self.h_start, self.h_end = h_start, h_end
        # Velocity: smoothstep up over `ramp`, cruise, smoothstep down; integrated and normalised to the length.
        n = 400
        ts = np.linspace(0.0, self.duration, n + 1)
        r = min(self.ramp, self.duration / 2)
        v = np.array([smooth(t / r) * smooth((self.duration - t) / r) for t in ts])
        s = np.concatenate([[0.0], np.cumsum((v[1:] + v[:-1]) / 2 * np.diff(ts))])
        self._ts = ts
        self._s = s / s[-1] * self.length if s[-1] > 0 else s

    @property
    def t1(self):
        return self.t0 + self.duration

    def at(self, t):
        """Plan position (x, z), heading, and the share of the walk done."""
        rel = t - self.t0
        if rel <= 0:
            return self.pts[0], self.h_start, 0.0
        if rel >= self.duration:
            return self.pts[-1], self.h_end, 1.0
        s = float(np.interp(rel, self._ts, self._s))
        pos, _ = point_at(self.pts, s)
        h = tangent_heading(self.pts, s, self.length)
        w_in = smooth(rel / self.turn)
        w_out = smooth((self.duration - rel) / self.turn)
        h = lerp_angle(self.h_start, h, w_in)
        h = lerp_angle(self.h_end, h, w_out)
        return pos, h, rel / self.duration
