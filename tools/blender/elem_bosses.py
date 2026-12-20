# Element bosses, one per elemental zone: Kraken (water), Mole King (earth), Wax Tyrant (fire, a grumpy candle),
# Volt Rat (lightning), Star Eater (void). Exports field3d/assets/bosses/boss-<name>.glb.
# Run: blender --background --python tools/blender/elem_bosses.py [-- kraken mole candle rat stareater]
import sys, os, math, random, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from elementals import drop, part, facets, grad, bolt_bit
from mathutils import Vector, Matrix, Euler

V = Vector


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mats(outline):
    toon.reset()
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    return dict(
        GOO=toon.mat('Goo', (1, 1, 1), 0.35, vcol=True), OUT=toon.outline_mat(outline),
        INK=toon.mat('Ink', (0.04, 0.03, 0.05), 0.3), WHITE=toon.mat('Shine', (1, 1, 1), 0.2),
        MOUTH=toon.mat('Mouth', (0.3, 0.05, 0.1), 0.5), CHEEK=toon.mat('Cheek', (1.0, 0.5, 0.6), 0.6))


def blob(center, scale, seg=28, rings=16, flat=0.7):
    """A sphere scaled to `scale`, its bottom half squashed by `flat`."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        if z < 0:
            z *= flat
        v.co = V((x * scale[0], y * scale[1], z * scale[2])) + center
    return bm


def tube(path, M=12):
    """Sweep a tube along [(point, radius)]; returns bm and {vert: (s along 0..1, normal z)}."""
    bm = bmesh.new()
    rings, along = [], {}
    n_prev = V((0, 0, 1))
    for i, (p, r) in enumerate(path):
        a = path[max(i - 1, 0)][0]; b = path[min(i + 1, len(path) - 1)][0]
        t = (b - a).normalized()
        if abs(n_prev.dot(t)) > 0.95:
            n_prev = V((1, 0, 0))
        n = (n_prev - t * n_prev.dot(t)).normalized(); n_prev = n
        bn = t.cross(n)
        ring = []
        for k in range(M):
            ang = k / M * math.tau
            d = n * math.cos(ang) + bn * math.sin(ang)
            v = bm.verts.new(p + d * r)
            along[v] = (i / (len(path) - 1), d.z)
            ring.append(v)
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(M):
            bm.faces.new((a[k], a[(k + 1) % M], b[(k + 1) % M], b[k]))
    for ring, p, q, flip in ((rings[0], path[0][0], path[1][0], True), (rings[-1], path[-1][0], path[-2][0], False)):
        tip = bm.verts.new(p + (p - q).normalized() * path[0 if flip else -1][1] * 0.6)
        along[tip] = (0 if flip else 1, 0)
        for k in range(M):
            f = (ring[(k + 1) % M], ring[k], tip) if flip else (ring[k], ring[(k + 1) % M], tip)
            bm.faces.new(f)
    bm.normal_update()
    return bm, along


def bezier(ctrl, n):
    out = []
    for i in range(n):
        t = i / (n - 1); u = 1 - t
        out.append(ctrl[0] * u ** 3 + ctrl[1] * 3 * u * u * t + ctrl[2] * 3 * u * t * t + ctrl[3] * t ** 3)
    return out


def torus(R, r, segU=48, segV=10):
    bm = bmesh.new()
    grid = [[bm.verts.new(V(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
             for b in [j / segV * math.tau for j in range(segV)]] for a in [i / segU * math.tau for i in range(segU)]]
    for i in range(segU):
        for j in range(segV):
            bm.faces.new((grid[i][j], grid[(i + 1) % segU][j], grid[(i + 1) % segU][(j + 1) % segV], grid[i][(j + 1) % segV]))
    bm.normal_update()
    return bm


def face(body, M, z, ex, es, mouth='smile', cheeks=True, cheek_mat=None, brows=False, mouth_dz=1.3, shine=True):
    """Eyes, shines, cheeks, brows and mouth stuck onto the body's front (body must sit at the origin)."""
    def surf(x, zz):
        hit, loc, nrm, *_ = body.ray_cast(V((x, -10, zz)), V((0, 1, 0)))
        assert hit, ('face miss', x, zz)
        return loc, nrm
    out = []
    for s in (-1, 1):
        p, n = surf(ex * s, z)
        out.append(toon.sphere(f'Eye{s}', M['INK'], p - n * 0.02, (es * 0.8, es * 0.45, es), 16, 10, rot=(0, 0, s * -0.25)))
        if shine:
            out.append(toon.sphere(f'ShA{s}', M['WHITE'], p + n * es * 0.35 + V((-0.2, 0, 0.33)) * es, (es * 0.33, es * 0.2, es * 0.38), 10, 6))
            out.append(toon.sphere(f'ShB{s}', M['WHITE'], p + n * es * 0.35 + V((0.23, 0, -0.33)) * es, (es * 0.17, es * 0.12, es * 0.17), 8, 5))
        if cheeks:
            c, cn = surf((ex + es * 0.9) * s, z - es * 1.05)
            out.append(toon.sphere(f'Cheek{s}', cheek_mat or M['CHEEK'], c - cn * 0.005, (es * 0.55, es * 0.2, es * 0.28), 12, 8, rot=(0, 0, s * -0.5)))
        if brows:
            b, bn = surf(ex * s * 0.95, z + es * 1.35)
            out.append(toon.sphere(f'Brow{s}', M['INK'], b + bn * 0.01, (es * 0.75, es * 0.2, es * 0.16), 10, 6, rot=(0, s * 0.45, 0)))
    if mouth != 'none':
        m, mn = surf(0, z - es * mouth_dz)
        keep = (lambda co: co.z <= 0.01) if mouth == 'smile' else (lambda co: co.z >= -0.01)
        out.append(toon.sphere('Mouth', M['MOUTH'], m - mn * 0.012, (es * 0.5, es * 0.3, es * 0.36), 14, 8, keep=keep))
    return out


