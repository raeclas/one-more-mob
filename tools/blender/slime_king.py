# Slimes: the Slime King (boss 1) and the small field slime. Builds mesh, outline, rig and animations, then exports
# field3d/assets/bosses/slime-king.glb and field3d/assets/bosses/slime.glb.
# Run: blender --background --python tools/blender/slime_king.py
# Style: teardrop body, vertical colour gradient (vertex colours), dark outline shell (inverted hull), big glossy highlights.
# The game draws these with cel shading. Faces Blender -Y, which becomes glTF +Z (like the Kenney characters).
import bpy, bmesh, math, os
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', '..', 'field3d', 'assets', 'bosses')


def build(crowned):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 24

    def mat(name, color, rough=0.5, emit=None, vcol=False, cull=False):
        m = bpy.data.materials.new(name)
        nt = m.node_tree
        p = nt.nodes['Principled BSDF']
        p.inputs['Base Color'].default_value = (*color, 1)
        p.inputs['Roughness'].default_value = rough
        if vcol:   # base colour comes from the painted gradient
            a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
            nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
        if emit:
            p.inputs['Emission Color'].default_value = (*emit, 1)
            p.inputs['Emission Strength'].default_value = 0.6
        m.use_backface_culling = cull
        return m

    GOO = mat('Goo', (1, 1, 1), 0.3, vcol=True)
    OUTLINE = mat('Outline', (0.02, 0.08, 0.03), 1.0, cull=True)   # name matters: the game leaves it unshaded and untinted
    INK = mat('Ink', (0.04, 0.05, 0.04), 0.3)
    WHITE = mat('Shine', (1, 1, 1), 0.2)
    MOUTH = mat('Mouth', (0.35, 0.06, 0.08), 0.5)
    CHEEK = mat('Cheek', (1.0, 0.5, 0.55), 0.6)
    GOLD = mat('Gold', (1.0, 0.76, 0.18), 0.35)   # not metallic: the game has no reflections, so metal renders black
    RUBY = mat('Ruby', (0.9, 0.08, 0.15), 0.15, (0.6, 0.02, 0.05))
    SAPPHIRE = mat('Sapphire', (0.1, 0.35, 1.0), 0.15, (0.02, 0.1, 0.6))

    def to_obj(name, bm, mats, smooth=True):
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me); bm.free()
        for p in me.polygons:
            p.use_smooth = smooth
        for m in mats:
            me.materials.append(m)
        o = bpy.data.objects.new(name, me)
        scene.collection.objects.link(o)
        return o

    def sphere(name, material, loc, scale, seg=24, rings=12, keep=None):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
        if keep:
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context='VERTS')
        o = to_obj(name, bm, [material])
        o.location, o.scale = loc, scale
        return o

    def hull(bm, thick, slot=1):
        """Inverted-hull outline: a copy of the surface pushed out along normals, faces reversed, in material slot `slot`."""
        bm.normal_update()
        faces = bm.faces[:]
        offs = {v: v.normal.copy() * thick for v in bm.verts}
        dup = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + faces)
        for v_old, v_new in dup['vert_map'].items():
            if v_old in offs:
                v_new.co += offs[v_old]
        new_faces = [f for f in dup['geom'] if isinstance(f, bmesh.types.BMFace)]
        bmesh.ops.reverse_faces(bm, faces=new_faces)
        for f in new_faces:
            f.material_index = slot

    # --- body: teardrop with a flat, flared base; the tip leans a little to one side
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        if z > 0:
            k = 1 - 0.5 * z ** 2
            x, y, z = x * k + 0.18 * z ** 4, y * k, z * (1 + 0.45 * z ** 4)   # pinch to a tip that leans a little
        if z < -0.5:
            f = 1 + 0.1 * (-0.5 - z) / 0.5
            x, y, z = x * f, y * f, -0.5 + (z + 0.5) * 0.15
        v.co = Vector((x * 1.25, y * 1.15, (z + 0.58) * 1.05))
    col = bm.loops.layers.color.new('Col')
    lo, hi = Vector((0.13, 0.5, 0.12, 1)), Vector((0.62, 0.98, 0.34, 1))   # deep green at the base, bright at the top
    for f in bm.faces:
        for l in f.loops:
            t = max(0.0, min(1.0, l.vert.co.z / 1.6))
            l[col] = lo.lerp(hi, t ** 0.8)
    hull(bm, 0.08)
    body = to_obj('Body', bm, [GOO, OUTLINE])

    def surface(x, z):
        hit, loc, nrm, *_ = body.ray_cast(Vector((x, -5, z)), Vector((0, 1, 0)))
        return loc, nrm

    # --- face: big glossy eyes, an open smile, blush
    parts = []
    for side in (-1, 1):
        p, n = surface(0.4 * side, 1.2)   # high on the front: the camera looks down
        eye = sphere(f'Eye{side}', INK, p - n * 0.03, (0.19, 0.1, 0.29), 18, 10)
        eye.rotation_euler = (0, 0, side * -0.28)
        parts.append(eye)
        parts.append(sphere(f'ShineA{side}', WHITE, p + n * 0.07 + Vector((-0.05, 0, 0.11)), (0.075, 0.04, 0.1), 10, 6))
        parts.append(sphere(f'ShineB{side}', WHITE, p + n * 0.07 + Vector((0.06, 0, -0.12)), (0.04, 0.025, 0.04), 8, 5))
        c, cn = surface(0.72 * side, 0.92)
        ch = sphere(f'Cheek{side}', CHEEK, c - cn * 0.005, (0.16, 0.05, 0.08), 14, 8)
        ch.rotation_euler = (0, 0, side * -0.5)
        parts.append(ch)
    m, mn = surface(0, 0.9)
    parts.append(sphere('Mouth', MOUTH, m - mn * 0.02, (0.16, 0.07, 0.13), 16, 10, keep=lambda co: co.z <= 0.01))
    # glossy highlights: a long streak upper left, a dot under it
    s1 = sphere('Gloss1', WHITE, Vector((-0.58, -0.52, 1.42)), (0.08, 0.05, 0.24), 12, 8); s1.rotation_euler = (0.55, 0.2, -0.75)
    s2 = sphere('Gloss2', WHITE, Vector((-0.86, -0.44, 1.02)), (0.055, 0.04, 0.055), 10, 6)
    parts += [s1, s2]

    def join(objs, name):
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if len(objs) > 1:
            bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = name
        return o

    slime = join([body, *parts], 'Slime')
    rigged = [(slime, 'body')]

    # --- crown, around the tip, tilted
    top = 0
    if crowned:
        top = slime.ray_cast(Vector((0, 0, 10)), Vector((0, 0, -1)))[1].z
        cz = top - 0.32
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=False, segments=10, radius1=0.42, radius2=0.5, depth=0.28)
        pieces = [to_obj('Band', bm, [GOLD], smooth=False)]
        pieces[0].location = (0, 0, cz)
        for i in range(5):
            a = i / 5 * math.tau + math.pi / 2
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=0.15, radius2=0.0, depth=0.36)
            sp = to_obj(f'Spike{i}', bm, [GOLD], smooth=False)
            sp.location = (math.cos(a) * 0.43, math.sin(a) * 0.43, cz + 0.3)
            sp.rotation_euler = (0, 0, a)
            pieces.append(sp)
            pieces.append(sphere(f'Pearl{i}', GOLD, (math.cos(a) * 0.43, math.sin(a) * 0.43, cz + 0.5), (0.065,) * 3, 10, 6))
        for i, (a, g) in enumerate([(-math.pi / 2, RUBY), (-math.pi / 2 - 0.75, SAPPHIRE), (-math.pi / 2 + 0.75, SAPPHIRE)]):
            s = 0.09 if g is RUBY else 0.065
            pieces.append(sphere(f'Gem{i}', g, (math.cos(a) * 0.47, math.sin(a) * 0.47, cz), (s, s * 0.6, s), 12, 8))
        crown = join(pieces, 'Crown')
        # outline on the crown too
        slot = len(crown.data.materials)
        crown.data.materials.append(OUTLINE)
        bm = bmesh.new(); bm.from_mesh(crown.data); hull(bm, 0.05, slot); bm.to_mesh(crown.data); bm.free()
        # tilt around its base
        pivot = Vector((0, 0, cz))
        crown.data.transform(Matrix.Translation(-pivot))
        crown.data.transform(Euler((0.12, -0.2, 0)).to_matrix().to_4x4())
        crown.data.transform(Matrix.Translation(pivot))
        top = cz
        rigged.append((crown, 'crown'))

    # --- rig: body bone at the base (squash and stretch from the ground); crown bone follows the top by hand
    arm = bpy.data.armatures.new('Rig')
    rig = bpy.data.objects.new('SlimeKing' if crowned else 'Slime', arm)
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    b = arm.edit_bones.new('body'); b.head = (0, 0, 0); b.tail = (0, 0, 1)
    if crowned:
        c = arm.edit_bones.new('crown'); c.head = (0, 0, top); c.tail = (0, 0, top + 0.5)
    bpy.ops.object.mode_set(mode='OBJECT')
    for o, bone in rigged:
        g = o.vertex_groups.new(name=bone)
        g.add(range(len(o.data.vertices)), 1.0, 'REPLACE')
        o.parent = rig
        o.modifiers.new('Armature', 'ARMATURE').object = rig

    pb = rig.pose.bones['body']
    pc = rig.pose.bones.get('crown')
    for p in (pb, pc):
        if p: p.rotation_mode = 'XYZ'
    rig.animation_data_create()

    def action(name, keys):
        """keys: (frame, (width, height) scale, lift, crown offset (x, up, z), crown rotation). Bone space: y is up."""
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        rig.animation_data.action = act
        for f, (sw, sh), lift, cofs, crot in keys:
            pb.scale = (sw, sh, sw); pb.location = (0, lift, 0)
            pb.keyframe_insert('location', frame=f); pb.keyframe_insert('scale', frame=f)
            if pc:
                pc.location = (cofs[0], top * (sh - 1) + lift + cofs[1], cofs[2])
                pc.rotation_euler = crot
                for k in ('location', 'rotation_euler'):
                    pc.keyframe_insert(k, frame=f)

    Z = (0, 0, 0)
    action('idle', [
        (0, (1.00, 1.00), 0, Z, Z), (12, (1.06, 0.92), 0, Z, (0.04, 0, 0)), (24, (0.97, 1.05), 0, Z, (-0.03, 0, 0.02)),
        (36, (1.03, 0.96), 0, Z, (0.02, 0, -0.02)), (48, (1.00, 1.00), 0, Z, Z)])
    action('walk', [
        (0, (1.16, 0.80), 0, Z, Z), (6, (0.88, 1.18), 0.25, Z, (-0.08, 0, 0)), (12, (0.97, 1.04), 0.85, (0, 0.06, 0), (0.05, 0, 0)),
        (18, (0.94, 1.10), 0.35, (0, 0.04, 0), (0.08, 0, 0)), (24, (1.16, 0.80), 0, Z, Z)])
    action('die', [
        (0, (1.00, 1.00), 0, Z, Z), (5, (0.86, 1.22), 0.1, (0, 0.15, 0), (0.1, 0, 0.2)), (18, (1.45, 0.35), 0, (0.4, -0.2, 0), (0.6, 0, -0.5)),
        (30, (1.70, 0.10), 0, (0.9, -0.55, -0.3), (1.35, 0, -1.2)), (40, (1.75, 0.08), 0, (1.0, -0.6, -0.35), (1.5, 0, -1.4))])
    rig.animation_data.action = bpy.data.actions['idle']

    name = 'slime-king' if crowned else 'slime'
    os.makedirs(ASSETS, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(ASSETS, name + '.glb'), export_format='GLB',
                              export_animations=True, export_animation_mode='ACTIONS')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name.replace('-', '_') + '.blend'))
    print('SLIME_OK', name)


build(True)
build(False)
