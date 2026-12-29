import bpy
import math
import os

bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, color, roughness=0.55, metallic=0.05, emission=None, em_str=0.0):
    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission and em_str > 0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_str
    return m

MAT_STONE = make_mat("Stone_Cream", (0.76, 0.73, 0.67), 0.68, 0.04)
MAT_TRIM = make_mat("Stone_Trim", (0.62, 0.59, 0.54), 0.58, 0.06)
MAT_DARK = make_mat("Iron_Dark", (0.10, 0.13, 0.18), 0.35, 0.78)
MAT_ROOF = make_mat("Roof_Slate", (0.12, 0.15, 0.20), 0.48, 0.25)
MAT_GOLD = make_mat("Brass_Gold", (0.82, 0.65, 0.32), 0.25, 0.88)
MAT_GLASS = make_mat("Tower_Glass", (0.14, 0.24, 0.36), 0.10, 0.85, (0.12, 0.25, 0.45), 0.45)

def add_box(name, size, loc, mat, parent=None, bw=0.025, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bw > 0:
        mod = o.modifiers.new("Bevel", 'BEVEL')
        mod.width = bw
        mod.segments = seg
        mod.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier="Bevel")
    o.data.materials.append(mat)
    if parent:
        o.parent = parent
    return o

def make_empty(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    bpy.context.collection.objects.link(e)
    return e

# === TIER 0: Grand Stone Terrace + Individual Balustrade Posts + Dual Stepped Stairs + Central Archway ===
t0 = make_empty("Tier_0", (0, 0, 0))
for side_i, sx in enumerate([-1.95, 1.95]):
    add_box(f"T0_Half_{side_i}", (2.5, 4.4, 1.62), (sx, 0, 0.81), MAT_STONE, t0, 0.03)
    # Stone plinth molding at base & top
    add_box(f"T0_BaseMold_{side_i}", (2.62, 4.52, 0.16), (sx, 0, 0.08), MAT_TRIM, t0, 0.02)
    add_box(f"T0_TopMold_{side_i}", (2.62, 4.52, 0.14), (sx, 0, 1.62), MAT_TRIM, t0, 0.02)
    # Balustrade top rail + vertical stone balusters
    add_box(f"T0_RailTop_{side_i}", (2.3, 0.18, 0.10), (sx, -2.08, 2.08), MAT_TRIM, t0, 0.015)
    for b in range(7):
        bx = sx - 0.95 + b * 0.31
        add_box(f"T0_Bal_{side_i}_{b}", (0.10, 0.10, 0.42), (bx, -2.08, 1.85), MAT_STONE, t0, 0.012, 1)
    # Stepped front staircase flanking archway
    for st in range(6):
        add_box(f"T0_Step_{side_i}_{st}", (1.35, 0.28, 0.24), (sx * 0.85, -2.35 - st * 0.24, 1.44 - st * 0.24), MAT_TRIM, t0, 0.012, 1)
    # Decorative stone sphere post at stair foot
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.16, location=(sx * 1.15, -3.65, 0.56))
    sp = bpy.context.active_object
    sp.name = f"T0_Orb_{side_i}"
    sp.data.materials.append(MAT_STONE)
    sp.parent = t0

# Central archway lintel & decorative keystone
add_box("T0_ArchLintel", (1.6, 4.4, 0.44), (0, 0, 1.40), MAT_STONE, t0, 0.025)
add_box("T0_ArchKeystone", (0.32, 0.18, 0.36), (0, -2.22, 1.40), MAT_TRIM, t0, 0.02)

# === TIER 1 & TIER 2: Classical Stone Tower Shafts with Pilasters, Cornices & Tall Recessed Windows ===
def build_shaft(name, z_base, w, h):
    g = make_empty(name, (0, 0, z_base))
    add_box(f"{name}_Core", (w, w, h), (0, 0, h / 2), MAT_STONE, g, 0.025)
    # Corner pilasters
    for cx in (-w/2 + 0.08, w/2 - 0.08):
        for cy in (-w/2 + 0.08, w/2 - 0.08):
            add_box(f"{name}_Pil_{cx:.1f}_{cy:.1f}", (0.24, 0.24, h), (cx, cy, h / 2), MAT_TRIM, g, 0.018)
    # Multi-stepped cornice crown
    add_box(f"{name}_Cornice1", (w + 0.22, w + 0.22, 0.14), (0, 0, h - 0.12), MAT_TRIM, g, 0.018)
    add_box(f"{name}_Cornice2", (w + 0.34, w + 0.34, 0.12), (0, 0, h - 0.02), MAT_STONE, g, 0.018)
    # 3 Tall recessed windows on front & sides
    for wi, wx in enumerate([-w * 0.27, 0.0, w * 0.27]):
        add_box(f"{name}_WinF_{wi}", (0.26, 0.10, h * 0.64), (wx, -w/2 - 0.01, h * 0.46), MAT_GLASS, g, 0.01, 1)
        add_box(f"{name}_WinR_{wi}", (0.10, 0.26, h * 0.64), (w/2 + 0.01, wx, h * 0.46), MAT_GLASS, g, 0.01, 1)
        add_box(f"{name}_WinL_{wi}", (0.10, 0.26, h * 0.64), (-w/2 - 0.01, wx, h * 0.46), MAT_GLASS, g, 0.01, 1)
    return g

build_shaft("Tier_1", 1.65, 2.52, 1.52)
build_shaft("Tier_2", 3.17, 2.30, 1.52)

# === TIER 3: Clock / Spin Wheel Chamber ===
t3 = build_shaft("Tier_3", 4.69, 2.08, 1.56)
bpy.ops.mesh.primitive_torus_add(major_radius=0.66, minor_radius=0.08, location=(0, -1.06, 0.78), rotation=(math.pi/2, 0, 0))
ring = bpy.context.active_object
ring.name = "T3_WheelBezel"
ring.data.materials.append(MAT_DARK)
ring.parent = t3

# === TIER 4: Open 4-Pillar Belfry Pavilion + Multi-Tiered Nusantara Roof + Brass Finial ===
t4 = make_empty("Tier_4", (0, 0, 6.25))
for px in (-0.72, 0.72):
    for py in (-0.72, 0.72):
        add_box(f"T4_Col_{px:.1f}_{py:.1f}", (0.20, 0.20, 0.90), (px, py, 0.45), MAT_STONE, t4, 0.018)
add_box("T4_Eave", (2.1, 2.1, 0.14), (0, 0, 0.94), MAT_TRIM, t4, 0.02)

bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1.78, radius2=0.55, depth=0.92, location=(0, 0, 1.46), rotation=(0, 0, math.pi/4))
r1 = bpy.context.active_object
r1.name = "T4_RoofLower"
r1.data.materials.append(MAT_ROOF)
r1.parent = t4

bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1.18, radius2=0.06, depth=1.08, location=(0, 0, 2.38), rotation=(0, 0, math.pi/4))
r2 = bpy.context.active_object
r2.name = "T4_RoofUpper"
r2.data.materials.append(MAT_ROOF)
r2.parent = t4

bpy.ops.mesh.primitive_cylinder_add(radius=0.04, depth=0.72, location=(0, 0, 3.18))
fin = bpy.context.active_object
fin.name = "T4_Finial"
fin.data.materials.append(MAT_GOLD)
fin.parent = t4

out_glb = "/home/antigravity/portfolio-andi-3d/assets/models/menara.glb"
os.makedirs(os.path.dirname(out_glb), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', export_yup=True, export_apply=True)
print("EXPORTED_MENARA_GLB:", out_glb, os.path.getsize(out_glb))
