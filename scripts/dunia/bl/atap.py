# atap bagonjong: pelana melengkung dengan ujung meruncing seperti tanduk kerbau
import math

import numpy as np
from kit import basis, rot, unit

k = r = None
HITAM, KUNING, KAYU = (0.055, 0.035, 0.028), (0.62, 0.36, 0.08), (0.62, 0.44, 0.33)


def pakai(kit):
    global k, r
    k, r = kit, kit.r


class Atap:
    def __init__(s, Lr, Le, W, ym, yt, em, ee, c=(0, 0, 0), putar=0.0, p=2.5):
        s.Lr, s.Le, s.W, s.ym, s.yt, s.em, s.ee, s.p = Lr, Le, W, ym, yt, em, ee, p
        s.c, s.R = np.array(c, float), rot(0, putar, 0)

    def lokal(s, t, q, sisi):
        at = abs(t)
        xr, yr = s.Lr / 2 * t, s.ym + (s.yt - s.ym) * at ** s.p
        xe, ye = s.Le / 2 * t, s.em + (s.ee - s.em) * at ** 2.4
        a = max(0.0, 1 - q)
        kk = at ** 6
        x = xe + (xr - xe) * a ** (1 + 1.7 * kk)
        y = ye + (yr - ye) * a ** (1.13 + 0.8 * kk)
        return np.array([x, y, sisi * s.W * q])

    def titik(s, t, q, sisi, naik=0.0):
        p = s.lokal(t, q, sisi)
        if naik:
            d = 0.01
            a = s.lokal(t, min(1, q + d), sisi) - s.lokal(t, max(0, q - d), sisi)
            b = s.lokal(min(1, t + d), q, sisi) - s.lokal(max(-1, t - d), q, sisi)
            n = unit(np.cross(a, b)) * sisi
            if n[1] < 0:
                n = -n
            p = p + n * naik
        return s.R @ p + s.c


def ijuk(at, M, T, u0, u1, t0=-1.0, t1=1.0, q0=0.0):
    # kulit atap: jalur ijuk bertumpuk dari bawah ke atas, tiap jalur dibagi beberapa keping
    for sisi in (-1, 1):
        for m in range(M):
            qa, qb = q0 + (1 - q0) * m / M, q0 + (1 - q0) * (m + 1) / M
            for i in range(T):
                ta, tb = t0 + (t1 - t0) * i / T, t0 + (t1 - t0) * (i + 1) / T
                ta, tb = max(-1, ta - 0.006), min(1, tb + 0.006)
                n = 5
                goyah = r.uniform(-0.02, 0.02)
                atas, bawah, bibir = [], [], []
                U1, U2 = [], []
                for j in range(n + 1):
                    t = ta + (tb - ta) * j / n
                    atas.append(at.titik(t, max(0, qa - 0.035), sisi, 0.075))
                    tb_ = 0.2 + goyah + r.uniform(-0.012, 0.012)
                    q_ = min(1, qb + (0.012 if m == M - 1 else 0.0) + r.uniform(-0.004, 0.004))
                    bawah.append(at.titik(t, q_, sisi, tb_))
                    bibir.append(at.titik(t, q_, sisi, -0.03 if m < M - 1 else -0.16))
                    pj = at.Lr / 2 * t / 1.7
                    U1.append((pj, m * 0.31))
                    U2.append((pj, m * 0.31 + (np.linalg.norm(bawah[-1] - atas[-1])) / 1.7))
                tengah = [(a + b) / 2 + np.array([0, 0.012, 0]) for a, b in zip(atas, bawah)]
                Um = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(U1, U2)]
                w = 0.75 + 0.35 * r.random()
                urut = u0 + (u1 - u0) * ((M - 1 - m) / M * 0.85 + 0.15 * abs(ta + tb) / 2)
                pc = k.piece(3, urut)
                pc.kisi('ijuk', [atas, tengah, bawah], [U1, Um, U2], True, sisi < 0, (w, w * 0.98, w * 0.95))
                pc.kisi('ijuk', [bawah, bibir], [U2, [(a[0], a[1] + 0.14) for a in U2]], False, sisi < 0, (w * 0.8, w * 0.76, w * 0.7))
        # sisi bawah atap (terlihat dari bawah tritisan)
        for i in range(T):
            ta, tb = max(-1, t0 + (t1 - t0) * i / T - 0.012), min(1, t0 + (t1 - t0) * (i + 1) / T + 0.012)
            G = [[at.titik(ta + (tb - ta) * j / 3, q0 + (1 - q0) * m / 5, sisi, -0.12) for j in range(4)] for m in range(6)]
            UV = [[(m * 0.6, (i * 3 + j) * 0.18) for j in range(4)] for m in range(6)]
            k.piece(3, u0 + 0.02 * i / T).kisi('kayu', G, UV, True, sisi > 0, (0.7, 0.5, 0.38))


def tepi(at, u, t=1.0, lap=3):
    # pinggiran tebal di ujung atap: gulungan ijuk dari sudut tritisan naik ke puncak lalu menjadi gonjong
    for sisi in (-1, 1):
        g = [at.titik(t, q, sisi, 0.02) for q in np.linspace(1.0, 0.03, 16)]
        k.piece(lap, u).pipa('ijuk', g, np.linspace(0.17, 0.19, 16), 8, (0.5, 0.6), warna=(0.72, 0.7, 0.66))


