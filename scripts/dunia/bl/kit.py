# alat menyusun bangunan dari ratusan keping kecil, supaya di website bisa "dibangun" satu per satu
# sumbu mengikuti three.js: x kanan, y atas, z ke depan. satuan meter
import json, math, os, random
import numpy as np


def rot(ax=0.0, ay=0.0, az=0.0):
    cx, sx, cy, sy, cz, sz = math.cos(ax), math.sin(ax), math.cos(ay), math.sin(ay), math.cos(az), math.sin(az)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Y @ X @ Z


def basis(z, up=(0, 1, 0)):
    # matriks putar dengan sumbu z lokal searah z
    z = np.asarray(z, float)
    z = z / np.linalg.norm(z)
    up = np.asarray(up, float)
    if abs(np.dot(z, up)) > 0.98:
        up = np.array([1.0, 0, 0])
    x = np.cross(up, z)
    x /= np.linalg.norm(x)
    return np.stack([x, np.cross(z, x), z], 1)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Kit:
    def __init__(self, seed=1):
        self.r = random.Random(seed)
        self.data = {}  # bahan -> daftar (P, N, UV, C, keping)
        self.keping = []  # (pusat, urutan)
        self.garis = []  # gambar rancangan: (a, b, urutan)

    def piece(self, lapis, urut, pusat=None):
        return Piece(self, lapis, min(0.999, max(0.0, urut)), pusat)

    def line(self, pts, u0, u1=None, tutup=False):
        pts = [np.asarray(p, float) for p in pts]
        if tutup:
            pts.append(pts[0])
        n = len(pts) - 1
        u1 = u0 if u1 is None else u1
        for i in range(n):
            self.garis.append((pts[i], pts[i + 1], u0 + (u1 - u0) * i / max(1, n)))

    def kotak_garis(self, c, s, u):
        c, s = np.asarray(c, float), np.asarray(s, float) / 2
        k = [c + s * np.array([a, b, d]) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)]
        for i in range(8):
            for j in (1, 2, 4):
                if not i & j:
                    self.line([k[i], k[i | j]], u)

    # ====== simpan mentah (dibaca scripts/dunia/bangunan.mjs) ======
    def simpan(self, file, ao=True, lantai=None, jarak_ao=1.6, contoh=48):
        total = {m: [np.concatenate(x) for x in zip(*v)] for m, v in self.data.items()}
        if ao:
            self._ao(total, lantai, jarak_ao, contoh)
        else:
            for v in total.values():
                v.append(np.ones(len(v[0]), np.float32))
        os.makedirs(os.path.dirname(file), exist_ok=True)
        kepala = {'mesh': [], 'keping': [], 'garis': len(self.garis)}
        with open(file + '.bin', 'wb') as f:
            for m, (P, N, U, C, K, A) in total.items():
                kepala['mesh'].append({'nama': m, 'sudut': len(P)})
                warna = np.clip(C * A[:, None], 0, 1)
                for a in (P, N, U, warna):
                    f.write(np.asarray(a, '<f4').tobytes())
                f.write(np.asarray(K, '<u4').tobytes())
            f.write(np.asarray([[*c, u] for c, u in self.keping], '<f4').tobytes())
            f.write(np.asarray([[*a, *b, u] for a, b, u in self.garis], '<f4').tobytes())
        kepala['keping'] = len(self.keping)
        json.dump(kepala, open(file + '.json', 'w'))
        print('KIT', os.path.basename(file), 'keping', len(self.keping), 'garis', len(self.garis), {m: len(v[0]) // 3 for m, v in total.items()})

    def _ao(self, total, lantai, jarak, contoh):
        # teduh di sela-sela benda dihitung cycles, disimpan per titik
        import bpy

        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = bpy.context.scene
        sc.render.engine = 'CYCLES'
        try:
            pr = bpy.context.preferences.addons['cycles'].preferences
            pr.compute_device_type = 'OPTIX'
            pr.get_devices()
            for d in pr.devices:
                d.use = True
            sc.cycles.device = 'GPU'
        except Exception as e:
            print('tanpa gpu', e)
        sc.cycles.samples = contoh
        w = bpy.data.worlds.new('w')
        sc.world = w
        w.light_settings.distance = jarak
        nama = list(total)
        P = np.concatenate([total[m][0] for m in nama]).astype(np.float32)
        N = np.concatenate([total[m][1] for m in nama]).astype(np.float32)
        n = len(P)
        me = bpy.data.meshes.new('semua')
        me.vertices.add(n)
        me.vertices.foreach_set('co', (P + N * 0.002).ravel())
        me.loops.add(n)
        me.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32))
        me.polygons.add(n // 3)
        me.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32))
        me.update(calc_edges=True)
        me.normals_split_custom_set(N.tolist())
        ob = bpy.data.objects.new('semua', me)
        sc.collection.objects.link(ob)
        mt = bpy.data.materials.new('m')
        me.materials.append(mt)
        ca = me.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER')
        me.color_attributes.active_color = ca
        if lantai is not None:
            y = lantai
            g = bpy.data.meshes.new('lantai')
            g.from_pydata([(-90, y, -90), (-90, y, 90), (90, y, 90), (90, y, -90)], [], [(0, 1, 2, 3)])
            sc.collection.objects.link(bpy.data.objects.new('lantai', g))
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        out = np.zeros(n * 4, np.float32)
        me.color_attributes['AO'].data.foreach_get('color', out)
        a = out.reshape(-1, 4)[:, 0]
        i = 0
        for m in nama:
            k = len(total[m][0])
            total[m].append(0.12 + 0.88 * np.clip(a[i:i + k], 0, 1) ** 1.15)
            i += k


