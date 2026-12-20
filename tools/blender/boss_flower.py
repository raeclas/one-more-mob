# Flower Queen, the nature boss (map boss rungs 16-17): a vain flower monarch planted in a fancy terracotta pot.
# A big bloom of three petal rings (deep magenta to pink with pale tips) round a sunny face: half-lidded eyes with
# eyeshadow and lashes, lipstick, a smug grin with little teeth and a beauty mark; a tiara of rosebuds; a leaf ruff;
# a thick stem body with a royal sash; leaf arms holding a thorny vine sceptre with a glowing seed and a hand mirror;
# a leaf skirt over a gold-trimmed pot on ball feet. Presence: three bees on patrol, drifting petals, glowing pollen.
# Idle: petals ripple open and shut, head sways, arms wave, pollen puffs. Die: wilts sideways into the pot while the
# petals drop one by one and the tiara pops off.
# Exports field3d/assets/bosses/boss-flower.glb (actions 'idle' 48f loop, 'die' 36f).
# Run: blender --background --python tools/blender/boss_flower.py
import sys, os, math, random, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import lerp3, drop
from elem_bosses import smooth, bezier, torus
from mathutils import Vector as V, Matrix, Euler, Quaternion
from mathutils.bvhtree import BVHTree

TAU, PI = math.tau, math.pi
UP, LY, LZ = V((0, 0, 1)), V((0, 1, 0)), V((0, 0, 1))
M = {}

MAG_D, MAG, PINK, PALE = V((0.42, 0.02, 0.28)), V((0.76, 0.08, 0.46)), V((0.95, 0.36, 0.66)), V((1.0, 0.84, 0.91))
LEAF_D, LEAF, LEAF_L, VEIN = V((0.13, 0.36, 0.13)), V((0.28, 0.62, 0.2)), V((0.55, 0.85, 0.3)), V((0.8, 0.96, 0.5))
GOLD, GOLD_D, GOLD_L = V((1.0, 0.76, 0.26)), V((0.78, 0.44, 0.12)), V((1.0, 0.93, 0.6))
TERRA_D, TERRA, TERRA_L, GLAZE = V((0.6, 0.22, 0.11)), V((0.85, 0.4, 0.21)), V((0.97, 0.6, 0.36)), V((1.0, 0.88, 0.74))
FACE_C, FACE_R = V((1.0, 0.95, 0.68)), V((1.0, 0.73, 0.27))
PLUM, LASH, SHADOW, SHADOW_L = V((0.3, 0.06, 0.22)), V((0.12, 0.03, 0.1)), V((0.62, 0.2, 0.66)), V((0.88, 0.5, 0.92))
VINE, VINE_D, SASH = V((0.42, 0.6, 0.2)), V((0.25, 0.38, 0.12)), V((0.98, 0.4, 0.62))
BEE_Y, BEE_K = V((1.0, 0.8, 0.18)), V((0.16, 0.1, 0.1))

# the bloom: built flat in its own frame (x right, y up the face, z out of the face), tipped back to face the camera
HC = V((0, 0.06, 2.15))
TILT_A = 0.42
NRM = V((0, -math.cos(TILT_A), math.sin(TILT_A)))
HUP = NRM.cross(V((1, 0, 0)))
H = Matrix.Translation(HC) @ Matrix((V((1, 0, 0)), HUP, NRM)).transposed().to_4x4()
H3 = H.to_3x3()
NECK = V((0, 0.08, 1.6))


# ------------------------------------------------------------------ helpers
def interp(xs, ys, x):
    if x <= xs[0]:
        return ys[0]
    for (a, ya), (b, yb) in zip(zip(xs, ys), zip(xs[1:], ys[1:])):
        if x <= b:
            return ya + (yb - ya) * (x - a) / (b - a)
    return ys[-1]


