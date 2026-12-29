"""Croupiers et clients du casino : avatars Microsoft Rocketbox (MIT) allégés pour le jeu.
  python tools/casino-personnages.py textures <dossier Rocketbox>          -> casino/models/gens/<code>.webp, <code>_hd.webp (deux fois plus haute), <code>_relief.webp (Pillow)
  blender -b -P tools/casino-personnages.py -- modeles <dossier Rocketbox> -> casino/models/gens/{hommes,femmes}.glb
Le dossier contient, à plat, les .fbx des avatars et des animations et les textures *_color.tga et *_normal.tga.
Un fichier par genre : un squelette de 20 os, et pour chaque personne une version de près (<code>) et une de loin (<code>_loin)."""
import os, sys

GENS = {
    'hommes': {'m005': 'Business_Male_01', 'm008': 'Business_Male_02', 'm020': 'Business_Male_03', 'm015': 'Business_Male_04', 'm016': 'Business_Male_05', 'm025': 'Business_Male_06'},
    'femmes': {'f014': 'Business_Female_01', 'f015': 'Business_Female_02', 'f016': 'Business_Female_03', 'f020': 'Business_Female_04', 'f010': 'Female_Party_01', 'f022': 'Female_Party_02'},
}
CLIPS = {'attend': 'idle_neutral_01', 'regarde': 'idle_look_around_01', 'patiente': 'idle_waiting_01', 'parle': 'gestic_talk_neutral_01', 'ecoute': 'gestic_listen_neutral_01',
         'assis': 'sit_chair_idle_neutral_01', 'attable': 'sit_table_idle_neutral_01', 'attable2': 'sit_table_idle_look_around', 'marche': 'walk_neutral_01'}
# atlas de 2048 x 1024 : corps, tête, mèches (à fond transparent) côte à côte ; (début, largeur) en part de la largeur
W, H, PARTS = 2048, 1024, {'body': (0, 832), 'head': (832, 832), 'opacity': (1664, 384)}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'casino', 'models', 'gens')
os.makedirs(OUT, exist_ok=True)


def textures(src):
    from PIL import Image
    for g in GENS.values():
        for code in g:
            for size, tail in ((H, ''), (H * 2, '_hd')):
              sheet = Image.new('RGBA', (W, size), (0, 0, 0, 255))
              for part, (x, w) in PARTS.items():
                  f = os.path.join(src, f'{code}_{part}_color.tga')
                  if not os.path.exists(f):
                      continue
                  im = Image.open(f).convert('RGBA' if part == 'opacity' else 'RGB').resize((w, size), Image.LANCZOS).convert('RGBA')
                  if part == 'opacity':  # le vide prend la couleur moyenne des mèches : pas de liseré noir
                      r, g_, b, a = im.convert('RGBa').resize((1, 1), Image.BOX).getpixel((0, 0))
                      k = 255 / max(1, a)
                      bg = Image.new('RGBA', im.size, (min(255, int(r * k)), min(255, int(g_ * k)), min(255, int(b * k)), 255))
                      al = im.getchannel('A'); bg.alpha_composite(im); bg.putalpha(al); im = bg
                  sheet.paste(im, (x, 0))
              sheet.save(os.path.join(OUT, code + tail + '.webp'), quality=82, method=6, exact=True)
            relief(src, code, sheet)


def reliefs(src):
    from PIL import Image
    for g in GENS.values():
        for code in g:
            relief(src, code, Image.open(os.path.join(OUT, code + '_hd.webp')))


def relief(src, code, sheet):
    """Une image, trois mesures : rouge et vert, la pente de la surface ; bleu, ce qu'elle a de mat (peau, tissu, cheveux, œil)."""
    from PIL import Image
    import numpy as np
    out = np.zeros((H, W, 3), np.float32); out[..., 0] = out[..., 1] = 0.5; out[..., 2] = 0.72
    col = np.asarray(sheet.convert('RGB').resize((W, H), Image.BOX), np.float32) / 255
    st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    for part, (x, w) in PARTS.items():
        f = os.path.join(src, f'{code}_{part}_normal.tga')
        if not os.path.exists(f):
            continue
        n = np.asarray(Image.open(f).convert('RGB').resize((w, H), Image.BOX), np.float32) / 255
        out[:, x:x + w, :2] = n[..., :2]
        c = col[:, x:x + w]; top = c.max(2); skin = st(0.25, 0.42, (c[..., 0] - c[..., 2]) / np.maximum(top, 1e-3)) * st(0.2, 0.4, top)
        out[:, x:x + w, 2] = (0.84 if part == 'body' else 0.76) - (0.36 if part == 'body' else 0.27) * skin
        if part == 'head':  # le globe de l'œil : humide
            v, u = np.mgrid[0:H, 0:w]; out[:, x:x + w, 2] *= 1 - 0.75 * (np.hypot((u / w - 0.255), (v / H - 0.915) * 0.9) < 0.075)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, code + '_relief.webp'), quality=88, method=6)


