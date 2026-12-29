//bangunan dari Blender -> glb ringan. pakai: node scripts/dunia/bangunan.mjs rumah [--lewati-blender] [tanpa-ao]
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { AKAR, CACHE, PUBLIK, tulisGlb } from './alat.mjs'

const [nama, ...opsi] = process.argv.slice(2)
if (!opsi.includes('--lewati-blender')) {
    const r = spawnSync(process.env.BLENDER || 'D:\\blender.exe', ['-b', '--factory-startup', '--python-exit-code', '1', '--python', path.join(AKAR, `scripts/dunia/bl/${nama}.py`), '--', ...opsi], { encoding: 'utf8' })
    const log = (r.stdout + r.stderr).split('\n').filter((l) => /KIT|LAMPU|Error|Traceback|File "|^\s{4}|tanpa gpu/.test(l))
    console.log(log.join('\n'))
    if (r.status !== 0) {
        console.error('Blender gagal, kode', r.status)
        process.exit(1)
    }
}
const f = path.join(CACHE, 'bangunan', nama)
const kepala = JSON.parse(fs.readFileSync(f + '.json', 'utf8'))
const bin = fs.readFileSync(f + '.bin')
let o = 0
const ambil = (T, n) => {
    const a = new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n * 4))
    o += n * 4
    return a
}
const mentah = kepala.mesh.map(({ nama, sudut }) => ({ nama, n: sudut, P: ambil(Float32Array, sudut * 3), N: ambil(Float32Array, sudut * 3), U: ambil(Float32Array, sudut * 2), C: ambil(Float32Array, sudut * 3), K: ambil(Uint32Array, sudut) }))
const keping = ambil(Float32Array, kepala.keping * 4)
const garis = ambil(Float32Array, kepala.garis * 7)

//pusat keping disimpan 0..1 terhadap kotak pembatas
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
for (let i = 0; i < keping.length; i += 4)
    for (let c = 0; c < 3; c++) {
        lo[c] = Math.min(lo[c], keping[i + c])
        hi[c] = Math.max(hi[c], keping[i + c])
    }
const u16 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)

const meshes = mentah.map((m) => {
    //satukan sudut yang persis sama
    const map = new Map(), idx = new Uint32Array(m.n), pilih = []
    for (let i = 0; i < m.n; i++) {
        const k = [
            m.K[i],
            ...[0, 1, 2].map((c) => Math.round(m.P[i * 3 + c] * 2000)),
            ...[0, 1, 2].map((c) => Math.round(m.N[i * 3 + c] * 60)),
            Math.round(m.U[i * 2] * 2000),
            Math.round(m.U[i * 2 + 1] * 2000),
            Math.round(m.C[i * 3] * 24),
        ].join()
        let v = map.get(k)
        if (v === undefined) {
            map.set(k, (v = pilih.length))
            pilih.push(i)
        }
        idx[i] = v
    }
    const n = pilih.length
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3), Z = new Uint16Array(n * 3), O = new Uint16Array(n)
    //uv digeser positif lalu dibagi 32 (dikembalikan di shader)
    let u0 = 1e9, v0 = 1e9
    for (const i of pilih) {
        u0 = Math.min(u0, m.U[i * 2])
        v0 = Math.min(v0, m.U[i * 2 + 1])
    }
    const gu = u0 < 0 ? Math.ceil(-u0) : 0, gv = v0 < 0 ? Math.ceil(-v0) : 0
    pilih.forEach((i, q) => {
        for (let c = 0; c < 3; c++) {
            P[q * 3 + c] = m.P[i * 3 + c]
            N[q * 3 + c] = m.N[i * 3 + c]
            C[q * 3 + c] = m.C[i * 3 + c]
            Z[q * 3 + c] = u16((keping[m.K[i] * 4 + c] - lo[c]) / (hi[c] - lo[c] || 1))
        }
        U[q * 2] = (m.U[i * 2] + gu) / 32
        U[q * 2 + 1] = (m.U[i * 2 + 1] + gv) / 32
        O[q] = u16(keping[m.K[i] * 4 + 3] / 8)
    })
    if (Math.max(...[0, 1].map((c) => pilih.reduce((a, _, q) => Math.max(a, U[q * 2 + c]), 0))) > 1) console.warn('uv lewat batas di', m.nama)
    return { nama: m.nama, idx, attrs: { POSITION: [P, 3], NORMAL: [N, 3], TEXCOORD_0: [U, 2], COLOR_0: [C, 3], _CENTER: [Z, 3], _ORDER: [O, 1] }, extras: { lo, hi } }
})
if (kepala.garis) {
    const P = new Float32Array(kepala.garis * 6), O = new Uint16Array(kepala.garis * 2)
    for (let i = 0; i < kepala.garis; i++) {
        P.set(garis.subarray(i * 7, i * 7 + 6), i * 6)
        O[i * 2] = O[i * 2 + 1] = u16(garis[i * 7 + 6] / 8)
    }
    meshes.push({ nama: 'Garis', attrs: { POSITION: [P, 3], _ORDER: [O, 1] } })
}
await tulisGlb(path.join(PUBLIK, `dunia/${nama}.glb`), meshes, { bitPos: 16, bitUv: 16 })
