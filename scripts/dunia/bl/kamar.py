# kamar kerja: ruangan, meja, rak, monitor, bingkai, peta kayu Sumatra. lalu cahayanya dihitung cycles per sumber cahaya
# keluaran di scripts/.out/kamar: statis.{json,bin}, titik.{json,bin}, cahaya-<lapis>.npy (peta) dan benda-lampu.bin (per titik)
# pakai: blender -b --factory-startup --python kamar.py -- [ukuran peta] [contoh] [cpu]
import json, math, os, sys, time
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from kit import Kit, rot, basis, unit

AKAR = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'))
OUT = os.path.join(AKAR, 'scripts/.out/kamar')
arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
UKURAN = int(arg[0]) if arg else 512
CONTOH = int(arg[1]) if len(arg) > 1 else 24
CPU = 'cpu' in arg

XL, XR, ZF, H = -4.95, 2.1, 4.8, 2.85  # dinding belakang di z=0
WZ0, WZ1, WY0, WY1, WT = 0.5, 2.8, 0.8, 2.52, 0.18  # lubang jendela di dinding kanan


def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


NAVY, KREM, PUTIH = lin('#586f8c'), lin('#d8d2c4'), lin('#e9e6de')
HITAM, BIRU = lin('#17191d'), lin('#2563eb')
RATA = {'dinding': (0.8, 0.72, 0.69), 'parket': (0.294, 0.163, 0.075), 'walnut': (0.229, 0.115, 0.056), 'oak': (0.548, 0.348, 0.191), 'karpet': (0.738, 0.662, 0.591), 'kulit': (0.278,) * 3, 'linen': (0.545, 0.512, 0.469)}

S = Kit(7)  # permukaan besar: cahayanya disimpan sebagai gambar
V = Kit(8)  # benda kecil & lengkung: cahayanya disimpan per titik
BOBOT = {}


def s(bobot=1.0):
    p = S.piece(0, 0)
    BOBOT[p.id] = bobot
    return p


def v():
    return V.piece(0, 0)


def bidang(p, bahan, p0, du, dv, ulang=1.0, warna=None, uv=None):
    # persegi dari sudut p0, sisi du & dv. menghadap du x dv
    p0, du, dv = (np.asarray(a, float) for a in (p0, du, dv))
    n = unit(np.cross(du, dv))
    lu, lv = np.linalg.norm(du) * ulang, np.linalg.norm(dv) * ulang
    u0, v0 = np.dot(p0, unit(du)) * ulang, np.dot(p0, unit(dv)) * ulang
    U = [(u0, -v0), (u0 + lu, -v0), (u0 + lu, -v0 - lv), (u0, -v0 - lv)] if uv is None else [(uv[0], uv[3]), (uv[2], uv[3]), (uv[2], uv[1]), (uv[0], uv[1])]
    P = [p0, p0 + du, p0 + du + dv, p0 + dv]
    i = (0, 1, 2, 0, 2, 3)
    return p._add(bahan, [P[a] for a in i], [n] * 6, [U[a] for a in i], warna)


X, Y, Z = np.eye(3)

# ====== ruangan ======
PL = 0.42  # ulang plester per meter
bidang(s(1.15), 'dinding', (XL, 0, 0), X * (XR - XL), Y * H, PL, NAVY)
bidang(s(0.6), 'dinding', (XL, 0, ZF), -Z * ZF, Y * H, PL, NAVY)
bidang(s(0.3), 'dinding', (XR, 0, ZF), -X * (XR - XL), Y * H, PL, KREM)
for z0, z1, y0, y1 in ((0, WZ0, 0, H), (WZ1, ZF, 0, H), (WZ0, WZ1, 0, WY0), (WZ0, WZ1, WY1, H)):
    bidang(s(0.6), 'dinding', (XR, y0, z0), Z * (z1 - z0), Y * (y1 - y0), PL, KREM)
bidang(s(0.4), 'dinding', (XL, H, 0), X * (XR - XL), Z * ZF, PL, PUTIH)
bidang(s(1.0), 'parket', (XL, 0, ZF), X * (XR - XL), -Z * ZF, 0.5)
# tebal dinding di jendela
bidang(s(0.8), 'dinding', (XR, WY1, WZ0), X * WT, Z * (WZ1 - WZ0), PL, KREM)
bidang(s(0.8), 'dinding', (XR, WY0, WZ0), X * WT, Y * (WY1 - WY0), PL, KREM)
bidang(s(0.8), 'dinding', (XR + WT, WY0, WZ1), -X * WT, Y * (WY1 - WY0), PL, KREM)
SERAT = ('serat', 0.85)
s(1.2).box('walnut', (XR + 0.055, WY0 - 0.012, (WZ0 + WZ1) / 2), (0.25, 0.028, WZ1 - WZ0 + 0.1), None, 0.004, SERAT)
# lis kaki dinding
for c, d in (((XL + XR) / 2, 0.045, 0.008), (XR - XL, 0.09, 0.016)), ((XL + 0.008, 0.045, ZF / 2), (0.016, 0.09, ZF)), ((XR - 0.008, 0.045, ZF / 2), (0.016, 0.09, ZF)):
    s(0.7).box('cat', c, d, None, 0.003, 1.0, NAVY if c[0] < 0 else KREM)

