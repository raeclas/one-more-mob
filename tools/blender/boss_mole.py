# Mole King, the earth zone boss (showpiece version). A plump velvet mole in a crimson cape with an ermine mantle,
# an ornate crown, a monocle, a silver handlebar moustache and a pink star nose, leaning on a giant rune hammer.
# Exports field3d/assets/bosses/boss-mole.glb (actions: idle, die).
# Run: blender --background --python tools/blender/boss_mole.py
import sys, os, math, random, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import drop, facets
from elem_bosses import blob, tube, bezier, torus, smooth
from mathutils import Vector as V, Matrix, Euler

TAU = math.tau
I4 = Matrix.Identity(4)

# --- palette
FUR_D, FUR_L = V((0.2, 0.15, 0.2)), V((0.44, 0.36, 0.42))
FACE = V((0.55, 0.46, 0.5))
BELLY, BELLY_L, BELLY_D = V((0.9, 0.78, 0.64)), V((1.0, 0.91, 0.78)), V((0.72, 0.58, 0.5))
PINK, PINK_L, PINK_D = V((1.0, 0.56, 0.64)), V((1.0, 0.8, 0.83)), V((0.82, 0.34, 0.46))
CLAW, CLAW_D = V((0.98, 0.94, 0.84)), V((0.8, 0.74, 0.66))
GOLD, GOLD_L, GOLD_D = V((1.0, 0.76, 0.2)), V((1.0, 0.93, 0.55)), V((0.78, 0.46, 0.08))
VEL, VEL_L, VEL_D = V((0.66, 0.08, 0.16)), V((0.86, 0.2, 0.26)), V((0.36, 0.03, 0.1))
LINING = V((0.95, 0.72, 0.3))
ERM, ERM_D, SPOT = V((0.99, 0.98, 0.95)), V((0.84, 0.84, 0.86)), V((0.07, 0.05, 0.08))
SILVER, SILVER_D = V((0.86, 0.85, 0.9)), V((0.6, 0.58, 0.66))
STONE, STONE_L, STONE_D = V((0.52, 0.55, 0.66)), V((0.74, 0.77, 0.86)), V((0.32, 0.33, 0.44))
WOOD, WOOD_D, WRAP, WRAP_L = V((0.6, 0.38, 0.2)), V((0.45, 0.27, 0.14)), V((0.34, 0.16, 0.1)), V((0.56, 0.3, 0.16))
ROCK, ROCK_L, ROCK_D = V((0.48, 0.36, 0.26)), V((0.66, 0.54, 0.4)), V((0.32, 0.23, 0.17))
INK, WHITE = V((0.05, 0.03, 0.06)), V((1, 1, 1))

M = {}


def clamp01(x):
    return max(0.0, min(1.0, x))


def piece(name, bm, col, hull=0.0, mat='GOO', flat=False):
    """Paint `col` (colour or fn(vert)), add an outline shell of `hull` thickness, make an object."""
    toon.paint(bm, col if callable(col) else (lambda v, c=V(col): c))
    if hull:
        toon.hull(bm, hull)
    return toon.to_obj(name, bm, [M[mat], M['OUT']] if hull else [M[mat]], not flat)


def add_hull(o, thick):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    toon.hull(bm, thick, len(o.data.materials))
    bm.to_mesh(o.data)
    bm.free()
    o.data.materials.append(M['OUT'])


def align(d, up=V((0, 0, 1))):
    return up.rotation_difference(d.normalized()).to_matrix().to_4x4()


def ellip(c, s, seg=16, rings=10, n=None, spin=0.0):
    """Ellipsoid of half sizes s; its local -Y (the flat side when s.y is small) turned to face n."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    R = Matrix.Rotation(spin, 4, 'Y')
    if n is not None:
        R = align(n, V((0, -1, 0))) @ R
    bm.transform(Matrix.Translation(c) @ R @ Matrix.Diagonal(V((*s, 1))))
    return bm


def ering(c, rad, w, h, segU=40, segV=8, bump=None, zfn=None):
    """A ring around a vertical axis: radius rad(a) at angle a, tube cross-section w (out) by h (up).
    Returns bm and {vert: (a, b)} with b the angle around the tube (0 = outward, pi/2 = up)."""
    bm, par, grid = bmesh.new(), {}, []
    for i in range(segU):
        a = i / segU * TAU
        k = 1 + (bump(a) if bump else 0)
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


def ell_r(rx, ry):
    return lambda a: rx * ry / math.hypot(ry * math.cos(a), rx * math.sin(a))


def rbox(half, rho=0.25, cuts=4):
    """Rounded box from a subdivided cube (corner radius rho relative to the half size)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    for v in bm.verts:
        c = v.co.copy()
        q = V([max(rho - 1, min(1 - rho, k)) for k in c])
        d = c - q
        if d.length > 1e-6:
            c = q + d.normalized() * rho
        v.co = V((c.x * half[0], c.y * half[1], c.z * half[2]))
    return bm


