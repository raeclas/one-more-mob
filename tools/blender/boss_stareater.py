# Star Eater, the void zone boss: the showpiece version of the round cosmic glutton in elem_bosses.stareater.
# Nebula skin with glowing constellations, three eyes (glowing irises, sparkle highlights, heavy lids), a deep maw cut
# into the body with a galaxy and stars inside and two rows of teeth, crescent-moon horns, a floating constellation
# crown, a banded planet ring, an asteroid belt, a bitten star in one hand and a golden fork in the other.
# Exports field3d/assets/bosses/boss-stareater.glb (actions 'idle' 48f loop, 'die' 36f).
# Run: blender --background --python tools/blender/boss_stareater.py
import sys, os, math, random, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import drop, part, facets, lerp3
from elem_bosses import bezier, torus, tube, smooth
from mathutils import Vector as V, Matrix, Euler, noise
from mathutils.bvhtree import BVHTree

toon.reset()
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
GOO = toon.mat('Goo', (1, 1, 1), 0.35, vcol=True)
OUT = toon.outline_mat((0.04, 0.01, 0.1))
GLOW = toon.mat('Glow', (1, 1, 1), 0.4, emit=(0.8, 0.75, 0.65), vcol=True)   # vertex colour + a constant glow
GM, GL = [GOO, OUT], [GLOW, OUT]

# palette
DEEP, MID, HIGH = V((0.07, 0.04, 0.22)), V((0.24, 0.13, 0.56)), V((0.46, 0.3, 0.88))
NEBP, NEBB, BLUSH = V((0.86, 0.36, 0.78)), V((0.3, 0.62, 1.0)), V((0.95, 0.45, 0.75))
LAV, INKC, WHITE = V((0.82, 0.72, 1.0)), V((0.05, 0.02, 0.1)), V((1, 1, 1))
GOLD, GOLD2, STARC, SKY = V((1.0, 0.72, 0.25)), V((1.0, 0.92, 0.6)), V((1.0, 0.95, 0.72)), V((0.72, 0.9, 1.0))

C = V((0, 0, 1.6))     # body centre
TILT = -0.33           # the whole head tips its face up toward the camera
T = Matrix.Translation(C) @ Matrix.Rotation(TILT, 4, 'X') @ Matrix.Translation(-C)
UP = (T.to_3x3() @ V((0, 0, 1))).normalized()


def dirn(*a):
    return V(a).normalized()


def const(c):
    return lambda v: c


def vg(o, **w):
    """Vertex groups (one per bone) on a part built in world space: bone=1.0 or bone=fn(co)."""
    for b, fn in w.items():
        g = o.vertex_groups.new(name=b)
        for v in o.data.vertices:
            x = fn(v.co) if callable(fn) else fn
            if x > 0:
                g.add([v.index], x, 'REPLACE')
    return o


