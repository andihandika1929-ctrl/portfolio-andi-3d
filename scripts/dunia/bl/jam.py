# Monumen Nasional (Monas) — Hard-Surface 5 Lapis (kompatibel 100% dengan fx/Build.ts & sets/plaza/tower.ts)
# Lapis 0 = blueprint Garis, 1 = pelataran & tangga granit, 2 = cawan & gerbang masuk, 3 = tugu obelisk marmer, 4 = dek observasi & lidah api emas
import math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from kit import Kit, rot

KELUAR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.out', 'bangunan', 'jam')
k = Kit(29)
r = k.r

MARBLE_LT = (0.94, 0.92, 0.87)
MARBLE_MD = (0.86, 0.84, 0.79)
GRANITE   = (0.52, 0.51, 0.48)
GRANITE_D = (0.36, 0.36, 0.34)
GOLD_FLM  = (0.98, 0.74, 0.16)
IRON_RAIL = (0.18, 0.20, 0.24)

# ============ LAPIS 1: PELATARAN BERTINGKAT & TANGGA GRANIT (Y = 0..2.4) ============
# 3 teras pelataran lebar
for idx, (w, y, h) in enumerate([(14.8, 0.25, 0.50), (13.2, 0.80, 0.60), (11.4, 1.45, 0.70)]):
    k.piece(1, 0.05 + idx * 0.16).box('batu', [0.0, y, 0.0], [w, h, w], None, 0.04, 0.45, GRANITE)

# 4 tangga monumental di keempat sisi
for ang_i in range(4):
    R = rot(0, ang_i * math.pi / 2, 0)
    for st in range(6):
        z_pos = 5.9 + st * 0.42
        y_pos = 1.65 - st * 0.28
        p = R @ np.array([0.0, y_pos, z_pos])
        k.piece(1, 0.55 + ang_i * 0.08 + st * 0.01).box('batu', p, [4.6, 0.30, 0.44], R, 0.02, 0.5, GRANITE_D)
    # Dinding pipi tangga kiri-kanan
    for sx in (-2.55, 2.55):
        p = R @ np.array([sx, 1.10, 6.95])
        k.piece(1, 0.88 + ang_i * 0.02).box('batu', p, [0.45, 1.45, 2.75], R, 0.03, 0.5, GRANITE)

# ============ LAPIS 2: CAWAN MONAS & GERBANG MASUK (Y = 1.8..6.2) ============
# Leher penyangga cawan + ruang bawah berbingkai marmer
k.piece(2, 0.08).box('plester', [0.0, 2.65, 0.0], [7.2, 1.70, 7.2], None, 0.04, 0.4, MARBLE_MD)
# Pintu masuk kaca gelap berbingkai tegas di sisi depan (+Z)
k.piece(2, 0.14).box('batu', [0.0, 2.55, 3.62], [2.4, 1.55, 0.18], None, 0.02, 0.5, GRANITE_D)
k.piece(2, 0.18).papan('kaca', [0.0, 2.48, 3.72], 1.85, 1.35, (0.2, 0, 0.8, 1))
# Cawan melebar ke atas (4 tingkat bertahap membentuk profil cawan ikonik Monas!)
cup_tiers = [
    (7.8, 3.75, 0.55),
    (9.0, 4.30, 0.58),
    (10.2, 4.88, 0.60),
    (10.8, 5.42, 0.48),
]
for ci, (cw, cy, ch) in enumerate(cup_tiers):
    k.piece(2, 0.25 + ci * 0.15).box('plester', [0.0, cy, 0.0], [cw, ch, cw], None, 0.04, 0.4, MARBLE_LT)
# Parapet pagar keliling pelataran cawan (Y = 5.66..6.32)
for ang_i in range(4):
    R = rot(0, ang_i * math.pi / 2, 0)
    p = R @ np.array([0.0, 6.02, 5.18])
    k.piece(2, 0.85 + ang_i * 0.03).box('plester', p, [10.6, 0.72, 0.34], R, 0.03, 0.4, MARBLE_LT)

# ============ LAPIS 3: TUGU OBELISK MARMER MENJULANG (Y = 5.6..21.2) ============
# 12 segmen obelisk meruncing halus ke atas agar animasi Build.ts menyusun tugu dari bawah ke atas!
N_SEG = 12
for si in range(N_SEG):
    t0 = si / N_SEG
    t1 = (si + 1) / N_SEG
    y_mid = 5.65 + (t0 + t1) * 0.5 * 15.55
    seg_h = 15.55 / N_SEG + 0.02
    w_seg = 3.55 * (1.0 - t0 * 0.42)  # 3.55m di bawah -> 2.06m di puncak
    k.piece(3, 0.04 + t0 * 0.82).box('plester', [0.0, y_mid, 0.0], [w_seg, seg_h, w_seg], None, 0.03, 0.35, MARBLE_LT)
    # Alur vertikal halus di keempat sisi tugu
    for ang_i in range(4):
        R = rot(0, ang_i * math.pi / 2, 0)
        p = R @ np.array([0.0, y_mid, w_seg * 0.505])
        k.piece(3, 0.08 + t0 * 0.82).box('batu', p, [w_seg * 0.24, seg_h - 0.04, 0.06], R, 0.01, 0.4, MARBLE_MD)

