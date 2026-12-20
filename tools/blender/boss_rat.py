# Volt Rat (lightning-zone boss), high-detail version. A chubby blue lineman rat: welding goggles pushed up on a
# static-frizzed head, glowing whiskers, a buck-toothed smirk, rubber gloves and boots, a battery pack with a Tesla
# coil, a crackling orb held up in one hand and a coiled copper-wire tail that ends in a live plug.
# Bosses are a step above the mobs: layered shapes, painted fur, a full face, glowing parts and secondary motion.
# Design reference: rat() in elem_bosses.py (blue fur, cyan glow, plug tail; never yellow fur or red cheeks).
# Exports field3d/assets/bosses/boss-rat.glb.  Run: blender --background --python tools/blender/boss_rat.py
import sys, os, math, bisect, bmesh, bpy
from types import SimpleNamespace
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import drop, lerp3
from elem_bosses import blob, tube, torus, bezier, smooth
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

V = Vector
TAU = math.tau

# palette (vertex colours)
FUR_D, FUR, FUR_L = V((0.11, 0.2, 0.46)), V((0.22, 0.42, 0.8)), V((0.45, 0.7, 0.98))
PALE, BELLY, TIP = V((0.86, 0.93, 1.0)), V((0.93, 0.97, 1.0)), V((0.75, 0.97, 1.0))
PINK, PINK_D, NOSE = V((1.0, 0.64, 0.72)), V((0.86, 0.42, 0.56)), V((0.98, 0.42, 0.6))
RUB, RUB_L, RUB_D, SOLE = V((1.0, 0.48, 0.12)), V((1.0, 0.68, 0.36)), V((0.78, 0.26, 0.06)), V((0.2, 0.13, 0.12))
COP, COP_L, COP_D = V((0.93, 0.5, 0.2)), V((1.0, 0.8, 0.55)), V((0.6, 0.25, 0.1))
BRASS, BRASS_D = V((1.0, 0.8, 0.36)), V((0.72, 0.48, 0.16))
STRAP, CASE, CASE_L, STEEL = V((0.36, 0.22, 0.15)), V((0.18, 0.21, 0.31)), V((0.33, 0.38, 0.5)), V((0.78, 0.84, 0.95))
HAZ, BLK, BROWC, WHITE = V((1.0, 0.8, 0.14)), V((0.07, 0.07, 0.09)), V((0.07, 0.1, 0.26)), V((1, 1, 1))
SMOKE, SMOKE_L = V((0.6, 0.6, 0.68)), V((0.94, 0.94, 0.97))
BOLT = [(-0.05, 0.5), (0.3, 0.5), (0.08, 0.08), (0.26, 0.08), (-0.2, -0.5), (-0.02, -0.04), (-0.2, -0.04)]   # a ⚡ outline

M = {}


# ------------------------------------------------------------------ geometry helpers
def paint(bm, fn, per_face=False):
    """Fill 'Col': fn(vertex) per corner, or fn(face centre) per face for crisp blocks."""
    col = bm.loops.layers.color.get('Col') or bm.loops.layers.color.new('Col')
    for f in bm.faces:
        fc = fn(SimpleNamespace(co=f.calc_center_median())) if per_face else None
        for l in f.loops:
            l[col] = (*(fc if per_face else fn(l.vert)), 1)


def mk(name, bm, mat='GOO', col=None, hull=0.0, flat=False, per_face=False):
    if col is not None:
        paint(bm, col if callable(col) else (lambda v, c=V(col): c), per_face)
    if hull:
        toon.hull(bm, hull)
    return toon.to_obj(name, bm, [M[mat], M['OUT']] if hull else [M[mat]], smooth=not flat)