def ell(name, mats, M, S, col, hull=0.0, seg=16, rings=10, cut=None, smooth_=True):
    """Unit sphere with poles on local Y, optionally cut by a plane (normal, offset; the normal's side is kept),
    scaled by S and placed by matrix M."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    bm.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    if cut:
        nrm = V(cut[0]).normalized()
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=nrm * cut[1], plane_no=nrm, clear_inner=True)
    for v in bm.verts:
        v.co = M @ V((v.co.x * S[0], v.co.y * S[1], v.co.z * S[2]))
    return part(name, bm, mats, col, hull, smooth_)


def star_bm(r, k=4, inner=0.42, thick=0.3, sub=1, bite=None):
    """A puffy k-point star in the XZ plane facing -Y. bite=(x, z, radius) takes a round bite out of the outline."""
    tips = [V((math.sin(j * math.pi / k) * (r if j % 2 == 0 else r * inner), 0, math.cos(j * math.pi / k) * (r if j % 2 == 0 else r * inner))) for j in range(2 * k)]
    ring = [a.lerp(tips[(j + 1) % (2 * k)], s / sub) for j, a in enumerate(tips) for s in range(sub)]
    if bite:
        bc = V((bite[0], 0, bite[1]))
        for p in ring:
            d = p - bc
            if d.length < bite[2]:
                a = math.atan2(d.z, d.x)
                p[:] = bc + d.normalized() * bite[2] * (1 + 0.1 * abs(math.sin(a * 3)))   # scalloped tooth marks
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ring]
    f, b = bm.verts.new(V((0, -r * thick, 0))), bm.verts.new(V((0, r * thick, 0)))
    for j in range(len(vs)):
        bm.faces.new((vs[j], vs[(j + 1) % len(vs)], f))
        bm.faces.new((vs[(j + 1) % len(vs)], vs[j], b))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def place(bm, M):
    bm.transform(M)
    return bm


def facing(p, n, spin=0.0):
    """Matrix putting a -Y-facing piece at p, facing along n."""
    return Matrix.Translation(p) @ n.to_track_quat('-Y', 'Z').to_matrix().to_4x4() @ Matrix.Rotation(spin, 4, 'Y')


def loop_tube(pts, nrms, radii, M=8):
    """Closed tube along a loop of points; ring frames follow the given surface normals."""
    bm = bmesh.new()
    n, rings = len(pts), []
    for i in range(n):
        t = (pts[(i + 1) % n] - pts[i - 1]).normalized()
        a = (nrms[i] - t * nrms[i].dot(t)).normalized()
        b = t.cross(a)
        rings.append([bm.verts.new(pts[i] + (a * math.cos(k / M * math.tau) + b * math.sin(k / M * math.tau)) * radii[i]) for k in range(M)])
    for i in range(n):
        p, q = rings[i], rings[(i + 1) % n]
        for k in range(M):
            bm.faces.new((p[k], p[(k + 1) % M], q[(k + 1) % M], q[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


# ================================================================== body
BUMPS = [(dirn(0.78, -0.55, -0.22), 0.13, 0.42), (dirn(-0.78, -0.55, -0.22), 0.13, 0.42),   # jowls
         (dirn(0, -0.7, -0.72), 0.08, 0.45)]                                                 # chin
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=56, v_segments=32, radius=1)
for v in bm.verts:
    d = v.co.normalized()
    k = 1 + sum(a * math.exp(-((d - b).length / w) ** 2) for b, a, w in BUMPS)
    pear = 1 + 0.07 * math.exp(-((d.z + 0.3) / 0.5) ** 2)
    v.co = C + V((d.x * 1.08 * pear, d.y * pear, d.z * 1.02)) * k
TREE = BVHTree.FromBMesh(bm)


def surf(x, z):
    loc, nrm, *_ = TREE.ray_cast(V((x, -10, z)), V((0, 1, 0)))
    assert loc, ('surface miss', x, z)
    return loc, nrm


def surf_dir(d):
    loc, nrm, *_ = TREE.ray_cast(C + d * 4, -d)
    return loc, nrm


# --- the mouth: a lopsided grin outline on the front, cut through the body
MW, MZ, MH = 0.66, 1.5, 0.6


def top(x):
    u = x / MW
    return MZ + 0.11 * u * u + 0.035 * u


def bot(x):
    u = x / MW
    return top(x) - MH * max(0.0, 1 - u * u) ** 0.65


def outline(n):
    xs = [-math.cos(math.pi * i / n) * MW for i in range(n)]
    return [(x, top(x)) for x in xs] + [(-x, bot(-x)) for x in xs]


inner = [v for v in bm.verts if v.co.y < 0 and abs(v.co.x) < MW and bot(v.co.x) < v.co.z < top(v.co.x)]
bmesh.ops.delete(bm, geom=list({f for v in inner for f in v.link_faces}), context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
DENSE = outline(400)
for v in bm.verts:   # snap the jagged hole edge onto the grin outline
    if v.is_boundary:
        x, z = min(DENSE, key=lambda p: (p[0] - v.co.x) ** 2 + (p[1] - v.co.z) ** 2)
        v.co = surf(x, z)[0]


def body_col(v):
    p = v.co - C
    d = p.normalized()
    c = lerp3([(0, DEEP), (0.5, MID), (1, HIGH)], 0.5 + 0.5 * d.z - 0.12 * d.y)
    back = smooth(-0.55, 0.2, d.y + 0.35 * d.z)   # nebula on the top, sides and back, never across the face
    c = c.lerp(NEBP, back * smooth(0.0, 0.5, noise.noise(p * 1.1 + V((2.3, 0.7, 5.1)))) * 0.55)
    return c.lerp(NEBB, back * smooth(0.1, 0.55, noise.noise(p * 1.5 + V((9.1, 3.3, 1.7)))) * 0.45)


def jaw_w(co):
    x, y, z = co
    d = top(max(-MW, min(MW, x))) - 0.05 - z
    return smooth(0.0, 0.25, d) * (1 - smooth(-0.35, 0.3, y)) * (1 - smooth(0.75, 1.15, abs(x)))


CORE_PARTS = []


def core_part(o, bone=None, jaw=False):
    if jaw:
        vg(o, core=lambda co: 1 - jaw_w(co), jaw=jaw_w)
    else:
        vg(o, **{bone or 'core': 1.0})
    CORE_PARTS.append(o)
    return o


core_part(part('Body', bm, GM, body_col, 0.07), jaw=True)

# --- the maw: a bowl cut into the body, flesh at the lips fading into a galaxy at the back
O = outline(48)
RIM = [surf(x, z) for x, z in O]
YB = min(p.y for p, _ in RIM) + 0.8
CX, CZ = 0.0, MZ - MH * 0.5 + 0.05
K = 12
bm = bmesh.new()
info, rings = {}, []
for k in range(K):
    ph = k / K * math.pi / 2
    s, c = math.sin(ph), math.cos(ph)
    ring = []
    for (x, z), (p, _) in zip(O, RIM):
        v = bm.verts.new(V((CX + (x - CX) * c, p.y + (YB - p.y) * s, CZ + (z - CZ) * c)))
        info[v] = (s, c, math.atan2(z - CZ, x))
        ring.append(v)
    rings.append(ring)
back = bm.verts.new(V((CX, YB, CZ)))
info[back] = (1.0, 0.0, 0.0)
n = len(O)
for a, b in zip(rings, rings[1:]):
    for i in range(n):
        bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
for i in range(n):
    bm.faces.new((rings[-1][i], rings[-1][(i + 1) % n], back))
bm.normal_update()
if back.link_faces[0].normal.y > 0:   # faces must look out of the mouth
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
MAW_PTS = {(k, i): rings[k][i].co.copy() for k in range(K) for i in range(n)}
FLESH, VOID, ARMC, GCORE = V((0.42, 0.08, 0.3)), V((0.03, 0.01, 0.08)), V((0.38, 0.17, 0.7)), V((0.9, 0.62, 1.0))


def maw_col(v):
    s, rad, th = info[v]
    c = FLESH.lerp(VOID, smooth(0.0, 0.3, s))
    arm = 0.5 + 0.5 * math.sin(2 * th + 8 * rad)
    c = c.lerp(ARMC, smooth(0.2, 0.6, s) * arm ** 3)
    return c.lerp(GCORE, 1 - smooth(0.0, 0.3, rad))


core_part(part('Maw', bm, [GOO], maw_col, 0, smooth=False), jaw=True)

# lips: a rolled rim along the cut, fuller on the bottom
radii = [0.036 if i < n // 2 else 0.036 + 0.024 * (1 - (O[i][0] / MW) ** 2) for i in range(n)]
core_part(part('Lips', loop_tube([p for p, _ in RIM], [q for _, q in RIM], radii, 8), GM,
               lambda v: V((0.55, 0.3, 0.86)), 0.03), jaw=True)


def tooth(name, base, d, r, h, col):
    bm = drop(V((0, 0, 0)), r, h, 0.6, up=True, seg=10, rings=6, k=1.1)
    bm.transform(Matrix.Translation(base) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    return part(name, bm, GM, col, 0.016)


def tooth_col(base, h):
    return lambda v: LAV.lerp(V((1, 0.98, 0.94)), smooth(0.0, h * 0.8, (v.co - base).length))


for i, (u, r, h) in enumerate([(-0.84, 0.045, 0.12), (-0.62, 0.06, 0.17), (-0.37, 0.085, 0.3), (-0.13, 0.055, 0.15),
                               (0.11, 0.055, 0.15), (0.36, 0.085, 0.31), (0.6, 0.06, 0.17), (0.83, 0.045, 0.12)]):
    p, nr = surf(u * MW, top(u * MW))
    base = p - nr * 0.03
    core_part(tooth(f'ToothU{i}', base, dirn(0, 0.3, -1), r, h, tooth_col(base, h)))
for i, (u, r, h) in enumerate([(-0.6, 0.045, 0.12), (-0.33, 0.055, 0.15), (-0.06, 0.05, 0.13), (0.22, 0.055, 0.15), (0.48, 0.05, 0.12)]):
    p, nr = surf(u * MW, bot(u * MW))
    base = p - nr * 0.03
    core_part(tooth(f'ToothL{i}', base, dirn(0, 0.35, 1), r, h, tooth_col(base, h)), jaw=True)
for i in (12, 18, 24, 30, 36):   # a second, smaller row further in on the palate
    base = MAW_PTS[(2, i)]
    core_part(tooth(f'ToothI{i}', base, dirn(0, -0.25, -1), 0.04, 0.11, lambda v: V((0.62, 0.55, 0.8))))

# stars in the throat, and one big star half swallowed
rnd = random.Random(5)
for j, (k, i, r) in enumerate([(5, 8, 0.03), (7, 20, 0.025), (8, 40, 0.035), (6, 60, 0.04), (9, 70, 0.025), (6, 84, 0.04),
                               (10, 30, 0.02), (4, 52, 0.03), (8, 2, 0.02), (10, 90, 0.03), (7, 66, 0.025), (9, 46, 0.03),
                               (3, 64, 0.035), (4, 74, 0.025), (3, 80, 0.03), (5, 56, 0.025), (4, 88, 0.035), (5, 70, 0.045), (3, 58, 0.02), (6, 76, 0.02)]):
    p = MAW_PTS[(k, i)] + V((0, -0.02, 0))
    core_part(part(f'MawStar{j}', place(star_bm(r, 4, 0.35, 0.4), facing(p, V((0, -1, 0)), rnd.uniform(0, 1))), [GLOW], const(STARC), 0, False), jaw=True)
p = V((0.14, YB - 0.16, CZ + 0.07))
core_part(part('Swallowed', place(star_bm(0.16, 5, 0.48, 0.4), facing(p, dirn(-0.2, -1, 0.1), 0.35)), GL, const(GOLD2), 0.018, False), jaw=True)

# --- eyes: sunk sclera, glowing iris, pupil, sparkle highlight, heavy lid
EYES = {}


def eye(tag, x, z, es, iris, pupil_sx=1.0, lid=None, look=(0.0, 0.0)):
    p, nrm = surf(x, z)
    Oc = p - nrm * es * 0.22
    M = Matrix.Translation(Oc) @ nrm.to_track_quat('-Y', 'Z').to_matrix().to_4x4()
    S = V((es * 0.85, es * 0.55, es * 1.05))
    Mi = M.inverted()
    lz = lambda v: (Mi @ v.co).z / S.z
    cut = dirn(look[0], -1, look[1])
    ps = [ell(f'Scl{tag}', GM, M, S, lambda v: V((0.8, 0.76, 0.95)).lerp(WHITE, smooth(0.9, -0.2, lz(v))), 0.022, 18, 12),
          ell(f'Iris{tag}', [GLOW], M, S * 1.03, lambda v: iris[0].lerp(iris[1], smooth(0.5, -0.6, lz(v))), 0, 18, 12, cut=(cut, 0.68)),
          ell(f'Pup{tag}', [GOO], M, V((S.x * pupil_sx, S.y, S.z)) * 1.06, const(INKC), 0, 18, 12, cut=(cut, 0.9))]
    sp = M @ V((-0.42 * S.x, -0.8 * S.y * 1.12, 0.42 * S.z))
    ps.append(part(f'Spark{tag}', place(star_bm(es * 0.32, 4, 0.35, 0.25), facing(sp, (sp - Oc).normalized())), [GOO], const(WHITE), 0, False))
    dp = M @ V((0.36 * S.x, -0.88 * S.y * 1.1, -0.36 * S.z))
    ps.append(ell(f'Dot{tag}', [GOO], Matrix.Translation(dp), V((es * 0.08,) * 3), const(WHITE), 0, 8, 6))
    if lid is not None:
        side = 1 if x > 0 else -1
        ps.append(ell(f'Lid{tag}', GM, M, S * 1.14, lambda v: MID.lerp(HIGH, 0.6), 0.025, 20, 12, cut=((-side * lid[1], 0, 1), lid[0])))
    bone = 'eye' + tag
    for o in ps:
        core_part(o, bone)
    EYES[bone] = T @ Oc


eye('L', -0.4, 2.08, 0.2, (V((1.0, 0.45, 0.1)), V((1.0, 0.93, 0.45))), lid=(0.44, 0.07), look=(0.08, -0.12))
eye('R', 0.4, 2.08, 0.2, (V((1.0, 0.45, 0.1)), V((1.0, 0.93, 0.45))), lid=(0.44, 0.07), look=(-0.08, -0.12))
eye('3', 0.0, 2.43, 0.13, (V((0.2, 0.5, 1.0)), V((0.6, 1.0, 1.0))), pupil_sx=0.4)
p, nrm = surf(0.0, 2.43)   # a gold setting around the third eye
bm = torus(0.13, 0.022, 24, 6)
bm.transform(Matrix.Translation(p - nrm * 0.01) @ nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Diagonal((0.95, 1.15, 1, 1)))
core_part(part('Setting', bm, GM, const(GOLD), 0.015), 'eye3')

for s in (-1, 1):   # brows: thick, pale, angled down toward the middle
    pts = []
    for j in range(9):
        t = j / 8
        x = s * (0.18 + 0.36 * t)
        z = 2.38 + 0.08 * math.sin(t * math.pi) - 0.05 * (1 - t)
        q, nq = surf(x, z)
        pts.append((q + nq * 0.03, 0.03 + 0.032 * math.sin(t * math.pi) ** 0.7))
    bm, _ = tube(pts, 8)
    core_part(part(f'Brow{s}', bm, GM, const(LAV), 0.022))

for s in (-1, 1):   # blush: crisp pink ovals under the outer eye corners
    q, nq = surf(0.62 * s, 1.84)
    core_part(ell(f'Blush{s}', [GOO], facing(q - nq * 0.035, nq, -0.35 * s), (0.17, 0.05, 0.09), const(BLUSH), 0, 16, 8))

# --- crescent-moon horns
for s in (-1, 1):
    b, bn = surf_dir(dirn(0.6 * s, 0.12, 0.8))
    P0 = b - bn * 0.12
    pts = bezier([P0, P0 + V((0.42 * s, 0.02, 0.2)), P0 + V((0.62 * s, 0.05, 0.62)), P0 + V((0.36 * s, -0.02, 0.86))], 20)
    bm, along = tube([(q, 0.17 * (1 - j / 19) ** 0.9 + 0.015) for j, q in enumerate(pts)], 12)
    core_part(part(f'Horn{s}', bm, GM, lambda v, along=along: GOLD.lerp(GOLD2, smooth(0.1, 0.8, along[v][0])).lerp(V((0.85, 0.5, 0.3)), 0.35 * smooth(0.0, -0.8, along[v][1])), 0.035))

# --- constellations on the skin: a ladle on the left, a zig-zag on the right, loose flecks
def sky(az, el):
    a, e = math.radians(az), math.radians(el)
    return V((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))


def skin_star(name, d, r):
    p, nr = surf_dir(d)
    return core_part(part(name, place(star_bm(r, 4, 0.35, 0.25), facing(p + nr * 0.012, nr)), [GLOW], const(SKY), 0, False))


def skin_line(name, d0, d1):
    pts = []
    for j in range(7):
        q, nq = surf_dir(d0.slerp(d1, j / 6))
        pts.append((q + nq * 0.012, 0.012))
    bm, _ = tube(pts, 4)
    core_part(part(name, bm, [GLOW], const(SKY), 0))


for name, figure, links in [('Ladle', [(-62, 18), (-74, 10), (-86, 18), (-76, 28), (-66, 38), (-70, 52), (-82, 62)], [(0, 1), (1, 2), (2, 3), (3, 0), (3, 4), (4, 5), (5, 6)]),
                            ('Zig', [(58, 40), (70, 26), (80, 38), (92, 22), (104, 34)], [(0, 1), (1, 2), (2, 3), (3, 4)])]:
    ds = [sky(*a) for a in figure]
    for j, d in enumerate(ds):
        skin_star(f'{name}S{j}', d, 0.07 if j % 3 == 0 else 0.05)
    for a, b in links:
        skin_line(f'{name}L{a}{b}', ds[a], ds[b])
for j, (az, el) in enumerate([(150, 60), (-140, 45), (180, 30), (120, 70), (-110, 72), (35, 80), (-35, 76), (140, 15), (-150, 10), (100, -20), (-100, -15)]):
    skin_star(f'Fleck{j}', sky(az, el), 0.035)

# --- arms: the left holds a bitten star up to the mouth, the right grips a big golden fork
ARMS = {}


def arm(tag, ctrl, hand_r):
    pts = bezier([V(q) for q in ctrl], 14)
    bm, along = tube([(q, 0.17 - 0.04 * j / 13) for j, q in enumerate(pts)], 12)
    core_part(part(f'Arm{tag}', bm, GM, lambda v, along=along: MID.lerp(HIGH, 0.3 + 0.4 * max(0, along[v][1])), 0.04), 'arm' + tag)
    H = pts[-1]
    core_part(ell(f'Hand{tag}', GM, Matrix.Translation(H), (hand_r, hand_r * 0.9, hand_r * 0.85), lambda v: HIGH.lerp(LAV, 0.2), 0.035, 16, 10), 'arm' + tag)
    ARMS['arm' + tag] = (pts[0], H)
    return H


H = arm('L', [(-0.85, -0.05, 1.4), (-1.38, -0.15, 1.2), (-1.45, -0.42, 1.55), (-1.2, -0.62, 1.8)], 0.17)
for j, dx in enumerate((-0.09, 0.0, 0.09)):   # claws curled around the star
    b = H + V((dx, -0.12, 0.1))
    core_part(tooth(f'ClawL{j}', b, dirn(dx * 3, -0.4, 1), 0.04, 0.1, const(LAV)), 'armL')
SP = H + V((0.1, -0.1, 0.32))
core_part(part('Snack', place(star_bm(0.27, 5, 0.5, 0.38, sub=6, bite=(0.3, 0.12, 0.16)), facing(SP, dirn(0.25, -1, 0.15), -0.3)), GL, const(GOLD2), 0.025, False), 'armL')

H = arm('R', [(0.85, -0.05, 1.4), (1.38, -0.12, 1.15), (1.45, -0.35, 1.3), (1.3, -0.5, 1.5)], 0.17)
for j, dz in enumerate((-0.09, 0.0, 0.09)):
    core_part(tooth(f'ClawR{j}', H + V((-0.12, -0.12, dz)), dirn(-1, -0.3, dz * 2), 0.04, 0.1, const(LAV)), 'armR')
FA, FB = H + V((-0.03, 0.0, -1.1)), H + V((0.1, 0.0, 1.0))   # fork shaft, slightly leaning out
fd = (FB - FA).normalized()
bm, along = tube([(FA.lerp(FB, j / 12), 0.05 if j else 0.07) for j in range(13)], 8)
core_part(part('Shaft', bm, GM, lambda v, along=along: GOLD.lerp(GOLD2, 0.5 * max(0, along[v][1]) + 0.2), 0.025), 'armR')
side = fd.cross(V((0, 1, 0))).normalized()
bm, _ = tube([(FB + side * 0.24 * (j / 6 - 0.5) * 2 + fd * 0.05 * (1 - (j / 3 - 1) ** 2), 0.045) for j in range(7)], 8)
core_part(part('Bar', bm, GM, const(GOLD), 0.025), 'armR')
for j in (-1, 0, 1):
    b = FB + side * 0.22 * j + fd * 0.02
    bm, _ = tube([(b + fd * 0.06 * q, 0.042 - 0.006 * q) for q in range(7)], 8)
    core_part(part(f'Tine{j}', bm, GM, const(GOLD2), 0.022), 'armR')
core_part(part('ForkGem', place(star_bm(0.09, 4, 0.45, 0.5), facing(FB - fd * 0.12 + V((0, -0.05, 0)), V((0, -1, 0)))), GL, const(V((0.75, 0.55, 1.0))), 0.015, False), 'armR')

core = toon.join(CORE_PARTS, 'Core')
core.data.transform(T)

# ================================================================== presence: crown, rings, belt, orbiters
PIECES = [core]
CR = C + V((0, 0.08, 1.38))   # constellation crown floating over the head (tilted with the head)
nodes = []
for j in range(10):
    a = j / 10 * math.tau + math.pi / 2
    nodes.append(CR + V((math.cos(a) * 0.42, math.sin(a) * 0.42, 0.24 if j % 2 == 0 else 0.0)))
crown = []
for j, q in enumerate(nodes):
    if j % 2 == 0:
        for spin in (0.0, math.pi / 2):   # two crossed flat stars read from every side
            crown.append(part(f'CrS{j}{spin}', place(star_bm(0.1, 4, 0.35, 0.3), Matrix.Translation(q) @ Matrix.Rotation(spin + j, 4, 'Z')), [GLOW], const(STARC), 0, False))
    else:
        crown.append(ell(f'CrD{j}', [GLOW], Matrix.Translation(q), (0.035,) * 3, const(SKY), 0, 8, 6))
    bm, _ = tube([(q.lerp(nodes[(j + 1) % 10], t / 5), 0.013) for t in range(6)], 4)
    crown.append(part(f'CrL{j}', bm, [GLOW], const(SKY), 0))
crown = toon.join(crown, 'Crown')
crown.data.transform(T)
PIECES.append(vg(crown, crown=1.0))
CR_T = T @ CR

ROT_A = Euler((0.42, 0.3, 0)).to_matrix().to_4x4()   # planet ring: two slim bands with a gap, eight sparkles riding it
ring = []
for name, R, w, cols in [('BandIn', 1.45, 0.085, (V((1.0, 0.74, 0.56)), V((1.0, 0.93, 0.78)))), ('BandOut', 1.68, 0.045, (LAV, V((0.95, 0.9, 1.0))))]:
    bm = torus(R, w, 80, 6)
    for v in bm.verts:
        v.co.z *= 0.35
    ring.append(part(name, bm, GM, lambda v, R=R, w=w, cols=cols: cols[0].lerp(cols[1], smooth(-w, w, math.hypot(v.co.x, v.co.y) - R)), 0.025))
for j in range(8):
    a = j / 8 * math.tau
    q = V((math.cos(a) * 1.45, math.sin(a) * 1.45, 0.04))
    ring.append(part(f'RingSpark{j}', place(star_bm(0.08, 4, 0.35, 0.5), Matrix.Translation(q) @ Matrix.Rotation(a, 4, 'Z')), [GLOW], const(STARC), 0, False))
ringA = toon.join(ring, 'RingA')
ringA.data.transform(Matrix.Translation(C) @ ROT_A)
PIECES.append(vg(ringA, ringA=1.0))
NA = (ROT_A.to_3x3() @ V((0, 0, 1))).normalized()

ROT_B = Euler((0.66, -0.3, 0.2)).to_matrix().to_4x4()   # asteroid belt: six-fold pattern of rocks and crystals
belt = []
for sec in range(6):
    for j, (da, sz, kind) in enumerate([(0.0, 0.13, 'rock'), (0.36, 0.08, 'rock'), (0.66, 0.07, 'gem')]):
        a = (sec + da) / 6 * math.tau
        q = V((math.cos(a) * 1.95, math.sin(a) * 1.95, 0.06 * math.sin(j * 2.1)))
        if kind == 'rock':
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=sz)
            facets(bm, sz * 0.25, 40 + j)
            bm.transform(Matrix.Translation(q))
            belt.append(part(f'Rock{sec}{j}', bm, GM, lambda v, q=q: V((0.5, 0.42, 0.68)).lerp(V((0.78, 0.72, 0.95)), smooth(-0.1, 0.1, v.co.z - q.z)), 0.02, False))
        else:
            bm = bmesh.new()
            bmesh.ops.create_uvsphere(bm, u_segments=4, v_segments=2, radius=1)
            for w in bm.verts:
                w.co = V((w.co.x * sz, w.co.y * sz, w.co.z * sz * 2.2))
            bm.transform(Matrix.Translation(q) @ Matrix.Rotation(0.5, 4, 'X'))
            belt.append(part(f'Gem{sec}', bm, GL, const(V((0.95, 0.6, 1.0))), 0.015, False))
belt = toon.join(belt, 'Belt')
belt.data.transform(Matrix.Translation(C) @ ROT_B)
PIECES.append(vg(belt, ringB=1.0))
NB = (ROT_B.to_3x3() @ V((0, 0, 1))).normalized()

ROT_O = Euler((0.28, 0.5, 0)).to_matrix().to_4x4()   # a tiny ringed planet and a comet chase each other
orb = []
q = V((2.4, 0, 0))
orb.append(ell('Planet', GM, Matrix.Translation(q), (0.17,) * 3, lambda v: V((0.3, 0.75, 0.7)) if math.sin((v.co.z - q.z) * 40) > -0.3 else V((0.2, 0.5, 0.75)), 0.025, 14, 10))
bm = torus(0.27, 0.03, 24, 4)
bm.transform(Matrix.Translation(q) @ Matrix.Rotation(0.5, 4, 'Y'))
orb.append(part('PlanetRing', bm, GM, const(V((1.0, 0.85, 0.6))), 0.015))
q = V((-2.4, 0, 0))
orb.append(part('CometHead', place(star_bm(0.1, 4, 0.4, 0.6), Matrix.Translation(q)), GL, const(STARC), 0.012, False))
bm = drop(V((0, 0, 0)), 0.055, 0.55, 0.8, up=True, seg=10, rings=8)   # at angle pi the orbit moves toward -y: tail points +y
bm.transform(Matrix.Translation(q) @ Matrix.Rotation(-0.25, 4, 'Z') @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
orb.append(part('CometTail', bm, GL, lambda v: STARC.lerp(V((0.45, 0.75, 1.0)), smooth(0.0, 0.5, (v.co - q).length)), 0.015))
orb = toon.join(orb, 'Orbit')
orb.data.transform(Matrix.Translation(C) @ ROT_O)
PIECES.append(vg(orb, orbit=1.0))
NO = (ROT_O.to_3x3() @ V((0, 0, 1))).normalized()

# ================================================================== death pieces (built tiny inside the body; 'die' scales them up)
SMALL = 1 / 40
CAM = dirn(0, -0.64, 0.77)   # roughly toward the game camera
hole = [ell('Hole', GM, Matrix(), (0.5,) * 3, const(V((0.02, 0.0, 0.05))), 0.04, 16, 10)]
bm = torus(0.82, 0.22, 32, 6)
for v in bm.verts:
    v.co.z *= 0.25
toon.paint(bm, lambda v: lerp3([(0, V((1, 1, 1))), (0.5, V((1.0, 0.55, 0.85))), (1, V((0.55, 0.25, 0.95)))], (math.hypot(v.co.x, v.co.y) - 0.6) / 0.44))
bm.transform(CAM.to_track_quat('Z', 'Y').to_matrix().to_4x4() @ Matrix.Rotation(0.25, 4, 'X'))
hole.append(toon.to_obj('Disk', bm, [GLOW]))
hole = toon.join(hole, 'BlackHole')
hole.data.transform(Matrix.Translation(C) @ Matrix.Scale(SMALL, 4))
PIECES.append(vg(hole, hole=1.0))
burst = [part('Burst', place(star_bm(1.1, 8, 0.3, 0.15), facing(V((0, 0, 0)), CAM)), [GLOW], const(STARC), 0, False)]
for j in range(8):
    a = (j + 0.5) / 8 * math.tau
    Mq = facing(V((0, 0, 0)), CAM) @ Matrix.Translation(V((math.cos(a) * 1.5, 0, math.sin(a) * 1.5)))
    burst.append(part(f'BurstS{j}', place(star_bm(0.16, 4, 0.35, 0.3), Mq), [GLOW], const(SKY if j % 2 else STARC), 0, False))
burst = toon.join(burst, 'Burst')
burst.data.transform(Matrix.Translation(C) @ Matrix.Scale(SMALL, 4))
PIECES.append(vg(burst, burst=1.0))

mesh = toon.join(PIECES, 'StarEater')
tris = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
print('TRIS', tris, 'VERTS', len(mesh.data.vertices))
assert tris < 40000, tris

# ================================================================== rig and animation
def tp(p):
    return T @ V(p)


JAWP = tp(V((0, 0.35, MZ + 0.05)))
bones = {
    'root': ((0, 0, 0), (0, 0, 0.4), None),
    'float': (tuple(C - V((0, 0, 1.3))), tuple(C - V((0, 0, 0.9))), 'root'),
    'core': (tuple(C - V((0, 0, 0.9))), tuple(C), 'float'),
    'jaw': (tuple(JAWP), tuple(JAWP + (T.to_3x3() @ V((0, 0.4, 0)))), 'core'),
}
for b, Oc in EYES.items():
    bones[b] = (tuple(Oc), tuple(Oc + UP * 0.25), 'core')
for b, (s0, h) in ARMS.items():
    bones[b] = (tuple(tp(s0)), tuple(tp(h)), 'core')
bones['crown'] = (tuple(CR_T), tuple(CR_T + UP * 0.3), 'float')
bones['ringA'] = (tuple(C), tuple(C + NA * 0.5), 'float')
bones['ringB'] = (tuple(C), tuple(C + NB * 0.5), 'float')
bones['orbit'] = (tuple(C), tuple(C + NO * 0.5), 'float')
bones['hole'] = (tuple(C), tuple(C + V((0, 0, 0.3))), 'root')
bones['burst'] = (tuple(C), tuple(C + V((0, 0, 0.3))), 'root')
r = toon.rig('StarEater', bones, [(mesh, {})])
JAW_CLOSE = -1   # sign of a closing jaw about the jaw bone's x axis


def blink(f, at):
    return {at: 0.45, at + 1: 0.06, at + 2: 0.06, at + 3: 0.5}.get(f, 1.0)


def idle_pose(f):
    t = f / 48 * math.tau
    br = 0.025 * math.sin(2 * t)
    chomp = max(0.0, math.sin(2 * t - 0.6)) ** 3
    look = 0.2 * math.sin(t + 0.5)
    k = {
        'root': {'location': (0, 0, 0)},
        'float': {'location': (0, 0.08 * math.sin(t), 0)},
        'core': {'scale': (1 + br, 1 - br, 1 + br), 'rotation_euler': (0, 0.04 * math.sin(t), 0)},
        'jaw': {'rotation_euler': (JAW_CLOSE * 0.2 * chomp, 0, 0)},
        'eyeL': {'scale': (1, blink(f, 30), 1), 'rotation_euler': (0, look, 0)},
        'eyeR': {'scale': (1, blink(f, 30), 1), 'rotation_euler': (0, look, 0)},
        'eye3': {'scale': (1, blink(f, 10), 1), 'rotation_euler': (0, -look * 0.6, 0)},
        'armL': {'rotation_euler': (0.1 * math.sin(2 * t - 1.2), 0, 0.06 * math.sin(t))},
        'armR': {'rotation_euler': (0.05 * math.sin(t + 1), 0, 0.04 * math.sin(2 * t))},
        'crown': {'location': (0, 0.05 * math.sin(t - 1.0), 0), 'rotation_euler': (0, -t / 5, 0)},
        'ringA': {'rotation_euler': (0, t / 8, 0)},
        'ringB': {'rotation_euler': (0, -t / 6, 0)},
        'orbit': {'rotation_euler': (0, t, 0)},
        'hole': {'scale': (0.001,) * 3},
        'burst': {'scale': (0.001,) * 3},
    }
    return k


def die_pose(f):
    p = f / 36
    shock = smooth(0.0, 0.14, p)
    imp = smooth(0.16, 0.7, p)
    gone = lambda s: max(0.001, s)
    big = 1 / SMALL
    hole_s = big * smooth(0.1, 0.36, p) * (1 - smooth(0.68, 0.8, p))
    burst_s = big * 1.4 * smooth(0.76, 0.86, p) * (1 - smooth(0.88, 1.0, p))
    k = {
        'root': {'location': (0, 0, 0)},
        'float': {'location': (0, 0.25 * shock - 0.2 * imp, 0)},
        'core': {'scale': (gone((1 + 0.1 * shock) * (1 - imp)), gone((1 + 0.16 * shock) * (1 - imp)), gone((1 + 0.1 * shock) * (1 - imp))),
                 'rotation_euler': (0, 10 * imp ** 2, 0)},
        'jaw': {'rotation_euler': (-JAW_CLOSE * 0.3 * shock, 0, 0)},
        'eyeL': {'scale': (1 + 0.35 * shock,) * 3, 'rotation_euler': (0, 0, 0)},
        'eyeR': {'scale': (1 + 0.35 * shock,) * 3, 'rotation_euler': (0, 0, 0)},
        'eye3': {'scale': (1 + 0.5 * shock,) * 3, 'rotation_euler': (0, 0, 0)},
        'armL': {'rotation_euler': (-0.6 * shock, 0, -0.5 * shock)},
        'armR': {'rotation_euler': (-0.4 * shock, 0, 0.5 * shock)},
        'crown': {'location': (0, -1.2 * smooth(0.1, 0.6, p), 0), 'rotation_euler': (0, -6 * smooth(0.0, 0.6, p), 0), 'scale': (gone(1 - smooth(0.2, 0.6, p)),) * 3},
        'ringA': {'rotation_euler': (0, 9 * smooth(0.0, 0.8, p) ** 2, 0), 'scale': (gone(1 - smooth(0.3, 0.78, p)),) * 3},
        'ringB': {'rotation_euler': (0, -11 * smooth(0.0, 0.8, p) ** 2, 0), 'scale': (gone(1 - smooth(0.25, 0.74, p)),) * 3},
        'orbit': {'rotation_euler': (0, 14 * smooth(0.0, 0.7, p) ** 2, 0), 'scale': (gone(1 - smooth(0.15, 0.62, p)),) * 3},
        'hole': {'scale': (gone(hole_s),) * 3, 'rotation_euler': (0, 0, 8 * p)},
        'burst': {'scale': (gone(burst_s),) * 3, 'rotation_euler': (0, 0, 2 * p)},
    }
    return k


def full(k):   # every bone keys every channel in both actions, so switching actions never leaves a stale pose
    for b in bones:
        for ch, dv in (('location', (0, 0, 0)), ('rotation_euler', (0, 0, 0)), ('scale', (1, 1, 1))):
            k.setdefault(b, {}).setdefault(ch, dv)
    return k


toon.action(r, 'idle', [(f, full(idle_pose(f))) for f in range(49)])
toon.action(r, 'die', [(f, full(die_pose(f))) for f in range(37)])
toon.export(r, 'boss-stareater')
