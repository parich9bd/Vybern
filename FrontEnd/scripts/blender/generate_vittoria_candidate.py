import bpy, math, os
from mathutils import Vector

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../public/virtual-try-on/products/demo-vittoria/vittoria.blender-candidate.glb'))
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)

def material(name, colour, metallic=0.0, roughness=.24, transmission=0.0):
    m = bpy.data.materials.new(name); m.diffuse_color=(*colour, 1); m.use_nodes=True
    bsdf=m.node_tree.nodes.get('Principled BSDF'); bsdf.inputs['Base Color'].default_value=(*colour,1); bsdf.inputs['Metallic'].default_value=metallic; bsdf.inputs['Roughness'].default_value=roughness
    if transmission: bsdf.inputs['Transmission Weight'].default_value=transmission; bsdf.inputs['Alpha'].default_value=.14; m.surface_render_method='DITHERED'
    return m
acetate=material('vittoria_espresso_sculpted_acetate',(0.09,0.025,0.012),0,.18); lens=material('vittoria_clear_lens',(0.52,0.31,0.16),0,.06,1)

def curve(name, points, bevel, mat, group):
    data=bpy.data.curves.new(name,'CURVE'); data.dimensions='3D'; data.resolution_u=16; data.bevel_depth=bevel; data.bevel_resolution=5; data.resolution_u=16
    spline=data.splines.new('BEZIER'); spline.bezier_points.add(len(points)-1)
    for point, co in zip(spline.bezier_points,points): point.co=co; point.handle_left_type='AUTO'; point.handle_right_type='AUTO'
    spline.use_cyclic_u=True; obj=bpy.data.objects.new(name,data); bpy.context.collection.objects.link(obj); obj.data.materials.append(mat); obj.parent=group; return obj

root=bpy.data.objects.new('VITTORIA — Blender experimental candidate',None); bpy.context.collection.objects.link(root)
front=bpy.data.objects.new('FRAME_FRONT',None); bpy.context.collection.objects.link(front); front.parent=root
left=bpy.data.objects.new('LEFT_TEMPLE',None); bpy.context.collection.objects.link(left); left.parent=root
right=bpy.data.objects.new('RIGHT_TEMPLE',None); bpy.context.collection.objects.link(right); right.parent=root

def butterfly(side):
    # The outer, elevated corner leads smoothly into the rounded lower lens: a mirrored independent profile.
    return [(side*.012,.015,0),(side*.026,.030,0),(side*.061,.036,0),(side*.078,.029,0),(side*.080,.008,0),(side*.073,-.022,0),(side*.048,-.035,0),(side*.018,-.034,0),(side*.007,-.016,0)]
def lens_shape(side):
    return [(side*.015,.011,.001),(side*.029,.023,.001),(side*.056,.027,.001),(side*.068,.020,.001),(side*.070,.006,.001),(side*.064,-.018,.001),(side*.043,-.028,.001),(side*.020,-.027,.001),(side*.010,-.013,.001)]
for side in (-1,1):
    curve(f'vittoria_outer_{side}',butterfly(side),.0046,acetate,front)
    curve(f'vittoria_lens_{side}',lens_shape(side),.0007,lens,front)
    hinge=curve(f'vittoria_hinge_{side}',[(side*.078,.013,0),(side*.088,.010,-.018),(side*.091,.004,-.055)],.0041,acetate,left if side<0 else right)
# Integrated soft saddle bridge, deliberately no pointed inner corners.
curve('vittoria_integrated_bridge',[(-.014,.016,0),(-.007,.006,.002),(0,.004,.003),(.007,.006,.002),(.014,.016,0)],.005,acetate,front)
for side,group in [(-1,left),(1,right)]:
    data=bpy.data.curves.new(f'vittoria_temple_{side}','CURVE'); data.dimensions='3D'; data.bevel_depth=.0052; data.bevel_resolution=4
    sp=data.splines.new('BEZIER'); pts=[(side*.088,.009,-.018),(side*.105,.008,-.065),(side*.112,.000,-.125),(side*.101,-.025,-.145)] ; sp.bezier_points.add(len(pts)-1)
    for b,co in zip(sp.bezier_points,pts): b.co=co; b.handle_left_type='AUTO'; b.handle_right_type='AUTO'
    o=bpy.data.objects.new(f'vittoria_temple_{side}',data); bpy.context.collection.objects.link(o); o.data.materials.append(acetate); o.parent=group

for obj in bpy.context.scene.objects:
    if obj.type=='CURVE': obj.select_set(True); bpy.context.view_layer.objects.active=obj; bpy.ops.object.convert(target='MESH'); bpy.ops.object.shade_smooth()
bpy.ops.wm.save_as_mainfile(filepath=OUT.replace('.glb','.blend'))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_materials='EXPORT', export_yup=True, export_apply=True)
