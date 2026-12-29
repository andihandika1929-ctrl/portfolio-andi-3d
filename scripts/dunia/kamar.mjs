//tahap 3 kamar: hasil Blender -> public/dunia/kamar.glb + peta cahaya. pakai: node scripts/dunia/kamar.mjs [peta|bentuk]
import fs from 'node:fs'
import path from 'node:path'
import { Document, Logger, PropertyType } from '@gltf-transform/core'
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions'
import { dedup, mergeDocuments, quantize, reorder, unpartition } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'
import { CACHE, PUBLIK, io } from './alat.mjs'

const K = path.join(CACHE, 'kamar'), O = path.join(PUBLIK, 'dunia')
const hanya = process.argv[2]
const baca = (f) => JSON.parse(fs.readFileSync(path.join(K, f), 'utf8'))

//.npy sederhana (float16/float32, urutan c)
function npy(file) {
    const b = fs.readFileSync(path.join(K, file)), n = b.readUInt16LE(8), h = b.toString('latin1', 10, 10 + n)
    const bentuk = h.match(/'shape': \(([^)]*)\)/)[1].split(',').filter((x) => x.trim()).map(Number)
    const isi = b.buffer.slice(b.byteOffset + 10 + n, b.byteOffset + b.length)
    if (h.includes("'<f4'")) return { bentuk, data: new Float32Array(isi) }
    const u = new Uint16Array(isi), f = new Float32Array(u.length)
    const T = new Float32Array(65536)
    for (let i = 0; i < 65536; i++) {
        const s = i >> 15 ? -1 : 1, e = (i >> 10) & 31, m = i & 1023
        T[i] = e === 0 ? s * m * 2 ** -24 : e === 31 ? 0 : s * (1 + m / 1024) * 2 ** (e - 15)
    }
    for (let i = 0; i < u.length; i++) f[i] = T[u[i]]
    return { bentuk, data: f }
}

const LAPIS = ['lampu', 'layar', 'malam', 'fajar']
//lapis yang ditambah pantulan sinar langsungnya: [berkas utama, pantulan, kuat]
const SUSUN = { malam: ['malam', 'bulan', 1], fajar: ['langit', 'surya', 0.55] }
const terang = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const GAMMA = 2.4

// ====== peta cahaya ======
const info = {}
async function peta() {
    const baca1 = (n) => npy(fs.existsSync(path.join(K, `halus-${n}.npy`)) ? `halus-${n}.npy` : `cahaya-${n}.npy`)
    await Promise.all(
        LAPIS.map(async (n) => {
            const [utama, pantul, kuat] = SUSUN[n] ?? [n]
            const a = baca1(utama), [H, W] = a.bentuk, c = a.bentuk[2]
            const s = pantul ? baca1(pantul) : null
            const E = new Float32Array(W * H * 3), L = []
            for (let i = 0; i < W * H; i++) {
                for (let q = 0; q < 3; q++) E[i * 3 + q] = Math.PI * Math.max(0, a.data[i * c + q] + (s ? s.data[i * c + q] * kuat : 0))
                const t = terang(E[i * 3], E[i * 3 + 1], E[i * 3 + 2])
                if (t > 0 && i % 7 === 0) L.push(t)
            }
            L.sort((x, y) => x - y)
            const maks = L[Math.floor(L.length * 0.988)] * 1.1
            info[n] = { maks: +maks.toFixed(4), tengah: +L[L.length >> 1].toFixed(4) }
            const B = Buffer.alloc(W * H * 3)
            let r = 1
            for (let i = 0; i < B.length; i++) {
                //butiran kecil mencegah garis-garis di gradasi halus
                r = (r * 16807) % 2147483647
                B[i] = Math.max(0, Math.min(255, Math.floor(255 * Math.min(1, E[i] / maks) ** (1 / GAMMA) + r / 2147483647)))
            }
            const g = sharp(B, { raw: { width: W, height: H, channels: 3 } })
            await Promise.all([
                g.clone().avif({ quality: 72, chromaSubsampling: '4:4:4', effort: 4 }).toFile(path.join(O, `kamar-${n}.avif`)),
                g.clone().resize(W / 2, H / 2, { kernel: 'cubic' }).avif({ quality: 68, chromaSubsampling: '4:4:4', effort: 4 }).toFile(path.join(O, `kamar-${n}-k.avif`)),
                g.clone().png().toFile(path.join(K, `lihat-${n}.png`)),
            ])
        }),
    )
    console.log('peta', info, LAPIS.map((n) => (fs.statSync(path.join(O, `kamar-${n}.avif`)).size / 1024).toFixed(0) + ' KB').join(' '))
}
await peta()
if (hanya === 'peta') {
    fs.writeFileSync(path.join(K, 'info.json'), JSON.stringify(info))
}

