import bpy, bmesh, math
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, color, rough=0.88, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m

m_brick = make_mat("Red_Brick", (0.48, 0.20, 0.14), 0.90, 0.0)
m_stone = make_mat("Weathered_Stone", (0.62, 0.59, 0.54), 0.88, 0.0)
m_copper = make_mat("Copper_Verdigris", (0.28, 0.52, 0.44), 0.62, 0.35)
m_iron = make_mat("Iron_Dark", (0.09, 0.11, 0.14), 0.55, 0.65)
m_glass = make_mat("Tower_Glass", (0.05, 0.09, 0.14), 0.16, 0.35)
m_clock = make_mat("Clock_Face", (0.92, 0.90, 0.84), 0.45, 0.0)

def apply_box_uv(mesh, scale=0.5):
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        n = poly.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop_idx in poly.loop_indices:
            v = mesh.vertices[mesh.loops[loop_idx].vertex_index].co
            if az >= ax and az >= ay:
                uv_layer.data[loop_idx].uv = (v.x * scale, v.y * scale)
            elif ax >= ay:
                uv_layer.data[loop_idx].uv = (v.y * scale, v.z * scale)
            else:
                uv_layer.data[loop_idx].uv = (v.x * scale, v.z * scale)

def add_box(parent, name, pos, size, mat, uv_scale=0.5):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    apply_box_uv(mesh, uv_scale)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = pos
    obj.data.materials.append(mat)
    obj.parent = parent
    bpy.context.collection.objects.link(obj)
    return obj