# kusen besi hitam berpetak
xk = XR + 0.1
for z in (WZ0 + 0.022, WZ1 - 0.022):
    v().box('logam', (xk, (WY0 + WY1) / 2, z), (0.05, WY1 - WY0, 0.044), None, 0.003, 1.0, HITAM)
for y in (WY0 + 0.024, WY1 - 0.022):
    v().box('logam', (xk, y, (WZ0 + WZ1) / 2), (0.05, 0.044, WZ1 - WZ0), None, 0.003, 1.0, HITAM)
for i in range(1, 4):
    z = WZ0 + (WZ1 - WZ0) * i / 4
    v().box('logam', (xk, (WY0 + WY1) / 2, z), (0.036, WY1 - WY0, 0.045 if i == 2 else 0.024), None, 0.003, 1.0, HITAM)
for i in range(1, 3):
    y = WY0 + (WY1 - WY0) * i / 3
    v().box('logam', (xk, y, (WZ0 + WZ1) / 2), (0.036, 0.022, WZ1 - WZ0), None, 0.003, 1.0, HITAM)
v().box('kuningan', (xk - 0.03, 1.45, WZ0 + (WZ1 - WZ0) / 2 + 0.012), (0.018, 0.12, 0.012), None, 0.004, 1.0)

# tirai tipis berlipat di kedua sisi
v().pipa('logam', [(2.0, 2.67, 0.16), (2.0, 2.67, 3.2)], 0.011, 10, warna=HITAM)
for z0, z1, lipat, sd in ((0.2, 0.58, 7, 1.0), (2.7, 3.16, 8, 2.3)):
    n, m = 90, 16
    a = np.linspace(0, 1, n)[None, :]
    b = np.linspace(0, 1, m)[:, None]
    lebar = 1 - 0.1 * np.sin(b * math.pi * 0.9)
    z = (z0 + z1) / 2 + (a - 0.5) * (z1 - z0) * lebar + 0.01 * np.sin(b * 5 + sd)
    amp = 0.022 + 0.022 * b
    x = 2.0 + amp * np.sin(a * lipat * 2 * math.pi + 0.5 * np.sin(b * 3 + a * 9 + sd)) + 0.012 * np.sin(b * 7 + a * 4)
    y = 2.64 - b * 2.6 + 0 * a
    G = np.stack([x + 0 * b, np.broadcast_to(y, (m, n)), z], -1)
    U = np.stack([np.broadcast_to(a * 5, (m, n)), np.broadcast_to(b * 8, (m, n))], -1)
    v().kisi('linen', G, U, True, False, PUTIH)

# ====== meja kerja ======
MX, MW = 0.98, 1.96
s(2.4).box('walnut', (MX, 0.73, 0.43), (MW, 0.04, 0.8), None, 0.005, SERAT)
for x in (0.055, 1.905):
    for z in (0.075, 0.785):
        s(0.5).box('logam', (x, 0.355, z), (0.038, 0.71, 0.038), None, 0.003, 1.0, HITAM)
    s(0.5).box('logam', (x, 0.019, 0.43), (0.038, 0.038, 0.71), None, 0.003, 1.0, HITAM)
s(0.5).box('logam', (MX, 0.62, 0.07), (1.82, 0.05, 0.025), None, 0.003, 1.0, HITAM)
# laci
s(0.7).box('walnut', (0.31, 0.42, 0.42), (0.44, 0.58, 0.68), None, 0.003, SERAT)
for i in range(3):
    y = 0.61 - i * 0.19
    s(1.1).box('walnut', (0.31, y, 0.768), (0.425, 0.18, 0.018), None, 0.003, ('serat', 0.85))
    v().putar('kuningan', (0.31, y, 0.777), [(0.0, 0.022), (0.009, 0.0215), (0.012, 0.018), (0.012, 0.014), (0.005, 0.010), (0.005, 0.0)], 14, R=rot(math.pi / 2))
# alas meja kulit
s(2.2).box('kulit', (0.93, 0.7515, 0.61), (0.88, 0.004, 0.36), None, 0.0015, 2.2, lin('#5a6f92'))

# ====== monitor ======
SX, SY, SZ, SW, SH = 0.86, 1.185, 0.3, 0.7096, 0.3992
s(1.0).box('plastik', (SX, SY, SZ - 0.0135), (SW + 0.016, SH + 0.018, 0.026), None, 0.005, 1.0, HITAM)
s(0.8).box('plastik', (SX, SY - 0.02, SZ - 0.034), (0.34, 0.24, 0.03), None, 0.01, 1.0, HITAM)
s(0.8).box('logam', (SX, 0.96, SZ - 0.062), (0.055, 0.41, 0.022), None, 0.006, 1.0, lin('#2a2d33'))
s(1.4).box('logam', (SX, 0.756, SZ - 0.045), (0.27, 0.011, 0.2), None, 0.004, 1.0, lin('#2a2d33'))
bidang(v(), 'layar', (SX - SW / 2, SY - SH / 2, SZ + 0.0003), X * SW, Y * SH, uv=(0, 0, 1, 1))
# kabel turun ke belakang meja
t = np.linspace(0, 1, 14)
v().pipa('plastik', np.stack([SX + 0.05 * np.sin(t * 5), 1.08 - 0.72 * t ** 0.8, SZ - 0.06 - 0.17 * np.sin(np.minimum(t * 2.2, 1) * math.pi / 2)], 1), 0.0035, 6, warna=HITAM)

