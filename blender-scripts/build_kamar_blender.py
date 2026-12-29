import bpy
import math
import os

bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, color, roughness=0.5, metallic=0.05, emission=None, em_str=0.0):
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

MAT_WOOD = make_mat("Desk_Walnut", (0.28, 0.17, 0.10), 0.48, 0.06)
MAT_METAL = make_mat("Dark_Metal", (0.08, 0.11, 0.16), 0.28, 0.85)
MAT_DESKMAT = make_mat("Blue_DeskMat", (0.05, 0.14, 0.28), 0.88, 0.02)
MAT_MUG = make_mat("Ceramic_Blue", (0.10, 0.30, 0.72), 0.22, 0.08)
MAT_LED = make_mat("Warm_LED", (1.0, 0.82, 0.50), 0.1, 0.0, (1.0, 0.72, 0.32), 4.2)
MAT_CHAIR = make_mat("Chair_Leather", (0.14, 0.11, 0.09), 0.55, 0.08)
MAT_POT = make_mat("Ceramic_White", (0.85, 0.83, 0.79), 0.45, 0.05)
MAT_LEAF = make_mat("Plant_Green", (0.12, 0.38, 0.22), 0.58, 0.02)

def add_box(name, size, loc, mat, bw=0.02, seg=3, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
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
    return o

# Note: Blender Z-up, -Y forward -> Three.js Y-up, +Z forward
# === BEVELED WALNUT DESK + SIDE DRAWER CABINET ===
add_box("Desk_Top", (6.2, 2.5, 0.14), (0.4, 0.0, 1.00), MAT_WOOD, 0.025, 3)
# Left drawer unit with 2 beveled drawer fronts & metal pulls
add_box("Desk_DrawerBody", (1.35, 2.2, 0.92), (-1.95, 0.0, 0.47), MAT_WOOD, 0.02, 2)
for di, dz in enumerate([0.28, 0.68]):
    add_box(f"Drawer_Front_{di}", (1.22, 0.06, 0.34), (-1.95, -1.12, dz), MAT_WOOD, 0.015, 2)
    add_box(f"Drawer_Handle_{di}", (0.32, 0.05, 0.03), (-1.95, -1.17, dz), MAT_METAL, 0.006, 1)
# Right metal A-frame legs
for ly in (-0.95, 0.95):
    add_box(f"Desk_LegR_{ly}", (0.10, 0.10, 0.96), (3.15, ly, 0.48), MAT_METAL, 0.012, 2)
add_box("Desk_CrossbarR", (0.08, 1.9, 0.08), (3.15, 0.0, 0.25), MAT_METAL, 0.01, 1)

# === DESK MAT, MONITOR BEZEL/STAND, SCULPTED KEYBOARD, MOUSE ===
add_box("Desk_Mat", (3.2, 1.38, 0.02), (0.65, -0.25, 1.08), MAT_DESKMAT, 0.008, 2)
add_box("Monitor_Base", (0.96, 0.56, 0.04), (0.35, 0.55, 1.09), MAT_METAL, 0.01, 2)
add_box("Monitor_Stand", (0.20, 0.12, 0.78), (0.35, 0.58, 1.48), MAT_METAL, 0.015, 2)
add_box("Monitor_Bezel", (2.86, 0.09, 1.68), (0.35, 0.52, 2.18), MAT_METAL, 0.02, 3)

# Mechanical Keyboard with sculpted keycap rows
add_box("KB_Case", (1.42, 0.48, 0.055), (0.45, -0.36, 1.12), MAT_METAL, 0.012, 2)
for row in range(4):
    add_box(f"KB_Row_{row}", (1.30, 0.075, 0.03), (0.45, -0.20 - row * 0.105, 1.155), make_mat(f"Key_{row}", (0.12, 0.15, 0.20), 0.4, 0.2), 0.006, 1)

# Ergonomic Mouse
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.14, location=(1.52, -0.38, 1.12))
ms = bpy.context.active_object
ms.name = "Mouse"
ms.scale = (0.72, 1.15, 0.36)
bpy.ops.object.transform_apply(scale=True)
ms.data.materials.append(MAT_METAL)

