# Frost Wyrm, the ice zone boss (map boss rungs 13-15). A chubby little serpent dragon coiled on a frozen pond:
# icy blue body with a pale belly of segmented plates and frost diamonds down its flanks, glowing crystal spikes along
# its back, curved ice horns, a frilly fin crest and fan ear-fins, a crystal gem in its forehead, big violet eyes,
# a fanged grin, frosty brows and long curly whiskers, and a red striped scarf (it feels the cold, apparently).
# Presence: a ring of frozen mist round the pond, ice shards and snowflakes in orbit, crystal clusters and snow lumps.
# Idle: the neck sways like a serpent, ear-fins flutter, tail tip flicks, frost puffs from the nose and mouth, blinks.
# Die: shivers, frost crusts over it, it cracks, the spikes pop off and it slumps over its coil, x-eyed, tongue out.
# Exports field3d/assets/bosses/boss-wyrm.glb (actions: idle, die).
# Run: blender --background --python tools/blender/boss_wyrm.py
import sys, os, math, random, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import drop
from elem_bosses import bezier, torus, smooth
from mathutils import Vector as V, Matrix, Euler, Quaternion
from mathutils.bvhtree import BVHTree

TAU = math.tau
UP = V((0, 0, 1))
I4 = Matrix.Identity(4)

# --- palette
ICE_D, ICE, ICE_L = V((0.12, 0.25, 0.6)), V((0.28, 0.54, 0.9)), V((0.56, 0.8, 1.0))
BELLY, BELLY_D = V((0.9, 0.96, 1.0)), V((0.6, 0.73, 0.92))
FROST, FROST_D = V((0.9, 0.97, 1.0)), V((0.66, 0.82, 0.97))
HORN, HORN_D = V((0.82, 0.93, 1.0)), V((0.5, 0.68, 0.92))
FIN, FIN_L, FIN_D = V((0.5, 0.86, 1.0)), V((0.86, 0.98, 1.0)), V((0.28, 0.56, 0.9))
RED, RED_D, CREAM = V((0.9, 0.2, 0.3)), V((0.62, 0.08, 0.2)), V((1.0, 0.94, 0.84))
GOLD, GOLD_L, GOLD_D = V((1.0, 0.78, 0.26)), V((1.0, 0.93, 0.58)), V((0.78, 0.46, 0.1))
VIO, VIO_L, NAVY = V((0.42, 0.22, 0.86)), V((0.8, 0.62, 1.0)), V((0.06, 0.05, 0.2))
MOUTH, TONGUE, BLUSH = V((0.22, 0.06, 0.24)), V((1.0, 0.48, 0.62)), V((1.0, 0.58, 0.78))
POND, POND_L = V((0.6, 0.84, 0.98)), V((0.9, 0.98, 1.0))
M = {}


# ------------------------------------------------------------------ helpers
def ss(a, b, x):
    return smooth(a, b, x)


def clamp01(x):
    return max(0.0, min(1.0, x))


def bump(a, b, x):
    return math.sin(math.pi * clamp01((x - a) / (b - a)))


def ein(a, b, x):
    return clamp01((x - a) / (b - a)) ** 2


def T(v):
    return Matrix.Translation(V(v))


def rot_about(p, e):
    return T(p) @ Euler(e).to_matrix().to_4x4() @ T(-V(p))


def scale_about(p, s):
    return T(p) @ Matrix.Diagonal(V((*s, 1))) @ T(-V(p))


def align(d, up=UP):
    return up.rotation_difference(d.normalized()).to_matrix().to_4x4()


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


def piece(name, bm, col=(1, 1, 1), hull=0.0, xf=None, mat='GOO', flat=False):
    """Paint (a colour, or fn(vertex) of the bm's own coordinates), place with xf, add the outline hull."""
    toon.paint(bm, col if callable(col) else (lambda v, c=V(col): c))
    if xf is not None:
        bm.transform(xf)
    if hull:
        toon.hull(bm, hull)
    return toon.to_obj(name, bm, [M[mat], M['OUT']] if hull else [M[mat]], not flat)


def crystal(L, r, sides=6):
    """A shard along +z from 0 (buried end) to L: a hexagonal bipyramid, long tip up."""
    bm = bmesh.new()
    bot = bm.verts.new(V((0, 0, 0)))
    top = bm.verts.new(V((0, 0, L)))
    ring = [bm.verts.new(V((math.cos(k / sides * TAU) * r, math.sin(k / sides * TAU) * r, L * 0.3))) for k in range(sides)]
    for k in range(sides):
        a, b = ring[k], ring[(k + 1) % sides]
        bm.faces.new((a, b, top)); bm.faces.new((b, a, bot))
    bm.normal_update()
    return bm


def sweep(path, top_of, seg=10):
    """Tube along [(point, width, height)]; height runs along top_of(i, p, t). Returns bm, {vert: (s, cos, sin)}
    (sin +1 on top, -1 underneath) and the frames [(p, side, top, w, h, t)]."""
    bm, rings, info, frames = bmesh.new(), [], {}, []
    n = len(path)
    for i, (p, w, h) in enumerate(path):
        t = (path[min(i + 1, n - 1)][0] - path[max(i - 1, 0)][0]).normalized()
        side = top_of(i, p, t).cross(t).normalized()
        top = t.cross(side)
        frames.append((p, side, top, w, h, t))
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


def ering(c, rad, w, h, segU=40, segV=8, bump_=None, zfn=None):
    """A ring around a vertical axis through c. Returns bm and {vert: (a, b)} (b: angle round the tube, pi/2 = up)."""
    bm, par, grid = bmesh.new(), {}, []
    for i in range(segU):
        a = i / segU * TAU
        k = 1 + (bump_(a) if bump_ else 0)
        r0, dz = rad(a), (zfn(a) if zfn else 0)
        row = []
        for j in range(segV):
            b = j / segV * TAU
            vv = bm.verts.new(c + V((math.cos(a) * (r0 + w * k * math.cos(b)), math.sin(a) * (r0 + w * k * math.cos(b)), dz + h * k * math.sin(b))))
            par[vv] = (a, b)
            row.append(vv)
        grid.append(row)
    for i in range(segU):
        for j in range(segV):
            bm.faces.new((grid[i][j], grid[(i + 1) % segU][j], grid[(i + 1) % segU][(j + 1) % segV], grid[i][(j + 1) % segV]))
    bm.normal_update()
    return bm, par


def weigh(o, weights):
    for b, fn in weights.items():
        g = o.vertex_groups.get(b) or o.vertex_groups.new(name=b)
        for v in o.data.vertices:
            w = fn(v.co)
            if w > 1e-3:
                g.add([v.index], min(1.0, w), 'REPLACE')


