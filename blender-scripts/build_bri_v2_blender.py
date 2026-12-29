import bpy, bmesh, math

bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, color, rough=0.88, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    return m

m_stucco = make_mat("Stucco_Grey", (0.70, 0.72, 0.74), 0.90, 0.0)
m_conc = make_mat("Concrete_Light", (0.82, 0.83, 0.85), 0.88, 0.0)
m_champ = make_mat("Champagne_Alu", (0.77, 0.62, 0.41), 0.48, 0.35)
m_red = make_mat("Coral_Red", (0.79, 0.22, 0.17), 0.85, 0.0)
m_yellow = make_mat("Ochre_Yellow", (0.88, 0.64, 0.16), 0.85, 0.0)
m_glass = make_mat("Curtain_Glass", (0.09, 0.16, 0.24), 0.12, 0.45)
m_iron = make_mat("Dark_Iron", (0.10, 0.12, 0.16), 0.62, 0.55)
m_paver = make_mat("Brick_Paver", (0.49, 0.37, 0.32), 0.90, 0.0)
m_shutter = make_mat("Folding_Shutter", (0.68, 0.64, 0.58), 0.78, 0.15)
m_bri_blue = make_mat("BRI_Blue", (0.07, 0.27, 0.59), 0.75, 0.05)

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

def add_railing(parent, prefix, cx, y, z, width, depth=0.05, height=0.34, posts=6):
    add_box(parent, f"{prefix}_Top", (cx, y, z + height), (width, depth, 0.035), m_iron)
    add_box(parent, f"{prefix}_Mid", (cx, y, z + height * 0.55), (width, depth * 0.8, 0.025), m_iron)
    for p in range(posts):
        px = cx - width * 0.5 + (p / max(1, posts - 1)) * width
        add_box(parent, f"{prefix}_P{p}", (px, y, z + height * 0.5), (0.03, 0.03, height), m_iron)

def make_floor(name, z_h):
    e = bpy.data.objects.new(name, None)
    e.location = (0, 0, z_h)
    bpy.context.collection.objects.link(e)
    return e

# Coordinate system in Blender: X = left(-)/right(+), Y = front(-)/back(+), Z = up(+)
# Note: glTF exporter converts Blender (X, Y, Z) -> Three.js (X, Z, -Y), so front (-Y in Blender) faces +Z in Three.js!

# ==============================================================================
# FLOOR 0 (z = 0.0): PAVER PARKING LOT, PERIMETER WALL, STOREFRONT, CANOPY, TOTEM
# ==============================================================================
f0 = make_floor("Floor_0", 0.0)
# Terracotta brick-paver parking lot + low perimeter concrete walls
add_box(f0, "Paver_Lot", (0.2, -1.6, 0.04), (7.6, 5.2, 0.08), m_paver)
add_box(f0, "Perim_Wall_L", (-3.55, -1.6, 0.36), (0.16, 5.2, 0.64), m_stucco)
add_box(f0, "Perim_Wall_R", (3.95, -1.6, 0.36), (0.16, 5.2, 0.64), m_stucco)

# Ground floor building core & columns
add_box(f0, "G_Core", (0.2, 0.4, 0.62), (6.4, 3.0, 1.24), m_stucco)
for cx in (-2.9, -1.1, 0.85, 2.75):
    add_box(f0, f"G_Col_{cx}", (cx, -1.25, 0.62), (0.28, 0.28, 1.24), m_conc)

# Left ATM booth glass, center glass door, rolling shutters, right red-framed entrance
add_box(f0, "ATM_Glass", (-2.0, -1.12, 0.56), (1.35, 0.08, 1.0), m_glass)
add_box(f0, "Lobby_Glass", (-0.15, -1.12, 0.56), (1.25, 0.08, 1.0), m_glass)
add_box(f0, "Shutter_Bay", (1.2, -1.12, 0.56), (1.1, 0.08, 1.0), m_shutter)
add_box(f0, "Red_Door_Frame", (2.15, -1.14, 0.56), (0.85, 0.14, 1.04), m_red)
add_box(f0, "Red_Door_Glass", (2.15, -1.18, 0.54), (0.66, 0.06, 0.92), m_glass)

