# Crystal Golem, the crystal zone boss (map boss rungs 18-20). A hulking, grumpy-but-cute golem of chiselled slate:
# teal and amethyst crystal clusters on its shoulders and back, a glowing heart-shaped crystal core in a gold setting
# with glowing veins, huge fists with crystal knuckles, gold rune bands on its arms, short stumpy legs, a boulder head
# with glowing gem eyes under heavy stone brows, a wide frown full of blocky teeth, and a crown of crystals in a gold
# circlet. Presence: shards orbit it and crystals sprout from the ground around it.
# Idle: heavy breathing, the heart beats lub-dub, shards orbit, fists clench in turn, the head slowly turns.
# Die: the heart swells, cracks and bursts, the eyes turn to X, it crumbles into a pile of rocks, gems bounce out
# and the head lands on top.
# Exports field3d/assets/bosses/boss-golem.glb (actions 'idle' 48f loop, 'die' 36f).
# Run: blender --background --python tools/blender/boss_golem.py
import sys, os, math, random, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elem_bosses import tube, torus, smooth
from mathutils import Vector as V, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

TAU = math.tau
I4 = Matrix.Identity(4)
toon.reset()
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
GOO = toon.mat('Goo', (1, 1, 1), 0.4, vcol=True)
OUT = toon.outline_mat((0.09, 0.06, 0.17))
GT = toon.mat('GlowT', (1, 1, 1), 0.3, emit=(0.3, 0.9, 0.85), vcol=True)
GA = toon.mat('GlowA', (1, 1, 1), 0.3, emit=(0.62, 0.4, 1.0), vcol=True)
GH = toon.mat('GlowH', (1, 1, 1), 0.3, emit=(1.0, 0.35, 0.62), vcol=True)

# palette
ST_D, ST, ST_L, ST_HI = V((0.2, 0.19, 0.37)), V((0.37, 0.37, 0.6)), V((0.57, 0.58, 0.82)), V((0.74, 0.74, 0.93))
TEAL = (V((0.06, 0.45, 0.6)), V((0.28, 0.88, 0.9)), V((0.86, 1.0, 0.97)))
AME = (V((0.34, 0.16, 0.68)), V((0.66, 0.44, 1.0)), V((0.93, 0.85, 1.0)))
ROSE = (V((0.72, 0.1, 0.4)), V((1.0, 0.36, 0.64)), V((1.0, 0.84, 0.92)))
GOLD, GOLD_L, GOLD_D = V((1.0, 0.76, 0.22)), V((1.0, 0.93, 0.56)), V((0.78, 0.47, 0.1))
INK, WHITE, MOUTHC, BLUSH, SOCKET = V((0.05, 0.03, 0.1)), V((1, 1, 1)), V((0.3, 0.06, 0.17)), V((1.0, 0.55, 0.7)), V((0.15, 0.12, 0.27))
TOOTH, TOOTH_D = V((1.0, 0.98, 0.93)), V((0.78, 0.8, 0.9))
HUE = {'t': (TEAL, GT), 'a': (AME, GA), 'h': (ROSE, GH)}
LIGHT = V((-0.4, -0.45, 0.8)).normalized()
SMALL = 1 / 40   # die-only pieces are built this small inside the body and scaled up in 'die'


# ================================================================== helpers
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
    s = (s,) * 3 if isinstance(s, (int, float)) else s
    return T(p) @ Matrix.Diagonal(V((*s, 1))) @ T(-V(p))


def align(d, up=V((0, 0, 1))):
    return up.rotation_difference(V(d).normalized()).to_matrix().to_4x4()


def facing(p, n, spin=0.0):
    """Matrix putting a -Y-facing piece at p, facing along n."""
    return T(p) @ n.to_track_quat('-Y', 'Z').to_matrix().to_4x4() @ Matrix.Rotation(spin, 4, 'Y')


def paint(bm, col):
    """col: a colour, or fn(vert, face) -> colour."""
    lay = bm.loops.layers.color.get('Col') or bm.loops.layers.color.new('Col')
    bm.faces.index_update()
    bm.normal_update()
    for f in bm.faces:
        for l in f.loops:
            l[lay] = (*(col(l.vert, f) if callable(col) else col), 1)


PARTS = []


def put(o, bone):
    o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    PARTS.append(o)
    return o


def piece(name, bm, col, hull=0.0, mat=GOO, flat=False, bone=None):
    paint(bm, col)
    if getattr(col, 'rock', False):   # cut stone: smooth shading with hard edges where the facets meet
        flat = False
        for e in bm.edges:
            if e.is_manifold and e.calc_face_angle(0) > 0.42:
                e.smooth = False
    if hull:
        toon.hull(bm, hull)
    o = toon.to_obj(name, bm, [mat, OUT] if hull else [mat], not flat)
    return put(o, bone) if bone else o


def ellip(c, s, seg=16, rings=10, n=None, spin=0.0):
    """Ellipsoid of half sizes s; its local -Y turned to face n."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    R = Matrix.Rotation(spin, 4, 'Y')
    if n is not None:
        R = align(n, V((0, -1, 0))) @ R
    bm.transform(T(c) @ R @ Matrix.Diagonal(V((*s, 1))))
    return bm


def rbox(half, rho=0.3, cuts=2):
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


def ering(c, rad, w, h, segU=32, segV=6):
    """A ring around local Z: radius rad(a), cross-section w (out) by h (along the axis)."""
    bm, grid = bmesh.new(), []
    for i in range(segU):
        a = i / segU * TAU
        r0 = rad(a)
        grid.append([bm.verts.new(c + V((math.cos(a) * (r0 + w * math.cos(b)), math.sin(a) * (r0 + w * math.cos(b)), h * math.sin(b))))
                     for b in [j / segV * TAU for j in range(segV)]])
    for i in range(segU):
        for j in range(segV):
            bm.faces.new((grid[i][j], grid[(i + 1) % segU][j], grid[(i + 1) % segU][(j + 1) % segV], grid[i][(j + 1) % segV]))
    bm.normal_update()
    return bm


def loop_tube(pts, nrm, r, M=8):
    """Closed tube along a loop of points lying on a surface with normal nrm."""
    bm, rings, n = bmesh.new(), [], len(pts)
    for i in range(n):
        t = (pts[(i + 1) % n] - pts[i - 1]).normalized()
        a = (nrm - t * nrm.dot(t)).normalized()
        b = t.cross(a)
        rings.append([bm.verts.new(pts[i] + (a * math.cos(k / M * TAU) + b * math.sin(k / M * TAU)) * r) for k in range(M)])
    for i in range(n):
        p, q = rings[i], rings[(i + 1) % n]
        for k in range(M):
            bm.faces.new((p[k], p[(k + 1) % M], q[(k + 1) % M], q[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def star_bm(r, k=4, inner=0.42, thick=0.3):
    """A puffy k-point star in the XZ plane facing -Y."""
    tips = [V((math.sin(j * math.pi / k) * (r if j % 2 == 0 else r * inner), 0, math.cos(j * math.pi / k) * (r if j % 2 == 0 else r * inner))) for j in range(2 * k)]
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in tips]
    f, b = bm.verts.new(V((0, -r * thick, 0))), bm.verts.new(V((0, r * thick, 0)))
    for j in range(len(vs)):
        bm.faces.new((vs[j], vs[(j + 1) % len(vs)], f))
        bm.faces.new((vs[(j + 1) % len(vs)], vs[j], b))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


# ---- rock and crystal
PID = {}   # vertex -> the cut plane it was flattened onto


def boulder(c, s, seed, planes=16, cut=(0.76, 0.9), extra=(), shape=None, seg=18, rings=11, R=None):
    """A chiselled rock: a (shaped) unit sphere planed flat by random cuts plus `extra` [(normal, offset)], scaled by s,
    turned by R (3x3) and moved to c."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    rnd = random.Random(seed)
    P = [(V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(), rnd.uniform(*cut)) for _ in range(planes)]
    P += [(V(n).normalized(), d) for n, d in extra]
    for v in bm.verts:
        p = shape(v.co.copy()) if shape else v.co.copy()
        for _ in range(3):
            for i, (n, d) in enumerate(P):
                k = p.dot(n) - d
                if k > 0:
                    p -= n * k
                    PID[v] = i
        p = V((p.x * s[0], p.y * s[1], p.z * s[2]))
        v.co = (R @ p if R else p) + V(c)
    return bm


