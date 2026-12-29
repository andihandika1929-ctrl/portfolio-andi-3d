import bpy
import bmesh
import math
import os

# Clear default scene
bpy.ops.wm.read_factory_settings(use_empty=True)

def make_pbr_mat(name, color, roughness=0.5, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

# Authentic PBR materials for BRI KC Jakarta Jelambar (from real Google Maps photos)
MAT_BRI_BLUE = make_pbr_mat("BRI_Blue", (0.0, 0.22, 0.56), roughness=0.28, metallic=0.22)
MAT_STUCCO = make_pbr_mat("Stucco_Grey", (0.56, 0.60, 0.63), roughness=0.78, metallic=0.02)
MAT_CONCRETE = make_pbr_mat("Concrete_Light", (0.76, 0.78, 0.80), roughness=0.68, metallic=0.04)
MAT_CHAMPAGNE = make_pbr_mat("Champagne_Alu", (0.76, 0.58, 0.36), roughness=0.32, metallic=0.55)
MAT_CORAL_RED = make_pbr_mat("Coral_Red", (0.80, 0.19, 0.14), roughness=0.45, metallic=0.08)
MAT_OCHRE = make_pbr_mat("Ochre_Yellow", (0.82, 0.56, 0.14), roughness=0.45, metallic=0.08)
MAT_DARK_IRON = make_pbr_mat("Dark_Iron", (0.07, 0.09, 0.13), roughness=0.35, metallic=0.82)
MAT_SHUTTER = make_pbr_mat("Folding_Shutter", (0.68, 0.65, 0.60), roughness=0.58, metallic=0.25)
MAT_CURTAIN_GLASS = make_pbr_mat("Curtain_Glass", (0.14, 0.30, 0.48), roughness=0.08, metallic=0.85, emission=(0.08, 0.22, 0.45), emission_strength=0.35)
MAT_WARM_INTERIOR = make_pbr_mat("Warm_Interior", (1.0, 0.82, 0.55), roughness=0.15, metallic=0.1, emission=(1.0, 0.65, 0.28), emission_strength=2.2)
MAT_PAVER = make_pbr_mat("Brick_Paver", (0.38, 0.21, 0.19), roughness=0.85, metallic=0.04)

def add_beveled_box(name, size, loc, mat, parent=None, bevel_w=0.025, segments=2):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (size[0], size[1], size[2])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel_w > 0:
        mod = obj.modifiers.new(name="Bevel", type='BEVEL')
        mod.width = bevel_w
        mod.segments = segments
        mod.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier="Bevel")
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def make_empty(name, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    bpy.context.collection.objects.link(e)
    return e

def add_railing(prefix, width, depth, y_front, z_base, parent):
    # Horizontal bars + vertical balusters (Blender Z-up; Three.js converts Z-up -> Y-up)
    for idx, dz in enumerate([0.10, 0.20, 0.30, 0.38]):
        add_beveled_box(f"{prefix}_hbar_{idx}", (width, 0.025, 0.025), (0, y_front, z_base + dz), MAT_DARK_IRON, parent, 0.005, 1)
    posts = 6
    for i in range(posts + 1):
        px = -width / 2 + (width * i / posts)
        add_beveled_box(f"{prefix}_post_{i}", (0.03, 0.03, 0.40), (px, y_front, z_base + 0.20), MAT_DARK_IRON, parent, 0.005, 1)

# Note: Blender uses Z-up, -Y forward -> glTF exporter automatically converts to Three.js Y-up, +Z forward!
# So in Blender: X = left/right, Y = depth (-Y is front facade!), Z = height (up)

# === FLOOR 0: Ground Floor Lobby, ATM Gallery, Folding Gate, Wide Canopy & BRI Sign ===
f0 = make_empty("Floor_0", (0, 0, 0))
add_beveled_box("F0_Paver", (7.0, 2.4, 0.08), (0.1, -2.1, 0.04), MAT_PAVER, f0, 0.015)
add_beveled_box("F0_Core", (5.2, 2.5, 1.06), (0.05, 0.0, 0.53), MAT_CONCRETE, f0, 0.02)
# Left ATM gallery glass + mullions
add_beveled_box("F0_ATM_Glass", (1.48, 0.08, 0.86), (-1.55, -1.26, 0.46), MAT_WARM_INTERIOR, f0, 0.01)
# Center main glass entrance doors + frame
add_beveled_box("F0_Door_Frame", (1.36, 0.12, 0.92), (0.15, -1.26, 0.47), MAT_DARK_IRON, f0, 0.01)
add_beveled_box("F0_Door_Glass", (1.22, 0.14, 0.84), (0.15, -1.27, 0.45), MAT_WARM_INTERIOR, f0, 0.01)
# Right corrugated folding shutter panels
for s in range(7):
    add_beveled_box(f"F0_Shutter_{s}", (0.18, 0.08, 0.86), (1.15 + s * 0.20, -1.26, 0.46), MAT_SHUTTER, f0, 0.008, 1)
# Wide overhanging concrete canopy slab
add_beveled_box("F0_Canopy", (5.6, 1.15, 0.18), (0.05, -1.45, 1.06), MAT_CONCRETE, f0, 0.025)
# BRI signboard backing above canopy
add_beveled_box("F0_BRI_SignFrame", (3.35, 0.14, 0.76), (0.25, -1.86, 1.52), MAT_BRI_BLUE, f0, 0.02)
# Right vertical BRI Pylon Totem
add_beveled_box("F0_Pylon_Body", (0.20, 0.46, 3.05), (3.05, -2.15, 1.52), MAT_CONCRETE, f0, 0.02)
add_beveled_box("F0_Pylon_Stripe", (0.22, 0.14, 2.88), (3.05, -2.15, 1.52), MAT_BRI_BLUE, f0, 0.01)

# === FLOORS 1, 2, 3: Typical BRI Jelambar Floors ===
for fl_idx, z_start in [(1, 1.15), (2, 2.05), (3, 2.95)]:
    fg = make_empty(f"Floor_{fl_idx}", (0, 0, z_start))
    h = 0.88
    # Left corner glass curtain wall + aluminum mullions + concrete spandrel
    add_beveled_box(f"F{fl_idx}_Glass", (1.78, 2.55, h - 0.14), (-1.55, 0.0, h / 2), MAT_CURTAIN_GLASS, fg, 0.012)
    add_beveled_box(f"F{fl_idx}_Spandrel", (1.82, 2.60, 0.14), (-1.55, 0.0, 0.07), MAT_CONCRETE, fg, 0.015)
    # Horizontal window mullion bars on glass
    add_beveled_box(f"F{fl_idx}_Mullion", (1.80, 2.58, 0.035), (-1.55, 0.0, h * 0.52), MAT_DARK_IRON, fg, 0.005, 1)
    # Champagne-gold corner frame columns
    for ci, cx in enumerate([-2.50, -0.60]):
        add_beveled_box(f"F{fl_idx}_ChampCol_{ci}", (0.18, 2.68, h), (cx, -0.02, h / 2), MAT_CHAMPAGNE, fg, 0.02)
    # Center stucco bay + recessed glowing balcony windows
    add_beveled_box(f"F{fl_idx}_CenterBody", (2.32, 2.36, h), (0.55, 0.10, h / 2), MAT_STUCCO, fg, 0.02)
    for wi, wx in enumerate([-0.02, 1.12]):
        add_beveled_box(f"F{fl_idx}_WinFrame_{wi}", (0.78, 0.08, 0.62), (wx, -1.09, 0.45), MAT_DARK_IRON, fg, 0.008, 1)
        add_beveled_box(f"F{fl_idx}_WinGlass_{wi}", (0.68, 0.10, 0.54), (wx, -1.10, 0.45), MAT_WARM_INTERIOR if fl_idx != 2 else MAT_CURTAIN_GLASS, fg, 0.005, 1)
    # Iconic 2 Coral-Red vertical structural pillars
    for ri, rx in enumerate([-0.46, 1.56]):
        add_beveled_box(f"F{fl_idx}_RedPillar_{ri}", (0.20, 2.50, h), (rx, 0.02, h / 2), MAT_CORAL_RED, fg, 0.02)
    # Cantilevered concrete balcony + detailed iron railing
    add_beveled_box(f"F{fl_idx}_Balcony", (1.92, 0.54, 0.11), (0.55, -1.32, 0.08), MAT_CONCRETE, fg, 0.015)
    balc_rail_parent = make_empty(f"F{fl_idx}_RailGrp", (0.55, 0, 0))
    balc_rail_parent.parent = fg
    add_railing(f"F{fl_idx}_Rail", 1.86, 0.50, -1.56, 0.13, balc_rail_parent)
    # Right bay + Ochre-Yellow vertical pillar
    add_beveled_box(f"F{fl_idx}_RightBody", (0.88, 2.36, h), (2.14, 0.10, h / 2), MAT_STUCCO, fg, 0.02)
    add_beveled_box(f"F{fl_idx}_OchrePillar", (0.18, 2.50, h), (2.06, 0.02, h / 2), MAT_OCHRE, fg, 0.02)
    add_beveled_box(f"F{fl_idx}_RightBalc", (0.66, 0.48, 0.11), (2.40, -1.28, 0.08), MAT_CONCRETE, fg, 0.015)

# === FLOOR 4: Top Slatted Louver Crown + Champagne Cap + Rooftop Parapet & Railing ===
f4 = make_empty("Floor_4", (0, 0, 3.85))
add_beveled_box("F4_LouverBox", (1.74, 2.52, 1.22), (-1.55, -0.02, 0.62), MAT_DARK_IRON, f4, 0.015)
for s in range(10):
    add_beveled_box(f"F4_Slat_{s}", (1.84, 2.66, 0.042), (-1.55, -0.06, 0.12 + s * 0.11), MAT_CONCRETE, f4, 0.006, 1)
for ci, cx in enumerate([-2.50, -0.60]):
    add_beveled_box(f"F4_TopCol_{ci}", (0.18, 2.68, 1.38), (cx, -0.04, 0.69), MAT_CHAMPAGNE, f4, 0.02)
add_beveled_box("F4_TopCap", (2.08, 2.72, 0.18), (-1.55, -0.04, 1.32), MAT_CHAMPAGNE, f4, 0.025)
# Right wing top champagne fascia + rooftop black metal railing
add_beveled_box("F4_RightFascia", (3.28, 2.48, 0.26), (1.02, 0.04, 0.15), MAT_CHAMPAGNE, f4, 0.02)
roof_rail_parent = make_empty("F4_RoofRailGrp", (1.02, 0, 0))
roof_rail_parent.parent = f4
add_railing("F4_RoofRail", 3.16, 0.10, -1.14, 0.28, roof_rail_parent)

# Export to GLB (glTF 2.0 binary)
out_glb = "/home/antigravity/portfolio-andi-3d/assets/models/gedung-bri.glb"
os.makedirs(os.path.dirname(out_glb), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out_glb,
    export_format='GLB',
    export_yup=True,
    export_apply=True
)
print("EXPORTED_BLENDER_GLB:", out_glb, os.path.getsize(out_glb))
