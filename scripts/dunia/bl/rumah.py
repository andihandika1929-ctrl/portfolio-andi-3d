# Gedung BRI KC Jakarta Jelambar — Hard-Surface 5 Lantai (kompatibel 100% dengan fx/Build.ts & sets/valley/house.ts)
# Lapis 0 = blueprint Garis, 1 = paving & lantai dasar, 2 = struktur beton & tower sudut, 3 = balkon, kaca, louver, atap, 4 = papan BRI, pylon, lampu
import math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from kit import Kit, rot

KELUAR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.out', 'bangunan', 'rumah')
k = Kit(19)
r = k.r

Y0 = 1.90  # permukaan tanah / halaman
YF = 2.18  # lantai parkir paving depan

# Palet warna persis Gambar 1 (Gedung BRI KC Jakarta Jelambar)
CONCRETE_LT = (0.76, 0.77, 0.79)
CONCRETE_MD = (0.58, 0.60, 0.63)
CONCRETE_DK = (0.36, 0.38, 0.42)
CHAMPAGNE   = (0.82, 0.64, 0.42)
CORAL_RED   = (0.76, 0.17, 0.13)
OCHRE_YEL   = (0.86, 0.62, 0.14)
BRI_BLUE    = (0.04, 0.24, 0.58)
IRON_DARK   = (0.14, 0.16, 0.19)
SHUTTER_GRY = (0.55, 0.54, 0.50)
PAVER_TONE  = (0.66, 0.52, 0.45)
WHITE_TRIM  = (0.90, 0.90, 0.88)

# Dimensi bangunan: lebar X = -8.4..+8.4 (16.8m), kedalaman Z = -4.6..+4.2 (8.8m), tinggi 5 lantai (Y = 2.18..14.6)
X_LEFT, X_RIGHT = -8.2, 8.2
Z_BACK, Z_FRONT = -4.4, 3.8
FLOOR_H = 2.45
N_FLOORS = 4  # 1 lantai dasar + 4 lantai atas = 5 lantai total

# ============ LAPIS 1: PAVING PARKIR, DINDING PAGAR & LANTAI DASAR ============
# Pelataran parkir paving depan & samping
for ix in range(14):
    for iz in range(8):
        px = -9.6 + (ix + 0.5) * (19.2 / 14)
        pz = -5.2 + (iz + 0.5) * (12.8 / 8)
        t = 0.82 + r.random() * 0.22
        k.piece(1, 0.04 + 0.42 * (ix / 14) + 0.1 * (iz / 8)).box(
            'batu', [px, Y0 + 0.14, pz], [19.2 / 14 - 0.03, 0.28, 12.8 / 8 - 0.03],
            None, 0.02, 0.65, (PAVER_TONE[0] * t, PAVER_TONE[1] * t, PAVER_TONE[2] * t)
        )

# Trotoar depan & pagar beton keliling samping
k.piece(1, 0.55).box('batu', [0.0, Y0 + 0.22, 7.65], [19.6, 0.44, 0.55], None, 0.03, 0.5, CONCRETE_MD)
for sx in (-1, 1):
    k.piece(1, 0.62).box('batu', [sx * 9.55, Y0 + 0.72, 1.4], [0.28, 1.15, 12.4], None, 0.02, 0.5, CONCRETE_MD)
    k.piece(1, 0.66).box('batu', [sx * 9.55, Y0 + 1.32, 1.4], [0.36, 0.10, 12.5], None, 0.015, 0.5, CONCRETE_LT)

# Lantai dasar: pelat beton, kolom depan, rolling shutter & pintu masuk berbingkai merah BRI
Y1 = YF + 2.75  # atas lantai dasar = 4.93
k.piece(1, 0.72).box('batu', [0.0, YF + 0.08, -0.3], [16.5, 0.16, 8.3], None, 0.02, 0.5, CONCRETE_MD)
# Dinding inti lantai dasar
k.piece(1, 0.78).box('cat', [0.0, YF + 1.38, -0.55], [15.8, 2.65, 7.4], None, 0.02, 0.5, CONCRETE_LT)
# Rolling shutter kanan & kiri + pintu masuk kaca merah di kanan-tengah
for sx_pos in (-5.4, -2.2, 1.2):
    k.piece(1, 0.84).box('cat', [sx_pos, YF + 1.32, 3.22], [2.4, 2.45, 0.12], None, 0.01, 0.8, SHUTTER_GRY)
    k.piece(1, 0.86).papan('kaca', [sx_pos, YF + 1.35, 3.29], 2.1, 2.1, (r.random() * 0.5, 0, r.random() * 0.5 + 0.4, 1))