def stone(tint=None, near=None, reach=0.5):
    """Stone colour: one flat tone per cut facet, soft gradients on the rounded parts; lit tops, dark undersides,
    a soft noise; optionally tinted near a point."""
    def fn(v, f):
        ids = {PID.get(u) for u in f.verts}
        n = f.normal if len(ids) == 1 and None not in ids else v.normal
        c = ST.lerp(ST_L, ss(0.1, 0.85, n.z)) if n.z > 0 else ST.lerp(ST_D, ss(0.05, 0.85, -n.z))
        c = c.lerp(ST_HI, 0.5 * ss(0.55, 0.92, n.dot(LIGHT)))
        m = v.co
        c = c * (1 + 0.1 * noise.noise(m * 1.7))
        if tint is not None:
            c = c.lerp(tint, 0.45 * (1 - ss(0.0, reach, (m - near).length)))
        return c
    fn.rock = True
    return fn


def prism(base, d, L, r, tip=0.32, taper=0.86, spin=0.0, sides=6):
    """A crystal: a hexagonal prism with a pointed tip along d, its base at `base` (bury it a little)."""
    bm = bmesh.new()
    M = T(base) @ align(d) @ Matrix.Rotation(spin, 4, 'Z')
    ring = lambda rr, z: [bm.verts.new(M @ V((rr * math.cos(a), rr * math.sin(a), z))) for a in [k / sides * TAU for k in range(sides)]]
    lo, hi = ring(r, 0.0), ring(r * taper, L * (1 - tip))
    apex, bot = bm.verts.new(M @ V((0, 0, L))), bm.verts.new(M @ V((0, 0, -r * 0.35)))
    for k in range(sides):
        bm.faces.new((lo[k], lo[(k + 1) % sides], hi[(k + 1) % sides], hi[k]))
    for k in range(sides):
        bm.faces.new((hi[k], hi[(k + 1) % sides], apex))
    for k in range(sides):
        bm.faces.new((lo[(k + 1) % sides], lo[k], bot))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def gem_col(hue, base, d, L):
    D, Mi, Li = HUE[hue][0]
    d = V(d).normalized()

    def fn(v, f):
        t = clamp01((v.co - base).dot(d) / L)
        c = D.lerp(Mi, ss(0.0, 0.5, t)).lerp(Li, ss(0.62, 1.0, t))
        return c.lerp(Li, 0.32) if f.index % 2 else c   # alternate facets catch the light
    return fn


def crystal(name, base, d, L, r, hue, bone, hull=0.025, **kw):
    return piece(name, prism(base, d, L, r, **kw), gem_col(hue, base, d, L), hull, HUE[hue][1], flat=True, bone=bone)


def fan(tag, c, up, L, r, hues, bone, n=5, seed=0, spread=1.0, lean=0.55, hull=0.025):
    """A crystal cluster rooted at c: one big crystal along `up` and smaller ones leaning out around it."""
    rnd = random.Random(seed)
    up = V(up).normalized()
    a_ = up.orthogonal().normalized()
    b_ = up.cross(a_)
    crystal(f'{tag}0', c - up * 0.08, up, L, r, hues[0], bone, hull, spin=rnd.uniform(0, 1))
    for k in range(1, n):
        ang = k / (n - 1) * TAU + rnd.uniform(-0.35, 0.35)
        o = a_ * math.cos(ang) + b_ * math.sin(ang)
        d = up + o * (lean + rnd.uniform(-0.15, 0.15))
        crystal(f'{tag}{k}', c + o * r * 1.5 * spread - up * 0.08, d, L * rnd.uniform(0.42, 0.68), r * rnd.uniform(0.58, 0.78),
                hues[k % len(hues)], bone, hull, spin=rnd.uniform(0, 1))


