"""
The rig-free walk, in Python. This is the reference for the walk in the vertex
shader in src/scene/figures/figureShader.ts: the two must stay the same, so
that the Cycles group render shows the stride the browser will draw. What a
standing figure does in the browser (weight shift, head turn, phone, reaching
at a rack) is not copied here: a standing figure is rendered in its rest pose.

One gait cycle is two steps. u is the position in the cycle, 0 to 1, and it
advances with distance walked (one cycle per 4 * halfStep * stride metres),
never with time, so a planted foot stays where it was put down. stride is the
length of the step as a share of the full step: the browser shortens it for
slow walkers (see strideShare in src/scene/figures/crowd.ts).
"""
from math import asin, cos, pi, sin, sqrt

from figure_geo import ARM_L, ARM_R, BAG, LEG_L, LEG_R, SHOES, smoothstep

# Shared with the shader. Change both together.
THIGH_LIFT = 0.45     # how much of the knee bend the thigh takes up, so a bent leg still reaches forward
FOOT_FOLLOW = 0.7     # how far the lifted foot is allowed to hang from the shin (0 keeps it level)
ARM_LAG = 0.3         # radians of cycle the arms trail the legs
ELBOW_REST = 0.12     # extra elbow bend while walking, radians
ELBOW_SWING = 0.22    # more bend at the front of the swing, at the full step
BAG_ARM = 0.3         # a hand that carries a bag swings this much of the normal amount
BAG_HANG = 0.85       # how much of the arm's swing the bag cancels to keep hanging down
TWIST = 0.07          # shoulders turn against the hips, radians
LEAN = 0.05           # forward lean at full walking speed, radians
SWAY = 0.012          # sideways weight shift over the standing leg, metres at 1.7 m
KNEE_AT_REST = 0.45   # share of the knee bend a figure keeps at the shortest step


def gait_curve(u):
    """
    Fore and aft position of one foot through the cycle, -1 to 1, and how far
    it is lifted, 0 to 1. First half: the foot is planted and travels back at
    a constant rate (the body passes over it). Second half: it swings forward
    on a cubic that leaves and arrives at the planted speed.
    """
    u = u % 1.0
    if u < 0.5:
        return 1.0 - 4.0 * u, 0.0
    t = 2.0 * u - 1.0
    return -8.0 * t ** 3 + 12.0 * t * t - 2.0 * t - 1.0, sin(pi * t)


def _rot(p, pivot, angle):
    """Turn p about a sideways axis through pivot (height, fore and aft). Positive swings a hanging limb forward."""
    dy = p[1] - pivot[0]
    dz = p[2] - pivot[1]
    c, s = cos(angle), sin(angle)
    return (p[0], pivot[0] + dy * c + dz * s, pivot[1] - dy * s + dz * c)


def pose(verts, rigs, piv, u, walk=1.0, lean=1.0, bag=1.0, stride=1.0):
    """Returns the posed copy of verts. walk 0 stands, 1 walks. stride is the step length as a share of the full step."""
    hip, knee, ankle = piv['hip'], piv['knee'], piv['ankle']
    shoulder, elbow, hand = piv['shoulder'], piv['elbow'], piv['hand']
    leg = piv['legLength']
    half = piv['halfStep'] * walk * stride
    scale = hip[0] / 0.901

    angles = {}
    for limb, offset in ((LEG_L, 0.0), (LEG_R, 0.5)):
        reach, lift = gait_curve(u + offset)
        gamma = piv['kneeFlex'] * walk * (KNEE_AT_REST + (1.0 - KNEE_AT_REST) * stride) * lift
        beta = asin(max(-0.95, min(0.95, half * reach / leg))) + THIGH_LIFT * gamma
        foot = -(beta - gamma) * (1.0 - FOOT_FOLLOW * lift)
        angles[limb] = (beta, gamma, foot)

    planted = half * (1.0 - 2.0 * ((2.0 * u) % 1.0))
    drop = leg - sqrt(leg * leg - planted * planted)

    swing = cos(2.0 * pi * u - ARM_LAG)
    for limb, sign in ((ARM_L, -1.0), (ARM_R, 1.0)):
        carries = bag * (1.0 if (piv['bagSide'] > 0) == (limb == ARM_L) else 0.0)
        ease = 1.0 - carries * (1.0 - BAG_ARM)
        arm = sign * piv['armSwing'] * walk * stride * swing * ease
        flex = walk * (ELBOW_REST + ELBOW_SWING * stride * max(0.0, sign * swing)) * ease
        angles[limb] = (arm, flex, -(arm + flex) * BAG_HANG)

    twist = TWIST * walk * stride * cos(2.0 * pi * u)
    lean_angle = LEAN * lean * walk
    sway = SWAY * walk * stride * sin(2.0 * pi * u) * scale

    out = []
    for p, rig in zip(verts, rigs):
        limb, w1, w2, region = int(rig[0]), rig[1], rig[2], int(rig[3])
        rest_y = p[1]
        if limb in (LEG_L, LEG_R):
            beta, gamma, foot = angles[limb]
            if region == SHOES:
                p = _rot(p, ankle, foot)
            p = _rot(p, knee, -gamma * w2)
            p = _rot(p, hip, beta * w1)
            shift = sway * min(1.0, max(0.0, rest_y / hip[0]))
            p = (p[0] + shift, p[1], p[2])
        else:
            turn = smoothstep(hip[0], shoulder[0], rest_y)
            if limb in (ARM_L, ARM_R):
                arm, flex, hang = angles[limb]
                if region == BAG:
                    p = _rot(p, hand, hang)
                p = _rot(p, elbow, flex * w2)
                p = _rot(p, shoulder, arm * w1)
                turn = 1.0
            a = twist * turn
            p = (p[0] * cos(a) + p[2] * sin(a), p[1], -p[0] * sin(a) + p[2] * cos(a))
            p = _rot(p, hip, lean_angle)
            shift = sway * min(1.0, max(0.0, rest_y / hip[0]))
            p = (p[0] + shift, p[1], p[2])
        out.append((p[0], p[1] - drop, p[2]))
    return out


def lowest_point(verts, rigs, piv, samples=48):
    """Sweeps a full cycle and returns the lowest height any vertex reaches: negative means a foot goes through the floor."""
    low = 1e9
    at = 0.0
    for k in range(samples):
        u = k / samples
        y = min(p[1] for p in pose(verts, rigs, piv, u))
        if y < low:
            low, at = y, u
    return low, at