def tilt(obj, center, ang):
    obj.data.transform(Matrix.Translation(center) @ Matrix.Rotation(ang, 4, 'X') @ Matrix.Translation(-center))


def loop_keys(fn, n=48, step=4):
    return [(f, fn(f / n * math.tau)) for f in range(0, n + 1, step)]


def die_keys(fn, n=24, step=3):
    return [(f, fn(f / n)) for f in range(0, n + 1, step)]


# ------------------------------------------------------------------ Kraken (water)
def kraken():
    M = mats((0.16, 0.03, 0.14))
    C = V((0, 0, 1.75))
    st = [(0, V((0.5, 0.12, 0.42))), (0.5, V((0.8, 0.28, 0.55))), (1, V((0.97, 0.55, 0.7)))]
    rnd = random.Random(4)
    spots = [V((rnd.uniform(-1, 1), rnd.uniform(0.0, 1), rnd.uniform(0.1, 1))).normalized() for _ in range(9)]
    def mantle_col(v):
        d = (v.co - C)
        c = grad(st, C.z - 0.7, C.z + 1.1)(v)
        if any(d.normalized().dot(s) > 0.96 for s in spots):
            c = c.lerp(V((1, 0.8, 0.85)), 0.6)
        return c
    bm = blob(C, (0.95, 0.9, 1.15), 32, 18, flat=0.55)
    for v in bm.verts:   # a slight point at the top, like a squid's mantle
        if v.co.z > C.z:
            k = (v.co.z - C.z) / 1.15
            v.co.x *= 1 - 0.18 * k * k; v.co.y *= 1 - 0.18 * k * k
            v.co.z += 0.25 * k * k
    body = part('Mantle', bm, [M['GOO'], M['OUT']], mantle_col, 0.06)
    core = toon.join([body, *face(body, M, C.z - 0.12, 0.38, 0.25, mouth='smile', mouth_dz=1.3)], 'Core')
    tilt(core, C, -0.2)

    bones = {'body': ((0, 0, 0), (0, 0, 1.2), None)}
    meshes = [(core, {'body': lambda co: 1.0})]
    tents = []
    for i in range(8):
        a = -math.pi / 2 + (i + 0.5) / 8 * math.tau
        d = V((math.cos(a), math.sin(a), 0))
        reach = 1.55 + 0.25 * (i % 2)
        pts = bezier([V((0, 0, 1.25)) + d * 0.5, V((0, 0, 0.7)) + d * 1.0, V((0, 0, 0.0)) + d * reach, V((0, 0, 0.5)) + d * (reach + 0.45)], 34)
        path = [(p, 0.25 * (1 - j / 33) ** 0.8 + 0.035) for j, p in enumerate(pts)]
        bm, along = tube(path, 12)
        tcol = lambda v, along=along: V((1.0, 0.82, 0.78)) if along[v][1] < -0.5 else (V((0.85, 0.32, 0.55)) if along[v][0] < 0.5 else V((0.92, 0.45, 0.62)))
        o = part(f'Tent{i}', bm, [M['GOO'], M['OUT']], tcol, 0.045)
        mid = pts[16]
        bones[f't{i}a'] = (tuple(pts[0]), tuple(mid), 'body')
        bones[f't{i}b'] = (tuple(mid), tuple(pts[-1]), f't{i}a')
        def wb(co, pts=pts):
            j = min(range(len(pts)), key=lambda k: (pts[k] - co).length_squared)
            return smooth(12, 20, j)
        meshes.append((o, {f't{i}a': lambda co, wb=wb: 1 - wb(co), f't{i}b': wb}))
    r = toon.rig('Kraken', bones, meshes)
    def idle(t):
        k = {'body': {'location': (0, 0.06 * math.sin(t), 0), 'scale': (1 + 0.025 * math.sin(t), 1 - 0.025 * math.sin(t), 1 + 0.025 * math.sin(t))}}
        for i in range(8):
            ph = i * 0.8
            k[f't{i}a'] = {'rotation_euler': (0.12 * math.sin(t + ph), 0, 0.1 * math.cos(t + ph))}
            k[f't{i}b'] = {'rotation_euler': (0.3 * math.sin(t + ph + 0.9), 0, 0.15 * math.cos(t + ph + 0.9))}
        return k
    toon.action(r, 'idle', loop_keys(idle))
    def die(p):
        k = {'body': {'location': (0, -0.6 * p, 0), 'scale': (1 + 0.2 * p, 1 - 0.45 * p, 1 + 0.2 * p)}}
        for i in range(8):
            k[f't{i}a'] = {'rotation_euler': (0.5 * p, 0, 0)}
            k[f't{i}b'] = {'rotation_euler': (-0.6 * p, 0, 0)}
        return k
    toon.action(r, 'die', die_keys(die))
    toon.export(r, 'boss-kraken')