# Pintu masuk utama bingkai merah + kanopi depan kanan
k.piece(1, 0.88).box('cat', [4.5, YF + 1.32, 3.28], [2.6, 2.48, 0.18], None, 0.015, 0.5, CORAL_RED)
k.piece(1, 0.90).papan('kaca', [4.5, YF + 1.28, 3.38], 2.1, 2.2, (0.2, 0, 0.7, 1))
k.piece(1, 0.93).box('logam', [5.1, Y1 - 0.18, 4.95], [5.8, 0.10, 3.0], rot(0.08, 0, 0), 0.01, 0.5, CONCRETE_MD)
# Kolom depan lantai dasar
for cx in (-7.9, -3.9, 0.0, 3.9, 7.9):
    k.piece(1, 0.95).box('batu', [cx, YF + 1.38, 3.45], [0.48, 2.75, 0.48], None, 0.02, 0.5, CONCRETE_LT)

# ============ LAPIS 2: STRUKTUR BETON 4 LANTAI ATAS + TOWER SUDUT KACA ============
# 4 pelat lantai bertingkat + kolom + dinding inti utama
for fl in range(N_FLOORS):
    yb = Y1 + fl * FLOOR_H
    yt = yb + FLOOR_H
    u_base = 0.05 + fl * 0.21
    # Pelat lantai utama
    k.piece(2, u_base).box('batu', [0.0, yb + 0.12, -0.2], [16.6, 0.24, 8.6], None, 0.02, 0.5, CONCRETE_LT)
    # Blok dinding utama bangunan
    k.piece(2, u_base + 0.05).box('cat', [0.8, yb + FLOOR_H * 0.52, -0.8], [14.6, FLOOR_H - 0.18, 6.8], None, 0.02, 0.5, CONCRETE_LT)
    # Tower kaca sudut KIRI (X = -8.2..-3.6, Z = -1.2..+4.2) — menonjol ke depan seperti Gambar 1!
    k.piece(2, u_base + 0.08).box('batu', [-5.8, yb + 0.16, 1.6], [4.9, 0.32, 5.4], None, 0.02, 0.5, CONCRETE_MD)
    # Kaca curtain wall depan & samping kiri tower sudut (pakai shader kaca ruang hangat!)
    k.piece(2, u_base + 0.12).papan('kaca', [-5.8, yb + FLOOR_H * 0.54, 4.26], 4.35, FLOOR_H - 0.46, (r.random() * 0.4, 0, r.random() * 0.4 + 0.5, 1))
    k.piece(2, u_base + 0.13).papan('kaca', [-8.22, yb + FLOOR_H * 0.54, 1.6], 4.8, FLOOR_H - 0.46, (r.random() * 0.4, 0, r.random() * 0.4 + 0.5, 1), rot(0, -math.pi / 2, 0))
    # Mullion hitam curtain wall
    for mx in (-7.2, -5.8, -4.4):
        k.piece(2, u_base + 0.14).box('logam', [mx, yb + FLOOR_H * 0.54, 4.30], [0.08, FLOOR_H - 0.36, 0.08], None, 0.01, 0.5, IRON_DARK)

Y_ROOF = Y1 + N_FLOORS * FLOOR_H  # 14.73

# Bingkai vertikal CHAMPAGNE/WOOD-TONE di sekeliling Tower Kaca Sudut (khas Gambar 1!)
for cx in (-8.35, -3.45):
    k.piece(2, 0.88).box('kayu', [cx, (Y1 + Y_ROOF + 1.8) / 2, 4.35], [0.42, (Y_ROOF - Y1) + 2.0, 0.48], None, 0.02, 'kayu', CHAMPAGNE)
k.piece(2, 0.90).box('kayu', [-5.9, Y_ROOF + 2.05, 4.35], [5.35, 0.42, 0.48], None, 0.02, 'kayu', CHAMPAGNE)
k.piece(2, 0.91).box('kayu', [-8.35, Y_ROOF + 2.05, 1.6], [0.48, 0.42, 5.7], None, 0.02, 'kayu', CHAMPAGNE)
# Lis cornice champagne memanjang di atas lantai teratas
k.piece(2, 0.93).box('kayu', [2.2, Y_ROOF + 0.25, 4.15], [12.4, 0.55, 0.55], None, 0.02, 'kayu', CHAMPAGNE)

