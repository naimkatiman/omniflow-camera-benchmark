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
    Geo, add, aring, cap_rings, cross, dot, hring, lerp, lerp3, mul, norm, smoothstep, sub,
)

# Round enough that no flat face shows on a head or a shoulder at the closest shot (a figure about 250 px tall).
TORSO_SEGMENTS = 12
HEAD_SEGMENTS = 12
LEG_SEGMENTS = 8
ARM_SEGMENTS = 8
NECK_SEGMENTS = 8
HAND_SEGMENTS = 6
HEM_HANG = 0.007
# The face is one flat plane from brow to chin, set this share of the head's depth forward of its centre and leaning
# back by this slope, so it takes the light from above as one value and the cheeks beside it as another. It carries
# no features: no eyes, nose or mouth.
FACE_FORWARD = 0.90
FACE_SLOPE = 0.12
# The arms hang as close to the body as the clothes allow: the least angle out from the side, in degrees, at which
# the hand clears the cloth beside it by HAND_CLEAR of the height.
ABDUCT_MIN, ABDUCT_MAX, HAND_CLEAR = 6.0, 14.0, 0.010


def _sections(female, bw, bd, bs):
    """Body cross-sections up the trunk: (height, half width, half depth, fore and aft centre)."""
    if female:
        return [
            (0.300, 0.101 * bw, 0.062 * bd, -0.003), (0.400, 0.105 * bw, 0.064 * bd, -0.004),
            (0.500, 0.108 * bw, 0.067 * bd, -0.006), (0.560, 0.097 * bw, 0.062 * bd, -0.003),
            (0.628, 0.079 * bw, 0.054 * bd, 0.002), (0.725, 0.090 * bs, 0.066 * bd, 0.007),
            (0.770, 0.089 * bs, 0.058 * bd, 0.002), (0.812, 0.100 * bs, 0.050, -0.004),
            (0.840, 0.082 * bs, 0.040, -0.005), (0.858, 0.040, 0.036, -0.003),
        ]
    # The hips are a little wider than the thighs, so the legs come out from under the trunk. At 0.812 the
    # trunk ends in the middle of the shoulder ball: the two cross steeply, along a line that reads as the
    # seam of a set-in sleeve. Surfaces that nearly coincide there show as notches.
    return [
        (0.300, 0.097 * bw, 0.060 * bd, -0.002), (0.400, 0.100 * bw, 0.062 * bd, -0.003),
        (0.500, 0.103 * bw, 0.064 * bd, -0.005), (0.560, 0.096 * bw, 0.063 * bd, -0.002),
        (0.612, 0.090 * bw, 0.062 * bd, 0.002), (0.725, 0.104 * bs, 0.070 * bd, 0.004),
        (0.770, 0.102 * bs, 0.066 * bd, 0.001), (0.812, 0.112 * bs, 0.054, -0.004),
        (0.840, 0.093 * bs, 0.043, -0.006), (0.858, 0.046, 0.040, -0.004),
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
        # The centre of the shoulder ball, a little below the shoulder line, so the top of the ball meets the
        # slope that comes down from the neck.
        self.shoulder = (sx, 0.797 * H, -0.004 * H)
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

    def outer(self, yf):
        """Half width of whatever is worn at height fraction yf, as a fraction of the height: what a hanging hand must clear."""
        sp = self.sp
        top = sp['top']
        hem = top['hem']
        hw = self.section(yf)[0] / self.H
        if yf >= hem:
            low = smoothstep(0.53, hem, yf) if hem < 0.5 else 0.0
            return hw + top.get('ease', 0.004) + top.get('flare', 0.0) * low + (HEM_HANG if yf - hem < 0.03 else 0.0)
        skirt = self.skirt_spec()
        if skirt and yf >= skirt['hem']:
            return lerp(hw, skirt['hw'], smoothstep(0.52, skirt['hem'], yf)) + 0.004
        return 0.052 + 0.049 * self.bl

    def skirt_spec(self):
        """The skirt this figure wears, if any: hem and top as height fractions, half width and half depth at the hem."""
        sp = self.sp
        if sp.get('skirt'):
            return sp['skirt']
        if sp['bottom'] == 'hidden':
            return {'hem': sp.get('skirt_hem', 0.058), 'hw': sp.get('skirt_hw', 0.098), 'hd': sp.get('skirt_hd', 0.074), 'top': 0.36}
        return None

    def _arm_chain(self):
        H = self.H
        bend = radians(9.0)
        s = self.shoulder
        degrees = self.sp.get('abduct')
        steps = [degrees] if degrees is not None else [ABDUCT_MIN + 0.5 * k for k in range(int((ABDUCT_MAX - ABDUCT_MIN) * 2) + 1)]
        for degrees in steps:
            abduct = radians(degrees)
            d_upper = norm((sin(abduct), -cos(abduct), 0.0))
            d_fore = norm((sin(abduct) * 0.45, -cos(bend), sin(bend)))
            elbow = add(s, mul(d_upper, 0.168 * H))
            wrist = add(elbow, mul(d_fore, 0.142 * H))
            hand_c = add(wrist, mul(d_fore, 0.040 * H))
            # The side of the hand that faces the thigh, against the cloth at that height and at the hem above it.
            inner = hand_c[0] / H - 0.012
            if inner - max(self.outer(hand_c[1] / H), self.outer(wrist[1] / H)) >= HAND_CLEAR:
                break
        self.abduct_deg = degrees
        self.elbow = elbow
        self.wrist = wrist
        self.hand_c = hand_c
        self.hand_tip = add(wrist, mul(d_fore, 0.078 * H))
        self.d_upper = d_upper
        self.d_fore = d_fore

    # ----- rig helpers ------------------------------------------------------------

    def drape(self, region, grip=1.0):
        """
        Rig for cloth that hangs over the thighs (tunic, skirt, apron). Below
        the hip each half follows the leg on its side, more strongly further
        from the centre line and further down, so the cloth moves with the
        stride instead of being cut by it.
        """
        hip_y = self.hip_y
        reach = 0.07 * self.H

        def rig(p, _i):
            if p[1] >= hip_y:
                return (NONE, 0.0, 0.0, region)
            hw, _hd, _zc = self.section(p[1] / self.H)
            # Only a narrow strip down the middle is shared between the legs: there the cloth is pulled taut
            # from the forward thigh to the rear one. A wider strip lets the inner thighs push through it.
            side = smoothstep(0.0, 0.3, abs(p[0]) / hw)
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
        # A scarf covers the neck and the top of the shoulders, so the trunk can stop below it.
        scarf = sp['hair'] in ('hijab', 'hijab_long')
        top_row = 0.840 if scarf else 0.858
        levels = [hem] + [row[0] for row in self.table if hem + 0.075 < row[0] <= top_row]
        rings = []
        for yf in levels:
            hw, hd, zc = self.section(yf)
            low = smoothstep(0.53, hem, yf) if hem < 0.5 else 0.0
            grow = ease * H + flare * H * low
            if yf == hem:
                # The hem hangs clear of what is under it. Two surfaces that nearly touch show as a ragged edge.
                grow += HEM_HANG * H
            if yf > 0.85:
                grow = ease * H * 0.4
            rings.append(hring(0.0, yf * H, zc, hw + grow, hd + grow * 0.9, TORSO_SEGMENTS, power=top.get('power', 2.5), phase=0.5))
        _hw, _hd, zc = self.section(top_row)
        g.loft(rings, self.drape(TOP), end='pole', end_pt=(0.0, (top_row + 0.010) * H, zc))

    def pelvis(self):
        """The seat of the trousers: fills the gap between the legs under the hem of the top."""
        H, g = self.H, self.g
        # Wider than the thighs at the hip and inside them at the crotch, so the two cross steeply: one clean
        # crease at the top of each leg instead of two skins fighting for the same place. Its front stands
        # upright and ends in a flat cut, so the strip that shows between the thighs is lit like the trouser
        # fronts beside it. A rounded underside there turns away from the light and reads as a black gap.
        rings = []
        hw, hd, zc = self.section(0.565)
        # phase 0.5: a flat facet faces forward between the thighs, instead of a ridge with one side in shade.
        rings.append(hring(0.0, 0.565 * H, zc, hw * 0.95, hd * 0.95, LEG_SEGMENTS, power=2.4, phase=0.5))
        hw, hd, zc = self.section(0.500)
        rings.append(hring(0.0, 0.500 * H, -0.004 * H, hw + 0.002 * H, 0.054 * H * self.bd, LEG_SEGMENTS, power=2.4, phase=0.5))
        # It stops just under the hem of the shortest shirt: lower, it hangs between the thighs like a flap.
        rings.append(hring(0.0, 0.474 * H, -0.004 * H, 0.090 * H * self.bl, 0.053 * H * self.bd, LEG_SEGMENTS, power=2.4, phase=0.5))
        g.loft(list(reversed(rings)), self.fixed(NONE, 0, 0, BOTTOM), start='flat')

    def skirt(self, hem, region, hem_hw, hem_hd, top=0.60):
        """A long skirt from the waist to hem (height fraction), a soft A line."""
        H, g = self.H, self.g
        rings = []
        levels = [hem, lerp(hem, min(top, 0.50), 0.5)] + ([0.50] if top > 0.52 else []) + [top]
        for yf in levels:
            hw, hd, zc = self.section(yf)
            k = smoothstep(0.52, hem, yf)
            rings.append(hring(0.0, yf * H, zc * (1 - k), lerp(hw, hem_hw * H, k) + 0.004 * H, lerp(hd, hem_hd * H, k) + 0.004 * H, TORSO_SEGMENTS, power=2.3, phase=0.5))
        g.loft(rings, self.drape(region, grip=0.85))

    # ----- legs and feet ----------------------------------------------------------

    def legs(self):
        sp, H, g, bl = self.sp, self.H, self.g, self.bl
        style = sp['bottom']
        mark = len(g.islands)
        slim = 0.9 if self.female else 1.0
        if style == 'trousers':
            rows = [
                # Shallow at the top: a lifted thigh turns its upper front edge forwards, into the cloth over the hip.
                (0.490, 0.052, 0.046 * bl, 0.049 * bl, -0.004, 0.0),
                (0.285, 0.050, 0.040 * bl * slim, 0.042 * bl * slim, 0.002, 0.5),
                (0.200, 0.048, 0.038 * bl * slim, 0.041 * bl * slim, -0.004, 1.0),
                (0.052, 0.046, 0.035 * slim, 0.040 * slim, 0.002, 1.0),
            ]
            rings = [hring(cx * H, yf * H, zc * H, rx * H, rz * H, LEG_SEGMENTS) for yf, cx, rx, rz, zc, _w in rows]
            weights = [row[5] for row in rows]
            g.loft(rings, lambda _p, i: (LEG_L, 1.0, weights[i], BOTTOM), start='pole', start_pt=(0.052 * H, 0.566 * H, -0.004 * H))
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
        # A slighter arm on the narrower trunk: the same ball on it stands out like a puffed sleeve.
        rs = (0.027 if self.female else 0.031) * H * bl
        r_elbow = (0.0230 if self.female else 0.0255) * H * bl
        r_wrist = 0.0155 * H
        # The top of the arm is half a ball about the joint: it turns inside the trunk when the arm swings.
        pole = add(s, mul(du, -0.86 * rs))
        deltoid = aring(add(s, mul(du, -0.58 * rs)), du, rs * 0.76, rs * 0.80, ARM_SEGMENTS)
        at_joint = aring(add(s, mul(du, 0.10 * rs)), du, rs, rs * 1.04, ARM_SEGMENTS)
        if sleeves == 'short':
            cuff_at = add(s, mul(du, 0.090 * H))
            cuff = aring(cuff_at, du, rs * 0.99, rs * 1.03, ARM_SEGMENTS)
            g.loft([deltoid, at_joint, cuff], self.fixed(ARM_L, 1.0, 0.0, sleeve_region), start='pole', start_pt=pole)
            inner = aring(add(s, mul(du, 0.070 * H)), du, rs * 0.82, rs * 0.86, ARM_SEGMENTS)
            rings = [inner, aring(e, mid, r_elbow, r_elbow * 1.04, ARM_SEGMENTS), aring(w, df, r_wrist, r_wrist * 1.1, ARM_SEGMENTS)]
            weights = [0.0, 0.5, 1.0]
            g.loft(rings, lambda _p, i: (ARM_L, 1.0, weights[i], SKIN))
            self._hand(-0.008, r_wrist * 0.9)
        else:
            cuff_at = add(w, mul(df, -0.012 * H))
            rings = [deltoid, at_joint, aring(e, mid, r_elbow * 1.08, r_elbow * 1.12, ARM_SEGMENTS), aring(cuff_at, df, r_wrist * 1.42, r_wrist * 1.50, ARM_SEGMENTS)]
            weights = [0.0, 0.0, 0.5, 1.0]
            g.loft(rings, lambda _p, i: (ARM_L, 1.0, weights[i], sleeve_region), start='pole', start_pt=pole)
            self._hand(-0.024, r_wrist)
        g.mirror_from(mark)

    def _hand(self, start, r_wrist):
        """
        The left hand, hanging with the palm towards the thigh: a wrist, a flat palm, the fingers as one block
        that curls in a little at the tips, and a thumb along the front edge. No single fingers: at the nearest
        camera a hand is a dozen pixels, and what has to read is palm, fingers and thumb. start is where the
        wrist begins, as a height fraction along the forearm from the wrist joint (negative is up the sleeve).
        """
        H, g, w = self.H, self.g, self.wrist
        axis = norm(self.d_fore)
        fore = norm(sub((0.0, 0.0, 1.0), mul(axis, dot((0.0, 0.0, 1.0), axis))))
        out = cross(fore, axis)

        def at(along, inward=0.0, forward=0.0):
            return add(w, add(mul(axis, along * H), add(mul(out, -inward * H), mul(fore, forward * H))))

        curl = norm(add(axis, mul(out, -0.4)))
        # Broad and blunt: a hand that tapers reads as a blade. The fingers end square.
        rings = [
            aring(at(start), axis, r_wrist, r_wrist * 1.1, HAND_SEGMENTS),
            aring(at(0.022), axis, 0.0125 * H, 0.0245 * H, HAND_SEGMENTS),
            aring(at(0.050, 0.001), axis, 0.0120 * H, 0.0245 * H, HAND_SEGMENTS, power=2.6),
            aring(at(0.078, 0.010, 0.002), curl, 0.0105 * H, 0.0215 * H, HAND_SEGMENTS, power=2.6),
        ]
        rig = self.fixed(ARM_L, 1.0, 1.0, SKIN)
        g.loft(rings, rig, end='flat')
        # The thumb leaves the palm at its front edge and stands off it, pointing forward and down.
        d = norm(add(mul(axis, 0.62), add(mul(fore, 0.76), mul(out, -0.18))))
        base = at(0.018, 0.002, 0.019)
        thumb = [aring(base, d, 0.0082 * H, 0.0090 * H, 4), aring(add(base, mul(d, 0.022 * H)), d, 0.0072 * H, 0.0078 * H, 4)]
        g.loft(thumb, rig, end='pole', end_pt=add(base, mul(d, 0.034 * H)))

    # ----- head -------------------------------------------------------------------

    def head(self, with_neck=True):
        H, g = self.H, self.g
        cx, cy, cz = self.head_c
        rings = []
        for lat in (-60.0, -32.0, -4.0, 24.0, 52.0):
            a = radians(lat)
            k = cos(a)
            zc = cz
            narrow = 1.0
            if lat < 0:
                # The jaw sits forward of the skull and narrows to the chin, more from side to side than front to back.
                k *= 1.0 + 0.16 * sin(a)
                narrow = 1.0 + 0.22 * sin(a)
                zc += -0.012 * H * sin(a)
            else:
                zc -= 0.005 * H * sin(a)
            y = cy + self.head_ry * sin(a)
            ring = hring(cx, y, zc, self.head_rx * k * narrow, self.head_rz * k, HEAD_SEGMENTS, egg=-0.05)
            if -40.0 < lat < 30.0:
                # The face: the three points at the front are put on one plane, so it meets the cheeks beside it
                # along an edge the light can turn on.
                plane = cz + FACE_FORWARD * self.head_rz - FACE_SLOPE * (y - cy)
                for i in (HEAD_SEGMENTS - 1, 0, 1):
                    ring[i] = (ring[i][0], y, plane)
            rings.append(ring)
        # The head turns and nods as one piece (upper weight 1); the neck follows from nothing at its base.
        skin = self.fixed(NONE, 1.0, 0, SKIN)
        # No crown: every figure wears hair, a hat or a scarf over it.
        g.loft(rings, skin, start='pole', start_pt=(cx, cy - self.head_ry, cz + 0.010 * H))
        if with_neck:
            neck = [
                hring(0.0, 0.846 * H, -0.003 * H, 0.031 * H * self.bs, 0.034 * H * self.bs, NECK_SEGMENTS),
                hring(0.0, 0.893 * H, 0.006 * H, 0.030 * H * self.bs, 0.034 * H * self.bs, NECK_SEGMENTS),
            ]
            g.loft(neck, lambda _p, i: (NONE, float(i), 0.0, SKIN))

    def hair(self):
        sp, H, g = self.sp, self.H, self.g
        style = sp['hair']
        cx, cy, cz = self.head_c
        rx, ry, rz = self.head_rx, self.head_ry, self.head_rz
        rig = self.fixed(NONE, 1.0, 0, HAIR)

        def hanging(low, high):
            """Rig for hair or cloth that hangs from the head: it follows the head at `high` and stays on the body at `low`."""
            return lambda p, _i: (NONE, smoothstep(low * H, high * H, p[1]), 0.0, HAIR)

        def cap(delta, rim, centre=(0.0, 0.002, -0.006), tall=0.0, bands=3, tuck=0.3):
            """
            A cap of hair. delta is how far it stands off the head; tuck is the share of that left at the
            hairline, so the hair has its body over the crown and closes in on the head at its edge.
            """
            c = (cx + centre[0] * H, cy + centre[1] * H, cz + centre[2] * H)
            # Close to the head at the sides, fuller on top and behind: hair, not a helmet.
            r = (rx + delta * 0.75 * H, ry + (delta + tall) * H, rz + delta * 1.25 * H)
            edge = (rx + delta * tuck * 0.75 * H, ry + (delta * tuck + tall) * H, rz + delta * tuck * 1.25 * H)
            pole, rings = cap_rings(c, r, rim, HEAD_SEGMENTS, bands, r_rim=edge)
            # Over the brow the hair lies on the face plane, not on the ball the head would be without it:
            # otherwise the fringe stands off the forehead like the brim of a helmet.
            for ring, lip in zip(rings[-2:], (0.012, 0.004)):
                for i, q in enumerate(ring):
                    plane = cz + FACE_FORWARD * rz - FACE_SLOPE * (q[1] - cy) + lip * H
                    if q[2] > plane:
                        ring[i] = (q[0], q[1], plane)
            g.loft(rings, rig, start='pole', start_pt=pole)

        def hairline(front, temple, cheek, ear, behind, low, nape, part=0.0):
            """
            The hairline as degrees down from the crown, at the seven places a twelve-sided cap has a point
            between the middle of the brow and the nape. part lowers it over one temple and raises it over the
            other: hair that falls to one side.
            """
            table = (front, temple, cheek, ear, behind, low, nape)
            sweep = (0.0, 1.0, 0.6, 0.0, 0.0, 0.0, 0.0)

            def rim(th):
                k = int(round((th - pi / 2) / (pi / 6))) % 12
                d = min(k, 12 - k)
                # Points 1 to 5 are on the figure's right.
                return radians(table[d] + (part if k < 6 else -part) * sweep[d])
            return rim

        if style == 'short':
            cap(0.013, hairline(58, 60, 74, 88, 100, 110, 114, part=6), tall=0.003)
        elif style == 'full':
            cap(0.019, hairline(64, 66, 80, 95, 106, 118, 122, part=-7), tall=0.004, tuck=0.4)
        elif style == 'fringe':
            # Cut straight across the brow and worn forward.
            cap(0.016, hairline(72, 70, 80, 92, 103, 113, 118, part=3), centre=(0.0, 0.002, -0.002), tall=0.002, tuck=0.45)
        elif style == 'crop':
            # Very short and going back at the temples.
            cap(0.007, hairline(60, 60, 72, 87, 98, 107, 110), tuck=0.5)
        elif style == 'long':
            cap(0.014, hairline(58, 64, 84, 100, 112, 122, 124, part=6), tall=0.002)
            fall = [
                hring(0.0, 0.925 * H, -0.030 * H, 0.050 * H, 0.034 * H, 8),
                hring(0.0, 0.850 * H, -0.044 * H, 0.060 * H, 0.032 * H, 8),
                hring(0.0, 0.770 * H, -0.056 * H, 0.058 * H, 0.026 * H, 8, power=2.6),
            ]
            g.loft(list(reversed(fall)), hanging(0.745, 0.935), start='pole', start_pt=(0.0, 0.735 * H, -0.058 * H))
        elif style == 'bob':
            # Centre lowered and height raised by the same amount: the crown stays put, the sides reach the jaw
            # and turn in under it.
            cap(0.015, hairline(63, 70, 102, 113, 118, 124, 126, part=-6), centre=(0.0, -0.020, -0.008), tall=0.020, tuck=0.55)
        elif style in ('bun', 'ponytail'):
            cap(0.012, hairline(57, 60, 76, 92, 104, 115, 119, part=5))
            if style == 'bun':
                c = (0.0, cy + 0.052 * H, cz - 0.052 * H)
                r = 0.027 * H
                rings = [hring(c[0], c[1] + r * sin(radians(a)), c[2], r * cos(radians(a)), r * cos(radians(a)), 6) for a in (-35.0, 35.0)]
                g.loft(rings, rig, start='pole', start_pt=(c[0], c[1] - r, c[2]), end='pole', end_pt=(c[0], c[1] + r, c[2]))
            else:
                # Tied high at the back: it stands off the head, then hangs to the shoulders.
                tail = [
                    aring((0.0, cy + 0.040 * H, cz - 0.060 * H), (0.0, -0.45, -1.0), 0.021 * H, 0.022 * H, 5),
                    aring((0.0, cy - 0.015 * H, cz - 0.090 * H), (0.0, -1.0, -0.12), 0.025 * H, 0.025 * H, 5),
                    aring((0.0, cy - 0.075 * H, cz - 0.086 * H), (0.0, -1.0, 0.1), 0.019 * H, 0.019 * H, 5),
                ]
                g.loft(tail, rig, start='pole', start_pt=(0.0, cy + 0.050 * H, cz - 0.046 * H), end='pole', end_pt=(0.0, cy - 0.100 * H, cz - 0.080 * H))
        elif style in ('hijab', 'hijab_long'):
            # The scarf is a shell set back from the face: where the head pushes through it is the face opening,
            # a clean oval with no edge to model. It covers the brow and wraps under the chin.
            rings = [
                hring(0.0, cy + 0.74 * ry, cz - 0.014 * H, (rx + 0.011 * H) * 0.72, (rz + 0.012 * H) * 0.78, HEAD_SEGMENTS),
                hring(0.0, cy + 0.10 * ry, cz - 0.019 * H, rx + 0.012 * H, rz + 0.004 * H, HEAD_SEGMENTS),
                hring(0.0, cy - 0.80 * ry, cz - 0.017 * H, rx + 0.006 * H, rz + 0.004 * H, HEAD_SEGMENTS),
            ]
            if style == 'hijab':
                # Worn round: it rests on the shoulders and falls in a soft curve over the chest and back.
                sx = self.shoulder[0]
                rings.append(hring(0.0, 0.856 * H, -0.004 * H, 0.064 * H, 0.060 * H * self.bd, HEAD_SEGMENTS, power=2.2))
                depth = 0.086 * H * self.bd
                hem = hring(0.0, 0.800 * H, 0.000, sx * 0.94, depth, HEAD_SEGMENTS, power=2.1)
                rings.append([(p[0], p[1] - 0.030 * H * abs(p[2] / depth) ** 2, p[2]) for p in hem])
            else:
                # Pinned under the chin and falling to a point on the chest, with the shoulders left free.
                rings.append(hring(0.0, 0.856 * H, -0.004 * H, 0.060 * H, 0.060 * H * self.bd, HEAD_SEGMENTS, power=2.2))
                depth = 0.088 * H * self.bd
                hem = hring(0.0, 0.790 * H, 0.000, 0.078 * H, depth, HEAD_SEGMENTS, power=2.2)
                rings.append([(p[0], p[1] - 0.070 * H * max(0.0, p[2] / depth) ** 2, p[2]) for p in hem])
            # The part round the head turns with it; what lies on the shoulders stays there.
            g.loft(rings, hanging(0.852, 0.880), start='pole', start_pt=(0.0, cy + ry + 0.009 * H, cz - 0.014 * H))
        elif style == 'songkok':
            cap(0.006, hairline(46, 50, 68, 84, 96, 108, 114), bands=2, tuck=0.6)
            rings = [
                hring(0.0, cy + 0.36 * ry, cz - 0.004 * H, rx * 0.985 + 0.004 * H, rz * 0.985 + 0.004 * H, HEAD_SEGMENTS, power=2.3),
                hring(0.0, cy + ry + 0.030 * H, cz - 0.004 * H, rx * 0.90, rz * 0.93, HEAD_SEGMENTS, power=2.3),
            ]
            g.loft(rings, rig, end='flat')
        elif style == 'cap':
            cap(0.011, hairline(66, 70, 78, 84, 92, 100, 104), tuck=0.7)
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
        half = 0.0062 * H
        path = [(0.036, 0.842), (0.026, 0.775), (0.0, 0.700)]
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
        bw, bh, by = 0.019 * H, 0.044 * H, 0.676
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
        for yf in (top, 0.49, hem):
            hw, hd, zc = self.section(yf)
            low = smoothstep(0.56, hem, yf)
            # Tied close at the waist, hanging clear of the thighs below: from the side a wedge, not a board.
            off = lift * (0.45 if yf == top else 1.0)
            hw += off + 0.012 * H * low
            hd += off + 0.010 * H * low
            pts = []
            # An even number of points: none on the centre line, where the two legs would pull it both ways.
            for k in range(8):
                a = radians(32 + 116 * k / 7)
                px = cos(a)
                pz = sin(a)
                pts.append((hw * (abs(px) ** 0.8) * (1 if px >= 0 else -1), yf * H, zc + hd * (abs(pz) ** 0.8)))
            rings.append(pts)
        g.loft(rings, rig, closed=False, ref=(0.0, 0.5 * H, -0.3 * H))

    def band(self, top, low, region, lift=0.012):
        """Staff mark: a band of cloth right round the body between two height fractions, so the mark shows from behind too."""
        H, g = self.H, self.g
        off = lift * H + self.sp['top'].get('ease', 0.004) * H
        rings = []
        for yf in (low, top):
            hw, hd, zc = self.section(yf)
            rings.append(hring(0.0, yf * H, zc, hw + off, hd + off, TORSO_SEGMENTS, power=self.sp['top'].get('power', 2.5), phase=0.5))
        g.loft(rings, self.drape(region))

    def backpack(self):
        """
        A small pack on the back with a strap over each shoulder. It takes the tone of the trousers, which the
        palette always sets against the top, so it shows from every side without a tone of its own.
        """
        H, g = self.H, self.g
        rig = self.fixed(NONE, 0, 0, BOTTOM)
        rings = []
        for yf, rx, rz in ((0.580, 0.058, 0.026), (0.615, 0.074, 0.040), (0.765, 0.070, 0.038), (0.805, 0.052, 0.024)):
            _hw, hd, zc = self.section(yf)
            # Each ring leans on the back at its own height and is sunk a little into it.
            rings.append(hring(0.0, yf * H, zc - hd - (rz - 0.010) * H, rx * H, rz * H, 6, power=3.2, phase=0.5))
        g.loft(rings, rig, start='flat', end='flat')
        lift = 0.006 * H + self.sp['top'].get('ease', 0.004) * H
        half = 0.011 * H
        for side in (1.0, -1.0):
            left, right = [], []
            for xf, yf in ((0.052, 0.842), (0.062, 0.790), (0.074, 0.715)):
                x = side * xf * H
                for edge, bucket in ((-half, left), (half, right)):
                    px = x + edge
                    bucket.append((px, yf * H, self.front(px, yf) + lift))
            g.begin(ref=(0.0, 0.76 * H, -0.2 * H))
            ids_l = [g.point(p, rig(p, 0)) for p in left]
            ids_r = [g.point(p, rig(p, 0)) for p in right]
            for k in range(2):
                g.f.append((ids_l[k], ids_r[k], ids_r[k + 1], ids_l[k + 1]))
            g.end()

    # ----- assembly ---------------------------------------------------------------

    def build(self):
        sp = self.sp
        self.torso()
        bottom = sp['bottom']
        skirt = self.skirt_spec()
        if bottom == 'trousers' and sp['top']['hem'] > 0.46:
            # Under a tunic the seat is never seen, and the cloth swinging back with the rear leg would show it.
            self.pelvis()
        elif skirt:
            self.skirt(skirt['hem'], BOTTOM, skirt['hw'], skirt['hd'], top=skirt['top'])
        self.legs()
        self.arms()
        self.head(with_neck=sp['hair'] not in ('hijab', 'hijab_long'))
        self.hair()
        if sp.get('lanyard'):
            self.lanyard()
        if sp.get('apron'):
            self.apron()
        for top, low in sp.get('bands', ()):
            self.band(top, low, ACCENT)
        if sp.get('backpack'):
            self.backpack()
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
            # Where the head turns and nods: the middle of the neck.
            'neck': [0.868 * H, 0.002 * H],
            'halfStep': half_step,
            'kneeFlex': sp.get('knee_flex', 0.95),
            'armSwing': sp.get('arm_swing', 0.42),
            'maxHipAngle': asin(min(0.95, half_step * 1.09 / leg)),
            'legLength': leg,
            'bagSide': 1.0 if sp.get('bag', 'R') == 'L' else -1.0,
            # Sideways position of the hand that carries the bag: where the bag folds away to.
            'bagX': (1.0 if sp.get('bag', 'R') == 'L' else -1.0) * self.hand_c[0],
            'shoulderWidth': 2 * (self.shoulder[0] + 0.034 * H * self.bl),
            # Sideways position of the left shoulder and elbow joints: what the arms turn about when they fold across the body.
            'shoulderX': self.shoulder[0],
            'elbowX': self.elbow[0],
            'abductDeg': self.abduct_deg,
            'footprint': sqrt((0.05 * H) ** 2 + (0.075 * H) ** 2),
        }


def build_figure(sp):
    body = Body(sp)
    geo = body.build()
    return geo, body.pivots()


__all__ = ['build_figure', 'lerp3', 'sub']