# ====== papan ketik, tetikus, cangkir, HP ======
R = rot(math.radians(3.5))
KX, KY, KZ = 0.84, 0.762, 0.615
v().box('plastik', (KX, KY, KZ), (0.322, 0.017, 0.128), R, 0.005, 1.0, lin('#1b1f27'))
baris = [[1] * 13 + [2], [1.5] + [1] * 12 + [1.5], [1.75] + [1] * 11 + [2.25], [2.25] + [1] * 10 + [2.75], [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25]]
u = 0.0206
for r, bar in enumerate(baris):
    x = -7.5 * u
    for i, w in enumerate(bar):
        c = np.array([x + w * u / 2, 0.0125, (r - 2) * u * 1.0 + 0.001]) @ R.T + np.array([KX, KY, KZ])
        khusus = w != 1 and w < 6
        warna = lin('#2563eb') if (r == 2 and i == len(bar) - 1) else (lin('#262d3b') if khusus else lin('#49546a'))
        v().box('tuts', c, (w * u - 0.0035, 0.0085, u - 0.0035), R, 0.0022, 1.0, warna)
        x += w * u
# tetikus: setengah telur pipih
a, b = np.meshgrid(np.linspace(0, 2 * math.pi, 29), np.linspace(0, math.pi / 2, 10))
sup = lambda q, e: np.sign(q) * np.abs(q) ** e
G = np.stack([0.031 * sup(np.cos(a), 0.8) * np.cos(b) ** 0.55, 0.034 * np.sin(b) ** 0.8 * (1 - 0.18 * sup(np.sin(a), 1) * np.cos(b)), 0.053 * sup(np.sin(a), 0.85) * np.cos(b) ** 0.55], -1)
v().kisi('plastik', G + np.array([1.12, 0.7535, 0.62]), np.stack([a, b], -1), True, True, lin('#d9dde3'))
# cangkir keramik + kopi
CX, CZ = 0.6, 0.36
v().putar('keramik', (CX, 0.75, CZ), [(0.0, 0.002), (0.027, 0.002), (0.030, 0.0), (0.034, 0.004), (0.0395, 0.02), (0.0415, 0.05), (0.0415, 0.088), (0.0405, 0.0905), (0.039, 0.088), (0.0385, 0.05), (0.036, 0.02), (0.0, 0.012)], 36, lin('#2f4a7d'))
w = np.linspace(-0.5, 0.5, 13) * math.pi
v().pipa('keramik', np.stack([CX - 0.038 - 0.027 * np.cos(w), 0.75 + 0.048 + 0.027 * np.sin(w), CZ + 0 * w + 0.012 * np.cos(w)], 1), 0.0048, 10, warna=lin('#2f4a7d'))
bidang(v(), 'kopi', (CX - 0.0385, 0.75 + 0.078, CZ + 0.0385), X * 0.077, -Z * 0.077, uv=(0, 0, 1, 1), warna=lin('#2a140a'))
# HP di dudukan
RH = rot(math.radians(-16), math.radians(-14))
PH = np.array([0.215, 0.75 + 0.088, 0.47])
v().box('plastik', PH, (0.0735, 0.152, 0.0082), RH, 0.0035, 1.0, HITAM)
q = np.array([-0.0345, -0.0735, 0.0043]) @ RH.T + PH
bidang(v(), 'layar-hp', q, (X * 0.069) @ RH.T, (Y * 0.147) @ RH.T, uv=(0, 0, 1, 1))
v().box('kayu-hp', PH + np.array([0, -0.077, 0.004]) @ RH.T, (0.09, 0.02, 0.05), rot(0, math.radians(-14)), 0.004, 1.0, lin('#6b4a30'))
v().box('kayu-hp', PH + np.array([0, -0.03, -0.018]) @ RH.T, (0.055, 0.1, 0.012), RH, 0.004, 1.0, lin('#6b4a30'))

# ====== rak di atas meja + lampu strip tersembunyi ======
s(1.6).box('walnut', (0.95, 1.78, 0.125), (1.76, 0.032, 0.25), None, 0.004, SERAT)
v().box('led', (0.95, 1.7612, 0.2), (1.6, 0.005, 0.008), None, 0.001, 1.0)
r = S.r
x = 0.79
for i, (tb, tg, w) in enumerate(((0.03, 0.2, '#1f3a63'), (0.022, 0.178, '#d9d2c2'), (0.034, 0.19, '#3c5a55'))):
    M_ = rot(0, 0, -0.16 if i == 2 else 0)
    c = np.array([x + tb / 2 + (0.018 if i == 2 else 0), 1.796 + tg / 2, 0.125])
    s(1.0).box('cat', c, (tb, tg, 0.14), M_, 0.003, 1.0, lin(w))
    x += tb + 0.0015
