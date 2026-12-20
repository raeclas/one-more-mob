# Kraken, the water zone boss, as a showpiece one step above the field mobs.
# Same idea, colours and grin as elem_bosses.kraken (kept there as the design reference), now with a sculpted mantle
# (back ridges, rimmed spots, side fins, a ruffled collar, barnacles, a starfish), a captain's tricorne with a plume,
# eyes with iris, pupil and two shines, brows, fangs and a tongue, curled tentacles with sucker rows, a gold anchor
# held in one tentacle, glowing spots, bubbles in orbit and a little pool to stand in.
# Run: blender --background --python tools/blender/boss_kraken.py
import sys, os, math, random, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import lerp3, drop
from elem_bosses import smooth, bezier, torus
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

TAU = math.tau
UP = V((0, 0, 1))
C = V((0, 0, 1.85))       # mantle centre
PIV = V((0, 0, 1.35))     # mantle base: the face tips up toward the camera around here
TILT = Matrix.Translation(PIV) @ Matrix.Rotation(-0.2, 4, 'X') @ Matrix.Translation(-PIV)

PINK_D, PINK, PINK_L = V((0.45, 0.07, 0.34)), V((0.86, 0.29, 0.57)), V((1.0, 0.6, 0.76))
CREAM, PLUM = V((1.0, 0.86, 0.82)), V((0.36, 0.05, 0.26))
GOLD, GOLD_D, GOLD_L = V((1.0, 0.78, 0.28)), V((0.8, 0.46, 0.12)), V((1.0, 0.93, 0.6))
HAT, HAT_L, RED = V((0.2, 0.13, 0.32)), V((0.33, 0.22, 0.48)), V((0.86, 0.17, 0.25))
M = {}


