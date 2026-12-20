# Wax Tyrant, HD boss version (fire zone): a grumpy royal candle standing in a brass dish. Thick cream drips over red
# fluted wax, a melting crown, flame hair with a white-hot core, a wax moustache, an ermine-trimmed cape, a lit match
# for a sword, two little candle minions and orbiting embers. Dies by melting into a puddle as the flame puffs to smoke.
# The simple version in elem_bosses.py (candle) is the design reference. Exports field3d/assets/bosses/boss-candle.glb.
# Run: blender --background --python tools/blender/boss_candle.py
import sys, os, math, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import drop, part
from elem_bosses import tube, bezier, torus, smooth, loop_keys, die_keys
from mathutils import Vector as V, Matrix

TAU, PI = math.tau, math.pi
FRONT = -PI / 2                      # the model faces -Y
TOP, ZB = 2.05, 0.1                  # candle top and bottom
TILT_C = V((0, 0, 0.2))              # the whole candle leans back a little: haughty, and the face tips up to the camera
TILT = Matrix.Translation(TILT_C) @ Matrix.Rotation(-0.13, 4, 'X') @ Matrix.Translation(-TILT_C)

WAX_LO, WAX_HI = V((0.5, 0.05, 0.09)), V((0.95, 0.27, 0.26))
CREAM, PEACH = V((1.0, 0.95, 0.82)), V((1.0, 0.78, 0.58))
GOLD, GOLD_HI, GOLD_LO = V((1.0, 0.72, 0.2)), V((1.0, 0.9, 0.5)), V((0.7, 0.4, 0.1))
SOOT = V((0.14, 0.07, 0.07))
FIRE_ST = [(0, V((1.0, 0.72, 0.16))), (0.45, V((1.0, 0.42, 0.08))), (1, V((0.86, 0.12, 0.06)))]

toon.reset()
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
GOO = toon.mat('Goo', (1, 1, 1), 0.35, vcol=True)
OUT = toon.outline_mat((0.2, 0.04, 0.03))
INK = toon.mat('Ink', (0.04, 0.03, 0.05), 0.3)
SHINE = toon.mat('Shine', (1, 1, 1), 0.2)
FIRE = toon.mat('GlowFire', (1, 1, 1), 0.4, vcol=True, emit=(0.7, 0.25, 0.04))   # outer flame: gradient + warm glow
GLOW = toon.mat('Glow', (1.0, 0.8, 0.22), 0.4, emit=(1.0, 0.7, 0.15))
IRIS = toon.mat('GlowIris', (1.0, 0.55, 0.08), 0.4, emit=(1.0, 0.45, 0.05))
CORE = toon.mat('GlowCore', (1.0, 0.97, 0.8), 0.3, emit=(1.0, 0.95, 0.75))
for m in (IRIS, CORE):
    m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.0


# ------------------------------------------------------------------ helpers
def adiff(a, b):
    return (a - b + PI) % TAU - PI


def ring_pt(a, r, z):
    return V((math.cos(a) * r, math.sin(a) * r, z))


def lerp_stops(st, t):
    t = max(0.0, min(1.0, t))
    for (a, ca), (b, cb) in zip(st, st[1:]):
        if t <= b:
            return ca.lerp(cb, (t - a) / (b - a))
    return st[-1][1]