def ell(r, seg=16, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    for v in bm.verts:
        v.co = V((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
    return bm


def T(x, y, z):
    return Matrix.Translation(V((x, y, z)))


def frame(p, n, spin=0.0, up=UP):
    """Local space on a surface: z out along n, x to the right, y toward `up`."""
    z = n.normalized(); x = up.cross(z)
    x = x.normalized() if x.length > 1e-4 else V((1, 0, 0))
    return Matrix.Translation(p) @ Matrix((x, z.cross(x), z)).transposed().to_4x4() @ Matrix.Rotation(spin, 4, 'Z')


def obj(name, bm, col=(1, 1, 1), hull=0.0, xf=None, mat='GOO', flat=False):
    """Paint (a colour, or fn(vertex) in the bm's own coordinates), place with xf, add the outline hull."""
    toon.paint(bm, col if callable(col) else (lambda v: col))
    if xf is not None:
        bm.transform(xf)
    if hull:
        toon.hull(bm, hull)
    return toon.to_obj(name, bm, [M[mat], M['OUT']] if hull else [M[mat]], not flat)


def sweep(path, top_of, seg=10, cup=0.0):
    """Tube along [(point, width, height)]; cup curls the width edges toward +top. Returns bm, {vert: (s, cos, sin)}."""
    bm, rings, info = bmesh.new(), [], {}
    n = len(path)
    for i, (p, w, h) in enumerate(path):
        t = (path[min(i + 1, n - 1)][0] - path[max(i - 1, 0)][0]).normalized()
        side = top_of(i, p, t).cross(t).normalized()
        top = t.cross(side)
        ring = []
        for k in range(seg):
            a = k / seg * TAU; ca, sa = math.cos(a), math.sin(a)
            v = bm.verts.new(p + side * (w * ca) + top * (h * sa + cup * w * ca * ca))
            info[v] = (i / (n - 1), ca, sa)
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
    return bm, info


def lathe(rows, nu, rfun=None, pole0=None, pole1=None):
    """Surface of revolution through rows [(r, z)], bottom to top; outward winding."""
    bm, R = bmesh.new(), []
    for r, z in rows:
        ring = []
        for i in range(nu):
            a = i / nu * TAU
            rr = rfun(a, r, z) if rfun else r
            ring.append(bm.verts.new(V((math.cos(a) * rr, math.sin(a) * rr, z))))
        R.append(ring)
    for A, B in zip(R, R[1:]):
        for i in range(nu):
            k = (i + 1) % nu
            bm.faces.new((A[i], A[k], B[k], B[i]))
    if pole0 is not None:
        c = bm.verts.new(V(pole0))
        for i in range(nu):
            bm.faces.new((R[0][(i + 1) % nu], R[0][i], c))
    if pole1 is not None:
        c = bm.verts.new(V(pole1))
        for i in range(nu):
            bm.faces.new((R[-1][i], R[-1][(i + 1) % nu], c))
    bm.normal_update()
    return bm


def blade(name, pts, wfun, hfun, top_of, colf, seg=10, cup=0.0, hull=0.025):
    n = len(pts)
    bm, info = sweep([(p, wfun(j / (n - 1)), hfun(j / (n - 1))) for j, p in enumerate(pts)],
                     top_of if callable(top_of) else (lambda i, p, t: top_of), seg, cup)
    return obj(name, bm, lambda v: colf(*info[v]), hull)


def leaf_col(base=LEAF_D, mid=LEAF, tip=LEAF_L):
    def f(s, ca, sa):
        c = lerp3([(0, base), (0.45, mid), (1, tip)], s)
        if abs(ca) < 0.25 and sa > 0 and s < 0.9:
            return c.lerp(VEIN, 0.6)          # midrib
        if abs(ca) > 0.85:
            return c.lerp(LEAF_D, 0.45)       # darker rim
        return c
    return f


def petal_w(W):
    return lambda s: W * max(0.06, (0.32 + 0.68 * math.sin(0.5 * PI * min(1.0, s / 0.6))) * (1 - 0.9 * smooth(0.6, 1.0, s) ** 1.6))


def petal(name, base, d, n, L, W, Ht, bend, stops, cup=0.25, seg=10, npts=12, hull=0.025, vein=True):
    pts = [base + d * (L * s) + n * (bend * s * s) for s in (j / (npts - 1) for j in range(npts))]
    def col(s, ca, sa):
        c = lerp3(stops, s)
        if vein and sa > 0.2 and abs(ca) < 0.3 and 0.06 < s < 0.6:
            c = c.lerp(stops[0][1], 0.35)
        return c
    return blade(name, pts, petal_w(W), lambda s: Ht * (1 - 0.5 * s), n, col, seg, cup, hull)


def weigh(o, weights):
    for b, fn in weights.items():
        g = o.vertex_groups.get(b) or o.vertex_groups.new(name=b)
        for v in o.data.vertices:
            w = fn(v.co)
            if w > 1e-3:
                g.add([v.index], min(1.0, w), 'REPLACE')


# ------------------------------------------------------------------ the bloom: face, features, petal rings, tiara
def bloom():
    bm = ell((0.5, 0.5, 0.2), 26, 13)
    for v in bm.verts:
        if v.co.z < 0:
            v.co.z *= 0.5
    bvh = BVHTree.FromBMesh(bm)

    def on(x, y):
        loc, nrm, *_ = bvh.ray_cast(V((x, y, 5)), V((0, 0, -1)))
        assert loc is not None, ('face miss', x, y)
        return loc, nrm

    head = [obj('Face', bm, lambda v: FACE_C.lerp(FACE_R, smooth(0.22, 0.5, math.hypot(v.co.x, v.co.y))), 0.03)]
    # a green receptacle behind the bloom, where the stem goes in, and sepals peeking between the petals
    head.append(obj('Receptacle', ell((0.36, 0.36, 0.3), 12, 8), lambda v: LEAF_D.lerp(LEAF, smooth(-0.3, 0.3, v.co.y)), 0.03, T(0, -0.04, -0.32)))
    # stamen beads round the rim of the face
    for i in range(18):
        th = i / 18 * TAU
        head.append(obj(f'Stamen{i}', ell((0.055, 0.055, 0.05), 6, 4), V((1.0, 0.58, 0.12)) if i % 2 else V((1.0, 0.86, 0.3)),
                        0.012, T(math.cos(th) * 0.51, math.sin(th) * 0.51, 0.02)))
    # eyes (their own objects, for blinking)
    eyes = []
    for s in (-1, 1):
        p, n = on(s * 0.19, 0.04)
        F = frame(p, n, spin=-s * 0.06, up=LY)
        ix = -0.018   # a sidelong glance at the mirror
        def iris(v):
            c = V((0.34, 0.1, 0.55)).lerp(V((0.86, 0.52, 1.0)), smooth(0.04, -0.09, v.co.y))
            return c.lerp(V((0.2, 0.04, 0.3)), smooth(0.8, 0.96, math.hypot(v.co.x / 0.085, v.co.y / 0.1)))
        e = [obj('Sclera', ell((0.125, 0.15, 0.07), 14, 8), lambda v: V((1, 1, 1)).lerp(V((0.85, 0.88, 1.0)), smooth(0.03, -0.14, v.co.y)), 0.016, F @ T(0, 0, -0.02)),
             obj('Iris', ell((0.085, 0.1, 0.035), 14, 6), iris, 0, F @ T(ix, -0.03, 0.04)),
             obj('Pupil', ell((0.045, 0.058, 0.02), 10, 5), (0.08, 0.02, 0.1), 0, F @ T(ix, -0.03, 0.068)),
             obj('ShineA', ell((0.027, 0.033, 0.014), 10, 6), xf=F @ T(ix - 0.03, -0.0, 0.088), mat='SHINE'),
             obj('ShineB', ell((0.013, 0.015, 0.008), 8, 5), xf=F @ T(ix + 0.032, -0.07, 0.085), mat='SHINE')]
        # heavy half-lid with eyeshadow and a dark lash line; three lashes flick out at the corner
        e.append(obj('Lid', ell((0.145, 0.09, 0.07), 14, 7),
                     lambda v: LASH if v.co.y < -0.056 else SHADOW.lerp(SHADOW_L, smooth(-0.04, 0.07, v.co.y)), 0.016,
                     F @ T(0, 0.13, -0.012) @ Matrix.Rotation(s * -0.1, 4, 'Z')))
        for k, a in enumerate((0.25, 0.65, 1.05)):
            o = V((s * 0.125, 0.1, 0.025))
            dv = V((s * math.cos(a), math.sin(a), 0.25))
            pts = [o + dv * (0.085 * q) + V((0, 0.025 * q * q, 0)) for q in (j / 3 for j in range(4))]
            e.append(blade(f'Lash{k}', [F @ p for p in pts], lambda q: 0.017 * (1 - 0.75 * q), lambda q: 0.012, F.to_3x3() @ LZ,
                           lambda *a: LASH, 5, 0, 0.008))
        eyes.append((toon.join(e, f'Eye{s}'), p, n))
        # thin arched brow, the left one cocked higher
        ctrl = [V((s * 0.08, 0.3, 0)), V((s * 0.15, 0.345 + (0.03 if s < 0 else 0), 0)), V((s * 0.23, 0.35 + (0.04 if s < 0 else 0), 0)), V((s * 0.3, 0.31 + (0.03 if s < 0 else 0), 0))]
        pts = []
        for q in bezier(ctrl, 7):
            sp, sn = on(q.x, q.y)
            pts.append(sp + sn * 0.012)
        head.append(blade(f'Brow{s}', pts, lambda q: 0.024 * (1 - 0.5 * q) + 0.008, lambda q: 0.016, LZ, lambda *a: PLUM, 6, 0, 0.012))
        p, n = on(s * 0.31, -0.11)
        head.append(obj(f'Cheek{s}', ell((0.075, 0.045, 0.02), 14, 8), (1.0, 0.52, 0.55), 0, frame(p - n * 0.004, n, spin=-s * 0.15, up=LY)))
    # smug grin: lipstick rim, dark mouth, a row of little teeth, tongue; a beauty mark on the cocked side
    p, n = on(0.02, -0.2)
    F = frame(p, n, spin=0.13, up=LY)
    def d_shape(rx, ry, rz):
        bm = ell((rx, ry, rz), 16, 8)
        for v in bm.verts:
            if v.co.y > 0:
                v.co.y *= 0.18
        return bm
    head.append(obj('Lips', d_shape(0.19, 0.105, 0.04), (0.92, 0.1, 0.45), 0.016, F @ T(0, 0.004, -0.012)))
    head.append(obj('Mouth', d_shape(0.172, 0.088, 0.05), (0.34, 0.04, 0.12), 0, F @ T(0, 0, -0.004)))
    for k, x in enumerate((-0.069, -0.023, 0.023, 0.069)):
        head.append(obj(f'Tooth{k}', ell((0.025, 0.02, 0.016), 8, 5), (1, 0.99, 0.95), 0, F @ T(x, -0.004, 0.038)))
    head.append(obj('Tongue', ell((0.07, 0.035, 0.03), 12, 6), (1.0, 0.45, 0.6), 0, F @ T(0.03, -0.052, 0.024)))
    p, n = on(-0.21, -0.25)
    head.append(obj('Mark', ell((0.016, 0.016, 0.01), 8, 5), PLUM, 0, frame(p, n, up=LY)))

    # petal rings: long at the top, short underneath so the face and body stay clear
    rings = []
    def ring(tag, count, off, r0, z0, Lb, Lx, W, Ht, bend, stops, cup, seg, npts, hull):
        """Petal length Lb, plus Lx toward the sides, minus a little underneath."""
        out = []
        for i in range(count):
            th = PI / 2 + (i + off) / count * TAU
            d = V((math.cos(th), math.sin(th), 0))
            base = d * r0 + V((0, 0, z0))
            o = petal(f'{tag}{i}', base, d, LZ, Lb + Lx * abs(math.cos(th)) - 0.5 * Lx * max(0.0, -math.sin(th)) ** 1.5, W, Ht, bend, stops, cup, seg, npts, hull)
            out.append((o, base, d))
        return out
    outer = ring('PO', 10, 0, 0.32, -0.2, 0.7, 0.2, 0.44, 0.035, 0.3, [(0, MAG_D), (0.45, MAG), (0.8, V((0.88, 0.2, 0.56))), (0.93, PINK), (1, PALE)], 0.25, 8, 10, 0.03)
    middle = ring('PM', 8, 0.5, 0.36, -0.1, 0.55, 0.14, 0.36, 0.03, 0.26, [(0, MAG_D), (0.3, MAG), (0.7, PINK), (0.9, V((1.0, 0.62, 0.8))), (1, PALE)], 0.3, 8, 8, 0.025)
    inner = [o for o, b, d in ring('PI', 12, 0.25, 0.44, -0.04, 0.3, 0.0, 0.15, 0.022, 0.14, [(0, MAG), (0.4, PINK), (1, V((1.0, 0.8, 0.9)))], 0.35, 6, 7, 0.015)]

    # tiara: a gold band hugging the top of the face, five rosebuds on spikes and a glowing gem
    ti = []
    pts = []
    for k in range(13):
        th = math.radians(58 + 64 * k / 12)
        sp, sn = on(math.cos(th) * 0.465, math.sin(th) * 0.465)
        pts.append(sp + sn * 0.03)
    ti.append(blade('Band', pts, lambda q: 0.038, lambda q: 0.03, LZ, lambda s, ca, sa: GOLD_L if sa > 0.6 else GOLD, 8, 0, 0.018))
    for k, deg in enumerate((64, 77, 90, 103, 116)):
        th = math.radians(deg)
        sp, sn = on(math.cos(th) * 0.465, math.sin(th) * 0.465)
        base = sp + sn * 0.03
        dv = V((math.cos(th), math.sin(th), 0.3)).normalized()
        h = (0.09, 0.12, 0.17, 0.12, 0.09)[k]
        ti.append(obj(f'Spike{k}', drop(V((0, 0, 0)), 0.03, h, 0.5, seg=6, rings=4), GOLD, 0.014, frame(base, dv, up=LZ)))
        tip = base + dv * h
        ti.append(obj(f'Sepal{k}', ell((0.046, 0.046, 0.032), 8, 4), LEAF, 0.012, frame(tip, dv, up=LZ)))
        ti.append(obj(f'Bud{k}', drop(V((0, 0, 0)), 0.058, 0.095, 0.9, seg=8, rings=5), lambda v: MAG.lerp(PINK, smooth(-0.03, 0.07, v.co.z)), 0.014,
                      frame(tip + dv * 0.04, dv, up=LZ)))
    sp, sn = on(0, 0.45)
    ti.append(obj('Setting', ell((0.062, 0.072, 0.03), 14, 8), GOLD, 0.014, frame(sp + sn * 0.05, sn, up=LY)))
    ti.append(obj('Gem', ell((0.04, 0.05, 0.03), 12, 6), xf=frame(sp + sn * 0.07, sn, up=LY), mat='GEM'))
    ti.append(obj('GemSh', ell((0.012, 0.014, 0.008), 6, 4), xf=frame(sp + sn * 0.098 + V((-0.012, 0.015, 0)), sn, up=LY), mat='SHINE'))
    tiara = toon.join(ti, 'Tiara')
    TIC = sp + sn * 0.05

    core = toon.join(head, 'Bloom')
    for o in [core, tiara, *inner] + [e[0] for e in eyes] + [x[0] for x in outer + middle]:
        o.data.transform(H)
    inner = toon.join(inner, 'Inner')
    return core, tiara, H @ TIC, inner, [(o, H @ p) for o, p, n in eyes], [(o, H @ b, H3 @ d) for o, b, d in outer + middle]


# ------------------------------------------------------------------ stem body with a sash, leaf ruff, leaf arms
STEM = bezier([V((0, 0, 0.55)), V((0, -0.04, 1.0)), V((0, 0.0, 1.42)), V((0, 0.16, 1.86))], 16)
STEM_R = lambda s: interp([0, 0.3, 0.62, 0.85, 1.0], [0.27, 0.285, 0.21, 0.165, 0.16], s)
STEM_ZS = [p.z for p in STEM]


def stem_at(z):
    s = interp(STEM_ZS, [j / 15 for j in range(16)], z)
    return STEM_R(s), interp(STEM_ZS, [p.y for p in STEM], z)


def stem():
    def col(s, ca, sa):
        c = LEAF_D.lerp(LEAF, smooth(0.0, 0.9, s))
        if sa > 0.55:
            return c.lerp(V((0.7, 0.9, 0.42)), 0.75)      # pale belly
        if math.cos(6 * math.atan2(sa, ca)) > 0.9:
            return c * 0.78                              # ribs
        return c
    parts = [blade('Stem', STEM, STEM_R, STEM_R, V((0, -1, 0)), col, 14, 0, 0.06)]
    # royal sash, slung from one shoulder to the other hip, with a gold rosette
    nrm = V((math.sin(0.5), 0, math.cos(0.5)))
    e1, e2 = V((math.cos(0.5), 0, -math.sin(0.5))), V((0, 1, 0))
    pts, centers = [], []
    for k in range(31):
        ph = k / 30 * TAU
        p = V((0, 0, 1.1)) + (e1 * math.cos(ph) + e2 * math.sin(ph)) * 0.3
        r, cy = stem_at(p.z)
        h = V((p.x, p.y - cy, 0)).normalized()
        pts.append(V((h.x * (r + 0.02), cy + h.y * (r + 0.02), p.z)))
        centers.append(V((0, cy, p.z)))
    parts.append(blade('Sash', pts, lambda q: 0.075, lambda q: 0.02, lambda i, p, t: (p - centers[i]).normalized(),
                       lambda s, ca, sa: GOLD if abs(ca) > 0.78 else SASH, 6, 0, 0.02))
    fp = min(pts, key=lambda p: p.y - 0.4 * abs(p.x))
    fr = frame(fp, V((0, -1, 0.15)))
    parts.append(obj('Rosette', ell((0.085, 0.085, 0.03), 16, 6), lambda v: GOLD if math.hypot(v.co.x, v.co.y) > 0.05 else GOLD_D, 0.016, fr @ T(0, 0, 0.02)))
    parts.append(obj('RosetteGem', ell((0.04, 0.04, 0.03), 12, 6), xf=fr @ T(0, 0, 0.045), mat='GEM'))
    return toon.join(parts, 'Stem')


def ruff():
    out = []
    for i in range(8):
        a = -PI / 2 + i / 8 * TAU
        d = V((math.cos(a), math.sin(a), 0))
        pts = [NECK + d * (0.1 + 0.44 * s) + UP * (0.02 + 0.24 * s * s) for s in (j / 6 for j in range(7))]
        out.append(blade(f'Ruff{i}', pts, petal_w(0.21), lambda s: 0.03 * (1 - 0.5 * s), UP,
                         leaf_col(LEAF, V((0.4, 0.75, 0.26)), V((0.66, 0.9, 0.38))), 6, 0.2, 0.025))
    return toon.join(out, 'Ruff')


SH_R, SH_L = V((0.2, -0.02, 1.25)), V((-0.2, -0.02, 1.25))
SB, ST = V((0.98, -0.4, 0.42)), V((1.14, -0.46, 2.2))
SD = (ST - SB).normalized()
HAND_R = SB + (ST - SB) * ((1.22 - SB.z) / (ST.z - SB.z))
HAND_L = V((-0.82, -0.38, 1.36))


def leaf_arm(name, sh, hand, bulge):
    pts = bezier([sh, sh + V((bulge.x, -0.06, -0.12)), hand + V((-bulge.x * 0.5, 0.1, -0.2)), hand], 14)
    o = blade(name, pts, lambda s: 0.04 + 0.2 * math.sin(PI * max(0.0, min(1.0, (s - 0.22) / 0.78))) ** 0.8,
              lambda s: 0.038 * (1 - 0.4 * s) + 0.01, V((0, -0.55, 0.83)), leaf_col(), 8, 0.18, 0.03)
    return o


def grip(name, p, axis):
    bm = torus(0.075, 0.032, 14, 5)
    bm.transform(Matrix.Translation(p) @ axis.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    return obj(name, bm, LEAF, 0.02)


def sceptre():
    """A thorny vine twisted into a staff, a gold collar and three tendrils cradling a glowing seed."""
    e1 = SD.cross(V((0, -1, 0))).normalized(); e2 = SD.cross(e1)
    parts = []
    for k, ph in enumerate((0, PI)):
        pts = []
        for j in range(28):
            s = j / 27
            a = s * 3.5 * TAU + ph
            rr = 0.04 * smooth(0, 0.1, s) + 0.014
            pts.append((SB + (ST - SB) * s + (e1 * math.cos(a) + e2 * math.sin(a)) * 0.036 * smooth(0, 0.08, s), rr, rr))
        bm, info = sweep(pts, lambda i, p, t: e1, 6)
        parts.append(obj(f'Vine{k}', bm, lambda v, info=info: VINE_D.lerp(LEAF_L, 0.35 + 0.65 * smooth(-0.6, 0.8, info[v][2])), 0.02))
    for k, s in enumerate((0.12, 0.24, 0.36, 0.52, 0.64, 0.76, 0.86)):
        a = k * 2.2
        dv = (e1 * math.cos(a) + e2 * math.sin(a) + SD * 0.6).normalized()
        p = SB + (ST - SB) * s + (dv - SD * dv.dot(SD)).normalized() * 0.04
        parts.append(obj(f'Thorn{k}', drop(V((0, 0, 0)), 0.03, 0.09, 0.5, seg=6, rings=4),
                         lambda v: V((0.72, 0.22, 0.24)).lerp(V((1.0, 0.88, 0.7)), smooth(0.0, 0.08, v.co.z)), 0.012, frame(p, dv)))
    for k, (s, sd) in enumerate(((0.6, 1), (0.74, -1))):
        p = SB + (ST - SB) * s
        out = e1 * sd
        pts = [p + out * (0.03 + 0.24 * q) + SD * (0.12 * q - 0.04 * q * q) for q in (j / 7 for j in range(8))]
        parts.append(blade(f'SLeaf{k}', pts, petal_w(0.075), lambda q: 0.018, -e2, leaf_col(), 8, 0.2, 0.014))
    bm = torus(0.085, 0.036, 18, 6)
    bm.transform(Matrix.Translation(ST) @ SD.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    parts.append(obj('Collar', bm, GOLD, 0.016))
    for k in range(3):
        a = k / 3 * TAU + 0.4
        ev = e1 * math.cos(a) + e2 * math.sin(a)
        pts = bezier([ST + ev * 0.04, ST + ev * 0.2 + SD * 0.06, ST + ev * 0.2 + SD * 0.22, ST + ev * 0.1 + SD * 0.3], 8)
        parts.append(blade(f'Tendril{k}', pts, lambda q: 0.026 * (1 - 0.6 * q), lambda q: 0.026 * (1 - 0.6 * q), ev, lambda *a: VINE, 6, 0, 0.014))
    parts.append(obj('Seed', drop(V((0, 0, 0)), 0.14, 0.17, 0.95, seg=14, rings=8), V((1, 1, 1)), 0.02, frame(ST + SD * 0.2, SD), mat='SEED'))
    parts.append(obj('SeedSh', ell((0.03, 0.03, 0.045), 8, 5), xf=frame(ST + SD * 0.25 + V((-0.06, -0.09, 0)), V((0, -1, 0))), mat='SHINE'))
    return parts


def mirror():
    """A gold hand mirror held up at the face: oval frame, pale glass with a shine streak, a heart gem on top."""
    hd = V((-0.12, -0.1, 1)).normalized()
    MC = HAND_L + hd * 0.38
    fr = frame(MC, V((0.55, -0.75, 0.3)).normalized())
    parts = []
    bm, _ = sweep([(HAND_L - hd * 0.1 + hd * (0.24 * q), 0.03, 0.03) for q in (j / 6 for j in range(7))], lambda i, p, t: V((0, -1, 0)), 8)
    parts.append(obj('Handle', bm, lambda v: GOLD, 0.016))
    bm = torus(0.18, 0.032, 22, 5)
    for v in bm.verts:
        v.co.y *= 1.25
    parts.append(obj('MFrame', bm, lambda v: GOLD_L if v.co.z > 0.015 else GOLD, 0.018, fr))
    parts.append(obj('MBack', ell((0.18, 0.225, 0.025), 16, 6), GOLD_D, 0.015, fr @ T(0, 0, -0.022)))
    parts.append(obj('Glass', ell((0.165, 0.21, 0.02), 16, 8),
                     lambda v: V((1, 1, 1)) if abs(v.co.x + v.co.y * 0.7 + 0.03) < 0.03 else V((0.62, 0.86, 0.98)).lerp(V((0.85, 0.96, 1.0)), smooth(-0.2, 0.2, v.co.y)), 0, fr))
    for s in (-1, 1):
        parts.append(obj(f'Heart{s}', ell((0.035, 0.035, 0.03), 10, 6), xf=fr @ T(s * 0.025, 0.285, 0.01), mat='GEM'))
    parts.append(obj('HeartTip', drop(V((0, 0, 0)), 0.042, 0.06, 0.6, seg=10, rings=6), xf=fr @ T(0, 0.27, 0.01) @ Matrix.Rotation(PI / 2, 4, 'X'), mat='GEM'))
    return parts


# ------------------------------------------------------------------ the pot, soil and leaf skirt
POT_ROWS = [(0.36, 0.0), (0.46, 0.02), (0.48, 0.07), (0.46, 0.12), (0.44, 0.165), (0.47, 0.2), (0.51, 0.25), (0.56, 0.31),
            (0.6, 0.37), (0.63, 0.42), (0.655, 0.43), (0.66, 0.465), (0.655, 0.5), (0.635, 0.51), (0.632, 0.535), (0.625, 0.56),
            (0.612, 0.585), (0.595, 0.61), (0.572, 0.63), (0.58, 0.66), (0.68, 0.685), (0.745, 0.73), (0.77, 0.79),
            (0.745, 0.855), (0.69, 0.87), (0.645, 0.845), (0.625, 0.8)]


def pot():
    def rfun(a, r, z):
        return r * (1 + 0.025 * math.cos(8 * a)) if z >= 0.73 and r >= 0.68 else r

    def col(v):
        x, y, z = v.co
        a, r = math.atan2(y, x), math.hypot(x, y)
        if z < 0.17:
            return GOLD_D.lerp(GOLD, smooth(0.0, 0.08, z)) if z < 0.1 else GOLD_L
        if 0.425 < z < 0.505:
            return GOLD_L if 0.452 < z < 0.478 else GOLD
        if z > 0.83 or (z > 0.79 and r < 0.66):
            return GOLD
        if 0.505 <= z < 0.635:                         # cream glaze scallops above the band
            return GLAZE if z < 0.53 + 0.07 * abs(math.sin(5 * a)) else TERRA.lerp(TERRA_L, 0.4)
        if z >= 0.635:
            return TERRA.lerp(TERRA_L, smooth(0.66, 0.8, z))
        c = TERRA_D.lerp(TERRA, smooth(0.17, 0.42, z))
        return c * 0.8 if math.cos(12 * a) > 0.55 else c   # flutes
    parts = [obj('Pot', lathe(POT_ROWS, 24, rfun, (0, 0, 0), (0, 0, 0.8)), col, 0.06)]
    for k in range(4):
        a = PI / 4 + k * PI / 2
        parts.append(obj(f'Foot{k}', ell((0.1, 0.1, 0.085), 8, 5), lambda v: GOLD if v.co.z < 0.03 else GOLD_L, 0.025, T(math.cos(a) * 0.45, math.sin(a) * 0.45, 0.06)))
    for k in range(16):
        a = -PI / 2 + (k + 0.5) / 16 * TAU
        if abs(math.cos(a)) < 0.2 and math.sin(a) < 0:
            continue
        parts.append(obj(f'Stud{k}', ell((0.028, 0.028, 0.028), 6, 4), GOLD_L, 0, T(math.cos(a) * 0.668, math.sin(a) * 0.668, 0.465)))
    fr = frame(V((0, -0.67, 0.465)), V((0, -1, 0.1)))
    parts.append(obj('Plaque', ell((0.11, 0.1, 0.03), 16, 8), lambda v: GOLD_L if v.co.z > 0.012 else GOLD, 0.016, fr))
    for s in (-1, 1):
        parts.append(obj(f'PHeart{s}', ell((0.034, 0.032, 0.025), 10, 6), xf=fr @ T(s * 0.026, 0.02, 0.03), mat='GEM'))
    parts.append(obj('PHeartTip', drop(V((0, 0, 0)), 0.04, 0.055, 0.5, seg=10, rings=6), xf=fr @ T(0, 0.005, 0.03) @ Matrix.Rotation(PI / 2, 4, 'X'), mat='GEM'))
    rnd = random.Random(3)
    soil = ell((0.63, 0.63, 0.07), 24, 6)
    for v in soil.verts:
        if v.co.z < 0:
            v.co.z *= 0.3
    parts.append(obj('Soil', soil, lambda v: V((0.42, 0.27, 0.15)) if rnd.random() < 0.18 else V((0.28, 0.16, 0.09)), 0, T(0, 0, 0.8)))
    for k, (a, rr, sz) in enumerate(((-2.3, 0.45, 0.06), (-0.7, 0.5, 0.05), (2.6, 0.42, 0.055))):
        parts.append(obj(f'Pebble{k}', ell((sz, sz * 0.9, sz * 0.6), 8, 5), V((0.72, 0.7, 0.68)), 0.012, T(math.cos(a) * rr, math.sin(a) * rr, 0.84)))
    return toon.join(parts, 'Pot')


def skirt():
    out = []
    for i, deg in enumerate((-40, -140, 15, 165, 90, 52, 128)):
        a = math.radians(deg)
        d = V((math.cos(a), math.sin(a), 0))
        pts = bezier([d * 0.18 + UP * 0.8, d * 0.48 + UP * 1.0, d * 0.8 + UP * 0.94, d * 0.95 + UP * 0.68], 8)
        out.append(blade(f'Skirt{i}', pts, petal_w(0.27), lambda s: 0.03, UP, leaf_col(), 6, 0.15, 0.03))
    return toon.join(out, 'Skirt')


def doily():
    """A lace doily under the pot: cream, scalloped, two pink lace rings and a pink edge; outline as a flat band.
    Rows sit on the ring edges so the painted rings stay crisp."""
    NA, R = 64, 1.45
    edge = lambda a: R * (1 + 0.05 * abs(math.cos(8 * a)) ** 0.5)
    fr = [0.0, 0.3, 0.5, 0.505, 0.56, 0.565, 0.76, 0.765, 0.86, 0.865, 0.94, 0.945, 1.0]
    def col(f, a):
        if f > 0.942:
            return V((1.0, 0.62, 0.78))                               # pink trim
        if 0.502 < f < 0.563:
            return V((1.0, 0.78, 0.86))                               # inner lace ring
        if 0.762 < f < 0.863:
            return V((0.93, 0.86, 0.8)) if math.cos(16 * a) > 0 else V((1.0, 0.8, 0.88))   # outer lace band
        return V((1.0, 0.97, 0.9)) if f > 0.3 else V((0.96, 0.9, 0.82))
    bm, cols = bmesh.new(), {}
    ctr = bm.verts.new(V((0, 0, 0.035))); cols[ctr] = col(0, 0)
    grid = []
    for f in fr[1:]:
        row = []
        for i in range(NA):
            a = i / NA * TAU
            v = bm.verts.new(V((math.cos(a) * edge(a) * f, math.sin(a) * edge(a) * f, 0.035 - 0.015 * f ** 4)))
            cols[v] = col(f, a); row.append(v)
        grid.append(row)
    for i in range(NA):
        bm.faces.new((ctr, grid[0][i], grid[0][(i + 1) % NA]))
    for ra, rb in zip(grid, grid[1:]):
        for i in range(NA):
            bm.faces.new((ra[i], rb[i], rb[(i + 1) % NA], ra[(i + 1) % NA]))
    lace = obj('Doily', bm, lambda v: cols[v])
    bm = bmesh.new()
    ins = [bm.verts.new(V((math.cos(a) * edge(a), math.sin(a) * edge(a), 0.02))) for a in (i / NA * TAU for i in range(NA))]
    outs = [bm.verts.new(V((math.cos(a) * edge(a) * 1.03, math.sin(a) * edge(a) * 1.03, 0.004))) for a in (i / NA * TAU for i in range(NA))]
    for i in range(NA):
        bm.faces.new((ins[i], outs[i], outs[(i + 1) % NA], ins[(i + 1) % NA]))
    return toon.join([lace, obj('DoilyRim', bm, mat='OUT')], 'Doily')


# ------------------------------------------------------------------ presence: bees, drifting petals, pollen
BEES = [(math.radians(a), 1.55, z) for a, z in ((25, 2.45), (150, 1.25), (265, 1.95))]


def bee(i, a, R, z):
    rh = V((math.cos(a), math.sin(a), 0)); th = UP.cross(rh)
    X = Matrix.Translation(rh * R + UP * z) @ Matrix((rh, th, UP)).transposed().to_4x4()
    RX = Matrix.Rotation(-PI / 2, 4, 'X')     # body built along z, laid along the heading
    body = [obj(f'Bee{i}', ell((0.085, 0.08, 0.12), 10, 8), lambda v: BEE_Y if int((v.co.z + 0.2) / 0.05) % 2 else BEE_K, 0.018, X @ RX),
            obj(f'BeeH{i}', ell((0.062, 0.056, 0.058), 10, 5), BEE_K, 0.015, X @ T(0, 0.13, 0.015)),
            obj(f'BeeSt{i}', drop(V((0, 0, 0)), 0.025, 0.06, 0.5, seg=8, rings=4), BEE_K, 0.01, X @ T(0, -0.12, 0) @ Matrix.Rotation(PI / 2, 4, 'X'))]
    for s in (-1, 1):
        body.append(obj(f'BeeE{i}{s}', ell((0.022, 0.015, 0.026), 8, 5), xf=X @ T(s * 0.028, 0.178, 0.03), mat='SHINE'))
    wings = [obj(f'Wing{i}{s}', ell((0.095, 0.05, 0.01), 10, 4), (0.9, 0.97, 1.0), 0.012, X @ T(s * 0.075, -0.015, 0.09) @ Matrix.Rotation(s * 0.35, 4, 'Y'))
             for s in (-1, 1)]
    return toon.join(body, f'Bee{i}'), toon.join(wings, f'Wings{i}'), rh * R + UP * z, rh


def drifters():
    rnd = random.Random(7)
    out = []
    for i in range(5):
        a = i / 5 * TAU + 0.3
        p = V((math.cos(a) * 1.6, math.sin(a) * 1.6, 0.55 + 0.25 * (i % 3)))
        d = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.3, 0.3))).normalized()
        n = d.cross(V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 1))).normalized()
        if n.z < 0:
            n = -n
        out.append(petal(f'Drift{i}', p - d * 0.1, d, n, 0.24, 0.13, 0.016, 0.06, [(0, MAG), (0.6, PINK), (1, PALE)], 0.3, 6, 7, 0.012, False))
    return toon.join(out, 'Drifters')