# ------------------------------------------------------------------ Mole King (earth)
def mole():
    M = mats((0.1, 0.06, 0.08))
    C = V((0, 0, 0.95))
    FUR, FUR2, BELLY, PINK = V((0.3, 0.24, 0.28)), V((0.46, 0.38, 0.42)), V((0.9, 0.78, 0.64)), V((1.0, 0.62, 0.66))
    def fur(v):
        if v.co.y < -0.42 and v.co.z < C.z + 0.15:
            return BELLY
        return FUR.lerp(FUR2, smooth(C.z - 0.6, C.z + 0.9, v.co.z))
    body = part('Body', blob(C, (0.82, 0.74, 0.92), flat=0.75), [M['GOO'], M['OUT']], fur, 0.06)
    snout = part('Snout', blob(V((0, -0.72, 1.12)), (0.22, 0.28, 0.18), 16, 10), [M['GOO'], M['OUT']], lambda v: FUR2, 0.04)
    nose = part('Nose', blob(V((0, -0.98, 1.16)), (0.13, 0.09, 0.1), 16, 10, flat=1), [M['GOO'], M['OUT']], lambda v: PINK, 0.03)
    # crown: a band with five points and a red gem
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=20, radius1=0.3, radius2=0.34, depth=0.2)
    for i in range(5):
        a = i / 5 * math.tau - math.pi / 2
        b2 = drop(V((math.cos(a) * 0.31, math.sin(a) * 0.31, 0.1)), 0.075, 0.2, 0.5, k=1.3)
        bm2 = b2; me = bpy.data.meshes.new('tmp'); bm2.to_mesh(me); bm2.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    bm.transform(Matrix.Translation(V((0.06, 0.05, 1.86))) @ Matrix.Rotation(0.18, 4, 'Y'))
    crown = part('Crown', bm, [M['GOO'], M['OUT']], lambda v: V((1.0, 0.8, 0.22)), 0.03)
    gem = part('Gem', blob(V((0.03, -0.27, 1.86)), (0.07, 0.04, 0.08), 12, 8, flat=1), [M['GOO'], M['OUT']], lambda v: V((0.9, 0.15, 0.2)), 0.02)
    core = toon.join([body, snout, nose, crown, gem, *face(body, M, 1.38, 0.27, 0.11, mouth='none')], 'Core')
    tilt(core, C, -0.15)

    def paw(name, p):
        parts = [part(name, blob(p, (0.2, 0.14, 0.16), 16, 10, flat=1), [M['GOO'], M['OUT']], lambda v: PINK, 0.035)]
        for k in (-1, 0, 1):
            parts.append(part(f'{name}c{k}', drop(p + V((k * 0.1, -0.1, -0.08)), 0.045, 0.16, 0.6, up=False, k=1.2), [M['GOO'], M['OUT']], lambda v: V((0.96, 0.92, 0.8)), 0.02))
        return toon.join(parts, name)
    pawL = paw('PawL', V((-0.78, -0.3, 0.8)))
    HAND = V((0.8, -0.32, 0.95))
    pawR = paw('PawR', HAND)
    # giant hammer resting on the right shoulder: a wooden handle and a stone head with gold bands
    d = V((-0.25, 0.45, 0.86)).normalized()
    q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bm, along = tube([(V((0, 0, z)), 0.075) for z in [-0.35 + 0.1 * i for i in range(22)]], 10)
    handle = part('Handle', bm, [M['GOO'], M['OUT']], lambda v: V((0.62, 0.4, 0.22)) if int(v.co.z * 6) % 3 else V((0.5, 0.3, 0.16)), 0.03)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    for v in bm.verts:
        v.co = V((v.co.x * 1.35, v.co.y * 0.8, v.co.z * 0.8)) + V((0, 0, 1.9))
    facets(bm, 0.025, 2)
    head = part('Head', bm, [M['GOO'], M['OUT']], lambda v: V((1.0, 0.8, 0.22)) if 0.38 < abs(v.co.x) < 0.52 else V((0.6, 0.6, 0.66)), 0.04, smooth=False)
    hammer = toon.join([handle, head], 'Hammer')
    hammer.data.transform(Matrix.Translation(HAND) @ q @ Matrix.Scale(1.25, 4))
    armR = toon.join([pawR, hammer], 'ArmR')
    r = toon.rig('Mole', {
        'body': ((0, 0, 0), (0, 0, 1.2), None),
        'pawL': (tuple(V((-0.6, 0, 1.0))), tuple(V((-0.78, -0.3, 0.8))), 'body'),
        'armR': (tuple(V((0.6, 0, 1.15))), tuple(HAND), 'body'),
    }, [(core, {'body': lambda co: 1.0}), (pawL, {'pawL': lambda co: 1.0}), (armR, {'armR': lambda co: 1.0})])
    toon.action(r, 'idle', loop_keys(lambda t: {
        'body': {'scale': (1 + 0.03 * math.sin(t * 2), 1 - 0.03 * math.sin(t * 2), 1 + 0.03 * math.sin(t * 2)), 'rotation_euler': (0, 0, 0.05 * math.sin(t))},
        'armR': {'rotation_euler': (0.12 * max(0, math.sin(t * 2)) ** 3, 0, 0)},
        'pawL': {'rotation_euler': (0.1 * math.sin(t), 0, 0)},
    }))
    toon.action(r, 'die', die_keys(lambda p: {
        'body': {'rotation_euler': (-1.3 * smooth(0, 0.8, p), 0, 0.2 * p), 'location': (0, 0.1 * math.sin(p * math.pi), 0)},
        'armR': {'rotation_euler': (0.9 * p, 0, -0.6 * p)},
        'pawL': {'rotation_euler': (0.7 * p, 0, 0.4 * p)},
    }))
    toon.export(r, 'boss-mole')