# tumpukan buku mendatar
y = 1.796
for tb, w, dx, ry in ((0.03, '#7b3f2c', 0.0, 0.05), (0.024, '#d8d0bd', 0.004, -0.09), (0.028, '#27405f', -0.004, 0.13)):
    s(1.0).box('cat', (1.305 + dx, y + tb / 2, 0.12), (0.15, tb, 0.2), rot(0, ry), 0.003, 1.0, lin(w))
    y += tb

# ====== bufet rendah di bawah foto ======
BX = -1.5
s(1.0).box('walnut', (BX, 0.345, 0.25), (1.3, 0.43, 0.46), None, 0.004, SERAT)
for i in (-1, 0, 1):
    s(1.0).box('walnut', (BX + i * 0.426, 0.345, 0.486), (0.418, 0.4, 0.016), None, 0.003, ('serat', 0.85))
    v().putar('kuningan', (BX + i * 0.426 + (0.17 if i < 1 else -0.17), 0.43, 0.494), [(0.0, 0.02), (0.008, 0.0195), (0.0105, 0.016), (0.0105, 0.013), (0.0045, 0.009), (0.0045, 0.0)], 14, R=rot(math.pi / 2))
for x in (BX - 0.57, BX + 0.57):
    for z in (0.07, 0.42):
        v().pipa('logam', [(x, 0.0, z), (x, 0.14, z)], [0.009, 0.014], 10, warna=HITAM)
# pot kecil
v().putar('keramik', (-1.95, 0.56, 0.24), [(0.0, 0.0), (0.052, 0.0), (0.056, 0.006), (0.07, 0.15), (0.071, 0.156), (0.066, 0.156), (0.062, 0.135), (0.0, 0.135)], 32, lin('#dfe2e4'))
v().putar('tanah', (-1.95, 0.56, 0.24), [(0.063, 0.14), (0.03, 0.147), (0.0, 0.149)], 20, lin('#2c1d14'))
# tanah di keranjang pohon
v().putar('tanah', (1.6, 0.21, 2.98), [(0.2, 0.0), (0.1, 0.03), (0.0, 0.045)], 20, lin('#2c1d14'))

# ====== bingkai: sertifikat & foto ======
def bingkai(cx, cy, w, h, paspartu, uv, bahan='walnut'):
    W_, H_, t_ = w + 2 * paspartu, h + 2 * paspartu, 0.02
    for sx in (-1, 1):
        s(1.4).box(bahan, (cx + sx * (W_ / 2 + t_ / 2), cy, 0.014), (t_, H_ + 2 * t_, 0.028), None, 0.002, ('serat', 2.0))
        s(1.4).box(bahan, (cx, cy + sx * (H_ / 2 + t_ / 2), 0.014), (W_, t_, 0.028), None, 0.002, ('serat', 2.0))
    bidang(s(1.5), 'cat', (cx - W_ / 2, cy - H_ / 2, 0.010), X * W_, Y * H_, 1.0, PUTIH)
    bidang(s(1.5), 'foto', (cx - w / 2, cy - h / 2, 0.0108), X * w, Y * h, uv=uv)

bingkai(-1.205, 1.6, 0.64, 0.4545, 0.055, (0, 0, 1, 1))
bingkai(-1.95, 1.6, 0.38, 0.456, 0.045, (2, 0, 3, 1))

# ====== peta kayu Sumatra ======
PX, PY, PW, PH_ = -4.02, 1.56, 1.32, 1.3914
s(1.5).box('oak', (PX, PY, 0.009), (PW + 0.03, PH_ + 0.03, 0.018), None, 0.002, ('serat', 0.7), lin('#3d5f95'))
for sx in (-1, 1):
    s(1.4).box('walnut', (PX + sx * (PW / 2 + 0.026), PY, 0.02), (0.024, PH_ + 0.076, 0.04), None, 0.002, ('serat', 1.5))
    s(1.4).box('walnut', (PX, PY + sx * (PH_ / 2 + 0.026), 0.02), (PW + 0.028, 0.024, 0.04), None, 0.002, ('serat', 1.5))