class Piece:
    def __init__(self, kit, lapis, urut, pusat):
        self.k, self.id = kit, len(kit.keping)
        self.lapis, self.urut, self.pusat = lapis, urut, pusat
        self.lo, self.hi = np.full(3, 1e9), np.full(3, -1e9)
        kit.keping.append((np.zeros(3), lapis + urut))

    def _add(self, bahan, P, N, U, C=None):
        P, N, U = np.asarray(P, np.float32).reshape(-1, 3), np.asarray(N, np.float32).reshape(-1, 3), np.asarray(U, np.float32).reshape(-1, 2)
        c = np.ones((len(P), 3), np.float32) * (np.asarray(C, np.float32) if C is not None else 1.0)
        self.k.data.setdefault(bahan, []).append((P, N, U, c, np.full(len(P), self.id, np.uint32)))
        self.lo, self.hi = np.minimum(self.lo, P.min(0)), np.maximum(self.hi, P.max(0))
        self.k.keping[self.id] = (self.pusat if self.pusat is not None else (self.lo + self.hi) / 2, self.lapis + self.urut)
        return self

    # permukaan dari kisi titik G[baris][kolom], uv sama ukurannya
    def kisi(self, bahan, G, UV, halus=True, balik=False, warna=None):
        G, UV = np.asarray(G, float), np.asarray(UV, float)
        du = np.gradient(G, axis=1) if G.shape[1] > 1 else None
        dv = np.gradient(G, axis=0)
        n = unit(np.cross(dv, du))
        if balik:
            n = -n
        P, N, U = [], [], []
        R, K = G.shape[:2]
        for i in range(R - 1):
            for j in range(K - 1):
                q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                if balik:
                    q = q[::-1]
                for t in ((0, 1, 2), (0, 2, 3)):
                    tri = [q[a] for a in t]
                    p = [G[a] for a in tri]
                    fn = np.cross(p[1] - p[0], p[2] - p[0])
                    if np.dot(fn, fn) < 1e-14:
                        continue
                    P += p
                    U += [UV[a] for a in tri]
                    N += [n[a] for a in tri] if halus else [unit(fn)] * 3
        if P:
            self._add(bahan, P, N, U, warna)
        return self

    # balok bersudut tumpul. uv: 'kayu' = serat searah sisi terpanjang, angka = ulang per meter
    def box(self, bahan, c, s, R=None, b=0.012, uv='kayu', warna=None):
        s = np.asarray(s, float)
        h = s / 2
        b = min(b, float(h.min()) * 0.45)
        R = np.eye(3) if R is None else R
        r = self.k.r
        L = int(np.argmax(s))
        lapisan = r.randrange(8)
        off = np.array([r.random() * 3, r.random() * 3])
        P, N, U = [], [], []
        sudut = {}
        for ax in range(3):
            a, d = (ax + 1) % 3, (ax + 2) % 3
            for sg in (-1, 1):
                nn = np.zeros(3)
                nn[ax] = sg
                q = []
                for (i, j) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3)
                    p[ax] = sg * h[ax]
                    p[a] = i * (h[a] - b)
                    p[d] = j * (h[d] - b)
                    kunci = [0, 0, 0]
                    kunci[ax], kunci[a], kunci[d] = sg, i, j
                    # uv
                    if uv == 'kayu':
                        ua, va = (a, d) if a == L or (d != L and s[a] >= s[d]) else (d, a)
                        w = 0.094 * min(1.0, s[va] / 0.24)
                        t = (p[ua] / 2.2 + off[0], lapisan * 0.1115 + 0.008 + (p[va] / max(s[va], 1e-6) + 0.5) * w)
                    elif isinstance(uv, tuple):  # ('serat', ulang per meter): serat tekstur (sumbu v) searah sisi terpanjang
                        ua, va = (a, d) if a == L or (d != L and s[a] >= s[d]) else (d, a)
                        t = (p[va] * uv[1] + off[0], p[ua] * uv[1] + off[1])
                    else:
                        ua, va = (a, d) if ax != 0 else (d, a)
                        if ax == 2:
                            ua, va = 0, 1
                        elif ax == 0:
                            ua, va = 2, 1
                        else:
                            ua, va = 0, 2
                        t = (p[ua] * uv + off[0], -p[va] * uv + off[1])
                    q.append((p, nn, t))
                    sudut[(tuple(kunci), ax)] = (p, nn, t)
                o = (0, 1, 2, 3) if sg > 0 else (0, 3, 2, 1)
                for t in ((0, 1, 2), (0, 2, 3)):
                    for i in t:
                        p, nv, tv = q[o[i]]
                        P.append(p)
                        N.append(nv)
                        U.append(tv)
        if b > 1e-5:
            def tri(vs, arah):
                fn = np.cross(vs[1][0] - vs[0][0], vs[2][0] - vs[0][0])
                if np.dot(fn, arah) < 0:
                    vs = [vs[0], vs[2], vs[1]]
                for p, nv, tv in vs:
                    P.append(p)
                    N.append(nv)
                    U.append(tv)
            for ax in range(3):  # tepi sejajar sumbu ax
                a, d = (ax + 1) % 3, (ax + 2) % 3
                for i in (-1, 1):
                    for j in (-1, 1):
                        k0, k1 = [0, 0, 0], [0, 0, 0]
                        k0[ax], k0[a], k0[d] = -1, i, j
                        k1[ax], k1[a], k1[d] = 1, i, j
                        A0, A1 = sudut[(tuple(k0), a)], sudut[(tuple(k1), a)]
                        B0, B1 = sudut[(tuple(k0), d)], sudut[(tuple(k1), d)]
                        ar = np.zeros(3)
                        ar[a], ar[d] = i, j
                        tri([A0, A1, B1], ar)
                        tri([A0, B1, B0], ar)
            for i in (-1, 1):
                for j in (-1, 1):
                    for l in (-1, 1):
                        tri([sudut[((i, j, l), x)] for x in range(3)], np.array([i, j, l], float))
        P, N = np.asarray(P) @ R.T + np.asarray(c, float), np.asarray(N) @ R.T
        return self._add(bahan, P, N, U, warna)

    # balok dari titik a ke b
    def balok(self, bahan, a, b, w, h, up=(0, 1, 0), bev=0.012, uv='kayu', warna=None):
        a, b = np.asarray(a, float), np.asarray(b, float)
        return self.box(bahan, (a + b) / 2, (w, h, np.linalg.norm(b - a)), basis(b - a, up), bev, uv, warna)

    # pipa mengikuti garis, jari-jari boleh berubah
    def pipa(self, bahan, garis, jari, sisi=10, ulang=(1.0, 1.0), tutup=True, warna=None, uvkayu=False):
        g = np.asarray(garis, float)
        n = len(g)
        jari = np.broadcast_to(np.asarray(jari, float), (n,))
        T = unit(np.gradient(g, axis=0))
        acu = np.array([1.0, 0, 0]) if abs(T[0][1]) > 0.9 else np.array([0, 1.0, 0])
        G, UV = np.zeros((n, sisi + 1, 3)), np.zeros((n, sisi + 1, 2))
        pj = 0.0
        a = acu
        off = self.k.r.random() * 3
        lp = self.k.r.randrange(8)
        for i in range(n):
            b = unit(np.cross(T[i], a))
            a = unit(np.cross(b, T[i]))
            if i:
                pj += np.linalg.norm(g[i] - g[i - 1])
            for j in range(sisi + 1):
                w = 2 * math.pi * j / sisi
                G[i, j] = g[i] + (a * math.cos(w) + b * math.sin(w)) * jari[i]
                UV[i, j] = (pj / 2.2 + off, lp * 0.1115 + 0.008 + 0.094 * abs(2 * j / sisi - 1)) if uvkayu else (j / sisi * ulang[0] + off, pj * ulang[1])
        # normal melingkar yang benar (gradien di sambungan tidak rapi)
        P, N, U = [], [], []
        C = g[:, None, :]
        nn = unit(G - C)
        for i in range(n - 1):
            for j in range(sisi):
                q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                for t in ((0, 1, 2), (0, 2, 3)):
                    for k in t:
                        P.append(G[q[k]])
                        N.append(nn[q[k]])
                        U.append(UV[q[k]])
        if tutup:
            for i, sg in ((0, -1), (n - 1, 1)):
                if jari[i] < 1e-4:
                    continue
                for j in range(sisi):
                    t = [(g[i], (0.5, 0.05)), (G[i, j], (0.5 + 0.03 * math.cos(j), 0.05)), (G[i, j + 1], (0.5, 0.08))]
                    if sg < 0:
                        t = [t[0], t[2], t[1]]
                    for p, u in t:
                        P.append(p)
                        N.append(T[i] * sg)
                        U.append(u)
        P, N, U = np.asarray(P), np.asarray(N), np.asarray(U)
        # pastikan arah segitiga keluar
        fn = np.cross(P[1::3] - P[0::3], P[2::3] - P[0::3])
        s = np.einsum('ij,ij->i', fn, N[0::3]) < 0
        for A in (P, N, U):
            t = A[1::3][s].copy()
            A[1::3][s] = A[2::3][s]
            A[2::3][s] = t
        return self._add(bahan, P, N, U, warna)

    # papan persegi dengan uv petak penuh (ukiran). pusat c, lebar w, tinggi h, putar R, normal +z lokal
    def papan(self, bahan, c, w, h, petak, R=None, tebal=0.0, warna=None, nx=1, ny=1):
        R = np.eye(3) if R is None else R
        u0, v0, u1, v1 = petak
        P, N, U = [], [], []
        for a in range(nx):
            for b in range(ny):
                x0, x1 = -w / 2 + w * a / nx, -w / 2 + w * (a + 1) / nx
                y0, y1 = -h / 2 + h * b / ny, -h / 2 + h * (b + 1) / ny
                q = [((x0, y0, tebal), (u0, v1)), ((x1, y0, tebal), (u1, v1)), ((x1, y1, tebal), (u1, v0)), ((x0, y1, tebal), (u0, v0))]
                for t in ((0, 1, 2), (0, 2, 3)):
                    for i in t:
                        P.append(q[i][0])
                        U.append(q[i][1])
                        N.append((0, 0, 1))
        return self._add(bahan, np.asarray(P) @ R.T + np.asarray(c, float), np.asarray(N) @ R.T, U, warna)

    # benda putar: profil [(jari, y)] mengelilingi sumbu y
    def putar(self, bahan, c, profil, sisi=12, warna=None, R=None, uv=(1, 1)):
        pr = np.asarray(profil, float)
        R = np.eye(3) if R is None else R
        n = len(pr)
        d = np.gradient(pr, axis=0)
        P, N, U = [], [], []
        for i in range(n - 1):
            for j in range(sisi):
                q = []
                for (k, l) in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)):
                    w = 2 * math.pi * l / sisi
                    nr = np.array([d[k][1], -d[k][0]])
                    nr = nr / (np.linalg.norm(nr) or 1)
                    q.append(((pr[k][0] * math.sin(w), pr[k][1], pr[k][0] * math.cos(w)), (nr[0] * math.sin(w), nr[1], nr[0] * math.cos(w)), (l / sisi * uv[0], k / (n - 1) * uv[1])))
                for t in ((0, 1, 2), (0, 2, 3)):
                    p = [np.asarray(q[x][0]) for x in t]
                    fn = np.cross(p[1] - p[0], p[2] - p[0])
                    if np.dot(fn, fn) < 1e-16:
                        continue
                    o = t if np.dot(fn, np.sum([q[x][1] for x in t], 0)) > 0 else (t[0], t[2], t[1])
                    for x in o:
                        P.append(q[x][0])
                        N.append(q[x][1])
                        U.append(q[x][2])
        return self._add(bahan, np.asarray(P) @ R.T + np.asarray(c, float), np.asarray(N) @ R.T, U, warna)
