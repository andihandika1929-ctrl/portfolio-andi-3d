//hamparan depan dunia Awak Punyo: tepi danau, halaman rumah makan, petak sawah berair, pematang, jalan setapak
//keluaran: public/dunia/lembah.glb (tanah + titik padi & rumput) dan lembah-peta.webp (jarak ke tepi air/jalan)
import path from 'node:path'
import sharp from 'sharp'
import { acak, buatNoise, clamp, lerp, normalHalus, padatkan, PUBLIK, sederhanakan, smooth, tulisGlb } from './alat.mjs'

const { n2, fbm } = buatNoise(21)
const X0 = -96, X1 = 96, Z0 = -48, Z1 = 116 //batas daerah rinci (meter)
const HALAMAN = { x: 27, z0: -17, z1: 13.5, y: 1.9 }

export const pantai = (x) => -25 + 4 * n2(x / 38, 3.1) + 1.6 * n2(x / 11, 9.2) - 9 * smooth(34, 90, Math.abs(x))
const jalanX = (z) => -5.5 + 5.2 * Math.sin((z - 14) / 24) * smooth(13, 26, z)

//jarak bertanda ke kotak halaman bersudut tumpul (negatif = di dalam)
const jarakHalaman = (x, z) => {
    const cx = 0, cz = (HALAMAN.z0 + HALAMAN.z1) / 2, r = 3
    const qx = Math.abs(x - cx) - (HALAMAN.x - r), qz = Math.abs(z - cz) - ((HALAMAN.z1 - HALAMAN.z0) / 2 - r)
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r
}
//batas sawah di sisi kiri-kanan: di luar ini kebun kelapa & pisang
const jarakKebun = (x, z) => 56 + 7 * n2(z / 30, 5) + 0.12 * Math.max(0, z - 30) - Math.abs(x)

//====== petak sawah: voronoi memanjang yang dibengkokkan ======
const UX = 16, UZ = 8.6
const rk = acak(5)
const petak = new Map()
function sel(i, j) {
    const k = i + ',' + j
    let c = petak.get(k)
    if (!c) {
        const geser = (j & 1) * 0.5
        const x = (i + 0.5 + geser + (rk() - 0.5) * 0.5) * UX, z = 14 + (j + 0.5 + (rk() - 0.5) * 0.34) * UZ
        const lebih = Math.max(0, z - 15)
        c = { x, z, air: 0.92 + lebih * 0.031 + (rk() - 0.5) * 0.12, acak: rk() }
        petak.set(k, c)
    }
    return c
}
for (let j = -3; j < 16; j++) for (let i = -9; i < 9; i++) sel(i, j)
function cariPetak(x, z) {
    const wx = x + 2.4 * n2(x / 21, z / 17) + 0.5 * n2(x / 5, z / 5 + 40), wz = z + 1.9 * n2(x / 23 + 60, z / 19) + 0.4 * n2(x / 5 + 20, z / 5)
    const j0 = Math.floor((wz - 14) / UZ)
    let a = null, b = null, da = 1e9, db = 1e9
    for (let j = j0 - 1; j <= j0 + 1; j++) {
        const i0 = Math.floor(wx / UX - (j & 1) * 0.5)
        for (let i = i0 - 1; i <= i0 + 1; i++) {
            const c = sel(i, j)
            const d = Math.hypot((wx - c.x) / 1.35, wz - c.z)
            if (d < da) {
                b = a
                db = da
                a = c
                da = d
            } else if (d < db) {
                b = c
                db = d
            }
        }
    }
    //jarak kira-kira ke batas dua petak
    const L = Math.hypot((a.x - b.x) / 1.35, a.z - b.z) || 1
    return { a, b, tepi: ((db - da) * (db + da)) / (2 * L) }
}

