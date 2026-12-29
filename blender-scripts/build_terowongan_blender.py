import bpy
import math
import os

bpy.ops.wm.read_factory_settings(use_empty=True)

# Create high-resolution arched cavern tunnel mesh (Blender Z-up, Y along tunnel length -> Three.js Z!)
# We build an open-bottom arch along Y from -36 to +36
segs_arc = 36
segs_len = 80
radius = 5.8
length = 72.0

verts = []
faces = []
for j in range(segs_len + 1):
    y = -length / 2 + (j / segs_len) * length
    for i in range(segs_arc + 1):
        ang = (i / segs_arc) * math.pi  # 0 to pi (arch over top)
        x = math.cos(ang) * radius
        z = math.sin(ang) * radius - 1.5
        verts.append((x, y, z))

for j in range(segs_len):
    for i in range(segs_arc):
        v0 = j * (segs_arc + 1) + i
        v1 = v0 + 1
        v2 = v1 + (segs_arc + 1)
        v3 = v0 + (segs_arc + 1)
        # Inward-facing normals for cavern interior
        faces.append((v0, v3, v2, v1))

mesh = bpy.data.meshes.new("CavernRockMesh")
mesh.from_pydata(verts, [], faces)
mesh.update()

obj = bpy.data.objects.new("Cavern_Rock", mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj

# Add UVs for Poly Haven rock PBR mapping
uv_layer = mesh.uv_layers.new(name="UVMap")
for poly in mesh.polygons:
    for loop_idx in poly.loop_indices:
        v = mesh.vertices[mesh.loops[loop_idx].vertex_index].co
        u = (math.atan2(v.z + 1.5, v.x) / math.pi) * 4.0
        vv = (v.y / length) * 14.0
        uv_layer.data[loop_idx].uv = (u, vv)

# Procedural 3D Noise Rock Displacement #1 (Large jagged cavern crags via CLOUDS noise)
tex1 = bpy.data.textures.new("RockCrags", type='CLOUDS')
tex1.noise_scale = 2.4
tex1.noise_depth = 4
mod1 = obj.modifiers.new("Displace_Crags", 'DISPLACE')
mod1.texture = tex1
mod1.texture_coords = 'LOCAL'
mod1.strength = 1.45
mod1.mid_level = 0.5
bpy.ops.object.modifier_apply(modifier="Displace_Crags")

# Procedural 3D Noise Rock Displacement #2 (Medium rocky outcrops via VORONOI)
tex2 = bpy.data.textures.new("RockLedges", type='VORONOI')
tex2.noise_scale = 1.15
mod2 = obj.modifiers.new("Displace_Ledges", 'DISPLACE')
mod2.texture = tex2
mod2.texture_coords = 'LOCAL'
mod2.strength = 0.55
mod2.mid_level = 0.5
bpy.ops.object.modifier_apply(modifier="Displace_Ledges")

# Smooth shading with sharp crag normals
for p in obj.data.polygons:
    p.use_smooth = True

mat = bpy.data.materials.new("Cavern_Stone")
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.28, 0.24, 0.21, 1.0)
bsdf.inputs["Roughness"].default_value = 0.88
obj.data.materials.append(mat)

out_glb = "/home/antigravity/portfolio-andi-3d/assets/models/terowongan.glb"
os.makedirs(os.path.dirname(out_glb), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', export_yup=True, export_apply=True)
print("EXPORTED_TEROWONGAN_GLB:", out_glb, os.path.getsize(out_glb))
