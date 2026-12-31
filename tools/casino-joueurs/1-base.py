# 1. blender -b --factory-startup -P 1-base.py -- <atelier> : formes et coordonnées de m016 et m025 -> <atelier>/m0xx.npz
import bpy,os,sys,numpy as np
from mathutils import Matrix
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','casino','models','gens','')
D=sys.argv[-1]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=R+'hommes.glb')
for o in list(bpy.data.objects):
    if o.type=='ARMATURE':
        o.data.pose_position='REST'; h=o.data.bones['Head']; print('##',o.name,len(o.data.bones),[b.name for b in o.data.bones][:60],'head',(o.matrix_world@h.head_local)[:],o.matrix_world)
    if o.type!='MESH': continue
    me=o.data; co=np.array([(o.matrix_world@v.co)[:] for v in me.vertices]); g={x.index:x.name for x in o.vertex_groups}; w=np.array([sum(q.weight for q in v.groups if g.get(q.group)=='Head') for v in me.vertices]); 
    print('##',o.name,o.parent and o.parent.name,len(me.vertices),len(me.polygons),'tete',int((w>.5).sum()),co.min(0).round(2),co.max(0).round(2))
    if o.name in('m016','m025'):
        me.calc_loop_triangles(); uv=me.uv_layers[0].data
        np.savez(f'{D}/{o.name}.npz',co=co,w=w,tri=np.array([t.vertices[:] for t in me.loop_triangles]),tuv=np.array([[uv[l].uv[:] for l in t.loops] for t in me.loop_triangles]))