def pollen():
    out = []
    for i in range(8):
        a = i / 8 * TAU + 0.15
        p = V((math.cos(a) * 1.3, math.sin(a) * 1.3, 1.5 + 0.35 * (i % 4)))
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=4, v_segments=2, radius=1)
        for v in bm.verts:
            v.co = V((v.co.x * 0.075, v.co.y * 0.025, v.co.z * 0.075))
        out.append(obj(f'Spark{i}', bm, xf=frame(p, V((0, -1, 0.7)), spin=0.785 * (i % 2)), mat='POLLEN', flat=True))
    return toon.join(out, 'Pollen')


# ------------------------------------------------------------------ build and rig
def build():
    toon.reset()
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    M.update(GOO=toon.mat('Goo', (1, 1, 1), 0.35, vcol=True), OUT=toon.outline_mat((0.2, 0.04, 0.14)),
             SHINE=toon.mat('Shine', (1, 1, 1), 0.2, emit=(1, 1, 1)),
             SEED=toon.mat('GlowSeed', (0.62, 0.95, 0.18), 0.4, emit=(0.5, 0.9, 0.08)),
             GEM=toon.mat('GlowGem', (1.0, 0.35, 0.7), 0.4, emit=(1.0, 0.3, 0.65)),
             POLLEN=toon.mat('GlowPollen', (1.0, 0.92, 0.45), 0.4, emit=(1.0, 0.9, 0.4)))

    core, tiara, TIC, inner, eyes, petals = bloom()
    core = toon.join([core, ruff()], 'Bloom')
    stem_o = stem()
    armR = toon.join([leaf_arm('ArmR', SH_R, HAND_R, V((0.3, 0, 0))), grip('GripR', HAND_R, SD), *sceptre()], 'ArmR')
    hd = V((-0.12, -0.1, 1)).normalized()
    armL = toon.join([leaf_arm('ArmL', SH_L, HAND_L, V((-0.3, 0, 0))), grip('GripL', HAND_L, hd), *mirror()], 'ArmL')
    pot_o, skirt_o = toon.join([pot(), doily()], 'Pot'), skirt()
    bees = [bee(i, *b) for i, b in enumerate(BEES)]
    drift, pol = drifters(), pollen()

    B = lambda h, parent, L=0.3: (tuple(h), tuple(V(h) + V((0, 0, L))), parent)
    bones = {
        'root': B((0, 0, 0), None),
        'pot': B((0, 0, 0.05), 'root'),
        'skirt': B((0, 0, 0.8), 'root'),
        'stem1': B((0, 0, 0.75), 'root', 0.35),
        'stem2': B((0, 0, 1.1), 'stem1', 0.4),
        'head': B(NECK, 'stem2', 0.4),
        'inner': B(HC, 'head'),
        'tiara': B(TIC, 'head', 0.2),
        'armL': B(SH_L, 'stem2', 0.2), 'armR': B(SH_R, 'stem2', 0.2),
        'beeOrb': B((0, 0, 1.7), 'root'),
        'orbA': B((0, 0, 0.9), 'root'), 'orbB': B((0, 0, 2.0), 'root'),
    }
    rolls = {}
    for s, (o, p) in zip(('L', 'R'), eyes):
        bones['eye' + s] = (tuple(p), tuple(p + HUP * 0.2), 'head'); rolls['eye' + s] = NRM
    PET = []
    for k, (o, b, d) in enumerate(petals):
        nm = f'pO{k}' if k < 10 else f'pM{k - 10}'
        bones[nm] = (tuple(b), tuple(b + d * 0.3), 'head'); rolls[nm] = NRM
        PET.append(nm)
    for i, (bo, wo, p, rh) in enumerate(bees):
        bones[f'bee{i}'] = B(p, 'beeOrb', 0.2); rolls[f'bee{i}'] = rh.cross(UP)
        bones[f'wing{i}'] = B(p, f'bee{i}', 0.15); rolls[f'wing{i}'] = rh.cross(UP)

    arm = bpy.data.armatures.new('FlowerRig')
    r = bpy.data.objects.new('FlowerQueen', arm)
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
    A_ = lambda co: smooth(0.95, 1.2, co.z)
    B_ = lambda co: smooth(1.5, 1.7, co.z)
    weigh(stem_o, {'stem1': lambda co: 1 - A_(co), 'stem2': lambda co: A_(co) * (1 - B_(co)), 'head': lambda co: A_(co) * B_(co)})
    weigh(core, {'head': one}); weigh(inner, {'inner': one}); weigh(tiara, {'tiara': one})
    weigh(eyes[0][0], {'eyeL': one}); weigh(eyes[1][0], {'eyeR': one})
    weigh(armL, {'armL': one}); weigh(armR, {'armR': one})
    weigh(pot_o, {'pot': one}); weigh(skirt_o, {'skirt': one})
    weigh(drift, {'orbA': one}); weigh(pol, {'orbB': one})
    for (o, b, d), nm in zip(petals, PET):
        weigh(o, {nm: one})
    for i, (bo, wo, p, rh) in enumerate(bees):
        weigh(bo, {f'bee{i}': one}); weigh(wo, {f'wing{i}': one})
    objs = [core, inner, tiara, eyes[0][0], eyes[1][0], stem_o, armL, armR, pot_o, skirt_o, drift, pol] + [x[0] for x in petals] + [b[0] for b in bees] + [b[1] for b in bees]
    per = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs}
    print('TRIS', sum(per.values()), sorted(per.items(), key=lambda kv: -kv[1])[:14])
    mesh = toon.join(objs, 'FlowerMesh')
    mesh.parent = r
    mesh.modifiers.new('Armature', 'ARMATURE').object = r
    return r, list(bones), PET


