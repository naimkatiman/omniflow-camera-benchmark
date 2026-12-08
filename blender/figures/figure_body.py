"""
Builds one figure from a spec (see figure_specs.py): body, garments, hair or
headwear, shoes, the shopping bag and the staff marks. Returns the mesh and
the joint pivots the vertex shader swings the limbs about.

Proportions follow a 7.5 head adult. Numbers written as fractions are
fractions of the figure's height, so one set of sections serves every height.
"""
from math import asin, cos, pi, radians, sin, sqrt

from figure_geo import (
    ACCENT, ARM_L, BAG, BOTTOM, HAIR, LEG_L, LEG_R, NONE, SHOES, SKIN, TOP,
    Geo, add, aring, cap_rings, hring, lerp, lerp3, mul, norm, smoothstep, sub,
)

TORSO_SEGMENTS = 12
HEAD_SEGMENTS = 10
LEG_SEGMENTS = 8
ARM_SEGMENTS = 6


def _sections(female, bw, bd, bs):
    """Body cross-sections up the trunk: (height, half width, half depth, fore and aft centre)."""
    if female:
        return [
            (0.300, 0.098 * bw, 0.062 * bd, -0.003), (0.400, 0.101 * bw, 0.064 * bd, -0.004),
            (0.500, 0.103 * bw, 0.067 * bd, -0.006), (0.560, 0.094 * bw, 0.062 * bd, -0.003),
            (0.628, 0.079 * bw, 0.054 * bd, 0.002), (0.725, 0.092 * bs, 0.067 * bd, 0.007),
            (0.785, 0.096 * bs, 0.056 * bd, 0.000), (0.826, 0.087 * bs, 0.042, -0.005),
            (0.856, 0.040, 0.036, -0.003),
        ]
    return [
        (0.300, 0.094 * bw, 0.060 * bd, -0.002), (0.400, 0.096 * bw, 0.062 * bd, -0.003),
        (0.500, 0.098 * bw, 0.064 * bd, -0.005), (0.560, 0.093 * bw, 0.063 * bd, -0.002),
        (0.612, 0.090 * bw, 0.062 * bd, 0.002), (0.725, 0.106 * bs, 0.070 * bd, 0.004),
        (0.785, 0.110 * bs, 0.062 * bd, -0.002), (0.826, 0.099 * bs, 0.046, -0.006),
        (0.856, 0.046, 0.040, -0.004),
    ]


