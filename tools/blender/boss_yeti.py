# Yeti King, the ice boss (map boss rungs 10-12). A huge, round, shaggy, friendly-grumpy yeti king: layered fur
# shingles from white tips to icy-blue roots, a blue face with rosy cheeks, bushy frosty brows, half-lidded grumpy eyes
# and a buck-toothed grin, a berry knitted scarf with a gold snowflake brooch, an icicle crown with glowing crystals,
# a snowball in one palm and a frozen fish for a club over the other shoulder.
# Presence: snowflakes and ice shards orbiting, a frost patch with ice crystals and snow lumps round the feet, a frosty
# breath puff. Idle: belly breathing, fish-club bounces on the shoulder, snowball toss, brow grump, sniff, blink.
# Die: "ah... ah... CHOO!", the crown pops off and rolls away, fish and snowball drop, he topples back into a snow heap.
# Exports field3d/assets/bosses/boss-yeti.glb.  Run: blender --background --python tools/blender/boss_yeti.py
import sys, os, math, random, bisect, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import drop, lerp3
from elem_bosses import blob, tube, torus, smooth
from mathutils import Vector as V, Matrix, Euler, Quaternion
from mathutils.bvhtree import BVHTree

TAU = math.tau
I4 = Matrix.Identity(4)
M = {}

# palette (vertex colours)
FUR_W, FUR, FUR_B, FUR_D = V((0.98, 0.99, 1.0)), V((0.85, 0.92, 1.0)), V((0.6, 0.73, 0.97)), V((0.42, 0.54, 0.88))
SKIN_L, SKIN, SKIN_D = V((0.62, 0.8, 1.0)), V((0.4, 0.62, 0.96)), V((0.24, 0.4, 0.82))
NAVY, CHEEK, TONGUE = V((0.12, 0.15, 0.42)), V((1.0, 0.5, 0.64)), V((1.0, 0.48, 0.6))
BERRY, BERRY_L, BERRY_D = V((0.74, 0.12, 0.4)), V((0.95, 0.32, 0.56)), V((0.44, 0.04, 0.24))
GOLD, GOLD_L, GOLD_D = V((1.0, 0.78, 0.24)), V((1.0, 0.94, 0.6)), V((0.8, 0.5, 0.1))
ICE_L, ICE, ICE_D = V((0.86, 0.98, 1.0)), V((0.55, 0.88, 1.0)), V((0.28, 0.6, 0.95))
FISH, FISH_L, FISH_D = V((1.0, 0.55, 0.36)), V((1.0, 0.88, 0.72)), V((0.86, 0.3, 0.3))
AMBER, AMBER_D = V((1.0, 0.8, 0.26)), V((0.66, 0.3, 0.06))
SNOW, SNOW_B, WHITE = V((0.97, 0.99, 1.0)), V((0.72, 0.83, 0.99)), V((1, 1, 1))


# ------------------------------------------------------------------ small helpers
def clamp01(x):
    return max(0.0, min(1.0, x))


def ss(a, b, x):
    return smooth(a, b, x)


def ein(a, b, x):
    return clamp01((x - a) / (b - a)) ** 2


def bump(a, b, x):
    return math.sin(math.pi * clamp01((x - a) / (b - a)))


def T(v):
    return Matrix.Translation(V(v))


def rot_about(p, e):
    return T(p) @ Euler(e).to_matrix().to_4x4() @ T(-V(p))


def scale_about(p, s):
    return T(p) @ Matrix.Diagonal(V((*s, 1))) @ T(-V(p))


def align(d, up=V((0, 0, 1))):
    return up.rotation_difference(d.normalized()).to_matrix().to_4x4()


def basis(x, y, z):
    return Matrix((x, y, z)).transposed().to_4x4()


def mk(name, bm, mat='GOO', col=None, hull=0.0, flat=False):
    if col is not None:
        toon.paint(bm, col if callable(col) else (lambda v, c=V(col): c))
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
    m = I4
    if d is not None:
        q = d.normalized().to_track_quat('-Y', 'Z') if face else d.normalized().to_track_quat('Z', 'Y')
        m = q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'Y' if face else 'Z')
    bm.transform(Matrix.Translation(p) @ m)
    return bm


def rbox(E, rr, cuts=3):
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