# ------------------------------------------------------------------ animation
def full(names, k):
    """Every listed bone keys every channel, so switching actions never leaves a stale pose."""
    return {b: {'location': k.get(b, {}).get('location', (0, 0, 0)), 'rotation_euler': k.get(b, {}).get('rotation_euler', (0, 0, 0)),
                'scale': k.get(b, {}).get('scale', (1, 1, 1))} for b in names}


def idle(f, PET):
    t = f / 48 * TAU
    blink = 1 - 0.9 * max(0.0, 1 - abs(f - 34) / 3)
    k = {
        'pot': {'scale': (1 + 0.01 * math.sin(2 * t), 1 - 0.012 * math.sin(2 * t), 1 + 0.01 * math.sin(2 * t))},
        'skirt': {'scale': (1 + 0.04 * math.sin(2 * t + 0.5), 1 - 0.06 * math.sin(2 * t + 0.5), 1 + 0.04 * math.sin(2 * t + 0.5))},
        'stem1': {'rotation_euler': (0.02 * math.sin(t + 0.4), 0, 0.045 * math.sin(t))},
        'stem2': {'rotation_euler': (0.03 * math.sin(2 * t), 0, 0.06 * math.sin(t - 0.5))},
        'head': {'rotation_euler': (0.05 * math.sin(2 * t + 1.0), 0.07 * math.sin(t - 0.3), 0.08 * math.sin(t - 1.0))},
        'inner': {'scale': (1 + 0.05 * math.sin(2 * t + 2),) * 3},
        'tiara': {'rotation_euler': (0.04 * math.sin(2 * t + 2.2), 0, 0.05 * math.sin(t + 0.5))},
        'eyeL': {'scale': (1, blink, 1)}, 'eyeR': {'scale': (1, blink, 1)},
        'armR': {'rotation_euler': (0.08 * math.sin(2 * t), 0.06 * math.sin(t + 1), 0.12 * math.sin(t + 0.3))},          # waves the sceptre
        'armL': {'rotation_euler': (0.06 * math.sin(2 * t + 1), 0.12 * math.sin(t - 0.4), -0.06 * math.sin(t + 1.5))},    # admires herself
        'beeOrb': {'rotation_euler': (0, t, 0)},
        'orbA': {'rotation_euler': (0, -t, 0), 'location': (0, 0.06 * math.sin(2 * t), 0)},
        'orbB': {'rotation_euler': (0, t, 0), 'scale': (0.92 + 0.16 * (0.5 + 0.5 * math.sin(2 * t)),) * 3},             # pollen puffs out and settles
    }
    for i in range(3):
        k[f'bee{i}'] = {'location': (0.08 * math.sin(2 * t + i * 2), 0.1 * math.sin(3 * t + i * 2), 0)}
        k[f'wing{i}'] = {'scale': (1 - 0.7 * abs(math.sin(12 * t + i)), 1, 1)}
    for j, nm in enumerate(PET):
        if nm.startswith('pO'):
            k[nm] = {'rotation_euler': (0.09 * math.sin(2 * t - j / 10 * TAU), 0, 0)}
        else:
            k[nm] = {'rotation_euler': (0.11 * math.sin(2 * t - (j - 10) / 8 * TAU + 1.2), 0, 0)}
    return k