// ====== cahaya per titik ======
const TL = npy('titik-lampu.npy') // [sudut, 5, 3]
const nl = TL.bentuk[1], sumber = baca('lampu.json').lapis, sudutV = baca('lampu.json').sudut_v
const cahaya = (i) => {
    const g = (n) => {
        const o = (i * nl + sumber.indexOf(n)) * 3
        return Math.PI * terang(TL.data[o], TL.data[o + 1], TL.data[o + 2])
    }
    return LAPIS.map((n) => {
        const [utama, pantul, kuat] = SUSUN[n] ?? [n]
        return g(utama) + (pantul ? g(pantul) * kuat : 0)
    })
}
const maksT = LAPIS.map((_, q) => {
    const a = []
    for (let i = 0; i < TL.bentuk[0]; i += 5) a.push(cahaya(i)[q])
    a.sort((x, y) => x - y)
    return a[Math.floor(a.length * 0.985)] * 1.1
})
const kode = (v, q) => Math.round(255 * Math.min(1, Math.max(0, v / maksT[q])) ** (1 / GAMMA))
console.log('titik maks', maksT.map((v) => v.toFixed(2)))

function gabung(kolom, n, kunci) {
    const map = new Map(), idx = new Uint32Array(n), pilih = []
    for (let i = 0; i < n; i++) {
        const k = kunci(i)
        let v = map.get(k)
        if (v === undefined) {
            map.set(k, (v = pilih.length))
            pilih.push(i)
        }
        idx[i] = v
    }
    return { idx, attrs: Object.fromEntries(Object.entries(kolom).map(([nama, [a, s]]) => { const b = new a.constructor(pilih.length * s); pilih.forEach((i, j) => { for (let c = 0; c < s; c++) b[j * s + c] = a[i * s + c] }); return [nama, [b, s]] })), pilih }
}
function belah(nama, lebar) {
    const kep = baca(nama + '.json'), b = fs.readFileSync(path.join(K, nama + '.bin')), f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
    const total = kep.mesh.reduce((a, m) => a + m.sudut, 0)
    let o = 0
    const kol = lebar.map((s) => { const r = { a: f.subarray(o, o + total * s), s }; o += total * s; return r })
    let mulai = 0
    return { kep, mesh: kep.mesh.map((m) => { const r = { ...m, mulai, kol: kol.map(({ a, s }) => a.slice(mulai * s, (mulai + m.sudut) * s)) }; mulai += m.sudut; return r }) }
}
const bulat = (a, i, s, k) => { let t = ''; for (let c = 0; c < s; c++) t += Math.round(a[i * s + c] * k) + ','; return t }