# ============ LAPIS 4: DEK OBSERVASI PUNCAK & LIDAH API EMAS KEMERDEKAAN (Y = 21.2..26.8) ============
# Pelataran puncak bertingkat + pagar besi pengaman
k.piece(4, 0.08).box('plester', [0.0, 21.48, 0.0], [3.6, 0.55, 3.6], None, 0.03, 0.4, MARBLE_LT)
k.piece(4, 0.16).box('plester', [0.0, 22.02, 0.0], [4.1, 0.52, 4.1], None, 0.03, 0.4, MARBLE_LT)
for ang_i in range(4):
    R = rot(0, ang_i * math.pi / 2, 0)
    p = R @ np.array([0.0, 22.58, 1.94])
    k.piece(4, 0.26 + ang_i * 0.03).box('logam', p, [4.0, 0.55, 0.08], R, 0.01, 0.5, IRON_RAIL)

# Pelataran penyangga lidah api + Lidah Api Emas Kemerdekaan yang menjulang & berkilau!
k.piece(4, 0.42).box('plester', [0.0, 22.65, 0.0], [2.1, 0.72, 2.1], None, 0.03, 0.4, MARBLE_MD)
# Sculpted geometric golden flame tiers (meruncing melengkung seperti api emas Monas)
flame_tiers = [
    (1.28, 23.35, 0.72, 0.0),
    (1.48, 24.02, 0.72, 0.32),
    (1.18, 24.68, 0.70, 0.64),
    (0.84, 25.30, 0.66, 0.96),
    (0.52, 25.88, 0.58, 1.28),
    (0.24, 26.38, 0.48, 1.60),
]
for fi, (fw, fy, fh, ang) in enumerate(flame_tiers):
    k.piece(4, 0.50 + fi * 0.06).box('logam', [0.0, fy, 0.0], [fw, fh, fw], rot(0, ang, 0), 0.06, 0.5, GOLD_FLM)
# Inti cahaya hangat api emas + 4 lampu sorot cawan
k.piece(4, 0.88).box('lampu', [0.0, 24.6, 0.0], [0.55, 1.6, 0.55], rot(0, math.pi / 4, 0), 0.04, 0.5)
for ang_i in range(4):
    R = rot(0, ang_i * math.pi / 2, 0)
    p = R @ np.array([0.0, 5.75, 4.75])
    k.piece(4, 0.92 + ang_i * 0.01).box('lampu', p, [0.45, 0.14, 0.25], R, 0.01, 0.5)

# Dummy tiny boxes for unused material slots expected by tower.ts findMesh()
for unused in ('bata', 'kayu', 'ukir', 'ijuk', 'jam'):
    k.piece(4, 0.99).box(unused, [0.0, 0.05, 0.0], [0.02, 0.02, 0.02], None, 0.002, 0.5, GRANITE_D)

# ============ LAPIS 0: GAMBAR RANCANGAN BLUEPRINT GARIS TAJAM MONAS ============
k.kotak_garis([0.0, 0.8, 0.0], [14.8, 1.6, 14.8], 0.06)
k.kotak_garis([0.0, 4.6, 0.0], [10.8, 2.2, 10.8], 0.24)
# 4 rusuk vertikal obelisk yang meruncing ke puncak
for sx in (-1, 1):
    for sz in (-1, 1):
        k.line([[sx * 1.8, 5.65, sz * 1.8], [sx * 1.05, 21.2, sz * 1.05]], 0.44)
for yy in (9.5, 13.5, 17.5, 21.2):
    t = (yy - 5.65) / 15.55
    hw = 1.8 * (1.0 - t * 0.42)
    k.line([[-hw, yy, hw], [hw, yy, hw], [hw, yy, -hw], [-hw, yy, -hw]], 0.52 + t * 0.25, tutup=True)
k.kotak_garis([0.0, 22.0, 0.0], [4.1, 1.1, 4.1], 0.82)
# Garis api puncak
for sx in (-1, 1):
    for sz in (-1, 1):
        k.line([[sx * 0.72, 23.0, sz * 0.72], [0.0, 26.7, 0.0]], 0.90)

k.simpan(KELUAR, ao='tanpa-ao' not in sys.argv, lantai=0.0)
