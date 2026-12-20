# Eclipse Panther, the void/shadow boss (map boss rungs 7 and 9). A big, smug, chunky chibi panther sitting up
# proudly on a pool of shadow: deep indigo fur with a violet rim, pale lavender muzzle, chest tuft and paws, glowing
# gold slit eyes under lazy lids with a side-eye, a cheeky fanged grin, a glowing crescent on the forehead, a ruff of
# shadow-flame wisps with glowing tips, a jewelled collar with a crescent pendant, a long hooked tail with a little
# void orb dangling from it, an eclipse halo behind the head, and crescent moons and wisps orbiting.
# Idle: breathes, tail swishes, ears flick, wisps flicker, a lazy paw lick with the eyes shut.
# Die: startled jump, the halo is knocked off and clangs down like a coin, dizzy stars and X eyes, the flames go out,
# it flops onto its side in a puff of shadow smoke with its tongue out.
# Exports field3d/assets/bosses/boss-panther.glb (actions: idle 48f loop, die 36f).
# Run: blender --background --python tools/blender/boss_panther.py
import sys, os, math, random, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import drop
from elem_bosses import blob, tube, bezier, torus, smooth
from mathutils import Vector as V, Matrix, Euler, Quaternion, noise
from mathutils.bvhtree import BVHTree

TAU = math.tau
I4 = Matrix.Identity(4)
UPV = V((0, 0, 1))

# --- palette
FUR_D, FUR, FUR_L = V((0.05, 0.035, 0.13)), V((0.12, 0.08, 0.26)), V((0.2, 0.14, 0.4))
SHEEN, RIM = V((0.36, 0.27, 0.66)), V((0.52, 0.3, 0.95))
LAV_L, LAV, LAV_D = V((0.94, 0.9, 1.0)), V((0.8, 0.72, 0.98)), V((0.6, 0.5, 0.86))
PINK, PINK_D, BLUSH = V((0.96, 0.55, 0.85)), V((0.66, 0.28, 0.6)), V((0.9, 0.42, 0.82))
VIO, VIO_G, VIO_L, BROW = V((0.36, 0.2, 0.72)), V((0.6, 0.32, 1.0)), V((0.84, 0.66, 1.0)), V((0.66, 0.5, 1.0))
GOLD, GOLD_L, GOLD_D = V((1.0, 0.76, 0.2)), V((1.0, 0.93, 0.55)), V((0.78, 0.46, 0.08))
MOON, MOON_L = V((1.0, 0.9, 0.55)), V((1.0, 0.97, 0.82))
INK, WHITE = V((0.04, 0.02, 0.08)), V((1, 1, 1))
MOUTHC, TONGUE = V((0.3, 0.05, 0.24)), V((1.0, 0.5, 0.7))
VOIDC, VOID_E = V((0.05, 0.02, 0.12)), V((0.24, 0.12, 0.5))
SMOKE, SMOKE_L = V((0.26, 0.2, 0.4)), V((0.56, 0.48, 0.74))
CAM = V((0, -0.64, 0.77)).normalized()   # roughly toward the game camera
HI = V((-0.45, -0.4, 0.8)).normalized()  # glossy sheen spot on the coat
SMALL = 1 / 40                           # die-only pieces are built this small, tucked inside the body

M = {}
PARTS = []


# ------------------------------------------------------------------ helpers
def clamp01(x):
    return max(0.0, min(1.0, x))


def ss(a, b, x):
    return smooth(a, b, x)


def ein(a, b, x):
    return clamp01((x - a) / (b - a)) ** 2


def bump(a, b, x):
    return math.sin(math.pi * clamp01((x - a) / (b - a)))


def dirn(*a):
    return V(a).normalized()


def T(v):
    return Matrix.Translation(V(v))


def rot_about(p, e):
    return T(p) @ Euler(e).to_matrix().to_4x4() @ T(-V(p))


def rot_axis(p, axis, ang):
    return T(p) @ Matrix.Rotation(ang, 4, V(axis).normalized()) @ T(-V(p))


def scale_axis(p, u, k, side=1.0):
    """Scale by k along axis u and by `side` across it, about p."""
    u = V(u).normalized()
    S = Matrix.Identity(3) * side
    for i in range(3):
        for j in range(3):
            S[i][j] += (k - side) * u[i] * u[j]
    return T(p) @ S.to_4x4() @ T(-V(p))


def scale_about(p, k):
    return T(p) @ Matrix.Scale(k, 4) @ T(-V(p))


def align(d, up=UPV):
    return up.rotation_difference(d.normalized()).to_matrix().to_4x4()


def frame(z, front):
    """Rotation taking local Z to z and local -Y as close to `front` as it can."""
    z = V(z).normalized()
    f = V(front) - z * V(front).dot(z)
    f.normalize()
    y = -f
    return Matrix((y.cross(z), y, z)).transposed().to_4x4()


def facing(p, n, spin=0.0):
    """Matrix putting a -Y-facing piece at p, facing along n."""
    return T(p) @ n.to_track_quat('-Y', 'Z').to_matrix().to_4x4() @ Matrix.Rotation(spin, 4, 'Y')


def piece(name, bm, col, hull=0.0, mat='GOO', flat=False, glow=None, gmat='GLV'):
    """Paint col (colour or fn(vert)); faces where glow(face) go to the glow material; add an outline shell."""
    bm.normal_update()
    toon.paint(bm, col if callable(col) else (lambda v, c=V(col): c))
    mats = [M[mat]]
    if glow:
        for f in bm.faces:
            if glow(f):
                f.material_index = 1
        mats.append(M[gmat])
    if hull:
        toon.hull(bm, hull, len(mats))
        mats.append(M['OUT'])
    return toon.to_obj(name, bm, mats, not flat)


def add(bone, *objs):
    for o in objs:
        o.vertex_groups.new(name=bone).add(range(len(o.data.vertices)), 1.0, 'REPLACE')
        PARTS.append(o)
    return objs[0] if len(objs) == 1 else objs


