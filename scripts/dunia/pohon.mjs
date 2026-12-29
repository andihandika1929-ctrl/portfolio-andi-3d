//kelapa & pisang: bentuk dihitung dari cara tumbuhnya, daunnya geometri sungguhan (bukan gambar)
//keluaran: public/dunia/pohon.glb, dan pohon-k.glb yang lebih ringan untuk HP. COLOR_0: r = teduh, g = lentur kena angin, b = variasi, a = 1 daun / 0 batang
import path from 'node:path'
import { acak, clamp, lerp, PUBLIK, smooth, tulisGlb } from './alat.mjs'

const V = (x, y, z) => [x, y, z]
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const sil = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const nor = (a) => mul(a, 1 / (Math.hypot(...a) || 1))

class Bentuk {
    p = []
    n = []
    c = []
    u = []
    i = []
    titik(p, n, c, u = [0, 0]) {
        this.p.push(...p)
        this.n.push(...n)
        this.c.push(...c)
        this.u.push(...u)
        return this.p.length / 3 - 1
    }
    //pipa mengikuti garis
    pipa(garis, jari, sisi, warna, vSkala = 1) {
        let kiri = null, pj = 0
        const awal = this.p.length / 3
        for (let k = 0; k < garis.length; k++) {
            const t = nor(add(garis[Math.min(k + 1, garis.length - 1)], garis[Math.max(k - 1, 0)], -1))
            const bantu = kiri ?? (Math.abs(t[1]) > 0.9 ? V(1, 0, 0) : V(0, 1, 0))
            const b = nor(sil(t, bantu)), a = nor(sil(b, t))
            kiri = a
            if (k) pj += Math.hypot(...add(garis[k], garis[k - 1], -1))
            for (let s = 0; s <= sisi; s++) {
                const w = (s / sisi) * Math.PI * 2, d = add(mul(a, Math.cos(w)), b, Math.sin(w))
                this.titik(add(garis[k], d, jari(k / (garis.length - 1))), d, warna(k / (garis.length - 1)), [s / sisi, pj * vSkala])
            }
        }
        for (let k = 0; k < garis.length - 1; k++)
            for (let s = 0; s < sisi; s++) {
                const q = awal + k * (sisi + 1) + s, w = q + sisi + 1
                this.i.push(q, w, q + 1, q + 1, w, w + 1)
            }
    }
    jadi(nama) {
        const f = (a, s) => [new Float32Array(a), s]
        //uv dibagi 32 supaya muat di 0..1 (dikembalikan di shader)
        return { nama, idx: new Uint32Array(this.i), attrs: { POSITION: f(this.p, 3), NORMAL: f(this.n, 3), COLOR_0: f(this.c, 4), TEXCOORD_0: f(this.u.map((v) => v / 32), 2) } }
    }
}

