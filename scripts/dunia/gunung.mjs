//pegunungan ASLI Sumatera Barat dari data ketinggian satelit, dilihat dari satu titik
//jarak & tinggi dikecilkan 1:10 terhadap titik pandang, jadi sudut pandangnya tetap persis aslinya
//pakai: node scripts/dunia/gunung.mjs [danau|jamgadang]
import path from 'node:path'
import { buatNoise, clamp, dem, normalHalus, padatkan, PUBLIK, sederhanakan, smooth, tulisGlb } from './alat.mjs'

const SKALA = 0.1
const TEMPAT = {
    //tepi timur Danau Singkarak, menghadap barat laut (ke arah matahari terbenam)
    danau: { lat: -0.62, lon: 100.565, arah: 300, sektor: 128, dasar: 363, air: 364.2, r0: 1500, r1: 64000, target: 150000 },
    //Jam Gadang, Bukittinggi, menghadap tenggara-selatan (Marapi di kiri, Singgalang di kanan)
    jamgadang: { lat: -0.3052, lon: 100.3695, arah: 160, sektor: 128, dasar: 925, air: -1e9, r0: 1700, r1: 60000, target: 130000 },
}

async function buat(nama) {
    const T = TEMPAT[nama]
    const [dekat, tengah, jauh] = await Promise.all([dem(T.lat, T.lon, 13, 3), dem(T.lat, T.lon, 12, 3), dem(T.lat, T.lon, 10, 2)])
    const { fbm } = buatNoise(7)
    const dAz = 0.15, NA = Math.round((T.sektor * 2) / dAz) + 1
    const g = 1.019, NR = Math.ceil(Math.log(T.r1 / T.r0) / Math.log(g)) + 1
    const pos = new Float32Array(NA * NR * 3)
    const darat = new Uint8Array(NA * NR)
    for (let i = 0; i < NA; i++) {
        const rel = ((-T.sektor + i * dAz) * Math.PI) / 180
        const az = rel + (T.arah * Math.PI) / 180
        const st = Math.sin(az), ct = Math.cos(az)
        for (let j = 0; j < NR; j++) {
            const r = T.r0 * g ** j
            const e = r * st, n = r * ct
            let h = dekat.ambil(e, n) ?? tengah.ambil(e, n) ?? jauh.ambil(e, n) ?? 0
            const air = h <= T.air
            if (!air) {
                //rincian lereng yang terlalu halus untuk data 30 m: alur kecil + kanopi hutan
                const s = clamp((h - T.dasar) / 260)
                h += s * (Math.abs(fbm(e / 420, n / 420, 4)) * -46 + fbm(e / 130, n / 130, 3) * 13) * smooth(500, 6000, r + 2500)
            }
            h -= (r * r) / (2 * 6371000 * 1.15) //lengkung bumi
            const k = (j * NA + i) * 3
            const tepi = smooth(T.r0, T.r0 * 1.35, r)
            pos[k] = Math.sin(rel) * r * SKALA
            pos[k + 1] = air ? -4 : ((h - T.dasar) * tepi - (1 - tepi) * 14) * SKALA
            pos[k + 2] = -Math.cos(rel) * r * SKALA
            darat[j * NA + i] = air ? 0 : 1
        }
    }
    const idx = []
    for (let j = 0; j < NR - 1; j++)
        for (let i = 0; i < NA - 1; i++) {
            const a = j * NA + i, b = a + 1, c = a + NA, d = c + 1
            if (darat[a] | darat[b] | darat[c] | darat[d]) idx.push(a, b, c, b, d, c)
        }
    //buang lereng yang membelakangi titik pandang dan tertutup punggungan di depannya
    const sudut = new Float32Array(NA * NR), puncak = new Float32Array(NA)
    puncak.fill(-9)
    const tampak = new Uint8Array(NA * NR)
    for (let j = 0; j < NR; j++)
        for (let i = 0; i < NA; i++) {
            const v = j * NA + i
            const r = Math.hypot(pos[v * 3], pos[v * 3 + 2])
            sudut[v] = (pos[v * 3 + 1] - 26) / r //mata boleh naik sampai 26 satuan
            if (sudut[v] >= puncak[i] - 0.004) tampak[v] = 1
            if (sudut[v] > puncak[i]) puncak[i] = sudut[v]
        }
    const I = []
    for (let k = 0; k < idx.length; k += 3) if (tampak[idx[k]] | tampak[idx[k + 1]] | tampak[idx[k + 2]]) I.push(idx[k], idx[k + 1], idx[k + 2])
    //-k = versi ringan untuk HP
    for (const [akhiran, bagian, galat] of [['', 1, 0.0006], ['-k', 0.27, 0.002]]) {
        const kecil = sederhanakan(new Uint32Array(I), pos, Math.round(T.target * bagian) * 3, galat, true)
        const m = padatkan(kecil.idx, { POSITION: [pos, 3] })
        m.attrs.NORMAL = [normalHalus(m.idx, m.attrs.POSITION[0]), 3]
        console.log(nama + akhiran, 'titik', NA * NR, 'segitiga awal', idx.length / 3, 'tampak', I.length / 3, 'akhir', m.idx.length / 3, 'galat', kecil.err.toFixed(5))
        await tulisGlb(path.join(PUBLIK, `dunia/gunung-${nama}${akhiran}.glb`), [{ nama: 'Gunung', idx: m.idx, attrs: m.attrs }], { bitPos: 16 })
    }
}

const mau = process.argv[2] ? [process.argv[2]] : Object.keys(TEMPAT)
await Promise.all(mau.map(buat))