# ============ LAPIS 3: AKSEN MERAH-KUNING, BALKON, RAILING, AC, LOUVER & ATAP ============
# 2 Bay Vertikal khas Gambar 1: Bay Tengah BERBINGKAI MERAH CORAL + Bay Kanan BERBINGKAI KUNING OCHRE!
bay_specs = [
    (-0.85, CORAL_RED, 0.12),   # Bay merah tengah
    (4.65,  OCHRE_YEL, 0.22),   # Bay kuning kanan
]
for bx, col_bay, u0 in bay_specs:
    # 2 Pilar bingkai warna vertikal setinggi 4 lantai
    for sx in (-1, 1):
        k.piece(3, u0).box('cat', [bx + sx * 2.15, (Y1 + Y_ROOF) / 2, 3.85], [0.44, Y_ROOF - Y1, 0.52], None, 0.02, 0.5, col_bay)
    # 4 Balkon + jendela geser menyala + railing besi hitam + unit outdoor AC
    for fl in range(N_FLOORS):
        yb = Y1 + fl * FLOOR_H
        u_f = u0 + 0.06 + fl * 0.14
        # Pelat balkon menonjol
        k.piece(3, u_f).box('batu', [bx, yb + 0.14, 3.55], [3.95, 0.24, 1.25], None, 0.015, 0.5, CONCRETE_LT)
        # Dinding balkon & 2 jendela kaca berbingkai putih + cahaya interior
        for wx in (-1.0, 1.0):
            k.piece(3, u_f + 0.03).box('cat', [bx + wx, yb + 1.32, 2.75], [1.45, 1.55, 0.12], None, 0.01, 0.5, WHITE_TRIM)
            k.piece(3, u_f + 0.04).papan('kaca', [bx + wx, yb + 1.32, 2.83], 1.26, 1.36, (r.random() * 0.6, 0, r.random() * 0.4 + 0.5, 1))
        # Railing besi hitam horizontal & tiang
        k.piece(3, u_f + 0.06).box('logam', [bx, yb + 1.02, 4.12], [3.92, 0.06, 0.06], None, 0.008, 0.5, IRON_DARK)
        k.piece(3, u_f + 0.07).box('logam', [bx, yb + 0.65, 4.12], [3.92, 0.04, 0.04], None, 0.006, 0.5, IRON_DARK)
        for rx in (-1.85, -0.92, 0.0, 0.92, 1.85):
            k.piece(3, u_f + 0.08).box('logam', [bx + rx, yb + 0.62, 4.12], [0.05, 0.84, 0.05], None, 0.006, 0.5, IRON_DARK)
        # Unit outdoor AC kecil di balkon (detail realistis khas ruko/kantor BRI!)
        ac_x = bx + (0.65 if fl % 2 == 0 else -0.65)
        k.piece(3, u_f + 0.09).box('cat', [ac_x, yb + 1.78, 3.05], [0.68, 0.46, 0.28], None, 0.015, 0.5, WHITE_TRIM)

# Kisi-kisi Louver horizontal di puncak Tower Sudut Kiri (sangat ikonik di Gambar 1!)
for li in range(8):
    ly = Y_ROOF + 0.12 + li * 0.23
    k.piece(3, 0.72 + li * 0.015).box('logam', [-5.9, ly, 4.22], [4.55, 0.10, 0.24], None, 0.01, 0.5, CONCRETE_DK)
    k.piece(3, 0.73 + li * 0.015).box('logam', [-8.22, ly, 1.6], [0.24, 0.10, 5.1], None, 0.01, 0.5, CONCRETE_DK)

# Atap beton + ruang utilitas atap + railing atap + kanopi pergola besi
k.piece(3, 0.86).box('batu', [0.4, Y_ROOF + 0.15, -0.4], [15.8, 0.30, 8.2], None, 0.02, 0.5, CONCRETE_MD)
k.piece(3, 0.89).box('batu', [0.2, Y_ROOF + 1.15, -1.8], [6.4, 1.8, 4.2], None, 0.02, 0.5, CONCRETE_LT)
# Pergola besi atap kanan
for px in (1.5, 4.5, 7.2):
    for pz in (-2.2, 2.2):
        k.piece(3, 0.92).box('logam', [px, Y_ROOF + 1.25, pz], [0.09, 2.2, 0.09], None, 0.01, 0.5, IRON_DARK)
for pi in range(7):
    k.piece(3, 0.94).box('logam', [4.35, Y_ROOF + 2.35, -2.2 + pi * 0.73], [6.0, 0.08, 0.10], None, 0.008, 0.5, IRON_DARK)