def key_action(r, name, frames, fn):
    """fn(frame) -> {bone: world-space delta matrix}. Bones are unparented, so pose = delta @ rest. Every bone keys
    every channel, so switching actions never leaves a stale pose."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    r.animation_data.action = act
    prev = {}
    for f in frames:
        D = fn(f)
        for pb in r.pose.bones:
            B = pb.bone.matrix_local
            loc, rot, sca = (B.inverted() @ D.get(pb.name, I4) @ B).decompose()
            e = rot.to_euler('XYZ', prev[pb.name]) if pb.name in prev else rot.to_euler('XYZ')
            prev[pb.name] = e
            pb.location, pb.rotation_euler, pb.scale = loc, e, sca
            for ch in ('location', 'rotation_euler', 'scale'):
                pb.keyframe_insert(ch, frame=f)


# ------------------------------------------------------------------ the spine: tail tip -> coil -> neck -> into the head
A0, SWEEP = math.radians(-38), math.radians(488)
NECK_TOP = V((0, -0.08, 1.82))
HC = V((0, -0.2, 2.18))          # head centre (head parts are built at 1x, then scaled up by HEAD_S)
HEAD_S = 1.25
DS = 0.07                        # ring spacing along the body


def coil_r(u):
    return 0.05 + 0.41 * (1 - (1 - min(1.0, u / 0.32)) ** 2) - 0.05 * ss(0.6, 1.0, u)


def coil_pt(u):
    a = A0 + SWEEP * u
    R = 1.26 - 0.3 * ss(0.0, 0.25, u) - 0.56 * ss(0.5, 1.0, u)
    r = coil_r(u)
    curl = (1 - ss(0.0, 0.12, u)) ** 2          # the tail tip curls up off the ice
    R += 0.16 * curl
    z = r * 0.92 + 0.56 * ss(0.55, 0.95, u) + 0.62 * curl
    return V((R * math.cos(a), R * math.sin(a), z)), r


def spine():
    raw = [coil_pt(i / 399) for i in range(400)]
    pc, rc = raw[-1]
    tc = (raw[-1][0] - raw[-2][0]).normalized()
    ctrl = [pc, pc + tc * 0.42 + UP * 0.12, NECK_TOP + V((0, 0.3, -0.5)), NECK_TOP]
    neck = bezier(ctrl, 120)[1:]
    for k, p in enumerate(neck):
        raw.append((p, rc + (0.33 - rc) * ss(0, 1, (k + 1) / 120)))
    p = NECK_TOP
    for k in range(1, 6):    # on into the head so the neck never shows a seam
        raw.append((p + (HC - p).normalized() * 0.05 * k, 0.33))
    L_COIL = sum((raw[i + 1][0] - raw[i][0]).length for i in range(399))
    # resample to even spacing
    cum = [0.0]
    for a, b in zip(raw, raw[1:]):
        cum.append(cum[-1] + (b[0] - a[0]).length)
    total = cum[-1]
    n = int(total / DS) + 1
    out, j = [], 0
    for i in range(n + 1):
        l = min(total, i * total / n)
        while j < len(cum) - 2 and cum[j + 1] < l:
            j += 1
        f = (l - cum[j]) / max(1e-9, cum[j + 1] - cum[j])
        out.append((raw[j][0].lerp(raw[j + 1][0], f), raw[j][1] + (raw[j + 1][1] - raw[j][1]) * f, l))
    return out, L_COIL, total


def belly_dir(p, l, L_COIL):
    w = ss(L_COIL - 0.4, L_COIL + 0.5, l)
    rd = V((p.x, p.y, 0))
    rd = rd.normalized() if rd.length > 1e-3 else V((0, -1, 0))
    return (rd * 0.45 - UP).normalized().lerp(V((0, -1, -0.15)).normalized(), w).normalized()


# ------------------------------------------------------------------ head pieces
def eye(side, p, n):
    F = frame(p, n, spin=-side * 0.12)
    def iris(v):
        c = VIO.lerp(VIO_L, smooth(0.04, -0.12, v.co.y))
        return c.lerp(V((0.2, 0.08, 0.45)), smooth(0.78, 0.95, math.hypot(v.co.x / 0.12, v.co.y / 0.145)))
    ix = -side * 0.015
    return toon.join([
        piece('Sclera', ell((0.175, 0.205, 0.1), 18, 10), lambda v: V((1, 1, 1)).lerp(V((0.78, 0.86, 1.0)), smooth(0.04, -0.2, v.co.y)), 0.022, F @ T((0, 0, -0.03))),
        piece('Iris', ell((0.12, 0.145, 0.05), 20, 8), iris, 0, F @ T((ix, -0.02, 0.055))),
        piece('Pupil', ell((0.06, 0.08, 0.03), 14, 6), NAVY, 0, F @ T((ix, -0.02, 0.1))),
        piece('ShineA', ell((0.04, 0.048, 0.02), 12, 6), xf=F @ T((ix - 0.04, 0.035, 0.13)), mat='SHINE'),
        piece('ShineB', ell((0.019, 0.021, 0.012), 10, 5), xf=F @ T((ix + 0.045, -0.065, 0.125)), mat='SHINE'),
    ], f'Eye{side}'), F


def xeye(side, F):
    """Die-only 'x' eye, two crossed bars."""
    bars = []
    for k, a in enumerate((0.75, -0.75)):
        bm = ell((0.16, 0.035, 0.035), 12, 6)
        bars.append(piece(f'X{side}{k}', bm, NAVY, 0, F @ T((0, 0, 0.02)) @ Matrix.Rotation(a, 4, 'Z')))
    return toon.join(bars, f'XEye{side}')


def ear_fin(side, base, n):
    """A fan of three frilly lobes, ribbed, sticking out sideways-back from the head."""
    X = V((side * 1.0, 0.45, 0.28)).normalized()
    Y = (UP - X * UP.dot(X)).normalized()
    Z = X.cross(Y)
    R = Matrix((X, Y, Z)).transposed().to_4x4()
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=6, radius=1)
    rib = {}
    for v in bm.verts:
        x, y, z = v.co
        th = math.atan2(y, x)
        lobe = abs(math.cos(2.5 * th)) ** 0.6
        k = 0.42 * (0.55 + 0.45 * lobe) * (0.25 + 0.75 * ss(1.9, 1.2, abs(th)))
        rib[v] = lobe
        v.co = V((x * k, y * k, z * 0.035))
    def col(v):
        r = v.co.xy.length
        c = FIN.lerp(FIN_L, ss(0.12, 0.38, r))
        return c.lerp(FIN_D, 0.55 * ss(0.85, 0.97, rib[v]) * ss(0.06, 0.16, r))
    return piece(f'EarFin{side}', bm, col, 0.022, T(base - n * 0.04) @ R)


def head_parts():
    """Cranium, snout and everything stuck on them, untilted, around HC. Returns rigid parts, animated extras and anchors."""
    cb = bmesh.new()
    bmesh.ops.create_uvsphere(cb, u_segments=28, v_segments=18, radius=1)
    for v in cb.verts:
        x, y, z = v.co
        ck = 1 + 0.12 * max(0.0, -z + 0.15) * (1 - abs(z))   # puffy cheeks
        v.co = HC + V((x * 0.62 * ck, y * 0.55, z * (0.52 if z > 0 else 0.46)))
    SN = HC + V((0, -0.42, -0.24))
    sb = ell((0.37, 0.3, 0.22), 24, 14)
    sb.transform(T(SN))
    both = bmesh.new()
    for b in (cb, sb):
        me = bpy.data.meshes.new('tmp'); b.to_mesh(me); both.from_mesh(me); bpy.data.meshes.remove(me)
    bvh = BVHTree.FromBMesh(both)

    def front(x, z):
        loc, nrm, *_ = bvh.ray_cast(V((x, -6, z)), V((0, 1, 0)))
        assert loc is not None, ('face miss', x, z)
        return loc, nrm

    def stick(d, origin=HC):
        loc, nrm, *_ = bvh.ray_cast(origin + d.normalized() * 6, -d.normalized())
        assert loc is not None, ('miss', d)
        return loc, nrm

    hi = V((-0.4, -0.5, 0.75)).normalized()
    def cran_col(v):
        d = (v.co - HC).normalized()
        c = ICE_D.lerp(ICE, ss(-0.6, 0.1, d.z)).lerp(ICE_L, 0.5 * ss(0.3, 0.9, d.z))
        if d.dot(hi) > 0.86:
            c = c.lerp(V((0.78, 0.92, 1.0)), 0.45)
        if d.z < -0.45 and d.y < 0.3:            # pale chin
            c = c.lerp(BELLY, ss(-0.45, -0.65, d.z))
        return c
    parts = [piece('Cranium', cb, cran_col, 0.07)]
    def snout_col(v):
        d = v.co - SN
        c = ICE.lerp(ICE_L, ss(-0.1, 0.2, d.z))
        return c.lerp(BELLY, ss(-0.05, -0.15, d.z))
    parts.append(piece('Snout', sb, snout_col, 0.055))

    # nostrils on top of the snout
    nostrils = []
    for s in (-1, 1):
        p, n = stick(V((s * 0.32, -0.8, 0.55)), SN)
        nostrils.append((p, n))
        parts.append(piece(f'Nostril{s}', ell((0.045, 0.03, 0.02), 10, 5), NAVY, 0, frame(p - n * 0.004, n, spin=s * 0.5)))
    # blush
    for s in (-1, 1):
        p, n = front(s * 0.44, HC.z - 0.14)
        parts.append(piece(f'Blush{s}', ell((0.1, 0.055, 0.02), 14, 6), BLUSH, 0, frame(p - n * 0.004, n, spin=-s * 0.25)))
    # mouth: a cheeky 'D' grin with two little fangs and a tongue inside
    mp, mn = front(0.03, HC.z - 0.33)
    F = frame(mp, mn, spin=0.06)
    bm = ell((0.21, 0.13, 0.08), 18, 8)
    for v in bm.verts:
        if v.co.y > 0:
            v.co.y *= 0.15
            v.co.x *= 1 + 0.25 * (v.co.y / 0.02)
    parts.append(piece('Mouth', bm, MOUTH, 0.018, F @ T((0, 0, -0.03))))
    parts.append(piece('TongueIn', ell((0.09, 0.05, 0.04), 12, 6), TONGUE, 0, F @ T((0.03, -0.075, 0.02))))
    for s in (-1, 1):
        bm = drop(V((0, 0, 0)), 0.032, 0.075, 0.5, up=False, seg=10, rings=6)
        parts.append(piece(f'Fang{s}', bm, (1, 1, 1), 0.012, F @ T((s * 0.1, 0.0, 0.04)) @ Matrix.Rotation(-math.pi / 2, 4, 'X')))
    # frosty brows: a cheeky raised left one, a lowered right one
    for s, z0, arch, slope in ((-1, HC.z + 0.33, 0.05, 0.02), (1, HC.z + 0.27, 0.0, -0.06)):
        pts = []
        for k in range(9):
            u = k / 8
            q, qn = front(s * (0.1 + 0.32 * u), z0 + arch * math.sin(math.pi * u) + slope * (u - 0.5) * 2)
            pts.append((q + qn * 0.026, 0.044 * math.sin(math.pi * (0.15 + 0.7 * u)) + 0.01, 0.036 * math.sin(math.pi * (0.15 + 0.7 * u)) + 0.008))
        bm, info, _ = sweep(pts, lambda i, p, t: V((0, -0.3, 1)), 8)
        parts.append(piece(f'Brow{s}', bm, lambda v, info=info: FROST if info[v][2] > -0.2 else FROST_D, 0.016))
    # forehead gem in a gold setting
    gp, gn = front(0, HC.z + 0.4)
    gem = crystal(0.2, 0.075)
    for v in gem.verts:
        v.co.y *= 0.55
    parts.append(piece('Gem', gem, xf=frame(gp + gn * 0.0, gn) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ T((0, 0, -0.1)), mat='GLOW', flat=True))
    bm = torus(0.085, 0.022, 20, 6)
    for v in bm.verts:
        v.co.y *= 1.35
    parts.append(piece('Setting', bm, lambda v: GOLD_L if v.co.y > 0.05 else GOLD, 0.012, frame(gp + gn * 0.005, gn)))
    # horns: curved ice, ridged
    horns = []
    for s in (-1, 1):
        b, n = stick(V((s * 0.55, 0.32, 0.78)))
        ctrl = [b - n * 0.08, b + n * 0.22 + UP * 0.08, b + V((s * 0.18, 0.4, 0.42)), b + V((s * 0.4, 0.58, 0.3))]
        pts = []
        for k, q in enumerate(bezier(ctrl, 20)):
            u = k / 19
            rr = 0.12 * (1 - u) ** 0.85 + 0.014
            rr *= 1 + 0.12 * (math.cos(u * 7 * TAU) > 0.6) * (u < 0.85)
            pts.append((q, rr, rr))
        bm, info, _ = sweep(pts, lambda i, p, t: UP, 8)
        def hcol(v, info=info):
            u = info[v][0]
            c = HORN_D.lerp(HORN, ss(0.0, 0.5, u)).lerp(V((1, 1, 1)), ss(0.75, 1.0, u))
            return c.lerp(HORN_D, 0.5) if math.cos(u * 7 * TAU) > 0.75 and u < 0.85 else c
        horns.append(piece(f'Horn{s}', bm, hcol, 0.022))
    parts += horns
    # crest: a frilly fin along the top of the head, three scallops
    pts = []
    for k in range(22):
        u = k / 21
        th = 0.42 + 1.5 * u
        q, qn = stick(V((0, math.sin(th), math.cos(th))))
        h = (0.08 + 0.2 * abs(math.sin(math.pi * 3 * u)) ** 0.6) * (0.4 + 0.6 * math.sin(math.pi * min(1, u * 1.15)) ** 0.5)
        pts.append((q - qn * 0.03, 0.03, h + 0.03))
    bm, info, _ = sweep(pts, lambda i, p, t: (p - HC).normalized(), 10)
    def crest_col(v):
        u, c, sn = info[v]
        k = FIN.lerp(FIN_L, ss(0.2, 0.9, sn))
        return k.lerp(FIN_D, 0.5 * ss(0.85, 0.98, abs(math.sin(math.pi * 3 * u))) * ss(0.0, 0.5, sn))
    parts.append(piece('Crest', bm, crest_col, 0.018))
    # ear fins (animated)
    fins = []
    for s in (-1, 1):
        b, n = stick(V((s, 0.3, 0.12)))
        fins.append((ear_fin(s, b, n), b))
    # eyes (animated) and die-only x eyes
    eyes = []
    for s in (-1, 1):
        p, n = front(s * 0.25, HC.z + 0.08)
        o, F = eye(s, p, n)
        eyes.append((o, F, xeye(s, F)))
    # whiskers: long and curly, frosty, with an ice bead at the tip (animated)
    whisk = []
    for s in (-1, 1):
        b, n = stick(V((s * 0.95, -0.3, -0.05)), SN)
        ctrl = [b - n * 0.03, b + V((s * 0.35, -0.12, 0.02)), b + V((s * 0.62, -0.05, -0.32)), b + V((s * 0.62, 0.05, -0.05))]
        pts = [(q, 0.028 * (1 - k / 19) + 0.01, 0.028 * (1 - k / 19) + 0.01) for k, q in enumerate(bezier(ctrl, 20))]
        e = pts[-1][0]
        for k in range(1, 7):   # the curl
            ang = k / 6 * 4.0
            pts.append((e + V((-s * 0.07 * (1 - math.cos(ang)), 0, 0.07 * math.sin(ang))), 0.01, 0.01))
        bm, info, _ = sweep(pts, lambda i, p, t: V((0, -1, 0)), 7)
        o = piece(f'Whisk{s}', bm, lambda v, info=info: FROST_D.lerp(FROST, ss(0.0, 0.4, info[v][0])), 0.014)
        bead = piece(f'Bead{s}', crystal(0.09, 0.035), xf=T(pts[-1][0] + V((0, 0, -0.03))) @ Matrix.Rotation(math.pi, 4, 'X') @ T((0, 0, -0.045)), mat='GLOW', flat=True)
        whisk.append((toon.join([o, bead], f'Whisk{s}'), b))
    # lolling tongue (die only): root inside the mouth
    tr = mp - mn * 0.02 + V((0.05, 0, -0.02))
    ctrl = [tr, tr + mn * 0.18 + V((0.02, 0, -0.05)), tr + mn * 0.25 + V((0.06, 0, -0.28)), tr + mn * 0.18 + V((0.08, 0, -0.42))]
    pts = [(q, 0.075 + 0.02 * math.sin(math.pi * k / 13), 0.03) for k, q in enumerate(bezier(ctrl, 14))]
    bm, info, _ = sweep(pts, lambda i, p, t: t.cross(V((1, 0, 0))), 10)
    tongue = piece('Tongue', bm, lambda v: TONGUE.lerp(V((0.85, 0.3, 0.45)), 0.6 * (abs(info[v][1]) < 0.2 and info[v][2] > 0)), 0.018)
    mouth = (mp, mn)
    return parts, fins, eyes, whisk, tongue, tr, mouth, nostrils, bvh


# ------------------------------------------------------------------ scarf, pond, mist, ice bits
def scarf(p, t, rn):
    Rm = T(p) @ align(t)
    R0 = rn + 0.05
    bm, par = ering(V((0, 0, 0)), lambda a: R0, 0.065, 0.085, 30, 6, bump_=lambda a: 0.1 * math.cos(15 * a))
    stripes = lambda a: RED if int((a % TAU) / TAU * 10) % 2 else CREAM
    parts = [piece('ScarfRing', bm, lambda v: stripes(par[v][0]).lerp(V((0, 0, 0)), 0.12 * (math.cos(par[v][1]) < -0.3)), 0.025, Rm)]
    kd = (V((0.65, -0.75, 0)) - t * t.dot(V((0.65, -0.75, 0)))).normalized()
    K = p + kd * (R0 + 0.07) - t * 0.02
    parts.append(piece('Knot', ell((0.09, 0.08, 0.08), 14, 8), RED, 0.025, T(K)))
    tails = []
    for k, (dx, dy, L) in enumerate(((0.14, -0.1, 0.62), (0.3, 0.06, 0.5))):
        ctrl = [K, K + V((dx * 0.4, dy * 0.4 - 0.08, -0.14)), K + V((dx, dy - 0.05, -L * 0.55)), K + V((dx * 1.3, dy, -L))]
        pts = [(q, 0.085, 0.022) for q in bezier(ctrl, 14)]
        bm, info, frames = sweep(pts, lambda i, p_, t_: (kd + V((0, -0.3, 0))).normalized(), 8)
        tails.append(piece(f'Tail{k}', bm, lambda v, info=info: RED if int(info[v][0] * 7) % 2 == 0 else CREAM, 0.02))
        q, sd, top, w, h, tt = frames[-1]
        for j in (-1, 0, 1):   # fringe
            a = q + sd * w * 0.6 * j
            fb, _, _ = sweep([(a + tt * 0.02 * i, 0.016, 0.016) for i in range(5)], lambda i, p_, t_: top, 5)
            tails.append(piece(f'Fringe{k}{j}', fb, CREAM, 0.01))
    return toon.join(parts, 'Scarf'), toon.join(tails, 'ScarfTails'), K


def pond():
    bm = bmesh.new()
    rings_ = [0.2, 0.4, 0.55, 0.62, 0.7, 0.8, 0.88, 0.94, 1.0]
    NA, R = 56, 1.55
    edge = lambda a: R * (1 + 0.04 * math.sin(7 * a) + 0.025 * math.sin(4 * a + 1))
    cols = {}
    def colour(f, a):
        c = POND.lerp(V((0.72, 0.9, 1.0)), ss(0.2, 0.7, f))
        if 0.55 < f < 0.65:
            c = c.lerp(POND_L, 0.5)
        g = math.cos(a + 2.3)
        if g > 0.93 and 0.3 < f < 0.85:   # a glint streak
            c = c.lerp(V((1, 1, 1)), 0.7)
        return c.lerp(POND_L, ss(0.86, 0.96, f))
    ctr = bm.verts.new(V((0, 0, 0.07))); cols[ctr] = colour(0, 0)
    grid = []
    for f in rings_:
        row = []
        for i in range(NA):
            a = i / NA * TAU
            v = bm.verts.new(V((math.cos(a) * edge(a) * f, math.sin(a) * edge(a) * f, 0.07 - 0.04 * f ** 3)))
            cols[v] = colour(f, a); row.append(v)
        grid.append(row)
    for i in range(NA):
        bm.faces.new((ctr, grid[0][i], grid[0][(i + 1) % NA]))
    for ra, rb in zip(grid, grid[1:]):
        for i in range(NA):
            bm.faces.new((ra[i], rb[i], rb[(i + 1) % NA], ra[(i + 1) % NA]))
    parts = [piece('Pond', bm, lambda v: cols[v])]
    bm = bmesh.new()   # outline: a flat dark band round the rim
    ins = [bm.verts.new(V((math.cos(a) * edge(a), math.sin(a) * edge(a), 0.035))) for a in (i / NA * TAU for i in range(NA))]
    outs = [bm.verts.new(V((math.cos(a) * edge(a) * 1.035, math.sin(a) * edge(a) * 1.035, 0.004))) for a in (i / NA * TAU for i in range(NA))]
    for i in range(NA):
        bm.faces.new((ins[i], outs[i], outs[(i + 1) % NA], ins[(i + 1) % NA]))
    parts.append(piece('PondRim', bm, mat='OUT'))
    # cracks: zig-zag strips in the ice
    rnd = random.Random(7)
    for k, a0 in enumerate((-2.0, -1.1, 0.4, 1.5, 2.6)):
        pts, a, r = [], a0, 0.85
        while r < 1.42:
            pts.append(V((math.cos(a) * r, math.sin(a) * r, 0.075)))
            r += rnd.uniform(0.12, 0.2); a += rnd.uniform(-0.12, 0.12)
        bm = bmesh.new()
        prev = None
        for i, q in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            sd = d.cross(UP) * 0.018 * (1 - i / len(pts) * 0.6)
            pair = (bm.verts.new(q - sd), bm.verts.new(q + sd))
            if prev:
                bm.faces.new((prev[0], prev[1], pair[1], pair[0]))
            prev = pair
        parts.append(piece(f'Crack{k}', bm, V((0.36, 0.58, 0.88)), flat=True))
    # snow lumps on the rim and crystal clusters
    for k, (a, s) in enumerate(((-1.35, 0.2), (-0.35, 0.15), (0.9, 0.18), (2.2, 0.22), (3.0, 0.14), (-2.4, 0.17))):
        c = V((math.cos(a) * 1.5, math.sin(a) * 1.5, 0.02))
        bm = ell((s * 1.4, s * 1.1, s * 0.75), 12, 6)
        for v in bm.verts:
            if v.co.z < 0:
                v.co.z *= 0.2
        parts.append(piece(f'Snow{k}', bm, lambda v: V((1, 1, 1)).lerp(FROST_D, ss(0.0, -0.02, v.co.z) * 0.6 + 0.3 * ss(0.1, -0.1, v.co.z)), 0.025, T(c) @ Matrix.Rotation(a, 4, 'Z')))
    for k, (a, rr, n) in enumerate(((-2.0, 1.38, 3), (0.15, 1.45, 3), (1.9, 1.35, 2))):
        c = V((math.cos(a) * rr, math.sin(a) * rr, 0.0))
        out = V((math.cos(a), math.sin(a), 0))
        for j in range(n):
            d = (UP + out * (0.15 + 0.35 * (j - (n - 1) / 2) ** 2) + out.cross(UP) * 0.45 * (j - (n - 1) / 2)).normalized()
            L = 0.52 - 0.14 * abs(j - (n - 1) / 2) - 0.08 * k
            parts.append(piece(f'Clu{k}{j}', crystal(L, 0.075), xf=T(c + out.cross(UP) * 0.08 * (j - (n - 1) / 2)) @ align(d), mat='GLOW', flat=True))
    return toon.join(parts, 'Pond')


def mist():
    """A ring of low frost-mist puffs round the edge of the pond."""
    rnd = random.Random(3)
    parts = []
    for k in range(15):
        a = k / 15 * TAU + rnd.uniform(-0.08, 0.08)
        R = 1.6 + rnd.uniform(-0.06, 0.06)
        s = rnd.uniform(0.16, 0.23)
        c = V((math.cos(a) * R, math.sin(a) * R, 0.05))
        bm = ell((s * 1.25, s, s * 0.62), 12, 6)
        for v in bm.verts:
            if v.co.z < 0:
                v.co.z *= 0.4
        parts.append(piece(f'Mist{k}', bm, lambda v, s=s: V((1, 1, 1)).lerp(V((0.7, 0.85, 1.0)), ss(0.3 * s, -0.25 * s, v.co.z)), 0.022,
                           T(c) @ Matrix.Rotation(a + math.pi / 2, 4, 'Z')))
    return toon.join(parts, 'Mist')


def snowflake(r):
    bm = bmesh.new()
    for k in range(6):
        a = k / 6 * TAU
        d = V((math.cos(a), math.sin(a), 0)); s = V((-d.y, d.x, 0))
        for (p0, p1, w) in ((V((0, 0, 0)), d * r, 0.028), (d * r * 0.55, d * r * 0.55 + (d + s).normalized() * r * 0.35, 0.02),
                           (d * r * 0.55, d * r * 0.55 + (d - s).normalized() * r * 0.35, 0.02)):
            e = (p1 - p0).normalized(); n_ = V((-e.y, e.x, 0)) * w
            q = [bm.verts.new(p0 - n_ + V((0, 0, z))) for z in (-0.015, 0.015)] + [bm.verts.new(p1 - n_ * 0.4 + V((0, 0, z))) for z in (-0.015, 0.015)]
            q += [bm.verts.new(p0 + n_ + V((0, 0, z))) for z in (-0.015, 0.015)] + [bm.verts.new(p1 + n_ * 0.4 + V((0, 0, z))) for z in (-0.015, 0.015)]
            a0, a1, b0, b1, c0, c1, d0, d1 = q
            for f in ((a0, b0, d0, c0), (a1, c1, d1, b1), (a0, a1, b1, b0), (c0, d0, d1, c1), (b0, b1, d1, d0), (a0, c0, c1, a1)):
                bm.faces.new(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()
    return bm


SHARDS = [(k / 6 * TAU + 0.3, 1.62 + 0.08 * (k % 2), 1.45 + 0.3 * math.sin(k * 2.1)) for k in range(6)]


def shard(k, c):
    if k % 2:
        return piece(f'Flake{k}', snowflake(0.17), xf=T(c) @ Matrix.Rotation(math.pi / 2, 4, 'X'), mat='GLOW', flat=True)
    bm = crystal(0.42, 0.075)
    for v in bm.verts:
        v.co.z -= 0.21
    b2 = crystal(0.2, 0.045)
    me = bpy.data.meshes.new('tmp'); b2.transform(T((0.04, 0, -0.06)) @ Matrix.Rotation(0.6, 4, 'Y')); b2.to_mesh(me); bm.from_mesh(me); bpy.data.meshes.remove(me)
    return piece(f'Shard{k}', bm, (1, 1, 1), 0.018, T(c) @ Matrix.Rotation(0.3, 4, 'X'), mat='GLOW', flat=True)


def puff(name, c, r):
    parts = []
    for k, (o, s) in enumerate(((V((0, 0, 0)), 1.0), (V((0.6, 0.1, 0.3)), 0.72), (V((-0.55, 0.05, 0.25)), 0.78))):
        parts.append(piece(f'{name}{k}', ell((r * s, r * s, r * s * 0.9), 10, 6), lambda v: V((1, 1, 1)).lerp(V((0.75, 0.88, 1.0)), ss(0.3, -0.8, v.co.z / r)), 0.015, T(c + o * r)))
    return toon.join(parts, name)


def crust(name, base, n, size, seed):
    """Die-only frost: a little cluster of ice crystals growing out of the skin."""
    rnd = random.Random(seed)
    parts = []
    side = n.cross(UP)
    side = side.normalized() if side.length > 1e-3 else V((1, 0, 0))
    for j in range(3):
        d = (n + side * rnd.uniform(-0.6, 0.6) + n.cross(side) * rnd.uniform(-0.5, 0.5)).normalized()
        L = size * rnd.uniform(0.6, 1.0)
        parts.append(piece(f'{name}{j}', crystal(L, L * 0.22), lambda v, L=L: FROST_D.lerp(V((1, 1, 1)), ss(0, L, v.co.z)), 0.012,
                           T(base - n * 0.03) @ align(d), flat=True))
    return toon.join(parts, name)


# ------------------------------------------------------------------ build, rig, animate
def build():
    toon.reset()
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    M.update(GOO=toon.mat('Goo', (1, 1, 1), 0.35, vcol=True), OUT=toon.outline_mat((0.05, 0.07, 0.24)),
             GLOW=toon.mat('Glow', (0.42, 0.9, 1.0), 0.4, emit=(0.42, 0.9, 1.0)),
             SHINE=toon.mat('Shine', (1, 1, 1), 0.2, emit=(1, 1, 1)))

    # --- body
    sp, L_COIL, L_ALL = spine()
    bel = [belly_dir(p, l, L_COIL) for p, r, l in sp]
    path = [(p, r, r) for p, r, l in sp]
    bm, info, frames = sweep(path, lambda i, p, t: -bel[i], 16)
    vals = [info[v] for v in bm.verts]
    lay = bm.verts.layers.float.new('arc')   # adding a layer re-wraps the verts: rebuild the lookup
    info = dict(zip(bm.verts, vals))
    for v in bm.verts:
        v[lay] = info[v][0] * L_ALL
    NR = len(sp) - 1
    seam = lambda v: round(info[v][0] * NR) % 3 == 0
    for v in bm.verts:   # belly plates: each plate bulges a little, the seams between them sink in
        s, c, sn = info[v]
        if sn < -0.42 and 0.3 < s * L_ALL < L_ALL - 0.5:
            i = round(s * NR)
            v.co += (v.co - sp[i][0]).normalized() * (-0.012 if seam(v) else 0.022)

    def body_col(v):
        s, c, sn = info[v]
        l = s * L_ALL
        if sn < -0.42:
            col = BELLY_D if seam(v) else BELLY.lerp(BELLY_D, 0.3 * ss(-0.7, -1.0, sn))
        else:
            col = ICE.lerp(ICE_D, ss(0.45, 0.98, sn)).lerp(ICE_L, 0.6 * ss(0.0, -0.42, sn))
        return col.lerp(FROST, 0.7 * ss(0.7, 0.1, l))   # frosty tail tip
    body = piece('Body', bm, body_col, 0.07)

    # tail tip ornament: a fan of crystals
    p0, sd, top, w, h, t0 = frames[1]
    tipd = (-t0).normalized()
    tail_bits = []
    for j, a in enumerate((-0.55, 0.0, 0.55)):
        d = (tipd + sd * a * 0.9 + top * 0.25).normalized()
        tail_bits.append(piece(f'TailCr{j}', crystal(0.46 - 0.14 * abs(a) / 0.55, 0.085), xf=T(sp[0][0] - tipd * 0.03) @ align(d), mat='GLOW', flat=True))
    tail_tip = toon.join(tail_bits, 'TailTip')

    # spikes along the back
    def inside(q, l):
        return any((q - P).length < r * 0.95 for P, r, ll in sp if abs(ll - l) > 0.6)
    spikes = []
    l = 0.55
    while l < L_ALL - 0.55:
        i = min(range(len(sp)), key=lambda k: abs(sp[k][2] - l))
        p, sd, top, w, h, t = frames[i]
        prof = ss(0.3, 2.2, l) * (1 - 0.45 * ss(L_COIL, L_ALL - 0.4, l))
        Ls = 0.16 + 0.34 * prof
        ns = top * 0.5 + UP
        ns = (ns - t * ns.dot(t)).normalized()
        d = (ns - t * 0.3).normalized()
        base = p + ns * w * 0.8
        if not inside(base + d * Ls * 0.6, l) and (base + d * Ls - HC).length > 0.75 * HEAD_S:
            bm = crystal(Ls, 0.055 + 0.05 * prof)
            if Ls > 0.25:   # a little side shard on the big ones
                b2 = crystal(Ls * 0.45, 0.04)
                b2.transform(T((0.05, 0, Ls * 0.05)) @ Matrix.Rotation(0.55, 4, 'Y'))
                me = bpy.data.meshes.new('tmp'); b2.to_mesh(me); bm.from_mesh(me); bpy.data.meshes.remove(me)
            o = piece(f'Spike{len(spikes)}', bm, (1, 1, 1), 0.018, T(base) @ align(d) @ Matrix.Rotation(0.3 * len(spikes), 4, 'Z'), mat='GLOW', flat=True)
            spikes.append((o, l, base, d, Ls))
        l += 0.36 + 0.12 * prof

    # frost spots down both upper flanks: crisp two-tone ovals, each riding the body where it sits
    fspots = []
    l, k = 0.9, 0
    while l < L_COIL + 0.7:
        i = min(range(len(sp)), key=lambda j: abs(sp[j][2] - l))
        p, sd, top, w, h, t = frames[i]
        for side in (-1, 1):
            n = (top * math.cos(0.95) + sd * math.sin(0.95) * side).normalized()
            rr = (0.06 + 0.15 * w) * (1.0 if k % 2 else 0.8)
            c = p + n * (w - rr * 0.12)
            if inside(c + n * 0.05, l):
                continue
            X = t.cross(n).normalized()
            Fm = Matrix.Translation(c) @ Matrix((X, n.cross(X), n)).transposed().to_4x4()
            fspots.append((piece(f'FSpot{len(fspots)}', ell((rr * 0.62, rr, rr * 0.28), 10, 5),
                                 lambda v, rr=rr: FROST if math.hypot(v.co.x / 0.62, v.co.y) < rr * 0.55 else ICE_L, 0, Fm), l))
        l += 0.44
        k += 1

    # --- head
    hparts, fins, eyes, whisk, tongue, troot, (mp, mn), nostrils, hbvh = head_parts()
    TILT = T(HC) @ Matrix.Rotation(-0.22, 4, 'X') @ Matrix.Scale(HEAD_S, 4) @ T(-HC)
    head = toon.join(hparts, 'Head')
    for o in [head, tongue] + [f[0] for f in fins] + [e[0] for e in eyes] + [e[2] for e in eyes] + [w_[0] for w_ in whisk]:
        o.data.transform(TILT)
    tl = lambda q: TILT @ q
    tln = lambda n: (TILT.to_3x3() @ n).normalized()
    eyesF = [(TILT @ F) for o, F, x in eyes]
    MP, MN = tl(mp), tln(mn)
    TROOT = tl(troot)

    # --- scarf, round the neck under the head
    L_SC = L_ALL - 0.62
    i = min(range(len(sp)), key=lambda k: abs(sp[k][2] - L_SC))
    sc_ring, sc_tails, KNOT = scarf(sp[i][0], frames[i][5], sp[i][1])

    # --- puffs: two snorts from the nostrils, one big breath from the mouth (rest: just in front of them)
    puffs = []
    for k, (p, n) in enumerate(nostrils):
        P, N = tl(p), tln(n)
        c = P + (N + V((0, -0.6, 0))).normalized() * 0.16
        puffs.append((puff(f'Puff{k}', c, 0.07), c, P - N * 0.06, (N + V((0, -1.2, 0.2))).normalized()))
    c = MP + MN * 0.2
    puffs.append((puff('Puff2', c, 0.1), c, MP - MN * 0.08, (MN + V((0, -0.3, 0.35))).normalized()))

    # --- die-only frost crusts on the skin
    crusts = []
    for k, (lc, side) in enumerate(((1.4, 0.9), (2.7, 0.5), (3.9, 1.2), (5.0, 0.4), (6.0, 1.0), (L_COIL + 0.4, 1.3), (L_COIL + 1.0, 0.6))):
        i = min(range(len(sp)), key=lambda k_: abs(sp[k_][2] - lc))
        p, sd, top, w, h, t = frames[i]
        n = (top * math.cos(side - 0.5) + sd * math.sin(side - 0.5) * (1 if k % 2 else -1)).normalized()
        crusts.append((crust(f'Crust{k}', p + n * w, n, 0.3, k), lc, p + n * w - n * 0.03))
    for k, d in enumerate((V((-0.45, -0.1, 0.9)), V((0.5, 0.15, 0.85)))):
        loc, nrm, *_ = hbvh.ray_cast(HC + d.normalized() * 6, -d.normalized())
        P, N = tl(loc), tln(nrm)
        crusts.append((crust(f'CrustH{k}', P, N, 0.26, 20 + k), None, P - N * 0.03))

    # --- presence
    pd = pond()
    ms = mist()
    shards = [shard(k, V((math.cos(a) * rr, math.sin(a) * rr, z))) for k, (a, rr, z) in enumerate(SHARDS)]

    # ================================================================ rig: unparented bones, world-space deltas
    J = {}   # joint arc positions and points along the spine
    def at(l):
        i = min(range(len(sp)), key=lambda k: abs(sp[k][2] - l))
        return sp[i][0]
    J['t2'], J['t1'] = 0.38, 1.0
    J['n1'], J['n2'], J['n3'], J['hd'] = L_COIL - 0.2, L_COIL + 0.45, L_COIL + 0.95, L_ALL - 0.4
    JP = {k: at(l) for k, l in J.items()}
    BW = 0.18
    def chain_w(l):
        S = lambda k: ss(J[k] - BW, J[k] + BW, l)
        return {'tail2': 1 - S('t2'), 'tail1': S('t2') - S('t1'), 'coil': S('t1') - S('n1'),
                'n1': S('n1') - S('n2'), 'n2': S('n2') - S('n3'), 'n3': S('n3') - S('hd'), 'head': S('hd')}

    bones = {
        'root': ((0, 0, 0), (0, 0, 0.4)),
        'coil': ((0, 0, 0.1), (0, 0, 1.0)),
        'tail1': (tuple(JP['t1']), tuple(JP['t2'])),
        'tail2': (tuple(JP['t2']), tuple(sp[0][0])),
        'n1': (tuple(JP['n1']), tuple(JP['n2'])),
        'n2': (tuple(JP['n2']), tuple(JP['n3'])),
        'n3': (tuple(JP['n3']), tuple(JP['hd'])),
        'head': (tuple(JP['hd']), tuple(HC + V((0, 0, 0.6)))),
        'tongue': (tuple(TROOT), tuple(TROOT + V((0, 0, 0.3)))),
        'scarf': (tuple(KNOT), tuple(KNOT + V((0, 0, -0.4)))),
        'mist': ((0, 0, 0.1), (0, 0, 0.5)),
    }
    for s, (o, b) in zip('LR', fins):
        bones['fin' + s] = (tuple(tl(b)), tuple(tl(b) + V((0, 0, 0.3))))
    for s, (o, b) in zip('LR', whisk):
        bones['whisk' + s] = (tuple(tl(b)), tuple(tl(b) + V((0, 0, 0.2))))
    for s, F in zip('LR', eyesF):
        bones['eye' + s] = (tuple(F.translation), tuple(F.translation + F.to_3x3() @ V((0, 0.25, 0))))
        bones['x' + s] = (tuple(F.translation), tuple(F.translation + F.to_3x3() @ V((0, 0.2, 0))))
    for k, (o, c, hide, d) in enumerate(puffs):
        bones[f'puff{k}'] = (tuple(c), tuple(c + V((0, 0, 0.2))))
    for k, (o, l, base, d, Ls) in enumerate(spikes):
        bones[f'spike{k}'] = (tuple(base), tuple(base + d * 0.3))
    for k, (o, l, base) in enumerate(crusts):
        bones[f'crust{k}'] = (tuple(base), tuple(base + V((0, 0, 0.2))))
    for k, (a, rr, z) in enumerate(SHARDS):
        c = V((math.cos(a) * rr, math.sin(a) * rr, z))
        bones[f'shard{k}'] = (tuple(c), tuple(c + V((0, 0, 0.25))))

    arm = bpy.data.armatures.new('WyrmRig')
    r = bpy.data.objects.new('FrostWyrm', arm)
    bpy.context.scene.collection.objects.link(r)
    bpy.context.view_layer.objects.active = r
    bpy.ops.object.mode_set(mode='EDIT')
    for b, (h_, t_) in bones.items():
        e = arm.edit_bones.new(b); e.head = h_; e.tail = t_
    bpy.ops.object.mode_set(mode='OBJECT')
    for p in r.pose.bones:
        p.rotation_mode = 'XYZ'
    r.animation_data_create()

    one = lambda co: 1.0
    # body: weights from the stored arc length
    me = body.data
    groups = {}
    for v in me.vertices:
        for b, w in chain_w(me.attributes['arc'].data[v.index].value).items():
            if w > 1e-3:
                groups.setdefault(b, []).append((v.index, w))
    for b, lst in groups.items():
        g = body.vertex_groups.new(name=b)
        for idx, w in lst:
            g.add([idx], min(1.0, w), 'REPLACE')
    me.attributes.remove(me.attributes['arc'])
    weigh(tail_tip, {'tail2': one})
    for o, l_ in fspots:
        weigh(o, {b: (lambda co, w=w: w) for b, w in chain_w(l_).items() if w > 1e-3})
    weigh(head, {'head': one})
    weigh(tongue, {'tongue': one})
    weigh(sc_ring, {b: (lambda co, w=w: w) for b, w in chain_w(L_SC).items() if w > 1e-3})
    weigh(sc_tails, {'scarf': one})
    weigh(pd, {'root': one})
    weigh(ms, {'mist': one})
    for s, (o, b) in zip('LR', fins):
        weigh(o, {'fin' + s: one})
    for s, (o, b) in zip('LR', whisk):
        weigh(o, {'whisk' + s: one})
    for s, (o, F, x) in zip('LR', eyes):
        weigh(o, {'eye' + s: one}); weigh(x, {'x' + s: one})
    for k, (o, *_) in enumerate(puffs):
        weigh(o, {f'puff{k}': one})
    for k, (o, *_) in enumerate(spikes):
        weigh(o, {f'spike{k}': one})
    for k, (o, *_) in enumerate(crusts):
        weigh(o, {f'crust{k}': one})
    for k, o in enumerate(shards):
        weigh(o, {f'shard{k}': one})

    objs = [body, tail_tip, *[o for o, l_ in fspots], head, tongue, sc_ring, sc_tails, pd, ms] + [f[0] for f in fins] + [w_[0] for w_ in whisk] + \
        [e[0] for e in eyes] + [e[2] for e in eyes] + [p[0] for p in puffs] + [s[0] for s in spikes] + [c[0] for c in crusts] + shards
    per = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs}
    print('TRIS', sum(per.values()), sorted(per.items(), key=lambda kv: -kv[1])[:12])
    mesh = toon.join(objs, 'WyrmMesh')
    for v in mesh.data.vertices:   # the coil's outline sinks under the pond: keep the ground at z=0 for the bounding box
        v.co.z = max(v.co.z, 0.0)
    mesh.parent = r
    mesh.modifiers.new('Armature', 'ARMATURE').object = r

    rigd = dict(J=J, JP=JP, chain_w=chain_w, fins=[tl(b) for o, b in fins], whisk=[tl(b) for o, b in whisk], eyesF=eyesF,
                puffs=[(c, hide, d) for o, c, hide, d in puffs], spikes=[(l, base, d, Ls) for o, l, base, d, Ls in spikes],
                crusts=[(l, base) for o, l, base in crusts], troot=TROOT, knot=KNOT, L_SC=L_SC, MP=MP, MN=MN)
    return r, rigd


def blend(D, w):
    """Linear blend of bone deltas with weights w (what the skin does at that point), as one matrix."""
    out = Matrix(((0, 0, 0, 0), (0, 0, 0, 0), (0, 0, 0, 0), (0, 0, 0, 0)))
    tot = 0.0
    for b, x in w.items():
        if x > 1e-4:
            out += D.get(b, I4) * x
            tot += x
    return out * (1 / tot) if tot > 0 else I4.copy()


def animate(r, G):
    J, JP, chain_w = G['J'], G['JP'], G['chain_w']
    eyesF = G['eyesF']

    def eye_scale(F, sx, sy, sz=1.0):
        return F @ Matrix.Diagonal(V((sx, sy, sz, 1))) @ F.inverted()

    def chain(Dc, e):
        """e: euler per joint (t1, t2, n1, n2, n3, hd). Returns the chain deltas."""
        D = {'coil': Dc}
        D['tail1'] = Dc @ rot_about(JP['t1'], e['t1'])
        D['tail2'] = D['tail1'] @ rot_about(JP['t2'], e['t2'])
        D['n1'] = Dc @ rot_about(JP['n1'], e['n1'])
        D['n2'] = D['n1'] @ rot_about(JP['n2'], e['n2'])
        D['n3'] = D['n2'] @ rot_about(JP['n3'], e['n3'])
        D['head'] = D['n3'] @ rot_about(JP['hd'], e['hd'])
        return D

    def attached(D, l):
        return blend(D, chain_w(l))

    def puff_d(D, k, u, s):
        c, hide, d = G['puffs'][k]
        pos = hide.lerp(c, ss(0, 0.1, u)) + d * 0.8 * ss(0.03, 0.9, u) + UP * 0.3 * u * u
        sc = max(0.02, s)
        return D['head'] @ T(pos - c) @ scale_about(c, (sc, sc, sc))

    # ---- idle: serpent sway, fins flutter, tail flicks, frost puffs, blink, shards and mist turn
    def idle(f):
        t = f / 48
        w = TAU * t
        b = 0.018 * math.sin(2 * w)
        Dc = scale_about((0, 0, 0.1), (1 + 0.6 * b, 1 + 0.6 * b, 1 - b))
        huff = bump(0.3, 0.42, t)        # a little rear-back before the big breath
        flick = math.exp(-((t - 0.62) % 1) / 0.08) * math.sin(((t - 0.62) % 1) * TAU * 4) * (1 - ss(0.86, 0.98, (t - 0.62) % 1))
        e = {
            't1': (0, 0.1 * math.sin(w + 1.0), 0.12 * math.sin(w + 0.5)),
            't2': (0, 0.25 * flick, 0.15 * math.sin(w - 0.2) + 0.5 * flick),
            'n1': (0.03 * math.sin(2 * w) - 0.04 * huff, 0.07 * math.sin(w), 0.02 * math.sin(w + 0.4)),
            'n2': (0.03 * math.sin(2 * w - 0.6) - 0.04 * huff, -0.1 * math.sin(w - 0.9), 0.03 * math.sin(w - 0.5)),
            'n3': (0.03 * math.sin(2 * w - 1.2) + 0.03 * huff, 0.1 * math.sin(w - 1.8), 0.0),
            'hd': (0.02 * math.sin(2 * w - 1.8) + 0.06 * huff - 0.05 * bump(0.42, 0.55, t), -0.07 * math.sin(w - 2.6), 0.12 * math.sin(w - 2.2)),
        }
        D = chain(Dc, e)
        Dh = D['head']
        blink = 1 - 0.92 * max(0.0, 1 - abs(f - 38) / 2.5)
        out = dict(D)
        out['root'] = I4
        for s, F in zip('LR', eyesF):
            out['eye' + s] = Dh @ eye_scale(F, 1, blink)
            out['x' + s] = Dh @ eye_scale(F, 0.02, 0.02, 0.02)
        for k, (s, p) in enumerate(zip((-1, 1), G['fins'])):
            out['fin' + 'LR'[k]] = Dh @ rot_about(p, (0.12 * math.sin(4 * w + k * 1.3), s * 0.1 * math.sin(4 * w + 0.7 + k * 1.3), s * 0.06 * math.sin(2 * w)))
        for k, (s, p) in enumerate(zip((-1, 1), G['whisk'])):
            out['whisk' + 'LR'[k]] = Dh @ rot_about(p, (0.12 * math.sin(w + k * 0.8), 0, s * 0.12 * math.sin(2 * w + k)))
        out['tongue'] = Dh @ scale_about(G['troot'], (0.02, 0.02, 0.02))
        Dsc = attached(D, G['L_SC'])
        out['scarf'] = Dsc @ rot_about(G['knot'], (0.1 * math.sin(w * 2 + 0.5), 0.14 * math.sin(w - 1.5), 0.08 * math.sin(w)))
        # puffs: the two snorts at t~0.1, the big breath at t~0.45
        for k in range(3):
            t0, dur = ((0.08, 0.3), (0.1, 0.3), (0.44, 0.38))[k]
            u = (t - t0) % 1 / dur
            if u < 1:
                out[f'puff{k}'] = puff_d(D, k, u, ss(0, 0.2, u) * (1 - ss(0.55, 1, u)) * (1 + 0.3 * u))
            else:
                out[f'puff{k}'] = puff_d(D, k, 0, 0)
        for k, (l, base, d, Ls) in enumerate(G['spikes']):
            out[f'spike{k}'] = attached(D, l)
        for k, (l, base) in enumerate(G['crusts']):
            Da = attached(D, l) if l is not None else Dh
            out[f'crust{k}'] = Da @ scale_about(base, (0.02, 0.02, 0.02))
        for k, (a, rr, z) in enumerate(SHARDS):
            c = V((math.cos(a) * rr, math.sin(a) * rr, z))
            out[f'shard{k}'] = rot_about((0, 0, 0), (0, 0, w)) @ T((0, 0, 0.1 * math.sin(w * 2 + k * 1.7))) @ rot_about(c, (0, 0, (2 if k % 2 else -1) * w))
        out['mist'] = scale_about((0, 0, 0.05), (1 + 0.025 * math.sin(2 * w), 1 + 0.025 * math.sin(2 * w), 1 + 0.18 * math.sin(2 * w + 1)))
        return out
    key_action(r, 'idle', range(0, 49), idle)

    # ---- die: shiver, frost crusts over, crack, spikes pop off, slump over the coil x-eyed with the tongue out
    ND = 36
    DS1, DS2, DS3, DSH = (0.38, 0.42), (0.42, 0.32), (0.3, 0.12), (-1.05, 0.0, 0.25)   # slumped pose per joint
    NS = len(G['spikes'])

    def die_chain(p):
        sh = 0.07 * bump(0.02, 0.24, p) * math.sin(p * TAU * 9)       # shiver...
        sl = ein(0.46, 0.74, p) - 0.1 * bump(0.74, 0.88, p)            # ...slump (with a bounce) after the crack
        fr = ss(0.04, 0.18, p) * (1 - ss(0.46, 0.6, p))                 # ...frozen stiff and startled in between
        crack = bump(0.38, 0.46, p)
        thud = bump(0.7, 0.82, p)
        Dc = scale_about((0, 0, 0.1), (1 + 0.03 * fr + 0.05 * crack + 0.05 * thud, 1 + 0.03 * fr + 0.05 * crack + 0.05 * thud, 1 + 0.02 * fr - 0.06 * crack - 0.08 * thud))
        e = {
            't1': (0, 0.2 * fr - 0.25 * sl, sh * 2),
            't2': (0, 0.45 * fr - 0.5 * sl, sh * 3),
            'n1': (-0.08 * fr + DS1[0] * sl, DS1[1] * sl, sh),
            'n2': (-0.08 * fr + DS2[0] * sl, DS2[1] * sl, -sh),
            'n3': (-0.06 * fr + DS3[0] * sl, DS3[1] * sl, sh),
            'hd': (-0.15 * fr + DSH[0] * sl, DSH[1] * sl, -sh + DSH[2] * sl),
        }
        return chain(Dc, e)

    def die(f):
        p = f / ND
        D = die_chain(p)
        Dh = D['head']
        out = dict(D)
        out['root'] = I4
        wide = 1 + 0.25 * ss(0.05, 0.18, p)
        gone = ss(0.5, 0.56, p)
        for s, F in zip('LR', eyesF):
            es = max(0.02, wide * (1 - gone))
            out['eye' + s] = Dh @ eye_scale(F, es, es, es)
            xs = max(0.02, ss(0.5, 0.58, p) * (1 + 0.25 * bump(0.56, 0.7, p)))
            out['x' + s] = Dh @ eye_scale(F, xs, xs, xs)
        for k, (s, pp) in enumerate(zip((-1, 1), G['fins'])):
            out['fin' + 'LR'[k]] = Dh @ rot_about(pp, (-0.3 * ss(0.05, 0.2, p) + 0.5 * ss(0.48, 0.75, p), 0, -s * 0.15 * ss(0.05, 0.2, p) + s * 0.45 * ss(0.48, 0.75, p)))
        for k, (s, pp) in enumerate(zip((-1, 1), G['whisk'])):
            out['whisk' + 'LR'[k]] = Dh @ rot_about(pp, (0.1 * ss(0.05, 0.2, p) - 0.4 * ss(0.48, 0.75, p), 0, s * 0.2 * ss(0.05, 0.2, p) - s * 0.3 * ss(0.48, 0.75, p)))
        ts = max(0.02, ss(0.52, 0.62, p) * (1 + 0.15 * bump(0.6, 0.75, p)))
        out['tongue'] = Dh @ rot_about(G['troot'], (0.25 * bump(0.62, 0.9, p), 0, 0)) @ scale_about(G['troot'], (ts, ts, ts))
        Dsc = attached(D, G['L_SC'])
        out['scarf'] = Dsc @ rot_about(G['knot'], (0.3 * bump(0.38, 0.5, p) - 0.25 * ss(0.5, 0.8, p), 0.2 * bump(0.4, 0.7, p), 0))
        # puffs: a startled double snort, then a last sigh from the mouth
        for k in range(3):
            if k < 2:
                u = (p - 0.02) / 0.28
            else:
                u = (p - 0.72) / 0.28
            out[f'puff{k}'] = puff_d(D, k, clamp01(u), ss(0, 0.2, u) * (1 - ss(0.6, 1, u)) if 0 <= u <= 1 else 0)
        # frost crusts grow
        for k, (l, base) in enumerate(G['crusts']):
            Da = attached(D, l) if l is not None else Dh
            g = max(0.02, ss(0.1 + 0.025 * k, 0.28 + 0.025 * k, p) * (1 + 0.2 * bump(0.28, 0.4, p)))
            out[f'crust{k}'] = Da @ scale_about(base, (g, g, g))
        # spikes pop off (neck first, down to the tail), tumble and land on the ice
        D_pop = die_chain(0.4)
        for k, (l, base, d, Ls) in enumerate(G['spikes']):
            j = NS - 1 - k
            p0 = 0.4 + 0.12 * j / max(1, NS - 1)
            e_ = ss(0, 1, clamp01((p - p0) / 0.3))
            Da = attached(D, l) if p < p0 else attached(D_pop, l)
            if e_ <= 0:
                out[f'spike{k}'] = Da
                continue
            c1 = Da @ (base + d * Ls * 0.4)
            d1 = (Da.to_3x3() @ d).normalized()
            out_ = V((c1.x, c1.y, 0))
            out_ = out_.normalized() if out_.length > 1e-3 else V((0, -1, 0))
            dest = V((c1.x, c1.y, 0)) + out_ * (0.45 + 0.25 * (k % 3)) + out_.cross(UP) * 0.2 * ((k % 2) * 2 - 1)
            dest.z = 0.12
            pos = c1.lerp(dest, e_) + UP * (0.7 + 0.15 * (k % 3)) * 4 * e_ * (1 - e_)
            hdir = out_.cross(UP).normalized() if k % 2 else out_
            q = d1.rotation_difference(hdir)
            rot = (Quaternion(hdir, TAU * e_) @ Quaternion().slerp(q, e_)).to_matrix().to_4x4()
            out[f'spike{k}'] = T(pos) @ rot @ T(-c1) @ Da
        # shards drop out of the air and shatter; the mist flattens out
        for k, (a, rr, z) in enumerate(SHARDS):
            c = V((math.cos(a) * rr, math.sin(a) * rr, z))
            p0 = 0.4 + 0.04 * k
            e_ = ein(p0, p0 + 0.2, p)
            sc = max(0.02, 1 - ss(p0 + 0.2, p0 + 0.3, p)) * (1 + 0.4 * bump(p0 + 0.18, p0 + 0.26, p))
            out[f'shard{k}'] = T((0, 0, -(z - 0.15) * e_)) @ rot_about(c, (0, 0, 3 * e_)) @ scale_about(c, (sc, sc, sc))
        sp_ = ss(0.4, 1.0, p)
        out['mist'] = scale_about((0, 0, 0.1), (1 + 0.12 * sp_, 1 + 0.12 * sp_, 1 - 0.55 * sp_))
        return out
    key_action(r, 'die', range(0, ND + 1), die)


if __name__ == '__main__':
    rig, G = build()
    animate(rig, G)
    toon.export(rig, 'boss-wyrm')