class Body:
    def __init__(self, sp):
        self.sp = sp
        self.g = Geo()
        self.H = H = sp['height']
        self.female = sp['sex'] == 'f'
        b = sp.get('build', 1.0)
        self.bw = b
        self.bd = 1 + (b - 1) * 1.3
        self.bs = 1 + (b - 1) * 0.5
        self.bl = 1 + (b - 1) * 0.8
        self.table = _sections(self.female, self.bw, self.bd, self.bs)
        self.ankle_y = 0.047 * H
        self.knee_y = 0.285 * H
        self.hip_y = 0.530 * H
        self.head_ry = H / 7.5 / 2
        self.head_rx = 0.0455 * H
        self.head_rz = 0.054 * H
        self.head_c = (0.0, H - self.head_ry, 0.008 * H)
        sx = (0.094 if self.female else 0.106) * self.bs * H
        self.shoulder = (sx, 0.812 * H, -0.004 * H)
        self._arm_chain()

    # ----- body surface queries -------------------------------------------------

    def section(self, yf):
        """Half width, half depth and centre of the trunk at height fraction yf, in metres."""
        t = self.table
        if yf <= t[0][0]:
            row = t[0]
            return row[1] * self.H, row[2] * self.H, row[3] * self.H
        for a, b in zip(t, t[1:]):
            if yf <= b[0]:
                k = (yf - a[0]) / (b[0] - a[0])
                return lerp(a[1], b[1], k) * self.H, lerp(a[2], b[2], k) * self.H, lerp(a[3], b[3], k) * self.H
        row = t[-1]
        return row[1] * self.H, row[2] * self.H, row[3] * self.H

    def front(self, x, yf, power=2.5):
        """Fore surface of the trunk at sideways offset x and height fraction yf."""
        hw, hd, zc = self.section(yf)
        k = max(0.0, 1.0 - abs(x / hw) ** power)
        return zc + hd * k ** (1.0 / power)

    def _arm_chain(self):
        H = self.H
        abduct = radians(self.sp.get('abduct', 9.0))
        bend = radians(13.0)
        s = self.shoulder
        d_upper = norm((sin(abduct), -cos(abduct), 0.0))
        d_fore = norm((sin(abduct) * 0.45, -cos(bend), sin(bend)))
        self.elbow = add(s, mul(d_upper, 0.168 * H))
        self.wrist = add(self.elbow, mul(d_fore, 0.142 * H))
        self.hand_c = add(self.wrist, mul(d_fore, 0.045 * H))
        self.hand_tip = add(self.wrist, mul(d_fore, 0.092 * H))
        self.d_upper = d_upper
        self.d_fore = d_fore

    # ----- rig helpers ------------------------------------------------------------

    def drape(self, region, grip=0.9):
        """
        Rig for cloth that hangs over the thighs (tunic, skirt, apron). Below
        the hip each half follows the leg on its side, more strongly further
        from the centre line and further down, so the cloth moves with the
        stride instead of being cut by it.
        """
        hip_y = self.hip_y
        reach = 0.10 * self.H

        def rig(p, _i):
            if p[1] >= hip_y:
                return (NONE, 0.0, 0.0, region)
            hw, _hd, _zc = self.section(p[1] / self.H)
            side = smoothstep(0.05, 0.6, abs(p[0]) / hw)
            down = min(1.0, (hip_y - p[1]) / reach)
            return (LEG_L if p[0] >= 0 else LEG_R, grip * side * down, 0.0, region)

        return rig

    @staticmethod
    def fixed(limb, w1, w2, region):
        return lambda _p, _i: (limb, w1, w2, region)

    # ----- trunk ------------------------------------------------------------------

    def torso(self):
        sp, H, g = self.sp, self.H, self.g
        top = sp['top']
        hem = top['hem']
        ease = top.get('ease', 0.004)
        flare = top.get('flare', 0.0)
        levels = [hem] + [row[0] for row in self.table if row[0] > hem + 0.045]
        rings = []
        for yf in levels:
            hw, hd, zc = self.section(yf)
            low = smoothstep(0.53, hem, yf) if hem < 0.5 else 0.0
            grow = ease * H + flare * H * low
            if yf > 0.84:
                grow = ease * H * 0.4
            rings.append(hring(0.0, yf * H, zc, hw + grow, hd + grow * 0.9, TORSO_SEGMENTS, power=top.get('power', 2.5)))
        _hw, _hd, zc = self.section(0.856)
        g.loft(rings, self.drape(TOP), end='pole', end_pt=(0.0, 0.866 * H, zc))
        self.top_levels = levels

    def pelvis(self):
        """The seat of the trousers: fills the gap between the legs under the hem of the top."""
        H, g = self.H, self.g
        rings = []
        for yf, scale in ((0.565, 0.96), (0.495, 1.0)):
            hw, hd, zc = self.section(yf)
            rings.append(hring(0.0, yf * H, zc, hw * scale, hd * scale, LEG_SEGMENTS, power=2.4))
        rings.append(hring(0.0, 0.452 * H, -0.004 * H, 0.066 * H * self.bw, 0.054 * H * self.bd, LEG_SEGMENTS))
        g.loft(list(reversed(rings)), self.fixed(NONE, 0, 0, BOTTOM), start='pole', start_pt=(0.0, 0.432 * H, -0.004 * H))

    def skirt(self, hem, region, hem_hw, hem_hd, top=0.60):
        """A long skirt from the waist to hem (height fraction), a soft A line."""
        H, g = self.H, self.g
        rings = []
        levels = [hem, lerp(hem, min(top, 0.50), 0.5)] + ([0.50] if top > 0.52 else []) + [top]
        for yf in levels:
            hw, hd, zc = self.section(yf)
            k = smoothstep(0.52, hem, yf)
            rings.append(hring(0.0, yf * H, zc * (1 - k), lerp(hw, hem_hw * H, k) + 0.004 * H, lerp(hd, hem_hd * H, k) + 0.004 * H, TORSO_SEGMENTS, power=2.3))
        g.loft(rings, self.drape(region, grip=0.85))

    # ----- legs and feet ----------------------------------------------------------

    def legs(self):
        sp, H, g, bl = self.sp, self.H, self.g, self.bl
        style = sp['bottom']
        mark = len(g.islands)
        slim = 0.9 if self.female else 1.0
        if style == 'trousers':
            rows = [
                (0.490, 0.054, 0.049 * bl, 0.055 * bl, -0.004, 0.0),
                (0.285, 0.050, 0.037 * bl * slim, 0.039 * bl * slim, 0.002, 0.5),
                (0.200, 0.048, 0.035 * bl * slim, 0.038 * bl * slim, -0.004, 1.0),
                (0.052, 0.046, 0.032 * slim, 0.037 * slim, 0.002, 1.0),
            ]
            rings = [hring(cx * H, yf * H, zc * H, rx * H, rz * H, LEG_SEGMENTS) for yf, cx, rx, rz, zc, _w in rows]
            weights = [row[5] for row in rows]
            g.loft(rings, lambda _p, i: (LEG_L, 1.0, weights[i], BOTTOM), start='pole', start_pt=(0.054 * H, 0.566 * H, -0.004 * H))
        elif style == 'bare':
            # Lower legs under a dress. They start inside the skirt, so there is no thigh to build.
            rows = [
                (0.400, 0.052, 0.040 * bl, 0.044 * bl, -0.002, 0.0),
                (0.285, 0.050, 0.031 * bl, 0.034 * bl, 0.002, 0.5),
                (0.205, 0.048, 0.031 * bl, 0.035 * bl, -0.006, 1.0),
                (0.060, 0.046, 0.020, 0.023, 0.0, 1.0),
            ]
            rings = [hring(cx * H, yf * H, zc * H, rx * H, rz * H, LEG_SEGMENTS) for yf, cx, rx, rz, zc, _w in rows]
            weights = [row[5] for row in rows]
            g.loft(rings, lambda _p, i: (LEG_L, 1.0, weights[i], SKIN))
        # style 'hidden': an ankle-length skirt covers the legs, only the shoes are built.
        self._shoe(closed_top=style != 'trousers')
        g.mirror_from(mark)

    def _shoe(self, closed_top):
        H, g = self.H, self.g
        ax = 0.046 * H
        toe_out = radians(7.0)
        length = 0.076 * H * (0.94 if self.female else 1.0)
        width = 0.028 * H * (0.93 if self.female else 1.0)
        rings = [
            hring(ax + 0.004 * H, 0.0, 0.030 * H, width, length, LEG_SEGMENTS, power=2.2, egg=0.14, yaw=toe_out),
            hring(ax + 0.004 * H, 0.027 * H, 0.029 * H, width * 0.98, length * 0.97, LEG_SEGMENTS, power=2.2, egg=0.14, yaw=toe_out),
            hring(ax, 0.056 * H, 0.004 * H, 0.025 * H, 0.036 * H, LEG_SEGMENTS, yaw=toe_out),
        ]
        g.loft(rings, self.fixed(LEG_L, 1.0, 1.0, SHOES), start='flat', end='flat' if closed_top else 'open')

    # ----- arms -------------------------------------------------------------------

    def arms(self):
        sp, H, g, bl = self.sp, self.H, self.g, self.bl
        sleeves = sp.get('sleeves', 'short')
        sleeve_region = sp.get('sleeve_region', TOP)
        mark = len(g.islands)
        s, e, w = self.shoulder, self.elbow, self.wrist
        du, df = self.d_upper, self.d_fore
        mid = norm(add(du, df))
        rs = 0.034 * H * bl
        r_elbow = 0.0265 * H * bl
        r_wrist = 0.0195 * H
        pole = add(s, (-0.004 * H, rs * 0.98, 0.0))
        deltoid = aring(add(s, mul(du, -0.52 * rs)), du, rs * 0.80, rs * 0.86, ARM_SEGMENTS)
        at_joint = aring(add(s, mul(du, 0.12 * rs)), du, rs, rs * 1.06, ARM_SEGMENTS)
        hand = aring(self.hand_c, df, 0.0125 * H, 0.024 * H, ARM_SEGMENTS)
        if sleeves == 'short':
            cuff_at = add(s, mul(du, 0.090 * H))
            cuff = aring(cuff_at, du, rs * 0.99, rs * 1.03, ARM_SEGMENTS)
            g.loft([deltoid, at_joint, cuff], self.fixed(ARM_L, 1.0, 0.0, sleeve_region), start='pole', start_pt=pole)
            inner = aring(add(s, mul(du, 0.070 * H)), du, rs * 0.82, rs * 0.86, ARM_SEGMENTS)
            rings = [inner, aring(e, mid, r_elbow, r_elbow * 1.04, ARM_SEGMENTS), aring(w, df, r_wrist, r_wrist * 1.1, ARM_SEGMENTS), hand]
            weights = [0.0, 0.5, 1.0, 1.0]
            g.loft(rings, lambda _p, i: (ARM_L, 1.0, weights[i], SKIN), end='pole', end_pt=self.hand_tip)
        else:
            cuff_at = add(w, mul(df, -0.012 * H))
            rings = [deltoid, at_joint, aring(e, mid, r_elbow * 1.08, r_elbow * 1.12, ARM_SEGMENTS), aring(cuff_at, df, r_wrist * 1.28, r_wrist * 1.36, ARM_SEGMENTS)]
            weights = [0.0, 0.0, 0.5, 1.0]
            g.loft(rings, lambda _p, i: (ARM_L, 1.0, weights[i], sleeve_region), start='pole', start_pt=pole)
            inner = aring(add(w, mul(df, -0.024 * H)), df, r_wrist, r_wrist * 1.1, ARM_SEGMENTS)
            g.loft([inner, hand], self.fixed(ARM_L, 1.0, 1.0, SKIN), end='pole', end_pt=self.hand_tip)
        g.mirror_from(mark)

    # ----- head -------------------------------------------------------------------

    def head(self, with_neck=True):
        H, g = self.H, self.g
        cx, cy, cz = self.head_c
        rings = []
        for lat in (-56.0, -22.0, 14.0, 50.0):
            a = radians(lat)
            k = cos(a)
            zc = cz
            if lat < 0:
                # The jaw narrows and sits forward of the skull.
                k *= 1.0 + 0.16 * sin(a)
                zc += -0.010 * H * sin(a)
            else:
                zc -= 0.005 * H * sin(a)
            rings.append(hring(cx, cy + self.head_ry * sin(a), zc, self.head_rx * k, self.head_rz * k, HEAD_SEGMENTS, egg=-0.05))
        skin = self.fixed(NONE, 0, 0, SKIN)
        g.loft(rings, skin, start='pole', start_pt=(cx, cy - self.head_ry, cz + 0.010 * H), end='pole', end_pt=(cx, cy + self.head_ry, cz - 0.005 * H))
        if with_neck:
            neck = [
                hring(0.0, 0.846 * H, -0.003 * H, 0.031 * H * self.bs, 0.034 * H * self.bs, 8),
                hring(0.0, 0.893 * H, 0.006 * H, 0.030 * H * self.bs, 0.034 * H * self.bs, 8),
            ]
            g.loft(neck, skin)

    def hair(self):
        sp, H, g = self.sp, self.H, self.g
        style = sp['hair']
        cx, cy, cz = self.head_c
        rx, ry, rz = self.head_rx, self.head_ry, self.head_rz
        rig = self.fixed(NONE, 0, 0, HAIR)

        def cap(delta, rim, centre=(0.0, 0.002, -0.006), tall=0.0, bands=3):
            c = (cx + centre[0] * H, cy + centre[1] * H, cz + centre[2] * H)
            r = (rx + delta * H, ry + (delta + tall) * H, rz + delta * 1.25 * H)
            pole, rings = cap_rings(c, r, rim, HEAD_SEGMENTS, bands)
            g.loft(rings, rig, start='pole', start_pt=pole)

        def rim3(front, side, back, part=0.0):
            def rim(th):
                s = sin(th)
                deg = side + (front - side) * max(s, 0.0) + (back - side) * max(-s, 0.0)
                # A side parting: the hairline sits a little lower on one side of the brow.
                deg += part * cos(th - 0.9) * max(s, 0.0)
                return radians(deg)
            return rim

        if style == 'short':
            cap(0.007, rim3(50, 86, 116, part=7))
        elif style == 'full':
            cap(0.012, rim3(56, 98, 124, part=9))
        elif style == 'long':
            cap(0.010, rim3(52, 100, 120, part=8))
            fall = [
                hring(0.0, 0.925 * H, -0.030 * H, 0.050 * H, 0.034 * H, 8),
                hring(0.0, 0.850 * H, -0.044 * H, 0.060 * H, 0.032 * H, 8),
                hring(0.0, 0.770 * H, -0.056 * H, 0.058 * H, 0.026 * H, 8, power=2.6),
            ]
            g.loft(list(reversed(fall)), rig, start='pole', start_pt=(0.0, 0.735 * H, -0.058 * H))
        elif style == 'bob':
            cap(0.013, rim3(58, 116, 128, part=8), centre=(0.0, -0.008, -0.008), tall=0.024)
        elif style == 'bun':
            cap(0.007, rim3(52, 88, 114))
            c = (0.0, cy + 0.052 * H, cz - 0.052 * H)
            r = 0.027 * H
            rings = [hring(c[0], c[1] + r * sin(radians(a)), c[2], r * cos(radians(a)), r * cos(radians(a)), 6) for a in (-35.0, 35.0)]
            g.loft(rings, rig, start='pole', start_pt=(c[0], c[1] - r, c[2]), end='pole', end_pt=(c[0], c[1] + r, c[2]))
        elif style in ('hijab', 'hijab_long'):
            long = style == 'hijab_long'
            sx = self.shoulder[0]
            hem_y = 0.742 if long else 0.772
            rings = [
                hring(0.0, cy + 0.74 * ry, cz - 0.014 * H, (rx + 0.011 * H) * 0.70, (rz + 0.012 * H) * 0.70, HEAD_SEGMENTS),
                hring(0.0, cy + 0.10 * ry, cz - 0.016 * H, rx + 0.012 * H, rz + 0.011 * H, HEAD_SEGMENTS),
                hring(0.0, cy - 0.80 * ry, cz - 0.014 * H, rx + 0.006 * H, rz + 0.003 * H, HEAD_SEGMENTS),
                hring(0.0, 0.846 * H, -0.004 * H, sx * 0.80, 0.060 * H * self.bd, HEAD_SEGMENTS, power=2.2),
                hring(0.0, hem_y * H, 0.002 * H, sx + 0.034 * H, 0.084 * H * self.bd, HEAD_SEGMENTS, power=2.3),
            ]
            if long:
                # The front of a long scarf falls to a soft point on the chest.
                rings[4] = [(p[0], p[1] - 0.045 * H * max(0.0, (p[2] / (0.084 * H))) ** 2, p[2]) for p in rings[4]]
            g.loft(rings, rig, start='pole', start_pt=(0.0, cy + ry + 0.009 * H, cz - 0.014 * H))
        elif style == 'songkok':
            cap(0.006, rim3(46, 84, 114), bands=2)
            rings = [
                hring(0.0, cy + 0.36 * ry, cz - 0.004 * H, rx * 0.985 + 0.004 * H, rz * 0.985 + 0.004 * H, HEAD_SEGMENTS, power=2.3),
                hring(0.0, cy + ry + 0.030 * H, cz - 0.004 * H, rx * 0.90, rz * 0.93, HEAD_SEGMENTS, power=2.3),
            ]
            g.loft(rings, rig, end='flat')
        elif style == 'cap':
            cap(0.011, rim3(66, 84, 104))
            # The peak: a thin closed lens over the brow.
            y = cy + (ry + 0.011 * H) * cos(radians(66)) + 0.002 * H
            z0 = cz - 0.006 * H + (rz + 0.014 * H) * sin(radians(66)) * 0.86
            outline = []
            for k in range(7):
                a = pi * k / 6
                outline.append((cos(a) * 0.047 * H, y - 0.010 * H * sin(a), z0 + sin(a) * 0.058 * H))
            g.begin(ref=(0.0, y - 0.05 * H, z0))
            top_ids = [g.point(p, rig(p, 0)) for p in outline]
            g.f.append(tuple(top_ids))
            g.end()
            g.begin(ref=(0.0, y + 0.05 * H, z0))
            low_ids = [g.point((p[0], p[1] - 0.004 * H, p[2]), rig(p, 0)) for p in outline]
            g.f.append(tuple(low_ids))
            g.end()

    # ----- things carried and worn ------------------------------------------------

    def bag(self):
        """A paper shopping bag in the hand. A loose island in region BAG, so the shader can hide it until checkout."""
        sp, H, g = self.sp, self.H, self.g
        side = sp.get('bag', 'R')
        k = H / 1.7
        hc = self.hand_c
        depth, width, tall = 0.092 * k, 0.250 * k, 0.290 * k
        top_y = hc[1] - 0.095 * k
        bx = hc[0] + 0.012 * k
        bz = hc[2] + 0.006 * k
        rig = self.fixed(ARM_L, 1.0, 1.0, BAG)
        mark = len(g.islands)

        def corners(y, sx, sz):
            return [(bx - depth / 2 * sx, y, bz - width / 2 * sz), (bx + depth / 2 * sx, y, bz - width / 2 * sz),
                    (bx + depth / 2 * sx, y, bz + width / 2 * sz), (bx - depth / 2 * sx, y, bz + width / 2 * sz)]

        low = corners(top_y - tall, 0.86, 0.90)
        high = corners(top_y, 1.0, 1.0)
        centre = (bx, top_y - tall / 2, bz)
        g.begin(ref=centre)
        for k4 in range(4):
            k5 = (k4 + 1) % 4
            ids = [g.point(p, rig(p, 0)) for p in (low[k4], low[k5], high[k5], high[k4])]
            g.f.append(tuple(ids))
        g.f.append(tuple(g.point(p, rig(p, 0)) for p in low))
        g.f.append(tuple(g.point(p, rig(p, 0)) for p in high))
        g.end()
        # Two cord handles that meet in the hand.
        for sz in (-1.0, 1.0):
            foot = (bx, top_y, bz + sz * width * 0.24)
            grip = (hc[0] + 0.004 * k, hc[1] - 0.004 * k, hc[2] + sz * 0.012 * k)
            r = 0.0045 * k
            a = [(foot[0] + r * cos(t), foot[1], foot[2] + r * sin(t)) for t in (0.0, 2.094, 4.189)]
            b = [(grip[0] + r * cos(t), grip[1], grip[2] + r * sin(t)) for t in (0.0, 2.094, 4.189)]
            g.loft([a, b], rig)
        if side == 'R':
            # Built on the left hand, then moved across.
            for v0, v1, f0, f1, ref in g.islands[mark:]:
                for i in range(v0, v1):
                    x, y, z = g.v[i]
                    g.v[i] = (-x, y, z)
                    limb, w1, w2, region = g.rig[i]
                    g.rig[i] = (4.0, w1, w2, region)
                for i in range(f0, f1):
                    g.f[i] = tuple(reversed(g.f[i]))
            g.islands[mark:] = [(v0, v1, f0, f1, None if ref is None else (-ref[0], ref[1], ref[2])) for v0, v1, f0, f1, ref in g.islands[mark:]]

    def lanyard(self):
        """Staff mark: a ribbon round the neck with a badge on the chest. Lies just proud of the top."""
        H, g = self.H, self.g
        lift = 0.0075 * H + self.sp['top'].get('ease', 0.004) * H
        rig = self.fixed(NONE, 0, 0, ACCENT)
        half = 0.0085 * H
        path = [(0.036, 0.842), (0.026, 0.775), (0.0, 0.690)]
        for side in (1.0, -1.0):
            left, right = [], []
            for xf, yf in path:
                x = side * xf * H
                for edge, bucket in ((-half, left), (half, right)):
                    px = x + edge
                    bucket.append((px, yf * H, self.front(px, yf) + lift))
            g.begin(ref=(0.0, 0.76 * H, -0.2 * H))
            ids_l = [g.point(p, rig(p, 0)) for p in left]
            ids_r = [g.point(p, rig(p, 0)) for p in right]
            for k in range(len(path) - 1):
                g.f.append((ids_l[k], ids_r[k], ids_r[k + 1], ids_l[k + 1]))
            g.end()
        bw, bh, by = 0.021 * H, 0.050 * H, 0.668
        quad = [(-bw, by * H + bh / 2), (bw, by * H + bh / 2), (bw, by * H - bh / 2), (-bw, by * H - bh / 2)]
        g.begin(ref=(0.0, by * H, -0.2 * H))
        ids = [g.point((x, y, self.front(x, y / H) + lift * 1.5), rig(None, 0)) for x, y in quad]
        g.f.append(tuple(ids))
        g.end()

    def apron(self, top=0.605, hem=0.385):
        """Staff mark: a short waist apron, a flat panel that squares off the hips in silhouette."""
        H, g = self.H, self.g
        rig = self.drape(ACCENT, grip=0.8)
        lift = 0.013 * H + self.sp['top'].get('ease', 0.004) * H
        rings = []
        for yf in (top, 0.52, 0.45, hem):
            hw, hd, zc = self.section(yf)
            low = smoothstep(0.56, hem, yf)
            hw += lift + 0.012 * H * low
            hd += lift + 0.010 * H * low
            pts = []
            for k in range(9):
                a = radians(4 + 172 * k / 8)
                px = cos(a)
                pz = sin(a)
                pts.append((hw * (abs(px) ** 0.8) * (1 if px >= 0 else -1), yf * H, zc + hd * (abs(pz) ** 0.8)))
            rings.append(pts)
        g.loft(rings, rig, closed=False, ref=(0.0, 0.5 * H, -0.3 * H))

    # ----- assembly ---------------------------------------------------------------

    def build(self):
        sp = self.sp
        self.torso()
        bottom = sp['bottom']
        if bottom == 'trousers':
            self.pelvis()
        elif bottom == 'hidden':
            self.skirt(sp.get('skirt_hem', 0.058), BOTTOM, sp.get('skirt_hw', 0.098), sp.get('skirt_hd', 0.074), top=0.36)
        self.legs()
        self.arms()
        self.head(with_neck=sp['hair'] not in ('hijab', 'hijab_long'))
        self.hair()
        if sp.get('lanyard'):
            self.lanyard()
        if sp.get('apron'):
            self.apron()
        if sp.get('bag'):
            self.bag()
        self.g.orient()
        return self.g

    def pivots(self):
        """Joint centres as [height, fore and aft] pairs, and the gait numbers the shader needs."""
        sp, H = self.sp, self.H
        leg = self.hip_y - self.ankle_y
        half_step = 0.5 * sp.get('step', 0.36) * H
        return {
            'hip': [self.hip_y, 0.0],
            'knee': [self.knee_y, 0.0],
            'ankle': [self.ankle_y, 0.0],
            'shoulder': [self.shoulder[1], self.shoulder[2]],
            'elbow': [self.elbow[1], self.elbow[2]],
            'hand': [self.hand_c[1], self.hand_c[2]],
            'halfStep': half_step,
            'kneeFlex': sp.get('knee_flex', 0.95),
            'armSwing': sp.get('arm_swing', 0.42),
            'maxHipAngle': asin(min(0.95, half_step * 1.09 / leg)),
            'legLength': leg,
            'bagSide': 1.0 if sp.get('bag', 'R') == 'L' else -1.0,
            'shoulderWidth': 2 * (self.shoulder[0] + 0.034 * H * self.bl),
            'footprint': sqrt((0.05 * H) ** 2 + (0.075 * H) ** 2),
        }


def build_figure(sp):
    body = Body(sp)
    geo = body.build()
    return geo, body.pivots()


__all__ = ['build_figure', 'lerp3', 'sub']