def band(pts, w, th):
    """A flat strap through surface points [(p, normal)]: 2w wide, 2th thick."""
    bm, rings, N = bmesh.new(), [], len(pts)
    for i, (p, n) in enumerate(pts):
        a, b = pts[max(i - 1, 0)][0], pts[min(i + 1, N - 1)][0]
        t = (b - a).normalized(); sd = t.cross(n).normalized(); nn = sd.cross(t)
        rings.append([bm.verts.new(p + sd * w * x + nn * th * y) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for a, b in zip(rings, rings[1:]):
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def merge(*bms):
    out = bmesh.new()
    for b in bms:
        me = bpy.data.meshes.new('tmp'); b.to_mesh(me); out.from_mesh(me); bpy.data.meshes.remove(me)
    return out


def caster(*bms):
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
    out, n = [], V((0, 0, 1))
    for i in range(len(pts)):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        if abs(n.dot(t)) > 0.95:
            n = V((1, 0, 0)) if abs(t.x) < 0.9 else V((0, 1, 0))
        n = (n - t * n.dot(t)).normalized()
        out.append((t, n, t.cross(n)))
    return out


def ering(c, rad, w, h, segU=40, segV=8, bump_=None):
    """A ring round a vertical axis: radius rad(a), tube section w (out) by h (up). Returns bm, {vert: (a, b)}."""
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


def ell_r(rx, ry):
    return lambda a: rx * ry / math.hypot(ry * math.cos(a), rx * math.sin(a))


def crystal(base, d, L, r, seg=6):
    """A hexagonal ice shard: a bipyramid along d, its lower tip buried at base."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=2, radius=1)
    bm.transform(T(base + d.normalized() * L * 0.4) @ align(d) @ Matrix.Diagonal(V((r, r, L / 2, 1))))
    return bm


def ice_col(z0, z1):
    return lambda v: ICE_D.lerp(ICE, ss(z0, z0 + (z1 - z0) * 0.4, v.co.z)).lerp(ICE_L, ss(z0 + (z1 - z0) * 0.55, z1, v.co.z))


def tuft(base, d, n, r, h, cols, flat=0.55, seg=7, rings=5, wob=0.06):
    """A fur tuft lying on a surface: a squashed teardrop pointing along d, its flat back against normal n."""
    bm = drop(V((0, 0, 0)), r, h, 0.6, seg=seg, rings=rings, wob=wob, k=1.3)
    toon.paint(bm, lambda v: lerp3(cols, v.co.z / h))
    for v in bm.verts:
        v.co.y *= flat
    z = d.normalized(); y = -(n - z * n.dot(z)).normalized()
    bm.transform(T(base) @ basis(y.cross(z), y, z))
    return bm


TIP = (1.0, 0.45, 0.0, 0.45)


def skirts(surf, bands, k, A, ext, seed, col, closed=True, a0=0.0, a1=TAU, J=2, fold=0.05):
    """Shingled fur: overlapping rows of tufts. surf(u, a) -> (point, outward unit). Each band runs from u0 (its root,
    tucked under the band above) to u1, where a zig-zag of tuft tips hangs on by ext and the edge folds under."""
    rnd = random.Random(seed)
    bm, nrm, cols = bmesh.new(), {}, {}
    N = 4 * k
    ncol = N if closed else N + 1
    for bi, (u0, u1) in enumerate(bands):
        amp = [rnd.uniform(0.45, 1.45) for _ in range(k + 1)]
        jit = [rnd.uniform(-1, 1) * (u1 - u0) * 0.12 for _ in range(k + 1)]
        sh = rnd.randrange(4)
        rows = []
        for j in range(J + 2):
            row = []
            for i in range(ncol):
                a = a0 + (a1 - a0) * i / N
                q = i + sh
                ti = ((q + 1) // 4) % (k if closed else k + 1)
                tip = TIP[q % 4] * amp[ti]
                if j <= J:
                    t = j / J
                    u = u0 + (u1 - u0 + jit[ti]) * t + ext * tip * t * t
                    push = A * t ** 1.3 * (1 + 0.6 * tip * t * t)
                else:
                    t = 1.0
                    u = u1 + jit[ti] + ext * tip - fold
                    push = A * 0.35
                p, n = surf(u, a)
                v = bm.verts.new(p + n * push)
                nrm[v] = n
                cols[v] = col(v.co, bi, t, tip, j > J)
                row.append(v)
            rows.append(row)
        for r0, r1 in zip(rows, rows[1:]):
            for i in range(N):
                i2 = (i + 1) % ncol if closed else i + 1
                bm.faces.new((r0[i], r1[i], r1[i2], r0[i2]))
    bm.normal_update()
    if sum(f.normal.dot(sum((nrm[v] for v in f.verts), V())) for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    toon.paint(bm, lambda v: cols[v])
    return bm


def sph_map(surf, seg, rings, inset=0.0):
    """A UV sphere moved onto surf(u, a)."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        p, n = surf(math.acos(max(-1.0, min(1.0, z))), math.atan2(y, x))
        v.co = p - n * inset
    return bm


def path_surf(pts, r_fn, n=8):
    """A tube surface along a smooth path: surf(u along 0..1, a around) -> (point, outward)."""
    cl = catmull(pts, n)
    fr = frames(cl)
    L = [0.0]
    for a, b in zip(cl, cl[1:]):
        L.append(L[-1] + (b - a).length)
    us = [l / L[-1] for l in L]
    def surf(u, a):
        if u <= 0:
            t, nn, bb = fr[0]; c = cl[0] + t * u * L[-1]
        elif u >= 1:
            t, nn, bb = fr[-1]; c = cl[-1] + t * (u - 1) * L[-1]
        else:
            i = max(0, min(len(us) - 2, bisect.bisect_right(us, u) - 1))
            c = cl[i].lerp(cl[i + 1], (u - us[i]) / (us[i + 1] - us[i])); t, nn, bb = fr[i]
        d = nn * math.cos(a) + bb * math.sin(a)
        return c + d * r_fn(u), d
    return surf, cl


def flake(c, n, size, spin):
    """A six-armed snowflake, flat, facing n."""
    parts = []
    def diamond(p, ang, L, w):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=4, v_segments=2, radius=1)
        bm.transform(T(p) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Diagonal(V((L / 2, w, 0.012, 1))) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        return bm
    for k in range(6):
        a = k / 6 * TAU
        d = V((math.cos(a), math.sin(a), 0))
        parts.append(diamond(d * size * 0.5, a, size, 0.03))
        for s in (-1, 1):
            parts.append(diamond(d * size * 0.62 + V((math.cos(a + s * 0.9), math.sin(a + s * 0.9), 0)) * size * 0.14, a + s * 0.9, size * 0.32, 0.022))
    bm = merge(*parts)
    bm.transform(T(c) @ align(n) @ Matrix.Rotation(spin, 4, 'Z'))
    return bm


def tris():
    return sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)


# ------------------------------------------------------------------ shapes
B, BR, BFLAT = V((0, 0.06, 1.0)), V((1.02, 0.86, 0.92)), 0.78
H, HR, HFLAT = V((0, -0.1, 2.15)), V((0.78, 0.69, 0.67)), 0.9
NECK = V((0, -0.02, 1.7))
TH = T(NECK) @ Matrix.Rotation(-0.24, 4, 'X') @ T(-NECK)
THR = TH.to_3x3()


def body_surf(u, a):
    s, c = math.sin(u), math.cos(u)
    x, y, z = s * math.cos(a), s * math.sin(a), c
    k = 1 + 0.1 * max(0.0, -z)
    rz = BR.z * (BFLAT if z < 0 else 1)
    return B + V((x * BR.x * k, y * BR.y * k, z * rz)), V((x / BR.x, y / BR.y, z / rz)).normalized()


def head_surf(u, a):
    s, c = math.sin(u), math.cos(u)
    x, y, z = s * math.cos(a), s * math.sin(a), c
    ck = 1 + 0.08 * math.exp(-((z + 0.35) / 0.35) ** 2)
    rz = HR.z * (HFLAT if z < 0 else 1)
    return H + V((x * HR.x * ck, y * HR.y * ck, z * rz)), V((x / HR.x, y / HR.y, z / rz)).normalized()


def fur_col(lo, hi):
    """Shingle colour: blue roots, white tips; bluer toward the ground."""
    def col(p, bi, t, tip, fold):
        if fold:
            return FUR_B * 0.9
        c = FUR_B.lerp(FUR, ss(0.0, 0.55, t)).lerp(FUR_W, ss(0.5, 1.0, t) * (0.5 + 0.5 * min(1.0, tip + 0.3)))
        c = c.lerp(c * V((0.86, 0.9, 1.0)), ss(hi, lo, p.z))
        return c
    return col


# ------------------------------------------------------------------ the model
def build():
    toon.reset()
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    M.update(GOO=toon.mat('Goo', (1, 1, 1), 0.35, vcol=True), OUT=toon.outline_mat((0.05, 0.09, 0.26)),
             INK=toon.mat('Ink', (0.03, 0.04, 0.1), 0.3), SHINE=toon.mat('Shine', (1, 1, 1), 0.2),
             MOUTH=toon.mat('Mouth', (0.3, 0.05, 0.2), 0.5),
             GLOW=toon.mat('Glow', (0.55, 0.9, 1.0), 0.4, emit=(0.5, 0.88, 1.0)),
             FLAKE=toon.mat('GlowFlake', (0.9, 0.98, 1.0), 0.4, emit=(0.85, 0.97, 1.0)))
    parts = {}
    def add(bone, *objs):
        parts.setdefault(bone, []).extend(objs)
    P = {}   # pivots (rest, world)

    # ================================================================ body: shingled fur over a pear-shaped core
    bare = sph_map(body_surf, 32, 18)
    body_hit = caster(bare)
    def core_col(v):
        c = FUR_B.lerp(FUR, ss(0.3, 1.6, v.co.z))
        return c.lerp(FUR_W, 0.35) if v.co.y < -0.5 and abs(v.co.x) < 0.45 else c
    add('body', mk('Core', sph_map(body_surf, 24, 14), col=core_col, hull=0.06))
    # shaggy fur: staggered rows of tufts hanging down the body, flicking out at the tips (the hidden back is left bare)
    rnd = random.Random(3)
    for ri in range(7):
        u = 0.62 + 0.3 * ri
        n_ = round(15 * math.sin(u))
        for i in range(n_):
            a = (i + 0.5 * (ri % 2) + rnd.uniform(-0.2, 0.2)) / n_ * TAU - math.pi / 2
            if math.sin(a) > 0.62:
                continue
            p, n = body_surf(u, a)
            du = (body_surf(u + 0.02, a)[0] - body_surf(u - 0.02, a)[0]).normalized()
            g = (du + n * rnd.uniform(0.3, 0.5)).normalized()
            g = Matrix.Rotation(rnd.uniform(-0.25, 0.25), 3, n) @ g
            front_ = p.y < -0.5 and abs(p.x) < 0.45 and ri > 0
            k = rnd.uniform(0.85, 1.15) * (0.8 if front_ else 1.0)
            lo = ss(1.5, 0.4, p.z)
            cols = [(0, FUR_B.lerp(FUR_D, 0.3 * lo)), (0.45, FUR.lerp(FUR_B, 0.4 * lo)), (1, FUR_W)] if not front_ else [(0, FUR), (1, FUR_W)]
            add('body', mk(f'Fur{ri}_{i}', tuft(p - n * 0.03, g, n, 0.17 * k, 0.42 * k, cols, flat=0.5, seg=6, rings=5, wob=0.1), hull=0.028))

    # big blue feet with three toes, peeking out under the fur
    for s in (-1, 1):
        fc = V((0.44 * s, -0.42, 0.13))
        rz = Matrix.Rotation(-0.22 * s, 4, 'Z')
        foot = blob(V((0, 0, 0)), (0.26, 0.33, 0.14), 14, 8, flat=0.7)
        foot.transform(T(fc) @ rz)
        add('body', mk(f'Foot{s}', foot, col=lambda v: SKIN_D if v.co.z < 0.07 else SKIN, hull=0.04))
        for k in (-1, 0, 1):
            tp = fc + (rz @ V((k * 0.13, -0.27 + 0.03 * abs(k), -0.03, 1))).to_3d()
            add('body', mk(f'Toe{s}{k}', at(ell((0.085, 0.09, 0.075), 8, 6), tp), col=lambda v, z0=tp.z: SKIN_L.lerp(SKIN, ss(z0 + 0.05, z0 - 0.06, v.co.z)), hull=0.025),
                mk(f'Nail{s}{k}', at(ell((0.045, 0.03, 0.03), 6, 4), tp + V((0, -0.075, 0.035))), col=ICE_L, hull=0.012))

    # ================================================================ head: smooth base, shingles round the back, tufts round the face
    head = sph_map(head_surf, 28, 16)
    muz_c = V((0, H.y - HR.y + 0.08, H.z - 0.2))
    muz = blob(muz_c, (0.34, 0.17, 0.21), 16, 10, flat=1)
    head_hit = caster(head)
    face_hit = caster(head, muz)
    front = lambda x, z: face_hit(V((x, -5, z)), V((0, 1, 0)))
    hfront = lambda x, z: head_hit(V((x, -5, z)), V((0, 1, 0)))

    def head_col(v):
        p = v.co - H
        fm = (p.x / 0.5) ** 2 + ((p.z + 0.05) / 0.44) ** 2
        if p.y < -0.25 and fm < 1:
            return SKIN.lerp(SKIN_L, ss(0.05, -0.3, p.z)).lerp(SKIN_D, ss(0.75, 1.0, fm))
        return FUR_B.lerp(FUR, ss(-0.3, 0.5, p.z))
    add('head', mk('Head', head, col=head_col, hull=0.06),
        mk('Muzzle', muz, col=lambda v: SKIN_L.lerp(V((0.78, 0.9, 1.0)), ss(muz_c.z - 0.05, muz_c.z + 0.2, v.co.z)), hull=0.03))
    hb = [(0.3, 0.8), (0.66, 1.18), (1.04, 1.56)]
    add('head', mk('HeadFur', skirts(head_surf, hb, 8, 0.07, 0.24, 5, fur_col(1.6, 2.6), closed=False,
                                     a0=-math.pi / 2 + 0.95, a1=-math.pi / 2 + TAU - 0.95), hull=0.035))

    hair_cols = [(0, FUR_B), (0.45, FUR), (1, FUR_W)]
    def hd(dir_):   # head surface point and normal along a direction from the centre
        d = dir_.normalized()
        return head_hit(H + d * 3, -d)
    # mutton-chop fluff at the sides of the face, chin beard, bangs
    for s in (-1, 1):
        for j, (dz, ln, r) in enumerate(((0.25, 0.3, 0.15), (0.0, 0.36, 0.17), (-0.28, 0.33, 0.16), (-0.5, 0.26, 0.14))):
            q, n = hd(V((s * 0.9, -0.55, dz)))
            g = V((s * 1.0, -0.25, -0.15 - 0.35 * j + 0.3)).normalized()
            add('head', mk(f'Chop{s}{j}', tuft(q - n * 0.04, g, n, r, ln, hair_cols), hull=0.028))
    for j, x in enumerate((-0.2, 0.0, 0.2)):
        q, n = hd(V((x, -0.75, -0.75)))
        add('head', mk(f'Beard{j}', tuft(q - n * 0.03, V((x * 0.8, -0.35, -1)), n, 0.13, 0.32 - 0.06 * abs(x) * 5, hair_cols), hull=0.025))
    for j, x in enumerate((-0.16, 0.02, 0.2)):
        q, n = hd(V((x, -0.55, 0.72)))
        add('hair', mk(f'Bang{j}', tuft(q - n * 0.03, V((x * 0.6, -0.55, -1)), n, 0.1, 0.22, hair_cols), hull=0.022))
    # spiky tufts poking up round the crown
    for j in range(5):
        a = -math.pi / 2 + (j + 0.5) / 5 * TAU
        d = V((math.cos(a) * 0.62, math.sin(a) * 0.62, 1))
        q, n = hd(d)
        add('hair', mk(f'Top{j}', tuft(q - n * 0.04, (n + V((0, 0, 0.6))).normalized(), V((math.cos(a), math.sin(a), 0)), 0.12, 0.26 + 0.06 * (j % 2), hair_cols), hull=0.025))

    # ---- face
    EZ, EX = H.z + 0.1, 0.27
    for s in (-1, 1):
        p, n = hfront(s * EX, EZ)
        U = (V((0, 0, 1)) - n * n.z).normalized(); Tn = U.cross(n)
        sc = p - n * 0.02
        add('eyes', mk(f'Sclera{s}', at(ell((0.165, 0.085, 0.185), 16, 8), sc, n, face=True), col=lambda v, z0=p.z: WHITE.lerp(V((0.8, 0.88, 1.0)), ss(z0, z0 - 0.17, v.co.z)), hull=0.026))
        ic = p + n * 0.035 + U * 0.01 - Tn * s * 0.012
        add('eyes', mk(f'Iris{s}', at(ell((0.11, 0.035, 0.125), 16, 10), ic, n, face=True), col=lambda v, z0=ic.z: AMBER_D.lerp(AMBER, ss(z0 + 0.09, z0 - 0.08, v.co.z))),
            mk(f'Pupil{s}', at(ell((0.05, 0.02, 0.065), 12, 8), ic + n * 0.03, n, face=True), 'INK'),
            mk(f'HiA{s}', at(ell((0.042, 0.014, 0.052), 10, 6), ic + n * 0.05 + U * 0.045 - Tn * 0.035, n, face=True), 'SHINE'),
            mk(f'HiB{s}', at(ell((0.02, 0.01, 0.02), 8, 5), ic + n * 0.045 - U * 0.055 + Tn * 0.035, n, face=True), 'SHINE'))
        lid = ell((0.183, 0.125, 0.205), 16, 10)   # heavy half-lids: grumpy, but the grin gives him away
        bmesh.ops.delete(lid, geom=[v for v in lid.verts if v.co.z < 0.07], context='VERTS')
        toon.paint(lid, lambda v: NAVY if v.co.z < 0.095 else SKIN_D.lerp(SKIN, 0.4))
        add('eyes', mk(f'Lid{s}', at(lid, sc, n, face=True, roll=-0.22 * s), hull=0.02))
        for a_ in (0.75, -0.75):   # X eyes for the knock-out
            add('xeyes', mk(f'X{s}{a_}', at(ell((0.03, 0.025, 0.15), 8, 6), p + n * 0.05, n, face=True, roll=a_), 'INK'))
        pts = [(p + n * 0.05 + Tn * (s * 0.07) + U * 0.07, 0.024), (p + n * 0.06 - Tn * (s * 0.07), 0.026), (p + n * 0.05 + Tn * (s * 0.07) - U * 0.07, 0.024)]
        add('shut', mk(f'Shut{s}', tube(pts, 8)[0], 'INK'))
    P['eyes'] = V((0, hfront(0, EZ)[0].y, EZ))

    # bushy frosty brows: three tufts each, sloping down to the middle
    brow_cols = [(0, FUR_B), (0.4, FUR), (1, FUR_W)]
    for s in (-1, 1):
        for j in range(3):
            x = s * (0.1 + 0.13 * j); z = EZ + 0.2 + 0.05 * j
            q, n = hfront(x, z)
            g = V((s * 1.0, -0.1, 0.1 + 0.12 * j)).normalized()
            add('brows', mk(f'Brow{s}{j}', tuft(q + n * 0.03, g, n, 0.095 + 0.01 * j, 0.15 + 0.03 * j, brow_cols, flat=0.7, wob=0.0), hull=0.018))
    P['brows'] = V((0, hfront(0, EZ + 0.25)[0].y, EZ + 0.25))

    # big navy button nose
    np_, nn = front(0, H.z - 0.04)
    add('nose', mk('Nose', at(ell((0.13, 0.09, 0.095), 14, 8), np_ + nn * 0.03, nn, face=True), col=lambda v, z0=np_.z: NAVY.lerp(V((0.3, 0.38, 0.75)), ss(z0, z0 + 0.1, v.co.z)), hull=0.025),
        mk('NoseShine', at(ell((0.04, 0.014, 0.025), 8, 6), np_ + nn * 0.115 + V((-0.04, 0, 0.04)), nn, face=True), 'SHINE'))
    P['nose'] = np_ + nn * 0.03

    # toothy grin with two big front teeth, little fangs, a tongue
    mp, mn = front(0, H.z - 0.27)
    U = (V((0, 0, 1)) - mn * mn.z).normalized(); Tn = U.cross(mn)
    mouth = ell((0.22, 0.08, 0.12), 22, 10)
    bmesh.ops.delete(mouth, geom=[v for v in mouth.verts if v.co.z > 0.005], context='VERTS')
    for v in mouth.verts:
        v.co.z += 0.07 * (v.co.x / 0.22) ** 2
    add('head', mk('Mouth', at(mouth, mp - mn * 0.01, mn, face=True), 'MOUTH'),
        mk('Tongue', at(ell((0.1, 0.03, 0.045), 12, 6), mp - U * 0.08 + mn * 0.012, mn, face=True), col=TONGUE),
        *[mk(f'Tooth{s}', at(rbox((0.062, 0.03, 0.085), 0.026, 2), mp + mn * 0.03 + Tn * s * 0.066 - U * 0.045, mn, face=True, roll=-0.05 * s),
             col=lambda v, z0=mp.z: WHITE.lerp(V((0.84, 0.9, 1.0)), ss(z0, z0 - 0.1, v.co.z)), hull=0.014) for s in (-1, 1)],
        *[mk(f'Fang{s}', at(drop(V((0, 0, 0)), 0.03, 0.07, 0.5, seg=8, rings=5), mp + mn * 0.02 + Tn * s * 0.15 - U * 0.035, U), col=WHITE, hull=0.01) for s in (-1, 1)])
    for s in (-1, 1):
        q, m = front(s * 0.42, H.z - 0.1)
        add('head', mk(f'Cheek{s}', at(ell((0.1, 0.02, 0.06), 12, 6), q + m * 0.004, m, face=True, roll=-s * 0.25), col=CHEEK))

    # frosty breath puff drifting from the mouth corner
    PUFF0 = mp - Tn * 0.3 + mn * 0.08 - U * 0.04
    dpuff = V((-0.85, -0.5, -0.05)).normalized()
    side_ = dpuff.cross(V((0, 0, 1))).normalized()
    for k, (o, r) in enumerate(((V((0, 0, 0)), 0.085), (-side_ * 0.07 + V((0, 0, -0.02)), 0.06), (side_ * 0.065 + V((0, 0, 0.03)), 0.065), (dpuff * 0.08 + V((0, 0, 0.05)), 0.055))):
        c = PUFF0 + dpuff * 0.12 + o
        add('breath', mk(f'Puff{k}', at(ell((r, r * 0.9, r * 0.85), 10, 6), c), col=lambda v, c=c: ICE_L.lerp(SNOW, ss(c.z - 0.05, c.z + 0.05, v.co.z)), hull=0.014))
    P['breath'] = PUFF0

    # sneeze cloud, hidden inside the head until the death
    SC0 = H + V((0, -0.05, -0.05))
    for k, (x, y, z, r) in enumerate(((0, 0, 0, 0.21), (0.17, 0.02, 0.08, 0.15), (-0.17, 0, 0.06, 0.16), (0.0, -0.04, -0.16, 0.14))):
        c = SC0 + V((x, y, z))
        add('sneeze', mk(f'Sneeze{k}', at(ell((r, r, r * 0.9), 10, 6), c), col=lambda v, c=c: ICE_L.lerp(SNOW, ss(c.z - 0.08, c.z + 0.08, v.co.z)), hull=0.02))
    P['sneeze'] = SC0

    # ================================================================ icicle crown with a berry cap and glowing crystals
    CT = H + V((0.03, 0.04, HR.z - 0.01))
    cm = T(CT) @ Matrix.Rotation(0.16, 4, 'Y') @ Matrix.Rotation(0.06, 4, 'X')
    cp = []
    bm, _ = ering(V((0, 0, 0)), ell_r(0.42, 0.39), 0.045, 0.09, 28, 5)
    cp.append(mk('CBand', bm, col=lambda v: ICE_L if v.co.z > 0.05 else (ICE_D if v.co.z < -0.05 else ICE), hull=0.025))
    bm, _ = ering(V((0, 0, -0.09)), ell_r(0.45, 0.42), 0.03, 0.026, 28, 4)
    cp.append(mk('CLip', bm, col=ICE_D, hull=0.016))
    cap = blob(V((0, 0, 0.0)), (0.39, 0.36, 0.2), 18, 8)
    bmesh.ops.delete(cap, geom=[v for v in cap.verts if v.co.z < -0.01], context='VERTS')
    cp.append(mk('CCap', cap, col=lambda v: BERRY_D.lerp(BERRY_L, clamp01(v.co.z / 0.24)), hull=0.025))
    cp.append(mk('CKnob', at(ell((0.065, 0.065, 0.065), 10, 6), V((0, 0, 0.22))), col=SNOW, hull=0.014))
    heights = (0.58, 0.3, 0.44, 0.26, 0.36, 0.34, 0.26, 0.44, 0.3)
    for k, L in enumerate(heights):
        a = -math.pi / 2 + k / 9 * TAU
        rr = ell_r(0.42, 0.39)(a)
        d = V((math.cos(a) * 0.3, math.sin(a) * 0.3, 1))
        base = V((math.cos(a) * rr, math.sin(a) * rr, 0.02))
        glow = k in (0, 2, 7)
        bm = crystal(base, d, L, L * (0.2 if glow else 0.22))
        cp.append(mk(f'CIce{k}', bm, 'GLOW' if glow else 'GOO', None if glow else (lambda v: ICE_L.lerp(WHITE, ss(0.0, L * 0.8, v.co.z))), hull=0.014, flat=True))
        a2 = a + math.pi / 9
        cp.append(mk(f'CPearl{k}', at(ell((0.04,) * 3, 6, 4), V((math.cos(a2) * ell_r(0.42, 0.39)(a2), math.sin(a2) * ell_r(0.42, 0.39)(a2), 0.11))), col=SNOW, hull=0.01))
    crown = toon.join(cp, 'Crown')
    crown.data.transform(cm)
    add('crown', crown)
    P['crown'] = CT

    # ================================================================ scarf: chunky berry knit with gold stripes, a hanging end and a brooch
    SZ = 1.66
    sr = ell_r(0.84, 0.72)
    bm, par = ering(V((0, 0.04, SZ)), sr, 0.13, 0.12, 40, 6, bump_=lambda a: 0.07 * math.cos(20 * a))
    def scarf_col(v):
        a, b = par[v]
        if (a / TAU * 9) % 1 < 0.2:
            return GOLD_L if math.sin(b) > 0.3 else GOLD
        return BERRY_D.lerp(BERRY_L, 0.5 + 0.5 * math.sin(b))
    add('body', mk('Scarf', bm, col=scarf_col, hull=0.04))
    pts = []
    for i in range(12):
        z = SZ - 0.1 - 0.72 * i / 11
        x = -0.34 - 0.12 * (i / 11) ** 1.5
        q, n = body_hit(V((x, -5, z)), V((0, 1, 0)))
        pts.append((q + n * (0.17 + 0.02 * i / 11), n))
    KNOT = pts[0][0] + V((0, -0.06, 0.02))
    end = band(pts, 0.15, 0.035)
    toon.paint(end, lambda v: GOLD if int((SZ - v.co.z) / 0.1) % 3 == 2 else BERRY.lerp(BERRY_L, 0.3))
    scf = [mk('ScarfEnd', end, hull=0.03, flat=True)]
    e0, en = pts[-1]
    t_end = (pts[-1][0] - pts[-2][0]).normalized()
    sd = t_end.cross(en).normalized()
    for k in range(5):
        b0 = e0 + sd * (-0.12 + 0.06 * k)
        scf.append(mk(f'Fringe{k}', tube([(b0, 0.022), (b0 + t_end * 0.07 + en * 0.01, 0.022), (b0 + t_end * 0.14, 0.018)], 6)[0], col=GOLD, hull=0.012))
    scf.append(mk('Knot', at(ell((0.15, 0.1, 0.13), 12, 6), KNOT), col=lambda v: BERRY_L if v.co.z > KNOT.z else BERRY, hull=0.03))
    add('scarf', *scf)
    P['scarf'] = KNOT
    br_c = KNOT + V((0.0, -0.1, 0.02))
    bro = flake(br_c, V((0, -1, 0.25)), 0.13, 0.2)
    add('body', mk('Brooch', bro, col=GOLD, hull=0.014, flat=True),
        mk('BroochGem', at(ell((0.04, 0.03, 0.04), 10, 6), br_c + V((0, -0.025, 0))), 'GLOW'))

    # ================================================================ arms: shingled furry tubes, blue hands
    rarm = lambda u: 0.24 - 0.05 * u + 0.03 * math.sin(math.pi * clamp01((u - 0.4) / 0.6))
    arm_bands = [(-0.1, 0.36), (0.26, 0.7), (0.6, 1.04)]
    def fur_arm(name, pts, seed):
        surf, cl = path_surf(pts, rarm)
        sk = skirts(surf, arm_bands, 7, 0.08, 0.22, seed, fur_col(0.7, 1.5))
        core = tube([(surf(u, 0)[0] - surf(u, 0)[1] * rarm(u), rarm(u) * 0.95) for u in [i / 10 for i in range(11)]], 10)[0]
        return [mk(name, sk, hull=0.035), mk(name + 'Core', core, col=FUR_B)], surf

    # left (viewer's left): palm up, a snowball in it
    SL, EL, WL = V((-0.72, 0.02, 1.42)), V((-1.12, -0.1, 1.12)), V((-1.16, -0.4, 0.9))
    objs, surfL = fur_arm('ArmL', [SL, EL, WL], 11)
    add('armL', *objs)
    dw = (WL - EL).normalized()
    fw = V((dw.x, dw.y, 0)).normalized()
    sideL = fw.cross(V((0, 0, 1)))
    PL = WL + fw * 0.12 + V((0, 0, -0.03))
    add('armL', mk('PalmL', at(blob(V((0, 0, 0)), (0.2, 0.21, 0.09), 14, 8, flat=1), PL), col=lambda v: SKIN_L if v.co.z > PL.z + 0.03 else SKIN, hull=0.03))
    for k in (-1, 0, 1):
        fp = PL + fw * 0.17 + sideL * (k * 0.09) + V((0, 0, 0.07))
        add('armL', mk(f'FingerL{k}', at(ell((0.055, 0.055, 0.095), 10, 6), fp, fw * 0.3 + V((0, 0, 1))), col=SKIN, hull=0.022))
    tp = PL - sideL * 0.17 + V((0, 0, 0.06))
    add('armL', mk('ThumbL', at(ell((0.055, 0.055, 0.09), 10, 6), tp, -sideL * 0.4 + V((0, 0, 1))), col=SKIN, hull=0.022))
    BALL0 = PL + V((0, 0, 0.25))
    rb = random.Random(2)
    add('ball', mk('Snowball', at(ell((0.2, 0.2, 0.19), 16, 10), BALL0),
                   col=lambda v: (ICE_L if rb.random() < 0.12 else SNOW).lerp(SNOW_B, ss(BALL0.z + 0.05, BALL0.z - 0.18, v.co.z)), hull=0.03))
    P['armL'], P['ball'] = SL, BALL0

    # right (viewer's right): a fist round the tail of a frozen fish resting on the shoulder
    SR, ER, WR = V((0.72, 0.02, 1.42)), V((1.14, -0.06, 1.12)), V((1.22, -0.32, 0.97))
    objs, surfR = fur_arm('ArmR', [SR, ER, WR], 13)
    add('armR', *objs)
    GRIP = WR + (WR - ER).normalized() * 0.13
    add('armR', mk('Fist', at(ell((0.17, 0.16, 0.16), 14, 8), GRIP), col=lambda v: SKIN_L if v.co.y < GRIP.y - 0.08 else SKIN, hull=0.032),
        mk('ThumbR', at(ell((0.055, 0.055, 0.09), 10, 6), GRIP + V((-0.1, -0.11, 0.07)), V((0.5, 0, 0.8))), col=SKIN, hull=0.02),
        *[mk(f'Knuckle{k}', at(ell((0.05, 0.04, 0.045), 8, 6), GRIP + V((0.02 + 0.07 * k, -0.15, -0.01 + 0.02 * k))), col=SKIN_L, hull=0.015) for k in (-1, 0, 1)])
    P['armR'] = SR

    # the frozen fish: built in its own frame (z head-up along d, x its back, -y its eye side), then placed
    d = V((-0.3, 0.32, 0.9)).normalized()
    side = V((0, -1, 0.35))
    yl = -(side - d * side.dot(d)).normalized()
    MF = T(GRIP + d * 0.72) @ basis(yl.cross(d), yl, d)
    rnd = random.Random(7)
    spot = {}
    fb = bmesh.new(); bmesh.ops.create_uvsphere(fb, u_segments=16, v_segments=10, radius=1)
    for v in fb.verts:
        x, y, z = v.co
        tp_ = 0.5 + 0.5 * ss(-1.0, 0.35, z)
        v.co = V((x * 0.26 * tp_ * (1 + 0.15 * max(0.0, x)), y * 0.14 * tp_, z * 0.66))
    def fish_col(v):
        x, y, z = v.co
        if v not in spot:
            spot[v] = rnd.random()
        c = FISH_L if x < -0.07 else (FISH if x < 0.09 else FISH_D)
        if x > 0.03 and spot[v] < 0.14:
            c = FISH_D * 0.8
        c = c.lerp(ICE_L, ss(0.42, 0.58, z) * (1 if x > -0.04 else 0))
        return c.lerp(ICE_L, 0.7) if spot[v] > 0.9 else c
    toon.paint(fb, fish_col)
    fish_hit = caster(fb)
    fish = [fb]
    def fpart(bm, col):
        if col is not None:
            toon.paint(bm, lambda v, c=V(col): c)
        fish.append(bm)
    for k, z in enumerate((-0.12, 0.06, 0.24)):   # spiky frozen dorsal fin
        q, n = fish_hit(V((5, 0, z)), V((-1, 0, 0)))
        fpart(tuft(q - n * 0.02, V((1, 0, -0.45)), V((0, -1, 0)), 0.075, 0.2, [(0, FISH_D), (0.6, FISH), (1, ICE_L)], flat=0.35), None)
    q, n = fish_hit(V((0.02, -5, 0.14)), V((0, 1, 0)))
    fpart(tuft(q + n * 0.01, V((-0.25, -0.35, -1)), n, 0.065, 0.2, [(0, FISH_D), (1, FISH)], flat=0.4), None)
    fpart(tube([(V((0, 0, -0.5)), 0.06), (V((0, 0, -0.75)), 0.05), (V((0, 0, -0.9)), 0.055)], 8)[0], FISH_D)
    for s in (-1, 1):
        fpart(tuft(V((0, 0, -0.88)), V((s * 0.65, 0, -1)), V((0, -1, 0)), 0.1, 0.3, [(0, FISH_D), (0.7, FISH), (1, ICE_L)], flat=0.35), None)
    fbm = merge(*fish)
    fbm.transform(MF)
    fwh = caster(fbm)
    add('fish', mk('Fish', fbm, hull=0.03))
    # eye (dazed), gill, O-mouth, ice crystals: placed on the painted body in world space
    def on_fish(lp):   # local point -> world surface hit from the eye side
        w = MF @ lp
        dn = (MF.to_3x3() @ V((0, 1, 0))).normalized()
        return fwh(w - dn * 2, dn)
    q, n = on_fish(V((0.04, 0, 0.36)))
    add('fish', mk('FishEye', at(ell((0.085, 0.03, 0.085), 14, 8), q + n * 0.01, n, face=True), col=WHITE, hull=0.014),
        mk('FishPupil', at(ell((0.026, 0.012, 0.026), 8, 6), q + n * 0.035 + (MF.to_3x3() @ V((0.03, 0, 0.02))), n, face=True), 'INK'))
    gl = []
    for k in range(7):
        q2, n2 = on_fish(V((-0.12 + 0.04 * k, 0, 0.2 + 0.05 * math.sin(math.pi * k / 6))))
        gl.append((q2 + n2 * 0.012, 0.016))
    add('fish', mk('Gill', tube(gl, 5)[0], col=FISH_D * 0.85))
    tipw, dz = MF @ V((-0.04, 0, 0.64)), (MF.to_3x3() @ V((0, 0, 1))).normalized()
    add('fish', mk('FishLips', at(torus(0.065, 0.026, 16, 6), tipw, dz), col=FISH_D, hull=0.012),
        mk('FishMouth', at(ell((0.05, 0.05, 0.02), 10, 6), tipw + dz * 0.01, dz), 'MOUTH'))
    for k, (lp, ld) in enumerate(((V((0.1, 0.0, 0.5)), V((1, 0.3, 0.6))), (V((0.16, 0.05, 0.3)), V((1, -0.2, 0.2))))):
        add('fish', mk(f'FishIce{k}', crystal(MF @ lp, MF.to_3x3() @ ld, 0.2 - 0.04 * k, 0.045), 'GLOW', hull=0.01, flat=True))
    P['fish'] = GRIP

    # ================================================================ presence: orbiting snowflakes and ice shards
    O1, O2 = V((0, 0, 2.0)), V((0, 0, 0.56))
    rnd = random.Random(21)
    for i in range(6):
        a = i / 6 * TAU + 0.3
        p = V((math.cos(a) * 1.72, math.sin(a) * 1.72, O1.z + (0.2 if i % 2 else -0.2)))
        n = V((math.cos(a) * 0.5, math.sin(a) * 0.5, 1))
        add('orbit1', mk(f'Flake{i}', flake(p, n, 0.2 if i % 2 else 0.16, rnd.uniform(0, 1)), 'FLAKE', flat=True))
    for i in range(6):
        a = i / 6 * TAU + 0.8
        p = V((math.cos(a) * 1.58, math.sin(a) * 1.58, O2.z + (0.08 if i % 2 else -0.04)))
        dd = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.3, 1)))
        L = 0.26 + 0.06 * (i % 2)
        glow = i % 3 == 0
        add('orbit2', mk(f'Shard{i}', crystal(p - dd.normalized() * L * 0.5, dd, L, 0.07), 'GLOW' if glow else 'GOO',
                         None if glow else (lambda v, p=p: ICE.lerp(ICE_L, ss(p.z - 0.1, p.z + 0.1, v.co.z))), hull=0.014, flat=True))

    # ================================================================ ground: frost patch, ice crystals, snow lumps
    def patch(c, R, seed, n=44):
        r_ = random.Random(seed)
        ph = [r_.uniform(0, TAU) for _ in range(3)]
        rad = lambda a: R * (1 + 0.1 * math.sin(3 * a + ph[0]) + 0.06 * math.sin(5 * a + ph[1])) * (1 + 0.22 * max(0.0, math.sin(9 * a + ph[2])) ** 4)
        bm = bmesh.new()
        ctr = bm.verts.new(c + V((0, 0, 0.022)))
        rt, rb_ = [], []
        for i in range(n):
            a = i / n * TAU; r = rad(a)
            rt.append(bm.verts.new(c + V((math.cos(a) * r, math.sin(a) * r, 0.022))))
            rb_.append(bm.verts.new(c + V((math.cos(a) * (r + 0.03), math.sin(a) * (r + 0.03), 0.0))))
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((ctr, rt[i], rt[j]))
            bm.faces.new((rt[i], rb_[i], rb_[j], rt[j]))
        bm.normal_update()
        return mk(f'Frost{seed}', bm, col=lambda v: V((0.82, 0.93, 1.0)).lerp(SNOW, ss(0.4, 0.9, (v.co - c).xy.length / R) if R > 0.5 else 1.0), hull=0.02, flat=True)
    add('root', patch(V((0, -0.1, 0)), 1.12, 1), patch(V((-1.3, -0.95, 0)), 0.26, 2), patch(V((1.35, -0.85, 0)), 0.2, 3))
    for ci, (c, ks) in enumerate(((V((-1.12, -0.95, 0)), 3), (V((1.5, 0.15, 0)), 3), (V((-1.35, 0.55, 0)), 2))):
        for k in range(ks):
            dd = V((0.45 * (k - (ks - 1) / 2), -0.15 + 0.1 * k, 1)).normalized()
            L = 0.42 - 0.1 * abs(k - (ks - 1) / 2)
            glow = k == (ks - 1) // 2
            add('root', mk(f'GIce{ci}{k}', crystal(c + V((0.08 * (k - 1), 0, -0.03)), dd, L, 0.08), 'GLOW' if glow else 'GOO',
                           None if glow else ice_col(0.0, L * 0.8), hull=0.014, flat=True))
    for k, (x, y, s) in enumerate(((0.92, -1.12, 0.14), (-0.62, -1.2, 0.1), (1.75, -0.45, 0.11), (-1.75, -0.25, 0.13))):
        c = V((x, y, 0.0))
        lump = blob(c, (s * 1.3, s, s * 0.8), 12, 8)
        bmesh.ops.delete(lump, geom=[v for v in lump.verts if v.co.z < -0.01], context='VERTS')
        add('root', mk(f'Lump{k}', lump, col=lambda v, s=s: SNOW_B.lerp(SNOW, ss(0.0, s * 0.6, v.co.z)), hull=0.02))

    # snow heap for the death, hidden inside the body
    HB0 = V((0, 0.12, 0.72))
    dome = blob(HB0, (0.5, 0.44, 0.32), 18, 8)
    bmesh.ops.delete(dome, geom=[v for v in dome.verts if v.co.z < HB0.z - 0.005], context='VERTS')
    heap = [mk('Heap', dome, col=lambda v: SNOW_B.lerp(SNOW, ss(HB0.z, HB0.z + 0.25, v.co.z)), hull=0.025)]
    for k in range(7):
        a = k / 7 * TAU + 0.4
        c = HB0 + V((math.cos(a) * 0.42, math.sin(a) * 0.36, 0.04))
        r = 0.13 + 0.04 * (k % 3) / 2
        heap.append(mk(f'HeapLump{k}', at(ell((r, r, r * 0.8), 12, 8), c), col=lambda v, c=c: SNOW_B.lerp(SNOW, ss(c.z - 0.08, c.z + 0.1, v.co.z)), hull=0.02))
    add('heap', *heap)
    P['heap'] = HB0

    # ================================================================ skin: rigid pieces per bone; the head group tipped up toward the camera
    HEADS = ('head', 'eyes', 'shut', 'xeyes', 'brows', 'nose', 'hair', 'crown', 'breath', 'sneeze')
    objs = []
    for bone, os_ in parts.items():
        for o in os_:
            if bone in HEADS:
                o.data.transform(TH)
            o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
            objs.append(o)
    mesh = toon.join(objs, 'YetiKingMesh')
    print('TRIS', tris())

    for k in HEADS:
        if k in P:
            P[k] = TH @ P[k]
    P['shut'] = P['xeyes'] = P['eyes']
    P['head'] = NECK
    P['hair'] = TH @ (H + V((0, 0, HR.z)))
    P.update(root=V((0, 0, 0)), body=V((0, 0, 0.1)), orbit1=O1, orbit2=O2)
    up = V((0, 0, 1))
    bones = {}
    for k, p in P.items():
        dirv = THR @ up if k in HEADS else up
        bones[k] = (tuple(p), tuple(p + dirv * 0.4), None)
    r = toon.rig('YetiKing', bones, [(mesh, {})])
    animate(r, P, d, MF)
    toon.export(r, 'boss-yeti')