def add_cyl(parent, name, pos, r1, r2, depth, segs, mat, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    apply_box_uv(mesh, 0.5)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = pos
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    obj.parent = parent
    bpy.context.collection.objects.link(obj)
    return obj

def make_tier(name, z_height):
    e = bpy.data.objects.new(name, None)
    e.location = (0, 0, z_height)
    bpy.context.collection.objects.link(e)
    return e

# ==============================================================================
# TIER 0 (z = 0.0): WIDE OPEN ARCHED GATEHOUSE PORTAL (HOLLOW FRONT-TO-BACK!)
# ==============================================================================
t0 = make_tier("Tier_0", 0.0)
# Left & Right heavy brick piers leaving a WIDE 2.6m open tunnel archway in the center!
add_box(t0, "Pier_L", (-2.15, 0.0, 1.35), (1.7, 3.6, 2.7), m_brick)
add_box(t0, "Pier_R", (2.15, 0.0, 1.35), (1.7, 3.6, 2.7), m_brick)
# Stone base plinths under piers
add_box(t0, "Plinth_L", (-2.15, 0.0, 0.18), (1.86, 3.76, 0.36), m_stone)
add_box(t0, "Plinth_R", (2.15, 0.0, 0.18), (1.86, 3.76, 0.36), m_stone)
# Spandrel brick header ABOVE the open arch (z = 2.25..2.85)
add_box(t0, "Arch_Header", (0.0, 0.0, 2.58), (2.7, 3.6, 0.56), m_brick)
# Stone parapet cornice around Tier 0 terrace
add_box(t0, "T0_Cornice", (0.0, 0.0, 2.86), (6.3, 3.9, 0.22), m_stone)
add_box(t0, "T0_Parapet_F", (0.0, -1.85, 3.12), (6.2, 0.22, 0.35), m_brick)
add_box(t0, "T0_Parapet_B", (0.0, 1.85, 3.12), (6.2, 0.22, 0.35), m_brick)
add_box(t0, "T0_Parapet_L", (-3.0, 0.0, 3.12), (0.22, 3.7, 0.35), m_brick)
add_box(t0, "T0_Parapet_R", (3.0, 0.0, 3.12), (0.22, 3.7, 0.35), m_brick)

# Stone arch voussoir ring on front & back of the open archway (11 angled stone blocks)
arch_r = 1.32
arch_cz = 1.05
for k in range(11):
    a = (k / 10.0) * math.pi
    ax = math.cos(a) * arch_r
    az = arch_cz + math.sin(a) * arch_r
    for side_y in (-1.82, 1.82):
        v_obj = add_box(t0, f"Voussoir_{k}_{side_y}", (ax, side_y, az), (0.34, 0.18, 0.22), m_stone)
        v_obj.rotation_euler = (0.0, a - math.pi / 2, 0.0)

# Stepped stone buttresses on front facade flanking the archway
for bx in (-2.95, -1.38, 1.38, 2.95):
    add_box(t0, f"Buttress_Bot_{bx}", (bx, -1.88, 0.7), (0.38, 0.34, 1.4), m_stone)
    add_box(t0, f"Buttress_Top_{bx}", (bx, -1.84, 1.95), (0.32, 0.26, 1.3), m_brick)
    add_box(t0, f"Buttress_Cap_{bx}", (bx, -1.88, 1.42), (0.42, 0.38, 0.12), m_stone)

# Recessed dark windows on left & right piers
for wx in (-2.15, 2.15):
    add_box(t0, f"Pier_Win_{wx}", (wx, -1.79, 1.05), (0.48, 0.08, 0.82), m_glass)
    add_box(t0, f"Pier_Sill_{wx}", (wx, -1.84, 0.62), (0.58, 0.16, 0.1), m_stone)

# ==============================================================================
# TIER 1 (z = 2.95): MID RED-BRICK HALL + BALCONY RAILINGS
# ==============================================================================
t1 = make_tier("Tier_1", 2.95)
add_box(t1, "T1_Core", (0.0, 0.0, 0.85), (4.2, 2.9, 1.7), m_brick)
add_box(t1, "T1_Cornice", (0.0, 0.0, 1.72), (4.5, 3.15, 0.18), m_stone)
for wx, ww, wh in [(-1.35, 0.42, 0.72), (0.0, 0.64, 1.02), (1.35, 0.42, 0.72)]:
    add_box(t1, f"T1_Win_{wx}", (wx, -1.46, 0.78), (ww, 0.08, wh), m_glass)
    add_box(t1, f"T1_Sill_{wx}", (wx, -1.52, 0.78 - wh * 0.5 - 0.05), (ww + 0.16, 0.16, 0.09), m_stone)
# Iron railings on Tier 1 roof terrace
for rx in (-1.85, 1.85):
    add_box(t1, f"T1_RailTop_{rx}", (rx, -1.4, 2.08), (0.95, 0.05, 0.05), m_iron)
    for p in range(4):
        add_box(t1, f"T1_Post_{rx}_{p}", (rx - 0.42 + p * 0.28, -1.4, 1.92), (0.04, 0.04, 0.34), m_iron)

# ==============================================================================
# TIER 2 (z = 4.70): UPPER BRICK SHAFT + TELECOM ANTENNA MAST
# ==============================================================================
t2 = make_tier("Tier_2", 4.70)
add_box(t2, "T2_Core", (0.0, 0.0, 0.82), (2.6, 2.5, 1.64), m_brick)
add_box(t2, "T2_Cornice", (0.0, 0.0, 1.66), (2.9, 2.8, 0.18), m_stone)
# Corner pilasters
for px in (-1.22, 1.22):
    for py in (-1.18, 1.18):
        add_box(t2, f"T2_Pil_{px}_{py}", (px, py, 0.82), (0.28, 0.28, 1.66), m_brick)
# Recessed center window + balcony
add_box(t2, "T2_Win", (0.0, -1.26, 0.68), (0.58, 0.08, 0.88), m_glass)
add_box(t2, "T2_Balc", (0.0, -1.45, 0.22), (0.96, 0.36, 0.09), m_stone)
add_box(t2, "T2_Rail", (0.0, -1.61, 0.52), (0.96, 0.04, 0.04), m_iron)
# Telecom steel antenna mast on right side terrace (matching reference!)
add_cyl(t2, "Antenna_Mast", (1.65, 0.2, 1.15), 0.04, 0.025, 2.3, 6, m_iron)
for dh in (0.7, 1.25, 1.75):
    add_cyl(t2, f"Dish_{dh}", (1.82, 0.2, dh), 0.16, 0.04, 0.1, 10, m_stone, rot=(0, math.pi / 2, 0))

# ==============================================================================
# TIER 3 (z = 6.40): BELFRY CLOCK STAGE + ROMAN CLOCK FACES
# ==============================================================================
t3 = make_tier("Tier_3", 6.40)
add_box(t3, "T3_Core", (0.0, 0.0, 0.72), (2.25, 2.25, 1.44), m_brick)
add_box(t3, "T3_Trim_Bot", (0.0, 0.0, 0.08), (2.55, 2.55, 0.16), m_copper)
add_box(t3, "T3_Trim_Top", (0.0, 0.0, 1.46), (2.52, 2.52, 0.16), m_stone)
# Circular clock bezels & faces on Front, Back, Left, Right
for cname, pos, rot in [
    ("Clock_F", (0, -1.14, 0.74), (math.pi / 2, 0, 0)),
    ("Clock_B", (0, 1.14, 0.74), (math.pi / 2, 0, 0)),
    ("Clock_L", (-1.14, 0, 0.74), (0, math.pi / 2, 0)),
    ("Clock_R", (1.14, 0, 0.74), (0, math.pi / 2, 0)),
]:
    add_cyl(t3, cname + "_Bezel", pos, 0.58, 0.58, 0.08, 24, m_stone, rot=rot)
    add_cyl(t3, cname + "_Dial", pos, 0.48, 0.48, 0.11, 24, m_clock, rot=rot)

# ==============================================================================
# TIER 4 (z = 7.90): VERDIGRIS OXIDIZED COPPER PYRAMID ROOF + WEATHERVANE
# ==============================================================================
t4 = make_tier("Tier_4", 7.90)
# 4-sided copper pyramid roof
bm_roof = bmesh.new()
bmesh.ops.create_cone(bm_roof, cap_ends=True, cap_tris=False, segments=4, radius1=1.82, radius2=0.06, depth=1.55)
m_roof = bpy.data.meshes.new("Copper_Roof_Mesh")
bm_roof.to_mesh(m_roof)
bm_roof.free()
apply_box_uv(m_roof, 0.6)
obj_roof = bpy.data.objects.new("Copper_Roof", m_roof)
obj_roof.location = (0, 0, 0.78)
obj_roof.rotation_euler = (0, 0, math.pi / 4)
obj_roof.data.materials.append(m_copper)
obj_roof.parent = t4
bpy.context.collection.objects.link(obj_roof)

# Weathervane finial spire
add_cyl(t4, "Finial_Spire", (0, 0, 1.95), 0.035, 0.015, 0.85, 8, m_iron)
add_box(t4, "Finial_Cross", (0, 0, 2.18), (0.55, 0.03, 0.04), m_iron)

bpy.ops.export_scene.gltf(
    filepath="/home/antigravity/portfolio-andi-3d/assets/models/menara.glb",
    export_format="GLB",
    export_normals=True,
    export_texcoords=True,
    export_materials="EXPORT",
)
print("EXPORTED RED-BRICK ARCHED CLOCK TOWER menara.glb OK")