def ell(c, s, seg=16, rings=10, Mx=None, cut=None, pinch=(0.0, 0.0), shape=None):
    """Ellipsoid of half sizes s with its poles on local Y (front = -Y). pinch=(ax, az) narrows z toward the x ends
    (almond) and x toward the z ends (slit). cut=(normal, offset) keeps the side the normal points to.
    Placed by matrix Mx (default: at c)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    bm.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    for v in bm.verts:
        x, y, z = v.co
        v.co = V((x * (1 - pinch[1] * z * z), y, z * (1 - pinch[0] * x * x)))
        if shape:
            v.co = shape(v.co)
    if cut:
        nrm = V(cut[0]).normalized()
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=nrm * cut[1], plane_no=nrm, clear_inner=True)
    Mx = Mx if Mx is not None else T(c)
    for v in bm.verts:
        v.co = Mx @ V((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    return bm


def star_bm(r, k=4, inner=0.42, thick=0.3, sub=1):
    """A puffy k-point star in the XZ plane facing -Y."""
    tips = [V((math.sin(j * math.pi / k) * (r if j % 2 == 0 else r * inner), 0, math.cos(j * math.pi / k) * (r if j % 2 == 0 else r * inner))) for j in range(2 * k)]
    ring = [a.lerp(tips[(j + 1) % (2 * k)], s / sub) for j, a in enumerate(tips) for s in range(sub)]
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ring]
    f, b = bm.verts.new(V((0, -r * thick, 0))), bm.verts.new(V((0, r * thick, 0)))
    for j in range(len(vs)):
        bm.faces.new((vs[j], vs[(j + 1) % len(vs)], f))
        bm.faces.new((vs[(j + 1) % len(vs)], vs[j], b))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def crescent(R, thick, a0=0.75, a1=TAU - 0.75, n=22, m=10):
    """A fat crescent moon: a tube along an arc in the XZ plane, thickest in the middle, opening toward +X."""
    pts = [(V((math.cos(a0 + (a1 - a0) * i / (n - 1)) * R, 0, math.sin(a0 + (a1 - a0) * i / (n - 1)) * R)),
            thick * (0.12 + 0.88 * abs(math.sin(math.pi * i / (n - 1))) ** 0.8)) for i in range(n)]
    return tube(pts, m)


def ering(c, rad, w, h, segU=40, segV=8, bump_=None):
    """A ring around a vertical axis: radius rad(a), tube cross-section w (out) by h (up)."""
    bm, par, grid = bmesh.new(), {}, []
    for i in range(segU):
        a = i / segU * TAU
        k = 1 + (bump_(a) if bump_ else 0)
        r0 = rad(a)
        row = []
        for j in range(segV):
            b = j / segV * TAU
            vv = bm.verts.new(c + V((math.cos(a) * (r0 + w * k * math.cos(b)), math.sin(a) * (r0 + w * k * math.cos(b)), h * k * math.sin(b))))
            par[vv] = (a, b)
            row.append(vv)
        grid.append(row)
    for i in range(segU):
        for j in range(segV):
            bm.faces.new((grid[i][j], grid[(i + 1) % segU][j], grid[(i + 1) % segU][(j + 1) % segV], grid[i][(j + 1) % segV]))
    bm.normal_update()
    return bm, par


def coat(c, n, sheen=True):
    """Fur shading: a glossy sheen spot and a violet rim where the surface turns away from the camera."""
    if sheen and n.dot(HI) > 0.9:
        c = c.lerp(SHEEN, 0.5)
    return c.lerp(RIM, 0.75 * ss(0.42, 0.06, n.dot(CAM)))


def fur_col(z0, z1):
    return lambda v: coat(FUR_D.lerp(FUR, ss(z0, z1, v.co.z)), v.normal)


def wisp_bm(r, L, lean=0.1, wob=0.12, seg=10, rings=7):
    """A flame-shaped wisp along local +Z; returns bm and {vert: height fraction}."""
    bm = drop(V((0, 0, 0)), r, L, 0.6, seg=seg, rings=rings, lean=(0, lean), wob=wob, k=1.1)
    return bm, {v: clamp01(v.co.z / L) for v in bm.verts}


def wisp_col(hf, base=FUR):
    return lambda v: base.lerp(VIO, ss(0.1, 0.45, hf[v])).lerp(VIO_G, ss(0.45, 0.62, hf[v])).lerp(VIO_L, ss(0.8, 1.0, hf[v]))


def wisp_glow(hf, at=0.5):
    return lambda f: sum(hf[v] for v in f.verts) / len(f.verts) > at


def tris():
    return sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)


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


# ------------------------------------------------------------------ build
def build():
    toon.reset()
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    M.update(GOO=toon.mat('Goo', (1, 1, 1), 0.35, vcol=True), OUT=toon.outline_mat((0.05, 0.02, 0.1)),
             GLV=toon.mat('GlowViolet', (1, 1, 1), 0.4, emit=(0.6, 0.35, 1.0), vcol=True),
             GLG=toon.mat('GlowGold', (1, 1, 1), 0.4, emit=(1.0, 0.7, 0.22), vcol=True),
             GLW=toon.mat('GlowWhite', (1, 1, 1), 0.4, emit=(0.78, 0.72, 0.9), vcol=True))
    bones = {}

    # ============================================================== body: a sitting cat, chest out
    C = V((0, 0.08, 0.72))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=18, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        k = 1 + 0.1 * -z
        chest = 0.13 * max(0.0, -y) * max(0.0, z + 0.3)
        v.co = V((x * 0.68 * k, y * 0.57 * k - chest, z * (0.8 if z > 0 else 0.7))) + C
    BODY = BVHTree.FromBMesh(bm)

    def body_pt(a, z):
        d = V((math.cos(a), math.sin(a), 0))
        loc, nrm, *_ = BODY.ray_cast(V((0, C.y, z)) + d * 4, -d)
        return loc, nrm

    def body_front(z):
        loc, nrm, *_ = BODY.ray_cast(V((0, -10, z)), V((0, 1, 0)))
        return loc, nrm

    def body_col(v):
        p, n = v.co, v.normal
        e = (p.x / 0.3) ** 2 + ((p.z - 0.92) / 0.46) ** 2
        c = coat(FUR_D.lerp(FUR, ss(0.05, 1.2, p.z)), n)
        return c.lerp(LAV_D.lerp(LAV_L, ss(0.9, 0.3, e)), ss(1.05, 0.85, e) * ss(-0.2, -0.4, n.y))
    add('body', piece('Body', bm, body_col, 0.07))

    for s in (-1, 1):   # haunches and hind feet with toe beans
        hc, hs = V((0.48 * s, 0.18, 0.38)), V((0.33, 0.47, 0.36))
        add('body', piece(f'Haunch{s}', blob(hc, hs, 16, 10, flat=0.78), fur_col(0.0, 0.9), 0.06))
        for k, (dx, dy, dz, r_) in enumerate(((0.75, -0.35, 0.55, 0.05), (0.45, 0.1, 0.88, 0.04), (0.9, 0.15, 0.4, 0.035), (0.6, -0.6, 0.3, 0.03))):
            d = dirn(dx * s, dy, dz)   # night-sky specks in the fur
            q = hc + V((d.x * hs.x, d.y * hs.y, d.z * hs.z))
            nq = V((d.x / hs.x, d.y / hs.y, d.z / hs.z)).normalized()
            add('body', piece(f'Speck{s}{k}', star_bm(r_, 4, 0.35, 0.3), MOON_L if k % 2 else VIO_L, mat='GLW', flat=True))
            PARTS[-1].data.transform(facing(q + nq * 0.008, nq, 0.4 * k))
        fc = V((0.52 * s, -0.3, 0.07))
        add('body', piece(f'Foot{s}', blob(fc, (0.17, 0.25, 0.08), 12, 7, flat=0.7), lambda v: LAV_D.lerp(LAV, ss(0.02, 0.12, v.co.z)), 0.04))
        for k in (-1, 0, 1):
            add('body', piece(f'Toe{s}{k}', ell(fc + V((0.075 * k, -0.22, 0.04)), (0.055, 0.06, 0.05), 8, 5), LAV_L, 0.015))

    # chest tuft: soft lavender points between the front legs
    for k in (-1, 0, 1):
        p, n = body_front(0.9 - 0.04 * abs(k))
        bm = drop(V((0, 0, 0)), 0.11, 0.24 - 0.05 * abs(k), 0.7, up=False, seg=8, rings=5, k=1.2)
        bm.transform(T(V((0.11 * k, p.y + 0.03, p.z))) @ Matrix.Rotation(-0.25, 4, 'X') @ Matrix.Rotation(0.2 * k, 4, 'Y'))
        add('body', piece(f'Tuft{k}', bm, lambda v: LAV.lerp(LAV_L, ss(0.66, 0.86, v.co.z)), 0.025))

    # jewelled collar with a crescent pendant cradling a void gem
    CZ = 1.28
    bm, par = ering(V((0, C.y, CZ)), lambda a: (body_pt(a, CZ)[0] - V((0, C.y, CZ))).length + 0.01, 0.045, 0.065, 32, 5)
    add('body', piece('Collar', bm, lambda v: GOLD_L if math.sin(par[v][1]) > 0.5 else (GOLD_D if math.sin(par[v][1]) < -0.5 else GOLD), 0.03))
    for k, da in enumerate((-0.55, -0.28, 0.28, 0.55)):
        a = -math.pi / 2 + da
        p, n = body_pt(a, CZ)
        d = V((math.cos(a), math.sin(a), 0))
        add('body', piece(f'CGem{k}', ell(None, (0.04, 0.03, 0.05), 6, 4, Mx=facing(p + d * 0.06, d)), VIO_L, 0.012, mat='GLV'))
    p, n = body_front(1.1)
    PD = V((0, p.y - 0.07, 1.12))
    bm = crescent(0.13, 0.05, a0=-math.pi + 0.45, a1=-0.45, n=18, m=8)[0]
    bm.transform(T(PD) @ Matrix.Rotation(-0.35, 4, 'X'))
    add('body', piece('Pendant', bm, lambda v: GOLD_L if v.co.z > PD.z - 0.08 else GOLD, 0.02))
    add('body', piece('PGem', ell(None, (0.075, 0.06, 0.075), 12, 8, Mx=T(PD + V((0, -0.01, 0.0)))), lambda v: VIO_L if v.co.z > PD.z + 0.03 else VIO, 0.018, mat='GLV'))
    add('body', piece('PBail', ell(PD + V((0, 0.03, 0.12)), (0.03, 0.03, 0.05), 8, 6), GOLD, 0.012))

    # ============================================================== front legs (the right one licks)
    LEGS = {}
    for s, bone in ((-1, 'legL'), (1, 'legR')):
        S, A = V((0.25 * s, -0.36, 1.0)), V((0.26 * s, -0.6, 0.2))
        bm, al = tube([(S.lerp(A, k / 7), 0.17 - 0.05 * k / 7 + 0.012 * math.sin(math.pi * k / 7)) for k in range(8)], 12)
        objs = [piece(f'Leg{s}', bm, lambda v, al=al: LAV if al[v][0] > 0.84 else coat(FUR.lerp(FUR_L, 0.25), v.normal, False), 0.05)]
        PW = V((0.26 * s, -0.66, 0.1))
        objs.append(piece(f'Paw{s}', blob(PW, (0.16, 0.19, 0.11), 12, 8, flat=0.7), lambda v: LAV_D.lerp(LAV, ss(0.04, 0.16, v.co.z)), 0.04))
        for k in (-1, 0, 1):
            objs.append(piece(f'FToe{s}{k}', ell(PW + V((0.07 * k, -0.15, 0.05)), (0.05, 0.055, 0.05), 8, 5), LAV_L, 0.015))
        add(bone, *objs)
        LEGS[bone] = (S, PW)
        bones[bone] = (tuple(S), tuple(PW), None)

    # ============================================================== head
    H = V((0, -0.1, 1.9))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=36, v_segments=20, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        ck = 1 + 0.16 * max(0.0, 0.25 - z) * (1 - abs(z))   # puffy lower cheeks
        v.co = V((x * 0.86 * ck, y * 0.65, z * (0.6 if z > 0 else 0.54))) + H
    HEAD = BVHTree.FromBMesh(bm)

    def head_col(v):
        p, n = v.co, v.normal
        d = (p - H).normalized()
        if d.y < -0.55 and p.z < 1.64 and abs(p.x) < 0.34:
            return LAV
        return coat(FUR_D.lerp(FUR, ss(1.3, 2.4, p.z)), n)
    head_objs = {'head': [piece('Head', bm, head_col, 0.07)]}

    def surf(x, z):
        loc, nrm, *_ = HEAD.ray_cast(V((x, -10, z)), V((0, 1, 0)))
        assert loc, ('face miss', x, z)
        return loc, nrm

    def surf_dir(d):
        loc, nrm, *_ = HEAD.ray_cast(H + d * 4, -d)
        return loc, nrm

    face = head_objs['head']
    # --- eyes: almond, glowing gold iris, slit pupil glancing sideways, two shines, lazy lid with a winged liner
    EZ, EX, EW, EH = 2.0, 0.31, 0.215, 0.19
    EYES = {}
    for s, bone, lid in ((-1, 'eyeL', 0.12), (1, 'eyeR', 0.22)):
        p, n = surf(EX * s, EZ)
        Oc = p - n * 0.04
        Me = facing(Oc, n, spin=-0.2 * s)
        Mi = Me.inverted()
        S = V((EW, 0.08, EH))
        objs = [piece(f'Socket{s}', ell(None, S, 16, 10, Mx=Me, pinch=(0.35, 0)), INK, 0.02)]
        Si = V((EW * 0.86, 0.08, EH * 0.86))

        def iris_col(v, Si=Si, Mi=Mi):
            lp = Mi @ v.co
            r = math.hypot(lp.x / Si.x, lp.z / Si.z)
            c = V((1.0, 0.95, 0.55)).lerp(V((1.0, 0.62, 0.12)), ss(0.2, 0.85, r))
            return c.lerp(V((0.8, 0.36, 0.06)), ss(0.86, 0.98, r))
        objs.append(piece(f'Iris{s}', ell(None, Si, 16, 10, Mx=Me @ T((0, -0.012, 0)), pinch=(0.35, 0), cut=((0, -1, 0), 0.2)), iris_col, mat='GLG'))
        look = Me @ T((-0.045, -0.02, 0.0))   # a smug side-glance toward screen-left
        objs.append(piece(f'Pupil{s}', ell(None, V((EW * 0.15, 0.085, EH * 0.68)), 12, 10, Mx=look, pinch=(0, 0.75), cut=((0, -1, 0), 0.45)), INK))
        objs.append(piece(f'ShA{s}', ell(None, V((EW * 0.2, 0.03, EH * 0.24)), 10, 6, Mx=Me @ T((-0.35 * EW, -0.085, 0.3 * EH))), WHITE))
        objs.append(piece(f'ShB{s}', ell(None, V((EW * 0.09, 0.02, EH * 0.1)), 8, 5, Mx=Me @ T((0.32 * EW, -0.085, -0.32 * EH))), WHITE))
        lid_col = coat(FUR.lerp(FUR_L, 0.35), n)
        objs.append(piece(f'Lid{s}', ell(None, V((EW * 1.1, 0.12, EH * 1.14)), 16, 10, Mx=Me, pinch=(0.35, 0), cut=((0.18 * s, 0, 1), lid)), lid_col, 0.022))
        wing = drop(V((0, 0, 0)), 0.03, 0.13, 0.6, seg=8, rings=5, k=1.3)   # winged liner at the outer corner
        wing.transform(Me @ T((EW * 0.95, -0.02, EH * (lid + 0.1))) @ frame(V((1, 0, 0.55)), V((0, -1, 0))))
        objs.append(piece(f'Wing{s}', wing, INK))
        head_objs[bone] = objs
        EYES[bone] = (Oc, (Me.to_3x3() @ UPV).normalized(), Me)
        # X eyes for the die, built small inside the socket
        xs = []
        for k, (a_, b_) in enumerate((((-0.7, 0.7), (0.7, -0.7)), ((-0.7, -0.7), (0.7, 0.7)))):
            pa, pb = V((a_[0] * EW, -0.11, a_[1] * EH)), V((b_[0] * EW, -0.11, b_[1] * EH))
            bm, _ = tube([(pa.lerp(pb, j / 5), 0.04) for j in range(6)], 8)
            bm.transform(Me)
            xs.append(piece(f'X{s}{k}', bm, INK))
        for o in xs:
            o.data.transform(scale_about(Oc, SMALL))
        head_objs['x' + bone[-1]] = xs

    # brows: one cocked up, one low and flat (smug)
    for s, z0, arch, slope in ((-1, EZ + 0.29, 0.08, 0.0), (1, EZ + 0.22, 0.0, -0.05)):
        pts = []
        for k in range(9):
            u = k / 8
            q, qn = surf(s * (EX - 0.15 + 0.32 * u), z0 + arch * math.sin(math.pi * u) + slope * (1 - u))
            pts.append((q + qn * 0.025, 0.042 * math.sin(math.pi * (0.12 + 0.76 * u)) + 0.01))
        bm, _ = tube(pts, 7)
        face.append(piece(f'Brow{s}', bm, BROW, 0.016))

    # muzzle: two puffy whisker pads, a rounded-triangle nose, a lopsided open grin with fangs and a tongue
    for s in (-1, 1):
        q, qn = surf(0.105 * s, 1.69)
        Mp = facing(q + qn * 0.025, qn, spin=0.25 * s)
        face.append(piece(f'Pad{s}', ell(None, (0.135, 0.1, 0.105), 12, 8, Mx=Mp), lambda v, q=q: LAV_L if v.co.z > q.z + 0.03 else LAV, 0.03))
        for k, (dx, dz) in enumerate(((0.03, 0.035), (0.075, 0.0), (0.035, -0.035))):
            face.append(piece(f'Dot{s}{k}', ell(None, (0.013, 0.01, 0.013), 6, 4, Mx=Mp @ T((dx * s, -0.1, dz))), V((0.4, 0.3, 0.62))))
    q, qn = surf(0, 1.8)
    NOSE = q + qn * 0.055
    face.append(piece('Nose', ell(None, (0.085, 0.06, 0.058), 14, 8, Mx=facing(NOSE, qn), shape=lambda c: V((c.x * (0.62 + 0.42 * c.z), c.y, c.z))), lambda v: PINK if v.co.z > NOSE.z - 0.02 else PINK_D, 0.02))
    face.append(piece('NoseSh', ell(None, (0.025, 0.012, 0.014), 8, 5, Mx=facing(NOSE + qn * 0.055 + V((-0.025, 0, 0.022)), qn)), WHITE))
    MC, mn = surf(0.02, 1.6)
    face.append(piece('Mouth', ell(None, (0.2, 0.075, 0.13), 20, 12, Mx=facing(MC - mn * 0.02, mn, spin=-0.14), cut=((0, 0, -1), -0.08)),
                      lambda v: MOUTHC.lerp(V((0.5, 0.12, 0.36)), ss(MC.z - 0.04, MC.z - 0.13, v.co.z)), 0.02))
    for s in (-1, 1):   # fangs hang from under the pads, the right one a touch longer
        q, qn = surf(0.1 * s, 1.625)
        bm = drop(V((0, 0, 0)), 0.038, 0.11 + 0.025 * (s > 0), 0.6, up=False, seg=10, rings=6, k=1.25)
        bm.transform(T(q + qn * 0.055) @ Matrix.Rotation(-0.25, 4, 'X'))
        face.append(piece(f'Fang{s}', bm, lambda v, q=q: WHITE if v.co.z < q.z - 0.02 else LAV_L, 0.014))
    TP = MC - mn * 0.03 + V((0.01, 0, -0.05))
    TD = (mn + V((0, 0, -0.55))).normalized()
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=1)
    bm.transform(T(TP + TD * 0.05) @ frame(TD, UPV) @ Matrix.Diagonal((0.08, 0.035, 0.085, 1)))
    head_objs['tongue'] = [piece('Tongue', bm, lambda v: TONGUE.lerp(V((0.86, 0.32, 0.52)), ss(0.012, 0.0, abs(v.co.x - TP.x))), 0.015)]

    for s in (-1, 1):   # whiskers sweeping out past the cheeks
        for k, dz in enumerate((0.045, 0.0, -0.045)):
            q, qn = surf(0.19 * s, 1.69 + dz)
            a0 = q + qn * 0.03
            ctrl = [a0, a0 + V((0.25 * s, -0.08, dz * 1.5)), a0 + V((0.55 * s, -0.04, dz * 3 + 0.02)), a0 + V((0.68 * s, 0.05, dz * 4.5 - 0.04))]
            pts = [(q2, 0.017 * (1 - j / 8) + 0.006) for j, q2 in enumerate(bezier(ctrl, 9))]
            bm, _ = tube(pts, 5)
            face.append(piece(f'Whisk{s}{k}', bm, LAV, 0.01))
    for s in (-1, 1):   # blush
        q, qn = surf(0.5 * s, 1.8)
        face.append(piece(f'Blush{s}', ell(None, (0.1, 0.02, 0.05), 12, 8, Mx=facing(q - qn * 0.005, qn, -0.3 * s)), BLUSH))
    for s in (-1, 1):   # cheek fluff spikes
        for k, (el, L) in enumerate(((-0.42, 0.26), (-0.16, 0.3), (0.12, 0.22))):
            q, qn = surf_dir(dirn(s, -0.32, el))
            bm = drop(V((0, 0, 0)), 0.1, L, 0.6, seg=8, rings=6, k=1.25)
            bm.transform(T(q - qn * 0.04) @ frame(dirn(s, -0.1, el * 1.1 - 0.25), V((0, -1, 0))))
            face.append(piece(f'Fluff{s}{k}', bm, lambda v: coat(FUR.lerp(FUR_L, 0.3), v.normal), 0.035))
    # glowing crescent on the forehead and a twinkle beside it
    q, qn = surf(-0.02, 2.33)
    bm, _ = crescent(0.1, 0.05, n=18, m=8)
    bm.transform(facing(q - qn * 0.005, qn, spin=0.5))
    face.append(piece('Brand', bm, lambda v: MOON_L if v.co.z > q.z else MOON, mat='GLW'))
    q2, qn2 = surf(0.1, 2.38)
    face.append(piece('BrandStar', star_bm(0.045, 4, 0.35, 0.4), WHITE, mat='GLW', flat=True))
    face[-1].data.transform(facing(q2 + qn2 * 0.01, qn2))

    # --- ears: big triangles with violet-pink insides, lavender tufts and a glowing flame tip
    EARS = {}
    for s, bone in ((-1, 'earL'), (1, 'earR')):
        b, bn = surf_dir(dirn(0.6 * s, 0.06, 0.8))
        d = dirn(0.5 * s, 0.1, 0.86)
        Fm = T(b - d * 0.1) @ frame(d, V((0, -1, 0.15)))
        bm = drop(V((0, 0, 0)), 0.3, 0.6, 0.2, seg=14, rings=8, k=1.05)
        for v in bm.verts:
            v.co.y *= 0.42
        bm.transform(Fm)
        objs = [piece(f'Ear{s}', bm, lambda v: coat(FUR.lerp(FUR_L, 0.2), v.normal), 0.05)]
        bm = drop(V((0, 0, 0)), 0.19, 0.46, 0.1, seg=12, rings=6, k=1.05)
        for v in bm.verts:
            v.co.y *= 0.3
        bm.transform(Fm @ T((0, -0.08, 0.02)))
        Fi = Fm
        objs.append(piece(f'Inner{s}', bm, lambda v, Fi=Fi: PINK_D.lerp(PINK, ss(0.0, 0.3, (Fi.inverted() @ v.co).z)).lerp(VIO_L, ss(0.3, 0.5, (Fi.inverted() @ v.co).z)), 0.015))
        for k in (-1, 1):
            bm = drop(V((0, 0, 0)), 0.045, 0.2, 0.6, seg=8, rings=5, k=1.2)
            bm.transform(Fm @ T((0.06 * k, -0.11, 0.0)) @ frame(V((0.35 * k, -0.25, 1)), V((0, -1, 0))))
            objs.append(piece(f'ETuft{s}{k}', bm, LAV_L, 0.012))
        bm, hf = wisp_bm(0.06, 0.19, lean=0.05, wob=0.15, seg=10, rings=7)
        bm.transform(Fm @ T((0, 0, 0.54)) @ frame(V((0.25, 0, 1)), V((0, -1, 0))))
        objs.append(piece(f'ETip{s}', bm, wisp_col(hf, FUR_L), 0.015, glow=wisp_glow(hf, 0.45)))
        head_objs[bone] = objs
        EARS[bone] = (b - d * 0.05, d, Fm.to_3x3() @ V((0, -1, 0)), Fm.to_3x3() @ V((1, 0, 0)))

    # tip the whole head up toward the camera
    TILT = -0.27
    tilt_m = T(H) @ Matrix.Rotation(TILT, 4, 'X') @ T(-H)
    tilt3 = tilt_m.to_3x3()
    for bone, objs in head_objs.items():
        for o in objs:
            o.data.transform(tilt_m)
        add(bone, *objs)
    NECK = V((0, -0.05, 1.42))
    bones['head'] = (tuple(NECK), tuple(NECK + V((0, 0, 0.8))), None)
    for bone, (Oc, up, _) in EYES.items():
        Ot, ut = tilt_m @ Oc, (tilt3 @ up).normalized()
        EYES[bone] = (Ot, ut)
        bones[bone] = (tuple(Ot), tuple(Ot + ut * 0.2), None)
        bones['x' + bone[-1]] = (tuple(Ot), tuple(Ot + ut * 0.2), None)
    for bone, (eb, d, fr, sd) in EARS.items():
        EARS[bone] = (tilt_m @ eb, tilt3 @ d, tilt3 @ fr, tilt3 @ sd)
        bones[bone] = (tuple(EARS[bone][0]), tuple(EARS[bone][0] + EARS[bone][1] * 0.4), None)
    TPt, TDt = tilt_m @ TP, (tilt3 @ TD).normalized()
    bones['tongue'] = (tuple(TPt), tuple(TPt + TDt * 0.15), None)
    Ht = H

    # ============================================================== ruff of shadow-flame wisps around the neck
    WISPS = []
    NW = 14
    for i in range(NW):
        a = math.radians(-40 + 260 * i / (NW - 1))   # over the shoulders and round the back; the chest stays clear
        hd = V((math.cos(a), math.sin(a), 0))
        zb = 1.2
        b = body_pt(a, zb)[0] - hd * 0.06
        elev = 0.22 + 0.4 * max(0.0, math.sin(a))
        d = (hd + V((0, 0, elev))).normalized()
        L = 0.58 + 0.1 * max(0.0, math.sin(a)) + 0.1 * (i % 2)
        bm, hf = wisp_bm(0.155, L, lean=0.18, wob=0.16)
        bm.transform(T(b) @ frame(d, V((0, 0, -1))))
        add(f'w{i}', piece(f'Wisp{i}', bm, wisp_col(hf), 0.035, glow=wisp_glow(hf)))
        WISPS.append((b, d))
        bones[f'w{i}'] = (tuple(b), tuple(b + d * 0.3), None)

    # ============================================================== tail: sweeps out along the ground, rises, hooks over
    ctrl1 = [V((-0.15, 0.4, 0.25)), V((-1.0, 0.85, 0.1)), V((-1.38, 0.55, 0.8)), V((-1.15, 0.45, 1.42))]
    ctrl2 = [V((-1.15, 0.45, 1.42)), V((-0.96, 0.4, 1.9)), V((-1.25, 0.34, 2.2)), V((-1.45, 0.3, 1.98))]
    TPTS = bezier(ctrl1, 26) + bezier(ctrl2, 16)[1:]
    NT = len(TPTS)
    bm, al = tube([(q, 0.135 - 0.06 * j / (NT - 1)) for j, q in enumerate(TPTS)], 10)

    def tail_col(v):
        u = al[v][0]
        if 0.7 < u < 0.93 and int(u * 40) % 3 == 0:
            return VIO.lerp(RIM, 0.4)
        return coat(FUR.lerp(FUR_L, 0.2 * u), v.normal)
    tail = piece('Tail', bm, tail_col, 0.045)
    TEND = TPTS[-1]
    TDIR = (TPTS[-1] - TPTS[-3]).normalized()
    bm, _ = ering(V((0, 0, 0)), lambda a: 0.075, 0.03, 0.04, 16, 5)
    bm.transform(T(TEND - TDIR * 0.02) @ align(TDIR))
    cuff = piece('Cuff', bm, GOLD, 0.015)
    OB = TEND + TDIR * 0.17
    orb = [piece('Orb', ell(OB, (0.14, 0.14, 0.14), 16, 10), lambda v: VOID_E.lerp(VOIDC, ss(-0.2, 0.6, (v.co - OB).normalized().dot(CAM))) if (v.co - OB).normalized().dot(HI) < 0.75 else VIO_L, 0.025)]
    bm = torus(0.21, 0.022, 24, 5)
    bm.transform(T(OB) @ Euler((0.9, 0.4, 0)).to_matrix().to_4x4())
    orb.append(piece('OrbRing', bm, VIO_L, 0.012, mat='GLV'))
    orb.append(piece('OrbStar', star_bm(0.07, 4, 0.35, 0.35), WHITE, mat='GLW', flat=True))
    orb[-1].data.transform(facing(OB + dirn(0.6, -0.6, 0.6) * 0.17, CAM))
    i1, i2 = NT // 3, 2 * NT // 3
    tw = {}
    for v in tail.data.vertices:
        j = min(range(NT), key=lambda k: (TPTS[k] - v.co).length_squared)
        w2, w3 = ss(i1 - 3, i1 + 3, j), ss(i2 - 3, i2 + 3, j)
        tw[v.index] = (1 - w2, w2 - w3, w3)
    for k, bn in enumerate(('tail1', 'tail2', 'tail3')):
        g = tail.vertex_groups.new(name=bn)
        for vi, w in tw.items():
            if w[k] > 0:
                g.add([vi], w[k], 'REPLACE')
    PARTS.append(tail)
    add('tail3', cuff, *orb)
    for k, (j, r_) in enumerate(((5, 0.04), (8, 0.03), (18, 0.045), (22, 0.03))):   # specks on the camera side
        tg = (TPTS[j + 1] - TPTS[j - 1]).normalized()
        nq = (CAM - tg * CAM.dot(tg)).normalized()
        q = TPTS[j] + nq * (0.135 - 0.06 * j / (NT - 1) + 0.008)
        add('tail1' if j < i1 - 3 else 'tail2', piece(f'TSpeck{k}', star_bm(r_, 4, 0.35, 0.3), MOON_L if k % 2 else VIO_L, mat='GLW', flat=True))
        PARTS[-1].data.transform(facing(q, nq, 0.5 * k))
    TP0, TP1, TP2 = TPTS[0], TPTS[i1], TPTS[i2]
    bones['tail1'] = (tuple(TP0), tuple(TP1), None)
    bones['tail2'] = (tuple(TP1), tuple(TP2), None)
    bones['tail3'] = (tuple(TP2), tuple(TEND), None)

    # ============================================================== eclipse halo behind the head
    HC, NH = V((0, 0.7, 2.02)), dirn(0, -0.78, 0.62)
    HM = T(HC) @ align(NH)
    halo = [piece('Disc', ell(None, (0.6, 0.6, 0.05), 24, 8, Mx=HM),
                  lambda v: VOIDC.lerp(VOID_E, ss(0.3, 0.6, (v.co - HC).length)), 0.025)]
    bm = torus(0.64, 0.065, 48, 6)
    bm.transform(HM)
    halo.append(piece('Corona', bm, lambda v: GOLD_L.lerp(GOLD, ss(0.6, 0.7, (v.co - HC).length)), 0.02, mat='GLG'))
    for k in range(12):   # swirling flame rays
        a = k / 12 * TAU
        bm = drop(V((0, 0, 0)), 0.075, 0.22, 0.5, seg=8, rings=5, lean=(0.09, 0), wob=0.08, k=1.15)
        for v in bm.verts:
            v.co.y *= 0.45
        bm.transform(HM @ Matrix.Rotation(a, 4, 'Z') @ T((0.66, 0, 0)) @ frame(V((1, 0, 0)), V((0, 0, -1))))
        halo.append(piece(f'Ray{k}', bm, lambda v: VIO_G.lerp(VIO_L, ss(0.75, 0.95, (v.co - HC).length)), 0.018, mat='GLV'))
    add('halo', *halo)
    HS = HM @ V((math.cos(0.8) * 0.66, math.sin(0.8) * 0.66, 0.06))   # the "diamond ring" sparkle
    sp = [piece('SparkA', star_bm(0.16, 4, 0.28, 0.3), WHITE, mat='GLW', flat=True), piece('SparkB', star_bm(0.08, 4, 0.3, 0.3), WHITE, mat='GLW', flat=True)]
    sp[0].data.transform(facing(HS, CAM))
    sp[1].data.transform(facing(HS, CAM) @ Matrix.Rotation(math.pi / 4, 4, 'Y'))
    add('spark', *sp)
    bones['halo'] = (tuple(HC), tuple(HC + NH * 0.5), None)
    bones['spark'] = (tuple(HS), tuple(HS + CAM * 0.2), None)

    # ============================================================== orbit: crescent moons and shadow wisps
    OC = V((0, 0.15, 1.3))
    ROT_O = Euler((0.22, -0.1, 0)).to_matrix().to_4x4()
    orbit = []
    for k in range(6):
        a = k / 6 * TAU + 0.3
        q = V((math.cos(a) * 1.5, math.sin(a) * 1.5, 0))
        if k % 2 == 0:
            bm, al = crescent(0.16, 0.085, n=14, m=8)
            bm.transform(T(q) @ V((math.cos(a), math.sin(a), 0)).to_track_quat('-Y', 'Z').to_matrix().to_4x4() @ Matrix.Rotation(0.5, 4, 'Y'))
            orbit.append(piece(f'Moon{k}', bm, lambda v, al=al: MOON_L.lerp(GOLD, ss(0.3, 0.0, min(al[v][0], 1 - al[v][0]))), 0.02, mat='GLG'))
        else:
            bm, hf = wisp_bm(0.085, 0.3, lean=0.08, wob=0.15, seg=10, rings=7)
            bm.transform(T(q + V((0, 0, -0.08))))
            orbit.append(piece(f'OWisp{k}', bm, wisp_col(hf), 0.02, glow=wisp_glow(hf, 0.5)))
    for o in orbit:
        o.data.transform(T(OC) @ ROT_O)
    add('orbit', *orbit)
    NO = (ROT_O.to_3x3() @ UPV).normalized()
    bones['orbit'] = (tuple(OC), tuple(OC + NO * 0.5), None)

    # ============================================================== shadow pool on the ground with a glowing rim
    pr = lambda a: 1 + 0.05 * math.sin(5 * a) + 0.035 * math.sin(9 * a + 1)
    PRX, PRY, PY = 1.08, 0.94, 0.05
    bm = bmesh.new()
    rings_ = []
    for j in range(1, 5):
        rings_.append([bm.verts.new(V((math.cos(i / 48 * TAU) * PRX * pr(i / 48 * TAU) * j / 4, PY + math.sin(i / 48 * TAU) * PRY * pr(i / 48 * TAU) * j / 4, 0.012))) for i in range(48)])
    cv = bm.verts.new(V((0, PY, 0.012)))
    for i in range(48):
        bm.faces.new((cv, rings_[0][i], rings_[0][(i + 1) % 48]))
    for ra, rb in zip(rings_, rings_[1:]):
        for i in range(48):
            bm.faces.new((ra[i], rb[i], rb[(i + 1) % 48], ra[(i + 1) % 48]))
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    if bm.faces[0].normal.z < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    pool = [piece('Pool', bm, lambda v: V((0.07, 0.035, 0.16)).lerp(V((0.24, 0.12, 0.46)), ss(0.55, 1.0, math.hypot(v.co.x / PRX, (v.co.y - PY) / PRY)))
                  .lerp(V((0.3, 0.16, 0.56)), 0.5 * ss(0.3, 0.6, noise.noise(v.co * 2.2 + V((3.1, 1.7, 0.4))))), flat=True)]
    bm, par = ering(V((0, PY, 0.02)), lambda a: math.hypot(math.cos(a) * PRX * pr(a), math.sin(a) * PRY * pr(a)), 0.035, 0.022, 64, 4)
    pool.append(piece('PoolRim', bm, VIO_G, 0.015, mat='GLV'))
    add('pool', *pool)
    bones['pool'] = ((0, PY, 0.0), (0, PY, 0.5), None)

    # ============================================================== die-only pieces: dizzy stars and a smoke puff
    DZ = tilt_m @ (H + V((0, 0, 0.88)))
    diz = []
    for k in range(4):
        a = k / 4 * TAU
        q = DZ + V((math.cos(a) * 0.36, math.sin(a) * 0.36, 0.05 * math.sin(2 * a)))
        for spin in (0.0, math.pi / 2):
            o = piece(f'Dizzy{k}{spin}', star_bm(0.1, 5, 0.45, 0.35), MOON_L if k % 2 else GOLD_L, mat='GLW', flat=True)
            o.data.transform(T(q) @ Matrix.Rotation(spin + a, 4, 'Z'))
            diz.append(o)
    for o in diz:
        o.data.transform(scale_about(Ht, SMALL))
    add('dizzy', *diz)
    bones['dizzy'] = (tuple(DZ), tuple(DZ + UPV * 0.3), None)
    SCc = V((0.95, -0.15, 0.3))
    puffs = []
    rnd = random.Random(7)
    for k in range(8):
        a = k / 8 * TAU
        q = SCc + V((math.cos(a) * 0.55, math.sin(a) * 0.45, 0.12 * rnd.uniform(-1, 1) + 0.1 * (k % 2)))
        s_ = rnd.uniform(0.24, 0.36)
        puffs.append(piece(f'Puff{k}', ell(q, (s_, s_, s_ * 0.85), 10, 6), lambda v, q=q: SMOKE.lerp(SMOKE_L, ss(q.z - 0.1, q.z + 0.25, v.co.z)), 0.03))
    puffs.append(piece('PuffC', ell(SCc + V((0, 0, 0.25)), (0.42, 0.42, 0.36), 12, 8), lambda v: SMOKE.lerp(SMOKE_L, ss(0.3, 0.8, v.co.z)), 0.03))
    SMK = V((0.2, 0.05, 0.6))   # shrunk into the body
    for o in puffs:
        o.data.transform(scale_about(SMK, SMALL))
    add('smoke', *puffs)
    bones['smoke'] = (tuple(SMK), tuple(SMK + UPV * 0.3), None)

    BP = V((0, 0, 0.05))
    bones['body'] = (tuple(BP), (0, 0, 1.2), None)

    mesh = toon.join(PARTS, 'EclipsePanther')
    nt = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
    zs = [v.co.z for v in mesh.data.vertices]
    xs_ = [v.co.x for v in mesh.data.vertices]
    print('TRIS', nt, 'HEIGHT', round(min(zs), 3), round(max(zs), 3), 'WIDTH', round(min(xs_), 3), round(max(xs_), 3))
    assert nt < 40000, nt
    r = toon.rig('EclipsePanther', bones, [(mesh, {})])

    # ============================================================== animation (world-space deltas on unparented bones)
    SR, PR = LEGS['legR']
    SL, PL = LEGS['legL']
    LDR, LDL = (PR - SR).normalized(), (PL - SR).normalized()

    def wisps(Dbr, w, flare=1.0, out=None):
        k = {}
        for i, (b, d) in enumerate(WISPS):
            ax = d.cross(UPV).normalized()
            st = 1 + 0.13 * math.sin(3 * w + i * 1.7)
            g = out(i) if out else 1.0
            k[f'w{i}'] = Dbr @ rot_axis(b, ax, 0.12 * math.sin(2 * w + i * 0.9)) @ scale_axis(b, d, max(0.02, st * flare * g), max(0.02, (1 - 0.04 * math.sin(3 * w + i * 1.7)) * g))
        return k

    def halo_d(Dbr, w):
        return Dbr @ T(NH.cross(V((1, 0, 0))).normalized() * -0.04 * math.sin(w)) @ rot_axis(HC, NH, TAU / 12 * w / TAU)

    def flick(t, t0, tau=0.05):
        if t < t0:
            return 0.0
        return math.sin(TAU * 3 * (t - t0)) * math.exp(-(t - t0) / tau) * (1 - ss(0.88, 0.98, t))

    # ---- idle: breathe, tail swish, ear flicks, wisps flicker, a lazy paw lick with the eyes shut
    def idle(f):
        t = f / 48
        w = TAU * t
        b = 0.018 * math.sin(2 * w)
        sway = 0.03 * math.sin(w)
        Db = rot_about(BP, (0, 0, sway)) @ scale_axis(BP, UPV, 1 + b, 1 - 0.5 * b)
        Dbr = rot_about(BP, (0, 0, sway)) @ T((0, 0, b * 1.3))
        raise_ = ss(0.2, 0.38, t) * (1 - ss(0.74, 0.92, t))
        lk = bump(0.4, 0.54, t) + bump(0.55, 0.69, t)
        Dhd = Dbr @ rot_about(NECK, (0.03 * math.sin(w + 1.0) + 0.03 * raise_ + 0.05 * lk, 0.04 * math.sin(w + 0.4) - 0.06 * raise_, 0.05 * math.sin(w - 0.5) + 0.16 * raise_))
        shut = ss(0.36, 0.42, t) * (1 - ss(0.72, 0.78, t))
        out = {'body': Db, 'head': Dhd, 'pool': scale_axis(V((0, PY, 0)), UPV, 1, 1 + 0.02 * math.sin(2 * w))}
        for bone, (Oc, up) in EYES.items():
            out[bone] = Dhd @ scale_axis(Oc, up, 1 - 0.9 * shut)
            out['x' + bone[-1]] = Dhd
        el, ed, efr, esd = EARS['earL']
        out['earL'] = Dhd @ rot_axis(el, efr, 0.35 * flick(t, 0.1)) @ rot_axis(el, esd, -0.18 * raise_)
        er, ed2, efr2, esd2 = EARS['earR']
        out['earR'] = Dhd @ rot_axis(er, efr2, -0.35 * flick(t, 0.8, 0.04)) @ rot_axis(er, esd2, -0.18 * raise_)
        out['tongue'] = Dhd @ rot_axis(TPt, V((1, 0, 0)), -0.7 * ss(0.38, 0.42, t) * (1 - ss(0.68, 0.72, t))) @ scale_axis(TPt, TDt, 1 + 1.3 * lk, 1 + 0.15 * lk)
        out['legR'] = Dbr @ rot_about(SR, (-2.15 * raise_ + 0.08 * lk, 0, 0.08 * raise_)) @ scale_axis(SR, LDR, 1 - 0.1 * raise_)
        out['legL'] = Dbr @ rot_about(SL, (0.03 * math.sin(w), 0, 0))
        out.update(wisps(Dbr, w))
        out['tail1'] = Db @ rot_about(TP0, (0, 0.04 * math.sin(w), 0.14 * math.sin(w)))
        out['tail2'] = out['tail1'] @ rot_about(TP1, (0.06 * math.sin(w - 0.8), 0, 0.16 * math.sin(w - 0.8)))
        out['tail3'] = out['tail2'] @ rot_about(TP2, (0.1 * math.sin(w - 1.6), 0.08 * math.sin(w - 1.6), 0.24 * math.sin(w - 1.6)))
        out['halo'] = halo_d(Dbr, w)
        out['spark'] = Dbr @ T(NH.cross(V((1, 0, 0))).normalized() * -0.04 * math.sin(w)) @ rot_axis(HS, CAM, TAU / 4 * t) @ scale_about(HS, 0.75 + 0.35 * (0.5 + 0.5 * math.sin(2 * w)))
        out['orbit'] = T((0, 0, 0.05 * math.sin(w + 0.7))) @ rot_axis(OC, NO, TAU / 3 * t)
        out['dizzy'] = Dhd
        out['smoke'] = I4
        return out
    key_action(r, 'idle', range(0, 49), idle)

    # ---- die: startle, halo knocked off and clanging down like a coin, dizzy X eyes, flames out, flop, smoke
    ND = 36
    PIV = V((0.88, 0.05, 0.0))
    LP = V((-1.2, -0.95, 0.0))
    q_flat = NH.rotation_difference(UPV)

    def die(f):
        p = f / ND
        jump = 0.28 * bump(0, 0.2, p)
        st = 1 + 0.12 * bump(0, 0.16, p)
        qd = clamp01((p - 0.15) / 0.4)
        sway = 0.14 * math.sin(TAU * 2 * qd) * bump(0.15, 0.55, p)
        fall = 1.5 * ein(0.5, 0.72, p) - 0.1 * bump(0.72, 0.84, p)
        R = rot_about(PIV, (0, fall, 0)) @ rot_about(BP, (0, sway, 0)) @ T((0, 0, jump))
        Db = R @ scale_axis(BP, UPV, st, 1 - 0.05 * (st - 1) / 0.12)
        Dbr = R @ T((0, 0, (st - 1) * 1.3))
        wob = bump(0.15, 0.6, p)
        Dhd = Dbr @ rot_about(NECK, (-0.18 * bump(0, 0.18, p) + 0.12 * wob * math.cos(TAU * 2.5 * p), 0.15 * wob * math.sin(TAU * 2.5 * p), 0.1 * wob * math.sin(TAU * 2.5 * p + 1)))
        out = {'body': Db, 'head': Dhd, 'pool': scale_axis(V((0, PY, 0)), UPV, 1, 1 - 0.25 * ss(0.6, 1.0, p))}
        wide = 1 + 0.3 * bump(0, 0.24, p)
        gone = 1 - 0.97 * ss(0.16, 0.22, p)
        for bone, (Oc, up) in EYES.items():
            out[bone] = Dhd @ scale_axis(Oc, up, wide * gone, wide)
            out['x' + bone[-1]] = Dhd @ scale_about(Oc, max(0.001, ss(0.18, 0.26, p) / SMALL))
        for bone, sgn in (('earL', -1), ('earR', 1)):
            eb, ed, efr, esd = EARS[bone]
            out[bone] = Dhd @ rot_axis(eb, efr, sgn * (0.25 * bump(0, 0.2, p) - 0.45 * ss(0.5, 0.8, p))) @ rot_axis(eb, esd, -0.3 * ss(0.2, 0.5, p))
        blep = ss(0.74, 0.86, p)
        out['tongue'] = Dhd @ rot_axis(TPt, V((1, 0, 0)), 0.25 * blep) @ scale_axis(TPt, TDt, 1 + 1.1 * blep, 1 + 0.1 * blep)
        fl = bump(0.5, 0.95, p)
        out['legR'] = Dbr @ rot_about(SR, (-0.9 * bump(0, 0.2, p) - 0.6 * fl * (0.6 + 0.4 * math.sin(TAU * 3 * p)), 0, -0.3 * fl))
        out['legL'] = Dbr @ rot_about(SL, (-0.7 * bump(0, 0.2, p) - 0.7 * fl * (0.6 + 0.4 * math.sin(TAU * 3 * p + 1.5)), 0, 0.2 * fl))
        out.update(wisps(Dbr, TAU * p * 2, flare=1 + 0.45 * bump(0, 0.2, p), out=lambda i: 1 - ss(0.42 + 0.012 * i, 0.58 + 0.012 * i, p)))
        out['tail1'] = Db @ rot_about(TP0, (0, 0, -0.3 * bump(0, 0.25, p) + 0.35 * ss(0.5, 0.8, p)))
        out['tail2'] = out['tail1'] @ rot_about(TP1, (-0.35 * bump(0, 0.25, p) + 0.3 * ss(0.55, 0.85, p), 0, 0.2 * ss(0.55, 0.85, p)))
        out['tail3'] = out['tail2'] @ rot_about(TP2, (-0.4 * bump(0, 0.25, p) + 0.5 * ss(0.6, 0.9, p) - 0.15 * bump(0.85, 1.0, p), 0, 0.3 * ss(0.6, 0.9, p)))
        # halo: knocked up, tumbles down to the front-left, bounces with a clang, wobbles flat like a spun coin
        if p < 0.42:
            u = ss(0.08, 0.42, p)
            pos = HC.lerp(LP + V((0, 0, 0.05)), u) + V((0, 0, 0.6 * 4 * u * (1 - u) + 0.12 * bump(0, 0.1, p)))
            qrot = Quaternion(dirn(1, -1, 0), TAU * u) @ Quaternion().slerp(q_flat, u)
        else:
            al_ = 0.32 * (1 - ss(0.42, 1.0, p)) * (0.6 + 0.4 * bump(0.42, 0.5, p))
            ph = TAU * 3.5 * (p - 0.42) ** 0.8
            n_ = V((math.sin(al_) * math.cos(ph), math.sin(al_) * math.sin(ph), math.cos(al_)))
            pos = LP + V((0, 0, 0.05 + 0.66 * math.sin(al_) + 0.22 * bump(0.42, 0.52, p)))
            qrot = UPV.rotation_difference(n_) @ q_flat
        out['halo'] = T(pos) @ qrot.to_matrix().to_4x4() @ T(-HC)
        out['spark'] = out['halo'] @ scale_about(HS, max(0.001, 1 - ss(0.02, 0.14, p)))
        out['orbit'] = rot_axis(OC, NO, 5 * ss(0.0, 0.5, p) ** 2) @ scale_about(OC, max(0.001, 1 - ss(0.12, 0.5, p)))
        out['dizzy'] = Dhd @ rot_axis(DZ, (tilt3 @ UPV), TAU * 1.5 * p) @ scale_about(Ht, max(0.001, ss(0.18, 0.3, p) / SMALL))
        out['smoke'] = scale_about(SMK, max(0.001, ss(0.66, 0.78, p) * (1 + 0.15 * ss(0.78, 0.9, p)) * (1 - ss(0.84, 1.0, p)) / SMALL))
        return out
    key_action(r, 'die', range(0, ND + 1), die)

    print('TRIS', tris())
    toon.export(r, 'boss-panther')


if __name__ == '__main__':
    build()