# Railing atap depan
k.piece(3, 0.96).box('logam', [2.2, Y_ROOF + 1.05, 3.65], [11.6, 0.06, 0.06], None, 0.008, 0.5, IRON_DARK)

# ============ LAPIS 4: PAPAN NAMA BRI, PYLON TOTEM & LAMPU FASAD ============
# Papan nama utama BRI (material 'nama' -> langsung pakai tekstur signage BRI biru-oranye tajam!)
k.piece(4, 0.15).box('logam', [-0.4, Y1 + 0.18, 4.18], [6.6, 1.32, 0.22], None, 0.02, 0.5, BRI_BLUE)
k.piece(4, 0.20).papan('nama', [-0.4, Y1 + 0.18, 4.32], 6.4, 1.24, (0, 0, 1, 1))

# Pylon / Totem BRI tinggi di area parkir kanan-depan
k.piece(4, 0.35).box('batu', [4.8, Y0 + 0.35, 6.2], [1.25, 0.45, 0.75], None, 0.02, 0.5, CONCRETE_MD)
k.piece(4, 0.42).box('cat', [4.8, Y0 + 3.25, 6.2], [0.95, 5.4, 0.36], None, 0.02, 0.5, BRI_BLUE)
k.piece(4, 0.46).box('cat', [4.8, Y0 + 3.25, 6.39], [0.22, 5.2, 0.04], None, 0.005, 0.5, WHITE_TRIM)
k.piece(4, 0.50).box('lampu', [4.8, Y0 + 5.45, 6.40], [0.76, 0.58, 0.06], None, 0.01, 0.5)

# Lampu sorot papan BRI, lampu kanopi depan, dan lampu dinding eksterior
for lx in (-2.8, -0.4, 2.0):
    k.piece(4, 0.62).box('lampu', [lx, Y1 + 0.96, 4.48], [0.42, 0.10, 0.16], None, 0.01, 0.5)
for lx in (-6.8, -4.8, -1.6, 1.8, 4.5, 6.8):
    k.piece(4, 0.75).box('lampu', [lx, Y1 - 0.28, 3.65], [0.34, 0.08, 0.18], None, 0.01, 0.5)

# Dummy 1 tiny triangle for 'ukir' and 'ijuk' so house.ts findMesh never throws if queried
k.piece(4, 0.98).box('ukir', [0.0, Y0 + 0.02, 0.0], [0.02, 0.02, 0.02], None, 0.002, 0.5, CONCRETE_DK)
k.piece(4, 0.99).box('ijuk', [0.0, Y0 + 0.02, 0.0], [0.02, 0.02, 0.02], None, 0.002, 0.5, CONCRETE_DK)

# ============ LAPIS 0: GAMBAR RANCANGAN BLUEPRINT (GARIS TAJAM ARSITEKTUR!) ============
# Garis batas pondasi & pelataran
k.kotak_garis([0.0, Y0 + 0.14, 1.2], [19.2, 0.28, 12.8], 0.05)
# Garis tower sudut kaca + louver
k.kotak_garis([-5.9, (Y1 + Y_ROOF + 2.0) / 2, 1.6], [5.1, (Y_ROOF - Y1) + 2.1, 5.5], 0.18)
# Garis tiap pelat lantai 1..5
for fl in range(N_FLOORS + 1):
    yy = Y1 + fl * FLOOR_H
    k.line([[-8.3, yy, 4.35], [8.3, yy, 4.35], [8.3, yy, -4.4], [-8.3, yy, -4.4]], 0.25 + fl * 0.10, tutup=True)
# Garis vertikal kolom utama & bay merah-kuning
for vx in (-8.3, -3.5, -3.0, 1.3, 2.5, 6.8, 8.3):
    k.line([[vx, YF, 4.2], [vx, Y_ROOF, 4.2]], 0.45)
    k.line([[vx, YF, -4.4], [vx, Y_ROOF, -4.4]], 0.55)
# Garis pergola atap & papan BRI
k.kotak_garis([4.35, Y_ROOF + 1.25, 0.0], [6.0, 2.2, 4.4], 0.72)
k.kotak_garis([-0.4, Y1 + 0.18, 4.25], [6.6, 1.32, 0.28], 0.82)
k.kotak_garis([4.8, Y0 + 3.25, 6.2], [0.98, 5.4, 0.38], 0.88)

k.simpan(KELUAR, ao='tanpa-ao' not in sys.argv, lantai=Y0)