def modeles(src):
    import bmesh
    import bpy
    import numpy as np
    from mathutils import Matrix, Quaternion, Vector
    B = 'Bip01 '
    KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {n}' for s in 'LR' for n in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot')]

    def fbx(name):
        old = set(bpy.data.objects)
        bpy.ops.import_scene.fbx(filepath=os.path.join(src, name + '.fbx'))
        new = [o for o in bpy.data.objects if o not in old]
        return next(o for o in new if o.type == 'ARMATURE'), next((o for o in new if o.type == 'MESH'), None), new

    def drop(objs):
        for o in objs:
            bpy.data.objects.remove(o, do_unlink=True)

    def select(o):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

    rot = lambda m: m.to_3x3().normalized().to_quaternion()
    up = lambda bone: next((p.name for p in bone.parent_recursive if p.name[6:] in KEEP), B + 'Pelvis')

    for genre, people in GENS.items():
        s = 'm' if genre == 'hommes' else 'f'
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene; scene.render.fps = 30
        # doigts détendus, pris à la pose d'attente
        a, _, new = fbx(f'{s}_idle_neutral_01.max'); scene.frame_set(1)
        hand = {}
        for side in 'LR':
            h = a.pose.bones[f'{B}{side} Hand'].matrix
            for pb in a.pose.bones[f'{B}{side} Hand'].children_recursive:
                hand[pb.name] = rot(h.inverted() @ pb.matrix)
        drop(new)
        rig = None
        for code, name in people.items():
            arm, mesh, new = fbx(name)
            for o in new:
                o.animation_data_clear()
            for pb in arm.pose.bones:
                pb.matrix_basis = Matrix()
            bpy.context.view_layer.update()
            for side in 'LR':
                h = arm.pose.bones[f'{B}{side} Hand']
                for pb in h.children_recursive:  # des phalanges proches aux lointaines
                    if pb.name in hand:
                        pb.matrix = Matrix.LocRotScale(pb.matrix.to_translation(), rot(h.matrix) @ hand[pb.name], pb.matrix.to_scale()); bpy.context.view_layer.update()
            if rig is None:  # squelette propre, en mètres
                rig = bpy.data.objects.new('os', bpy.data.armatures.new('os')); scene.collection.objects.link(rig)
                select(rig); bpy.ops.object.mode_set(mode='EDIT')
                for n in KEEP:
                    b = arm.data.bones[B + n]; m = arm.matrix_world @ b.matrix_local
                    e = rig.data.edit_bones.new(n.replace(' ', '_')); e.length = 0.1
                    e.matrix = Matrix.LocRotScale(m.to_translation(), rot(m), None)
                    if n != 'Pelvis':
                        e.parent = rig.data.edit_bones[up(b)[6:].replace(' ', '_')]
                bpy.ops.object.mode_set(mode='OBJECT')
            # maillage figé dans cette pose, poids ramenés aux 20 os gardés
            to = {b.name: (b.name if b.name[6:] in KEEP else up(b))[6:].replace(' ', '_') for b in arm.data.bones}
            me = bpy.data.meshes.new_from_object(mesh.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(mesh.matrix_world)
            names = [g.name for g in mesh.vertex_groups]; o = bpy.data.objects.new(code, me); scene.collection.objects.link(o)
            weights = []
            for v in mesh.data.vertices:
                w = {}
                for g in v.groups:
                    k = to.get(names[g.group])
                    if k:
                        w[k] = w.get(k, 0) + g.weight
                weights.append(w)
            o.vertex_groups.clear()
            vg = {n.replace(' ', '_'): o.vertex_groups.new(name=n.replace(' ', '_')) for n in KEEP}
            for i, w in enumerate(weights):
                for k, x in w.items():
                    vg[k].add([i], x, 'REPLACE')
            # une seule texture : les UV vont dans leur colonne de l'atlas ; les lunettes de f015 restent au vestiaire
            uv = me.uv_layers[0].data; mats = [m.name for m in me.materials]; bad = []
            for p in me.polygons:
                part = mats[p.material_index].split('_')[-1].split('.')[0]
                if part not in PARTS:
                    bad.append(p.index); continue
                x, w = PARTS[part]
                for l in p.loop_indices:
                    u = uv[l].uv; uv[l].uv = ((x + min(1, max(0, u.x)) * w) / W, u.y)
            for p in me.polygons:
                p.use_smooth = True
            if bad:
                bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
                bmesh.ops.delete(bm, geom=[bm.faces[i] for i in bad], context='FACES'); bm.to_mesh(me); bm.free()
            select(o)
            if me.has_custom_normals:
                bpy.ops.mesh.customdata_custom_splitnormals_clear()
            me.materials.clear()
            far = o.copy(); far.data = me.copy(); far.name = code + '_loin'; scene.collection.objects.link(far)
            for x, ratio in ((o, 1), (far, 0.3)):
                select(x)
                if ratio < 1:
                    m = x.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; bpy.ops.object.modifier_apply(modifier='d')
                x.parent = rig; x.modifiers.new('os', 'ARMATURE').object = rig
            drop(new)
            print('##', code, len(o.data.polygons), len(far.data.polygons))
        # animations : 12 s au plus, 10 images par seconde, fondues en boucle, sur place
        rig.animation_data_create()
        rest = {n: rig.data.bones[n.replace(' ', '_')].matrix_local.copy() for n in KEEP}
        parent = {n: (rig.data.bones[n.replace(' ', '_')].parent.name.replace('_', ' ') if n != 'Pelvis' else None) for n in KEEP}
        for clip, file in CLIPS.items():
            a, _, new = fbx(f'{s}_{file}.max')
            end = int(max(x.frame_range[1] for x in bpy.data.actions if x.name.startswith('Bip01|')))
            walk = clip == 'marche'; frames = list(range(1, end + 1, 3)); K = 0 if walk else 8
            n = len(frames) - 1 if walk else min(120, len(frames) - K)
            P, Q = [], []
            for f in frames[:n + K + (1 if walk else 0)]:
                scene.frame_set(f); w = {k: a.matrix_world @ a.pose.bones[B + k].matrix for k in KEEP}
                P.append(np.array(w['Pelvis'].to_translation())); Q.append({k: rot(w[k]) for k in KEEP})
            P = np.array(P); T = np.arange(len(P))
            if walk:
                d = P[-1] - P[0]; print('## pas', genre, 'direction', d.round(3), 'vitesse m/s', round(float(np.hypot(d[0], d[1])) / ((end - 1) / 30), 3)); P[:, :2] -= np.outer(T / (len(P) - 1), d[:2])
            P[:, :2] -= P[:, :2].mean(0)
            for i in range(K):
                t = (i + 1) / (K + 1); P[i] = P[n + i] * (1 - t) + P[i] * t; Q[i] = {k: Q[n + i][k].slerp(Q[i][k], t) for k in KEEP}
            order = list(range(n)) + [0]
            print('##', genre, clip, 'images', n, 'bassin z', P[:n, 2].mean().round(3), 'repos', round(rest['Pelvis'].to_translation().z, 3))
            act = bpy.data.actions.new(clip); rig.animation_data.action = act
            last = {}
            for j, i in enumerate(order):
                for k in KEEP:
                    pb = rig.pose.bones[k.replace(' ', '_')]; q = Q[i][k]
                    base = rot(rest[k]) if not parent[k] else Q[i][parent[k]] @ rot(rest[parent[k]].inverted() @ rest[k])
                    b = base.inverted() @ q
                    if k in last and last[k].dot(b) < 0:
                        b.negate()
                    last[k] = b; pb.rotation_quaternion = b; pb.keyframe_insert('rotation_quaternion', frame=j * 3)
                    if k == 'Pelvis':
                        pb.location = rest[k].inverted() @ Vector(P[i]); pb.keyframe_insert('location', frame=j * 3)
            rig.animation_data.action = None
            tr = rig.animation_data.nla_tracks.new(); tr.name = clip; tr.strips.new(clip, 0, act).name = clip; tr.mute = True
            drop(new)
            for x in list(bpy.data.actions):
                if x.name not in CLIPS:
                    bpy.data.actions.remove(x)
        for pb in rig.pose.bones:
            pb.matrix_basis = Matrix()
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, genre + '.glb'), export_format='GLB', export_animation_mode='NLA_TRACKS', export_frame_step=3, export_force_sampling=True,
                                  export_materials='NONE', export_optimize_animation_size=True, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_yup=True)


args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
{'textures': textures, 'reliefs': reliefs, 'modeles': modeles}[args[0]](args[1])