# ------------------------------------------------------------------ Wax Tyrant (fire): a grumpy candle with a match for a sword
def candle():
    M = mats((0.22, 0.05, 0.04))
    R, H, Z0 = 0.62, 0.78, 0.82   # radius, half height, centre height
    TOP = Z0 + H
    WAX, WAX2, DRIP = V((0.72, 0.12, 0.16)), V((0.93, 0.32, 0.3)), V((1.0, 0.93, 0.8))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=20, radius=1)
    for v in bm.verts:   # a sphere pushed out into a rounded cylinder
        x, y, z = v.co
        l = math.hypot(x, y)
        k = min(1.0, l * 2.4) / (l or 1)
        v.co = V((x * k * R, y * k * R, Z0 + max(-1, min(1, z * 1.25)) * H))
    col = lambda v: DRIP if v.co.z > TOP - 0.08 else WAX.lerp(WAX2, smooth(Z0 - H, TOP, v.co.z))
    body = part('Body', bm, [M['GOO'], M['OUT']], col, 0.055)
    drips = []
    for i, (a, ln) in enumerate([(-2.5, 0.42), (-0.95, 0.3), (0.6, 0.5), (1.6, 0.3), (2.6, 0.38), (-1.75, 0.22)]):
        p = V((math.cos(a) * R * 0.97, math.sin(a) * R * 0.97, TOP - 0.06 - ln * 0.45))
        drips.append(part(f'Drip{i}', blob(p, (0.12, 0.09, ln * 0.55), 14, 10, flat=1), [M['GOO'], M['OUT']], lambda v: DRIP, 0.03))
    core = toon.join([body, *drips, *face(body, M, Z0 + 0.15, 0.25, 0.15, mouth='frown', brows=True, mouth_dz=1.5)], 'Core')
    tilt(core, V((0, 0, Z0)), -0.18)
    # flame and wick
    wick = part('Wick', blob(V((0, 0, TOP + 0.08)), (0.035, 0.035, 0.12), 8, 6, flat=1), [M['GOO'], M['OUT']], lambda v: V((0.15, 0.1, 0.1)), 0.015)
    fst = [(0, V((1.0, 0.92, 0.45))), (0.45, V((1.0, 0.6, 0.12))), (1, V((0.95, 0.22, 0.08)))]
    flame = part('Flame', drop(V((0, 0.02, TOP + 0.36)), 0.27, 0.7, 0.85, wob=0.12), [M['GOO'], M['OUT']], grad(fst, TOP + 0.1, TOP + 1.05), 0.04)
    flame = toon.join([flame, wick], 'Flame')
    # stubby wax arms; the right one holds a match like a sword
    armL = part('ArmL', blob(V((-0.7, -0.1, Z0 - 0.05)), (0.14, 0.13, 0.2), 14, 10, flat=1), [M['GOO'], M['OUT']], lambda v: WAX2, 0.03)
    HAND = V((0.72, -0.15, Z0 - 0.02))
    armR = part('ArmR', blob(HAND, (0.14, 0.13, 0.18), 14, 10, flat=1), [M['GOO'], M['OUT']], lambda v: WAX2, 0.03)
    d = V((0.25, -0.45, 0.86)).normalized()
    q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    bm, _ = tube([(V((0, 0, z)), 0.035) for z in [-0.1 + 0.08 * i for i in range(14)]], 8)
    stick = part('Stick', bm, [M['GOO'], M['OUT']], lambda v: V((0.95, 0.8, 0.55)), 0.02)
    mhead = part('MHead', blob(V((0, 0, 1.0)), (0.07, 0.07, 0.1), 12, 8, flat=1), [M['GOO'], M['OUT']], lambda v: V((0.85, 0.12, 0.12)), 0.02)
    mflame = part('MFlame', drop(V((0, 0, 1.13)), 0.07, 0.2, 0.8), [M['GOO'], M['OUT']], grad(fst, 1.08, 1.35), 0.02)
    match = toon.join([stick, mhead, mflame], 'Match')
    match.data.transform(Matrix.Translation(HAND) @ q)
    armR = toon.join([armR, match], 'ArmR')
    feet = [part(f'Foot{s}', blob(V((0.28 * s, -0.25, 0.07)), (0.16, 0.2, 0.08), 14, 8, flat=1), [M['GOO'], M['OUT']], lambda v: WAX, 0.03) for s in (-1, 1)]
    core = toon.join([core, *feet], 'Core')
    r = toon.rig('Candle', {
        'body': ((0, 0, 0), (0, 0, 1.2), None),
        'flame': (tuple(V((0, 0, TOP))), tuple(V((0, 0, TOP + 0.8))), 'body'),
        'armL': (tuple(V((-0.5, 0, Z0 + 0.1))), tuple(V((-0.7, -0.1, Z0 - 0.05))), 'body'),
        'armR': (tuple(V((0.5, 0, Z0 + 0.1))), tuple(HAND), 'body'),
    }, [(core, {'body': lambda co: 1.0}), (flame, {'flame': lambda co: 1.0}), (armL, {'armL': lambda co: 1.0}), (armR, {'armR': lambda co: 1.0})])
    toon.action(r, 'idle', loop_keys(lambda t: {   # stomps in place and waves the match about
        'body': {'scale': (1 + 0.03 * math.sin(t * 2), 1 - 0.04 * math.sin(t * 2), 1 + 0.03 * math.sin(t * 2)), 'rotation_euler': (0, 0, 0.06 * math.sin(t))},
        'flame': {'scale': (1 - 0.08 * math.sin(t * 4), 1 + 0.12 * math.sin(t * 4), 1 - 0.08 * math.sin(t * 4)), 'rotation_euler': (0.1 * math.sin(t * 2), 0, 0.12 * math.sin(t))},
        'armR': {'rotation_euler': (0.35 * math.sin(t * 2), 0, 0.15 * math.sin(t))},
        'armL': {'rotation_euler': (0, 0, -0.2 * math.sin(t * 2))},
    }))
    toon.action(r, 'die', die_keys(lambda p: {   # melts into a puddle, flame snuffed
        'body': {'scale': (1 + 0.5 * p, max(0.12, 1 - 0.88 * p), 1 + 0.5 * p)},
        'flame': {'scale': (max(0.02, 1 - p * 1.6),) * 3},
        'armR': {'rotation_euler': (1.2 * p, 0, 0)},
        'armL': {'rotation_euler': (1.2 * p, 0, 0)},
    }))
    toon.export(r, 'boss-candle')