//hemat = versi HP: anak daun separuh jumlahnya tapi dua kali lebih lebar
function kelapa(nama, seed, tinggi, miring, hemat) {
    const r = acak(seed), b = new Bentuk()
    const arah = r() * 6.283
    const garis = Array.from({ length: 15 }, (_, i) => {
        const k = i / 14, s = miring * (k ** 1.6 - 0.35 * k * k * k)
        return V(Math.cos(arah) * s, k * tinggi, Math.sin(arah) * s)
    })
    b.pipa(garis, (k) => lerp(0.17, 0.105, k) + 0.15 * Math.exp(-k * 26) + 0.035 * smooth(0.9, 1, k), hemat ? 6 : 9, (k) => [lerp(0.75, 0.6, smooth(0.8, 1, k)), 0, r(), 0], 0.9)
    const pucuk = garis[14]
    //pelepah: tersusun sudut emas, muda tegak di tengah, tua menunduk di luar
    const N = hemat ? 23 : 27
    for (let f = 0; f < N; f++) {
        const umur = f / (N - 1), tua = umur > 0.93
        const az = f * 2.39996 + r() * 0.35
        let el = lerp(1.35, -0.55, umur ** 0.9) + (r() - 0.5) * 0.22
        const pj = lerp(2.7, 4.7, smooth(0, 0.35, umur)) * (0.88 + r() * 0.24)
        const h = V(Math.cos(az), 0, Math.sin(az))
        const S = 13, rg = [add(pucuk, h, 0.06)]
        const jatuh = lerp(0.6, 1.25, umur) * (0.85 + r() * 0.35)
        const puntir = (r() - 0.5) * 1.1
        for (let k = 1; k <= S; k++) {
            const e = el - jatuh * (k / S) ** 1.55
            rg.push(add(rg[k - 1], add(mul(h, Math.cos(e)), V(0, 1, 0), Math.sin(e)), pj / S))
        }
        const muda = 1 - umur
        const warna = (teduh, lentur) => [teduh, lentur, tua ? 0.98 : r() * 0.7 + 0.1 * muda, 1]
        b.pipa(rg.filter((_, i) => i % (hemat ? 4 : 2) === 0 || i === S), (k) => lerp(0.04, 0.008, k), hemat ? 3 : 4, (k) => [0.75, k * k, 0.86, 1])
        //anak daun
        const M = hemat ? 21 : 44
        for (let q = 0; q < M; q++) {
            const k = lerp(0.13, 0.995, (q + r() * 0.5) / M), x = k * S, i0 = Math.min(S - 1, Math.floor(x))
            const p = add(rg[i0], add(rg[i0 + 1], rg[i0], -1), x - i0)
            const t = nor(add(rg[i0 + 1], rg[i0], -1))
            let sisi = nor(sil(t, V(0, 1, 0)))
            const atas0 = nor(sil(sisi, t))
            const w = puntir * k
            sisi = add(mul(sisi, Math.cos(w)), atas0, Math.sin(w))
            const atas = nor(sil(sisi, t))
            const L = 0.98 * Math.sin(Math.PI * clamp(0.1 + k * 0.84)) ** 0.62 * (0.85 + r() * 0.3) * (pj / 4.4)
            for (const s of [-1, 1]) {
                const maju = lerp(0.5, 1.15, k), naik = 0.34 * muda + 0.12 - (tua ? 0.7 : 0) + (r() - 0.5) * 0.16
                let d = nor(add(add(mul(sisi, s), t, maju), atas, naik))
                const lebar = (0.024 + 0.008 * r()) * (hemat ? 1.9 : 1)
                const tengah = add(p, d, L * 0.5)
                const d2 = nor(add(d, V(0, -1, 0), lerp(0.35, 0.85, umur) + r() * 0.25))
                const ujung = add(tengah, d2, L * 0.52)
                const lb = nor(sil(d, atas)), n = nor(sil(lb, d)), n2 = nor(add(n, d, 0.3))
                const N1 = n[1] < 0 ? mul(n, -1) : n, N2 = n2[1] < 0 ? mul(n2, -1) : n2
                const c0 = warna(lerp(0.45, 0.85, k), 0.15 + 0.6 * k), c1 = warna(lerp(0.7, 1, k), 0.35 + 0.65 * k)
                c1[2] = c0[2]
                const a0 = b.titik(add(p, lb, -lebar * 0.5), N1, c0), a1 = b.titik(add(p, lb, lebar * 0.5), N1, c0)
                const b0 = b.titik(add(tengah, lb, -lebar), N1, c1), b1 = b.titik(add(tengah, lb, lebar), N1, c1)
                const e = b.titik(ujung, N2, c1)
                b.i.push(a0, a1, b0, a1, b1, b0, b0, b1, e)
            }
        }
    }
    //buah
    for (let q = 0; q < (hemat ? 0 : 9); q++) {
        const a = r() * 6.283, c = add(pucuk, V(Math.cos(a) * 0.27, -0.22 - r() * 0.22, Math.sin(a) * 0.27)), R = 0.105 + r() * 0.03
        const awal = b.p.length / 3
        for (let j = 0; j <= 5; j++)
            for (let i = 0; i <= 7; i++) {
                const t = (j / 5) * Math.PI, w = (i / 7) * 6.283, d = V(Math.sin(t) * Math.cos(w), Math.cos(t) * 1.15, Math.sin(t) * Math.sin(w))
                b.titik(add(c, d, R), nor(d), [0.55, 0, 0.84, 1])
            }
        for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) b.i.push(awal + j * 8 + i, awal + j * 8 + i + 1, awal + (j + 1) * 8 + i, awal + j * 8 + i + 1, awal + (j + 1) * 8 + i + 1, awal + (j + 1) * 8 + i)
    }
    return b.jadi(nama)
}

