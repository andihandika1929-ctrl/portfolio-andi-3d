# membersihkan bintik di peta cahaya dengan penghilang noise bawaan blender (oidn)
# pakai: blender -b --factory-startup --python halus.py    (membaca cahaya-*.npy, menulis halus-*.npy)
import os, sys, time
import numpy as np
import bpy

OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../.out/kamar'))
sc = bpy.context.scene
tree = bpy.data.node_groups.new('halus', 'CompositorNodeTree')
sc.compositing_node_group = tree
tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
n_img, n_den, n_out = tree.nodes.new('CompositorNodeImage'), tree.nodes.new('CompositorNodeDenoise'), tree.nodes.new('NodeGroupOutput')
tree.links.new(n_img.outputs['Image'], n_den.inputs['Image'])
tree.links.new(n_den.outputs['Image'], n_out.inputs[0])
sc.render.use_compositing = True
sc.render.engine = 'BLENDER_WORKBENCH'
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'OPEN_EXR'
sc.render.image_settings.color_mode = 'RGB'
sc.render.image_settings.color_depth = '32'
sc.view_settings.view_transform = 'Raw'
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
sc.collection.objects.link(cam)
sc.camera = cam
for f in sorted(os.listdir(OUT)):
    if not (f.startswith('cahaya-') and f.endswith('.npy')):
        continue
    t = time.time()
    a = np.load(os.path.join(OUT, f)).astype(np.float32)[::-1]
    h, w = a.shape[:2]
    a[..., 3] = 1
    img = bpy.data.images.new(f, w, h, float_buffer=True, alpha=True)
    img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(a.ravel())
    img.pack()
    n_img.image = img
    sc.render.resolution_x, sc.render.resolution_y = w, h
    p = os.path.join(OUT, 'halus.exr')
    sc.render.filepath = p
    bpy.ops.render.render(write_still=True)
    r = bpy.data.images.load(p, check_existing=False)
    r.colorspace_settings.name = 'Non-Color'
    b = np.zeros(w * h * 4, np.float32)
    r.pixels.foreach_get(b)
    b = b.reshape(h, w, 4)
    print('HALUS', f, 'rata sebelum %.4f sesudah %.4f' % (a[..., :3].mean(), b[..., :3].mean()), 'beda %.4f' % np.abs(a[..., :3] - b[..., :3]).mean(), '%.1f detik' % (time.time() - t), flush=True)
    np.save(os.path.join(OUT, 'halus-' + f[7:]), b[::-1].astype(np.float16))
    bpy.data.images.remove(img)
    bpy.data.images.remove(r)
