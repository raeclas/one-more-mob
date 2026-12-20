# Five elemental mobs: void, fire, water, earth, lightning. One shared build: a body with a big face high on the
# front, two floating hands and three bits orbiting the body. Each element changes the body shape, colours and bits.
# Exports field3d/assets/bosses/elem-<kind>.glb.
# Run: blender --background --python tools/blender/elementals.py [-- void fire ...]
import sys, os, math, random, bmesh, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from mathutils import Vector, Matrix

V = Vector


def lerp3(stops, t):
    """stops: [(t, Vector colour)], sorted. Linear blend."""
    t = max(0.0, min(1.0, t))
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        if t <= b:
            return ca.lerp(cb, (t - a) / (b - a) if b > a else 0)
    return stops[-1][1]


def drop(center, r, h_tip, h_base, up=True, seg=24, rings=14, lean=(0, 0), wob=0.0, k=0.9):
    """A teardrop: round base, pointed tip (up or down), optional lean of the tip and a wobble around it."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        tip = z > 0 if up else z < 0
        a = abs(z)
        if tip:
            s = (1 - a) ** k * (1 + 0.35 * a)
            ang = math.atan2(y, x)
            s *= 1 + wob * math.sin(ang * 3 + a * 4)
            x, y = x * s, y * s
            z = (a * h_tip) * (1 if up else -1)
            x += lean[0] * a * a; y += lean[1] * a * a
        else:
            z = z * h_base
        v.co = V((x * r, y * r, z * (1 if tip else r))) + center
    return bm


def part(name, bm, mats, colour, hull=0.045, smooth=True):
    toon.paint(bm, colour)
    if hull:
        toon.hull(bm, hull)
    return toon.to_obj(name, bm, mats, smooth)


def facets(bm, amount, seed):
    rnd = random.Random(seed)
    for v in bm.verts:
        v.co += V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * amount


def build(kind):
    toon.reset()
    E = ELEMENTS[kind]
    GOO = toon.mat('Goo', (1, 1, 1), 0.35, vcol=True)
    OUT = toon.outline_mat(E['outline'])
    INK = toon.mat('Ink', (0.04, 0.03, 0.05), 0.3)
    WHITE = toon.mat('Shine', (1, 1, 1), 0.2)
    MOUTH = toon.mat('Mouth', (0.3, 0.05, 0.1), 0.5)
    CHEEK = toon.mat('Cheek', (1.0, 0.5, 0.6), 0.6)
    GLOW = toon.mat('Glow', E['glow'], 0.4, emit=E['glow'])   # the game keeps 'Glow' lit (never flashed off)
    C = E['center']

    # --- body
    body = E['body'](GOO, OUT)

    # --- face: eyes, shines, cheeks and mouth placed on the body's front surface
    def surface(x, z):
        hit, loc, nrm, *_ = body.ray_cast(V((x, -5, z)), V((0, 1, 0)))
        return loc, nrm

    ez, ex, es = C.z + E['eye'][0], E['eye'][1], E['eye'][2]
    face = []
    for side in (-1, 1):
        p, n = surface(ex * side, ez)
        eye = GLOW if E.get('glow_eyes') else INK
        face.append(toon.sphere(f'Eye{side}', eye, p - n * 0.02, (es * 0.8, es * 0.45, es), 16, 10, rot=(0, 0, side * -0.25)))
        if not E.get('glow_eyes'):
            face.append(toon.sphere(f'ShineA{side}', WHITE, p + n * 0.05 + V((-0.03, 0, 0.05)) * es / 0.15, (es * 0.33, es * 0.2, es * 0.38), 10, 6))
            face.append(toon.sphere(f'ShineB{side}', WHITE, p + n * 0.05 + V((0.035, 0, -0.05)) * es / 0.15, (es * 0.17, es * 0.12, es * 0.17), 8, 5))
        if E.get('cheeks', True):
            c, cn = surface((ex + es * 0.9) * side, ez - es * 1.05)
            face.append(toon.sphere(f'Cheek{side}', CHEEK, c - cn * 0.005, (es * 0.55, es * 0.2, es * 0.28), 12, 8, rot=(0, 0, side * -0.5)))
    m, mn = surface(0, ez - es * 1.25)
    face.append(toon.sphere('Mouth', MOUTH, m - mn * 0.012, (es * 0.5, es * 0.3, es * 0.36), 14, 8, keep=lambda co: co.z <= 0.01))
    core = toon.join([body, *face], 'Core')
    tilt = E.get('tilt', -0.3)   # tip the face toward the camera, which looks down
    core.data.transform(Matrix.Translation(C) @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Translation(-C))

    # --- hands and orbiting bits
    hands = []
    for side in (-1, 1):
        hp = C + V((E['hand'][0] * side, -0.05, E['hand'][1]))
        hands.append(E['handfn'](f'Hand{side}', hp, side, GOO, OUT))
    bits = toon.join([E['bitfn'](f'Bit{i}', C + V((math.cos(a) * E['orbit'], math.sin(a) * E['orbit'], E['orbit_z'] + 0.08 * math.sin(a * 2))), i, GOO, OUT, GLOW)
                      for i, a in enumerate([0.5, 0.5 + math.tau / 3, 0.5 + 2 * math.tau / 3])], 'Bits')

    # --- rig: root, a core that floats, two hands and an orbit spinner
    H0 = [C + V((E['hand'][0] * s, -0.05, E['hand'][1])) for s in (-1, 1)]
    r = toon.rig('Elemental', {
        'root': ((0, 0, 0), (0, 0, 0.3), None),
        'core': (tuple(C - V((0, 0, 0.2))), tuple(C + V((0, 0, 0.3))), 'root'),
        'handL': (tuple(H0[0]), tuple(H0[0] + V((0, 0, 0.2))), 'root'),
        'handR': (tuple(H0[1]), tuple(H0[1] + V((0, 0, 0.2))), 'root'),
        'orbit': (tuple(V((0, 0, C.z))), tuple(V((0, 0, C.z + 0.3))), 'root'),
    }, [(core, {'core': lambda co: 1.0}), (hands[0], {'handL': lambda co: 1.0}), (hands[1], {'handR': lambda co: 1.0}), (bits, {'orbit': lambda co: 1.0})])

    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
    bob, sq = E.get('bob', 0.07), E.get('squash', 0.03)
    keys = []
    for f in range(0, 49, 4):
        t = f / 48 * math.tau
        keys.append((f, {
            'core': {'location': (0, bob * math.sin(t), 0), 'scale': (1 + sq * math.sin(t * 2), 1 - sq * math.sin(t * 2), 1 + sq * math.sin(t * 2))},
            'handL': {'location': (0, bob * 1.3 * math.sin(t + 1.2), 0), 'rotation_euler': (0, 0, 0.15 * math.sin(t))},
            'handR': {'location': (0, bob * 1.3 * math.sin(t + 2.4), 0), 'rotation_euler': (0, 0, -0.15 * math.sin(t))},
            'orbit': {'rotation_euler': (0, t, 0)},
        }))
    toon.action(r, 'idle', keys)
    dkeys = []
    for f in range(0, 25, 3):
        p = f / 24
        s = max(0.02, 1 - p ** 1.5)
        if kind == 'earth':   # crumbles flat
            cs = (1 + 0.3 * p, max(0.05, 1 - p), 1 + 0.3 * p); cl = (0, -0.25 * p, 0)
        else:                 # pops up and fades to a speck
            cs = (s, s, s); cl = (0, 0.35 * math.sin(p * math.pi) - 0.3 * p, 0)
        dkeys.append((f, {
            'core': {'location': cl, 'scale': cs},
            'handL': {'location': (-0.5 * p, -0.4 * p, 0), 'scale': (s, s, s)},
            'handR': {'location': (0.5 * p, -0.4 * p, 0), 'scale': (s, s, s)},
            'orbit': {'rotation_euler': (0, p * 6, 0), 'scale': (1 + p, s, 1 + p)},
        }))
    toon.action(r, 'die', dkeys)
    toon.export(r, 'elem-' + kind)


# ---------------------------------------------------------------- per element
def grad(stops, z0, z1):
    return lambda v: lerp3(stops, (v.co.z - z0) / (z1 - z0))


def void_body(GOO, OUT):
    C = ELEMENTS['void']['center']
    st = [(0, V((0.05, 0.02, 0.14))), (0.45, V((0.22, 0.1, 0.45))), (1, V((0.5, 0.3, 0.85)))]
    body = part('Body', drop(C, 0.46, 0.95, 0.88, up=False, lean=(0.25, 0.1), k=1.1), [GOO, OUT], grad(st, C.z - 0.9, C.z + 0.42), 0.05)
    return body


def fire_body(GOO, OUT):
    C = ELEMENTS['fire']['center']
    st = [(0, V((1.0, 0.86, 0.3))), (0.45, V((1.0, 0.55, 0.12))), (1, V((0.86, 0.16, 0.07)))]
    col = grad(st, C.z - 0.35, C.z + 0.95)
    parts = [part('Body', drop(C, 0.44, 0.95, 0.85, lean=(-0.12, 0), wob=0.1), [GOO, OUT], col, 0.05)]
    for i, (dx, h, ln) in enumerate([(-0.3, 0.55, -0.25), (0.32, 0.6, 0.28)]):
        parts.append(part(f'Tongue{i}', drop(C + V((dx, 0.06, 0.12)), 0.2, h, 0.7, lean=(ln, 0.05)), [GOO, OUT], col, 0.04))
    return toon.join(parts, 'Body')


def water_body(GOO, OUT):
    C = ELEMENTS['water']['center']
    st = [(0, V((0.08, 0.28, 0.74))), (0.55, V((0.22, 0.6, 0.95))), (1, V((0.66, 0.93, 1.0)))]
    col = grad(st, C.z - 0.45, C.z + 0.8)
    parts = [part('Body', drop(C, 0.47, 0.8, 0.92, lean=(0.18, 0.05), k=1.0), [GOO, OUT], col, 0.05)]
    # a little curl of wave on top
    parts.append(part('Curl', drop(C + V((0.16, 0.05, 0.62)), 0.13, 0.28, 0.8, lean=(-0.22, 0)), [GOO, OUT], col, 0.035))
    return toon.join(parts, 'Body')


def earth_body(GOO, OUT):
    C = ELEMENTS['earth']['center']
    st = [(0, V((0.36, 0.26, 0.19))), (0.6, V((0.55, 0.42, 0.3))), (1, V((0.66, 0.55, 0.42)))]
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=1)
    for v in bm.verts:
        v.co = V((v.co.x * 0.6, v.co.y * 0.52, v.co.z * 0.5)) + C
    facets(bm, 0.045, 3)
    body = part('Body', bm, [GOO, OUT], grad(st, C.z - 0.5, C.z + 0.5), 0.05, smooth=False)
    # moss cap: the top of a slightly bigger rock, green
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=1)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.45], context='VERTS')
    for v in bm.verts:
        v.co = V((v.co.x * 0.62, v.co.y * 0.55, v.co.z * 0.53)) + C + V((0, 0, 0.015))
    facets(bm, 0.03, 7)
    moss = part('Moss', bm, [GOO, OUT], lambda v: V((0.35, 0.62, 0.22)) if v.co.z > C.z + 0.38 else V((0.27, 0.5, 0.17)), 0.04, smooth=False)
    return toon.join([body, moss], 'Body')


def spark_body(GOO, OUT):
    C = ELEMENTS['spark']['center']
    st = [(0, V((1.0, 0.82, 0.2))), (0.6, V((1.0, 0.93, 0.45))), (1, V((1.0, 1.0, 0.78)))]
    col = grad(st, C.z - 0.45, C.z + 0.45)
    parts = [part('Body', drop(C, 0.42, 0.45, 0.42, seg=24, rings=14, k=0.0), [GOO, OUT], col, 0.05)]   # k=0: a round ball
    spikes = [(-0.85, 0.35), (-0.45, 0.75), (0, 0.92), (0.45, 0.75), (0.85, 0.35), (-1.3, -0.05), (1.3, -0.05)]
    for i, (a, up) in enumerate(spikes):   # zig-zag spikes fanned around the top half
        d = V((math.sin(a), 0.12, math.cos(a) * 0.9 + 0.1)).normalized()
        base = C + d * 0.3
        bm = drop(V((0, 0, 0)), 0.13, 0.42 + 0.08 * (i % 2), 0.5, k=1.3)
        rot = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bm.transform(Matrix.Translation(base) @ rot)
        parts.append(part(f'Spike{i}', bm, [GOO, OUT], lambda v: V((0.35, 0.85, 1.0)) if (v.co - C).length > 0.58 else V((1.0, 0.86, 0.3)), 0.035))
    return toon.join(parts, 'Body')


def blob_hand(scale, up=True, colour=None, low=False):
    def make(name, p, side, GOO, OUT):
        if low:
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=1)
            for v in bm.verts:
                v.co = V((v.co.x * scale, v.co.y * scale * 0.85, v.co.z * scale * 0.85)) + p
            facets(bm, scale * 0.12, 11 + side)
            return part(name, bm, [GOO, OUT], colour, 0.035, smooth=False)
        bm = drop(p, scale, scale * 1.7, scale, up=up, lean=(0.08 * side, 0))
        return part(name, bm, [GOO, OUT], colour, 0.035)
    return make


def gem_bit(size, colour, glow=False, seg=4):
    def make(name, p, i, GOO, OUT, GLOW):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=2 if seg <= 6 else 6, radius=1)
        for v in bm.verts:
            v.co = V((v.co.x * size, v.co.y * size, v.co.z * size * 1.5)) + p
        if glow:
            return toon.to_obj(name, bm, [GLOW], smooth=False)
        return part(name, bm, [GOO, OUT], colour, 0.025, smooth=False)
    return make


def bolt_bit(name, p, i, GOO, OUT, GLOW):
    """A small zig-zag bolt: three thin slabs in a Z shape."""
    pts = [V((-0.04, 0, 0.14)), V((0.04, 0, 0.03)), V((-0.03, 0, -0.03)), V((0.05, 0, -0.15))]
    objs = []
    for j, (a, b) in enumerate(zip(pts, pts[1:])):
        mid, d = (a + b) / 2, (b - a)
        o = toon.sphere(f'{name}{j}', GLOW, p + mid, (0.025, 0.02, d.length * 0.62), 6, 4, rot=(0, math.atan2(d.x, d.z), 0))
        objs.append(o)
    return toon.join(objs, name)


ELEMENTS = {
    'void': dict(center=V((0, 0, 1.0)), outline=(0.05, 0.01, 0.1), glow=(0.86, 0.72, 1.0), glow_eyes=True, cheeks=False,
                 eye=(0.13, 0.17, 0.12), hand=(0.62, -0.05), orbit=0.75, orbit_z=1.05, tilt=-0.25,
                 body=void_body, handfn=blob_hand(0.14, up=False, colour=lambda v: V((0.3, 0.16, 0.6))),
                 bitfn=gem_bit(0.08, None, glow=True)),
    'fire': dict(center=V((0, 0, 0.75)), outline=(0.22, 0.05, 0.02), glow=(1.0, 0.6, 0.15),
                 eye=(0.06, 0.16, 0.13), hand=(0.6, -0.05), orbit=0.72, orbit_z=0.95,
                 body=fire_body, handfn=blob_hand(0.13, colour=lambda v: V((1.0, 0.62, 0.15))),
                 bitfn=gem_bit(0.06, None, glow=True, seg=8)),
    'water': dict(center=V((0, 0, 0.75)), outline=(0.02, 0.07, 0.2), glow=(0.7, 0.95, 1.0),
                  eye=(0.04, 0.17, 0.13), hand=(0.62, -0.08), orbit=0.75, orbit_z=0.85,
                  body=water_body, handfn=blob_hand(0.13, colour=lambda v: V((0.3, 0.66, 0.97))),
                  bitfn=lambda name, p, i, GOO, OUT, GLOW: part(name, drop(p, 0.07, 0.12, 0.07), [GOO, OUT], lambda v: V((0.55, 0.88, 1.0)), 0.025)),
    'earth': dict(center=V((0, 0, 0.5)), outline=(0.12, 0.07, 0.03), glow=(0.6, 0.9, 0.4), bob=0.0, squash=0.04,
                  eye=(0.05, 0.19, 0.13), hand=(0.72, -0.18), orbit=0.85, orbit_z=0.45, tilt=-0.2,
                  body=earth_body, handfn=blob_hand(0.2, colour=lambda v: V((0.5, 0.38, 0.27)), low=True),
                  bitfn=gem_bit(0.07, lambda v: V((0.45, 0.36, 0.28)), seg=5)),
    'spark': dict(center=V((0, 0, 0.85)), outline=(0.04, 0.06, 0.22), glow=(0.5, 0.92, 1.0),
                  eye=(0.1, 0.16, 0.13), hand=(0.62, -0.1), orbit=0.78, orbit_z=0.72, tilt=-0.5,
                  body=spark_body, handfn=blob_hand(0.12, colour=lambda v: V((1.0, 0.88, 0.35))),
                  bitfn=bolt_bit),
}

if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(ELEMENTS)
    for k in want:
        build(k)