# ------------------------------------------------------------------ Volt Rat (lightning): a chubby blue rat with a copper wire tail and a plug
def rat():
    M = mats((0.04, 0.08, 0.2))
    GLOW = toon.mat('Glow', (0.55, 0.95, 1.0), 0.4, emit=(0.55, 0.95, 1.0))
    C = V((0, 0, 0.78))
    FUR, FUR2, BELLY = V((0.24, 0.42, 0.66)), V((0.4, 0.62, 0.86)), V((0.93, 0.96, 1.0))
    def fur(v):
        if v.co.y < -0.36 and v.co.z < C.z + 0.12:
            return BELLY
        if v.co.y > 0.2 and abs(v.co.x) < 0.12 and v.co.z > C.z:   # a dark zig-zag stripe down the back
            return V((0.14, 0.25, 0.45))
        return FUR.lerp(FUR2, smooth(C.z - 0.5, C.z + 0.7, v.co.z))
    body = part('Body', blob(C, (0.78, 0.7, 0.76), 32, 18, flat=0.7), [M['GOO'], M['OUT']], fur, 0.055)
    nose = part('Nose', blob(V((0, -0.72, 0.85)), (0.08, 0.06, 0.06), 12, 8, flat=1), [M['GOO'], M['OUT']], lambda v: V((1.0, 0.55, 0.65)), 0.02)
    teeth = [part(f'Tooth{s}', blob(V((0.035 * s, -0.68, 0.68)), (0.032, 0.02, 0.05), 8, 6, flat=1), [M['GOO'], M['OUT']], lambda v: V((1, 1, 1)), 0.012) for s in (-1, 1)]
    whisk = [toon.sphere(f'Wh{s}{k}', GLOW, V((0.42 * s, -0.6, 0.8 + 0.06 * k)), (0.15, 0.012, 0.012), 8, 4, rot=(0, -s * 0.15 * k, s * 0.35)) for s in (-1, 1) for k in (-1, 1)]
    feet = [part(f'Foot{s}', blob(V((0.3 * s, -0.42, 0.08)), (0.15, 0.2, 0.08), 14, 8, flat=1), [M['GOO'], M['OUT']], lambda v: V((1.0, 0.7, 0.74)), 0.03) for s in (-1, 1)]
    paws = [part(f'Paw{s}', blob(V((0.22 * s, -0.66, 0.55)), (0.08, 0.07, 0.07), 10, 8, flat=1), [M['GOO'], M['OUT']], lambda v: V((1.0, 0.7, 0.74)), 0.02) for s in (-1, 1)]
    core = toon.join([body, nose, *teeth, *whisk, *feet, *paws, *face(body, M, 1.02, 0.25, 0.15, cheek_mat=GLOW, mouth='smile', mouth_dz=1.65)], 'Core')
    tilt(core, C, -0.2)
    ears = []
    for s in (-1, 1):
        p = V((0.46 * s, 0.05, 1.42))
        e = part(f'Ear{s}', blob(p, (0.34, 0.09, 0.34), 20, 10, flat=1), [M['GOO'], M['OUT']], lambda v: FUR, 0.04)
        inner = toon.sphere(f'In{s}', GLOW, p + V((0, -0.06, -0.02)), (0.22, 0.04, 0.22), 16, 8)
        o = toon.join([e, inner], f'Ear{s}')
        o.data.transform(Matrix.Translation(p) @ Matrix.Rotation(-s * 0.35, 4, 'Y') @ Matrix.Rotation(-0.3, 4, 'X') @ Matrix.Translation(-p))
        ears.append(o)
    # tail: a copper wire coiling up behind, ending in a plug
    pts = []
    for i in range(70):
        t = i / 69
        c = V((0, 0.62 + 0.55 * t, 0.3 + 0.95 * t * t))
        a = t * 3.2 * math.tau
        pts.append((c + V((math.cos(a) * 0.14 * (0.3 + t), 0, math.sin(a) * 0.1 * (0.3 + t))), 0.05))
    bm, along = tube(pts, 10)
    tail = part('Tail', bm, [M['GOO'], M['OUT']], lambda v: V((0.95, 0.52, 0.22)) if int(along[v][0] * 30) % 2 else V((0.78, 0.36, 0.14)), 0.025)
    end = pts[-1][0]
    plug = part('Plug', blob(end + V((0, 0.05, 0.08)), (0.12, 0.1, 0.12), 12, 8, flat=1), [M['GOO'], M['OUT']], lambda v: V((0.25, 0.25, 0.3)), 0.025)
    prongs = [part(f'Prong{s}', blob(end + V((0.05 * s, 0.05, 0.26)), (0.02, 0.02, 0.08), 8, 6, flat=1), [M['GOO'], M['OUT']], lambda v: V((1.0, 0.85, 0.35)), 0.012) for s in (-1, 1)]
    tail = toon.join([tail, plug, *prongs], 'Tail')
    sparks = toon.join([bolt_bit(f'Bolt{i}', V((math.cos(a) * 0.95, math.sin(a) * 0.95, 1.45)), i, None, None, GLOW)
                        for i, a in enumerate([0.3, 0.3 + math.tau / 3, 0.3 + 2 * math.tau / 3])], 'Sparks')
    r = toon.rig('Rat', {
        'body': ((0, 0, 0), (0, 0, 1.0), None),
        'earL': ((-0.4, 0.05, 1.2), (-0.5, 0.05, 1.6), 'body'),
        'earR': ((0.4, 0.05, 1.2), (0.5, 0.05, 1.6), 'body'),
        'tail': ((0, 0.6, 0.3), (0, 1.1, 1.2), 'body'),
        'orbit': ((0, 0, 0.8), (0, 0, 1.3), None),
    }, [(core, {'body': lambda co: 1.0}), (ears[0], {'earL': lambda co: 1.0}), (ears[1], {'earR': lambda co: 1.0}),
        (tail, {'tail': lambda co: 1.0}), (sparks, {'orbit': lambda co: 1.0})])
    toon.action(r, 'idle', loop_keys(lambda t: {   # little hops, ears twitching, tail swishing
        'body': {'location': (0, 0.12 * abs(math.sin(t * 2)), 0), 'scale': (1 + 0.05 * math.cos(t * 4), 1 - 0.05 * math.cos(t * 4), 1 + 0.05 * math.cos(t * 4))},
        'earL': {'rotation_euler': (0, 0, 0.2 * max(0, math.sin(t * 3)) ** 4)},
        'earR': {'rotation_euler': (0, 0, -0.2 * max(0, math.sin(t * 3 + 1.5)) ** 4)},
        'tail': {'rotation_euler': (0, 0, 0.3 * math.sin(t))},
        'orbit': {'rotation_euler': (0, t * 2, 0)},
    }))
    toon.action(r, 'die', die_keys(lambda p: {   # zapped: jumps, flips on its back
        'body': {'location': (0, 0.5 * math.sin(p * math.pi), 0), 'rotation_euler': (-1.6 * smooth(0.1, 0.9, p), 0, 0)},
        'earL': {'rotation_euler': (0, 0, -0.5 * p)}, 'earR': {'rotation_euler': (0, 0, 0.5 * p)},
        'tail': {'rotation_euler': (0, 0, 0)},
        'orbit': {'scale': (max(0.02, 1 - p),) * 3},
    }))
    toon.export(r, 'boss-rat')


