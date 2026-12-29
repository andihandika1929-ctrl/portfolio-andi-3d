import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler

bpy.ops.wm.read_factory_settings(use_empty=True)

mat_bark = bpy.data.materials.new("Tree_Bark")
mat_bark.use_nodes = True
mat_bark.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.16, 0.11, 0.07, 1.0)
mat_bark.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.92

mat_leaf = bpy.data.materials.new("Tree_Leaf")
mat_leaf.use_nodes = True
mat_leaf.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.14, 0.32, 0.14, 1.0)
mat_leaf.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.78

rng = random.Random(42)

def add_tapered_limb(bm, points, radii, segs=7):
    rings = []
    for idx, (pt, rad) in enumerate(zip(points, radii)):
        if idx < len(points) - 1:
            tang = (points[idx + 1] - pt).normalized()
        else:
            tang = (pt - points[idx - 1]).normalized()
        up = Vector((0, 0, 1)) if abs(tang.z) < 0.95 else Vector((1, 0, 0))
        side1 = tang.cross(up).normalized()
        side2 = tang.cross(side1).normalized()
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            v_pos = pt + (side1 * math.cos(a) + side2 * math.sin(a)) * rad
            ring.append(bm.verts.new(v_pos))
        rings.append(ring)
    for r_i in range(len(rings) - 1):
        r0, r1 = rings[r_i], rings[r_i + 1]
        for s in range(segs):
            s_next = (s + 1) % segs
            bm.faces.new((r0[s], r0[s_next], r1[s_next], r1[s]))
    return rings[-1]

# 1. Build organic curved trunk + 5 primary limbs + 10 secondary branches
bm_trunk = bmesh.new()
trunk_pts = [
    Vector((0.0, 0.0, 0.0)),
    Vector((0.04, 0.02, 0.65)),
    Vector((0.09, -0.03, 1.35)),
    Vector((0.05, -0.02, 2.05)),
    Vector((0.0, 0.01, 2.65)),
]
trunk_rads = [0.22, 0.16, 0.13, 0.10, 0.07]
add_tapered_limb(bm_trunk, trunk_pts, trunk_rads, segs=8)

branch_tips = []
for b_i in range(6):
    ang = (b_i / 6.0) * math.tau + rng.uniform(-0.25, 0.25)
    start_z = 1.65 + (b_i % 3) * 0.38
    base = Vector((0.04 * math.cos(ang), 0.04 * math.sin(ang), start_z))
    mid = base + Vector((math.cos(ang) * 0.68, math.sin(ang) * 0.68, 0.52 + rng.uniform(0.0, 0.25)))
    tip = mid + Vector((math.cos(ang) * 0.62, math.sin(ang) * 0.62, 0.42 + rng.uniform(0.0, 0.3)))
    add_tapered_limb(bm_trunk, [base, mid, tip], [0.085, 0.052, 0.022], segs=6)
    branch_tips.append(mid)
    branch_tips.append(tip)

    # Secondary sub-branch
    sub_ang = ang + rng.choice([-0.65, 0.65])
    sub_tip = mid + Vector((math.cos(sub_ang) * 0.55, math.sin(sub_ang) * 0.55, 0.45))
    add_tapered_limb(bm_trunk, [mid, sub_tip], [0.045, 0.018], segs=5)
    branch_tips.append(sub_tip)

# Crown top branch
top_tip = Vector((0.0, 0.0, 3.55))
add_tapered_limb(bm_trunk, [trunk_pts[-1], Vector((0.05, 0.04, 3.1)), top_tip], [0.068, 0.042, 0.018], segs=6)
branch_tips.append(top_tip)

bmesh.ops.recalc_face_normals(bm_trunk, faces=bm_trunk.faces)
mesh_trunk = bpy.data.meshes.new("Tree_Trunk_Mesh")
bm_trunk.to_mesh(mesh_trunk)
bm_trunk.free()

obj_trunk = bpy.data.objects.new("Tree_Trunk", mesh_trunk)
obj_trunk.data.materials.append(mat_bark)
bpy.context.collection.objects.link(obj_trunk)

# Simple cylindrical UV for bark
uv_layer = mesh_trunk.uv_layers.new(name="UVMap")
for poly in mesh_trunk.polygons:
    for loop_idx in poly.loop_indices:
        v = mesh_trunk.vertices[mesh_trunk.loops[loop_idx].vertex_index].co
        u = (math.atan2(v.y, v.x) / math.tau) + 0.5
        uv_layer.data[loop_idx].uv = (u * 2.0, v.z * 0.8)

# 2. Build dense crossed botanical leaf-cluster cards around every branch tip (alpha-cutout foliage!)
bm_leaves = bmesh.new()
uv_data = []

def add_leaf_card(center, size, rot_euler):
    rot_m = rot_euler.to_matrix()
    hs = size * 0.5
    corners = [
        Vector((-hs, 0, -hs)),
        Vector((hs, 0, -hs)),
        Vector((hs, 0, hs)),
        Vector((-hs, 0, hs)),
    ]
    verts = [bm_leaves.verts.new(center + rot_m @ c) for c in corners]
    f = bm_leaves.faces.new(verts)
    uv_data.append((f, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]))

for tip in branch_tips:
    # 4 crossed/tilted botanical leaf-cluster cards per branch tip = organic airy canopy!
    for k in range(4):
        offset = Vector((rng.uniform(-0.35, 0.35), rng.uniform(-0.35, 0.35), rng.uniform(-0.22, 0.32)))
        sz = rng.uniform(0.85, 1.32)
        rot = Euler((rng.uniform(-0.55, 0.55), rng.uniform(-0.55, 0.55), (k / 4.0) * math.pi + rng.uniform(-0.3, 0.3)))
        add_leaf_card(tip + offset, sz, rot)

mesh_leaves = bpy.data.meshes.new("Tree_Canopy_Mesh")
bm_leaves.to_mesh(mesh_leaves)
bm_leaves.free()

uv_leaf = mesh_leaves.uv_layers.new(name="UVMap")
for poly in mesh_leaves.polygons:
    uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for i, loop_idx in enumerate(poly.loop_indices):
        uv_leaf.data[loop_idx].uv = uvs[i % 4]

obj_leaves = bpy.data.objects.new("Tree_Canopy", mesh_leaves)
obj_leaves.data.materials.append(mat_leaf)
bpy.context.collection.objects.link(obj_leaves)

bpy.ops.export_scene.gltf(
    filepath="/home/antigravity/portfolio-andi-3d/assets/models/pohon.glb",
    export_format="GLB",
    export_normals=True,
    export_texcoords=True,
    export_materials="EXPORT",
)
print("EXPORTED pohon.glb OK")
