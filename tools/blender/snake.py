# Snake, the Iron Quarry mob: a coiled striped body, a neck rising from the back, a big round head with a forked tongue.
# Exports field3d/assets/bosses/snake.glb.  Run: blender --background --python tools/blender/snake.py
import sys, os, math, bmesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import toon
from mathutils import Vector, Matrix

toon.reset()
GOO = toon.mat('Goo', (1, 1, 1), 0.35, vcol=True)
OUT = toon.outline_mat((0.09, 0.03, 0.12))
INK = toon.mat('Ink', (0.04, 0.03, 0.05), 0.3)
WHITE = toon.mat('Shine', (1, 1, 1), 0.2)
MOUTH = toon.mat('Mouth', (0.35, 0.06, 0.1), 0.5)
CHEEK = toon.mat('Cheek', (1.0, 0.5, 0.6), 0.6)
TONGUE = toon.mat('Tongue', (0.95, 0.2, 0.3), 0.4)

MAIN, STRIPE, BELLY = Vector((0.46, 0.28, 0.78)), Vector((0.72, 0.56, 0.96)), Vector((1.0, 0.9, 0.68))
HEAD = Vector((0, -0.05, 1.12))


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# --- the path: a flat spiral (tail inside) that ends at the back, then a neck curving up and over to the head
path = []   # (point, radius)
N = 80
for i in range(N):
    s = i / (N - 1)
    th = math.pi / 2 - (1 - s) * 2.3 * math.pi
    R = 0.16 + 0.52 * s
    r = 0.04 + 0.18 * smooth(0, 0.4, s)
    path.append((Vector((R * math.cos(th), R * math.sin(th), r + 0.07 * s)), r))
p0 = path[-1][0]
ctrl = [p0, p0 + Vector((-0.4, 0, 0.12)), HEAD + Vector((0, 0.42, -0.5)), HEAD]
for i in range(1, 36):
    t = i / 35
    u = 1 - t
    p = ctrl[0] * u ** 3 + ctrl[1] * 3 * u * u * t + ctrl[2] * 3 * u * t * t + ctrl[3] * t ** 3
    path.append((p, 0.22 - 0.05 * t))

# --- sweep a tube along the path (parallel-transport frames so the neck doesn't twist)
M = 14
bm = bmesh.new()
rings, along = [], {}
n_prev = Vector((0, 0, 1))
for i, (p, r) in enumerate(path):
    a = path[max(i - 1, 0)][0]; b = path[min(i + 1, len(path) - 1)][0]
    t = (b - a).normalized()
    n = (n_prev - t * n_prev.dot(t)).normalized()
    n_prev = n
    bnorm = t.cross(n)
    ring = []
    for k in range(M):
        ang = k / M * math.tau
        d = n * math.cos(ang) + bnorm * math.sin(ang)
        v = bm.verts.new(p + d * r)
        along[v] = (i / (len(path) - 1), d.z)
        ring.append(v)
    rings.append(ring)
for a, b in zip(rings, rings[1:]):
    for k in range(M):
        bm.faces.new((a[k], a[(k + 1) % M], b[(k + 1) % M], b[k]))
tip = bm.verts.new(path[0][0] - (path[1][0] - path[0][0]).normalized() * 0.05)   # pointed tail
along[tip] = (0, 0)
for k in range(M):
    bm.faces.new((rings[0][(k + 1) % M], rings[0][k], tip))
bm.normal_update()


def body_color(v):
    s, dz = along[v]
    if dz < -0.45:
        return BELLY
    return STRIPE if int(s * 18) % 2 else MAIN


toon.paint(bm, body_color)
toon.hull(bm, 0.05)
body = toon.to_obj('Body', bm, [GOO, OUT])

# --- head: a round, slightly wide head with a snout bulge, cream under the jaw
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=1)
for v in bm.verts:
    x, y, z = v.co
    if y < 0:
        y *= 1.12
    v.co = Vector((x * 0.42, y * 0.4, z * 0.33)) + HEAD
toon.paint(bm, lambda v: BELLY if v.co.z < HEAD.z - 0.17 else MAIN.lerp(STRIPE, 0.15))
toon.hull(bm, 0.045)
head = toon.to_obj('Head', bm, [GOO, OUT])