# Ground floor slab overhang + right corrugated canopy + 2nd floor wraparound railing
add_box(f0, "G_Canopy_Main", (0.2, -1.35, 1.22), (6.7, 3.6, 0.14), m_conc)
add_box(f0, "Right_Awning", (2.45, -1.85, 1.12), (2.25, 1.15, 0.07), m_shutter)
add_railing(f0, "G_Balc_Rail", -1.95, -1.92, 1.29, 2.1, posts=7)
add_railing(f0, "G_Balc_RailR", 2.35, -1.92, 1.29, 2.1, posts=7)

# Tall vertical BRI Pylon Totem standing in front-right parking apron
add_box(f0, "Totem_Base", (2.35, -2.55, 0.14), (0.58, 0.42, 0.28), m_conc)
add_box(f0, "Totem_Body", (2.35, -2.55, 1.48), (0.44, 0.24, 2.55), m_conc)
add_box(f0, "Totem_Stripe", (2.35, -2.68, 1.62), (0.14, 0.04, 2.2), m_bri_blue)

# ==============================================================================
# FLOORS 1, 2, 3 (z = 1.25, 2.18, 3.11): GLASS CORNER TOWER + RED & YELLOW BALCONY BAYS
# ==============================================================================
for idx, zh in enumerate([1.25, 2.18, 3.11], start=1):
    fl = make_floor(f"Floor_{idx}", zh)
    # Main structural building block
    add_box(fl, f"F{idx}_Main", (0.85, 0.4, 0.46), (5.0, 2.9, 0.92), m_stucco)

    # LEFT CORNER GLASS CURTAIN-WALL TOWER (prominent, flush front)
    add_box(fl, f"F{idx}_GlassFront", (-1.95, -1.22, 0.48), (1.72, 0.14, 0.72), m_glass)
    add_box(fl, f"F{idx}_GlassSide", (-2.82, -0.42, 0.48), (0.14, 1.56, 0.72), m_glass)
    add_box(fl, f"F{idx}_Spandrel", (-1.95, -0.42, 0.09), (1.88, 1.72, 0.18), m_conc)
    # Thick Champagne-Gold vertical outer frame around Glass Tower
    add_box(fl, f"F{idx}_GoldL", (-2.94, -1.26, 0.46), (0.18, 0.22, 0.94), m_champ)
    add_box(fl, f"F{idx}_GoldR", (-1.02, -1.26, 0.46), (0.18, 0.22, 0.94), m_champ)

    # MIDDLE BAY: BOLD CORAL-RED VERTICAL STRIPES + BALCONY + RAILING + AC UNIT
    add_box(fl, f"F{idx}_RedL", (-0.82, -1.10, 0.46), (0.20, 0.20, 0.94), m_red)
    add_box(fl, f"F{idx}_RedR", (0.88, -1.10, 0.46), (0.20, 0.20, 0.94), m_red)
    add_box(fl, f"F{idx}_BalcM", (0.03, -1.32, 0.08), (1.62, 0.56, 0.14), m_conc)
    add_railing(fl, f"F{idx}_RailM", 0.03, -1.56, 0.15, 1.56, posts=6)
    add_box(fl, f"F{idx}_WinM1", (-0.36, -1.04, 0.48), (0.48, 0.08, 0.64), m_glass)
    add_box(fl, f"F{idx}_WinM2", (0.42, -1.04, 0.48), (0.48, 0.08, 0.64), m_glass)
    add_box(fl, f"F{idx}_ACM", (0.05, -1.22, 0.28), (0.26, 0.16, 0.18), m_conc)

    # RIGHT BAY: BOLD OCHRE-YELLOW VERTICAL STRIPES + BALCONY + RAILING + AC UNIT
    add_box(fl, f"F{idx}_YelL", (1.28, -1.10, 0.46), (0.20, 0.20, 0.94), m_yellow)
    add_box(fl, f"F{idx}_YelR", (2.98, -1.10, 0.46), (0.20, 0.20, 0.94), m_yellow)
    add_box(fl, f"F{idx}_BalcR", (2.13, -1.32, 0.08), (1.62, 0.56, 0.14), m_conc)
    add_railing(fl, f"F{idx}_RailR", 2.13, -1.56, 0.15, 1.56, posts=6)
    add_box(fl, f"F{idx}_WinR1", (1.74, -1.04, 0.48), (0.48, 0.08, 0.64), m_glass)
    add_box(fl, f"F{idx}_WinR2", (2.52, -1.04, 0.48), (0.48, 0.08, 0.64), m_glass)
    add_box(fl, f"F{idx}_ACR", (2.15, -1.22, 0.28), (0.26, 0.16, 0.18), m_conc)

    # Left side wing balcony
    add_box(fl, f"F{idx}_SideBalc", (-3.15, 0.85, 0.08), (0.42, 1.4, 0.14), m_conc)