DIE_N = 36


def die(f):
    p = f / DIE_N
    shock = math.sin(PI * min(1.0, p / 0.2))
    wilt = smooth(0.22, 0.95, p)
    close = smooth(0.5, 0.8, p)
    gone = max(0.02, 1 - smooth(0.6, 1.0, p))
    k = {
        'pot': {'scale': (1 + 0.05 * shock, 1 - 0.07 * shock, 1 + 0.05 * shock)},
        'skirt': {'scale': (1 + 0.22 * wilt, 1 - 0.55 * wilt, 1 + 0.22 * wilt)},
        'stem1': {'location': (0, -0.42 * wilt, 0), 'rotation_euler': (0.08 * wilt, 0, 0.3 * wilt)},
        'stem2': {'rotation_euler': (-0.12 * shock + 0.2 * wilt, 0, 0.55 * wilt)},
        'head': {'rotation_euler': (-0.3 * shock + 0.55 * wilt, 0, 0.75 * wilt)},
        'inner': {'scale': (1 + 0.15 * shock - 0.3 * wilt,) * 3},
        'eyeL': {'scale': (1 + 0.25 * shock, max(0.1, 1 + 0.3 * shock - 1.2 * close), 1 + 0.25 * shock)},
        'eyeR': {'scale': (1 + 0.25 * shock, max(0.1, 1 + 0.3 * shock - 1.2 * close), 1 + 0.25 * shock)},
        'armR': {'rotation_euler': (-0.3 * shock + 0.2 * wilt, 0, 0.5 * shock - 0.9 * wilt)},
        'armL': {'rotation_euler': (-0.3 * shock + 0.2 * wilt, 0, -0.5 * shock + 0.6 * wilt)},
        'beeOrb': {'rotation_euler': (0, 3 * p, 0)},
        'orbA': {'rotation_euler': (0, -2 * p, 0), 'scale': ((1 + 0.6 * p) * gone,) * 3},
        'orbB': {'rotation_euler': (0, 2 * p, 0), 'scale': ((1 + 0.8 * p) * gone,) * 3},
    }
    for i in range(3):
        e = smooth(0.1, 0.8, p)
        k[f'bee{i}'] = {'location': (1.4 * e, 0.6 * e + 0.1 * math.sin(p * 9 + i), 0), 'scale': (gone,) * 3}
        k[f'wing{i}'] = {'scale': (1 - 0.7 * abs(math.sin(PI * f / 2 + i)), 1, 1)}
    return k