def lapisan_peta():
    j = json.load(open(os.path.join(AKAR, 'scripts/.out/peta/lapis.json')))
    out = []
    for i, L in enumerate(j['lapis']):
        cu = bpy.data.curves.new('peta%d' % i, 'CURVE')
        cu.dimensions = '2D'
        cu.fill_mode = 'FRONT'
        cu.extrude = 0.0028
        for g in L['garis']:
            sp = cu.splines.new('POLY')
            sp.points.add(len(g) - 1)
            sp.points.foreach_set('co', np.array([(PX + (a - 0.5) * PW, PY + (0.5 - b) * PH_, 0, 1) for a, b in g], np.float32).ravel())
            sp.use_cyclic_u = True
        ob = bpy.data.objects.new('peta%d' % i, cu)
        bpy.context.scene.collection.objects.link(ob)
        ob.location.z = 0.018 + 0.0032 + i * 0.0052
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        me.calc_loop_triangles()
        n = len(me.vertices)
        P = np.zeros(n * 3, np.float32)
        me.vertices.foreach_get('co', P)
        P = P.reshape(-1, 3) + np.array([0, 0, ob.location.z], np.float32)
        T = np.zeros(len(me.loop_triangles) * 3, np.int32)
        me.loop_triangles.foreach_get('vertices', T)
        T = T.reshape(-1, 3)
        p = P[T]
        fn = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
        lu = np.linalg.norm(fn, axis=1)
        ok = (lu > 1e-11) & ~((fn[:, 2] / np.maximum(lu, 1e-12) < -0.5))
        p, fn = p[ok], unit(fn[ok])
        warna = lin(L['warna'])
        pc = v()
        pc._add('oak', p.reshape(-1, 3), np.repeat(fn, 3, 0), (p[..., :2] * np.array([0.75, 0.75]) + [i * 0.37, i * 0.21]).reshape(-1, 2), warna)
        out.append(len(p))
        bpy.data.objects.remove(ob)
    print('KAMAR peta', out)
    return j['titik']

TITIK = lapisan_peta()
def di_peta(n, z=0.05):
    a, b = TITIK[n]
    return np.array([PX + (a - 0.5) * PW, PY + (0.5 - b) * PH_, z])

# paku kuningan di Solok & Depok, paku kecil di tempat-tempat ikonik
def paku(c, j, bahan='kuningan', warna=None):
    v().putar(bahan, np.asarray(c, float) - [0, 0, 0.0], [(0.0, j * 1.05), (j * 0.6, j * 0.9), (j, j * 0.35), (j, 0.0), (j * 0.62, -j * 0.35), (j * 0.2, -j * 0.4), (j * 0.2, -0.03)], 16, warna, rot(math.pi / 2))

for n in ('solok', 'depok'):
    paku(di_peta(n, 0.056), 0.0095)
# foto polaroid di kanan peta, tersambung benang ke tempatnya
FOTO = [('jam', 'bukittinggi', -3.07, 2.28, 3), ('ngarai', 'bukittinggi', -2.745, 2.29, -2), ('pagaruyung', 'pagaruyung', -2.42, 2.27, 2.5), ('singkarak', 'singkarak', -2.915, 1.855, -3), ('masjid', 'solok', -2.58, 1.85, 3)]
POLA = []
for i, (n, asal, x, y, g) in enumerate(FOTO):
    Rz = rot(0, 0, math.radians(g))
    w, h = 0.3, 0.362
    c = np.array([x, y - h / 2 + 0.012, 0.0045 + 0.001 * (i % 2)])
    p = s(1.6)
    p.box('kertas', c, (w, h, 0.0012), Rz, 0.0003, 1.0, lin('#f1efe8'))
    q = np.array([-0.13, -0.095, 0.0008]) @ Rz.T + c
    bidang(s(1.8), 'foto', q, (X * 0.26) @ Rz.T, (Y * 0.26) @ Rz.T, uv=(4 + 2 * i, 0, 5 + 2 * i, 1))
    # tulisan di pinggir bawah
    q = np.array([-0.136, -0.17, 0.0008]) @ Rz.T + c
    bidang(s(1.2), 'foto', q, (X * 0.272) @ Rz.T, (Y * 0.0646) @ Rz.T, uv=(14 + 2 * i, 0, 15 + 2 * i, 1))
    pk = np.array([x, y, 0.017])
    paku(pk, 0.0075)
    A = di_peta(asal, 0.052) + np.array([0.0, 0.0, 0.0])
    if asal != 'solok':
        paku(A, 0.0042)
    # benang: di atas peta, turun di tepi bingkainya, lalu lewat di belakang foto lain
    t = np.linspace(0, 1, 40)
    g_ = A[None] * (1 - t[:, None]) + pk[None] * t[:, None]
    g_[:, 1] -= 0.018 * np.sin(t * math.pi)
    g_[:, 2] = np.where(g_[:, 0] < PX + PW / 2 + 0.045, 0.053, np.maximum(0.0028, 0.053 - (g_[:, 0] - (PX + PW / 2 + 0.045)) * 0.8))
    g_[-1, 2] = 0.006
    v().pipa('benang', g_, 0.0009, 5, warna=lin('#b4443a'))
# garis perjalanan Solok -> Depok
A, B = di_peta('solok', 0.055), di_peta('depok', 0.055)
t = np.linspace(0, 1, 24)
g_ = A[None] * (1 - t[:, None]) + B[None] * t[:, None]
g_[:, 0] += 0.05 * np.sin(t * math.pi)
g_[:, 1] += 0.05 * np.sin(t * math.pi)
v().pipa('rute', g_, 0.0021, 7)

# ====== karpet ======
s(1.0).box('karpet', (0.15, 0.008, 2.2), (2.5, 0.016, 1.7), None, 0.006, 1.35, lin('#e8e2d8'))