def gonjong(at, u, t=1.0, pj=2.5, jr=0.24):
    p = at.titik(t, 0, 1, 0.05)
    a = unit(at.titik(t, 0, 1) - at.titik(t * 0.985, 0, 1))
    pts, d = [p - a * 0.5], a.copy()
    atas = np.array([0, 1.0, 0])
    for i in range(14):
        pts.append(pts[-1] + d * (pj + 0.5) / 14)
        d = unit(d + atas * 0.055)
    n = 10
    pc = k.piece(3, u)
    pc.pipa('ijuk', pts[:n], np.linspace(jr, jr * 0.42, n), 10, (1, 0.6), warna=(0.8, 0.78, 0.74))
    # selubung logam & bola di ujung
    pc = k.piece(3, min(0.995, u + 0.02))
    pc.pipa('logam', pts[n - 2:], np.linspace(jr * 0.5, 0.03, 15 - n + 2), 10)
    for i, f in ((2, 1.5), (5, 1.35), (8, 1.3)):
        rr = jr * (1 - 0.06 * i) * 1.04
        q = pts[i]
        dd = unit(pts[i + 1] - pts[i - 1])
        pc.pipa('logam', [q - dd * 0.05, q + dd * 0.05], rr + 0.012, 12)
    R = basis(d) @ rot(math.pi / 2, 0, 0)
    q = pts[-1]
    for rad, h in ((0.085, 0.0), (0.062, 0.16), (0.042, 0.28)):
        pc.putar('logam', q + d * h, [(rad * math.sin(math.pi * i / 8), -rad * math.cos(math.pi * i / 8)) for i in range(9)], 12, R=R)
    pc.pipa('logam', [q, q + d * 0.75], [0.02, 0.002], 8)


def bubung(at, u, t0=-1.0, t1=1.0, n=14):
    # punggung atap dengan jepitan logam
    T = np.linspace(t0, t1, n + 1)
    for i in range(n):
        g = [at.titik(t, 0, 1, 0) + np.array([0, 0.1, 0]) for t in np.linspace(T[i], T[i + 1], 5)]
        pc = k.piece(3, u + 0.03 * abs(T[i]))
        pc.pipa('ijuk', g, 0.19, 9, (0.6, 0.6), warna=(0.7, 0.68, 0.64))
        m, d = g[2], unit(g[3] - g[1])
        pc.pipa('logam', [m - d * 0.055, m + d * 0.055], 0.215, 12)


def rangka_atap(at, u, n, t0=-1.0, t1=1.0, gording=4):
    # kasau & gording: tulang atap yang tampak saat rangka berdiri
    for sisi in (-1, 1):
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            g = [at.titik(t * 0.985, q, sisi, -0.24) for q in np.linspace(0.0, 0.985, 5)]
            pc = k.piece(2, u + 0.2 * abs(t) + 0.02 * r.random())
            pc.pipa('kayu', g, 0.045, 5, warna=KAYU, uvkayu=True)
            if i % 2 == 0:
                k.line([at.titik(t, q, sisi) for q in np.linspace(0, 1, 6)], 0.72 + 0.16 * abs(t))
        for m in range(1, gording + 1):
            q = m / (gording + 0.2)
            seg = 5
            for i in range(seg):
                T = np.linspace(t0, t1, seg + 1)
                g = [at.titik(t * 0.985, q, sisi, -0.33) for t in np.linspace(T[i], T[i + 1], 5)]
                k.piece(2, u - 0.05 + 0.02 * m).pipa('kayu', g, 0.06, 5, warna=KAYU, uvkayu=True)
        k.line([at.titik(t, 1, sisi) for t in np.linspace(t0, t1, 25)], 0.6, 0.7)
        for t in (t0, t1):
            if abs(t) == 1:
                k.line([at.titik(t, q, sisi) for q in np.linspace(1, 0, 12)], 0.7, 0.8)
    seg = 8
    T = np.linspace(t0, t1, seg + 1)
    for i in range(seg):
        g = [at.titik(t, 0, 1, -0.2) for t in np.linspace(T[i], T[i + 1], 5)]
        k.piece(2, u - 0.08 + 0.02 * abs(T[i])).pipa('kayu', g, 0.1, 6, warna=KAYU, uvkayu=True)
    k.line([at.titik(t, 0, 1) for t in np.linspace(t0, t1, 41)], 0.78, 0.92)


def singkok(at, u, t=0.9, q0=0.06, baris=7, L=1.8):
    # dinding segitiga di ujung atap: pita-pita ukiran mendatar
    Q = np.linspace(1.0, q0, baris + 1)
    s = 1 if t > 0 else -1
    for i in range(baris):
        G, UV = [], []
        v = (0.5, 0.75) if i % 2 else (0.75, 1.0)
        for q, vv in ((Q[i], v[1] - 0.004), (Q[i + 1], v[0] + 0.004)):
            a, b = at.titik(t, q, -1, -0.28), at.titik(t, q, 1, -0.28)
            G.append([a + (b - a) * j / 6 for j in range(7)])
            w = at.W * q
            UV.append([((-w + 2 * w * j / 6) / L + 4, vv) for j in range(7)])
        k.piece(3, u + 0.02 * i).kisi('ukir', G, UV, False, s < 0)
        a, b = at.titik(t, Q[i], -1, -0.26), at.titik(t, Q[i], 1, -0.26)
        k.piece(3, u + 0.02 * i).balok('kayu', a, b, 0.07, 0.07, warna=KUNING if i % 2 else HITAM)