//satu rumpun pisang: beberapa batang, daun lebar melengkung dengan sobekan
function pisang(nama, seed, hemat) {
    const r = acak(seed), b = new Bentuk()
    const batang = 3 + Math.floor(r() * 2)
    for (let g = 0; g < batang; g++) {
        const a = (g / batang) * 6.283 + r(), jauh = g ? 0.35 + r() * 0.5 : 0
        const kaki = V(Math.cos(a) * jauh, 0, Math.sin(a) * jauh), T = g ? 1.1 + r() * 1.3 : 2.5 + r() * 0.6
        const mir = V((r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.35)
        const garis = Array.from({ length: 6 }, (_, i) => add(add(kaki, mir, (i / 5) ** 2), V(0, 1, 0), (T * i) / 5))
        b.pipa(garis, (k) => lerp(0.115, 0.06, k) * (T / 2.6) ** 0.5, hemat ? 5 : 8, (k) => [lerp(0.5, 0.85, k), 0, 0.5, 0.35], 0.6)
        const ND = 7 + Math.floor(r() * 3)
        for (let f = 0; f < ND; f++) {
            const umur = f / (ND - 1), az = f * 2.39996 + r() * 0.5, h = V(Math.cos(az), 0, Math.sin(az))
            const L = (1.75 + r() * 0.7) * (T / 2.6) ** 0.35, el = lerp(1.35, 0.35, umur) + (r() - 0.5) * 0.2, jatuh = lerp(0.7, 2.0, umur)
            const S = hemat ? 8 : 13, rg = [garis[5]]
            for (let k = 1; k <= S; k++) {
                const e = el - jatuh * (k / S) ** 1.7
                rg.push(add(rg[k - 1], add(mul(h, Math.cos(e)), V(0, 1, 0), Math.sin(e)), L / S))
            }
            b.pipa(rg.filter((_, i) => i % 2 === 0), (k) => lerp(0.026, 0.006, k), hemat ? 3 : 5, (k) => [0.9, k, 0.75, 1])
            const kering = umur > 0.95 && r() < 0.6
            const vr = kering ? 0.98 : r() * 0.55
            for (const s of [-1, 1]) {
                let sobek = 0
                for (let k = 2; k < S; k++) {
                    const q0 = (k - 2) / (S - 2), q1 = (k - 1) / (S - 2)
                    const lebar = (q) => 0.3 * Math.sin(Math.PI * clamp(0.08 + q * 0.9)) ** 0.5 * (T / 2.6) ** 0.3
                    if (r() < 0.45) sobek = r() * 0.55 + 0.1
                    const tepi = (kk, q, extra) => {
                        const p = rg[kk], t = nor(add(rg[Math.min(S, kk + 1)], rg[kk - 1], -1)), sisi = mul(nor(sil(t, V(0, 1, 0))), s), atas = nor(sil(mul(sisi, s), t))
                        const w = lebar(q)
                        const m = add(add(p, sisi, w * 0.55), atas, w * 0.16)
                        const e = add(add(add(p, sisi, w * (1 - 0.18 * extra)), atas, w * (0.12 - 0.75 * extra)), t, 0.04)
                        return { p, m, e, n: atas[1] < 0 ? mul(atas, -1) : atas, sisi }
                    }
                    const A = tepi(k, q0, sobek * 0.9 + 0.1), B = tepi(k + 1 > S ? S : k + 1, q1, sobek)
                    const cr = (l, td) => [td, l, vr, 1]
                    const na = nor(add(A.n, A.sisi, -0.25)), nb = nor(add(A.n, A.sisi, 0.4))
                    const v = [
                        b.titik(A.p, na, cr(q0 * 0.6, 0.8)), b.titik(B.p, na, cr(q1 * 0.6, 0.8)),
                        b.titik(A.m, A.n, cr(q0 * 0.8 + 0.1, 0.95)), b.titik(B.m, B.n, cr(q1 * 0.8 + 0.1, 0.95)),
                        b.titik(A.e, nb, cr(q0 + 0.25, 1)), b.titik(add(B.e, A.e, 0) && B.e, nb, cr(q1 + 0.25, 1)),
                    ]
                    if (s > 0) b.i.push(v[0], v[2], v[1], v[1], v[2], v[3], v[2], v[4], v[3], v[3], v[4], v[5])
                    else b.i.push(v[0], v[1], v[2], v[1], v[3], v[2], v[2], v[3], v[4], v[3], v[5], v[4])
                }
            }
        }
    }
    return b.jadi(nama)
}

for (const hemat of [false, true]) {
    const isi = [kelapa('Kelapa1', 11, 12.5, 2.2, hemat), kelapa('Kelapa2', 29, 15.5, 3.4, hemat), kelapa('Kelapa3', 57, 9.5, 1.3, hemat), pisang('Pisang1', 5, hemat), pisang('Pisang2', 18, hemat)]
    console.log(hemat ? 'ringan' : 'penuh', isi.map((b) => `${b.nama} ${b.idx.length / 3}`).join(', '))
    await tulisGlb(path.join(PUBLIK, `dunia/pohon${hemat ? '-k' : ''}.glb`), isi)
}