def surface(x, z):
    hit, loc, nrm, *_ = head.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
    return loc, nrm


face = []
for side in (-1, 1):
    p, n = surface(0.19 * side, HEAD.z + 0.11)
    face.append(toon.sphere(f'Eye{side}', INK, p - n * 0.02, (0.13, 0.07, 0.16), 16, 10, rot=(0, 0, side * -0.3)))
    face.append(toon.sphere(f'ShineA{side}', WHITE, p + n * 0.06 + Vector((-0.035, 0, 0.06)), (0.05, 0.03, 0.06), 10, 6))
    face.append(toon.sphere(f'ShineB{side}', WHITE, p + n * 0.06 + Vector((0.04, 0, -0.06)), (0.025, 0.018, 0.025), 8, 5))
    c, cn = surface(0.29 * side, HEAD.z - 0.04)
    face.append(toon.sphere(f'Cheek{side}', CHEEK, c - cn * 0.005, (0.08, 0.03, 0.04), 12, 8, rot=(0, 0, side * -0.6)))
m, mn = surface(0, HEAD.z - 0.08)
face.append(toon.sphere('Mouth', MOUTH, m - mn * 0.015, (0.09, 0.05, 0.06), 14, 8, keep=lambda co: co.z <= 0.01))
face.append(toon.sphere('Tongue', TONGUE, m + Vector((0, -0.1, -0.04)), (0.025, 0.11, 0.015), 10, 6, rot=(-0.35, 0, 0)))
for side in (-1, 1):
    face.append(toon.sphere(f'Fork{side}', TONGUE, m + Vector((0.03 * side, -0.22, -0.08)), (0.018, 0.05, 0.012), 8, 5, rot=(-0.35, 0, side * 0.5)))
face.append(toon.sphere('Gloss', WHITE, HEAD + Vector((-0.2, -0.12, 0.24)), (0.06, 0.04, 0.12), 10, 6, rot=(0.5, 0.2, -0.8)))
head = toon.join([head, *face], 'Head')
# tip the face up toward the camera, which looks down on the field
head.data.transform(Matrix.Translation(HEAD) @ Matrix.Rotation(-0.45, 4, 'X') @ Matrix.Translation(-HEAD))

# --- rig: body bone at the base, neck bone pivoting where the neck leaves the coil; the head rides the neck
neck_w = lambda co: smooth(0.32, 0.85, co.z)
r = toon.rig('Snake', {
    'body': ((0, 0, 0), (0, 0, 0.5), None),
    'neck': ((0, 0.55, 0.32), (0, 0.35, 0.9), 'body'),
}, [
    (body, {'body': lambda co: 1 - neck_w(co), 'neck': neck_w}),
    (head, {'neck': lambda co: 1.0}),
])

Z = (0, 0, 0)
toon.action(r, 'idle', [   # a slow sway, head swinging side to side
    (0, {'neck': {'rotation_euler': Z}, 'body': {'scale': (1, 1, 1)}}),
    (12, {'neck': {'rotation_euler': (0.06, 0.16, 0.05)}, 'body': {'scale': (1.03, 0.97, 1.03)}}),
    (24, {'neck': {'rotation_euler': Z}, 'body': {'scale': (1, 1, 1)}}),
    (36, {'neck': {'rotation_euler': (0.06, -0.16, -0.05)}, 'body': {'scale': (1.03, 0.97, 1.03)}}),
    (48, {'neck': {'rotation_euler': Z}, 'body': {'scale': (1, 1, 1)}}),
])
toon.action(r, 'die', [   # recoil, then flop forward
    (0, {'neck': {'rotation_euler': Z}, 'body': {'scale': (1, 1, 1)}}),
    (6, {'neck': {'rotation_euler': (-0.35, 0, 0.2)}, 'body': {'scale': (0.97, 1.05, 0.97)}}),
    (20, {'neck': {'rotation_euler': (1.25, 0.1, 0.35)}, 'body': {'scale': (1.08, 0.85, 1.08)}}),
    (32, {'neck': {'rotation_euler': (1.4, 0.1, 0.4)}, 'body': {'scale': (1.12, 0.78, 1.12)}}),
])
toon.export(r, 'snake')
