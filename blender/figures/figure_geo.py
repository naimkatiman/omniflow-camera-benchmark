"""
Low level mesh building for the scale-model figures.

Everything here works in "figure space", which is the space the browser uses:
x to the figure's left, y up, z forward (the way the figure faces), metres,
origin on the floor between the feet. make_figures.py converts to Blender's
axes at the very end, so the gait maths in figure_pose.py can be compared line
by line with the vertex shader in src/scene/figures/figureShader.ts.

A figure is a set of closed or open "islands" (lofted tubes, caps, shells)
that overlap each other. They are deliberately not welded: every joint is a
rounded end that turns inside its neighbour, so a limb can swing without a
skeleton and never open a crack.
"""
import math
from math import cos, pi, sin

# Limb ids, written to the x channel of the _FIG vertex attribute.
NONE, LEG_L, LEG_R, ARM_L, ARM_R = 0, 1, 2, 3, 4
# Colour regions, written to the w channel of the _FIG vertex attribute.
SKIN, HAIR, TOP, BOTTOM, SHOES, BAG, ACCENT = 0, 1, 2, 3, 4, 5, 6

_MIRROR_LIMB = {NONE: NONE, LEG_L: LEG_R, LEG_R: LEG_L, ARM_L: ARM_R, ARM_R: ARM_L}


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def add(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def mul(a, k):
    return (a[0] * k, a[1] * k, a[2] * k)


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def norm(a):
    length = math.sqrt(dot(a, a)) or 1.0
    return (a[0] / length, a[1] / length, a[2] / length)


def lerp(a, b, t):
    return a + (b - a) * t


def lerp3(a, b, t):
    return (lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t))


def smoothstep(e0, e1, x):
    if e0 == e1:
        return 0.0 if x < e0 else 1.0
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def _super(c, power):
    """One axis of a superellipse: 2 is an ellipse, higher is boxier."""
    return math.copysign(abs(c) ** (2.0 / power), c)


def hring(cx, y, cz, rx, rz, n, power=2.0, egg=0.0, yaw=0.0, phase=0.0):
    """
    A horizontal ring of n points around (cx, y, cz). The first point faces
    forward so the ring is symmetric left to right. egg widens the front and
    narrows the back (feet, heads). yaw turns the ring about the vertical.
    phase 0.5 puts an edge at the front instead of a point: no point then
    lies on the centre line, which cloth shared between the two legs needs.
    """
    pts = []
    for k in range(n):
        a = pi / 2 + 2 * pi * (k + phase) / n
        px = _super(cos(a), power) * rx
        pz = _super(sin(a), power) * rz
        px *= 1.0 + egg * sin(a)
        if yaw:
            px, pz = px * cos(yaw) + pz * sin(yaw), -px * sin(yaw) + pz * cos(yaw)
        pts.append((cx + px, y, cz + pz))
    return pts


def aring(c, axis, ru, rv, n, power=2.0):
    """A ring around point c, square to `axis`. ru is the sideways radius, rv the fore and aft radius."""
    axis = norm(axis)
    fwd = (0.0, 0.0, 1.0)
    v = norm(sub(fwd, mul(axis, dot(fwd, axis))))
    u = cross(v, axis)
    pts = []
    for k in range(n):
        a = pi / 2 + 2 * pi * k / n
        pu = _super(cos(a), power) * ru
        pv = _super(sin(a), power) * rv
        pts.append(add(c, add(mul(u, pu), mul(v, pv))))
    return pts


