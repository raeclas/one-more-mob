# Slime King, the first boss. Builds the model, rig and animations, then exports field3d/assets/bosses/slime-king.glb.
# Run: blender --background --python tools/blender/slime_king.py
# Faces Blender -Y, which becomes glTF +Z (the way the game's Kenney characters face).
import bpy, bmesh, math, os
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'field3d', 'assets', 'bosses', 'slime-king.glb')
BLEND = os.path.join(os.path.dirname(__file__), 'slime_king.blend')

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24


def mat(name, color, rough=0.5, metal=0.0, emit=None):
    m = bpy.data.materials.new(name)
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = 0.6
    return m


GOO = mat('Goo', (0.22, 0.72, 0.38), 0.25)
GOO_DARK = mat('GooDark', (0.10, 0.42, 0.22), 0.4)
INK = mat('Ink', (0.03, 0.03, 0.04), 0.3)
WHITE = mat('Shine', (1, 1, 1), 0.2)
CHEEK = mat('Cheek', (0.95, 0.45, 0.5), 0.6)
GOLD = mat('Gold', (1.0, 0.74, 0.16), 0.35)   # not metallic: the game has no reflections, so metal renders black
RUBY = mat('Ruby', (0.85, 0.08, 0.15), 0.15, 0.0, (0.6, 0.02, 0.05))
SAPPHIRE = mat('Sapphire', (0.1, 0.3, 0.95), 0.15, 0.0, (0.02, 0.1, 0.6))


def obj_from_bm(name, bm, material, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(material)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def sphere(name, material, loc, scale, seg=24, rings=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    o = obj_from_bm(name, bm, material)
    o.location, o.scale = loc, scale
    return o


# --- body: a squashed sphere with a wide, flat base and a lazy drip ring
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=1)
for v in bm.verts:
    x, y, z = v.co
    if z < -0.55:                      # flatten and flare the base
        k = 1.0 + 0.12 * (-0.55 - z) / 0.45
        z = -0.55 + (z + 0.55) * 0.12
        x, y = x * k, y * k
    ang = math.atan2(y, x)
    if -0.6 < z < -0.2:                # little drips bulging around the lower body
        bulge = 1 + 0.05 * max(0, math.sin(ang * 7)) * (1 - abs(z + 0.4) / 0.2)
        x, y = x * bulge, y * bulge
    v.co = Vector((x * 1.3, y * 1.3, (z + 0.6) * 1.0))
body = obj_from_bm('Body', bm, GOO)

# puddle rim at the base, a shade darker
rim = sphere('Rim', GOO_DARK, (0, 0, 0.04), (1.48, 1.48, 0.08), 40, 8)

depsgraph = bpy.context.evaluated_depsgraph_get()


def surface(x, z, front=True):
    """Point on the body's front (-Y) at x, z."""
    hit, loc, nrm, *_ = body.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
    return loc, nrm


# --- face
for side in (-1, 1):
    p, n = surface(0.42 * side, 1.0)
    eye = sphere(f'Eye{side}', INK, p + n * -0.02, (0.13, 0.08, 0.2), 16, 10)
    eye.rotation_euler = (0, 0, side * -0.3)
    shine = sphere(f'Shine{side}', WHITE, p + n * 0.05 + Vector((0.04 * side, 0, 0.07)), (0.045, 0.03, 0.06), 10, 6)
    c, cn = surface(0.72 * side, 0.72)
    cheek = sphere(f'Cheek{side}', CHEEK, c + cn * -0.01, (0.16, 0.05, 0.08), 14, 8)
    cheek.rotation_euler = (0, 0, side * -0.55)
m, mn = surface(0, 0.68)
mouth = sphere('Mouth', INK, m + mn * -0.02, (0.16, 0.05, 0.07), 14, 8)
shine_big = sphere('BodyShine', WHITE, Vector((-0.78, -0.72, 1.18)), (0.2, 0.1, 0.11), 14, 8)
shine_big.rotation_euler = (0.5, 0.3, -0.6)

# --- crown, sitting on top, tilted a little
top = body.ray_cast(Vector((0, 0, 10)), Vector((0, 0, -1)))[1].z
crown_parts = []
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.5, radius2=0.56, depth=0.3)
band = obj_from_bm('Band', bm, GOLD, smooth=False)
band.location = (0, 0, top + 0.08)
crown_parts.append(band)
for i in range(5):
    a = i / 5 * math.tau + math.pi / 2
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.17, radius2=0.0, depth=0.42)
    spike = obj_from_bm(f'Spike{i}', bm, GOLD, smooth=False)
    spike.location = (math.cos(a) * 0.48, math.sin(a) * 0.48, top + 0.42)
    spike.rotation_euler = (0, 0, a)
    crown_parts.append(spike)
    crown_parts.append(sphere(f'Pearl{i}', GOLD, (math.cos(a) * 0.48, math.sin(a) * 0.48, top + 0.66), (0.07,) * 3, 10, 6))