const doc = new Document().setLogger(new Logger(Logger.Verbosity.ERROR))
const buf = doc.createBuffer(), scene = doc.createScene()
const TIPE = { 1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' }
const tambah = (nama, { idx, attrs }) => {
    const p = doc.createPrimitive().setIndices(doc.createAccessor().setType('SCALAR').setArray(idx).setBuffer(buf))
    for (const [k, [a, s]] of Object.entries(attrs)) p.setAttribute(k, doc.createAccessor().setType(TIPE[s]).setArray(a).setNormalized(!(a instanceof Float32Array)).setBuffer(buf))
    scene.addChild(doc.createNode(nama).setMesh(doc.createMesh(nama).addPrimitive(p)))
}
//uv kasar digeser ke positif lalu dibagi 16 (dikembalikan di web)
const uv16 = (U) => {
    let u0 = 1e9, v0 = 1e9
    for (let i = 0; i < U.length; i += 2) (u0 = Math.min(u0, U[i])), (v0 = Math.min(v0, U[i + 1]))
    const a = u0 < 0 ? Math.ceil(-u0) : 0, b = v0 < 0 ? Math.ceil(-v0) : 0
    return U.map((v, i) => (v + (i % 2 ? b : a)) / 16)
}

const st = belah('statis', [3, 3, 2, 2, 3])
for (const m of st.mesh) {
    const [P, N, U, L, C] = m.kol
    const u = uv16(U)
    tambah('S_' + m.nama, gabung({ POSITION: [P, 3], NORMAL: [N, 3], TEXCOORD_0: [u, 2], TEXCOORD_1: [L, 2], COLOR_0: [C, 3] }, m.sudut, (i) => bulat(P, i, 3, 10000) + bulat(N, i, 3, 60) + bulat(U, i, 2, 2000) + bulat(L, i, 2, 16000) + bulat(C, i, 3, 200)))
}
const tt = belah('titik', [3, 3, 2, 3])
for (const m of tt.mesh) {
    const [P, N, U, C] = m.kol
    //rata-rata cahaya semua sudut yang berbagi titik & arah yang sama
    const kum = new Map(), kn = []
    for (let i = 0; i < m.sudut; i++) {
        const k = bulat(P, i, 3, 10000) + bulat(N, i, 3, 20), c = cahaya(m.mulai + i)
        kn.push(k)
        const e = kum.get(k) ?? [0, 0, 0, 0, 0]
        for (let q = 0; q < 4; q++) e[q] += c[q]
        e[4]++
        kum.set(k, e)
    }
    const E = new Uint8Array(m.sudut * 4)
    kn.forEach((k, i) => { const e = kum.get(k); for (let q = 0; q < 4; q++) E[i * 4 + q] = kode(e[q] / e[4], q) })
    tambah('V_' + m.nama, gabung({ POSITION: [P, 3], NORMAL: [N, 3], TEXCOORD_0: [uv16(U), 2], COLOR_0: [C, 3], _LAMPU: [E, 4] }, m.sudut, (i) => kn[i] + bulat(U, i, 2, 2000) + bulat(C, i, 3, 200)))
}

// ====== perabot ======
doc.createExtension(EXTTextureWebP).setRequired(true)
let sudut = sudutV
const kepala = baca('benda.json'), cache = new Map()
const rawB = fs.readFileSync(path.join(K, 'benda.bin'))
let ob = 0
for (const b of kepala) {
    const P = new Float32Array(rawB.buffer.slice(rawB.byteOffset + ob, rawB.byteOffset + ob + b.titik * 12))
    ob += b.titik * 12
    const N = new Float32Array(rawB.buffer.slice(rawB.byteOffset + ob, rawB.byteOffset + ob + b.titik * 12))
    ob += b.titik * 12
    const I = new Uint32Array(rawB.buffer.slice(rawB.byteOffset + ob, rawB.byteOffset + ob + b.sudut * 4))
    ob += b.sudut * 4
    const C = b.berwarna ? new Float32Array(rawB.buffer.slice(rawB.byteOffset + ob, rawB.byteOffset + ob + b.titik * 12)) : null
    if (C) ob += b.titik * 12
    const kum = new Float32Array(b.titik * 5)
    I.forEach((v, i) => { const c = cahaya(sudut + i); for (let q = 0; q < 4; q++) kum[v * 5 + q] += c[q]; kum[v * 5 + 4]++ })
    sudut += b.sudut
    const E = new Uint8Array(b.titik * 4)
    for (let v = 0; v < b.titik; v++) for (let q = 0; q < 4; q++) E[v * 4 + q] = kode(kum[v * 5 + q] / (kum[v * 5 + 4] || 1), q)
    if (b.berwarna) {
        tambah('V_mini_' + b.benda, gabung({ POSITION: [P, 3], NORMAL: [N, 3], COLOR_0: [C, 3], _LAMPU: [E, 4] }, b.titik, (i) => i))
        continue
    }
    if (!cache.has(b.benda)) {
        const d = await io().read(path.join(K, 'benda', b.benda + '.glb'))
        cache.set(b.benda, d)
    }
    const d = cache.get(b.benda), n = d.getRoot().listNodes().find((x) => x.getName() === b.node)
    const p = n.getMesh().listPrimitives()[b.prim]
    if (p.getAttribute('POSITION').getCount() !== b.titik) throw new Error('jumlah titik beda ' + b.node)
    p.setAttribute('_LAMPU', d.createAccessor().setType('VEC4').setArray(E).setNormalized(true).setBuffer(d.getRoot().listBuffers()[0]))
}
for (const [nama, d] of cache) {
    for (const s of d.getRoot().listScenes()) s.setName(nama)
    mergeDocuments(doc, d)
}
//semua isi pindah ke satu scene
for (const s of doc.getRoot().listScenes()) if (s !== scene) { for (const n of s.listChildren()) scene.addChild(n); s.dispose() }
doc.getRoot().setDefaultScene(scene)
doc.createExtension(KHRMeshQuantization).setRequired(true)
await doc.transform(unpartition(), dedup({ propertyTypes: [PropertyType.TEXTURE, PropertyType.MATERIAL] }), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^[^_]/, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14, quantizeColor: 8 }))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
const file = path.join(O, 'kamar.glb')
await io().write(file, doc)
fs.writeFileSync(path.join(PUBLIK, '../src/sets/room/data.json'), JSON.stringify({ peta: LAPIS.map((n) => info[n].maks), titik: maksT.map((v) => +v.toFixed(4)), polaroid: st.kep.polaroid, letak: st.kep.titik, ruang: st.kep.ruang }))
const tex = doc.getRoot().listTextures().reduce((a, t) => a + t.getImage().length, 0)
console.log('kamar.glb', (fs.statSync(file).size / 1024).toFixed(0) + ' KB (tekstur ' + (tex / 1024).toFixed(0) + ' KB),', doc.getRoot().listMeshes().length, 'mesh', doc.getRoot().listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((x, p) => x + p.getIndices().getCount() / 3, 0), 0), 'segitiga')