class Geo:
    """Vertices, faces and the per-vertex rig tuple (limb, upper weight, lower weight, region)."""

    def __init__(self):
        self.v = []
        self.rig = []
        self.f = []
        # (first vertex, end vertex, first face, end face, reference point or None)
        self.islands = []
        self._open = None

    def begin(self, ref=None):
        self._open = (len(self.v), len(self.f), ref)

    def end(self):
        v0, f0, ref = self._open
        self.islands.append((v0, len(self.v), f0, len(self.f), ref))
        self._open = None

    def point(self, p, rig):
        self.v.append((float(p[0]), float(p[1]), float(p[2])))
        self.rig.append((float(rig[0]), float(rig[1]), float(rig[2]), float(rig[3])))
        return len(self.v) - 1

    def ring(self, pts, rig, index):
        return [self.point(p, rig(p, index)) for p in pts]

    def loft(self, rings, rig, start='open', end='open', start_pt=None, end_pt=None, ref=None, closed=True):
        """
        Skin a list of rings (all the same length) into a tube. rig(p, ring
        index) returns the rig tuple for a point. start and end are 'open',
        'pole' (a fan to start_pt or end_pt) or 'flat' (an n-gon with its own
        vertices, so the edge stays crisp). closed=False makes an open strip
        instead of a tube. ref is a point the surface must face away from;
        without it the island's own centre is used.
        """
        self.begin(ref)
        ids = [self.ring(r, rig, i) for i, r in enumerate(rings)]
        n = len(rings[0])
        span = n if closed else n - 1
        for a, b in zip(ids, ids[1:]):
            for k in range(span):
                k2 = (k + 1) % n
                self.f.append((a[k], a[k2], b[k2], b[k]))
        if start == 'pole':
            i = self.point(start_pt, rig(start_pt, 0))
            for k in range(span):
                self.f.append((i, ids[0][(k + 1) % n], ids[0][k]))
        elif start == 'flat':
            dup = self.ring(rings[0], rig, 0)
            self.f.append(tuple(reversed(dup)))
        last = len(rings) - 1
        if end == 'pole':
            i = self.point(end_pt, rig(end_pt, last))
            for k in range(span):
                self.f.append((i, ids[last][k], ids[last][(k + 1) % n]))
        elif end == 'flat':
            dup = self.ring(rings[last], rig, last)
            self.f.append(tuple(dup))
        self.end()

    def mirror_from(self, island_index):
        """Copy every island from island_index on to the other side of the body, swapping left and right limbs."""
        for v0, v1, f0, f1, ref in list(self.islands[island_index:]):
            base = len(self.v)
            for i in range(v0, v1):
                x, y, z = self.v[i]
                limb, w1, w2, region = self.rig[i]
                self.v.append((-x, y, z))
                self.rig.append((float(_MIRROR_LIMB[int(limb)]), w1, w2, region))
            fbase = len(self.f)
            for face in self.f[f0:f1]:
                self.f.append(tuple(base + (i - v0) for i in reversed(face)))
            mref = None if ref is None else (-ref[0], ref[1], ref[2])
            self.islands.append((base, len(self.v), fbase, len(self.f), mref))

    def _face_normal_area(self, face):
        # Newell's method: works for quads and n-gons that are not perfectly flat.
        nx = ny = nz = 0.0
        cx = cy = cz = 0.0
        m = len(face)
        for k in range(m):
            a = self.v[face[k]]
            b = self.v[face[(k + 1) % m]]
            nx += (a[1] - b[1]) * (a[2] + b[2])
            ny += (a[2] - b[2]) * (a[0] + b[0])
            nz += (a[0] - b[0]) * (a[1] + b[1])
            cx += a[0]
            cy += a[1]
            cz += a[2]
        return (nx / 2, ny / 2, nz / 2), (cx / m, cy / m, cz / m)

    def orient(self):
        """Make every island face outwards: away from its reference point, or from its own centre."""
        for v0, v1, f0, f1, ref in self.islands:
            if f1 == f0:
                continue
            if ref is None:
                count = max(1, v1 - v0)
                ref = (
                    sum(p[0] for p in self.v[v0:v1]) / count,
                    sum(p[1] for p in self.v[v0:v1]) / count,
                    sum(p[2] for p in self.v[v0:v1]) / count,
                )
            total = 0.0
            for face in self.f[f0:f1]:
                n, c = self._face_normal_area(face)
                total += dot(n, sub(c, ref))
            if total < 0:
                for i in range(f0, f1):
                    self.f[i] = tuple(reversed(self.f[i]))

    def triangles(self):
        return sum(len(face) - 2 for face in self.f)

    def bounds(self):
        xs = [p[0] for p in self.v]
        ys = [p[1] for p in self.v]
        zs = [p[2] for p in self.v]
        return (min(xs), min(ys), min(zs)), (max(xs), max(ys), max(zs))


CROWN_SPAN = 75.0 * pi / 180.0


def cap_rings(c, r, rim, n, bands, r_rim=None):
    """
    Rings of an ellipsoid cap that hangs from the top pole down to a rim whose
    depth changes around the head. rim(theta) is the polar angle of the rim in
    radians at azimuth theta (pi / 2 is the front). r_rim, if given, is the
    ellipsoid the rim ring lies on: smaller than r, the cap closes in on the
    head at its edge, the way hair does and a helmet does not. Returns (pole, rings).
    """
    rings = []
    for j in range(1, bands + 1):
        t = j / bands
        e = r_rim if (r_rim is not None and j == bands) else r
        pts = []
        for k in range(n):
            th = pi / 2 + 2 * pi * k / n
            ph = rim(th) * t
            if j < bands:
                # Pull the inner rings towards level circles, so the crown is a round dome whatever the rim does.
                ph = 0.5 * ph + 0.5 * CROWN_SPAN * t
            pts.append((c[0] + e[0] * sin(ph) * cos(th), c[1] + e[1] * cos(ph), c[2] + e[2] * sin(ph) * sin(th)))
        rings.append(pts)
    return (c[0], c[1] + r[1], c[2]), rings
