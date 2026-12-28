# Shared helpers for our own mob models (the game draws them with cel shading).
# Style: vertex-colour gradient on the body ('Col' attribute + material 'Goo'), dark inverted-hull outline
# (material named 'Outline'; the game draws it flat), plain non-metallic materials (metal renders black in game).
# Models face Blender -Y, which becomes glTF +Z, like the Kenney characters.
import bpy, bmesh, os
from mathutils import Vector

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'field3d', 'assets', 'bosses')


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24


def mat(name, color, rough=0.5, emit=None, vcol=False, cull=False):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    if vcol:
        a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
        nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = 0.6
    m.use_backface_culling = cull
    return m


def outline_mat(color=(0.02, 0.06, 0.03)):
    return mat('Outline', color, 1.0, cull=True)


def to_obj(name, bm, mats, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def sphere(name, material, loc, scale, seg=24, rings=12, keep=None, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
    if keep:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context='VERTS')
    o = to_obj(name, bm, [material])
    o.location, o.scale, o.rotation_euler = loc, scale, rot
    return o


def hull(bm, thick, slot=1):
    """Inverted-hull outline: the surface copied, pushed out along normals, faces reversed, in material slot `slot`."""
    bm.normal_update()
    offs = {v: v.normal.copy() * thick for v in bm.verts}
    dup = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:])
    for v_old, v_new in dup['vert_map'].items():
        if v_old in offs:
            v_new.co += offs[v_old]
    faces = [f for f in dup['geom'] if isinstance(f, bmesh.types.BMFace)]
    bmesh.ops.reverse_faces(bm, faces=faces)
    for f in faces:
        f.material_index = slot


def paint(bm, color_of):
    """Fill the 'Col' attribute: color_of(vertex) -> (r, g, b)."""
    col = bm.loops.layers.color.get('Col') or bm.loops.layers.color.new('Col')
    for f in bm.faces:
        for l in f.loops:
            l[col] = (*color_of(l.vert), 1)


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


def rig(name, bones, meshes):
    """bones: {name: (head, tail, parent or None)}. meshes: list of (object, {bone: weight function(vertex co)})."""
    arm = bpy.data.armatures.new(name + 'Rig')
    r = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(r)
    bpy.context.view_layer.objects.active = r
    bpy.ops.object.mode_set(mode='EDIT')
    for b, (h, t, parent) in bones.items():
        e = arm.edit_bones.new(b); e.head = h; e.tail = t
        if parent:
            e.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    for o, weights in meshes:
        for b, fn in weights.items():
            g = o.vertex_groups.new(name=b)
            for v in o.data.vertices:
                w = fn(v.co)
                if w > 0:
                    g.add([v.index], w, 'REPLACE')
        o.parent = r
        o.modifiers.new('Armature', 'ARMATURE').object = r
    for p in r.pose.bones:
        p.rotation_mode = 'XYZ'
    r.animation_data_create()
    return r


def action(r, name, keys):
    """keys: list of (frame, {bone: {'location'|'rotation_euler'|'scale': value}}). Bone space: y is along the bone."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    r.animation_data.action = act
    for f, poses in keys:
        for b, chans in poses.items():
            pb = r.pose.bones[b]
            for ch, val in chans.items():
                setattr(pb, ch, val)
                pb.keyframe_insert(ch, frame=f)


def export(r, name, **more):   # more: extra glTF export options
    r.animation_data.action = bpy.data.actions['idle']
    os.makedirs(ASSETS, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(ASSETS, name + '.glb'), export_format='GLB',
                              export_animations=True, export_animation_mode='ACTIONS',
                              export_image_format='JPEG', export_image_quality=92, **more)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), name.replace('-', '_') + '.blend'))
    print('MODEL_OK', name)