# === CERAMIC BLUE COFFEE MUG WITH CURVED HANDLE ===
bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.135, depth=0.28, location=(-0.55, -0.38, 1.22))
mug = bpy.context.active_object
mug.name = "Coffee_Mug"
mug.data.materials.append(MAT_MUG)
bpy.ops.mesh.primitive_torus_add(major_radius=0.09, minor_radius=0.022, location=(-0.41, -0.38, 1.22), rotation=(math.pi/2, 0, 0))
hdl = bpy.context.active_object
hdl.name = "Mug_Handle"
hdl.data.materials.append(MAT_MUG)

# === NOTEBOOK + PHONE STAND + POTTED PLANT ===
add_box("Notebook", (0.58, 0.72, 0.04), (-1.15, -0.45, 1.10), make_mat("Notebook_Dark", (0.08, 0.10, 0.14), 0.75), 0.008, 2)
add_box("Phone_Stand", (0.28, 0.08, 0.50), (-1.45, -0.25, 1.34), MAT_METAL, 0.012, 2, rot=(0.2, 0, 0))

bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.19, depth=0.34, location=(2.95, -0.35, 1.25))
pot = bpy.context.active_object
pot.name = "Plant_Pot"
pot.data.materials.append(MAT_POT)
for i in range(8):
    ang = (i / 8) * math.pi * 2
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.14, location=(2.95 + math.cos(ang) * 0.11, -0.35 + math.sin(ang) * 0.11, 1.56), rotation=(0.35 * math.sin(ang), 0.35 * math.cos(ang), ang))
    lf = bpy.context.active_object
    lf.name = f"Plant_Leaf_{i}"
    lf.scale = (0.45, 1.25, 1.45)
    bpy.ops.object.transform_apply(scale=True)
    lf.data.materials.append(MAT_LEAF)

# === GOOSENECK LAMP WITH GLOWING WARM BULB ===
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.19, depth=0.05, location=(2.25, 0.35, 1.10))
bpy.context.active_object.data.materials.append(MAT_METAL)
bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.025, depth=1.68, location=(2.25, 0.35, 1.92), rotation=(0, -0.14, 0))
bpy.context.active_object.data.materials.append(MAT_METAL)
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.28, radius2=0.10, depth=0.34, location=(2.05, 0.25, 2.70), rotation=(0.1, -0.45, 0))
bpy.context.active_object.data.materials.append(MAT_METAL)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(2.02, 0.22, 2.60))
bpy.context.active_object.data.materials.append(MAT_LED)

# === FLOATING OVERHEAD SHELF + WARM LED STRIP + 14 STAGGERED BOOKS ===
add_box("Wall_Shelf", (5.4, 0.56, 0.10), (0.4, 1.78, 3.68), MAT_WOOD, 0.015, 2)
add_box("Shelf_LED", (5.1, 0.05, 0.03), (0.4, 1.62, 3.62), MAT_LED, 0.0, 1)
book_cols = [(0.12, 0.16, 0.24), (0.18, 0.24, 0.35), (0.08, 0.25, 0.58), (0.35, 0.24, 0.14), (0.10, 0.32, 0.30)]
for i in range(14):
    bh = 0.52 + (i % 3) * 0.09
    add_box(f"Book_{i}", (0.11, 0.36, bh), (-1.95 + i * 0.135, 1.78, 3.73 + bh / 2), make_mat(f"Bk_{i}", book_cols[i % 5], 0.65), 0.008, 1)

# === FOREGROUND ERGONOMIC ARMCHAIR (bottom-right framing like reference!) ===
add_box("Chair_Seat", (1.25, 1.15, 0.22), (2.4, -2.1, 0.72), MAT_CHAIR, 0.06, 3, rot=(0, 0, -0.35))
add_box("Chair_Back", (1.22, 0.22, 1.25), (2.78, -2.55, 1.38), MAT_CHAIR, 0.06, 3, rot=(0.15, 0, -0.35))

out_glb = "/home/antigravity/portfolio-andi-3d/assets/models/kamar.glb"
os.makedirs(os.path.dirname(out_glb), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out_glb, export_format='GLB', export_yup=True, export_apply=True)
print("EXPORTED_KAMAR_GLB:", out_glb, os.path.getsize(out_glb))