def shard_bm(c, L, r, d, spin=0.0):
    """A double-pointed hexagonal shard centred on c along d."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=6, v_segments=2, radius=1)
    bm.transform(T(c) @ align(d) @ Matrix.Rotation(spin, 4, 'Z') @ Matrix.Diagonal(V((r, r, L / 2, 1))))
    return bm


def shard_col(hue, c, d, L):
    D, Mi, Li = HUE[hue][0]
    d = V(d).normalized()
    return lambda v, f: (Mi.lerp(Li, ss(-0.1, 0.5, (v.co - c).dot(d) / L)) if f.index % 2 else D.lerp(Mi, ss(-0.5, 0.3, (v.co - c).dot(d) / L)))


def surf_of(bvh, origin):
    """Ray cast toward the inside from origin + d*4: returns (point, normal) on the surface in direction d."""
    def f(d):
        d = V(d).normalized()
        loc, nrm, *_ = bvh.ray_cast(V(origin) + d * 4, -d)
        assert loc, ('surface miss', d)
        return loc, nrm
    return f


# ================================================================== torso
TC = V((0, 0.12, 1.42))
HIP = V((0, 0.12, 0.85))
bm = boulder(TC, (0.98, 0.76, 0.7), 11, planes=22, cut=(0.8, 0.92), seg=32, rings=18,
             shape=lambda p: V((p.x * (1 + 0.16 * p.z), p.y * (1 + 0.05 * p.z), p.z * (1.0 if p.z > 0 else 0.92))),
             extra=[((0, -1, 0.08), 0.88), ((0, 0, -1), 0.8), ((0, 0.25, 1), 0.92), ((0.7, -0.5, -0.5), 0.85), ((-0.7, -0.5, -0.5), 0.85)])
TORSO = BVHTree.FromBMesh(bm)
tsurf = surf_of(TORSO, TC)
HP, HN = tsurf((0, -1, -0.12))               # the heart sits on the flat chest
HC = HP - HN * 0.0
piece('Torso', bm, stone(), 0.075, flat=True, bone='torso')

# a dark heart-shaped socket, the gold setting and the heart gem (two halves, for the crack)
def heart_pts(n, w, h):
    out = []
    for k in range(n):
        t = k / n * TAU
        x, z = 16 * math.sin(t) ** 3, 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        out.append((x / 16 * w, (z + 2.5) / 14.5 * h))
    return out


HW, HH = 0.23, 0.24
HF = facing(HP, HN)                         # heart frame: local -Y out of the chest, local Z up
hl = lambda x, y, z: HF @ V((x, y, z))
bm = bmesh.new()
outer = [bm.verts.new(hl(x * 1.28, 0.012, z * 1.26)) for x, z in heart_pts(40, HW, HH)]
cen = bm.verts.new(hl(0, 0.012, 0))
for k in range(40):
    bm.faces.new((outer[k], outer[(k + 1) % 40], cen))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
piece('Socket', bm, SOCKET, 0, flat=True, bone='torso')
piece('Setting', loop_tube([hl(x * 1.14, -0.01, z * 1.13) for x, z in heart_pts(36, HW, HH)], HN, 0.034, 6),
      lambda v, f: GOLD_L if (v.co - HP).dot(V((0, 0, 1))) > 0.15 else (GOLD_D if (v.co - HP).dot(HN) > 0.0 else GOLD), 0.022, bone='torso')
for k in range(5):   # little gold prongs round the setting
    x, z = heart_pts(5, HW, HH)[k]
    piece(f'Prong{k}', ellip(hl(x * 1.2, -0.04, z * 1.2), (0.04, 0.03, 0.04), 6, 4), GOLD_L, 0.015, bone='torso')

NH = 28
bm = bmesh.new()
o_ring = [bm.verts.new(hl(x, 0.0, z)) for x, z in heart_pts(NH, HW, HH)]
m_ring = [bm.verts.new(hl(x * 0.62, -0.1, z * 0.62 + 0.005)) for x, z in heart_pts(NH, HW, HH)]
table, back = bm.verts.new(hl(0, -0.1, 0.005)), bm.verts.new(hl(0, 0.06, 0))
for k in range(NH):
    k2 = (k + 1) % NH
    bm.faces.new((o_ring[k], o_ring[k2], m_ring[k2], m_ring[k]))
    bm.faces.new((m_ring[k], m_ring[k2], table))
    bm.faces.new((o_ring[k2], o_ring[k], back))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])


def heart_col(v, f):
    out = f.normal.dot(HN)
    if out > 0.97:
        return ROSE[2].lerp(ROSE[1], 0.35)
    return ROSE[1].lerp(ROSE[2], 0.3) if f.index % 2 else ROSE[0].lerp(ROSE[1], 0.55)


XAX = (HF.to_3x3() @ V((1, 0, 0))).normalized()
for side, tag in ((1, 'R'), (-1, 'L')):
    half = bm.copy()
    geom = half.verts[:] + half.edges[:] + half.faces[:]
    bmesh.ops.bisect_plane(half, geom=geom, plane_co=HP, plane_no=XAX * side, clear_inner=True)
    edges = [e for e in half.edges if e.is_boundary]
    if edges:
        bmesh.ops.contextual_create(half, geom=edges)
    bmesh.ops.recalc_face_normals(half, faces=half.faces[:])
    piece(f'Heart{tag}', half, heart_col, 0.02, GH, flat=True, bone='heart' + tag)
bm.free()
HPIV = HP - HN * 0.12                       # die-only pieces hide here, inside the chest

# the crack (die only): a zig-zag across the heart, built tiny
pts = [(hl(0.035 * (1 if k % 2 else -1) * (0 < k < 6), -0.115, 0.13 - 0.055 * k), 0.016) for k in range(7)]
bm, _ = tube(pts, 6)
bm.transform(scale_about(HPIV, SMALL))
piece('Crack', bm, V((0.32, 0.02, 0.12)), 0, GOO, bone='crack')
# the burst (die only): a big pink-white star and sparkles, built tiny
bm = star_bm(0.62, 8, 0.36, 0.12)
bm.transform(facing(HP + HN * 0.15, HN))
parts = [piece('Burst', bm, lambda v, f: ROSE[2] if (v.co - HP).length < 0.35 else ROSE[1], 0, GH, flat=True)]
for j in range(8):
    a = (j + 0.5) / 8 * TAU
    bm = star_bm(0.13, 4, 0.35, 0.3)
    bm.transform(facing(HP + HN * 0.16, HN) @ T((math.cos(a) * 0.85, 0, math.sin(a) * 0.85)))
    parts.append(piece(f'BurstS{j}', bm, TEAL[2] if j % 2 else ROSE[2], 0, GT if j % 2 else GH, flat=True))
burst = toon.join(parts, 'BurstAll')
burst.data.transform(scale_about(HPIV, SMALL))
put(burst, 'burst')

# glowing veins cracking out from the heart
rnd = random.Random(3)
for i, (a0, a1) in enumerate([((-0.45, -1, 0.3), (-0.95, -0.5, 0.75)), ((0.45, -1, 0.32), (0.95, -0.45, 0.7)),
                              ((-0.4, -1, -0.45), (-0.9, -0.55, -0.55)), ((0.42, -1, -0.4), (0.85, -0.6, -0.65))]):
    d0, d1 = V(a0).normalized(), V(a1).normalized()
    pts = []
    for j in range(8):
        d = d0.slerp(d1, j / 7)
        q, qn = tsurf(d + V((0, 0, rnd.uniform(-0.06, 0.06))))
        pts.append((q + qn * 0.012, 0.024 * (1 - 0.6 * j / 7)))
    bm, _ = tube(pts, 5)
    piece(f'Vein{i}', bm, TEAL[1].lerp(TEAL[2], 0.4), 0.012, GT, bone='torso')

# back ridge: big crystals rising behind the head, and little ones poking out of the stone
for i, (d, up, L, r, hue) in enumerate([((0, 0.7, 0.72), (0, 0.55, 1), 0.95, 0.17, 'a'), ((-0.5, 0.7, 0.55), (-0.45, 0.55, 0.9), 0.72, 0.14, 't'),
                                        ((0.5, 0.7, 0.55), (0.45, 0.55, 0.9), 0.68, 0.13, 't'), ((-0.18, 0.95, 0.25), (-0.2, 1, 0.5), 0.5, 0.11, 'a'),
                                        ((0.22, 0.95, 0.2), (0.25, 1, 0.4), 0.45, 0.1, 'a'), ((0, 0.9, 0.45), (0, 0.9, 0.7), 0.38, 0.09, 't')]):
    q, _ = tsurf(d)
    crystal(f'Back{i}', q - V(up).normalized() * 0.1, up, L, r, hue, 'torso', 0.03, spin=i * 0.7)
for i, (d, L, hue) in enumerate([((-0.95, -0.25, -0.2), 0.22, 't'), ((0.9, -0.3, -0.35), 0.18, 'a'), ((-0.6, -0.65, -0.6), 0.16, 'a'),
                                 ((0.98, 0.2, 0.25), 0.2, 't')]):
    q, qn = tsurf(d)
    crystal(f'Nub{i}', q - qn * 0.04, qn + V((0, 0, 0.4)), L, L * 0.3, hue, 'torso', 0.018, spin=i)

# crystal chips set into the stone: a sparkle texture
CHIPS = []


def chip(name, q, qn, sz, hue, bone):
    d = qn + V((0.0, 0.0, 0.15))
    piece(name, shard_bm(q - qn * 0.01, sz * 1.3, sz, d, spin=len(CHIPS)), shard_col(hue, q, d, sz), 0.012, HUE[hue][1], flat=True, bone=bone)
    CHIPS.append(name)


rnd = random.Random(21)
for i, d in enumerate([(-0.75, -0.5, 0.15), (0.7, -0.55, 0.05), (-0.35, -0.75, -0.55), (0.3, -0.8, -0.6), (-0.85, -0.2, 0.5),
                       (0.8, -0.1, 0.55), (0.05, -0.85, -0.8), (-0.55, -0.6, 0.6)]):
    q, qn = tsurf(d)
    chip(f'Chip{i}', q, qn, rnd.uniform(0.045, 0.07), 'ta'[i % 2], 'torso')

# ================================================================== legs (short and stumpy) with toes
LEGP = {}
for s, tag in ((-1, 'L'), (1, 'R')):
    b = 'leg' + tag
    piece(f'Leg{tag}', boulder((0.47 * s, 0.18, 0.5), (0.31, 0.31, 0.4), 30 + s, planes=10, extra=[((0, 0, -1), 0.7)]), stone(), 0.055, flat=True, bone=b)
    piece(f'Foot{tag}', boulder((0.5 * s, 0.0, 0.15), (0.36, 0.44, 0.16), 34 + s, planes=8, extra=[((0, 0, -1), 0.9), ((0, -1, 0), 0.9)]),
          stone(), 0.05, flat=True, bone=b)
    for k in (-1, 0, 1):
        piece(f'Toe{tag}{k}', boulder((0.5 * s + 0.15 * k, -0.4, 0.09), (0.09, 0.09, 0.08), 40 + k, planes=4, seg=8, rings=5,
                                      extra=[((0, 0, -1), 0.9)]), stone(), 0.03, flat=True, bone=b)
    LEGP[tag] = V((0.86 * s, 0.05, 0.0))

# ================================================================== shoulders with crystal clusters
SHC = {}
for s, tag in ((-1, 'L'), (1, 'R')):
    b = 'sh' + tag
    c = V((1.0 * s, 0.12, 1.98))
    SHC[tag] = c
    bm = boulder(c, (0.48, 0.46, 0.37), 50 + s, planes=12, extra=[((0, 0, -1), 0.8), ((0.3 * s, 0, 1), 0.9)])
    sh_bvh = BVHTree.FromBMesh(bm)
    top = c + V((0.1 * s, 0.04, 0.32))
    hues = ['t', 'a', 't', 't', 'a'] if s < 0 else ['a', 't', 'a', 'a', 't']
    piece(f'Shoulder{tag}', bm, stone(TEAL[1] if s < 0 else AME[1], top, 0.35), 0.065, flat=True, bone=b)
    fan(f'Cl{tag}', top, V((0.42 * s, 0.18, 1)), 0.7, 0.14, hues, b, n=6, seed=7 + s, lean=0.6)

# ================================================================== arms: upper arm, forearm with a rune band, a huge fist
ARM = {}
for s, tag in ((-1, 'L'), (1, 'R')):
    S, E, W = V((1.06 * s, 0.06, 1.86)), V((1.3 * s, -0.06, 1.2)), V((1.42 * s, -0.3, 0.62))
    F = V((1.46 * s, -0.44, 0.36))
    ARM[tag] = (S, E, W, F)
    # upper arm
    d = E - S
    R = align(d).to_3x3()
    bm = boulder((S + E) / 2, (0.28, 0.28, 0.46), 60 + s, planes=10, R=R)
    up_bvh = BVHTree.FromBMesh(bm)
    piece(f'Upper{tag}', bm, stone(), 0.055, flat=True, bone='up' + tag)
    # forearm: bigger, golem style
    d2 = W - E
    R2 = align(d2).to_3x3()
    bm = boulder((E + W) / 2 + V((0, 0, 0.02)), (0.37, 0.37, 0.46), 64 + s, planes=12, R=R2)
    fo_bvh = BVHTree.FromBMesh(bm)
    piece(f'Fore{tag}', bm, stone(), 0.065, flat=True, bone='fore' + tag)
    fsurf = surf_of(fo_bvh, (E + W) / 2)
    for j, dd in enumerate([(s, -0.5, 0.45), (s * 0.3, -1, -0.15)]):
        q, qn = fsurf(dd)
        chip(f'FChip{tag}{j}', q, qn, 0.055, 'at'[j], 'fore' + tag)

    # gold rune bands: on the forearm near the wrist and a thin one on the upper arm
    for name, bvh, A, dd, w, h, bone in ((f'BandF{tag}', fo_bvh, E.lerp(W, 0.62), d2, 0.035, 0.075, 'fore' + tag),
                                         (f'BandU{tag}', up_bvh, S.lerp(E, 0.58), d, 0.028, 0.05, 'up' + tag)):
        Rb = align(dd)
        R3 = Rb.to_3x3()

        def rad(a, bvh=bvh, A=A, R3=R3):
            u = R3 @ V((math.cos(a), math.sin(a), 0))
            loc, *_ = bvh.ray_cast(A + u * 3, -u)
            return ((loc - A).length if loc else 0.3) + 0.012
        bmb = ering(V((0, 0, 0)), rad, w, h, 28, 5)
        bmb.transform(T(A) @ Rb)
        piece(name, bmb, lambda v, f, A=A, dd=dd: GOLD_L if (v.co - A).dot(dd.normalized()) < -h * 0.4 else
              (GOLD_D if (v.co - A).dot(dd.normalized()) > h * 0.5 else GOLD), 0.02, bone=bone)
        # glowing runes on the front of the band
        look = V((0.55 * s, -1, 0.25)).normalized()
        a_best = max((k / 64 * TAU for k in range(64)), key=lambda a: (R3 @ V((math.cos(a), math.sin(a), 0))).dot(look))
        n_r = 3 if h > 0.06 else 2
        for j in range(n_r):
            a = a_best + (j - (n_r - 1) / 2) * 0.62
            u = R3 @ V((math.cos(a), math.sin(a), 0))
            q = A + u * (rad(a) + w * 0.9)
            piece(f'Rune{name}{j}', ellip(q, (h * 0.32, 0.012, h * 0.62), 4, 2, u, spin=0.0 if j % 2 else math.pi / 4),
                  TEAL[2] if j % 2 else TEAL[1], 0, GT, flat=True, bone=bone)

    # the fist: a block of stone, four knuckle rolls with crystals, a thumb
    Rf = Matrix.Rotation(-0.16 * s, 3, 'Z') @ Matrix.Rotation(0.12, 3, 'X')
    fl = lambda x, y, z, Rf=Rf, F=F: F + Rf @ V((x, y, z))
    piece(f'Fist{tag}', boulder(F, (0.36, 0.33, 0.3), 70 + s, planes=10, R=Rf, extra=[((0, -1, 0), 0.85), ((0, 0, 1), 0.88)]),
          stone(), 0.065, flat=True, bone='fist' + tag)
    for k, x in enumerate((-0.22, -0.075, 0.075, 0.22)):
        piece(f'Knuckle{tag}{k}', boulder(fl(x, -0.27, 0.05), (0.085, 0.11, 0.12), 80 + k, planes=5, seg=10, rings=6, R=Rf),
              stone(), 0.03, flat=True, bone='fist' + tag)
        L = 0.31 if k in (1, 2) else 0.25
        crystal(f'KC{tag}{k}', fl(x, -0.3, 0.12), Rf @ V((0.12 * (x / 0.22), -0.55, 1)), L, 0.068, 't' if (k + (s > 0)) % 2 else 'a',
                'fist' + tag, 0.02, spin=k)
    piece(f'Thumb{tag}', boulder(fl(-0.32 * s, -0.16, -0.02), (0.11, 0.14, 0.1), 90 + s, planes=5, seg=10, rings=6, R=Rf),
          stone(), 0.03, flat=True, bone='fist' + tag)

# ================================================================== head
H = V((0, -0.32, 2.34))
NECK = V((0, -0.12, 1.98))
bm = boulder(H, (0.68, 0.56, 0.52), 5, planes=12, cut=(0.84, 0.95), seg=28, rings=16,
             shape=lambda p: V((p.x * (1 + 0.1 * max(0.0, -p.z)), p.y, p.z)),
             extra=[((0, -1, -0.04), 0.86), ((0, 0, 1), 0.88), ((0, 0, -1), 0.86)])
HEAD = BVHTree.FromBMesh(bm)
HEADOBJS = [piece('Head', bm, stone(), 0.07, flat=True)]


def hsurf(x, z):
    loc, nrm, *_ = HEAD.ray_cast(V((x, -10, z)), V((0, 1, 0)))
    assert loc and nrm.y < 0, ('face miss', x, z)
    return loc, nrm


def hput(o, bone='head'):
    HEADOBJS.append((o, bone))
    return o


HEADOBJS = [(HEADOBJS[0], 'head')]
EZ, EX, ES = H.z + 0.03, 0.29, 0.152
EYEP = {}
for s, tag in ((-1, 'L'), (1, 'R')):
    p, n = hsurf(EX * s, EZ)
    hput(piece(f'EyeSock{tag}', ellip(p - n * 0.004, (ES * 1.32, 0.03, ES * 1.22), 18, 10, n), SOCKET, 0, flat=False))
    ic = p + n * 0.02

    def iris(v, f, ic=ic):
        r = (v.co - ic).length / ES
        c = TEAL[2].lerp(TEAL[1], ss(0.1, 0.6, r)).lerp(TEAL[0], ss(0.75, 1.0, r))
        return c.lerp(TEAL[2], 0.25) if f.index % 2 else c
    hput(piece(f'Iris{tag}', ellip(ic, (ES, ES * 0.5, ES * 1.08), 10, 6, n), iris, 0.014, GT, flat=True), 'eye' + tag)
    hput(piece(f'Pupil{tag}', ellip(ic + n * 0.05 + V((-0.012 * s, 0, -0.01)), (ES * 0.42, ES * 0.2, ES * 0.6), 14, 8, n), INK), 'eye' + tag)
    hput(piece(f'ShineA{tag}', ellip(ic + n * 0.072 + V((-0.4 * ES, 0, 0.42 * ES)), (ES * 0.27, 0.015, ES * 0.3), 10, 6, n), WHITE), 'eye' + tag)
    hput(piece(f'ShineB{tag}', ellip(ic + n * 0.07 + V((0.32 * ES, 0, -0.38 * ES)), (ES * 0.13, 0.012, ES * 0.13), 8, 5, n), WHITE), 'eye' + tag)
    EYEP[tag] = p - n * 0.08
    # X eye for the die action, built tiny inside the head
    xs = []
    for k in (-1, 1):
        bm = rbox((ES * 0.95, 0.02, 0.028), 0.5, 1)
        bm.transform(facing(p + n * 0.045, n) @ Matrix.Rotation(k * 0.8, 4, 'Y'))
        xs.append(piece(f'X{tag}{k}', bm, INK))
    xo = toon.join(xs, f'X{tag}')
    xo.data.transform(scale_about(EYEP[tag], SMALL))
    hput(xo, 'x' + tag)
    # heavy stone brow, low over the middle: grumpy
    bp, bn = hsurf(EX * s * 0.95, EZ + ES * 1.55)
    hput(piece(f'Brow{tag}', boulder(bp + bn * 0.05 + V((0, 0, 0.0)), (0.24, 0.12, 0.088), 95 + s, planes=6, seg=14, rings=8,
                                     R=(Matrix.Rotation(-0.36 * s, 3, 'Y') @ Matrix.Rotation(0.15 * s, 3, 'Z'))), stone(), 0.035, flat=True))
    # blush
    q, qn = hsurf(0.42 * s, EZ - 0.19)
    hput(piece(f'Blush{tag}', ellip(q - qn * 0.006, (0.1, 0.02, 0.055), 12, 8, qn, spin=-0.25 * s), BLUSH))

# the mouth: a wide frown with blocky teeth, the two outer bottom ones poking up
MZ = H.z - 0.235
p, n = hsurf(0, MZ)
MW, MH = 0.31, 0.088
bm = rbox((MW, 0.035, MH), 0.85, 3)
for v in bm.verts:
    v.co.z -= 0.09 * (v.co.x / MW) ** 2
bm.transform(facing(p - n * 0.006, n))
hput(piece('Mouth', bm, MOUTHC, 0.016))
MF = facing(p + n * 0.012, n)
for k, (x, top, hh, ww) in enumerate([(-0.215, False, 0.085, 0.05), (-0.075, False, 0.052, 0.046), (0.075, False, 0.052, 0.046), (0.215, False, 0.085, 0.05),
                                      (-0.13, True, 0.042, 0.042), (0.13, True, 0.042, 0.042)]):
    curve = -0.09 * (x / MW) ** 2
    z = (0.84 * MH - hh if top else -0.77 * MH + hh) + curve
    bm = rbox((ww, 0.022, hh), 0.35, 1)
    bm.transform(MF @ T((x, 0, z)))
    zc = MF @ V((x, 0, z))
    hput(piece(f'Tooth{k}', bm, lambda v, f, zc=zc: TOOTH if (v.co.z > zc.z) != top else TOOTH.lerp(TOOTH_D, 0.5), 0.012))

# the crown: a gold circlet with a teal gem and a ring of crystals growing out of the head
CZ = H.z + 0.41


def hrad(a):
    d = V((math.cos(a), math.sin(a), 0))
    loc, *_ = HEAD.ray_cast(V((0, H.y, CZ)) + d * 3, -d)
    return (loc - V((0, H.y, CZ))).length + 0.01 if loc else 0.5


bm = ering(V((0, H.y, CZ)), hrad, 0.035, 0.05, 40, 6)
hput(piece('Circlet', bm, lambda v, f: GOLD_L if v.co.z > CZ + 0.025 else (GOLD_D if v.co.z < CZ - 0.03 else GOLD), 0.022))
for k in range(16):   # little gold studs
    a = k / 16 * TAU
    q = V((math.cos(a) * (hrad(a) + 0.035), H.y + math.sin(a) * (hrad(a) + 0.035), CZ))
    hput(piece(f'Stud{k}', ellip(q, (0.022,) * 3, 6, 4), GOLD_L, 0))
q = V((0, H.y - hrad(-math.pi / 2) - 0.045, CZ + 0.005))
hput(piece('CircletGem', ellip(q, (0.065, 0.04, 0.085), 6, 4, V((0, -1, 0.2))), lambda v, f: TEAL[2] if f.index % 2 else TEAL[1], 0.016, GT, flat=True))
for i, (x, y, d, L, r, hue) in enumerate([(0.0, -0.22, (0, 0.18, 1), 0.56, 0.13, 'a'), (-0.24, -0.26, (-0.5, 0.05, 1), 0.44, 0.1, 't'),
                                          (0.24, -0.26, (0.5, 0.05, 1), 0.44, 0.1, 't'), (-0.4, -0.12, (-0.9, 0.15, 1), 0.3, 0.075, 'a'),
                                          (0.4, -0.12, (0.9, 0.15, 1), 0.3, 0.075, 'a'), (0.0, -0.02, (0, 0.6, 1), 0.36, 0.09, 't')]):
    base = V((x, H.y + y + 0.18, CZ - 0.02))
    hput(crystal(f'Crown{i}', base, d, L, r, hue, None, 0.025, spin=i * 0.4))

TILT = T(H) @ Matrix.Rotation(-0.24, 4, 'X') @ T(-H)
for o, bone in HEADOBJS:
    o.data.transform(TILT)
    put(o, bone)
for tag in EYEP:
    EYEP[tag] = TILT @ EYEP[tag]

# ================================================================== presence: orbiting shards, ground crystals, rubble
ORB = V((0, 0.05, 1.5))
SHP = []
for i in range(6):
    a = i / 6 * TAU + 0.3
    c = ORB + V((math.cos(a) * 1.98, math.sin(a) * 1.98, 0.22 * math.sin(2 * a + 0.5)))
    L, r, hue = (0.42, 0.085, 't') if i % 2 == 0 else (0.32, 0.07, 'a')
    d = V((0.3 * math.cos(a + 1.2), 0.3 * math.sin(a + 1.2), 1))
    piece(f'Shard{i}', shard_bm(c, L, r, d, spin=i), shard_col(hue, c, d, L), 0.022, HUE[hue][1], flat=True, bone=f'shard{i}')
    SHP.append(c)

for g, (c, up, L, r, hues, n, seed) in enumerate([(V((-2.1, -0.7, 0)), (-0.2, -0.1, 1), 0.62, 0.12, ['t', 't', 'a'], 5, 1),
                                                   (V((2.15, 0.25, 0)), (0.25, 0, 1), 0.55, 0.11, ['a', 'a', 't'], 5, 2),
                                                   (V((-1.0, -1.42, 0)), (-0.1, -0.2, 1), 0.36, 0.08, ['a', 't'], 4, 3),
                                                   (V((1.12, -1.38, 0)), (0.15, -0.2, 1), 0.34, 0.08, ['t', 'a'], 3, 4),
                                                   (V((-0.4, 1.4, 0)), (0, 0.3, 1), 0.5, 0.1, ['t', 'a'], 4, 5)]):
    fan(f'G{g}', c, up, L, r, hues, 'root', n=n, seed=seed, lean=0.65)
    piece(f'GRock{g}', boulder(c + V((0, 0.05, 0.02)), (0.22, 0.2, 0.1), 100 + g, planes=6, seg=10, rings=6, extra=[((0, 0, -1), 0.3)]),
          stone(), 0.03, flat=True, bone='root')
for i, (x, y, sz) in enumerate([(-1.75, -1.15, 0.09), (-0.45, -1.3, 0.07), (0.45, -1.55, 0.08), (1.8, -0.75, 0.1), (1.7, 0.95, 0.08),
                                (-1.6, 0.7, 0.09), (0.3, 1.5, 0.07), (2.2, -0.35, 0.06)]):
    piece(f'Pebble{i}', boulder((x, y, sz * 0.5), (sz, sz * 0.9, sz * 0.7), 120 + i, planes=5, seg=8, rings=5, extra=[((0, 0, -1), 0.5)]),
          stone(), 0.022, flat=True, bone='root')

# gems that burst out on death: built inside the torso
GEMS = []
for i, (o, hue) in enumerate([((-0.25, 0.0, 0.05), 't'), ((0.25, 0.05, 0.0), 'a'), ((0.0, 0.15, 0.2), 'h'), ((-0.1, 0.2, -0.2), 't'), ((0.15, 0.1, -0.15), 'a')]):
    c = TC + V(o)
    piece(f'Gem{i}', shard_bm(c, 0.26, 0.11, V((0, 0, 1)), spin=i), shard_col(hue, c, V((0, 0, 1)), 0.26), 0.02, HUE[hue][1], flat=True, bone=f'gem{i}')
    GEMS.append(c)

mesh = toon.join(PARTS, 'Golem')
tris = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
zs = [v.co.z for v in mesh.data.vertices]
print('TRIS', tris, 'VERTS', len(mesh.data.vertices), 'HEIGHT', round(max(zs) - min(zs), 3))
assert tris < 40000, tris

# ================================================================== rig: unparented bones, animated by world-space deltas
bones = {'root': ((0, 0, 0), (0, 0, 0.3), None), 'torso': (tuple(HIP), tuple(HIP + V((0, 0, 0.8))), None),
         'head': (tuple(NECK), tuple(NECK + V((0, 0, 0.5))), None)}
for tag in ('L', 'R'):
    S, E, W, F = ARM[tag]
    bones['leg' + tag] = (tuple(LEGP[tag]), tuple(LEGP[tag] + V((0, 0, 0.4))), None)
    bones['sh' + tag] = (tuple(SHC[tag]), tuple(SHC[tag] + V((0, 0, 0.4))), None)
    bones['up' + tag] = (tuple(S), tuple(S + V((0, 0, 0.3))), None)
    bones['fore' + tag] = (tuple(E), tuple(E + V((0, 0, 0.3))), None)
    bones['fist' + tag] = (tuple(F), tuple(F + V((0, 0, 0.3))), None)
    bones['eye' + tag] = (tuple(EYEP[tag]), tuple(EYEP[tag] + V((0, 0, 0.2))), None)
    bones['x' + tag] = (tuple(EYEP[tag]), tuple(EYEP[tag] + V((0, 0, 0.2))), None)
    bones['heart' + tag] = (tuple(HP), tuple(HP + V((0, 0, 0.2))), None)
bones['crack'] = (tuple(HPIV), tuple(HPIV + V((0, 0, 0.2))), None)
bones['burst'] = (tuple(HPIV), tuple(HPIV + V((0, 0, 0.2))), None)
for i, c in enumerate(SHP):
    bones[f'shard{i}'] = (tuple(c), tuple(c + V((0, 0, 0.2))), None)
for i, c in enumerate(GEMS):
    bones[f'gem{i}'] = (tuple(c), tuple(c + V((0, 0, 0.2))), None)
r = toon.rig('CrystalGolem', bones, [(mesh, {})])


def key_action(name, frames, fn):
    """fn(frame) -> {bone: world-space delta matrix}. Bones are unparented, so pose = delta @ rest. Keys every channel."""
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


def beat(t):
    """Lub-dub, twice per loop."""
    x = (t * 2) % 1
    return math.exp(-((x - 0.12) / 0.045) ** 2) + 0.6 * math.exp(-((x - 0.3) / 0.05) ** 2)


# ---- idle: heavy breaths, heartbeat, orbiting shards, fists clenching in turn, a slow look around
def idle(f):
    w = TAU * f / 48
    b = math.sin(w)
    Db = scale_about(HIP, (1 + 0.022 * b, 1 + 0.022 * b, 1 + 0.045 * b))
    up = T((0, 0, 0.055 * b))
    Dh = up @ rot_about(NECK, (0.05 * math.sin(w + 1.0), 0, 0.26 * math.sin(w - 0.6)))
    Dheart = Db @ scale_about(HP, 1 + 0.18 * beat(f / 48))
    k = {'torso': Db, 'head': Dh, 'eyeL': Dh, 'eyeR': Dh, 'xL': Dh, 'xR': Dh, 'heartL': Dheart, 'heartR': Dheart,
         'crack': Db, 'burst': Db}
    for s, tag in ((-1, 'L'), (1, 'R')):
        S, E, W, F = ARM[tag]
        c = max(0.0, math.sin(w + 0.4 + (math.pi if s > 0 else 0))) ** 4
        k['sh' + tag] = up @ rot_about(SHC[tag], (0, 0.035 * s * b, 0))
        Du = up @ rot_about(S, (0.05 * math.sin(w + 1.3 + 0.6 * s), 0.03 * s * b, 0))
        Df = Du @ rot_about(E, (0.03 * math.sin(w + 2.0) - 0.1 * c, 0, 0))
        k['up' + tag], k['fore' + tag] = Du, Df
        k['fist' + tag] = Df @ rot_about(F, (0.22 * c, 0, 0)) @ scale_about(F, 1 - 0.07 * c)
    for i, c in enumerate(SHP):
        k[f'shard{i}'] = rot_about(ORB, (0, 0, w)) @ T((0, 0, 0.08 * math.sin(2 * w + i * 1.1))) @ rot_about(c, (0, 0, 2 * w))
    return k


key_action('idle', range(0, 49), idle)


# ---- die: shudder, the heart swells and cracks with a burst, eyes go X, the golem crumbles into a pile,
#      gems pop out and bounce, the head drops on top of the heap
ND = 36


def fly(P0, P1, t0, t1, p, h, hops=((0.09, 0.14), (0.06, 0.05))):
    """Ballistic hop from P0 to P1 over [t0, t1] (apex lift h), then little bounces in place. Returns (pos, progress)."""
    P0, P1 = V(P0), V(P1)
    if p <= t0:
        return P0, 0.0
    if p < t1:
        s = (p - t0) / (t1 - t0)
        q = P0.lerp(P1, s)
        q.z += 4 * h * s * (1 - s)
        return q, s
    q, t = P1.copy(), t1
    for dur, ht in hops:
        if p < t + dur:
            u = (p - t) / dur
            q.z += 4 * ht * u * (1 - u)
            break
        t += dur
    return q, 1.0


def shake(f, p):
    sh = bump(0, 0.3, p)
    return rot_about(HIP, (0.05 * sh * math.sin(f * 2.3), 0.04 * sh * math.sin(f * 3.1 + 1), 0)) @ \
        scale_about(HIP, (1 + 0.05 * sh, 1 + 0.05 * sh, 1 - 0.03 * sh))


def torso_d(p):
    k = ss(0.34, 0.62, p)
    return T((0, 0, -0.7 * ein(0.32, 0.56, p) + 0.07 * bump(0.56, 0.66, p))) @ rot_about(HIP, (-0.45 * k, 0.1 * k, 0.15 * k))


HEAD_LAND, HEAD_ROT = V((0.12, -1.05, 0.55)), V((-0.85, 0.2, 0.4))   # head rolls off and lands face-up in front


def die(f):
    p = f / ND
    Dsk = shake(f, p)
    Db = torso_d(p) @ Dsk
    k = {'torso': Db, 'crack': Dsk @ scale_about(HPIV, max(0.001, (1 / SMALL) * ss(0.1, 0.15, p) * (1 - ss(0.22, 0.26, p))))}
    k['burst'] = T(HPIV) @ Matrix.Rotation(1.4 * p, 4, HN) @ T(-HPIV) @ scale_about(HPIV, max(0.001, (1 / SMALL) * 1.15 * bump(0.14, 0.38, p)))
    # head: jerks up in alarm, pops off as the body drops, then lands in front of the heap face-up and dizzy
    pos, u = fly(H, HEAD_LAND, 0.42, 0.68, p, 0.45, ((0.1, 0.14), (0.07, 0.05)))
    pos.z += 0.12 * bump(0.28, 0.44, p)
    Dh = T(pos - H) @ rot_about(H, (HEAD_ROT.x * u - 0.25 * bump(0, 0.24, p) + 0.12 * bump(0.68, 0.8, p), HEAD_ROT.y * u,
                                    HEAD_ROT.z * u + 0.15 * bump(0.76, 0.96, p))) @ (Dsk if p < 0.3 else I4)
    k['head'] = Dh
    for tag in ('L', 'R'):
        es = max(0.001, (1 + 0.45 * bump(0, 0.24, p)) * (1 - ss(0.22, 0.27, p)))
        k['eye' + tag] = Dh @ scale_about(EYEP[tag], es)
        k['x' + tag] = Dh @ scale_about(EYEP[tag], max(0.001, (1 / SMALL) * ss(0.21, 0.26, p) * (1 + 0.3 * bump(0.24, 0.38, p))))
    # heart: swells, splits in two, the halves drop in front of the heap
    swell = scale_about(HP, 1 + 0.35 * bump(0, 0.22, p))
    sp = ss(0.18, 0.28, p)
    for s, tag in ((-1, 'L'), (1, 'R')):
        land = V((0.8 * s, -1.3, 0.08))
        pos, u = fly(HP, land, 0.3, 0.54, p, 0.3, ((0.08, 0.1), (0.05, 0.03)))
        k['heart' + tag] = T(pos - HP) @ rot_about(HP, (-1.45 * u, 0, 0.5 * s * sp + 1.2 * s * u)) @ T(XAX * s * 0.1 * sp) @ swell @ \
            (Dsk if p < 0.3 else I4)
    # limbs
    for s, tag in ((-1, 'L'), (1, 'R')):
        S, E, W, F = ARM[tag]
        fl = 0.3 * bump(0, 0.3, p) * math.sin(f * 1.7 + s)
        Dfl = rot_about(S, (fl, -s * 0.15 * bump(0, 0.3, p), 0))
        k['leg' + tag] = T((0, 0, -0.12 * ss(0.32, 0.5, p))) @ rot_about(LEGP[tag], (0.15 * ein(0.32, 0.52, p), s * 1.3 * ein(0.32, 0.52, p) - s * 0.12 * bump(0.52, 0.62, p), 0))
        # shoulder rocks tumble off to the sides
        land = SHC[tag] + V((0.5 * s, 0.35, 0)); land.z = 0.36
        pos, u = fly(SHC[tag], land, 0.36, 0.6, p, 0.3, ((0.08, 0.1), (0.05, 0.03)))
        k['sh' + tag] = T(pos - SHC[tag]) @ rot_about(SHC[tag], (0.5 * u, s * 1.1 * u, 0)) @ (Dsk if p < 0.3 else I4)
        # upper arms fall straight down beside the heap
        UC = (S + E) / 2
        land = V((UC.x * 1.3, UC.y + 0.25, 0.3))
        pos, u = fly(UC, land, 0.4, 0.62, p, 0.1, ((0.07, 0.08), (0.05, 0.02)))
        k['up' + tag] = T(pos - UC) @ rot_about(UC, (0.5 * u, s * 1.45 * u, 0)) @ Dfl
        # forearm and fist topple outward over the fist
        PV = V((F.x + s * 0.3, F.y, 0.0))
        Dfo = rot_about(PV, (0, s * 1.35 * ein(0.36, 0.58, p) - s * 0.1 * bump(0.58, 0.7, p), 0)) @ Dfl
        k['fore' + tag] = Dfo
        k['fist' + tag] = Dfo @ scale_about(F, 1 + 0.12 * bump(0.0, 0.2, p))
    # orbiting shards lose their pull and drop, one after another
    for i, c in enumerate(SHP):
        t0 = 0.12 + 0.05 * i
        land = V((c.x * 1.05, c.y * 1.05, 0.08))
        pos, u = fly(c, land, t0, t0 + 0.24, p, 0.08, ((0.07, 0.12), (0.05, 0.04)))
        k[f'shard{i}'] = T(pos - c) @ rot_about(c, (math.pi / 2 * u, 0, 3 * u))
    # gems pop out of the crumbling body and bounce away
    for i, c in enumerate(GEMS):
        t0 = 0.4 + 0.035 * i
        a = math.radians(-170 + 40 * i)
        land = V((math.cos(a) * (1.7 + 0.2 * (i % 2)), math.sin(a) * (1.55 + 0.2 * (i % 2)) - 0.1, 0.1))
        start = torso_d(t0) @ c
        if p <= t0:
            k[f'gem{i}'] = torso_d(p)
        else:
            pos, u = fly(start, land, t0, t0 + 0.24, p, 1.1 + 0.15 * (i % 3), ((0.09, 0.2), (0.06, 0.06)))
            k[f'gem{i}'] = T(pos - c) @ rot_about(c, ((math.pi / 2 + TAU) * u, 0, TAU * u))
    return k


key_action('die', range(0, ND + 1), die)
toon.export(r, 'boss-golem')