# ------------------------------------------------------------------ helpers
def ell(r, seg=16, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    for v in bm.verts:
        v.co = V((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
    return bm


def frame(p, n, spin=0.0):
    """Local space on a surface: z out along n, x to the right, y up."""
    z = n.normalized(); x = UP.cross(z)
    x = x.normalized() if x.length > 1e-4 else V((1, 0, 0))
    return Matrix.Translation(p) @ Matrix((x, z.cross(x), z)).transposed().to_4x4() @ Matrix.Rotation(spin, 4, 'Z')


def T(x, y, z):
    return Matrix.Translation(V((x, y, z)))


def obj(name, bm, col=(1, 1, 1), hull=0.0, xf=None, mat='GOO', flat=False):
    """Paint (a colour, or fn(vertex) of the bm's own coordinates), place with xf, add the outline hull."""
    toon.paint(bm, col if callable(col) else (lambda v: col))
    if xf is not None:
        bm.transform(xf)
    if hull:
        toon.hull(bm, hull)
    return toon.to_obj(name, bm, [M[mat], M['OUT']] if hull else [M[mat]], not flat)


def sweep(path, top_of, seg=10):
    """Tube along [(point, width, height)]; height runs along top_of(i, p, t). Returns bm, {vert: (s, cos, sin)}
    (sin +1 on top, -1 underneath) and the frames [(p, side, top, w, h)]."""
    bm, rings, info, frames = bmesh.new(), [], {}, []
    n = len(path)
    for i, (p, w, h) in enumerate(path):
        t = (path[min(i + 1, n - 1)][0] - path[max(i - 1, 0)][0]).normalized()
        side = top_of(i, p, t).cross(t).normalized()
        top = t.cross(side)
        frames.append((p, side, top, w, h))
        ring = []
        for k in range(seg):
            a = k / seg * TAU
            v = bm.verts.new(p + side * (w * math.cos(a)) + top * (h * math.sin(a)))
            info[v] = (i / (n - 1), math.cos(a), math.sin(a))
            ring.append(v)
        rings.append(ring)
    for ra, rb in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((ra[k], ra[(k + 1) % seg], rb[(k + 1) % seg], rb[k]))
    for ring, (p, w, h), q, first in ((rings[0], path[0], path[1][0], True), (rings[-1], path[-1], path[-2][0], False)):
        tip = bm.verts.new(p + (p - q).normalized() * min(w, h) * 0.6)
        info[tip] = (0.0 if first else 1.0, 0.0, 0.0)
        for k in range(seg):
            bm.faces.new((ring[(k + 1) % seg], ring[k], tip) if first else (ring[k], ring[(k + 1) % seg], tip))
    bm.normal_update()
    return bm, info, frames


def weigh(o, weights):
    for b, fn in weights.items():
        g = o.vertex_groups.get(b) or o.vertex_groups.new(name=b)
        for v in o.data.vertices:
            w = fn(v.co)
            if w > 1e-3:
                g.add([v.index], min(1.0, w), 'REPLACE')


# ------------------------------------------------------------------ mantle (the head), everything stuck on it, and the face
def mantle():
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=26, radius=1)
    ridge = {}
    for v in bm.verts:
        x, y, z = v.co
        up = max(z, 0.0)
        k = 1 - 0.13 * up * up
        rv = math.cos(6 * math.atan2(y, x)) * smooth(-0.15, 0.6, y) * smooth(-0.2, 0.3, z) * (1 - smooth(0.75, 0.95, z))
        rid = 1 + 0.035 * rv
        ridge[v] = rv
        v.co = C + V((x * k * rid, y * 0.93 * k * rid + 0.22 * up * up, z * (1.12 if z > 0 else 0.6)))
    bvh = BVHTree.FromBMesh(bm)

    def col(v):
        p = v.co - C
        c = lerp3([(0, PINK_D), (0.2, V((0.66, 0.14, 0.45))), (0.55, PINK), (1, PINK_L)], (p.z + 0.6) / 1.72)
        c = c.lerp(V((1.0, 0.68, 0.8)), 0.55 * max(0, ridge[v]) ** 2)                      # light crests on the ridges
        face = smooth(-0.35, -0.75, p.y) * (1 - smooth(0.15, 0.5, abs(p.z + 0.2))) * (1 - smooth(0.45, 0.8, abs(p.x)))
        return c.lerp(V((1.0, 0.7, 0.78)), 0.45 * face)                                     # a soft light muzzle
    return bm, bvh, col


def stick(bvh, d, origin=C):
    loc, nrm, *_ = bvh.ray_cast(origin + d.normalized() * 6, -d.normalized())
    assert loc is not None, ('miss', d)
    return loc, nrm


def front(bvh, x, z):
    loc, nrm, *_ = bvh.ray_cast(V((x, -6, z)), V((0, 1, 0)))
    assert loc is not None, ('face miss', x, z)
    return loc, nrm


def spot(name, p, n, r, inner, rim, glow=False):
    if glow:
        return obj(name, ell((r, r, r * 0.45), 10, 5), xf=frame(p - n * r * 0.15, n), mat='GLOW')
    return obj(name, ell((r, r, r * 0.3), 12, 5), lambda v: rim if math.hypot(v.co.x, v.co.y) > r * 0.7 else inner,
               xf=frame(p - n * r * 0.05, n))


def eye(side, p, n):
    F = frame(p, n, spin=-side * 0.1)
    def iris(v):
        c = GOLD_D.lerp(V((1.0, 0.9, 0.42)), smooth(0.1, -0.12, v.co.y))
        return c.lerp(V((0.5, 0.22, 0.05)), smooth(0.8, 0.95, math.hypot(v.co.x / 0.135, v.co.y / 0.16)))
    ix = -side * 0.02
    return toon.join([
        obj('Sclera', ell((0.2, 0.235, 0.11), 20, 12), lambda v: V((1, 1, 1)).lerp(V((0.8, 0.86, 1.0)), smooth(0.05, -0.22, v.co.y)), 0.022, F @ T(0, 0, -0.03)),
        obj('Iris', ell((0.135, 0.16, 0.05), 20, 8), iris, 0, F @ T(ix, -0.015, 0.06)),
        obj('Pupil', ell((0.07, 0.09, 0.03), 14, 6), (0.06, 0.02, 0.1), 0, F @ T(ix, -0.015, 0.105)),
        obj('ShineA', ell((0.042, 0.05, 0.02), 12, 6), xf=F @ T(ix - 0.045, 0.04, 0.135), mat='SHINE'),
        obj('ShineB', ell((0.02, 0.022, 0.012), 10, 5), xf=F @ T(ix + 0.05, -0.07, 0.13), mat='SHINE'),
    ], f'Eye{side}'), F


def face(bvh):
    parts = []
    for s in (-1, 1):
        p, n = front(bvh, s * 0.36, C.z + 0.42)
        parts.append(obj(f'Brow{s}', ell((0.16, 0.042, 0.05), 14, 8), PLUM, 0.015, frame(p + n * 0.01, n, spin=s * 0.32)))
        p, n = front(bvh, s * 0.62, C.z - 0.13)
        parts.append(obj(f'Cheek{s}', ell((0.11, 0.06, 0.025), 14, 8), (1.0, 0.5, 0.66), 0, frame(p - n * 0.005, n, spin=-s * 0.2)))
    p, n = front(bvh, 0.03, C.z - 0.23)
    F = frame(p, n, spin=0.07)
    bm = ell((0.29, 0.21, 0.09), 24, 12)
    for v in bm.verts:   # a 'D': flat top, round bottom
        if v.co.y > 0:
            v.co.y *= 0.12
    parts.append(obj('Mouth', bm, (0.32, 0.04, 0.13), 0.02, F @ T(0, 0, -0.025)))
    parts.append(obj('Tongue', ell((0.13, 0.07, 0.05), 14, 8), (1.0, 0.46, 0.58), 0.01, F @ T(0.04, -0.13, 0.035)))
    for s in (-1, 1):
        bm = drop(V((0, 0, 0)), 0.04, 0.09, 0.5, up=False, seg=10, rings=6)
        parts.append(obj(f'Fang{s}', bm, (1, 1, 1), 0.012, F @ T(s * 0.15, 0.005, 0.045) @ Matrix.Rotation(-math.pi / 2, 4, 'X')))
    return parts


def frill():
    """A ruffled collar where the tentacles leave the mantle."""
    bm, NA, NB, z0, R0 = bmesh.new(), 48, 6, C.z - 0.5, 0.7
    grid, cols = [], {}
    for i in range(NA):
        a = i / NA * TAU
        row = []
        for j in range(NB):
            b = j / NB * TAU
            t = math.cos(b); o = (t + 1) / 2
            wave = math.sin(a * 10)
            v = bm.verts.new(V((math.cos(a) * (R0 + 0.2 * t), math.sin(a) * (R0 + 0.2 * t), z0 + 0.045 * math.sin(b) - 0.16 * o + 0.06 * wave * o)))
            cols[v] = PINK.lerp(V((1.0, 0.8, 0.86)), smooth(-0.2, 0.9, t)).lerp(CREAM, 0.5 * smooth(0.6, 1, t) * max(0, wave))
            row.append(v)
        grid.append(row)
    for i in range(NA):
        for j in range(NB):
            bm.faces.new((grid[i][j], grid[(i + 1) % NA][j], grid[(i + 1) % NA][(j + 1) % NB], grid[i][(j + 1) % NB]))
    return obj('Frill', bm, lambda v: cols[v], 0.025)


def barnacle(name, p, n, r):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=r, radius2=r * 0.5, depth=r * 1.1)
    shell = obj(name, bm, lambda v: V((0.72, 0.68, 0.64)).lerp(V((0.95, 0.92, 0.84)), smooth(-r * 0.45, r * 0.45, v.co.z)), 0.012,
                frame(p + n * r * 0.3, n), flat=True)
    hole = obj(name + 'H', ell((r * 0.28, r * 0.16, r * 0.1), 8, 4), (0.4, 0.28, 0.32), 0, frame(p + n * r * 0.78, n))
    return toon.join([shell, hole], name)


def starfish(name, p, n, size):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=6, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        a = math.atan2(y, x)
        k = 0.4 + 0.6 * (0.5 + 0.5 * math.cos(5 * a)) ** 1.6
        v.co = V((x * k * size, y * k * size, z * size * 0.22 * (0.6 + 0.4 * k)))
    col = lambda v: V((1.0, 0.52, 0.2)).lerp(V((1.0, 0.8, 0.4)), smooth(size * 0.55, 0.0, v.co.xy.length))
    return obj(name, bm, col, 0.015, frame(p, n, spin=0.4))


def fin(side, bvh):
    """A squid fin on each side, swept back and lying nearly flat: ribbed, with a light wet rim."""
    base, n = stick(bvh, V((side, 0.45, 0.02)))
    out = V((side * 0.85, 0.55, -0.04)).normalized()
    pts = []
    for k in range(16):
        s = k / 15
        w = 0.25 * math.sin(math.pi * s) ** 0.6 * (1 + 0.08 * math.sin(s * 22)) + 0.07 * (1 - s) + 0.008
        pts.append((base - n * 0.1 + out * 0.72 * s - UP * 0.06 * s * s, w, 0.045 * (1 - s) + 0.018))
    bm, info, frames = sweep(pts, lambda i, p, t: V((0, -0.35, 1)), 12)
    def col(v):
        s, c, sn = info[v]
        k = PINK.lerp(PINK_L, smooth(0.05, 0.75, s))
        if abs(abs(c) - 0.5) < 0.05 and 0.15 < s < 0.9:
            k = k.lerp(PINK_D, 0.35)
        return k.lerp(V((0.8, 0.97, 1.0)), max(smooth(0.9, 0.98, abs(c)), smooth(0.88, 0.97, s)) * smooth(0.15, 0.35, s))
    o = obj(f'Fin{side}', bm, col, 0.025)
    parts = [o]
    if side < 0:   # a gold hoop earring hanging from the left fin
        p, sd, top, w, h = frames[5]
        low = p + (sd if sd.z < 0 else -sd) * w * 0.9
        bm = torus(0.075, 0.016, 24, 6)
        parts.append(obj('Earring', bm, GOLD, 0.01, T(*(low - UP * 0.06)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(0.5, 4, 'Y')))
    return toon.join(parts, f'Fin{side}'), base, pts[-1][0]


# ------------------------------------------------------------------ captain's tricorne with a cockade and a plume
def hat():
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=12, radius=1)
    cols = {}
    for v in bm.verts:
        x, y, z = v.co
        r = math.hypot(x, y); a = math.atan2(y, x)
        c3 = math.cos(3 * (a + math.pi / 2))   # +1 at the three corners (one points forward)
        R = 0.6 * (1 + 0.18 * c3)
        up = 0.26 * smooth(0.45, 1.0, r) * (0.3 + 0.7 * (1 - c3) / 2)
        v.co = V((x * R, y * R, z * 0.035 + up))
        cols[v] = GOLD if r > 0.9 else HAT.lerp(HAT_L, smooth(0.2, 0.85, r))
    parts = [obj('Brim', bm, lambda v: cols[v], 0.022)]
    bm = ell((0.33, 0.31, 0.36), 22, 10)
    for v in bm.verts:
        if v.co.z < 0:
            v.co.z *= 0.15
    parts.append(obj('Crown', bm, lambda v: RED if 0.02 < v.co.z < 0.11 else HAT.lerp(HAT_L, smooth(0.1, 0.36, v.co.z)), 0.025, T(0, 0, 0.02)))
    # cockade on the front-left upturn: gold rosette with a glowing gem
    a = math.radians(-150)
    d = V((math.cos(a), math.sin(a), 0))
    p = d * 0.36 + UP * 0.2
    n = (d + UP * 0.45).normalized()
    parts.append(obj('Cockade', ell((0.085, 0.085, 0.03), 16, 6), lambda v: GOLD if math.hypot(v.co.x, v.co.y) > 0.05 else GOLD_D, 0.012, frame(p, n)))
    parts.append(obj('Gem', ell((0.042, 0.042, 0.03), 12, 6), xf=frame(p + n * 0.025, n), mat='GLOW'))
    # plume: a long feather sweeping back from the crown
    ctrl = [V((0.12, 0.1, 0.22)), V((0.28, 0.28, 0.62)), V((0.55, 0.62, 0.68)), V((0.78, 0.85, 0.42))]
    pts = []
    for k, p in enumerate(bezier(ctrl, 22)):
        s = k / 21
        pts.append((p, 0.11 * math.sin(math.pi * min(1, 0.08 + s)) ** 0.7 * (1 + 0.12 * math.sin(s * 40)) + 0.008, 0.02))
    bm, info, _ = sweep(pts, lambda i, p, t: UP, 8)
    def fcol(v):
        s, c, sn = info[v]
        k = V((1.0, 0.97, 0.92)).lerp(V((0.3, 0.8, 0.86)), smooth(0.45, 0.95, s))
        return k * 0.82 if abs(c) < 0.2 else k
    plume = obj('Plume', bm, fcol, 0.015)
    return toon.join(parts, 'Hat'), plume, ctrl[0], bezier(ctrl, 22)[10]


# ------------------------------------------------------------------ tentacles and the anchor
def suckers(frames, js, tag):
    out = []
    for k, j in enumerate(js):
        p, side, top, w, h = frames[j]
        a = 0.5 if k % 2 else -0.5
        d = (-top * math.cos(a) + side * math.sin(a)).normalized()
        rr = w * 0.42
        out.append(obj(f'Suck{tag}{k}', ell((rr, rr, rr * 0.45), 8, 4),
                       lambda v, rr=rr: V((0.82, 0.38, 0.48)) if math.hypot(v.co.x, v.co.y) < rr * 0.5 and v.co.z > 0 else V((1.0, 0.93, 0.9)),
                       0, frame(p + d * w * 0.9, d)))
    return out


def glow_dots(frames, js, tag):
    out = []
    for k, j in enumerate(js):
        p, side, top, w, h = frames[j]
        out.append(obj(f'Dot{tag}{k}', ell((w * 0.28, w * 0.28, w * 0.14), 8, 4), xf=frame(p + top * h * 0.95, top), mat='GLOW'))
    return out


def tent_col(info):
    def f(v):
        s, c, sn = info[v]
        top = lerp3([(0, V((0.7, 0.17, 0.48))), (0.45, PINK), (1, PINK_L)], s)
        return CREAM if sn < -0.5 else (top.lerp(CREAM, 0.45) if sn < -0.15 else top)
    return f


def radius(f):
    return 0.25 * (1 - f) ** 0.9 + 0.035


def tentacle(i, d):
    s = d.cross(UP)
    front_ = i in (0, 7)
    reach = (1.35 if front_ else 1.6) + 0.12 * ((i * 5) % 3)
    R0 = 0.27 + 0.03 * (i % 2)
    bend = 0.22 if i % 2 else -0.22
    n1, n2 = 15, 17
    pts2 = bezier([V((0.45, 1.4)), V((0.85, 1.25)), V((reach - 0.6, 0.15)), V((reach, 0.15))], n1)
    sw = math.radians(320)
    for k in range(1, n2 + 1):
        q = k / n2
        th = -math.pi / 2 + sw * q
        pts2.append(V((reach, 0.15 + R0)) + V((math.cos(th), math.sin(th))) * R0 * (1 - 0.6 * q))
    n = len(pts2)
    pts = [d * p.x + UP * p.y + s * (bend * smooth(0.15, 0.55, j / (n - 1))) for j, p in enumerate(pts2)]
    bm, info, frames = sweep([(p, radius(j / (n - 1)), radius(j / (n - 1))) for j, p in enumerate(pts)], lambda j, p, t: s.cross(t), 8)
    o = toon.join([obj(f'Tent{i}', bm, tent_col(info), 0.045),
                   *suckers(frames, range(n1 - 3, n - 3, 2), i), *glow_dots(frames, (4, 7, 10), i)], f'Tent{i}')
    return o, pts, (n1 // 2 - 1, n1 - 1)


def anchor():
    """A gold anchor standing on its crown, seaweed caught on the shank. Local space: ground at z=0, shank up +z."""
    L = 1.75
    gold = lambda v: GOLD_D.lerp(GOLD, smooth(0.0, 0.6, v.co.z)).lerp(GOLD_L, smooth(L - 0.3, L + 0.3, v.co.z))
    Y = lambda i, p, t: V((0, 1, 0))
    parts = []
    bm, _, _ = sweep([(V((0, 0, 0.15 + (L - 0.15) * k / 13)), 0.07, 0.07) for k in range(14)], Y, 10)
    parts.append(obj('Shank', bm, gold, 0.025))
    parts.append(obj('Ring', torus(0.15, 0.042, 20, 6), gold, 0.02, T(0, 0, L + 0.17) @ Matrix.Rotation(math.pi / 2, 4, 'X')))
    bm, _, _ = sweep([(V((-0.4 + 0.8 * k / 9, 0, L - 0.14)), 0.05, 0.05) for k in range(10)], Y, 10)
    parts.append(obj('Stock', bm, gold, 0.02))
    for sx in (-1, 1):
        parts.append(obj(f'Knob{sx}', ell((0.075, 0.075, 0.075), 10, 6), gold, 0.02, T(sx * 0.43, 0, L - 0.14)))
    parts.append(obj('CrownBall', ell((0.12, 0.12, 0.12), 12, 6), gold, 0.025, T(0, 0, 0.16)))
    arm = bezier([V((-0.58, 0, 0.58)), V((-0.66, 0, -0.06)), V((0.66, 0, -0.06)), V((0.58, 0, 0.58))], 20)
    bm, _, _ = sweep([(p, 0.055 + 0.03 * math.sin(math.pi * k / 19), 0.055 + 0.03 * math.sin(math.pi * k / 19)) for k, p in enumerate(arm)], Y, 10)
    parts.append(obj('Arms', bm, gold, 0.025))
    for end, prev in ((arm[0], arm[1]), (arm[-1], arm[-2])):
        dv = (end - prev).normalized()
        y = V((0, 1, 0)); x = y.cross(dv)
        bm = drop(V((0, 0, 0)), 0.15, 0.26, 0.45, seg=12, rings=6, k=1.1)
        for v in bm.verts:
            v.co.y *= 0.35
        parts.append(obj('Fluke', bm, lambda v: GOLD.lerp(GOLD_L, smooth(-0.05, 0.2, v.co.z)), 0.02,
                         T(*(end + dv * 0.02)) @ Matrix((x, y, dv)).transposed().to_4x4()))
    pts = []   # seaweed wound round the shank, one end trailing
    for k in range(26):
        q = k / 25
        a = q * 2.2 * TAU
        r = 0.095 + 0.22 * smooth(0.75, 1.0, q)
        pts.append((V((math.cos(a) * r, math.sin(a) * r, 1.0 - 0.5 * q - 0.2 * smooth(0.75, 1, q))), 0.04, 0.01))
    bm, info, _ = sweep(pts, lambda i, p, t: V((p.x, p.y, 0)).normalized(), 6)
    parts.append(obj('Weed', bm, lambda v: V((0.2, 0.55, 0.32)).lerp(V((0.45, 0.82, 0.42)), abs(info[v][1])), 0.012))
    return toon.join(parts, 'Anchor'), L


def anchor_arm(i, d):
    """Tentacle i wraps round the shank of the anchor, which stands on the ground beside the kraken."""
    s = d.cross(UP)
    A = (UP + d * 0.12).normalized()
    G = d * 1.38 + UP * 1.3 + V((0, -0.08, 0))
    e1 = A.cross(UP).normalized(); e2 = A.cross(e1)
    th0 = math.atan2((-d).dot(e2), (-d).dot(e1))
    hel = []
    for k in range(18):
        q = k / 17
        th = th0 + q * 1.35 * TAU
        hel.append(G + A * (-0.18 + 0.32 * q) + (e1 * math.cos(th) + e2 * math.sin(th)) * 0.15)
    th_ = (hel[1] - hel[0]).normalized()
    B0 = UP * 1.4 + d * 0.45
    bz = bezier([B0, B0 + d * 0.55 - UP * 0.15, hel[0] - th_ * 0.45, hel[0]], 16)
    pts = bz + hel[1:]
    n1 = len(bz)
    rad = [0.1 + 0.145 * (1 - j / (n1 - 1)) ** 0.8 for j in range(n1)] + [0.095 - 0.05 * k / 17 for k in range(1, 18)]
    def top_of(j, p, t):
        if j < n1:
            return s.cross(t)
        r = p - G
        return (r - A * r.dot(A)).normalized()
    bm, info, frames = sweep([(p, rad[j], rad[j]) for j, p in enumerate(pts)], top_of, 8)
    o = toon.join([obj(f'Tent{i}', bm, tent_col(info), 0.04), *glow_dots(frames, (4, 7, 10), i)], f'Tent{i}')
    cam = V((0, -1, 0.8)).normalized()
    y = (cam - A * cam.dot(A)).normalized()
    O = G - A * (G.z / A.z)          # where the shank meets the ground
    anc, L = anchor()
    anc.data.transform(Matrix.Translation(O) @ Matrix((y.cross(A), y, A)).transposed().to_4x4())
    return o, pts, (n1 // 2, n1 - 1), anc, (O + A * 0.16, O + A * L, G + A * 0.3)


# ------------------------------------------------------------------ bubbles rising from the pool, and the pool
BUBBLES = [(math.radians(a), rr, r, ph) for a, rr, r, ph in
           [(10, 1.7, 0.11, 0.0), (48, 1.55, 0.08, 0.55), (85, 1.75, 0.12, 0.25), (122, 1.6, 0.07, 0.8),
            (160, 1.72, 0.1, 0.4), (197, 1.58, 0.085, 0.1), (228, 1.7, 0.065, 0.65)]]
BUB_Z0, BUB_RISE = 0.35, 1.9


def bubble(name, p, r):
    return toon.join([
        obj(name, ell((r, r, r), 10, 6), lambda v: V((0.55, 0.85, 1.0)).lerp(V((0.92, 1.0, 1.0)), smooth(-r, r, v.co.z)), 0.015, T(*p)),
        obj(name + 'S', ell((r * 0.3, r * 0.2, r * 0.3), 8, 5), xf=T(*(p + V((-0.4, -0.6, 0.5)).normalized() * r * 0.85)), mat='SHINE'),
    ], name)


def pool():
    bm = bmesh.new()
    rings_ = [0.25, 0.45, 0.52, 0.58, 0.7, 0.76, 0.82, 0.88, 0.94, 1.0]
    NA, R = 60, 1.85
    edge = lambda a: R * (1 + 0.05 * math.sin(9 * a) + 0.03 * math.sin(5 * a + 1))
    cols = {}
    def colour(f):
        c = V((0.22, 0.55, 0.86)).lerp(V((0.38, 0.74, 0.96)), smooth(0.2, 0.8, f))
        if 0.5 < f < 0.6 or 0.74 < f < 0.8:
            c = c.lerp(V((0.7, 0.92, 1.0)), 0.6)
        return c.lerp(V((0.9, 0.98, 1.0)), smooth(0.86, 0.95, f))
    ctr = bm.verts.new(V((0, 0, 0.09))); cols[ctr] = colour(0)
    grid = []
    for f in rings_:
        row = []
        for i in range(NA):
            a = i / NA * TAU
            v = bm.verts.new(V((math.cos(a) * edge(a) * f, math.sin(a) * edge(a) * f, 0.09 - 0.05 * f ** 3)))
            cols[v] = colour(f); row.append(v)
        grid.append(row)
    for i in range(NA):
        bm.faces.new((ctr, grid[0][i], grid[0][(i + 1) % NA]))
    for ra, rb in zip(grid, grid[1:]):
        for i in range(NA):
            bm.faces.new((ra[i], rb[i], rb[(i + 1) % NA], ra[(i + 1) % NA]))
    water = obj('Pool', bm, lambda v: cols[v])
    bm = bmesh.new()   # the outline: a flat dark band round the rim (a hull would double the whole disc)
    ins = [bm.verts.new(V((math.cos(a) * edge(a), math.sin(a) * edge(a), 0.04))) for a in (i / NA * TAU for i in range(NA))]
    outs = [bm.verts.new(V((math.cos(a) * edge(a) * 1.035, math.sin(a) * edge(a) * 1.035, 0.005))) for a in (i / NA * TAU for i in range(NA))]
    for i in range(NA):
        bm.faces.new((ins[i], outs[i], outs[(i + 1) % NA], ins[(i + 1) % NA]))
    return toon.join([water, obj('PoolRim', bm, mat='OUT')], 'Pool')


# ------------------------------------------------------------------ build, rig, animate
def build():
    toon.reset()
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    M.update(GOO=toon.mat('Goo', (1, 1, 1), 0.35, vcol=True), OUT=toon.outline_mat((0.14, 0.02, 0.13)),
             GLOW=toon.mat('Glow', (0.45, 1.0, 0.92), 0.4, emit=(0.45, 1.0, 0.92)),
             SHINE=toon.mat('Shine', (1, 1, 1), 0.2, emit=(1, 1, 1)))

    # --- mantle and what is stuck on it (all in the untilted space, tilted together afterwards)
    bm, bvh, mcol = mantle()
    core = [obj('Mantle', bm, mcol, 0.07)]
    core += face(bvh)
    core.append(frill())
    rnd = random.Random(11)
    picked = []
    while len(picked) < 12:
        d = V((rnd.uniform(-1, 1), rnd.uniform(-0.3, 1), rnd.uniform(-0.15, 0.9))).normalized()
        if (d.y < -0.2 and d.z < 0.55) or d.z > 0.85 or (abs(d.x) > 0.75 and 0.0 < d.z < 0.5) or any(d.dot(o) > 0.95 for o in picked):
            continue
        if d.x > 0.3 and d.y > 0.3 and 0.2 < d.z < 0.7:   # leave room for the barnacles
            continue
        picked.append(d)
        p, n = stick(bvh, d)
        core.append(spot(f'Spot{len(picked)}', p, n, rnd.uniform(0.09, 0.15), V((1.0, 0.8, 0.88)), V((0.62, 0.12, 0.42))))
    for s in (-1, 1):   # a row of glowing spots along each side, under the fins
        for k in range(5):
            b = math.radians(-30 + 16 * k)
            p, n = stick(bvh, V((s * math.cos(b), math.sin(b), -0.3 + 0.03 * k)))
            core.append(spot(f'Glow{s}{k}', p, n, 0.05 - 0.005 * k, None, None, glow=True))
    for k, (d, r) in enumerate([((0.62, 0.55, 0.42), 0.085), ((0.7, 0.45, 0.3), 0.07), ((0.52, 0.64, 0.3), 0.06), ((0.72, 0.5, 0.52), 0.05)]):
        p, n = stick(bvh, V(d))
        core.append(barnacle(f'Barn{k}', p, n, r))
    p, n = stick(bvh, V((-0.62, -0.42, 0.55)))
    core.append(starfish('Star', p + n * 0.01, n, 0.17))
    core = toon.join(core, 'Core')

    eyes = []
    for s in (-1, 1):
        p, n = front(bvh, s * 0.36, C.z + 0.11)
        o, F = eye(s, p, n)
        eyes.append((o, TILT @ F.translation, (TILT.to_3x3() @ F.to_3x3() @ V((0, 1, 0))).normalized()))
    fins = [fin(s, bvh) for s in (-1, 1)]
    hloc = bvh.ray_cast(V((0, 0.0, 6)), V((0, 0, -1)))[0]
    hat_o, plume, pbase, pmid = hat()
    HX = (Matrix.Translation(hloc - UP * 0.12) @ Matrix.Rotation(0.05, 4, 'Z') @ Matrix.Rotation(0.2, 4, 'Y')
          @ Matrix.Rotation(-0.26, 4, 'X') @ Matrix.Scale(1.2, 4))
    for o in (hat_o, plume):
        o.data.transform(HX)
    for o in [core, hat_o, plume] + [e[0] for e in eyes] + [f[0] for f in fins]:
        o.data.transform(TILT)

    # --- tentacles, anchor, bubbles, pool
    tents = []
    for i in range(8):
        a = -math.pi / 2 + (i + 0.5) / 8 * TAU
        d = V((math.cos(a), math.sin(a), 0))
        if i == 1:
            o, pts, cuts, anc, (acrown, atop, ctip) = anchor_arm(i, d)
            tents.append((o, pts, cuts, d, ctip))
        else:
            o, pts, cuts = tentacle(i, d)
            tents.append((o, pts, cuts, d, pts[-1]))
    bubs = [bubble(f'Bub{k}', V((math.cos(a) * rr, math.sin(a) * rr, BUB_Z0)), r) for k, (a, rr, r, ph) in enumerate(BUBBLES)]
    pl = pool()

    # --- rig
    tl = lambda v: tuple(TILT @ v)
    HB = TILT @ (hloc - UP * 0.12)
    PB = TILT @ (HX @ pbase); PM = TILT @ (HX @ pmid)
    bones = {
        'root': ((0, 0, 0), (0, 0, 0.3), None),
        'body': ((0, 0, 1.2), (0, 0, 2.2), 'root'),
        'mantle': (tuple(PIV), (0, 0, 2.4), 'body'),
        'hat': (tuple(HB), tuple(HB + UP * 0.5), 'body'),
        'plume': (tuple(PB), tuple(PM), 'hat'),
    }
    for s, (o, p, up) in zip(('L', 'R'), eyes):
        bones['eye' + s] = (tuple(p), tuple(p + up * 0.3), 'mantle')
    for s, (o, b0, b1) in zip(('L', 'R'), fins):
        bones['fin' + s] = (tl(b0), tl(b1), 'mantle')
    rolls = {}
    for i, (o, pts, (jab, jbc), d, tip) in enumerate(tents):
        bones[f't{i}a'] = (tuple(pts[1]), tuple(pts[jab]), 'root')
        bones[f't{i}b'] = (tuple(pts[jab]), tuple(pts[jbc]), f't{i}a')
        bones[f't{i}c'] = (tuple(pts[jbc]), tuple(tip), f't{i}b')
        s = d.cross(UP)
        for k, (h, t) in (('a', (pts[1], pts[jab])), ('b', (pts[jab], pts[jbc])), ('c', (pts[jbc], tip))):
            rolls[f't{i}{k}'] = s.cross((t - h).normalized())
    bones['anchor'] = (tuple(acrown), tuple(atop), 't1c')
    rolls['anchor'] = tents[1][3].cross(UP).cross((atop - acrown).normalized())
    for nm in ('finL', 'finR'):
        h, t = V(bones[nm][0]), V(bones[nm][1])
        d = (t - h).normalized()
        rolls[nm] = (UP - d * UP.dot(d)).normalized()
    for k, (a, rr, r, ph) in enumerate(BUBBLES):
        p = V((math.cos(a) * rr, math.sin(a) * rr, BUB_Z0))
        bones[f'bub{k}'] = (tuple(p), tuple(p + UP * 0.3), 'root')
    bones['pool'] = ((0, 0, 0), (0, 0, 0.5), 'root')

    arm = bpy.data.armatures.new('KrakenRig')
    r = bpy.data.objects.new('Kraken', arm)
    bpy.context.scene.collection.objects.link(r)
    bpy.context.view_layer.objects.active = r
    bpy.ops.object.mode_set(mode='EDIT')
    for b, (h, t, parent) in bones.items():
        e = arm.edit_bones.new(b); e.head = h; e.tail = t
        if parent:
            e.parent = arm.edit_bones[parent]
    for b, z in rolls.items():
        arm.edit_bones[b].align_roll(z)
    bpy.ops.object.mode_set(mode='OBJECT')
    for p in r.pose.bones:
        p.rotation_mode = 'XYZ'
    r.animation_data_create()

    one = lambda co: 1.0
    weigh(core, {'mantle': one})
    weigh(hat_o, {'hat': one}); weigh(plume, {'plume': one})
    weigh(eyes[0][0], {'eyeL': one}); weigh(eyes[1][0], {'eyeR': one})
    weigh(fins[0][0], {'finL': one}); weigh(fins[1][0], {'finR': one})
    for k, o in enumerate(bubs):
        weigh(o, {f'bub{k}': one})
    weigh(pl, {'pool': one})
    weigh(anc, {'anchor': one})
    for i, (o, pts, (jab, jbc), d, tip) in enumerate(tents):
        kd = KDTree(len(pts))
        for j, p in enumerate(pts):
            kd.insert(p, j)
        kd.balance()
        idx = lambda co, kd=kd: kd.find(co)[1]
        A_ = lambda co: smooth(0, 3, idx(co))
        B_ = lambda co, jab=jab: smooth(jab - 3, jab + 3, idx(co))
        C_ = lambda co, jbc=jbc: smooth(jbc - 3, jbc + 3, idx(co))
        weigh(o, {'body': lambda co: 1 - A_(co), f't{i}a': lambda co: A_(co) - B_(co),
                  f't{i}b': lambda co: B_(co) - C_(co), f't{i}c': C_})
    objs = [core, hat_o, plume, eyes[0][0], eyes[1][0], fins[0][0], fins[1][0], pl, anc] + bubs + [t[0] for t in tents]
    per = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs}
    print('TRIS', sum(per.values()), sorted(per.items(), key=lambda kv: -kv[1]))
    mesh = toon.join(objs, 'KrakenMesh')
    mesh.parent = r
    mesh.modifiers.new('Armature', 'ARMATURE').object = r
    return r


def bubble_keys(f, die_p=None):
    """Each bubble rises from the pool and pops at the top, on its own phase; scaled to a speck at both ends."""
    k = {}
    for i, (a, rr, r, ph) in enumerate(BUBBLES):
        u = (f / 48 + ph) % 1.0
        sc = max(0.02, min(1.0, u / 0.12, (1 - u) / 0.1))
        if die_p is not None:   # all pop at once
            sc = max(0.02, sc * (1 + 0.5 * smooth(0, 0.15, die_p) - 1.5 * smooth(0.15, 0.35, die_p)))
        k[f'bub{i}'] = {'location': (0.05 * math.sin(u * 2 * TAU + i), BUB_RISE * u, 0), 'scale': (sc, sc, sc)}
    return k


def animate(r):
    blink = lambda f: 1 - 0.9 * max(0.0, 1 - abs(f - 38) / 3)

    def idle(f):
        t = f / 48 * TAU
        k = {
            'root': {'location': (0, 0, 0)},
            'body': {'location': (0, 0.05 * math.sin(t), 0), 'rotation_euler': (0.025 * math.sin(t + 0.6), 0, 0.03 * math.sin(t))},
            'mantle': {'scale': (1 + 0.035 * math.sin(t + 1), 1 - 0.03 * math.sin(t + 1), 1 + 0.035 * math.sin(t + 1))},
            'eyeL': {'scale': (1, blink(f), 1)}, 'eyeR': {'scale': (1, blink(f), 1)},
            'finL': {'rotation_euler': (0.22 * math.sin(2 * t), 0, 0)},
            'finR': {'rotation_euler': (0.22 * math.sin(2 * t + 0.6), 0, 0)},
            'hat': {'rotation_euler': (0.05 * math.sin(t - 0.9), 0, 0.06 * math.sin(t - 1.2))},
            'plume': {'rotation_euler': (0.1 * math.sin(t - 1.6), 0, 0.14 * math.sin(2 * t - 2.0))},
            'anchor': {'rotation_euler': (0, 0, 0)},
            'pool': {'scale': (1 + 0.025 * math.sin(2 * t), 1, 1 + 0.025 * math.sin(2 * t))},
        }
        k.update(bubble_keys(f))
        for i in range(8):
            ph = i * TAU / 8
            if i == 1:   # the anchor arm: a slow, small sway (the anchor stays planted)
                k['t1a'] = {'rotation_euler': (0.04 * math.sin(t), 0, 0.03 * math.sin(t + 0.5))}
                k['t1b'] = {'rotation_euler': (0.04 * math.sin(t - 0.6), 0, 0)}
                k['t1c'] = {'rotation_euler': (0.03 * math.sin(t - 1.2), 0, 0.03 * math.sin(t - 1.0))}
                continue
            k[f't{i}a'] = {'rotation_euler': (0.05 * (1 + math.sin(t + ph)), 0, 0.07 * math.sin(t + ph + 1))}
            k[f't{i}b'] = {'rotation_euler': (0.08 * (1 + math.sin(t + ph - 0.8)), 0, 0.1 * math.sin(t + ph))}
            k[f't{i}c'] = {'rotation_euler': (0.22 * math.sin(t + ph - 1.6), 0, 0.12 * math.sin(t + ph - 0.8))}
        return k
    toon.action(r, 'idle', [(f, idle(f)) for f in range(0, 49)])

    def die(f):
        p = f / 32
        e1 = smooth(0, 0.2, p)          # shock: puff up, hat pops off
        e2 = smooth(0.2, 0.85, p)       # collapse into the pool
        k = {
            'root': {'location': (0, 0, 0)},
            'body': {'location': (0, 0.3 * math.sin(math.pi * min(1, p / 0.4)) - 0.75 * e2, 0), 'rotation_euler': (-0.1 * e2, TAU * e2, 0.08 * e2)},   # one dizzy turn: the face ends up front again
            'mantle': {'scale': (1 + 0.1 * e1 + 0.25 * e2, 1 + 0.1 * e1 - 0.55 * e2, 1 + 0.1 * e1 + 0.25 * e2)},
            'eyeL': {'scale': (1 + 0.2 * e1, max(0.12, 1 + 0.25 * e1 - 1.2 * smooth(0.55, 0.85, p)), 1 + 0.2 * e1)},
            'eyeR': {'scale': (1 + 0.2 * e1, max(0.12, 1 + 0.25 * e1 - 1.2 * smooth(0.55, 0.85, p)), 1 + 0.2 * e1)},
            'finL': {'rotation_euler': (0.5 * e1 - 0.9 * e2, 0, 0)},
            'finR': {'rotation_euler': (0.5 * e1 - 0.9 * e2, 0, 0)},
            'hat': {'location': (0.1 * e2, 1.1 * math.sin(math.pi * smooth(0.05, 0.75, p)) - 0.8 * smooth(0.5, 0.9, p), -0.15 * e2),
                    'rotation_euler': (-0.4 * e2, 5.0 * smooth(0.05, 0.75, p), 0.45 * e2)},
            'plume': {'rotation_euler': (-0.4 * e2, 0, 0.2 * e2)},
            'anchor': {'rotation_euler': (-1.45 * smooth(0.25, 0.8, p) ** 2, 0, 0)},   # topples outward
            'pool': {'scale': (1 + 0.25 * e2, 1, 1 + 0.25 * e2)},
        }
        k.update(bubble_keys(f, p))
        for i in range(8):
            if i == 1:   # lets go of the anchor
                k['t1a'] = {'rotation_euler': (0.3 * e1 - 0.35 * e2, 0, 0)}
                k['t1b'] = {'rotation_euler': (-0.2 * e2, 0, 0)}
                k['t1c'] = {'rotation_euler': (0.2 * e1, 0, 0)}
                continue
            k[f't{i}a'] = {'rotation_euler': (0.4 * e1 - 0.5 * e2, 0, 0.15 * e2 * (1 if i % 2 else -1))}
            k[f't{i}b'] = {'rotation_euler': (0.25 * e1 - 0.1 * e2, 0, 0)}
            k[f't{i}c'] = {'rotation_euler': (0.5 * e1 - 0.6 * e2, 0, 0)}
        return k
    toon.action(r, 'die', [(f, die(f)) for f in range(0, 33, 2)])


if __name__ == '__main__':
    rig = build()
    animate(rig)
    toon.export(rig, 'boss-kraken')