for i, (a, g) in enumerate([(-math.pi / 2, RUBY), (-math.pi / 2 - 0.75, SAPPHIRE), (-math.pi / 2 + 0.75, SAPPHIRE)]):
    s = 0.1 if g is RUBY else 0.07
    crown_parts.append(sphere(f'Gem{i}', g, (math.cos(a) * 0.55, math.sin(a) * 0.55, top + 0.08), (s, s * 0.6, s), 12, 8))


def join(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    return o


slime = join([body, rim, *[o for o in scene.collection.objects if o.name.startswith(('Eye', 'Shine', 'Cheek', 'Mouth', 'BodyShine'))]], 'Slime')
crown = join(crown_parts, 'Crown')
crown_pivot = Vector((0, 0, top))
# tilt the crown a bit, rakishly, around its base
crown.rotation_euler = (0.12, -0.18, 0)
bpy.context.scene.cursor.location = crown_pivot
bpy.ops.object.select_all(action='DESELECT')
crown.select_set(True)
bpy.context.view_layer.objects.active = crown
bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
crown.location = crown_pivot
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# --- rig: one body bone at the base (squash and stretch from the ground), one free crown bone
arm_data = bpy.data.armatures.new('Rig')
rig = bpy.data.objects.new('SlimeKing', arm_data)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
b = arm_data.edit_bones.new('body'); b.head = (0, 0, 0); b.tail = (0, 0, 1)
c = arm_data.edit_bones.new('crown'); c.head = (0, 0, top); c.tail = (0, 0, top + 0.5)
bpy.ops.object.mode_set(mode='OBJECT')

for o, bone in ((slime, 'body'), (crown, 'crown')):
    g = o.vertex_groups.new(name=bone)
    g.add(range(len(o.data.vertices)), 1.0, 'REPLACE')
    o.parent = rig
    mod = o.modifiers.new('Armature', 'ARMATURE')
    mod.object = rig

# --- animations. Bone space: y is up. Crown follows the top of the body by hand (it doesn't inherit squash).
pb, pc = rig.pose.bones['body'], rig.pose.bones['crown']
for p in (pb, pc):
    p.rotation_mode = 'XYZ'
rig.animation_data_create()


def action(name, keys):
    """keys: list of (frame, body (sx, sy, sz), body lift, crown extra (dx, dy, dz), crown rot (rx, ry, rz))."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    for f, (sw, sh), lift, cofs, crot in keys:
        pb.scale = (sw, sh, sw)
        pb.location = (0, lift, 0)
        pc.location = (cofs[0], top * (sh - 1) + lift + cofs[1], cofs[2])
        pc.rotation_euler = crot
        for p in (pb, pc):
            p.keyframe_insert('location', frame=f)
            p.keyframe_insert('scale', frame=f)
        pc.keyframe_insert('rotation_euler', frame=f)
    return act


Z = (0, 0, 0)
action('idle', [   # slow breathing wobble
    (0, (1.00, 1.00), 0, Z, Z),
    (12, (1.06, 0.92), 0, Z, (0.04, 0, 0)),
    (24, (0.97, 1.05), 0, Z, (-0.03, 0, 0.02)),
    (36, (1.03, 0.96), 0, Z, (0.02, 0, -0.02)),
    (48, (1.00, 1.00), 0, Z, Z),
])
action('walk', [   # a heavy hop
    (0, (1.16, 0.80), 0, Z, Z),
    (6, (0.88, 1.18), 0.25, Z, (-0.08, 0, 0)),
    (12, (0.97, 1.04), 0.85, (0, 0.06, 0), (0.05, 0, 0)),
    (18, (0.94, 1.10), 0.35, (0, 0.04, 0), (0.08, 0, 0)),
    (24, (1.16, 0.80), 0, Z, Z),
])
action('die', [    # a jolt, then it melts into a puddle and the crown rolls off
    (0, (1.00, 1.00), 0, Z, Z),
    (5, (0.86, 1.22), 0.1, (0, 0.15, 0), (0.1, 0, 0.2)),
    (18, (1.45, 0.35), 0, (0.4, -0.2, 0), (0.6, 0, -0.5)),
    (30, (1.70, 0.10), 0, (0.9, -0.55, -0.3), (1.35, 0, -1.2)),
    (40, (1.75, 0.08), 0, (1.0, -0.6, -0.35), (1.5, 0, -1.4)),
])
rig.animation_data.action = bpy.data.actions['idle']

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS')
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('SLIME_OK', OUT, 'top', round(top, 3))