//tinggi tanah + keterangan satu titik
export function titik(x, z) {
    const sh = pantai(x), d = z - sh
    const dh = jarakHalaman(x, z)
    const dk = jarakKebun(x, z)
    const kasar = 0.05 * fbm(x / 2.3, z / 2.3, 3)
    //dasar daratan
    let y = d < 0 ? Math.max(-2.2, d * 0.22) : lerp(-0.02, 0.75, smooth(0, 7, d)) + 0.25 * smooth(4, 26, d) * (1 + n2(x / 14, z / 14))
    let air = -3, jalan = -3, rumput = d > 1.2 ? smooth(1.2, 3.5, d) : 0
    y += kasar * smooth(-1, 2, d)
    const kebunY = 1.1 + 0.03 * Math.max(0, z - 15) + 0.5 * fbm(x / 16, z / 16, 3) + kasar * 2
    if (d > 4) y = Math.max(y, lerp(y, kebunY, smooth(4, 20, d)))
    //sawah
    const depan = z - 14.2 - 0.6 * n2(x / 9, 2)
    const diSawah = Math.min(depan, dk)
    if (diSawah > -1.5 && z > 12) {
        const p = cariPetak(x, z)
        const jj = Math.abs(x - jalanX(z)) - 0.95 - 0.12 * n2(z / 2.2, 8)
        const tepi = Math.min(p.tepi - 0.36 - 0.1 * n2(x / 1.7, z / 1.7), diSawah - 0.2, jj - 0.25)
        const tinggiAir = p.a.air
        const atas = Math.max(p.a.air, p.tepi < 0.9 ? p.b.air : 0) + 0.2 + 0.05 * n2(x / 1.3, z / 1.3)
        const naik = smooth(0.06, -0.3, tepi)
        const yS = lerp(tinggiAir, atas + (jj < 0.4 ? 0.1 * smooth(0.4, -0.2, jj) : 0), naik)
        const m = smooth(-1.5, -0.1, diSawah)
        y = lerp(y, yS, m)
        air = tepi
        jalan = -jj
        rumput = tepi > 0 ? 0 : 1
    }
    //halaman: panggung tanah dengan dinding batu
    if (dh < 1.1) {
        const m = smooth(0.55, -0.15, dh)
        y = lerp(y, HALAMAN.y + 0.02 * n2(x / 3, z / 3), m)
        if (dh < 0.3) {
            air = -3
            //tepi halaman berumput, tengahnya tanah padat
            rumput = smooth(-3.4, -0.6, dh + 1.2 * n2(x / 4, z / 4)) * (dh < -0.1 ? 1 : 0)
            const kePintu = Math.abs(x - lerp(-5.5, 0, smooth(13.5, 7, z))) - 1.25
            jalan = z > 5.5 ? -kePintu : -3
        }
    }
    return { y, air, jalan, rumput, dh, dk, d }
}

//====== mesh tanah ======
const L = 0.27, NX = Math.round((X1 - X0) / L) + 1, NZ = Math.round((Z1 - Z0) / L) + 1
const pos = new Float32Array(NX * NZ * 3)
for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
        const x = X0 + i * L, z = Z0 + j * L, k = (j * NX + i) * 3
        pos[k] = x
        pos[k + 1] = titik(x, z).y
        pos[k + 2] = z
    }
const I = []
for (let j = 0; j < NZ - 1; j++)
    for (let i = 0; i < NX - 1; i++) {
        const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1
        if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[d * 3 + 1]) < -0.35) continue //dasar danau
        I.push(a, c, b, b, c, d)
    }
const kecil = sederhanakan(new Uint32Array(I), pos, 95000 * 3, 0.0004, true)
const t = padatkan(kecil.idx, { POSITION: [pos, 3] })
t.attrs.NORMAL = [normalHalus(t.idx, t.attrs.POSITION[0]), 3]

//pinggiran kasar sampai ke kaki gunung
const LP = 3, R = 210
const NP = Math.round((2 * R) / LP) + 1
const pp = new Float32Array(NP * NP * 3)
for (let j = 0; j < NP; j++)
    for (let i = 0; i < NP; i++) {
        const x = -R + i * LP, z = -R + 40 + j * LP, k = (j * NP + i) * 3
        const dl = Math.max(X0 - x, x - X1, Z0 - z, z - Z1)
        const p = titik(clamp(x, X0, X1), clamp(z, Z0, Z1))
        const d = z - pantai(x)
        let y = d < 2 ? Math.max(-3, d * 0.2) : Math.max(p.y, 0.5) + smooth(0, 60, dl) * (3 + 5 * fbm(x / 40, z / 40, 3))
        if (dl < 1.5) y = Math.min(y, p.y) - 0.7
        pp[k] = x
        pp[k + 1] = y
        pp[k + 2] = z
    }
const IP = []
for (let j = 0; j < NP - 1; j++)
    for (let i = 0; i < NP - 1; i++) {
        const a = j * NP + i, b = a + 1, c = a + NP, d = c + 1
        const x = pp[a * 3] + LP / 2, z = pp[a * 3 + 2] + LP / 2
        if (x > X0 + 4 && x < X1 - 4 && z > Z0 + 4 && z < Z1 - 4) continue
        if (Math.max(pp[a * 3 + 1], pp[b * 3 + 1], pp[c * 3 + 1], pp[d * 3 + 1]) < -0.4) continue
        IP.push(a, c, b, b, c, d)
    }
