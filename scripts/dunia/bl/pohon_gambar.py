# potret pohon cc0 (poly haven) jadi gambar datar ringan: warna + teduh, dan arah permukaan
# pakai: blender -b --python pohon_gambar.py -- <folder model> <folder keluaran> <id:putar,putar> ...
import math, os, sys

import bpy
from mathutils import Vector

arg = sys.argv[sys.argv.index('--') + 1:]
SUMBER, KELUAR = os.path.abspath(arg[0]), os.path.abspath(arg[1]) # blender membaca jalur relatif dari akar drive
os.makedirs(KELUAR, exist_ok=True)


def gpu(sc):
    sc.render.engine = 'CYCLES'
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'OPTIX'
    pr.get_devices()
    for d in pr.devices:
        d.use = True
    sc.cycles.device = 'GPU'


for a in arg[2:]:
    nama, putar = a.split(':')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    gpu(sc)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SUMBER, nama, nama + '.gltf'))
    akar = bpy.data.objects.new('akar', None)
    sc.collection.objects.link(akar)
    bpy.context.view_layer.update()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in list(sc.objects):
        if o.type == 'MESH':
            for c in o.bound_box:
                p = o.matrix_world @ Vector(c)
                lo = Vector(map(min, lo, p))
                hi = Vector(map(max, hi, p))
        if o.parent is None and o is not akar:
            m = o.matrix_world.copy()
            o.parent = akar
            o.matrix_world = m
    for m in bpy.data.materials:
        if m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED':
                    n.inputs['Metallic'].default_value = 0
                    n.inputs['Specular IOR Level'].default_value = 0
    r = max(abs(lo.x), abs(hi.x), abs(lo.y), abs(hi.y)) * 1.02
    t = hi.z * 1.02
    cd = bpy.data.cameras.new('c')
    cd.type = 'ORTHO'
    cam = bpy.data.objects.new('c', cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = (0, -200, t / 2)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    cd.clip_end = 500
    lebar, tinggi = 2 * r, t
    px = 1024
    sc.render.resolution_x = px if lebar >= tinggi else round(px * lebar / tinggi)
    sc.render.resolution_y = px if tinggi >= lebar else round(px * tinggi / lebar)
    sc.render.resolution_percentage = 100
    cd.ortho_scale = max(lebar, tinggi)
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    sc.cycles.samples = 48
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 4
    sc.cycles.transparent_max_bounces = 24
    print('POHON', nama, 'lebar', round(lebar, 2), 'tinggi', round(tinggi, 2))
    sudut = [float(x) for x in putar.split(',')]
    for i, s in enumerate(sudut):
        akar.rotation_euler = (0, 0, math.radians(s))
        sc.render.filepath = os.path.join(KELUAR, f'{nama}-{i}-c.png')
        bpy.ops.render.render(write_still=True)
    # arah permukaan: ganti bsdf dengan pancaran warna normal
    for m in bpy.data.materials:
        nt = m.node_tree
        if not nt:
            continue
        b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
        if not b or not out:
            continue
        g = nt.nodes.new('ShaderNodeNewGeometry')
        mp = nt.nodes.new('ShaderNodeVectorMath')
        mp.operation = 'MULTIPLY_ADD'
        mp.inputs[1].default_value = (0.5, 0.5, 0.5)
        mp.inputs[2].default_value = (0.5, 0.5, 0.5)
        em = nt.nodes.new('ShaderNodeEmission')
        tr = nt.nodes.new('ShaderNodeBsdfTransparent')
        mx = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(g.outputs['Normal'], mp.inputs[0])
        nt.links.new(mp.outputs[0], em.inputs[0])
        al = b.inputs['Alpha']
        if al.is_linked:
            nt.links.new(al.links[0].from_socket, mx.inputs[0])
        else:
            mx.inputs[0].default_value = al.default_value
        nt.links.new(tr.outputs[0], mx.inputs[1])
        nt.links.new(em.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs[0])
    sc.view_settings.view_transform = 'Raw'
    sc.cycles.samples = 16
    for i, s in enumerate(sudut):
        akar.rotation_euler = (0, 0, math.radians(s))
        sc.render.filepath = os.path.join(KELUAR, f'{nama}-{i}-n.png')
        bpy.ops.render.render(write_still=True)