def fall_keys(r, frames, specs):
    """Bones that come loose in 'die' (petals, the tiara): ride the head until released, then fall to a resting pose
    on the ground in world space. specs: [(bone, release frame, frames to land, ground point, ground rotation, pop, flutter, shrivel)]."""
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    rest = {b.name: b.matrix_local.copy() for b in r.data.bones}
    att = {}   # where each loose bone sits when it just rides its parent (the loose bones have no children)
    for f in frames:
        sc.frame_set(f)
        pbs = r.evaluated_get(dg).pose.bones
        att[f] = {nm: pbs[nm].parent.matrix @ rest[pbs[nm].parent.name].inverted() @ rest[nm] for nm, *_ in specs}
    last = {}
    for f in frames:
        for i, (nm, rel, dur, G, Rg, pop, wob, shrink) in enumerate(specs):
            if f <= rel:
                W = att[f][nm] @ Matrix.Rotation(0.12 * math.sin(f * 2.3 + i) * smooth(2, 5, f), 4, 'X')   # trembling
            else:
                A = att[rel][nm]
                u = min(1.0, (f - rel) / dur)
                P0, q0 = A.to_translation(), A.to_quaternion()
                pos = P0.lerp(G, smooth(0, 1, u))
                pos.z = P0.z + (G.z - P0.z) * u * u + pop * 4 * u * (1 - u)
                side = V((-(G - P0).y, (G - P0).x, 0))
                side = side.normalized() if side.length > 1e-4 else V((1, 0, 0))
                sway = math.sin(u * TAU * 1.25) * (1 - u)
                pos += side * wob * sway
                q = Quaternion(side, 2.5 * wob * sway) @ q0.slerp(Rg, smooth(0, 1, u))
                W = Matrix.Translation(pos) @ q.to_matrix().to_4x4() @ Matrix.Scale(1 - shrink * smooth(0, 1, u), 4)
            loc, rot, scl = (att[f][nm].inverted() @ W).decompose()
            e = rot.to_euler('XYZ', last[nm]) if nm in last else rot.to_euler('XYZ')
            last[nm] = e
            pb = r.pose.bones[nm]
            pb.location, pb.rotation_euler, pb.scale = loc, e, scl
            for ch in ('location', 'rotation_euler', 'scale'):
                pb.keyframe_insert(ch, frame=f)