def grid(f, nu, rows, wrap=True, wrapv=False, pole0=None, pole1=None):
    """Quad grid: f(u, row) -> point, u = 0..1 around, one ring per row. Returns bm and {vert: (u, row fraction)}."""
    bm = bmesh.new(); info = {}
    cols = nu if wrap else nu + 1
    R = []
    for j, row in enumerate(rows):
        ring = []
        for i in range(cols):
            p = bm.verts.new(f(i / nu, row)); info[p] = (i / nu, j / max(1, len(rows) - 1)); ring.append(p)
        R.append(ring)
    for A, B in list(zip(R, R[1:])) + ([(R[-1], R[0])] if wrapv else []):
        for i in range(nu):
            k = (i + 1) % cols
            bm.faces.new((A[i], A[k], B[k], B[i]))
    for pole, ring, first in ((pole0, R[0], True), (pole1, R[-1], False)):
        if pole is not None:
            c = bm.verts.new(pole); info[c] = (0, 0 if first else 1)
            for i in range(nu):
                k = (i + 1) % cols
                bm.faces.new((ring[k], ring[i], c) if first else (ring[i], ring[k], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm, info


def ball(c, r, seg=12, rings=8, sz=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    for v in bm.verts:
        v.co = V((v.co.x * r, v.co.y * r, v.co.z * (sz or r))) + c
    return bm


def frame(n, roll=0.0):
    """(side, normal, up) on a surface facing n; roll turns it counter-clockwise as seen from the front."""
    side = V((0, 0, 1)).cross(n).normalized()
    up = n.cross(side).normalized()
    c, s = math.cos(roll), math.sin(roll)
    return side * c + up * s, n, up * c - side * s


def ell(c, size, fr, seg=16, rings=10, shape=None):
    side, n, up = fr
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        if shape:
            x, y, z = shape(x, y, z)
        v.co = c + side * (x * size[0]) + n * (y * size[1]) + up * (z * size[2])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def P(name, bm, col, hull=0.04, smooth_=True, mats=None):
    """A painted part with its outline hull (hull=0: none)."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    colour = col if callable(col) else (lambda v, c=col: c)
    if hull:
        return part(name, bm, mats or [GOO, OUT], colour, hull, smooth_)
    toon.paint(bm, colour)
    return toon.to_obj(name, bm, mats or [GOO], smooth_)


def flat(name, bm, material, smooth_=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return toon.to_obj(name, bm, [material], smooth_)


def Rz(z):
    """Candle radius by height: a slight belly and a pooled wax foot."""
    t = max(0.0, min(1.0, (z - ZB) / (TOP - ZB)))
    return 0.58 + 0.035 * math.sin(PI * t) + 0.1 * math.exp(-max(0.0, z - ZB) / 0.09)


def flute_amt(a):   # fluted sides, smoothed out on the front where the face sits
    return smooth(0.62, 1.15, abs(adiff(a, FRONT)))


def Rc(z, a):
    return Rz(z) * (1 + 0.03 * math.cos(10 * a) * flute_amt(a))


def wax(v):
    x, y, z = v.co
    a = math.atan2(y, x)
    c = WAX_LO.lerp(WAX_HI, smooth(ZB, TOP - 0.25, z))
    g = (1 - math.cos(10 * a)) * 0.5 * flute_amt(a)   # grooves darker
    return c.lerp(c * 0.7, g * 0.75)


# ------------------------------------------------------------------ candle body
zs = [ZB + (TOP - 0.03 - ZB) * (j / 14) ** 0.9 for j in range(15)]
body_bm, _ = grid(lambda u, z: ring_pt(u * TAU, Rc(z, u * TAU), z), 60, zs, pole0=V((0, 0, ZB)), pole1=V((0, 0, TOP - 0.03)))
ray = toon.to_obj('BodyRay', body_bm.copy(), [GOO])
candle = [P('Body', body_bm, wax, 0.075)]


def surf(x, z):
    hit, p, n, _ = ray.ray_cast(V((x, -5, z)), V((0, 1, 0)))
    assert hit, ('face miss', x, z)
    return p, n


# --- cream wax cap: a thick shell over the top rim with a wavy, drippy lower edge
DRIPS = [(-96, 0.13, 0.045), (-38, 0.42, 0.065), (-5, 0.3, 0.06), (25, 0.62, 0.07), (65, 0.4, 0.06), (100, 0.78, 0.07),
         (140, 0.5, 0.065), (178, 0.36, 0.06), (218, 0.66, 0.07), (-135, 0.34, 0.06)]


def cap_L(a):
    L = 0.15 + 0.035 * math.sin(3 * a + 1.0) + 0.025 * math.sin(7 * a + 0.3)
    for d, ln, w in DRIPS:
        t = adiff(a, math.radians(d)) / (w * 3.6)
        if abs(t) < 1:
            L += 0.07 * (0.5 + 0.5 * math.cos(PI * t))
    return L


def side_row(s):
    def f(a):
        z = TOP - 0.01 - (cap_L(a) - 0.01) * s
        return Rc(z, a) + 0.045, z
    return f


def edge_row(dr, dz):
    def f(a):
        e = TOP - cap_L(a)
        return Rc(e, a) + dr, e + dz
    return f


cap_rows = [(lambda a, q=q: (Rc(TOP, a) * q, TOP + 0.05 * q * q)) for q in (0.3, 0.65, 0.88)]
cap_rows += [lambda a: (Rc(TOP, a) - 0.015, TOP + 0.07), lambda a: (Rc(TOP, a) + 0.03, TOP + 0.045),
             lambda a: (Rc(TOP, a) + 0.048, TOP - 0.01)]
cap_rows += [side_row(k / 4) for k in range(1, 5)]
cap_rows += [edge_row(0.03, -0.03), edge_row(0.0, -0.036), edge_row(-0.025, -0.012), edge_row(-0.035, 0.05),
             lambda a: (Rc(TOP, a) - 0.04, TOP - 0.13)]
cap_bm, cap_info = grid(lambda u, row: ring_pt(u * TAU, *row(u * TAU)), 64, cap_rows, pole0=V((0, 0, TOP)), pole1=V((0, 0, TOP - 0.13)))


def cap_col(v):
    j = cap_info[v][1]
    if j < 0.1:   # molten pool around the wick
        return V((1.0, 0.86, 0.5))
    return CREAM.lerp(PEACH, smooth(0.4, 0.75, j) * 0.55)


candle.append(P('Cap', cap_bm, cap_col, 0.05))


def drip(name, a, ln, w, z0=None, bulb=True):
    z0 = z0 if z0 is not None else TOP - cap_L(a) + 0.05
    pts = []
    for i in range(9):
        s = i / 8
        z = z0 - ln * s
        aa = a + 0.02 * math.sin(s * 5 + a * 3)
        r = w * (0.75 + (0.6 * smooth(0.45, 0.95, s) if bulb else 0.2 * s))   # swells into a bulb at the end
        pts.append((ring_pt(aa, Rc(z, aa) + r * 0.55, z), r))
    bm, along = tube(pts, 8)
    return P(name, bm, lambda v: CREAM.lerp(PEACH, along[v][0] * 0.7), 0.035)


for i, (d, ln, w) in enumerate(DRIPS):
    candle.append(drip(f'Drip{i}', math.radians(d), ln, w))
for i, d in enumerate((-22, 200)):   # three long runs all the way down into the dish
    a = math.radians(d)
    z0 = TOP - cap_L(a) + 0.05
    candle.append(drip(f'Run{i}', a, z0 - 0.17, 0.05, z0, bulb=False))

# --- gold belt with studs and a medallion holding a flame gem
BELT = [(0.0, 0.555), (0.035, 0.57), (0.055, 0.64), (0.035, 0.71), (0.0, 0.725), (-0.03, 0.64)]
belt_bm, binfo = grid(lambda u, pr: ring_pt(u * TAU, Rz(pr[1]) + 0.022 + pr[0], pr[1]), 40, BELT, wrapv=True)
candle.append(P('Belt', belt_bm, lambda v: GOLD_HI if abs(binfo[v][1] - 0.4) < 0.05 else GOLD, 0.03))
for k in range(12):
    a = FRONT + k / 12 * TAU
    if abs(adiff(a, FRONT)) < 0.4:
        continue
    candle.append(P(f'Stud{k}', ball(ring_pt(a, Rz(0.64) + 0.085, 0.64), 0.032, 6, 4), GOLD_HI, 0))
MED = ring_pt(FRONT, Rz(0.64) + 0.085, 0.645)
mfr = frame(V((0, -1, 0.3)).normalized())
candle.append(P('Medal', ell(MED, (0.15, 0.045, 0.15), mfr, 16, 8), GOLD, 0.022))
candle.append(P('MedalIn', ell(MED + mfr[1] * 0.018, (0.11, 0.04, 0.11), mfr, 16, 8), GOLD_HI, 0))
gem = drop(V((0, 0, 0)), 0.06, 0.13, 0.8, seg=10, rings=6, k=1.0)
for v in gem.verts:
    x, y, z = v.co
    v.co = MED + mfr[1] * (0.05 + y * 0.5) + mfr[0] * x + mfr[2] * (z - 0.02)
candle.append(flat('MedalGem', gem, IRIS))

# --- wick: soot-black with a glowing ember tip
bm, _ = tube([(p, 0.04) for p in bezier([V((0, 0, TOP - 0.02)), V((0, 0, TOP + 0.1)), V((0.03, -0.01, TOP + 0.16)), V((0.06, -0.03, TOP + 0.22))], 6)], 6)
candle.append(P('Wick', bm, SOOT, 0.015))
candle.append(flat('WickTip', ball(V((0.06, -0.03, TOP + 0.24)), 0.045, 8, 5), IRIS))

# ------------------------------------------------------------------ face
face = []
EYE_Z, EYE_X = 1.47, 0.24
for s in (-1, 1):
    p, n = surf(s * EYE_X, EYE_Z)
    fr = frame(n, s * 0.12)
    side, _, up = fr
    face.append(P(f'Sclera{s}', ell(p - n * 0.01, (0.17, 0.07, 0.19), fr, 14, 8), V((0.99, 0.97, 0.92)), 0.016))
    ic = p + n * 0.04 - side * (s * 0.025) - up * 0.03   # glaring a touch inward and down
    face.append(flat(f'Iris{s}', ell(ic, (0.1, 0.035, 0.115), fr, 12, 8), IRIS))
    face.append(flat(f'Pupil{s}', ell(ic + n * 0.028, (0.045, 0.02, 0.07), fr, 10, 6), INK))
    face.append(flat(f'ShA{s}', ell(ic + n * 0.05 + V((-0.035, 0, 0.0)) - up * 0.005, (0.03, 0.012, 0.034), frame(n), 8, 5), SHINE))
    face.append(flat(f'ShB{s}', ell(ic + n * 0.05 + V((0.03, 0, 0)) - up * 0.05, (0.015, 0.008, 0.017), frame(n), 6, 4), SHINE))
    lfr = frame(n, s * 0.42)   # heavy angry lid, low on the inner side
    face.append(P(f'Lid{s}', ell(p + lfr[2] * 0.165 - side * (s * 0.03), (0.21, 0.095, 0.1), lfr, 14, 8), wax, 0.016))
    # thick soot brows; the left one arched higher in fury
    ctrl = [V((s * 0.07, 0, 1.675)), V((s * 0.17, 0, 1.685)), V((s * 0.29, 0, 1.735 + (0.03 if s < 0 else 0))), V((s * 0.385, 0, 1.8 + (0.05 if s < 0 else 0)))]
    path = []
    for i, q in enumerate(bezier(ctrl, 10)):
        sp, sn = surf(q.x, q.z)
        path.append((sp + sn * 0.1, 0.05 * (1 - i / 9) + 0.024))
    bm, _ = tube(path, 8)
    face.append(P(f'Brow{s}', bm, SOOT, 0.02))
    # wax moustache curling up at the tips
    ctrl = [V((s * 0.005, 0, 1.268)), V((s * 0.1, 0, 1.2)), V((s * 0.22, 0, 1.195)), V((s * 0.275, 0, 1.3))]
    path = []
    for i, q in enumerate(bezier(ctrl, 10)):
        sp, sn = surf(q.x, q.z)
        path.append((sp + sn * 0.055, 0.055 * (1 - i / 9) + 0.018))
    bm, _ = tube(path, 8)
    tip, tn = surf(s * 0.255, 1.335)
    face.append(P(f'Stache{s}', bm, CREAM, 0.018))
    face.append(P(f'Curl{s}', ball(tip + tn * 0.05, 0.03, 8, 5), CREAM, 0.014))
p, n = surf(0, 1.34)
face.append(P('Nose', ell(p + n * 0.022, (0.075, 0.06, 0.068), frame(n), 10, 8), V((0.99, 0.42, 0.36)), 0.018))
face.append(flat('NoseSh', ell(p + n * 0.075 + V((-0.025, 0, 0.025)), (0.018, 0.01, 0.016), frame(n), 6, 4), SHINE))
# yelling mouth: wide top, narrower bottom, teeth and a tongue
p, n = surf(0, 1.06)
mfr = frame(n)


def mouth_shape(x, y, z):
    return (x * (1 - 0.3 * -z), y, z * 0.85) if z < 0 else (x, y, z * 0.5)


face.append(P('Mouth', ell(p - n * 0.005, (0.22, 0.07, 0.15), mfr, 16, 8, mouth_shape), V((0.3, 0.04, 0.08)), 0.022))
for k, x in enumerate((-0.12, -0.04, 0.04, 0.12)):
    face.append(P(f'Tooth{k}', ell(p + mfr[0] * x + mfr[1] * 0.04 + mfr[2] * 0.04, (0.04, 0.02, 0.04), mfr, 8, 5), V((1, 0.98, 0.92)), 0))
face.append(P('Tongue', ell(p + mfr[0] * 0.02 + mfr[1] * 0.036 - mfr[2] * 0.085, (0.12, 0.035, 0.055), mfr, 10, 6), V((0.92, 0.36, 0.42)), 0))
bpy.data.objects.remove(ray)

# ------------------------------------------------------------------ crown: tilted, one point melting over
CROWN_M = Matrix.Translation(V((0.05, -0.03, TOP + 0.06))) @ Matrix.Rotation(0.2, 4, 'Y') @ Matrix.Rotation(0.12, 4, 'X')
crown = []
BAND = [(0.41, 0.0), (0.45, 0.0), (0.465, 0.13), (0.475, 0.26), (0.445, 0.26), (0.425, 0.13)]
bm, cinfo = grid(lambda u, pr: ring_pt(u * TAU, *pr), 32, BAND, wrapv=True)
crown.append(P('Band', bm, lambda v: GOLD_LO.lerp(GOLD, 0.5) if cinfo[v][1] < 0.05 else (GOLD_HI if 0.5 < cinfo[v][1] < 0.7 else GOLD), 0.025))
for k in range(5):
    a = FRONT + k / 5 * TAU
    if k == 1:   # melting point, bent over and dripping
        pts = bezier([ring_pt(a, 0.455, 0.21), ring_pt(a, 0.465, 0.44), ring_pt(a, 0.58, 0.48), ring_pt(a, 0.64, 0.31)], 10)
        bm, _ = tube([(q, 0.07 * (1 - i / 9) + 0.028) for i, q in enumerate(pts)], 8)
        crown.append(P(f'Point{k}', bm, GOLD, 0.02))
        crown.append(P(f'Pearl{k}', ball(pts[-1] + V((0, 0, -0.035)), 0.045, 8, 5, 0.055), V((1, 0.97, 0.9)), 0))
        continue
    crown.append(P(f'Point{k}', drop(ring_pt(a, 0.455, 0.22), 0.088, 0.3, 0.6, seg=10, rings=6, k=1.2), GOLD, 0.02))
    crown.append(P(f'Pearl{k}', ball(ring_pt(a, 0.455, 0.54), 0.048, 8, 5), V((1, 0.97, 0.9)), 0))
for k in range(5):
    a = FRONT + (k + 0.5) / 5 * TAU
    n = ring_pt(a, 1, 0)
    gc = ring_pt(a, 0.48, 0.13)
    fr = frame(n)
    crown.append(P(f'Gem{k}', ell(gc, (0.055, 0.03, 0.065), fr, 8, 6), V((0.92, 0.1, 0.18)) if k % 2 else V((0.15, 0.42, 1.0)), 0))
    crown.append(flat(f'GemSh{k}', ell(gc + n * 0.022 + fr[2] * 0.02 - fr[0] * 0.012, (0.012, 0.006, 0.014), fr, 6, 4), SHINE))
crown = toon.join(crown, 'Crown')
crown.data.transform(CROWN_M)

# ------------------------------------------------------------------ flame hair: layered tongues, hot core in front
FB = V((0, 0.03, TOP + 0.36))
fire_col = lambda z0, z1: (lambda v: lerp_stops(FIRE_ST, (v.co.z - z0) / (z1 - z0)))
flame = [P('Flame', drop(FB, 0.34, 1.12, 0.75, seg=20, rings=12, lean=(0.06, 0.12), wob=0.1, k=0.95), fire_col(FB.z - 0.2, FB.z + 1.1), 0.045, mats=[FIRE, OUT])]
for i, (off, r, h, lean) in enumerate([(V((-0.12, 0.2, 0.0)), 0.2, 0.92, (-0.14, 0.3)), (V((0.14, 0.22, 0.02)), 0.18, 0.82, (0.22, 0.28))]):
    flame.append(P(f'Back{i}', drop(FB + off, r, h, 0.8, seg=14, rings=8, lean=lean, wob=0.08), fire_col(FB.z - 0.1, FB.z + 0.95), 0.035, mats=[FIRE, OUT]))
flame.append(flat('FlameMid', drop(FB + V((0, -0.17, -0.03)), 0.24, 0.74, 0.75, seg=16, rings=10, lean=(0.04, 0.0), wob=0.08), GLOW))
flame.append(flat('FlameCore', drop(FB + V((0, -0.28, -0.06)), 0.14, 0.42, 0.75, seg=12, rings=8), CORE))
flame = toon.join(flame, 'FlameHair')
TL, TR = FB + V((-0.24, 0.06, -0.04)), FB + V((0.26, 0.04, -0.06))
tongueL = P('TongueL', drop(TL, 0.22, 0.7, 0.8, seg=14, rings=8, lean=(-0.34, 0.1), wob=0.08), fire_col(TL.z - 0.1, TL.z + 0.6), 0.035, mats=[FIRE, OUT])
tongueR = P('TongueR', drop(TR, 0.2, 0.62, 0.8, seg=14, rings=8, lean=(0.36, 0.05), wob=0.08), fire_col(TR.z - 0.1, TR.z + 0.55), 0.035, mats=[FIRE, OUT])

# ------------------------------------------------------------------ cape (back) with an ermine collar
TH0, TH1, CZ0, CZ1 = -0.5, PI + 0.5, 1.26, 0.34
FOLDS = 9


def cape_pt(u, v):
    a = TH0 + (TH1 - TH0) * u
    z = CZ0 - (CZ0 - CZ1) * v + 0.035 * v * math.sin(u * PI * FOLDS + 0.5)
    return ring_pt(a, Rz(z) + 0.06 + 0.4 * v ** 1.3 + 0.05 * v * math.sin(u * PI * FOLDS), z)


bm, kinfo = grid(cape_pt, 36, [j / 9 for j in range(10)], wrap=False)
f0 = bm.faces[len(bm.faces) // 2]
if f0.normal.dot(V((f0.calc_center_median().x, f0.calc_center_median().y, 0))) < 0:
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
bm.normal_update()
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.035)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
old = [v for v in bm.verts if v in kinfo]
new = [v for v in bm.verts if v not in kinfo]
rad = lambda vs: sum(math.hypot(v.co.x, v.co.y) for v in vs) / len(vs)
outer_is_old = rad(old) > rad(new)
PURPLE, PURPLE_HI, LINING = V((0.3, 0.08, 0.42)), V((0.5, 0.2, 0.62)), V((0.2, 0.05, 0.28))


def cape_col(v):
    if (v in kinfo) != outer_is_old:
        return LINING
    u, w = kinfo[v]
    if w > 0.86 or u < 0.01 or u > 0.99:
        return GOLD
    return PURPLE.lerp(PURPLE_HI, max(0.0, math.sin(u * PI * FOLDS)) * w)


cape = P('Cape', bm, cape_col, 0.045)
pts = []
for i in range(30):
    s = i / 29
    a = TH0 - 0.05 + (TH1 - TH0 + 0.1) * s
    pts.append((ring_pt(a, Rz(CZ0) + 0.11, CZ0 + 0.01), 0.12 * (1 + 0.1 * math.sin(s * 55))))
bm, along = tube(pts, 8)


def ermine(v):
    s, dz = along.get(v, (0, 0))
    if 0.38 < (s * 11) % 1 < 0.62 and dz > -0.4:
        return V((0.08, 0.08, 0.1))
    return V((0.86, 0.87, 0.93)) if dz < -0.5 else V((0.98, 0.97, 0.95))


candle.append(P('Collar', bm, ermine, 0.035))

# ------------------------------------------------------------------ arms: the right fist holds the match, the left one shakes


def arm(name, s, wrist, fist):
    sh = V((0.48 * s, 0.02, 1.12))
    mid = (sh + wrist) / 2 + V((0, 0, -0.07))
    pts = bezier([sh, sh.lerp(mid, 0.7), mid.lerp(wrist, 0.3), wrist], 10)
    bm, _ = tube([(q, 0.13 - 0.025 * i / 9) for i, q in enumerate(pts)], 10)
    parts = [P(name + 'Arm', bm, lambda v: WAX_HI.lerp(WAX_LO, 0.2), 0.045)]
    d = (pts[-1] - pts[-3]).normalized()
    bm = torus(0.105, 0.035, 16, 6)
    bm.transform(Matrix.Translation(wrist) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    parts.append(P(name + 'Cuff', bm, GOLD, 0.015))
    parts.append(P(name + 'Fist', ell(fist, (0.15, 0.135, 0.14), frame(V((0, -1, 0))), 12, 8), V((0.97, 0.33, 0.3)), 0.04))
    for k in range(4):   # knuckles
        parts.append(P(f'{name}K{k}', ball(fist + V(((k - 1.5) * 0.065, -0.115, 0.055)), 0.045, 6, 4), V((0.99, 0.4, 0.36)), 0))
    parts.append(P(name + 'Thumb', ell(fist + V((-s * 0.06, -0.11, -0.04)), (0.075, 0.045, 0.045), frame(V((0, -1, 0)), -s * 0.3), 8, 6), V((0.99, 0.4, 0.36)), 0.015))
    return parts


SHL, SHR = V((-0.48, 0.02, 1.12)), V((0.48, 0.02, 1.12))
armL = toon.join(arm('L', -1, V((-0.84, -0.2, 1.28)), V((-0.9, -0.24, 1.36))), 'ArmL')
FISTR = V((0.95, -0.27, 1.02))
armR = arm('R', 1, V((0.86, -0.22, 1.0)), FISTR)
# the match: square-ish wooden stick, charred under a fat red head
MD = V((0.5, -0.18, 0.85)).normalized()
q = MD.to_track_quat('Z', 'Y').to_matrix().to_4x4()
bm, along = tube([(V((0, 0, -0.3 + 0.1 * i)), 0.048) for i in range(17)], 6)
bm.transform(Matrix.Translation(FISTR) @ q)
armR.append(P('Stick', bm, lambda v: V((0.22, 0.13, 0.08)).lerp(V((0.95, 0.8, 0.52)), 1 - smooth(0.82, 0.95, along[v][0])) if v in along else V((0.95, 0.8, 0.52)), 0.022, smooth_=False))
HEAD = FISTR + MD * 1.36
qx, qy = (q @ V((1, 0, 0, 0))).to_3d(), (q @ V((0, 1, 0, 0))).to_3d()
armR.append(P('MHead', ell(HEAD, (0.09, 0.09, 0.13), (qx, qy, MD), 12, 8), lambda v: V((0.85, 0.1, 0.12)) if (v.co - HEAD).dot(MD) < 0.06 else V((1.0, 0.45, 0.4)), 0.025))
armR = toon.join(armR, 'ArmR')
MF = HEAD + V((0, 0, 0.1))
mflame = toon.join([P('MFlame', drop(MF, 0.12, 0.45, 0.8, seg=12, rings=8, wob=0.12, lean=(0.04, 0.03)), fire_col(MF.z - 0.1, MF.z + 0.42), 0.022, mats=[FIRE, OUT]),
                    flat('MCore', drop(MF + V((0, -0.06, -0.02)), 0.07, 0.24, 0.8, seg=10, rings=6), CORE)], 'MatchFlame')

# ------------------------------------------------------------------ brass dish (chamberstick) with a finger loop, and the wax pool
DISH = [(0.8, 0.0), (0.95, 0.025), (1.04, 0.09), (1.09, 0.17), (1.1, 0.235), (1.07, 0.27), (1.01, 0.275), (0.97, 0.24), (0.95, 0.17), (0.9, 0.13), (0.4, 0.12)]


def dish_pt(u, pr):
    a = u * TAU
    r, z = pr
    return ring_pt(a, r * (1 + 0.03 * math.cos(16 * a) * smooth(0.15, 0.22, z)), z)


def dish_col(v):
    r, z = math.hypot(v.co.x, v.co.y), v.co.z
    if z > 0.225:
        return GOLD_HI
    if r < 0.97:
        return GOLD_LO
    if 0.1 < z < 0.15:
        return GOLD_LO.lerp(GOLD, 0.4)
    return GOLD


bm, _ = grid(dish_pt, 48, DISH, pole0=V((0, 0, 0)), pole1=V((0, 0, 0.12)))
dish = [P('Dish', bm, dish_col, 0.05)]
for k in range(12):
    a = (k + 0.5) / 12 * TAU
    dish.append(P(f'DStud{k}', ball(ring_pt(a, 1.09, 0.125), 0.034, 6, 4), GOLD_HI, 0))
AH = math.radians(150)
bm = torus(0.17, 0.045, 24, 6)
bm.transform(Matrix.Translation(ring_pt(AH, 1.2, 0.18)) @ Matrix.Rotation(AH, 4, 'Z') @ Matrix.Rotation(PI / 2, 4, 'X'))
dish.append(P('Loop', bm, GOLD, 0.025))
dish = toon.join(dish, 'Dish')
POOL = [(0.35, 0.19), (0.62, 0.195), (0.8, 0.19), (0.93, 0.175), (0.955, 0.15), (0.93, 0.12)]


def pool_col(v):
    a, r = math.atan2(v.co.y, v.co.x), math.hypot(v.co.x, v.co.y)
    return CREAM.lerp(PEACH, 0.3) if math.sin(3 * a + r * 11) > 0.55 else V((0.85, 0.2, 0.22))


bm, _ = grid(lambda u, pr: ring_pt(u * TAU, pr[0] * (1 + 0.015 * math.sin(5 * u * TAU)), pr[1]), 36, POOL, pole0=V((0, 0, 0.19)), pole1=V((0, 0, 0.12)))
pool = P('Pool', bm, pool_col, 0.02)

# ------------------------------------------------------------------ candle minions: little cream stubs with tiny flames


def minion(name, base, turn):
    parts = []
    bm, _ = grid(lambda u, pr: ring_pt(u * TAU, *pr), 14, [(0.16, 0.0), (0.18, 0.1), (0.165, 0.11)], pole0=V((0, 0, 0)), pole1=V((0, 0, 0.11)))
    parts.append(P(name + 'Cup', bm, V((0.72, 0.78, 0.9)), 0.02))
    bm = ball(V((0, 0, 0.2)), 0.135, 14, 8, 0.17)
    for v in bm.verts:
        if v.co.z < 0.2:
            v.co.z = max(0.05, v.co.z)
    parts.append(P(name + 'Wax', bm, lambda v: V((0.99, 0.95, 0.85)) if v.co.z < 0.33 else V((0.95, 0.3, 0.28)), 0.022))
    fr = frame(V((0, -1, 0)))
    for s in (-1, 1):
        parts.append(flat(f'{name}E{s}', ell(V((s * 0.05, -0.125, 0.24)), (0.022, 0.012, 0.032), fr, 8, 6), INK))
        parts.append(flat(f'{name}B{s}', ell(V((s * 0.05, -0.12, 0.29)), (0.035, 0.01, 0.01), frame(V((0, -1, 0)), s * 0.4), 8, 4), INK))
    parts.append(P(name + 'Wick', ball(V((0, 0, 0.385)), 0.018, 6, 4, 0.035), SOOT, 0))
    parts.append(P(name + 'Fire', drop(V((0, 0, 0.47)), 0.06, 0.2, 0.8, seg=10, rings=6, wob=0.1), fire_col(0.43, 0.66), 0.014, mats=[FIRE, OUT]))
    o = toon.join(parts, name)
    o.data.transform(Matrix.Translation(base) @ Matrix.Rotation(turn, 4, 'Z'))
    return o


MINA, MINB = V((-1.22, -0.42, 0)), V((1.08, -0.86, 0))
minA, minB = minion('MinA', MINA, -0.35), minion('MinB', MINB, 0.3)

# ------------------------------------------------------------------ embers (two rings, opposite ways) and the death smoke


def embers(name, specs):
    out = []
    for i, (a, r, z, size) in enumerate(specs):
        out.append(P(f'{name}{i}', drop(ring_pt(a, r, z), size, size * 2.4, 0.8, seg=6, rings=4, k=1.1), V((1, 1, 1)), 0.014, mats=[IRIS if i % 2 else GLOW, OUT]))
    return toon.join(out, name)


orbA = embers('EmbA', [(k / 5 * TAU + 0.3, 1.35, z, s) for k, (z, s) in enumerate([(1.1, 0.07), (1.9, 0.055), (1.4, 0.085), (2.3, 0.05), (1.6, 0.065)])])
orbB = embers('EmbB', [(k / 4 * TAU + 1.0, 1.15, z, s) for k, (z, s) in enumerate([(0.55, 0.06), (0.8, 0.045), (0.65, 0.055), (0.95, 0.05)])])
S0 = V((0, 0.05, TOP + 0.5))
smoke = toon.join([P(f'Puff{i}', ball(S0 + V(o[:3]), o[3], 10, 6), lambda v: V((0.5, 0.48, 0.5)).lerp(V((0.86, 0.84, 0.86)), smooth(S0.z - 0.15, S0.z + 0.25, v.co.z)), 0.03)
                   for i, o in enumerate([(0, 0, 0, 0.17), (-0.14, 0.02, 0.1, 0.13), (0.14, 0.01, 0.12, 0.13)])], 'Smoke')

# ------------------------------------------------------------------ assemble, lean the candle back, rig
core = toon.join(candle + face, 'Core')
for o in (core, cape, crown, flame, tongueL, tongueR, armL, armR, mflame, smoke):
    o.data.transform(TILT)
T = lambda p: TILT @ V(p)


def B(h, parent, L=0.3):
    return (tuple(h), tuple(h + V((0, 0, L))), parent)


bones = {
    'root': B(V((0, 0, 0)), None),
    'body': B(T((0, 0, 0.15)), 'root'),
    'top': B(T((0, 0, 1.05)), 'body'),
    'flame': B(T(FB - V((0, 0, 0.25))), 'top'),
    'tongueL': B(T(TL - V((0, 0, 0.12))), 'flame'),
    'tongueR': B(T(TR - V((0, 0, 0.12))), 'flame'),
    'crown': B(T((0.06, 0, TOP + 0.05)), 'top'),
    'armL': B(T(SHL), 'top'),
    'armR': B(T(SHR), 'top'),
    'mflame': B(T(HEAD), 'armR'),
    'cape': B(T((0, 0.6, 1.2)), 'body'),
    'pool': B(V((0, 0, 0.12)), 'root'),
    'minA': B(MINA, 'root'),
    'minB': B(MINB, 'root'),
    'orbA': B(V((0, 0, 1.5)), 'root'),
    'orbB': B(V((0, 0, 0.8)), 'root'),
    'smoke': B(T(S0), 'root'),
}
wt = lambda co: smooth(0.85, 1.35, co.z)
capew = lambda co: smooth(1.15, 0.45, co.z)
one = lambda co: 1.0
r = toon.rig('WaxTyrant', bones, [
    (core, {'body': lambda co: 1 - wt(co), 'top': wt}),
    (cape, {'body': lambda co: (1 - capew(co)) * (1 - wt(co)), 'top': lambda co: (1 - capew(co)) * wt(co), 'cape': capew}),
    (flame, {'flame': one}), (tongueL, {'tongueL': one}), (tongueR, {'tongueR': one}), (crown, {'crown': one}),
    (armL, {'armL': one}), (armR, {'armR': one}), (mflame, {'mflame': one}),
    (dish, {'root': one}), (pool, {'pool': one}), (minA, {'minA': one}), (minB, {'minB': one}),
    (orbA, {'orbA': one}), (orbB, {'orbB': one}), (smoke, {'smoke': one}),
])


def full(k):
    """Key every channel of every bone so the two actions never leak into each other."""
    return {b: {'location': k.get(b, {}).get('location', (0, 0, 0)), 'rotation_euler': k.get(b, {}).get('rotation_euler', (0, 0, 0)),
                'scale': k.get(b, {}).get('scale', (1, 1, 1))} for b in bones}


def idle(t):   # bone space: y is up; x rotation nods forward/back, z rotation leans sideways
    hopA, hopB = abs(math.sin(2 * t)), abs(math.sin(2 * t + PI / 2))
    sq = lambda h: (1 + 0.1 * (1 - h) ** 6, 1 - 0.14 * (1 - h) ** 6, 1 + 0.1 * (1 - h) ** 6)
    return {
        'body': {'scale': (1 + 0.02 * math.sin(2 * t), 1 - 0.035 * math.sin(2 * t), 1 + 0.02 * math.sin(2 * t)), 'rotation_euler': (0, 0, 0.035 * math.sin(t))},
        'top': {'rotation_euler': (0.06 * math.sin(2 * t + 0.8), 0, 0.05 * math.sin(t + 0.6))},
        'flame': {'scale': (1 - 0.05 * math.sin(4 * t), 1 + 0.09 * math.sin(4 * t), 1 - 0.05 * math.sin(4 * t)),
                  'rotation_euler': (0.06 * math.sin(2 * t + 1.6), 0, -0.07 * math.sin(t + 1.4) + 0.03 * math.sin(3 * t))},
        'tongueL': {'rotation_euler': (0.08 * math.sin(3 * t), 0, 0.15 * math.sin(4 * t + 1))},
        'tongueR': {'rotation_euler': (0.08 * math.sin(3 * t + 2), 0, -0.15 * math.sin(4 * t + 2.4))},
        'crown': {'rotation_euler': (0.05 * math.sin(2 * t + 2.0), 0, 0.07 * math.sin(2 * t + 1.2))},
        'armR': {'rotation_euler': (0.22 * math.sin(2 * t), 0, 0.1 * math.sin(t))},          # brandishes the match
        'armL': {'rotation_euler': (0.12 * math.sin(6 * t), 0, 0.06 * math.sin(6 * t + 1))},  # shakes a fist
        'mflame': {'scale': (1 - 0.1 * math.sin(6 * t), 1 + 0.16 * math.sin(6 * t), 1 - 0.1 * math.sin(6 * t))},
        'cape': {'rotation_euler': (-0.07 * (0.5 + 0.5 * math.sin(t + 1.5)), 0, 0.04 * math.sin(t + 2.2))},
        'minA': {'location': (0, 0.13 * hopA, 0), 'scale': sq(hopA)},
        'minB': {'location': (0, 0.13 * hopB, 0), 'scale': sq(hopB)},
        'orbA': {'rotation_euler': (0, t, 0)},
        'orbB': {'rotation_euler': (0, -t, 0)},
        'smoke': {'scale': (0.001,) * 3},
    }


def die(p):   # a yell, the flame puffs into smoke, then the candle melts into the dish
    shock = math.sin(PI * min(1.0, p / 0.22))
    puff = smooth(0.12, 0.36, p)
    melt = smooth(0.22, 0.95, p)
    spread = (1 + 1.3 * p) * (1 - smooth(0.45, 0.9, p)) + 0.001
    sm = 0.001 + 1.5 * smooth(0.15, 0.45, p) * (1 - smooth(0.6, 1.0, p))
    return {
        'body': {'scale': (1 + 0.5 * melt, max(0.1, 1 + 0.12 * shock - 0.9 * melt), 1 + 0.5 * melt), 'rotation_euler': (0, 0, 0.08 * shock)},
        'top': {'rotation_euler': (-0.25 * shock + 0.3 * melt, 0, 0.15 * melt), 'scale': (1 + 0.1 * melt, max(0.2, 1 - 0.6 * melt), 1 + 0.1 * melt)},
        'flame': {'scale': ((1 + 0.4 * shock) * (1 - puff) + 0.005,) * 3},
        'tongueL': {'rotation_euler': (0, 0, 0.4 * shock)},
        'tongueR': {'rotation_euler': (0, 0, -0.4 * shock)},
        'crown': {'location': (0.2 * melt, 0.15 * math.sin(PI * min(1.0, p * 1.6)), 0), 'rotation_euler': (0.3 * melt, 0, -1.1 * melt)},
        'armR': {'rotation_euler': (-0.3 * shock + 0.6 * melt, 0, -1.0 * melt)},
        'armL': {'rotation_euler': (-0.4 * shock + 0.5 * melt, 0, 1.0 * melt)},
        'mflame': {'scale': (max(0.005, 1 - puff * 1.2),) * 3},
        'cape': {'rotation_euler': (-0.5 * melt, 0, 0)},
        'pool': {'scale': (1 + 0.3 * melt, 1 + 1.6 * melt, 1 + 0.3 * melt)},
        'minA': {'location': (0, 0.35 * math.sin(PI * min(1.0, p / 0.4)), 0), 'rotation_euler': (-1.45 * smooth(0.3, 0.65, p), 0, 0)},
        'minB': {'location': (0, 0.35 * math.sin(PI * min(1.0, max(0.0, p - 0.08) / 0.4)), 0), 'rotation_euler': (-1.45 * smooth(0.38, 0.72, p), 0, 0.3 * p)},
        'orbA': {'rotation_euler': (0, 3 * p, 0), 'scale': (spread,) * 3},
        'orbB': {'rotation_euler': (0, -3 * p, 0), 'scale': (spread,) * 3},
        'smoke': {'scale': (sm,) * 3, 'location': (0, 1.1 * smooth(0.15, 1.0, p), 0)},
    }


toon.action(r, 'idle', [(f, full(k)) for f, k in loop_keys(idle, 48, 2)])
toon.action(r, 'die', [(f, full(k)) for f, k in die_keys(die, 32, 2)])
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')
print('TRIANGLES', tris)
toon.export(r, 'boss-candle')