def crystal(base, d, L, r):
    """A hexagonal shard: bipyramid along d, its lower tip buried at base."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=6, v_segments=2, radius=1)
    bm.transform(Matrix.Translation(base + d.normalized() * L * 0.4) @ align(d) @ Matrix.Diagonal(V((r, r, L / 2, 1))))
    return bm


def rock(c, s, seed, seg=8, rings=6):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    rnd = random.Random(seed)
    for v in bm.verts:
        v.co = V((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    facets(bm, min(s) * 0.22, seed)
    bm.transform(Matrix.Translation(c) @ Matrix.Rotation(rnd.uniform(0, TAU), 4, 'Z'))
    return bm


def rock_col(c, s):
    return lambda v: ROCK_D.lerp(ROCK_L, clamp01((v.co.z - c.z) / s + 0.5)) if v.co.z - c.z < s * 0.55 else V((0.42, 0.62, 0.26))


def ermine(spot):
    return lambda v: SPOT if spot(v) else ERM.lerp(ERM_D, clamp01(-v.normal.z))


def tris():
    return sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)


# --- matrices for animation, all in world axes
def T(v):
    return Matrix.Translation(V(v))


def rot_about(p, e):
    return T(p) @ Euler(e).to_matrix().to_4x4() @ T(-V(p))


def scale_about(p, s):
    return T(p) @ Matrix.Diagonal(V((*s, 1))) @ T(-V(p))


def ss(a, b, x):
    return smooth(a, b, x)


def ein(a, b, x):
    return clamp01((x - a) / (b - a)) ** 2


def bump(a, b, x):
    return math.sin(math.pi * clamp01((x - a) / (b - a)))


def decay(t, t0, tau):
    """A kick at t0 fading out; forced to zero before the loop ends so the idle stays seamless."""
    return math.exp(-(t - t0) / tau) * (1 - ss(0.86, 0.98, t)) if t >= t0 else 0.0


def key_action(r, name, frames, fn):
    """fn(frame) -> {bone: world-space delta matrix}. Bones are unparented, so pose = delta @ rest."""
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


def build():
    toon.reset()
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    M.update(GOO=toon.mat('Goo', (1, 1, 1), 0.35, vcol=True), OUT=toon.outline_mat((0.09, 0.05, 0.08)),
             GLOW=toon.mat('Glow', (0.4, 1.0, 0.78), 0.3, emit=(0.4, 1.0, 0.78)),
             RUBY=toon.mat('Ruby', (1.0, 0.16, 0.24), 0.2, emit=(0.9, 0.08, 0.16)))

    # ================================================================ body
    C = V((0, 0, 0.9))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        k = 1 + 0.12 * -z                      # pear: wider low
        bel = 0.1 * max(0.0, -y) * (1 - z * z)  # round belly pushes forward
        v.co = V((x * k * 0.92, y * k * 0.8 - bel, z * (0.86 if z > 0 else 0.8))) + C
    hi = V((-0.45, -0.55, 0.7)).normalized()
    rnd = random.Random(5)
    fleck = {}

    def body_col(v):
        p = v.co
        e = (p.x / 0.5) ** 2 + ((p.z - 0.72) / 0.5) ** 2
        if p.y < -0.25 and e < 1:
            return BELLY_L if e < 0.4 else (BELLY if e < 0.82 else BELLY_D)
        c = FUR_D.lerp(FUR_L, ss(0.15, 1.75, p.z))
        if (p - C).normalized().dot(hi) > 0.9:
            c = c.lerp(V((0.62, 0.55, 0.62)), 0.5)
        if v not in fleck:
            fleck[v] = rnd.random() < 0.06
        return c.lerp(FUR_D * 0.7, 0.6) if fleck[v] else c
    body = piece('Body', bm, body_col)

    def body_r(a, z):
        d = V((math.cos(a), math.sin(a), 0))
        hit, loc, *_ = body.ray_cast(V((0, 0, z)) + d * 4, -d)
        return math.hypot(loc.x, loc.y) if hit else 0.5

    # belt with a gold buckle holding a glowing gem
    BZ = 0.56
    bm, par = ering(V((0, 0, BZ)), lambda a: body_r(a, BZ) + 0.01, 0.045, 0.085, 40, 6)
    belt = piece('Belt', bm, lambda v: WRAP_L if math.sin(par[v][1]) > 0.55 else WRAP, 0.03)
    by = -body_r(-math.pi / 2, BZ) - 0.06
    bm = rbox((0.15, 0.05, 0.13), 0.35, 3)
    bm.transform(T((0, by, BZ)) @ Matrix.Rotation(-0.12, 4, 'X'))
    buckle = piece('Buckle', bm, lambda v: GOLD_L if v.co.z > BZ + 0.07 else (GOLD_D if v.co.z < BZ - 0.08 else GOLD), 0.025)
    bgem = piece('BGem', ellip(V((0, by - 0.05, BZ)), (0.065, 0.035, 0.065), 8, 4), WHITE, mat='GLOW', flat=True)

    # ermine mantle: a fluffy scalloped collar with black tail spots
    NZ = 1.38
    spots = [(i + 0.5) / 10 * TAU for i in range(10)]
    bm, par = ering(V((0, -0.01, NZ)), lambda a: body_r(a, NZ) + 0.05, 0.17, 0.12, 50, 8,
                    bump=lambda a: 0.1 * math.cos(10 * a), zfn=lambda a: -0.05 * max(0.0, -math.sin(a)))
    collar = piece('Collar', bm, ermine(lambda v: any(abs((par[v][0] - s + math.pi) % TAU - math.pi) < 0.07 for s in spots) and 0.2 < par[v][1] < 1.5), 0.05)

    # feet with toe claws
    feet = []
    for s in (-1, 1):
        fc = V((0.36 * s, -0.42, 0.09))
        feet.append(piece(f'Foot{s}', blob(fc, (0.24, 0.3, 0.12), 14, 8, flat=0.6), lambda v, fc=fc: PINK_D if v.co.z < 0.05 else PINK, 0.04))
        for k in (-1, 0, 1):
            bm = drop(V((0, 0, 0)), 0.045, 0.16, 0.6, seg=7, rings=5, k=1.2)
            bm.transform(T(fc + V((k * 0.1, -0.24, 0.0))) @ align(V((k * 0.25, -1, 0.15))))
            feet.append(piece(f'Toe{s}{k}', bm, CLAW, 0.015))

    # ================================================================ cape
    a0, a1, NU, NV = -0.4, math.pi + 0.4, 32, 10
    CY = 0.04

    def cape_r(a, v):
        r = body_r(a, max(NZ - 0.05 - v * 1.3, 0.62)) + 0.02 + (0.32 + 0.3 * abs(math.cos(a))) * v ** 1.3
        return r + 0.035 * math.sin(a * 9) * v

    bm, grid = bmesh.new(), []
    for i in range(NU + 1):
        a = a0 + (a1 - a0) * i / NU
        row = []
        for j in range(NV + 1):
            v_ = j / NV
            r = cape_r(a, v_)
            row.append(bm.verts.new(V((math.cos(a) * r, CY + math.sin(a) * r, NZ - 0.02 - v_ * (NZ - 0.06)))))
        grid.append(row)
    for i in range(NU):
        for j in range(NV):
            bm.faces.new((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    orig = set(bm.verts)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.04)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    new = [v for v in bm.verts if v not in orig]
    rad = lambda vs: sum(math.hypot(v.co.x, v.co.y - CY) for v in vs) / max(1, len(vs))
    inner = set(new) if rad(new) < rad(orig) else orig

    def cape_col(v):
        if v in inner:
            return LINING
        z = v.co.z
        i = round((math.atan2(v.co.y - CY, v.co.x) % TAU - a0 % TAU) % TAU / (a1 - a0) * NU)
        j = round((NZ - 0.02 - z) / (NZ - 0.06) * NV)
        if 0.18 < z < 0.27:   # gold embroidered band above the hem
            return GOLD
        if j in (3, 6, 9) and i % 4 == (j // 3) % 2 * 2:   # gold diamonds
            return GOLD_L
        return VEL_L.lerp(VEL_D, clamp01((NZ - z) / NZ) ** 0.8)
    cape = piece('Cape', bm, cape_col, 0.05)
    # ermine trim along the hem
    trims = []
    hem = [(V((math.cos(a) * (cape_r(a, 1) + 0.02), CY + math.sin(a) * (cape_r(a, 1) + 0.02), 0.08)), 0.085) for a in
           [a0 + (a1 - a0) * i / 40 for i in range(41)]]
    bm, al = tube(hem, 8)
    trims.append(piece('Hem', bm, ermine(lambda v: (al[v][0] * 16) % 1 < 0.16 and al[v][1] > 0.55), 0.04))

    add_hull(body, 0.075)   # only now: the ray casts above measure the bare surface

    # ================================================================ head and face
    H = V((0, -0.06, 1.84))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        ck = 1 + 0.12 * max(0.0, -z + 0.2) * (1 - abs(z))   # puffy lower cheeks
        v.co = V((x * 0.64 * ck, y * 0.58, z * (0.56 if z > 0 else 0.48))) + H
    fdir = V((0, -0.9, -0.1)).normalized()

    def head_col(v):
        d = (v.co - H).normalized()
        c = FUR_D.lerp(FUR_L, ss(1.4, 2.3, v.co.z))
        if d.dot(fdir) > 0.62:
            c = c.lerp(FACE, ss(0.62, 0.8, d.dot(fdir)))
        if d.dot(hi) > 0.88:
            c = c.lerp(V((0.66, 0.6, 0.68)), 0.45)
        return c
    head = piece('Head', bm, head_col)

    def surf(x, z):
        hit, loc, nrm, *_ = head.ray_cast(V((x, -10, z)), V((0, 1, 0)))
        assert hit and nrm.y < 0, ('face miss', x, z)
        return loc, nrm

    face = []
    # snout, pink towards the tip
    SN = V((0, -0.76, 1.63))
    face.append(piece('Snout', blob(SN, (0.17, 0.3, 0.15), 18, 10, flat=0.9), lambda v: FACE.lerp(PINK, ss(-0.8, -1.05, v.co.y)), 0.04))
    TIP = V((0, -1.06, 1.64))
    # eyes: the left one big behind a gold monocle (iris, pupil, two shines), the right one a smug squint
    EZ, EX = 1.99, 0.25
    p, n = surf(-EX, EZ)
    face.append(piece('Sclera', ellip(p + n * 0.01, (0.13, 0.05, 0.14), 16, 10, n), V((0.98, 0.97, 0.94)), 0.014))
    ic = p + n * 0.05
    face.append(piece('Iris', ellip(ic, (0.085, 0.03, 0.09), 16, 10, n), lambda v: V((0.98, 0.7, 0.2)).lerp(V((0.5, 0.24, 0.06)), ss(0.04, 0.085, (v.co - ic).length))))
    face.append(piece('Pupil', ellip(p + n * 0.075, (0.045, 0.02, 0.05), 12, 8, n), INK))
    face.append(piece('ShineA', ellip(p + n * 0.095 + V((-0.03, 0, 0.04)), (0.026, 0.012, 0.03), 8, 6, n), WHITE))
    face.append(piece('ShineB', ellip(p + n * 0.095 + V((0.03, 0, -0.03)), (0.014, 0.01, 0.014), 8, 5, n), WHITE))
    bm = torus(0.17, 0.028, 28, 6)
    bm.transform(T(p + n * 0.08) @ align(n))
    face.append(piece('Monocle', bm, lambda v: GOLD_L if v.co.z > p.z + 0.1 else GOLD, 0.014))
    ring_lo = p + n * 0.08 + V((-0.1, 0, -0.13))
    for k, q in enumerate(bezier([ring_lo, ring_lo + V((-0.1, -0.14, -0.1)), V((-0.5, -0.62, 1.52)), V((-0.6, -0.52, 1.46))], 9)):
        face.append(piece(f'Chain{k}', ellip(q, (0.024,) * 3, 6, 4), GOLD_L if k % 2 else GOLD))
    pts = []
    for k in range(9):
        x = EX - 0.13 + 0.26 * k / 8
        q, qn = surf(x, EZ - 0.02 + 0.05 * math.sin(math.pi * k / 8))
        pts.append((q + qn * 0.012, 0.034 * (0.45 + 0.55 * math.sin(math.pi * k / 8))))
    bm, _ = tube(pts, 8)
    face.append(piece('Squint', bm, INK))
    # bushy silver brows: raised over the monocle, lowered over the squint
    for s, z0, arch, slope in ((-1, EZ + 0.21, 0.06, 0.0), (1, EZ + 0.14, 0.0, -0.09)):
        pts = []
        for k in range(9):
            u = k / 8
            q, qn = surf(s * (EX - 0.15 + 0.3 * u), z0 + arch * math.sin(math.pi * u) + slope * (u - 0.5) * 2)
            pts.append((q + qn * 0.03, 0.055 * math.sin(math.pi * (0.15 + 0.7 * u)) + 0.008))
        bm, al = tube(pts, 6)
        face.append(piece(f'Brow{s}', bm, lambda v, al=al: SILVER if al[v][1] > -0.2 else SILVER_D, 0.016))
    # blush
    for s in (-1, 1):
        q, qn = surf(0.4 * s, 1.76)
        face.append(piece(f'Cheek{s}', ellip(q - qn * 0.005, (0.1, 0.02, 0.055), 12, 8, qn, spin=-0.3 * s), V((1.0, 0.52, 0.6))))
    # silver handlebar moustache with curled tips, and two buck teeth
    for s in (-1, 1):
        ctrl = [V((0.02 * s, -0.92, 1.53)), V((0.34 * s, -0.97, 1.39)), V((0.6 * s, -0.78, 1.43)), V((0.6 * s, -0.66, 1.65))]
        pts = [(q, 0.065 * (1 - k / 17) ** 0.7 + 0.012) for k, q in enumerate(bezier(ctrl, 18))]
        e = pts[-1][0]
        for k in range(1, 6):   # the curl
            ang = k / 5 * 4.2
            pts.append((e + V((-s * 0.06 * (1 - math.cos(ang)), 0, -0.06 * math.sin(ang))) * 1.0, 0.012))
        bm, al = tube(pts, 7)
        face.append(piece(f'Stache{s}', bm, lambda v, al=al: SILVER_D.lerp(SILVER, ss(0.0, 0.35, al[v][0])), 0.018))
    for s in (-1, 1):
        face.append(piece(f'Tooth{s}', rbox((0.035, 0.02, 0.05), 0.5, 1), WHITE, 0.012))
        face[-1].location = (0.04 * s, -0.94, 1.43)
    add_hull(head, 0.07)
    head = toon.join([head, *face], 'HeadAll')
    # star nose: a pink disc ringed by eleven fleshy rays
    star = [piece('NoseC', blob(TIP, (0.08, 0.05, 0.08), 12, 8, flat=1), PINK_D, 0.02)]
    for k in range(11):
        a = k / 11 * TAU + 0.15
        d = V((math.cos(a), 0, math.sin(a)))
        bm = drop(V((0, 0, 0)), 0.04, 0.1, 0.6, seg=6, rings=5)
        bm.transform(T(TIP + d * 0.085 + V((0, -0.01, 0))) @ align(d + V((0, -0.35, 0))))
        star.append(piece(f'Ray{k}', bm, lambda v: PINK_L if (v.co - TIP).length > 0.15 else PINK, 0.014))
    star = toon.join(star, 'StarNose')
    TILT = -0.22
    tilt_m = T(H) @ Matrix.Rotation(TILT, 4, 'X') @ T(-H)
    head.data.transform(tilt_m)
    star.data.transform(tilt_m)
    NOSE = tilt_m @ TIP

    # ================================================================ crown
    top = tilt_m @ (H + V((0, 0, 0.56)))
    crown_m = T(top) @ Matrix.Rotation(TILT, 4, 'X') @ Matrix.Rotation(0.14, 4, 'Y') @ T((0, 0, -0.13))
    parts = []
    bm, par = ering(V((0, 0, 0)), ell_r(0.4, 0.37), 0.035, 0.11, 32, 6)
    parts.append(piece('Band', bm, lambda v: GOLD_L if v.co.z > 0.06 else (GOLD_D if v.co.z < -0.07 else GOLD), 0.03))
    bm, _ = ering(V((0, 0, -0.11)), ell_r(0.43, 0.4), 0.025, 0.025, 32, 4)
    parts.append(piece('Lip', bm, GOLD_D, 0.018))
    bm = blob(V((0, 0, 0.02)), (0.37, 0.34, 0.3), 20, 10)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.0], context='VERTS')
    parts.append(piece('Cap', bm, lambda v: VEL.lerp(VEL_L, clamp01(v.co.z / 0.3)), 0.03))
    for k in range(2):   # two arches crossing over the cap, an orb on top
        pts = [(V((math.cos(u) * 0.4 * (1 if k == 0 else 0), math.cos(u) * 0.37 * (k == 1), 0.1 + math.sin(u) * 0.3)), 0.035)
               for u in [0.05 + (math.pi - 0.1) * i / 12 for i in range(13)]]
        bm, _ = tube(pts, 6)
        parts.append(piece(f'Arch{k}', bm, GOLD, 0.018))
    parts.append(piece('Orb', blob(V((0, 0, 0.47)), (0.08, 0.08, 0.08), 12, 8, flat=1), lambda v: GOLD_L if v.co.z > 0.5 else GOLD, 0.02))
    parts.append(piece('Cross', rbox((0.025, 0.025, 0.07), 0.4, 1), GOLD_L, 0.012))
    parts[-1].location = (0, 0, 0.59)
    parts.append(piece('CrossB', rbox((0.06, 0.025, 0.022), 0.4, 1), GOLD_L, 0.012))
    parts[-1].location = (0, 0, 0.6)
    for k in range(10):   # fleurons around the band: tall ones with pearls, short ones between
        a = k / 10 * TAU - math.pi / 2
        rr = ell_r(0.4, 0.37)(a)
        tall = k % 2 == 0
        pp = V((math.cos(a) * rr, math.sin(a) * rr, 0.1))
        parts.append(piece(f'Pt{k}', drop(pp, 0.075 if tall else 0.055, 0.28 if tall else 0.16, 0.4, seg=8, rings=5, k=1.1), lambda v: GOLD_L if v.co.z > 0.25 else GOLD, 0.02))
        if tall:
            parts.append(piece(f'Pearl{k}', ellip(pp + V((0, 0, 0.32)), (0.045,) * 3, 8, 5), lambda v: V((1, 0.98, 0.95)) if v.co.z > 0.43 else V((0.85, 0.85, 0.92)), 0.012))
    for k, (a, mat, s) in enumerate([(-math.pi / 2, 'RUBY', 0.085), (-math.pi / 2 - 0.85, 'GLOW', 0.055), (-math.pi / 2 + 0.85, 'GLOW', 0.055),
                                      (math.pi / 2, 'RUBY', 0.06)]):
        rr = ell_r(0.4, 0.37)(a) + 0.04
        d = V((math.cos(a), math.sin(a), 0))
        parts.append(piece(f'Gem{k}', ellip(d * rr, (s, s * 0.5, s * 1.15), 8, 4, d), WHITE, mat=mat, flat=True))
        bm = torus(s + 0.02, 0.015, 12, 4)
        bm.transform(T(d * (rr - 0.01)) @ align(d))
        parts.append(piece(f'Set{k}', bm, GOLD_D))
    crown = toon.join(parts, 'Crown')
    crown.data.transform(crown_m)
    CROWN0 = crown_m @ V((0, 0, 0))

    # ================================================================ arms and paws
    def claws(name, base, fwd, side, n, L=0.2, spread=0.09):
        out = []
        for k in range(n):
            o = (k - (n - 1) / 2)
            bm = drop(V((0, 0, 0)), 0.042, L * (1 - 0.15 * abs(o)), 0.5, seg=7, rings=5, k=1.3)
            bm.transform(T(base + side * o * spread) @ align(fwd + side * o * 0.25))
            out.append(piece(f'{name}{k}', bm, lambda v, b=base: CLAW.lerp(CLAW_D, ss(0.05, 0.2, (v.co - b).length)), 0.015))
        return out

    def sleeve(name, S, W):
        bm, al = tube([(S.lerp(W, k / 6), 0.2 - 0.06 * k / 6) for k in range(7)], 10)
        out = [piece(name, bm, lambda v: FUR_D.lerp(FUR_L, 0.4 + 0.4 * max(0, al[v][1])), 0.05)]
        bm, _ = ering(V((0, 0, 0)), lambda a: 0.15, 0.065, 0.065, 18, 6, bump=lambda a: 0.12 * math.cos(6 * a))
        bm.transform(T(W) @ align(W - S))
        out.append(piece(name + 'Cuff', bm, ERM, 0.03))
        return out

    SL, WL = V((-0.66, -0.24, 1.2)), V((-1.02, -0.46, 1.08))
    nL = V((-0.55, -0.8, 0.25)).normalized()
    PL = WL + V((-0.08, -0.08, 0.1))
    armL = sleeve('SleeveL', SL, WL)
    armL.append(piece('PawL', ellip(PL, (0.21, 0.08, 0.19), 14, 8, nL, spin=0.5), lambda v: PINK_L if (v.co - PL).dot(nL) > 0.04 else PINK, 0.035))
    up = V((-0.55, -0.15, 0.85)).normalized()
    armL += claws('ClawL', PL + up * 0.14 + nL * 0.01, up, nL.cross(up).normalized(), 5)
    armL = toon.join(armL, 'ArmL')

    # the giant hammer: a carved stone head with gold bands, glowing crystal ends and a glowing rune
    Hc = V((1.32, -0.72, 0.42))
    YAW = 0.44
    ham = []
    bm = rbox((0.65, 0.4, 0.4), 0.24, 4)
    facets(bm, 0.01, 8)
    rnd2 = random.Random(3)
    chip = {}

    def stone(v):
        if v not in chip:
            chip[v] = rnd2.random() < 0.08
        c = STONE_D.lerp(STONE, ss(-0.4, 0.0, v.co.z)).lerp(STONE_L, ss(0.25, 0.4, v.co.z))
        return c * 0.8 if chip[v] else c
    ham.append(piece('HHead', bm, stone, 0.05, flat=True))
    for s in (-1, 1):
        bm = rbox((0.07, 0.43, 0.43), 0.3, 2)
        bm.transform(T((0.42 * s, 0, 0)))
        ham.append(piece(f'Band{s}', bm, lambda v: GOLD_L if v.co.z > 0.3 else (GOLD_D if v.co.z < -0.3 else GOLD), 0.025, flat=True))
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.2, radius2=0.14, depth=0.1)
        bm.transform(T((0.67 * s, 0, 0)) @ align(V((s, 0, 0))))
        ham.append(piece(f'End{s}', bm, WHITE, mat='GLOW', flat=True))
        bm = torus(0.22, 0.035, 16, 4)
        bm.transform(T((0.655 * s, 0, 0)) @ align(V((s, 0, 0))))
        ham.append(piece(f'EndRim{s}', bm, GOLD, 0.015))
    strokes = [((-0.22, -0.2), (0.0, 0.18)), ((0.0, 0.18), (0.22, -0.2)), ((-0.28, -0.2), (0.28, -0.2)),
               ((-0.1, -0.06), (0.0, 0.06)), ((0.0, 0.06), (0.1, -0.06))]
    for fs in (-1, 1):   # the same mountain rune on both broad faces
        for k, (a_, b_) in enumerate(strokes):
            a_, b_ = V((a_[0], 0, a_[1])), V((b_[0], 0, b_[1]))
            d = b_ - a_
            bm = rbox((d.length / 2 + 0.02, 0.02, 0.026), 0.5, 1)
            bm.transform(T((a_ + b_) / 2 + V((0, fs * 0.405, 0))) @ Matrix.Rotation(-math.atan2(d.z, d.x), 4, 'Y'))
            ham.append(piece(f'Rune{fs}{k}', bm, WHITE, mat='GLOW', flat=True))
    bm, _ = ering(V((0, 0, 0.42)), lambda a: 0.09, 0.04, 0.05, 16, 4)
    ham.append(piece('Socket', bm, GOLD, 0.02))
    HT = 1.12   # handle top, local
    bm, al = tube([(V((0, 0, 0.38 + (HT - 0.38) * k / 16)), 0.068) for k in range(17)], 10)

    def handle_col(v):
        z = v.co.z
        if z > 0.78:
            ang = math.atan2(v.co.y, v.co.x) / TAU
            return WRAP_L if int(z * 16 + ang * 2) % 2 else WRAP
        return WOOD_D if int((math.atan2(v.co.y, v.co.x) + math.pi) / TAU * 7) % 2 else WOOD
    ham.append(piece('Handle', bm, handle_col, 0.03))
    for z in (0.76, HT + 0.02):
        bm, _ = ering(V((0, 0, z)), lambda a: 0.07, 0.025, 0.03, 12, 4)
        ham.append(piece(f'Collar{z}', bm, GOLD, 0.015))
    ham.append(piece('Pommel', blob(V((0, 0, HT + 0.1)), (0.1, 0.1, 0.08), 14, 8, flat=1), lambda v: GOLD_L if v.co.z > HT + 0.13 else GOLD, 0.025))
    ham.append(piece('PGem', crystal(V((0, 0, HT + 0.14)), V((0, 0, 1)), 0.16, 0.05), WHITE, mat='GLOW', flat=True))
    hammer = toon.join(ham, 'Hammer')
    ham_m = T(Hc) @ Matrix.Rotation(YAW, 4, 'Z')
    hammer.data.transform(ham_m)
    AX = (ham_m.to_3x3() @ V((1, 0, 0))).normalized()   # head's long axis in world
    NF = (ham_m.to_3x3() @ V((0, -1, 0))).normalized()  # broad face toward the camera
    GRIP = ham_m @ V((0, 0, 0.98))

    SR = V((0.68, -0.3, 1.16))
    armR = sleeve('SleeveR', SR, GRIP + V((-0.14, 0.04, -0.02)))
    armR.append(piece('PawR', ellip(GRIP + V((-0.02, -0.02, 0.02)), (0.16, 0.16, 0.13), 14, 10), PINK, 0.035))
    armR += claws('ClawR', GRIP + V((-0.02, -0.15, 0.06)), V((0, -0.75, -0.65)), V((1, 0, 0)), 4, 0.19, 0.065)
    armR = toon.join(armR, 'ArmR')

    # ================================================================ floating rocks with crystals, rubble, cracks
    ROCKS = [(V((-1.42, 0.2, 1.85)), 0.2), (V((1.5, 0.35, 2.05)), 0.18), (V((-0.72, 0.85, 2.5)), 0.14), (V((0.85, 0.95, 2.55)), 0.12)]
    rocks = []
    for i, (c, s) in enumerate(ROCKS):
        rp = [piece(f'Rock{i}', rock(c, (s, s * 0.9, s * 0.8), 20 + i), rock_col(c, s), 0.03, flat=True)]
        for k in range(2 if i < 2 else 1):
            d = V((0.4 * (k - 0.5) + 0.1 * i, -0.2, 1)).normalized()
            rp.append(piece(f'RC{i}{k}', crystal(c + d * s * 0.5, d, s * (1.6 - 0.4 * k), s * 0.3), WHITE, mat='GLOW', flat=True))
        rocks.append(toon.join(rp, f'Rocks{i}'))
    ground = []
    for i, (x, y, s) in enumerate([(-1.05, -0.55, 0.15), (-0.75, -0.98, 0.1), (0.35, -1.15, 0.09), (2.05, -0.55, 0.13), (1.95, -1.1, 0.08),
                                   (-1.35, 0.15, 0.12), (1.8, 0.35, 0.14), (0.95, -1.35, 0.07)]):
        c = V((x, y, s * 0.45))
        ground.append(piece(f'Rubble{i}', rock(c, (s, s * 0.9, s * 0.7), 40 + i, 7, 5), rock_col(c, s), 0.025, flat=True))
    for cx, cy, n in ((-0.98, -0.85, 3), (1.95, 0.0, 3)):
        for k in range(n):
            d = V((0.5 * (k - 1), -0.15 + 0.1 * k, 1)).normalized()
            ground.append(piece(f'GC{cx}{k}', crystal(V((cx + 0.08 * (k - 1), cy, -0.02)), d, 0.38 - 0.08 * abs(k - 1), 0.07), WHITE, mat='GLOW', flat=True))
    ground = toon.join(ground, 'Ground')

    core = toon.join([body, belt, buckle, bgem, collar, *feet], 'Core')
    cape = toon.join([cape, *trims], 'Cape')

    # ================================================================ rig: unparented bones, animated by world-space deltas
    NECK = V((0, -0.04, 1.45))
    CAPEP = V((0, 0.3, NZ))
    PB = V((0, 0.55, 0.04))   # he falls backwards over this point
    bones = {
        'root': ((0, 0, 0), (0, 0, 0.4), None),
        'body': ((0, 0, 0.1), (0, 0, 1.3), None),
        'head': (tuple(NECK), tuple(NECK + V((0, 0, 0.8))), None),
        'nose': (tuple(NOSE), tuple(NOSE + V((0, 0, 0.3))), None),
        'crown': (tuple(CROWN0), tuple(CROWN0 + V((0, 0, 0.5))), None),
        'cape': (tuple(CAPEP), tuple(CAPEP - V((0, 0, 0.8))), None),
        'armL': (tuple(SL), tuple(WL), None),
        'armR': (tuple(SR), tuple(GRIP), None),
        'hammer': ((Hc.x, Hc.y, 0), (Hc.x, Hc.y, 0.8), None),
    }
    for i, (c, s) in enumerate(ROCKS):
        bones[f'rock{i}'] = (tuple(c), tuple(c + V((0, 0, 0.3))), None)
    capew = lambda co: ss(NZ - 0.1, NZ - 0.6, co.z)
    meshes = [(core, {'body': lambda co: 1.0}), (ground, {'root': lambda co: 1.0}), (head, {'head': lambda co: 1.0}),
              (star, {'nose': lambda co: 1.0}), (crown, {'crown': lambda co: 1.0}), (armL, {'armL': lambda co: 1.0}),
              (armR, {'armR': lambda co: 1.0}), (hammer, {'hammer': lambda co: 1.0}),
              (cape, {'cape': capew, 'body': lambda co: 1 - capew(co)})]
    meshes += [(o, {f'rock{i}': lambda co: 1.0}) for i, o in enumerate(rocks)]
    r = toon.rig('MoleKing', bones, meshes)

    def arm_follow(S, P0, Db, Dh):
        """Arm delta that keeps the paw (rest P0) on the hammer grip while the shoulder rides the body."""
        S1, T1 = Db @ S, Dh @ P0
        d0, d1 = P0 - S, T1 - S1
        q = d0.rotation_difference(d1).to_matrix().to_4x4()
        u = d0.normalized()
        k = d1.length / d0.length
        Sm = Matrix.Identity(3) + (k - 1) * Matrix(((u.x * u.x, u.x * u.y, u.x * u.z), (u.y * u.x, u.y * u.y, u.y * u.z), (u.z * u.x, u.z * u.y, u.z * u.z)))
        return T(S1) @ q @ Sm.to_4x4() @ T(-S)

    # ---- idle: breathe, heave the hammer up, slam it down; the crown hops, rocks jolt, cape flutters
    def idle(f):
        t = f / 48
        w = TAU * t
        if t < 0.12:
            h = 0.0
        elif t < 0.5:
            h = 0.34 * ss(0.12, 0.5, t)
        elif t < 0.58:
            h = 0.34 + 0.05 * math.sin(math.pi / 2 * (t - 0.5) / 0.08)
        elif t < 0.64:
            h = 0.39 * (1 - ((t - 0.58) / 0.06) ** 2)
        else:
            h = 0.035 * bump(0.64, 0.74, t)
        hn = h / 0.39
        kick = decay(t, 0.64, 0.05)
        wob = decay(t, 0.64, 0.1) * math.sin((t - 0.64) * TAU * 5)
        Dh = T((0, 0, h)) @ rot_about(Hc, (0, -0.12 * hn, 0))
        b = 0.02 * math.sin(2 * w)
        sq = 0.07 * kick
        Db = rot_about((0, 0, 0.1), (0.06 * kick - 0.03 * hn, 0.07 * hn - 0.03 * kick, 0.04 * math.sin(w))) @ \
            scale_about((0, 0, 0.1), (1 + 0.5 * sq - 0.4 * b, 1 + 0.5 * sq - 0.4 * b, 1 + b - sq))
        Dhd = Db @ rot_about(NECK, (0.03 * math.sin(w + 1.2) + 0.09 * wob - 0.05 * hn, 0.04 * math.sin(w + 0.5), 0.07 * math.sin(w - 0.3)))
        return {
            'body': Db, 'head': Dhd, 'hammer': Dh, 'armR': arm_follow(SR, GRIP, Db, Dh),
            'nose': Dhd @ rot_about(NOSE, (0, 0.14 * math.sin(3 * w), 0)) @ scale_about(NOSE, (1 + 0.09 * math.sin(4 * w), 1, 1 + 0.09 * math.sin(4 * w + 0.7))),
            'crown': Dhd @ T((0, 0, 0.07 * kick)) @ rot_about(CROWN0, (0.12 * wob, -0.1 * decay(t, 0.66, 0.1) * math.sin((t - 0.66) * TAU * 4), 0)),
            'cape': Db @ rot_about(CAPEP, (0.05 * math.sin(w - 1.0) + 0.12 * decay(t, 0.66, 0.1), 0, 0.05 * math.sin(w - 0.4))),
            'armL': Db @ rot_about(SL, (0.07 * math.sin(w + 2), 0.1 * math.sin(w + 2.6) + 0.15 * kick, 0)),
            **{f'rock{i}': T((0, 0, 0.07 * math.sin(w + i * 1.7) + 0.14 * decay(t, 0.66 + 0.02 * i, 0.07))) @
               rot_about(c, (0.2 * math.sin(w + i), 0.15 * math.cos(w + i), w * (1 if i % 2 else -1)))
               for i, (c, s) in enumerate(ROCKS)},
        }
    key_action(r, 'idle', range(0, 49), idle)

    # ---- die: reels, the crown flies off, the hammer topples, he falls flat on his back; the crown lands on his belly
    ND = 36
    def body_d(p):
        fall = -1.48 * ein(0.46, 0.76, p) + 0.12 * bump(0.76, 0.9, p) - 0.18 * bump(0, 0.22, p)
        sway = 0.16 * math.sin(TAU * 1.5 * clamp01((p - 0.12) / 0.34)) * bump(0.12, 0.46, p)
        su = 1 + 0.08 * bump(0, 0.16, p) - 0.15 * bump(0.76, 0.9, p)
        return rot_about(PB, (fall, sway, 0)) @ scale_about((0, 0, 0.1), (1 / math.sqrt(su), 1 / math.sqrt(su), su))
    LAND = body_d(1) @ V((0, -0.9, 0.95)) + V((0, 0, 0.02))

    def die(f):
        p = f / ND
        Db = body_d(p)
        Dhd = Db @ rot_about(NECK, (-0.3 * bump(0, 0.18, p) + 0.3 * bump(0.76, 0.86, p), 0, 0.3 * bump(0.18, 0.6, p) * math.sin(TAU * 2 * p)))
        s = clamp01((p - 0.04) / 0.8)
        pos = CROWN0.lerp(LAND, ss(0, 1, s)) + V((0, 0, 1.7 * 4 * s * (1 - s) + 0.08 * bump(0.84, 0.94, p)))
        cc = CROWN0 + V((0, 0, 0.15))
        phi = math.pi / 2 * ein(0.1, 0.36, p) - 0.14 * bump(0.36, 0.46, p) - 0.08 * bump(0, 0.1, p) + 0.04 * bump(0.76, 0.84, p)
        E = Hc + NF * 0.4
        E.z = 0
        armRy = -(0.8 * ss(0, 0.14, p) + 0.4 * ss(0.5, 0.8, p))
        armLy = 0.6 * ss(0, 0.14, p) + 0.5 * ss(0.5, 0.8, p)
        fl = 0.3 * bump(0.14, 0.5, p)
        out = {
            'body': Db, 'head': Dhd,
            'nose': Dhd @ scale_about(NOSE, (1 + 0.35 * bump(0, 0.14, p) - 0.15 * ss(0.5, 1, p), 1, 1 + 0.35 * bump(0, 0.14, p) - 0.15 * ss(0.5, 1, p))),
            'crown': T(pos - CROWN0) @ rot_about(cc, (TAU * ss(0, 1, s), 0.3 * ss(0.84, 1, p), TAU * 2 * s)),
            'hammer': T(E) @ Matrix.Rotation(phi, 4, AX) @ T(-E),
            'armR': Db @ rot_about(SR, (fl * math.sin(TAU * 3 * p), armRy, 0)),
            'armL': Db @ rot_about(SL, (fl * math.sin(TAU * 3 * p + 1), armLy, 0)),
            'cape': Db @ rot_about(CAPEP, (0.5 * bump(0.45, 0.8, p), 0, 0)),
        }
        for i, (c, s_) in enumerate(ROCKS):
            a, b = 0.16 + 0.07 * i, 0.4 + 0.07 * i
            out[f'rock{i}'] = T((0, 0, -(c.z - s_ * 0.7) * ein(a, b, p) + 0.12 * bump(b, b + 0.1, p))) @ rot_about(c, (1.2 * ss(a, b, p), 0, 0.8 * ss(a, b, p)))
        return out
    key_action(r, 'die', range(0, ND + 1), die)

    print('TRIS', tris())
    toon.export(r, 'boss-mole')


if __name__ == '__main__':
    build()