# ==============================================================================
# FLOOR 4 (z = 4.04): LOUVER CROWN + CHAMPAGNE TOP FASCIA + ROOFTOP TERRACE
# ==============================================================================
f4 = make_floor("Floor_4", 4.04)
# Champagne-gold horizontal top fascia band across right 2 bays
add_box(f4, "Top_Gold_Fascia", (1.05, -1.12, 0.14), (4.45, 0.24, 0.28), m_champ)
add_box(f4, "Roof_Slab", (0.95, 0.4, 0.08), (4.85, 3.0, 0.16), m_stucco)
add_railing(f4, "Roof_Rail_F", 1.05, -1.02, 0.28, 4.2, posts=12)

# Rooftop stair bulkhead & steel pergola
add_box(f4, "Roof_Bulkhead", (0.2, 0.9, 0.55), (1.8, 1.4, 0.78), m_stucco)
add_box(f4, "Roof_Pergola", (1.95, 0.2, 0.92), (1.85, 1.5, 0.06), m_iron)
for px in (1.1, 2.8):
    for py in (-0.45, 0.85):
        add_box(f4, f"Perg_Col_{px}_{py}", (px, py, 0.52), (0.06, 0.06, 0.78), m_iron)

# Tall Left Corner Louver Crown Box framed in thick Champagne Gold!
add_box(f4, "Crown_Core", (-1.95, -0.42, 0.62), (1.76, 1.62, 1.24), m_iron)
add_box(f4, "Crown_Gold_Top", (-1.95, -0.42, 1.30), (2.18, 1.92, 0.18), m_champ)
add_box(f4, "Crown_Gold_L", (-2.94, -1.26, 0.62), (0.18, 0.22, 1.28), m_champ)
add_box(f4, "Crown_Gold_R", (-1.02, -1.26, 0.62), (0.18, 0.22, 1.28), m_champ)
# 9 crisp horizontal silver louver slats across front & left of crown
for s in range(9):
    sz = 0.12 + s * 0.125
    add_box(f4, f"Louver_F_{s}", (-1.95, -1.28, sz), (1.82, 0.08, 0.055), m_conc)
    add_box(f4, f"Louver_S_{s}", (-2.88, -0.42, sz), (0.08, 1.68, 0.055), m_conc)

bpy.ops.export_scene.gltf(
    filepath="/home/antigravity/portfolio-andi-3d/assets/models/gedung-bri.glb",
    export_format="GLB",
    export_normals=True,
    export_texcoords=True,
    export_materials="EXPORT",
)
print("EXPORTED UPGRADED gedung-bri.glb OK")