def ell(r, seg=16, rings=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    for v in bm.verts:
        v.co = V((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
    return bm


def at(bm, p, d=None, face=False, roll=0.0):
    """Move a piece built round the origin to p; with d, turn its +Z (face=True: its -Y front) toward d, rolled."""
    m = Matrix.Identity(4)
    if d is not None:
        q = d.normalized().to_track_quat('-Y', 'Z') if face else d.normalized().to_track_quat('Z', 'Y')
        m = q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'Y' if face else 'Z')
    bm.transform(Matrix.Translation(p) @ m)
    return bm


def cyl(r1, r2, z0, z1, seg=16):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=z1 - z0)
    bm.transform(Matrix.Translation(V((0, 0, (z0 + z1) / 2))))
    return bm


def rbox(E, rr, cuts=4):
    """Rounded box, half extents E, corner radius rr."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    inner = [e - rr for e in E]
    for v in bm.verts:
        p = V((v.co.x * E[0], v.co.y * E[1], v.co.z * E[2]))
        q = V([max(-i, min(i, c)) for i, c in zip(inner, p)])
        d = p - q
        v.co = q + d.normalized() * rr if d.length > 1e-6 else p
    return bm


def band(pts, w, th, closed=False):
    """A flat strap through surface points [(p, normal)]: 2w wide, 2th thick."""
    bm, rings, N = bmesh.new(), [], len(pts)
    for i, (p, n) in enumerate(pts):
        a = pts[(i - 1) % N][0] if closed else pts[max(i - 1, 0)][0]
        b = pts[(i + 1) % N][0] if closed else pts[min(i + 1, N - 1)][0]
        t = (b - a).normalized(); sd = t.cross(n).normalized(); nn = sd.cross(t)
        rings.append([bm.verts.new(p + sd * w * x + nn * th * y) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for i in range(N if closed else N - 1):
        a, b = rings[i], rings[(i + 1) % N]
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    if not closed:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def bolt(size, depth=0.05):
    """A flat lightning-bolt slab: drawn in XZ (tip down), front facing -Y."""
    bm = bmesh.new()
    fr = [bm.verts.new(V((x * size, -depth / 2, y * size))) for x, y in BOLT]
    bk = [bm.verts.new(V((x * size, depth / 2, y * size))) for x, y in BOLT]
    bm.faces.new(fr); bm.faces.new(bk[::-1])
    for i in range(len(BOLT)):
        j = (i + 1) % len(BOLT)
        bm.faces.new((fr[i], bk[i], bk[j], fr[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def merge(*bms):
    out = bmesh.new()
    for b in bms:
        me = bpy.data.meshes.new('tmp'); b.to_mesh(me); out.from_mesh(me); bpy.data.meshes.remove(me)
    return out


def caster(*bms):
    """Ray-cast helper against copies of the given surfaces (taken before outlines are added)."""
    tree = BVHTree.FromBMesh(merge(*bms))
    def hit(o, d):
        loc, nrm, _, _ = tree.ray_cast(o, d)
        assert loc is not None, ('miss', tuple(o), tuple(d))
        return loc, nrm.normalized()
    return hit


def catmull(pts, n):
    P = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for j in range(n):
            t = j / n
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    out.append(pts[-1].copy())
    return out


def frames(pts):
    """Parallel-transport frames (tangent, normal, binormal) along a polyline."""
    out, n = [], V((0, 0, 1))
    for i in range(len(pts)):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if abs(n.dot(t)) > 0.95:
            n = V((1, 0, 0)) if abs(t.x) < 0.9 else V((0, 1, 0))
        n = (n - t * n.dot(t)).normalized()
        out.append((t, n, t.cross(n)))
    return out


def tuft(name, base, d, r, h, cols, wob=0.08, hull=0.03):
    """A spiky fur tuft standing on end, coloured from root to tip."""
    bm = drop(V((0, 0, 0)), r, h, 0.6, seg=8, rings=7, wob=wob, k=1.4)
    paint(bm, lambda v: lerp3(cols, v.co.z / h))
    return mk(name, at(bm, base, d), 'GOO', None, hull)


# ------------------------------------------------------------------ the model
def build():
    toon.reset()
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    M.update(GOO=toon.mat('Goo', (1, 1, 1), 0.35, vcol=True), OUT=toon.outline_mat((0.03, 0.05, 0.17)),
             INK=toon.mat('Ink', (0.03, 0.03, 0.07), 0.3), SHINE=toon.mat('Shine', (1, 1, 1), 0.2),
             MOUTH=toon.mat('Mouth', (0.34, 0.05, 0.14), 0.5),
             GLOW=toon.mat('Glow', (0.5, 0.93, 1.0), 0.4, emit=(0.5, 0.93, 1.0)),
             HOT=toon.mat('GlowHot', (0.9, 1.0, 1.0), 0.4, emit=(0.85, 1.0, 1.0)),
             AMBER=toon.mat('GlowAmber', (1.0, 0.45, 0.12), 0.4, emit=(1.0, 0.4, 0.08)))
    parts = {}
    def add(bone, *objs):
        parts.setdefault(bone, []).extend(objs)

    # ---------------- head: big chibi head tipped up toward the camera (applied at the end with TH)
    H, HR = V((0, -0.02, 2.0)), (0.8, 0.68, 0.66)
    NECK = V((0, 0, 1.45))
    TH = Matrix.Translation(NECK) @ Matrix.Rotation(0.05, 4, 'Y') @ Matrix.Rotation(-0.26, 4, 'X') @ Matrix.Translation(-NECK)
    head = blob(H, HR, 30, 20, flat=0.85)
    for v in head.verts:   # chubby cheeks under the eyes
        v.co.x *= 1 + 0.08 * math.exp(-(((v.co.z - H.z) / HR[2] + 0.35) / 0.35) ** 2)
    muz = blob(V((0, -0.6, 1.8)), (0.27, 0.21, 0.2), 18, 12, flat=1)
    pads = [blob(V((s * 0.13, -0.72, 1.87)), (0.12, 0.09, 0.09), 14, 8, flat=1) for s in (-1, 1)]
    head_hit = caster(head)
    face_hit = caster(head, muz, *pads)
    front = lambda x, z: face_hit(V((x, -5, z)), V((0, 1, 0)))

    def head_col(v):
        r = v.co - H
        c = FUR_D.lerp(FUR, smooth(-0.6, 0.05, r.z)).lerp(FUR_L, 0.55 * smooth(0.2, 0.62, r.z))
        e = (r.x / 0.62) ** 2 + ((r.z + 0.3) / 0.3) ** 2   # pale cheeks and chin
        c = c.lerp(PALE, smooth(1.2, 0.8, e) * smooth(-0.2, -0.45, r.y))
        phi = math.atan2(r.y, r.z)                       # dark chevrons over the crown and down the back
        for c0 in (0.75, 1.15, 1.55):
            if abs(r.x) < 0.42 and abs(phi - c0 - 0.6 * abs(r.x)) < 0.11:
                c = FUR_D * 0.85
        return c
    add('head', mk('Head', head, 'GOO', head_col, 0.08), mk('Muzzle', muz, 'GOO', PALE, 0.04),
        *[mk(f'Pad{i}', b, 'GOO', PALE, 0.035) for i, b in enumerate(pads)])

    p, n = front(0, 1.94)
    add('head', mk('Nose', at(ell((0.095, 0.07, 0.07), 16, 10), p + n * 0.02, n, face=True), 'GOO',
                   lambda v, z0=p.z: NOSE.lerp(V((1, 0.78, 0.88)), smooth(z0 - 0.02, z0 + 0.08, v.co.z)), 0.025),
        mk('NoseShine', at(ell((0.032, 0.012, 0.02), 8, 6), p + n * 0.08 + V((-0.03, 0, 0.03)), n, face=True), 'SHINE'))

    # eyes: sclera, gradient iris, pupil, two shines; a smug half-lid on one eye; X eyes hidden for the death
    EZ, EX = 2.13, 0.3
    for s in (-1, 1):
        p, n = front(s * EX, EZ)
        U = (V((0, 0, 1)) - n * n.z).normalized(); T = U.cross(n)
        sc = p - n * 0.02
        add('eyes', mk(f'Sclera{s}', at(ell((0.16, 0.08, 0.19), 18, 10), sc, n, face=True), 'GOO',
                       lambda v, z0=p.z: WHITE.lerp(V((0.8, 0.87, 1.0)), smooth(z0, z0 - 0.19, v.co.z)), 0.028))
        ic = p + n * 0.035 + U * 0.025 - T * s * 0.015
        add('eyes', mk(f'Iris{s}', at(ell((0.105, 0.035, 0.125), 16, 10), ic, n, face=True), 'GOO',
                       lambda v, z0=ic.z: V((0.03, 0.16, 0.44)).lerp(V((0.3, 0.9, 1.0)), smooth(z0 + 0.1, z0 - 0.1, v.co.z))),
            mk(f'Pupil{s}', at(ell((0.052, 0.02, 0.07), 12, 8), ic + n * 0.03, n, face=True), 'INK'),
            mk(f'HiA{s}', at(ell((0.045, 0.014, 0.056), 10, 6), ic + n * 0.05 + U * 0.05 - T * 0.04, n, face=True), 'SHINE'),
            mk(f'HiB{s}', at(ell((0.022, 0.01, 0.022), 8, 5), ic + n * 0.045 - U * 0.06 + T * 0.04, n, face=True), 'SHINE'))
        if s == 1:
            lid = ell((0.178, 0.12, 0.208), 20, 12)
            bmesh.ops.delete(lid, geom=[v for v in lid.verts if v.co.z < 0.05], context='VERTS')
            paint(lid, lambda v: BROWC if v.co.z < 0.08 else FUR.lerp(FUR_L, 0.3))
            add('eyes', mk('Lid', at(lid, sc, n, face=True, roll=0.18), 'GOO', None, 0.025))
        for a in (0.75, -0.75):
            add('xeyes', mk(f'X{s}{a}', at(ell((0.03, 0.025, 0.15), 8, 6), p + n * 0.05, n, face=True, roll=a), 'INK'))

    # brows: one arched high, one low and slanted in: a scheming smirk
    for s, bone in ((-1, 'browR'), (1, 'browL')):
        pts = []
        for i in range(7):
            u = i / 6
            z = (2.38 + 0.08 * math.sin(math.pi * u) + 0.02 * u) if s < 0 else (2.31 + 0.09 * u + 0.015 * math.sin(math.pi * u))
            q, m = front(s * (0.12 + 0.3 * u), z)
            pts.append((q + m * 0.03, 0.02 + 0.032 * math.sin(math.pi * (0.15 + 0.7 * u))))
        add(bone, mk(f'Brow{s}', tube(pts, 8)[0], 'GOO', BROWC, 0.018))

    # mouth: an open lopsided grin under the whisker pads, two buck teeth, a tongue
    mp, mn = front(0, 1.78)
    U = (V((0, 0, 1)) - mn * mn.z).normalized(); T = U.cross(mn)
    mouth = ell((0.17, 0.07, 0.12), 20, 10)
    bmesh.ops.delete(mouth, geom=[v for v in mouth.verts if v.co.z > 0.005], context='VERTS')
    add('head', mk('Mouth', at(mouth, mp, mn, face=True, roll=0.12), 'MOUTH'),
        mk('Tongue', at(ell((0.085, 0.03, 0.045), 12, 6), mp - U * 0.075 + T * 0.035 + mn * 0.03, mn, face=True), 'GOO', PINK),
        *[mk(f'Tooth{s}', at(rbox((0.048, 0.025, 0.07), 0.022, 2), mp + mn * 0.05 + T * s * 0.052 - U * 0.035, mn, face=True, roll=-0.06 * s), 'GOO',
             lambda v, z0=mp.z: WHITE.lerp(V((0.86, 0.9, 1.0)), smooth(z0, z0 - 0.1, v.co.z)), 0.014)
          for s in (-1, 1)])
    blep = ell((0.06, 0.035, 0.11), 12, 8)   # tongue lolling out of the mouth corner, shown only in the death
    add('blep', mk('Blep', at(blep, mp + T * 0.09 - U * 0.11 + mn * 0.06, mn, face=True, roll=-0.3), 'GOO',
                   lambda v, z0=mp.z: PINK.lerp(PINK_D, smooth(z0 - 0.06, z0 - 0.2, v.co.z)), 0.015))
    for s in (-1, 1):   # cyan blush (glowing, never red circles)
        q, m = front(s * 0.5, 1.9)
        add('head', mk(f'Blush{s}', at(ell((0.1, 0.02, 0.055), 12, 6), q + m * 0.005, m, face=True, roll=-s * 0.2), 'GLOW'))

    # glowing whiskers, three a side
    for s, bone in ((1, 'whiskL'), (-1, 'whiskR')):
        for k in (-1, 0, 1):
            q, m = front(s * 0.2, 1.86 + 0.04 * k)
            c = [q - m * 0.02, q + V((s * 0.18, -0.05, 0.01 + 0.03 * k)), q + V((s * 0.36, -0.01, 0.03 + 0.08 * k)), q + V((s * 0.5, 0.06, 0.07 + 0.13 * k))]
            pts = [(pt, 0.02 - 0.011 * j / 7) for j, pt in enumerate(bezier(c, 8))]
            add(bone, mk(f'Wh{s}{k}', tube(pts, 5)[0], 'GLOW', None, 0.012))

    # round cupped ears; the right one flops out further and wears a brass ring
    ear_base = {}
    for s, bone in ((1, 'earL'), (-1, 'earR')):
        R = 0.42
        e = blob(V((0, 0, 0)), (R, 0.1, R), 22, 10, flat=1)
        inner = blob(V((0, 0, 0)), (0.31, 0.1, 0.31), 18, 8, flat=1)
        for bm, rr, dy in ((e, R, 0.0), (inner, 0.31, -0.012)):
            for v in bm.verts:
                if v.co.y < 0:
                    v.co.y += 0.07 * (1 - min(1, (v.co.x / rr) ** 2 + (v.co.z / rr) ** 2)) + dy
        Me = (Matrix.Translation(V((s * 0.6, 0.1, 2.6))) @ Matrix.Rotation(s * 0.3, 4, 'Z')
              @ Matrix.Rotation(s * (0.42 if s > 0 else 0.55), 4, 'Y') @ Matrix.Rotation(-0.2, 4, 'X'))
        e.transform(Me); inner.transform(Me)
        add(bone, mk(f'Ear{s}', e, 'GOO', lambda v: FUR_L if (Me.inverted() @ v.co).y < -0.02 else FUR.lerp(FUR_D, 0.4), 0.05),
            mk(f'Inner{s}', inner, 'GOO', lambda v: V((0.72, 0.95, 1.0)).lerp(V((0.55, 0.6, 0.95)), smooth(0.08, 0.3, (Me.inverted() @ v.co).xz.length))))
        ear_base[s] = Me @ V((0, 0, -0.32))
        if s < 0:
            th = -2.4
            rim = V((math.cos(th) * R, 0, math.sin(th) * R))
            ring = at(torus(0.075, 0.017, 16, 6), Me @ (rim * 1.08), (Me.to_3x3() @ V((-math.sin(th), 0, math.cos(th)))))
            add(bone, mk('Earring', ring, 'GOO', BRASS, 0.012))

    # static-charged fur standing on end: a crest on top and tufts at the cheeks
    hair_cols = [(0, FUR), (0.55, FUR_L), (1, TIP)]
    for i, (dx, dy, sz) in enumerate([(0.0, 0.2, 1.0), (-0.3, 0.12, 0.85), (0.32, 0.16, 0.85), (-0.15, 0.45, 0.85), (0.17, 0.48, 0.8),
                                      (-0.52, 0.32, 0.65), (0.55, 0.3, 0.6), (0.02, 0.75, 0.7), (-0.32, 0.8, 0.55), (0.34, 0.82, 0.55)]):
        d = V((dx, dy, 1)).normalized()
        q, m = head_hit(H + d * 3, -d)
        g = (d + V((dx * 0.5, dy * 0.2, 0.2))).normalized()
        add('hair', tuft(f'Hair{i}', q - g * 0.05, g, 0.15 * sz, 0.5 * sz, hair_cols))
    cheek_cols = [(0, FUR), (0.5, FUR_L), (1, PALE)]
    for s in (-1, 1):
        for j, (dz, sz) in enumerate(((-0.45, 0.75), (-0.2, 1.0), (0.05, 0.8))):
            d = V((s, -0.45, dz)).normalized()
            q, m = head_hit(H + d * 3, -d)
            g = (d + V((s * 0.4, 0, -0.15))).normalized()
            add('head', tuft(f'Tuft{s}{j}', q - g * 0.05, g, 0.12 * sz, 0.3 * sz, cheek_cols, hull=0.025))

    # welding goggles pushed up on the forehead
    Rs = Matrix.Rotation(-0.8, 3, 'X')
    SC = H + V((0, 0, 0.24))
    strap = []
    for i in range(32):
        d = Rs @ V((math.cos(i / 32 * TAU), math.sin(i / 32 * TAU), 0))
        q, m = head_hit(SC + d * 3, -d)
        strap.append((q + m * 0.02, m))
    add('head', mk('Strap', band(strap, 0.06, 0.022, closed=True), 'GOO', STRAP, 0.018, flat=True))
    cups = []
    for s in (-1, 1):
        d = Rs @ V((math.cos(-math.pi / 2 + s * 0.5), math.sin(-math.pi / 2 + s * 0.52), 0))
        q, m = head_hit(SC + d * 3, -d)
        g = q + m * 0.1
        cups.append(g)
        add('head', mk(f'Cup{s}', at(cyl(0.14, 0.12, 0.0, 0.12, 16), q - m * 0.02, m), 'GOO', BRASS_D, 0.022),
            mk(f'Rim{s}', at(torus(0.12, 0.03, 16, 5), g, m), 'GOO', BRASS, 0.018),
            mk(f'Glass{s}', at(ell((0.105, 0.105, 0.035), 14, 7), g, m), 'GOO',
               lambda v, z0=g.z: V((0.16, 0.4, 0.72)).lerp(V((0.7, 0.95, 1.0)), smooth(z0 - 0.06, z0 + 0.08, v.co.z))),
            mk(f'Glint{s}', at(ell((0.022, 0.065, 0.012), 8, 5), g + m * 0.03 + V((-0.03, 0, 0.02)), m, roll=0.7), 'SHINE'))
    mid = (cups[0] + cups[1]) / 2 + V((0, 0, 0.04))
    add('head', mk('Bridge', tube([(cups[0], 0.03), (mid, 0.032), (cups[1], 0.03)], 8)[0], 'GOO', BRASS_D, 0.015))

    # ---------------- torso: pear-shaped, jagged-edged belly patch, pack slings and a chest strap with a bolt badge
    B, BR = V((0, 0.05, 0.9)), (0.7, 0.6, 0.72)
    torso = blob(B, BR, 28, 18, flat=0.75)
    for v in torso.verts:
        k = (v.co.z - B.z) / BR[2]
        w = 1.05 if k < 0 else 1.05 - 0.25 * k * k
        v.co.x *= w; v.co.y = B.y + (v.co.y - B.y) * w
    torso_hit = caster(torso)
    tfront = lambda x, z: torso_hit(V((x, -5, z)), V((0, 1, 0)))
    def torso_col(v):
        x, y, z = v.co
        c = FUR_D.lerp(FUR, smooth(0.35, 1.5, z))
        e = (x / 0.44) ** 2 + ((z - 0.85) / 0.5) ** 2
        edge = 1 + 0.12 * math.sin(math.atan2(z - 0.85, x) * 9)
        return c.lerp(BELLY, smooth(edge + 0.1, edge - 0.1, e)) if y < B.y - 0.15 else c
    add('torso', mk('Torso', torso, 'GOO', torso_col, 0.075))
    for s in (-1, 1):
        pts = []
        for i in range(9):
            q, m = tfront(s * (0.3 + 0.1 * i / 8), 1.52 - 0.7 * i / 8)
            pts.append((q + m * 0.012, m))
        add('torso', mk(f'Sling{s}', band(pts, 0.055, 0.02), 'GOO', STRAP, 0.018, flat=True))
    pts = []
    for i in range(11):
        q, m = tfront(-0.4 + 0.08 * i, 1.04)
        pts.append((q + m * 0.018, m))
    add('torso', mk('ChestStrap', band(pts, 0.045, 0.02), 'GOO', STRAP, 0.018, flat=True))
    q, m = tfront(0, 1.04)
    add('torso', mk('Badge', at(cyl(0.13, 0.12, 0, 0.05, 20), q, m), 'GOO', BRASS, 0.02),
        mk('BadgeBolt', at(bolt(0.2, 0.03), q + m * 0.065, m, face=True), 'GLOW', None, 0.012, flat=True))

    # ---------------- rubber boots
    for s, bone in ((1, 'footL'), (-1, 'footR')):
        Mb = Matrix.Translation(V((s * 0.34, -0.1, 0))) @ Matrix.Rotation(s * 0.25, 4, 'Z')
        foot = blob(V((0, -0.08, 0.13)), (0.2, 0.28, 0.15), 16, 10, flat=0.85)
        for v in foot.verts:   # toe turns up a little
            if v.co.y < -0.2:
                v.co.z += 0.12 * (-0.2 - v.co.y)
        shaft = blob(V((0, 0.04, 0.33)), (0.165, 0.16, 0.2), 12, 8, flat=1)
        cuff = torus(0.165, 0.045, 16, 5); cuff.transform(Matrix.Translation(V((0, 0.04, 0.48))))
        for bm in (foot, shaft, cuff):
            bm.transform(Mb)
        add(bone, mk(f'Boot{s}', foot, 'GOO', lambda v: SOLE if v.co.z < 0.04 else RUB.lerp(RUB_L, 0.6 * smooth(0.1, 0.28, v.co.z)), 0.045),
            mk(f'Shaft{s}', shaft, 'GOO', RUB, 0.04), mk(f'BootCuff{s}', cuff, 'GOO', RUB_D, 0.025))

    # ---------------- arms: left holds up a crackling orb, right fist on the hip
    def arm(name, S, E, W):
        pts = catmull([S, E, W], 6)
        bm, along = tube([(pt, 0.15 - 0.05 * i / (len(pts) - 1)) for i, pt in enumerate(pts)], 12)
        o = mk(name, bm, 'GOO', lambda v: FUR.lerp(FUR_L, 0.5 * max(0, along[v][1])) if v in along else FUR, 0.05)
        return o, (W - pts[-2]).normalized()
    S1, E1, W1 = V((0.6, -0.02, 1.34)), V((0.98, -0.1, 1.5)), V((1.2, -0.22, 1.86))
    o, dw = arm('ArmL', S1, E1, W1)
    HC = W1 + dw * 0.17
    O = HC + dw * 0.26
    glove = lambda v, z0=HC.z: RUB.lerp(RUB_L, 0.5 * smooth(-0.1, 0.15, v.co.z - z0))
    add('armL', o, mk('GloveCuffL', at(cyl(0.12, 0.17, 0, 0.13, 16), W1 - dw * 0.05, dw), 'GOO', RUB_D, 0.03),
        mk('Palm', at(blob(V((0, 0, 0)), (0.18, 0.16, 0.12), 16, 10, flat=1), HC, dw), 'GOO', glove, 0.04))
    e1 = (V((0, -1, 0)) - dw * dw.dot(V((0, -1, 0)))).normalized(); e2 = dw.cross(e1)
    for j, a in enumerate((0.9, 0.2, -0.5, -1.9)):
        fp = O - dw * 0.12 + (e1 * math.cos(a) + e2 * math.sin(a)) * 0.17
        add('armL', mk(f'Finger{j}', at(blob(V((0, 0, 0)), (0.055, 0.055, 0.085), 8, 6, flat=1), fp, dw + (fp - O).normalized() * 0.3), 'GOO', glove, 0.025))
    add('orb', mk('Orb', at(ell((0.19, 0.19, 0.19), 18, 10), O), 'GLOW', None, 0.02),
        mk('OrbCore', at(ell((0.09, 0.05, 0.09), 12, 8), O + V((-0.05, -0.16, 0.05))), 'HOT'))
    ring = torus(0.28, 0.016, 24, 4); ring.transform(Matrix.Translation(O) @ Matrix.Rotation(0.6, 4, 'X') @ Matrix.Rotation(0.3, 4, 'Y'))
    add('orb', mk('OrbRing', ring, 'GLOW'))
    for j in range(3):
        a = j / 3 * TAU + 0.4
        d = V((math.cos(a), math.sin(a), 0.5)).normalized()
        add('orb', mk(f'OrbArc{j}', at(bolt(0.22, 0.025), O + d * 0.3, d), 'HOT', None, 0.01, flat=True))

    S2, E2, W2 = V((-0.6, -0.02, 1.34)), V((-1.0, 0.08, 1.06)), V((-0.78, -0.12, 0.82))
    o, dw2 = arm('ArmR', S2, E2, W2)
    FC = W2 + dw2 * 0.12
    add('armR', o, mk('GloveCuffR', at(cyl(0.12, 0.165, 0, 0.12, 16), W2 - dw2 * 0.04, dw2), 'GOO', RUB_D, 0.03),
        mk('Fist', at(blob(V((0, 0, 0)), (0.17, 0.15, 0.15), 16, 10, flat=1), FC, dw2), 'GOO', RUB, 0.04),
        mk('Thumb', at(blob(V((0, 0, 0)), (0.06, 0.06, 0.09), 10, 8, flat=1), FC + V((0.02, -0.12, 0.08)), V((0.3, -0.3, 1))), 'GOO', RUB, 0.025))

    # ---------------- battery pack: hazard stripes, two glowing cells, a Tesla coil and an antenna with a warning bulb
    P0, PE = V((0, 0.74, 1.12)), V((0.42, 0.22, 0.4))
    pack = rbox(PE, 0.1, 5); pack.transform(Matrix.Translation(P0))
    def pack_col(v):
        x, y, z = v.co
        if P0.z - PE.z + 0.04 < z < P0.z - PE.z + 0.17:
            return HAZ if int(math.floor((x + z) * 7)) % 2 else BLK
        return CASE.lerp(CASE_L, smooth(P0.z, P0.z + PE.z, z))
    add('pack', mk('Pack', pack, 'GOO', pack_col, 0.04, per_face=True))
    for s in (-1, 1):
        Mc = Matrix.Translation(P0 + V((s * 0.26, -0.02, PE.z - 0.03))) @ Matrix.Rotation(s * 0.22, 4, 'Y')
        for nm, bm, mat, col, hl in (('Lo', cyl(0.11, 0.11, 0, 0.12), 'GOO', CASE_L, 0.025), ('Cell', cyl(0.095, 0.095, 0.1, 0.36), 'GLOW', None, 0),
                                     ('Hi', cyl(0.11, 0.105, 0.34, 0.44), 'GOO', CASE_L, 0.025), ('Tip', cyl(0.045, 0.04, 0.43, 0.5, 10), 'GOO', BRASS, 0.015)):
            bm.transform(Mc)
            add('pack', mk(f'{nm}{s}', bm, mat, col, hl))
    TC = P0 + V((0.12, 0.06, PE.z - 0.02))
    add('coil', mk('CoilBase', at(cyl(0.17, 0.14, 0, 0.1, 18), TC), 'GOO', CASE_L, 0.025),
        mk('CoilShaft', at(cyl(0.06, 0.05, 0.05, 1.25, 10), TC), 'GOO', CASE, 0.02))
    pts = []
    for i in range(76):
        u = i / 75; a = u * 9 * TAU; rr = 0.115 - 0.03 * u
        pts.append((TC + V((math.cos(a) * rr, math.sin(a) * rr, 0.22 + 0.8 * u)), 0.028))
    bm, along = tube(pts, 5)
    add('coil', mk('Winding', bm, 'GOO', lambda v: COP_L if v in along and along[v][1] > 0.5 else COP, 0.015))
    TOP = TC + V((0, 0, 1.3)); BALL = TOP + V((0, 0, 0.1))
    add('coil', mk('Toroid', at(torus(0.15, 0.06, 18, 6), TOP), 'GOO', STEEL, 0.02),
        mk('Ball', at(ell((0.1, 0.1, 0.1), 14, 8), BALL), 'HOT', None, 0.015))
    for j in range(3):
        a = j / 3 * TAU
        d = V((math.cos(a), math.sin(a), 0.6)).normalized()
        add('coilArc', mk(f'Arc{j}', at(bolt(0.3, 0.025), BALL + d * 0.24, d), 'GLOW', None, 0.012, flat=True))
    AN = P0 + V((-0.27, 0.08, PE.z - 0.02))
    spring = [(AN + V((math.cos(u * 4 * TAU) * 0.045, math.sin(u * 4 * TAU) * 0.045, 0.02 + 0.2 * u)), 0.016) for u in [i / 31 for i in range(32)]]
    add('antenna', mk('Spring', tube(spring, 4)[0], 'GOO', CASE_L, 0.012),
        mk('Rod', at(cyl(0.032, 0.024, 0.2, 1.25, 8), AN), 'GOO', CASE, 0.012),
        mk('Bulb', at(ell((0.075, 0.075, 0.085), 12, 8), AN + V((0, 0, 1.3))), 'AMBER', None, 0.018))

    # ---------------- tail: a pink ringed rat tail, a copper clamp, then a coiled copper cord ending in a live plug
    TP = [V((0, 0.6, 0.48)), V((0, 1.0, 0.28)), V((-0.55, 1.22, 0.24)), V((-1.05, 1.02, 0.55)), V((-1.26, 0.74, 1.12)), V((-1.2, 0.5, 1.66))]
    cl = catmull(TP, 24)
    L = [0.0]
    for a, b in zip(cl, cl[1:]):
        L.append(L[-1] + (b - a).length)
    us = [l / L[-1] for l in L]
    fr = frames(cl)
    def sample(u):
        i = max(0, min(len(us) - 2, bisect.bisect_right(us, u) - 1))
        return cl[i].lerp(cl[i + 1], (u - us[i]) / (us[i + 1] - us[i])), fr[i]
    idx = lambda u: min(range(len(us)), key=lambda i: abs(us[i] - u))
    i1, i3 = idx(0.2), idx(0.92)
    bm, along = tube([(pt, 0.1 - 0.035 * j / i1) for j, pt in enumerate(cl[:i1 + 1])], 10)
    tail_objs = [mk('TailRoot', bm, 'GOO', lambda v: PINK_D if v in along and round(along[v][0] * i1) % 3 == 0 else PINK, 0.03),
                 mk('Clamp', at(torus(0.075, 0.03, 18, 6), cl[i1], fr[i1][0]), 'GOO', COP_D, 0.02),
                 mk('Core', tube([(pt, 0.038) for pt in cl[i1:i3 + 1:2]], 5)[0], 'GOO', CASE)]
    turns, hel = 10, []
    N = turns * 12
    for j in range(N + 1):
        c, (t, nn, bb) = sample(0.21 + 0.71 * j / N)
        a = j / N * turns * TAU
        hel.append((c + (nn * math.cos(a) + bb * math.sin(a)) * 0.085, 0.04))
    bm, along = tube(hel, 5)
    tail_objs.append(mk('Coil', bm, 'GOO', lambda v: (COP_L if along[v][1] > 0.55 else COP_D if along[v][1] < -0.5 else COP) if v in along else COP, 0.022))
    tail_objs.append(mk('Cord', tube([(pt, 0.05) for pt in cl[i3:]], 8)[0], 'GOO', CASE, 0.02))
    te = fr[-1][0]
    PL = cl[-1] + te * 0.12
    plug = rbox(V((0.15, 0.12, 0.18)), 0.06, 4)
    paint(plug, lambda v: STEEL if v.co.z > 0.14 else (CASE_L if int((v.co.z + 0.2) * 22) % 2 else CASE))
    tail_objs.append(mk('Plug', at(plug, PL, te), 'GOO', None, 0.03))
    for s in (-1, 1):
        prong = rbox(V((0.04, 0.014, 0.095)), 0.012, 1)
        prong.transform(Matrix.Translation(V((s * 0.065, 0, 0.24))))
        tail_objs.append(mk(f'Prong{s}', at(prong, PL, te), 'GLOW', None, 0.012))
    ZP = PL + te * 0.4
    add('zap', mk('Zap', at(bolt(0.24, 0.025), ZP, te), 'HOT', None, 0.01, flat=True))

    # ---------------- presence: bolts orbiting low, sparks orbiting high; smoke puffs hidden inside for the death
    for i in range(4):
        a = i / 4 * TAU + 0.4
        d = V((math.cos(a), math.sin(a), 0))
        add('orbit', mk(f'Spark{i}', at(bolt(0.45, 0.05), V((0, 0, 1.15 + 0.2 * (1 if i % 2 else -1))) + d * 1.7, d, face=True, roll=0.35 * (1 if i % 2 else -1)),
                        'GLOW', None, 0.018, flat=True))
    for i in range(6):
        a = i / 6 * TAU
        p = V((math.cos(a) * 1.45, math.sin(a) * 1.45, 1.8 + 0.15 * math.sin(a * 3)))
        add('orbit2', mk(f'Speck{i}', at(ell((0.05, 0.05, 0.09), 4, 2), p), 'HOT', None, 0, flat=True))
    SM = V((0, 0.05, 0.85))
    for j, (dx, dz, r) in enumerate(((0.0, -0.1, 0.2), (0.1, 0.15, 0.17), (-0.07, 0.38, 0.14), (0.05, 0.56, 0.11))):
        c = SM + V((dx, 0, dz))
        add('smoke', mk(f'Smoke{j}', blob(c, (r, r, r * 0.85), 10, 6, flat=1), 'GOO', lambda v, c=c: SMOKE.lerp(SMOKE_L, smooth(c.z - 0.1, c.z + 0.1, v.co.z)), 0.02))

    # ---------------- skin: every piece rigid to its bone; the head group tipped up; the tail blended over three bones
    HEADS = ('head', 'hair', 'eyes', 'xeyes', 'blep', 'browL', 'browR', 'whiskL', 'whiskR', 'earL', 'earR')
    objs = []
    for bone, os_ in parts.items():
        for o in os_:
            if bone in HEADS:
                o.data.transform(TH)
            o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
            objs.append(o)
    tail = toon.join(tail_objs, 'Tail')
    kd = KDTree(len(cl))
    for i, pt in enumerate(cl):
        kd.insert(pt, i)
    kd.balance()
    T2, _ = sample(0.25); T3, _ = sample(0.6)
    g = {b: tail.vertex_groups.new(name=b) for b in ('tail1', 'tail2', 'tail3')}
    for v in tail.data.vertices:
        u = us[kd.find(v.co)[1]]
        w1 = 1 - smooth(0.12, 0.3, u); w3 = smooth(0.5, 0.7, u)
        for b, w in (('tail1', w1), ('tail2', max(0.0, 1 - w1 - w3)), ('tail3', w3)):
            if w > 0.001:
                g[b].add([v.index], w, 'REPLACE')
    mesh = toon.join(objs + [tail], 'VoltRatMesh')
    print('TRIS', sum(len(p.vertices) - 2 for p in mesh.data.polygons))

    th = lambda pt: tuple(TH @ V(pt))
    up = lambda pt, h: (tuple(pt), tuple(V(pt) + V((0, 0, h))))
    bones = {
        'root': ((0, 0, 0), (0, 0, 0.4), None),
        'body': ((0, 0, 0), (0, 0, 1.0), 'root'),
        'torso': (*up(V((0, 0.05, 0.4)), 0.9), 'body'),
        'footL': (*up(V((0.34, 0.02, 0.03)), 0.4), 'body'),
        'footR': (*up(V((-0.34, 0.02, 0.03)), 0.4), 'body'),
        'pack': (*up(P0 - V((0, 0, 0.3)), 0.7), 'body'),
        'coil': (*up(TC, 0.8), 'pack'),
        'coilArc': (*up(BALL, 0.3), 'coil'),
        'antenna': (*up(AN, 0.5), 'pack'),
        'head': (*up(NECK, 0.9), 'body'),
        'earL': (*up(TH @ ear_base[1], 0.4), 'head'),
        'earR': (*up(TH @ ear_base[-1], 0.4), 'head'),
        'hair': (*up(th((0, 0.1, 2.55)), 0.4), 'head'),
        'eyes': (*up(th((0, -0.62, EZ)), 0.3), 'head'),
        'xeyes': (*up(th((0, -0.62, EZ)), 0.3), 'head'),
        'blep': (*up(th((0.0, -0.75, 1.78)), 0.2), 'head'),
        'browL': (*up(th((0.28, -0.6, 2.36)), 0.2), 'head'),
        'browR': (*up(th((-0.28, -0.6, 2.4)), 0.2), 'head'),
        'whiskL': (*up(th((0.2, -0.74, 1.81)), 0.2), 'head'),
        'whiskR': (*up(th((-0.2, -0.74, 1.81)), 0.2), 'head'),
        'armL': (*up(S1, 0.5), 'body'),
        'orb': (*up(O, 0.3), 'armL'),
        'armR': (*up(S2, 0.5), 'body'),
        'tail1': (*up(TP[0], 0.4), 'body'),
        'tail2': (*up(T2, 0.4), 'tail1'),
        'tail3': (*up(T3, 0.4), 'tail2'),
        'zap': (*up(ZP, 0.3), 'tail3'),
        'orbit': ((0, 0, 1.15), (0, 0, 1.6), 'root'),
        'orbit2': ((0, 0, 1.8), (0, 0, 2.2), 'root'),
        'smoke': (*up(SM, 0.4), 'root'),
    }
    r = toon.rig('VoltRat', bones, [(mesh, {})])
    animate(r, TH, SM)
    toon.export(r, 'boss-rat')


# ------------------------------------------------------------------ animation
# Bones point up, so in bone space: rotation x tips forward (toward the camera), z tips toward -X, y spins about up;
# location y is up.
CH, DEF = ('location', 'rotation_euler', 'scale'), {'location': (0, 0, 0), 'rotation_euler': (0, 0, 0), 'scale': (1, 1, 1)}
HIDE = (0.001, 0.001, 0.001)


def keys(r, name, frames):
    """Key every channel of every bone on every frame, so switching actions never leaves a bone stuck."""
    toon.action(r, name, [(f, {b: {ch: poses.get(b, {}).get(ch, DEF[ch]) for ch in CH} for b in r.pose.bones.keys()}) for f, poses in frames])


def idle(f):
    t = f / 48 * TAU
    s, c = math.sin, math.cos
    pulse = lambda ph, k=2: max(0.0, s(k * t + ph)) ** 12              # a quick twitch
    blink = 0.08 if f == 30 else 1.0
    waggle = 0.04 * max(0.0, s(t * 4)) ** 2 if f <= 24 else 0.0         # the raised brow bobs twice: "heh heh"
    tap = max(0.0, s(t * 4)) ** 2 if f >= 24 else 0.0                   # impatient toe tap
    flick = 0.65 + 0.35 * abs(s(5 * t))
    return {
        'body': {'rotation_euler': (0, 0, 0.02 * s(t))},
        'torso': {'scale': (1 + 0.025 * s(2 * t), 1 - 0.02 * s(2 * t), 1 + 0.025 * s(2 * t))},
        'head': {'location': (0, 0.025 * s(2 * t - 0.6), 0), 'rotation_euler': (0.04 * s(2 * t - 1.0), 0.06 * s(t + 0.5), 0.07 * s(t))},
        'earL': {'rotation_euler': (0.08 * s(2 * t + 1), 0, -0.05 * s(t) - 0.3 * pulse(0.9))},
        'earR': {'rotation_euler': (0.08 * s(2 * t + 2), 0, 0.05 * s(t) + 0.3 * pulse(3.6))},
        'hair': {'scale': (1 + 0.05 * s(6 * t), 1 + 0.1 * s(6 * t + 1), 1 + 0.05 * s(6 * t)), 'rotation_euler': (0, 0.05 * s(3 * t), 0)},
        'eyes': {'scale': (1, blink, 1)},
        'xeyes': {'scale': HIDE},
        'blep': {'scale': HIDE},
        'browR': {'location': (0, waggle, 0)},
        'browL': {'location': (0, -0.3 * waggle, 0)},
        'whiskL': {'rotation_euler': (0, 0.12 * s(3 * t), -0.15 * pulse(2.0, 3))},
        'whiskR': {'rotation_euler': (0, -0.12 * s(3 * t + 1), 0.15 * pulse(4.2, 3))},
        'armL': {'rotation_euler': (0.05 * s(2 * t - 0.4), 0, 0.06 * s(2 * t))},
        'orb': {'rotation_euler': (0, 2 * t, 0), 'scale': (1 + 0.07 * s(6 * t),) * 3},
        'armR': {'rotation_euler': (0, 0, 0.03 * s(2 * t))},
        'footR': {'rotation_euler': (-0.18 * tap, 0, 0)},
        'pack': {'rotation_euler': (0.02 * s(2 * t - 1.2), 0, 0)},
        'coil': {'rotation_euler': (0.04 * s(2 * t - 1.8), 0, 0.03 * s(t + 1))},
        'coilArc': {'rotation_euler': (0, 3 * t, 0), 'scale': (flick, 0.6 + 0.4 * abs(c(5 * t)), flick)},
        'antenna': {'rotation_euler': (0.1 * s(2 * t - 2.2), 0, 0.12 * s(2 * t + 1))},
        'tail1': {'rotation_euler': (0.04 * s(t), 0.12 * s(t), 0)},
        'tail2': {'rotation_euler': (0.06 * s(t - 0.7), 0.16 * s(t - 0.7), 0)},
        'tail3': {'rotation_euler': (0.1 * s(t - 1.4), 0.22 * s(t - 1.4), 0.05 * s(2 * t))},
        'zap': {'scale': (0.5 + 0.5 * abs(s(4 * t + 0.5)),) * 3},
        'orbit': {'rotation_euler': (0, t, 0)},
        'orbit2': {'rotation_euler': (0, -2 * t, 0)},
        'smoke': {'scale': HIDE},
    }


def die(f):
    """Overload: hops and buzzes, fur poofs, eyes go X, sparks burst, then it keels over sideways and smokes."""
    p = f / 32
    jolt = smooth(0.0, 0.1, p) * (1 - smooth(0.28, 0.42, p))
    shake = math.sin(p * 95) * jolt
    flail = math.sin(p * 40) * jolt
    fall = smooth(0.34, 0.74, p)
    land = math.sin(smooth(0.74, 0.95, p) * math.pi)
    pop = smooth(0.12, 0.2, p)
    burst, fade = smooth(0.02, 0.35, p), 1 - smooth(0.3, 0.62, p)
    gone = lambda a, b, k=1.0: (max(0.001, k * (1 - smooth(a, b, p))),) * 3
    ring = lambda k: ((1 + k * burst) * fade + 0.001, max(0.001, fade), (1 + k * burst) * fade + 0.001)
    return {
        'body': {'location': (0.25 * fall, 0.3 * jolt + 0.6 * fall + 0.08 * land, 0), 'rotation_euler': (0, 0, 0.06 * shake - 1.3 * fall + 0.1 * land)},
        'torso': {'scale': (1 + 0.1 * jolt, 1 + 0.06 * jolt, 1 + 0.1 * jolt)},
        'head': {'rotation_euler': (-0.1 * jolt, -0.5 * fall, 0.12 * shake + 0.45 * fall)},
        'earL': {'rotation_euler': (0, 0, 0.3 * jolt - 0.5 * fall)},
        'earR': {'rotation_euler': (0, 0, -0.3 * jolt + 0.5 * fall)},
        'hair': {'scale': (1 + 0.45 * smooth(0, 0.15, p), 1 + 0.6 * smooth(0, 0.15, p), 1 + 0.45 * smooth(0, 0.15, p))},
        'eyes': {'scale': (max(0.001, 1 - pop),) * 3},
        'xeyes': {'scale': (max(0.001, pop),) * 3},
        'blep': {'scale': (max(0.001, smooth(0.6, 0.8, p)),) * 3},
        'browL': {'location': (0, 0.06 * jolt, 0)},
        'browR': {'location': (0, 0.06 * jolt, 0)},
        'whiskL': {'rotation_euler': (0, 0.3 * flail, -0.4 * jolt + 0.3 * fall)},
        'whiskR': {'rotation_euler': (0, -0.3 * flail, 0.4 * jolt - 0.3 * fall)},
        'armL': {'rotation_euler': (0.2 * flail, 0, -0.35 * jolt + 1.3 * fall)},
        'orb': {'rotation_euler': (0, p * 20, 0), 'scale': gone(0.22, 0.32, 1 + 0.4 * jolt)},
        'armR': {'rotation_euler': (-0.2 * flail, 0, -0.6 * jolt - 0.4 * fall)},
        'footL': {'rotation_euler': (0.3 * flail - 0.3 * fall, 0, 0)},
        'footR': {'rotation_euler': (-0.3 * flail - 0.2 * fall, 0, 0)},
        'pack': {'rotation_euler': (0.08 * shake, 0, 0)},
        'coil': {'rotation_euler': (0.2 * shake, 0, -0.15 * shake + 0.3 * fall)},
        'coilArc': {'rotation_euler': (0, p * 25, 0), 'scale': gone(0.35, 0.5, 1 + 1.5 * jolt)},
        'antenna': {'rotation_euler': (0.4 * flail, 0, 0.5 * fall)},
        'tail1': {'rotation_euler': (-0.3 * jolt, 0, 0.2 * fall)},
        'tail2': {'rotation_euler': (-0.3 * jolt + 0.2 * fall, 0.3 * flail, 0)},
        'tail3': {'rotation_euler': (-0.4 * jolt + 0.3 * fall, -0.3 * flail, 0)},
        'zap': {'scale': gone(0.35, 0.5, 1 + 2 * jolt)},
        'orbit': {'rotation_euler': (0, p * 14, 0), 'scale': ring(1.6)},
        'orbit2': {'rotation_euler': (0, -p * 18, 0), 'scale': ring(2.0)},
        'smoke': {'scale': HIDE},
    }


def animate(r, TH, SM):
    keys(r, 'idle', [(f, idle(f)) for f in range(0, 49, 2)])
    keys(r, 'die', [(f, die(f)) for f in range(0, 33)])
    # smoke rises from wherever the head ends up: follow the evaluated head bone
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    top_rest = TH @ V((0, 0.12, 2.55))
    sm = r.pose.bones['smoke']
    for f in range(0, 33):
        sc.frame_set(f)
        hb = r.evaluated_get(dg).pose.bones['head']
        top = hb.matrix @ hb.bone.matrix_local.inverted() @ top_rest
        q = smooth(0.35, 1.0, f / 32)
        d = top + V((0.15 * q, 0, 0.3 + 0.9 * q)) - SM
        sm.location, sm.rotation_euler, sm.scale = (d.x, d.z, -d.y), (0, 1.5 * q, 0), (max(0.001, 1.6 * q),) * 3
        for ch in CH:
            sm.keyframe_insert(ch, frame=f)


build()