const tp = padatkan(new Uint32Array(IP), { POSITION: [pp, 3] })
tp.attrs.NORMAL = [normalHalus(tp.idx, tp.attrs.POSITION[0]), 3]

//====== titik padi: hanya sebagian petak, petak di depan rumah dibiarkan jadi cermin air ======
const ra = acak(77)
const padi = []
for (let z = 15; z < 104; z += 0.4)
    for (let x = -60; x < 60; x += 0.4) {
        const px = x + (ra() - 0.5) * 0.13, pz = z + (ra() - 0.5) * 0.13
        const q = titik(px, pz)
        if (q.air < 0.4) continue
        const { a } = cariPetak(px, pz)
        const cermin = Math.abs(a.x + 3) < 25 && a.z < 45
        if (cermin ? a.acak > 0.16 : a.acak > 0.62) continue
        //makin jauh dari jalur kamera makin jarang
        const jauh = Math.hypot(Math.max(0, Math.abs(px + 4) - 24), 0) / 40
        if (ra() < jauh * 0.55) continue
        padi.push(px, a.air, pz)
    }
//====== titik rumput: pematang, tepi jalan, tepi halaman, pantai ======
const rumput = []
for (let n = 0; n < 900000 && rumput.length < 62000 * 3; n++) {
    const x = lerp(-62, 62, ra()), z = lerp(-28, 100, ra())
    const q = titik(x, z)
    if (q.rumput < 0.3 || q.air > -0.06) continue
    if (q.jalan > -0.1 && ra() < 0.97) continue
    if (q.dh < 0.55 && q.dh > -0.25) continue //dinding batu
    let p = q.rumput
    if (q.dh < 0) p *= 0.5
    else if (q.dk < 0) p *= 0.4
    else if (z > 14) p *= 1
    p *= 1 - smooth(34, 66, Math.abs(x)) * 0.7
    p *= 1 - smooth(60, 100, z) * 0.5
    if (ra() > p) continue
    rumput.push(x, q.y - 0.02, z)
}
await tulisGlb(path.join(PUBLIK, 'dunia/lembah.glb'), [
    { nama: 'Tanah', idx: t.idx, attrs: t.attrs },
    { nama: 'Pinggir', idx: tp.idx, attrs: tp.attrs },
    { nama: 'Padi', attrs: { POSITION: [new Float32Array(padi), 3] } },
    { nama: 'Rumput', attrs: { POSITION: [new Float32Array(rumput), 3] } },
])

//====== peta: R jarak ke tepi air, G jarak ke tepi jalan, B rumput (di darat) / kerapatan padi (di air) ======
const PW = 1536, PH = Math.round((PW * (Z1 - Z0)) / (X1 - X0))
//cap lembut di sekitar tiap rumpun padi, supaya airnya menggelap di bawah tanaman
const rapat = new Float32Array(PW * PH), pxm = PW / (X1 - X0), JR = 0.62
for (let q = 0; q < padi.length; q += 3) {
    const cx = (padi[q] - X0) * pxm, cy = (padi[q + 2] - Z0) * pxm, r = JR * pxm
    for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(PH - 1, cy + r); j++)
        for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(PW - 1, cx + r); i++) {
            const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / r
            if (d < 1) rapat[j * PW + i] += 0.34 * (1 - d * d)
        }
}
const im = Buffer.alloc(PW * PH * 3)
for (let j = 0; j < PH; j++)
    for (let i = 0; i < PW; i++) {
        const q = titik(lerp(X0, X1, (i + 0.5) / PW), lerp(Z0, Z1, (j + 0.5) / PH)), k = (j * PW + i) * 3
        im[k] = 255 * clamp(q.air / 3 + 0.5)
        im[k + 1] = 255 * clamp(q.jalan / 3 + 0.5)
        im[k + 2] = 255 * (q.air > 0 ? clamp(rapat[j * PW + i]) : clamp(q.dh < 0.5 ? (q.dh > -0.35 ? 0 : q.rumput * 0.8) : q.rumput))
    }
await sharp(im, { raw: { width: PW, height: PH, channels: 3 } }).webp({ quality: 92 }).toFile(path.join(PUBLIK, 'dunia/lembah-peta.webp'))
await sharp(im, { raw: { width: PW, height: PH, channels: 3 } }).resize(900).jpeg().toFile(path.join(PUBLIK, '../scripts/.out/lembah-peta.jpg'))
console.log('peta', PW, PH, 'batas', X0, X1, Z0, Z1)