# ====== gabung ======
def satukan(kit):
    keys = list(kit.data)
    tot = {m: [np.concatenate(x) for x in zip(*kit.data[m])] for m in keys}
    P = np.concatenate([tot[m][0] for m in keys])
    N = np.concatenate([tot[m][1] for m in keys])
    U = np.concatenate([tot[m][2] for m in keys])
    C = np.concatenate([tot[m][3] for m in keys])
    K = np.concatenate([tot[m][4] for m in keys])
    B = np.concatenate([np.full(len(tot[m][0]), i, np.int32) for i, m in enumerate(keys)])
    AL = C * np.concatenate([np.broadcast_to(np.array(RATA.get(m, (1, 1, 1)), np.float32), (len(tot[m][0]), 3)) for m in keys])
    return keys, P, N, U, C, K, B, AL


sk, sP, sN, sU, sC, sK, sB, sA = satukan(S)
vk, vP, vN, vU, vC, vK, vB, vA = satukan(V)
print('KAMAR statis', len(sP) // 3, 'segitiga; titik', len(vP) // 3)

# perabot dari kamar-benda.mjs
kep = json.load(open(os.path.join(OUT, 'benda.json')))
raw = np.fromfile(os.path.join(OUT, 'benda.bin'), np.uint8)
o, BP, BN, BA, BM = 0, [], [], [], []
bohlam = None
for b in kep:
    n, m = b['titik'], b['sudut']
    P = raw[o:o + n * 12].view(np.float32).reshape(-1, 3); o += n * 12
    N = raw[o:o + n * 12].view(np.float32).reshape(-1, 3); o += n * 12
    I = raw[o:o + m * 4].view(np.uint32); o += m * 4
    C = np.broadcast_to(np.array(b['warna'], np.float32), (n, 3))
    if b['berwarna']:
        C = raw[o:o + n * 12].view(np.float32).reshape(-1, 3); o += n * 12
    if b['bahan'].endswith('arm_01_light'):
        bohlam = (P.min(0) + P.max(0)) / 2
    BP.append(P[I]); BN.append(N[I]); BA.append(C[I])
    BM.append(not (b['tembus'] or b['bahan'].endswith('arm_01_light')))
print('KAMAR bohlam', bohlam)


def mesh(nama, P, N, A, las=None):
    n = len(P)
    if las is not None:
        kunci = np.concatenate([np.round(P * 20000).astype(np.int64), las[:, None].astype(np.int64)], 1)
        _, first, inv = np.unique(kunci, axis=0, return_index=True, return_inverse=True)
        VP, idx = P[first], inv.reshape(-1).astype(np.int32)
    else:
        VP, idx = P, np.arange(n, dtype=np.int32)
    me = bpy.data.meshes.new(nama)
    me.vertices.add(len(VP))
    me.vertices.foreach_set('co', VP.astype(np.float32).ravel())
    me.loops.add(n)
    me.loops.foreach_set('vertex_index', idx)
    me.polygons.add(n // 3)
    me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.ones(n // 3, bool))
    me.normals_split_custom_set(N.tolist())
    ca = me.color_attributes.new('albedo', 'FLOAT_COLOR', 'CORNER')
    ca.data.foreach_set('color', np.concatenate([np.clip(A, 0, 0.92), np.ones((n, 1))], 1).astype(np.float32).ravel())
    ob = bpy.data.objects.new(nama, me)
    sc.collection.objects.link(ob)
    return ob


sc = bpy.context.scene
for o_ in list(sc.objects):
    bpy.data.objects.remove(o_)
sc.render.engine = 'CYCLES'
sc.cycles.samples = CONTOH
sc.cycles.use_adaptive_sampling = False
sc.cycles.max_bounces = 10
sc.cycles.diffuse_bounces = 8
sc.cycles.sample_clamp_indirect = 6
sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
sc.world = bpy.data.worlds.new('w')
sc.world.use_nodes = True
for nd in sc.world.node_tree.nodes:
    if nd.type == 'BACKGROUND':
        nd.inputs['Strength'].default_value = 0
sc.cycles.device = 'CPU'
if not CPU:
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'OPTIX'
        pr.get_devices()
        for d in pr.devices:
            d.use = d.type == 'OPTIX'
        sc.cycles.device = 'GPU'
    except Exception as e:
        print('tanpa gpu', e)

mt = bpy.data.materials.new('semua')
mt.use_nodes = True
nt = mt.node_tree
nt.nodes.clear()
dif, keluar, atr = nt.nodes.new('ShaderNodeBsdfDiffuse'), nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeVertexColor')
atr.layer_name = 'albedo'
nt.links.new(atr.outputs['Color'], dif.inputs['Color'])
nt.links.new(dif.outputs['BSDF'], keluar.inputs['Surface'])
gbr = nt.nodes.new('ShaderNodeTexImage')
nt.nodes.active = gbr

obS = mesh('statis', sP, sN, sA, sK)
# benda berlampu sendiri (layar, lampu strip) tidak ikut menghalangi cahaya
padat = ~np.isin(vB, [vk.index(m) for m in ('layar', 'led', 'layar-hp')])
tP = np.concatenate([vP] + BP)
tN = np.concatenate([vN] + BN)
tA = np.concatenate([vA] + BA)
tM = np.concatenate([padat] + [np.full(len(p), m) for p, m in zip(BP, BM)])
obV = mesh('titik', tP[tM] + tN[tM] * 0.0004, tN[tM], tA[tM])
for ob in (obS, obV):
    ob.data.materials.append(mt)

# ====== uv peta cahaya ======
t0 = time.time()
me = obS.data
uvl = me.uv_layers.new(name='lm')
me.uv_layers.active = uvl
bpy.context.view_layer.objects.active = obS
obS.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode='OBJECT')
nl = len(me.loops)
UV = np.zeros(nl * 2, np.float32)
me.uv_layers['lm'].data.foreach_get('uv', UV)
UV = UV.reshape(-1, 2)
VI = np.zeros(nl, np.int32)
me.loops.foreach_get('vertex_index', VI)
kunci = np.concatenate([VI[:, None].astype(np.int64), np.round(UV * 65536).astype(np.int64)], 1)
_, inv = np.unique(kunci, axis=0, return_inverse=True)
inv = inv.reshape(-1)
par = np.arange(inv.max() + 1)
def cari(a):
    while par[a] != a:
        par[a] = par[par[a]]
        a = par[a]
    return a
for f in range(nl // 3):
    a, b, c = cari(inv[f * 3]), cari(inv[f * 3 + 1]), cari(inv[f * 3 + 2])
    par[b] = a
    par[cari(c)] = a
pulau = np.array([cari(inv[f * 3]) for f in range(nl // 3)])
fn = np.cross(sP[1::3] - sP[0::3], sP[2::3] - sP[0::3]).astype(np.float64)
ids, pl = np.unique(pulau, return_inverse=True)
bob = np.array([BOBOT[k] for k in sK[0::3]])
for i in range(len(ids)):
    m = pl == i
    n = fn[m].sum(0)
    n /= np.linalg.norm(n) + 1e-12
    w = bob[m][0]
    besar = np.linalg.norm(fn[m], axis=1).sum() / 2 > 3
    # sisi yang tidak pernah terlihat kamera cukup kecil saja
    if not besar:
        if n[1] < -0.7:
            w *= 0.35
        if n[2] < -0.7:
            w *= 0.25
    q = np.repeat(m, 3)
    UV[q] *= w
me.uv_layers['lm'].data.foreach_set('uv', UV.ravel())
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.select_all(action='SELECT')
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=0.0016, shape_method='AABB')
bpy.ops.object.mode_set(mode='OBJECT')
me.uv_layers['lm'].data.foreach_get('uv', UV.reshape(-1))
UV = UV.reshape(-1, 2)
d1, d2 = UV[1::3] - UV[0::3], UV[2::3] - UV[0::3]
print('KAMAR uv', len(ids), 'pulau, terisi %.2f' % (np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum() / 2), 'kepadatan %.0f px/m' % (UKURAN * math.sqrt((np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]) / 2).sum() / (np.linalg.norm(fn, axis=1) / 2 * 1).sum())), 'waktu %.1f' % (time.time() - t0))

# ====== lampu ======
def lampu(nama, tipe, p, daya, **k):
    d = bpy.data.lights.new(nama, tipe)
    d.energy = daya
    for a, b in k.items():
        if a not in ('putar',):
            setattr(d, a, b)
    ob = bpy.data.objects.new(nama, d)
    ob.location = p
    if 'putar' in k:
        ob.rotation_mode = 'QUATERNION' if len(k['putar']) == 4 else 'XYZ'
        if len(k['putar']) == 4:
            ob.rotation_quaternion = k['putar']
        else:
            ob.rotation_euler = k['putar']
    sc.collection.objects.link(ob)
    ob.hide_render = True
    return ob


from mathutils import Vector
def arah(az, el):
    a, e = math.radians(az), math.radians(el)
    return Vector((math.cos(e) * math.cos(a), math.sin(e), math.cos(e) * math.sin(a)))


tj = (WZ0 + WZ1) / 2, (WY0 + WY1) / 2
LAMPU = {
    'lampu': [
        lampu('bohlam', 'POINT', bohlam, 9, shadow_soft_size=0.022),
        lampu('strip', 'AREA', (0.95, 1.757, 0.2), 3.2, shape='RECTANGLE', size=1.6, size_y=0.01, putar=(math.radians(-90 + 25), 0, 0)),
        lampu('belakang-rak', 'AREA', (0.95, 1.802, 0.014), 2.2, shape='RECTANGLE', size=1.68, size_y=0.012, putar=(math.radians(90), 0, 0)),
        lampu('lentera', 'POINT', (-1.07, 0.72, 0.24), 0.75, shadow_soft_size=0.02),
    ],
    'layar': [
        lampu('layar', 'AREA', (SX, SY, SZ + 0.004), 8, shape='RECTANGLE', size=SW, size_y=SH, putar=(math.pi, 0, 0)),
        # pendar di dinding belakang monitor, warnanya ikut isi layar
        lampu('pendar', 'AREA', (SX, SY + 0.01, SZ - 0.082), 3.4, shape='RECTANGLE', size=0.52, size_y=0.27),
    ],
    'malam': [
        lampu('langit', 'AREA', (XR + 0.24, tj[1], tj[0]), 26, shape='RECTANGLE', size=WZ1 - WZ0 + 0.3, size_y=WY1 - WY0 + 0.3, putar=(0, math.pi / 2, 0), color=(0.3, 0.5, 1.0)),
    ],
    # sinar langsung bulan & matahari digambar di web (bayangannya bergerak), di sini hanya pantulannya
    'bulan': [lampu('bulan', 'SUN', (5, 5, 5), 2.4, angle=math.radians(1), putar=arah(38, 19).to_track_quat('Z', 'Y'), color=(0.4, 0.6, 1.0))],
    'langit': [lampu('fajar', 'AREA', (XR + 0.24, tj[1], tj[0]), 60, shape='RECTANGLE', size=WZ1 - WZ0 + 0.3, size_y=WY1 - WY0 + 0.3, putar=(0, math.pi / 2, 0), color=(1.0, 0.86, 0.78))],
    'surya': [lampu('surya', 'SUN', (5, 5, 5), 10, angle=math.radians(0.6), putar=arah(22, 5.5).to_track_quat('Z', 'Y'), color=(1.0, 0.62, 0.32))],
}
semua_lampu = [x for l in LAMPU.values() for x in l]

# simpan bentuk dulu, supaya halaman uji bisa jalan sambil cahaya dihitung
def simpan(nama, keys, B, kolom):
    urut = np.argsort(B, kind='stable')
    with open(os.path.join(OUT, nama + '.bin'), 'wb') as f:
        for a in kolom:
            f.write(np.asarray(a[urut], '<f4').tobytes())
    json.dump({'mesh': [{'nama': m, 'sudut': int((B == i).sum())} for i, m in enumerate(keys)], 'ukuran': UKURAN, 'polaroid': [f[0] for f in FOTO],
               'ruang': {'xl': XL, 'xr': XR, 'zf': ZF, 'h': H, 'jendela': [WZ0, WZ1, WY0, WY1]}, 'titik': {'bohlam': [float(q) for q in bohlam], 'solok': di_peta('solok').tolist(), 'depok': di_peta('depok').tolist(), 'layar': [SX, SY, SZ, SW, SH], 'hp': PH.tolist()}}, open(os.path.join(OUT, nama + '.json'), 'w'))

simpan('statis', sk, sB, [sP, sN, sU, np.stack([UV[:, 0], 1 - UV[:, 1]], 1), sC])
simpan('titik', vk, vB, [vP, vN, vU, vC])

if 'bentuk' in arg:
    sys.exit(0)

def bakar(lapis, ob, sasaran, langsung):
    for l in semua_lampu:
        l.hide_render = l not in LAMPU[lapis]
    for a in (obS, obV):
        a.select_set(a is ob)
    bpy.context.view_layer.objects.active = ob
    pf = {'INDIRECT'} | ({'DIRECT'} if langsung else set())
    t = time.time()
    sc.cycles.samples = CONTOH if ob is obS else max(256, CONTOH * 4)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=pf, target=sasaran, margin=6, margin_type='EXTEND', use_clear=True, uv_layer='lm' if ob is obS else '')
    print('KAMAR bakar', lapis, ob.name, '%.1f detik' % (time.time() - t), flush=True)


ca = obV.data.color_attributes.new('cahaya', 'FLOAT_COLOR', 'CORNER')
hasil = np.zeros((len(tP), len(LAMPU), 3), np.float32)
for i, lapis in enumerate(LAMPU):
    langsung = lapis not in ('surya', 'bulan')
    img = bpy.data.images.new(lapis, UKURAN, UKURAN, float_buffer=True, alpha=True)
    img.colorspace_settings.name = 'Non-Color'
    gbr.image = img
    bakar(lapis, obS, 'IMAGE_TEXTURES', langsung)
    px = np.zeros(UKURAN * UKURAN * 4, np.float32)
    img.pixels.foreach_get(px)
    np.save(os.path.join(OUT, 'cahaya-%s.npy' % lapis), px.reshape(UKURAN, UKURAN, 4)[::-1].astype(np.float16))
    bpy.data.images.remove(img)
    obV.data.color_attributes.active_color = obV.data.color_attributes['cahaya']
    bakar(lapis, obV, 'VERTEX_COLORS', langsung)
    c = np.zeros(int(tM.sum()) * 4, np.float32)
    obV.data.color_attributes['cahaya'].data.foreach_get('color', c)
    hasil[tM, i] = c.reshape(-1, 4)[:, :3]
np.save(os.path.join(OUT, 'titik-lampu.npy'), hasil)
json.dump({'lapis': list(LAMPU), 'sudut_v': len(vP)}, open(os.path.join(OUT, 'lampu.json'), 'w'))
print('KAMAR selesai')