def animate(r, names, PET):
    toon.action(r, 'idle', [(f, full(names, idle(f, PET))) for f in range(0, 49)])
    loose = PET + ['tiara']
    toon.action(r, 'die', [(f, full([n for n in names if n not in loose], die(f))) for f in range(0, DIE_N + 1)])
    # petals land in a ring round the pot, each on the side it fell from, released one by one in a shuffled order
    rnd = random.Random(21)
    rest = {b.name: b.matrix_local for b in r.data.bones}
    spots = []
    for j in range(len(PET)):
        a = -PI / 2 + (j / (len(PET) - 1) - 0.5) * TAU * 0.86
        rr = 1.05 + 0.22 * ((j * 7) % 3) / 2
        spots.append((V((math.cos(a) * rr, math.sin(a) * rr, 0.06)), a + rnd.uniform(-0.6, 0.6)))
    by_x = sorted(PET, key=lambda nm: (rest[nm] @ V((0, 0.4, 0))).x)
    spots.sort(key=lambda s: s[0].x)
    order = PET[:]
    rnd.shuffle(order)
    specs = []
    for nm, (G, psi) in zip(by_x, spots):
        y = V((math.cos(psi), math.sin(psi), 0)); z = UP
        Rg = Matrix((y.cross(z), y, z)).transposed().to_quaternion()
        rel = 4 + round(order.index(nm) * 1.3)
        specs.append((nm, rel, 8, G, Rg, 0.12, 0.14, 0.4))
    tq = (Euler((-1.25, 0, 0.45)).to_matrix() @ rest['tiara'].to_3x3()).to_quaternion()
    specs.append(('tiara', 5, 13, V((0.62, -1.08, 0.15)), tq, 0.75, 0.0, 0.0))
    fall_keys(r, range(0, DIE_N + 1), specs)


if __name__ == '__main__':
    rig, names, PET = build()
    animate(rig, names, PET)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
    print('TRIANGLES', tris)
    toon.export(rig, 'boss-flower')