# ------------------------------------------------------------------ animation: unparented bones keyed with world-space deltas
def key_action(r, name, frames, fn):
    """fn(frame) -> {bone: world-space delta matrix}. Every channel of every bone is keyed on every frame."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    r.animation_data.action = act
    prev = {}
    for f in frames:
        D = fn(f)
        for pb in r.pose.bones:
            Bm = pb.bone.matrix_local
            loc, rot, sca = (Bm.inverted() @ D.get(pb.name, I4) @ Bm).decompose()
            e = rot.to_euler('XYZ', prev[pb.name]) if pb.name in prev else rot.to_euler('XYZ')
            prev[pb.name] = e
            pb.location, pb.rotation_euler, pb.scale = loc, e, sca
            for ch in ('location', 'rotation_euler', 'scale'):
                pb.keyframe_insert(ch, frame=f)


def scale_in(p, s):
    """Scale about p in the tipped head's own axes."""
    R = THR.to_4x4()
    return T(p) @ R @ Matrix.Diagonal(V((*s, 1))) @ R.inverted() @ T(-p)


def hide(p):
    return scale_about(p, (0.001,) * 3)


def animate(r, P, fdir, MF):
    BP, NK = P['body'], P['head']
    SL, SR, GRIP, BALL0 = P['armL'], P['armR'], P['fish'], P['ball']
    CR, EY = P['crown'], P['eyes']
    fish_ax = fdir.cross(V((0, -1, 0))).normalized()   # swings the fish off and back onto the shoulder

    # ---- idle: two breaths, two club bounces, one snowball toss, a grumpy brow, a sniff and a blink
    def idle(f):
        t = f / 48; w = TAU * t
        s = math.sin
        br = s(2 * w)
        ph = (2 * t) % 1.0
        lift = ss(0.06, 0.36, ph) * (1 - ein(0.36, 0.5, ph)) + 0.12 * bump(0.5, 0.62, ph)
        tap = bump(0.5, 0.58, ph)
        Db = rot_about(BP, (0, 0.02 * s(w), 0.03 * s(w))) @ scale_about(BP, (1 + 0.022 * br, 1 + 0.03 * br, 1 - 0.012 * br + 0.01 * tap))
        Dh = Db @ rot_about(NK, (0.035 * s(2 * w - 0.8) - 0.02 * tap, 0.04 * s(w + 0.6), 0.06 * s(w - 0.4)))
        blink = 1 - 0.93 * bump(0.74, 0.82, t)
        grump = bump(0.12, 0.34, t)
        hmph = bump(0.56, 0.66, t)
        Da = Db @ rot_about(SR, (0, -0.22 * lift, 0))
        armL = -0.07 * bump(0.1, 0.18, t) + 0.12 * bump(0.17, 0.25, t) - 0.1 * bump(0.48, 0.6, t)
        DaL = Db @ rot_about(SL, (0.04 * s(w + 2), armL, 0))
        fl = clamp01((t - 0.2) / 0.3)
        hball = 0.6 * 4 * fl * (1 - fl)
        pph = (2 * t + 0.15) % 1.0
        puff = ss(0.0, 0.4, pph) * (1 - ss(0.6, 0.95, pph))
        dpuff = V((-0.85, -0.5, 0.0)).normalized() * 0.22 * pph + V((0, 0, 0.05 * pph))
        return {
            'root': I4, 'body': Db, 'head': Dh,
            'eyes': Dh @ scale_in(EY, (1, blink, 1)), 'shut': Dh @ hide(EY), 'xeyes': Dh @ hide(EY),
            'brows': Dh @ T(THR @ V((0, 0, -0.035 * grump + 0.04 * hmph))),
            'nose': Dh @ scale_in(P['nose'], (1 + 0.12 * (bump(0.4, 0.45, t) + bump(0.47, 0.52, t)), 1, 1 + 0.12 * (bump(0.4, 0.45, t) + bump(0.47, 0.52, t)))),
            'hair': Dh @ rot_about(P['hair'], (0.06 * s(2 * w - 1.6) + 0.05 * tap, 0.07 * s(w - 1.2), 0)),
            'crown': Dh @ T((0, 0, 0.05 * tap)) @ rot_about(CR, (0.04 * tap, -0.05 * bump(0.52, 0.7, ph), 0)),
            'breath': Dh @ T(dpuff) @ scale_about(P['breath'], (max(0.001, puff),) * 3),
            'sneeze': Dh @ hide(P['sneeze']),
            'scarf': Db @ rot_about(P['scarf'], (0.05 * s(w - 1.0) + 0.04 * tap, 0.07 * s(w + 0.5), 0)),
            'armR': Da,
            'fish': Da @ T(GRIP) @ Matrix.Rotation(0.25 * lift - 0.04 * tap, 4, fish_ax) @ T(-GRIP),
            'armL': DaL,
            'ball': DaL @ T((0, 0, hball)) @ rot_about(BALL0, (TAU * ss(0.2, 0.5, t), 0, 0)),
            'orbit1': T((0, 0, 0.07 * s(2 * w))) @ rot_about(P['orbit1'], (0, 0, w)),
            'orbit2': rot_about(P['orbit2'], (0, 0, -w)),
            'heap': hide(P['heap']),
        }
    key_action(r, 'idle', range(0, 49, 2), idle)

    # ---- die: ah... ah... CHOO! then he topples back into a snow heap; crown rolls off, fish and snowball fly
    ND = 36
    PB, FP = V((0, 0.72, 0.0)), V((0, -0.75, 0.0))
    def body_d(p):
        a = ss(0.0, 0.32, p) * (1 - ss(0.33, 0.4, p))
        hitch = bump(0.1, 0.16, p) + bump(0.22, 0.28, p)
        fwd = 0.22 * bump(0.33, 0.52, p)
        fall = -1.35 * ein(0.48, 0.74, p) + 0.09 * bump(0.74, 0.86, p)
        su = 1 + 0.05 * a + 0.02 * hitch - 0.08 * bump(0.33, 0.42, p) - 0.1 * bump(0.72, 0.84, p)
        return (rot_about(PB, (fall, 0, 0.06 * bump(0.5, 0.9, p))) @ rot_about(FP, (fwd, 0, 0)) @
                rot_about(BP, (-0.1 * a, 0, 0)) @ scale_about(BP, (1 / math.sqrt(su), 1 / math.sqrt(su), su))), a, hitch
    def head_d(p):
        Db, a, hitch = body_d(p)
        return Db @ rot_about(NK, (-0.32 * a - 0.06 * hitch + 0.5 * bump(0.33, 0.5, p) - 0.15 * bump(0.72, 0.86, p), 0, 0.25 * ss(0.74, 0.92, p)))
    PREL = 0.37
    C1 = head_d(PREL) @ CR
    R1 = head_d(PREL).to_quaternion()
    L1, L2 = V((-1.25, -1.15, 0.36)), V((-1.55, -1.6, 0.36))
    RL = Euler((0.0, -1.2, 0.15)).to_quaternion()   # on its left side, crystals in profile
    FT = V((1.65, -1.05, 0.16))
    FC0 = GRIP + fdir * 0.72
    fish_land = fdir.rotation_difference(V((-0.35, -0.94, 0)).normalized())
    lay = Quaternion(V((-0.35, -0.94, 0)).normalized(), -0.3)   # roll so the eye side faces up a little
    fish_land = lay @ fish_land
    BT = V((-1.6, -0.7, 0.19))

    def die(f):
        p = f / ND
        Db, a, hitch = body_d(p)
        Dh = head_d(p)
        out = {'root': I4, 'body': Db, 'head': Dh}
        sneeze_on = ss(0.33, 0.37, p)
        out['eyes'] = Dh @ scale_in(EY, (max(0.001, 1 - ss(0.16, 0.22, p)),) * 3)
        out['shut'] = Dh @ scale_in(EY, (max(0.001, ss(0.16, 0.22, p) * (1 - ss(0.58, 0.62, p))),) * 3)
        out['xeyes'] = Dh @ scale_in(EY, (max(0.001, ss(0.6, 0.66, p) + 0.25 * bump(0.66, 0.76, p)),) * 3)
        out['brows'] = Dh @ T(THR @ V((0, 0, 0.07 * a - 0.05 * bump(0.33, 0.45, p))))
        wig = 1 + 0.18 * a * math.sin(p * 70) + 0.35 * bump(0.3, 0.4, p)
        out['nose'] = Dh @ scale_in(P['nose'], (wig, 1, 1 + 0.15 * a))
        out['hair'] = Dh @ rot_about(P['hair'], (-0.3 * bump(0.33, 0.5, p) + 0.2 * bump(0.6, 0.8, p), 0.1 * math.sin(p * 30) * a, 0))
        out['breath'] = Dh @ scale_about(P['breath'], (max(0.001, 1 - ss(0.0, 0.12, p)),) * 3)
        # the sneeze cloud bursts out in front of the face and drifts off
        sc = P['sneeze']
        tgt = V((0.1, -1.5, 1.55)) + V((0.15, -0.5, 0.25)) * ss(0.42, 1.0, p)
        pos = sc.lerp(tgt, ss(0.33, 0.43, p))
        k = max(0.001, 2.1 * sneeze_on * (1 - ss(0.62, 0.9, p)) + 0.25 * bump(0.37, 0.47, p))
        out['sneeze'] = T(pos - sc) @ scale_about(sc, (k, k, k))
        # crown: rides the head, pops off on the sneeze, spins through the air, lands on its side and rolls
        if p < PREL:
            out['crown'] = Dh @ T((0, 0, 0.04 * hitch))
        else:
            s_ = clamp01((p - PREL) / 0.33)
            if p < PREL + 0.33:
                pos = C1.lerp(L1, s_) + V((0, 0, 1.3 * 4 * s_ * (1 - s_)))
                q = R1.slerp(RL, s_) @ Quaternion(V((0, 0, 1)), TAU * 2 * s_)
            else:
                g = ss(PREL + 0.33, 0.98, p)
                pos = L1.lerp(L2, g) + V((0, 0, 0.06 * bump(PREL + 0.33, PREL + 0.42, p)))
                q = RL @ Quaternion(V((0, 0, 1)), -(L2 - L1).length / 0.37 * g) @ Quaternion(V((1, 0, 0)), 0.15 * bump(0.9, 1.0, p))
            out['crown'] = T(pos) @ q.to_matrix().to_4x4() @ T(-CR)
        # arms: anticipation, a jerk on the CHOO, then flop out like a snow angel
        out['armL'] = Db @ rot_about(SL, (-0.3 * bump(0.33, 0.5, p), 0.25 * a + 0.7 * ss(0.5, 0.8, p), 0))
        out['armR'] = Db @ rot_about(SR, (-0.3 * bump(0.33, 0.5, p), -0.25 * a - 0.7 * ss(0.5, 0.8, p), 0))
        # fish slips out on the sneeze and lands flat on the ground
        if p < 0.36:
            out['fish'] = out['armR']
        else:
            s_ = clamp01((p - 0.36) / 0.3)
            pos = FC0.lerp(FT, ss(0, 1, s_)) + V((0, 0, 0.9 * 4 * s_ * (1 - s_) + 0.08 * bump(0.66, 0.74, p)))
            q = Quaternion().slerp(fish_land, s_) @ Quaternion(fdir.cross(V((0, -1, 0))).normalized(), TAU * s_)
            out['fish'] = T(pos) @ q.to_matrix().to_4x4() @ T(-FC0)
        # snowball drops and bumps along the ground
        if p < 0.36:
            out['ball'] = out['armL']
        else:
            s_ = clamp01((p - 0.36) / 0.4)
            pos = BALL0.lerp(BT, s_) + V((0, 0, 0.35 * bump(0.0, 0.25, s_) - 0.0)) + V((0, 0, 0.12 * bump(0.45, 0.7, s_)))
            pos.z = max(pos.z, BT.z) if s_ > 0.25 else pos.z
            out['ball'] = T(pos - BALL0) @ rot_about(BALL0, (-TAU * 1.5 * s_, 0, 0))
        out['scarf'] = Db @ rot_about(P['scarf'], (0.4 * bump(0.33, 0.55, p) - 0.5 * ss(0.5, 0.8, p), 0.3 * math.sin(p * 25) * bump(0.3, 0.8, p), 0))
        # presence: flakes scatter and drift down, shards drop, everything fades
        g = 1 - ss(0.7, 0.98, p)
        out['orbit1'] = T((0, 0, -1.5 * ein(0.35, 0.85, p))) @ rot_about(P['orbit1'], (0, 0, 0.9 * p * TAU)) @ scale_about(P['orbit1'], ((1 + 0.4 * ss(0.33, 0.6, p)) * g + 0.001, (1 + 0.4 * ss(0.33, 0.6, p)) * g + 0.001, g + 0.001))
        out['orbit2'] = T((0, 0, -0.45 * ein(0.4, 0.7, p))) @ rot_about(P['orbit2'], (0, 0, -0.6 * p * TAU)) @ scale_about(P['orbit2'], (g + 0.001,) * 3)
        # the snow heap poofs up where he lands
        hs = max(0.001, 2.6 * ss(0.6, 0.72, p) * (1 + 0.12 * bump(0.72, 0.86, p)))
        HT = V((0, 1.45, 0.0))
        out['heap'] = T(HT - P['heap']) @ scale_about(P['heap'], (hs, hs, hs * (1 - 0.15 * bump(0.72, 0.86, p))))
        return out
    key_action(r, 'die', range(0, ND + 1), die)


if __name__ == '__main__':
    build()