# ------------------------------------------------------------------ Star Eater (void): a round cosmic glutton with a starry mouth and a ring
def stareater():
    M = mats((0.03, 0.01, 0.1))
    GLOW = toon.mat('Glow', (1.0, 0.95, 0.75), 0.4, emit=(1.0, 0.95, 0.75))
    C = V((0, 0, 1.6))
    st = [(0, V((0.06, 0.05, 0.22))), (0.55, V((0.22, 0.16, 0.55))), (1, V((0.46, 0.36, 0.9)))]
    rnd = random.Random(9)
    dots = {}
    def skin(v):
        if v not in dots:
            dots[v] = rnd.random() < 0.035
        c = grad(st, C.z - 1.0, C.z + 1.0)(v)
        return c.lerp(V((0.75, 0.7, 1.0)), 0.55) if dots[v] else c
    body = part('Body', blob(C, (1.05, 1.0, 0.95), 36, 20, flat=0.85), [M['GOO'], M['OUT']], skin, 0.06)
    hit, mp, mn, *_ = body.ray_cast(V((0, -10, C.z - 0.25)), V((0, 1, 0)))
    MOUTHC = toon.mat('Mouth', (0.02, 0.01, 0.06), 0.5)
    mouth = toon.sphere('Maw', MOUTHC, mp - mn * 0.06, (0.62, 0.16, 0.42), 24, 12)
    stars = [toon.sphere(f'MS{i}', GLOW, mp + V((x, -0.05, z)), (s, s * 0.5, s), 8, 5) for i, (x, z, s) in enumerate(
        [(-0.3, 0.1, 0.04), (0.18, 0.18, 0.03), (0.32, -0.12, 0.05), (-0.1, -0.2, 0.03), (0.02, 0.02, 0.06), (-0.4, -0.08, 0.025)])]
    teeth = [part(f'Tooth{i}', drop(mp + V((x, -0.08, 0.36 - abs(x) * 0.25)), 0.06, 0.15, 0.5, up=False, k=1.2), [M['GOO'], M['OUT']], lambda v: V((1, 1, 1)), 0.015)
             for i, x in enumerate([-0.36, -0.12, 0.12, 0.36])]
    arms = [part(f'Arm{s}', blob(V((1.0 * s, -0.15, C.z - 0.35)), (0.2, 0.17, 0.17), 14, 10, flat=1), [M['GOO'], M['OUT']], lambda v: st[1][1], 0.035) for s in (-1, 1)]
    core = toon.join([body, mouth, *stars, *teeth, *arms, *face(body, M, C.z + 0.42, 0.33, 0.17, cheeks=True, mouth='none')], 'Core')
    tilt(core, C, -0.25)
    # ring around the middle, tilted like a planet's
    rot = Euler((0.32, 0.18, 0)).to_matrix().to_4x4()
    bm = torus(1.55, 0.07)
    bm.transform(Matrix.Translation(C) @ rot)
    ring = part('Ring', bm, [M['GOO'], M['OUT']], lambda v: V((1.0, 0.82, 0.45)), 0.02)
    n = (rot @ V((0, 0, 1, 0))).to_3d()
    # orbiting little stars and a planet
    bits = []
    for i in range(5):
        a = i / 5 * math.tau
        p = C + V((math.cos(a) * 1.95, math.sin(a) * 1.95, 0.35 * math.sin(a * 2)))
        if i == 2:
            bits.append(part('Planet', blob(p, (0.16, 0.16, 0.16), 14, 10, flat=1), [M['GOO'], M['OUT']], lambda v: V((0.4, 0.85, 0.7)) if v.co.z > p.z else V((0.25, 0.6, 0.75)), 0.025))
        else:
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=4, v_segments=2, radius=1)
            for v in bm.verts:
                v.co = V((v.co.x * 0.13, v.co.y * 0.05, v.co.z * 0.13)) + p
            bits.append(toon.to_obj(f'Star{i}', bm, [GLOW], smooth=False))
    bits = toon.join(bits, 'Bits')
    r = toon.rig('StarEater', {
        'core': (tuple(C - V((0, 0, 1.0))), tuple(C), None),
        'ring': (tuple(C), tuple(C + n * 0.6), 'core'),
        'orbit': (tuple(V((0, 0, C.z))), tuple(V((0, 0, C.z + 0.5))), None),
    }, [(core, {'core': lambda co: 1.0}), (ring, {'ring': lambda co: 1.0}), (bits, {'orbit': lambda co: 1.0})])
    toon.action(r, 'idle', loop_keys(lambda t: {   # floats and gulps; ring and stars turn
        'core': {'location': (0, 0.1 * math.sin(t), 0), 'scale': (1 + 0.04 * math.sin(t * 2), 1 - 0.05 * math.sin(t * 2), 1 + 0.04 * math.sin(t * 2))},
        'ring': {'rotation_euler': (0, t, 0)},
        'orbit': {'rotation_euler': (0, -t, 0)},
    }))
    toon.action(r, 'die', die_keys(lambda p: {   # swallows itself
        'core': {'rotation_euler': (0, p * 8, 0), 'scale': (max(0.02, 1 - p ** 1.3),) * 3, 'location': (0, -0.4 * p, 0)},
        'ring': {'rotation_euler': (0, p * 10, 0), 'scale': (1 + 0.6 * p, 1, 1 + 0.6 * p)},
        'orbit': {'rotation_euler': (0, -p * 12, 0), 'scale': (max(0.02, 1 - p),) * 3},
    }))
    toon.export(r, 'boss-stareater')


BUILD = dict(kraken=kraken, mole=mole, candle=candle, rat=rat, stareater=stareater)
if __name__ == '__main__':
    for k in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(BUILD)):
        BUILD[k]()
