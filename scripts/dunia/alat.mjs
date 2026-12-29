//alat bersama untuk membuat data dunia: noise, acak berbenih, ubin ketinggian asli, penulis glb
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions'
import { quantize, reorder } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'

export const AKAR = path.resolve(import.meta.dirname, '../..')
export const CACHE = path.join(AKAR, 'scripts/.out')
export const PUBLIK = path.join(AKAR, 'public')

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
}

//acak berbenih (mulberry32): hasil selalu sama tiap dijalankan
export function acak(seed) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

//noise gradien 2d + fbm
export function buatNoise(seed) {
    const r = acak(seed)
    const p = new Uint8Array(512)
    const s = Array.from({ length: 256 }, (_, i) => i)
    for (let i = 255; i > 0; i--) {
        const j = Math.floor(r() * (i + 1))
        ;[s[i], s[j]] = [s[j], s[i]]
    }
    for (let i = 0; i < 512; i++) p[i] = s[i & 255]
    const G = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2), Math.sin((i / 16) * Math.PI * 2)])
    const f = (t) => t * t * t * (t * (t * 6 - 15) + 10)
    const n2 = (x, y) => {
        const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y
        const g = (i, j, a, b) => {
            const q = G[p[p[(X + i) & 255] + ((Y + j) & 255)] & 15]
            return q[0] * a + q[1] * b
        }
        const U = f(u), V = f(v)
        return 1.45 * lerp(lerp(g(0, 0, u, v), g(1, 0, u - 1, v), U), lerp(g(0, 1, u, v - 1), g(1, 1, u - 1, v - 1), U), V)
    }
    const fbm = (x, y, o = 4, gain = 0.5, lac = 2.03) => {
        let a = 1, s = 0, w = 0
        for (let i = 0; i < o; i++) {
            s += a * n2(x, y)
            w += a
            a *= gain
            x = x * lac + 17.3
            y = y * lac - 9.1
        }
        return s / w
    }
    return { n2, fbm }
}

//====== ketinggian asli (ubin terrarium, data terbuka) ======
const merc = (z, lat, lon) => {
    const n = 2 ** z * 256
    const la = (lat * Math.PI) / 180
    return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2) * n]
}

export async function dem(lat, lon, z, r) {
    const dir = path.join(CACHE, 'dem')
    fs.mkdirSync(dir, { recursive: true })
    const [X, Y] = merc(z, lat, lon)
    const x0 = Math.floor(X / 256) - r, y0 = Math.floor(Y / 256) - r, N = 2 * r + 1, S = N * 256
    const H = new Float32Array(S * S)
    await Promise.all(
        Array.from({ length: N * N }, async (_, i) => {
            const tx = i % N, ty = Math.floor(i / N)
            const f = path.join(dir, `${z}_${x0 + tx}_${y0 + ty}.png`)
            if (!fs.existsSync(f)) {
                const res = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x0 + tx}/${y0 + ty}.png`)
                if (!res.ok) throw new Error('ubin gagal ' + res.status)
                fs.writeFileSync(f, Buffer.from(await res.arrayBuffer()))
            }
            const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true })
            for (let y = 0; y < 256; y++)
                for (let x = 0; x < 256; x++) {
                    const k = (y * 256 + x) * info.channels
                    H[(ty * 256 + y) * S + tx * 256 + x] = data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768
                }
        }),
    )
    const mpp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z
    //data satelit kadang punya "duri": titik yang jauh lebih tinggi/rendah dari sekelilingnya. ganti dengan nilai tengah tetangga
    const asli = H.slice(), batas = 2.4 * mpp + 25
    for (let y = 3; y < S - 3; y++)
        for (let x = 3; x < S - 3; x++) {
            const i = y * S + x, t = [asli[i - 3], asli[i + 3], asli[i - 3 * S], asli[i + 3 * S], asli[i - 2 - 2 * S], asli[i + 2 - 2 * S], asli[i - 2 + 2 * S], asli[i + 2 + 2 * S]]
            const m = (t[0] + t[1] + t[2] + t[3] + t[4] + t[5] + t[6] + t[7]) / 8
            if (Math.abs(asli[i] - m) < batas) continue
            t.sort((a, b) => a - b)
            H[i] = (t[3] + t[4]) / 2
        }
    const cx = X - x0 * 256, cy = Y - y0 * 256
    //ambil tinggi di jarak (timur, utara) meter dari titik pusat; null kalau di luar ubin
    const ambil = (timur, utara) => {
        const x = cx + timur / mpp, y = cy - utara / mpp
        if (x < 1 || y < 1 || x > S - 2 || y > S - 2) return null
        const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j
        return lerp(lerp(H[j * S + i], H[j * S + i + 1], u), lerp(H[(j + 1) * S + i], H[(j + 1) * S + i + 1], u), v)
    }
    return { ambil, mpp }
}

//====== glb ======
await MeshoptEncoder.ready
await MeshoptDecoder.ready
await MeshoptSimplifier.ready
export { MeshoptSimplifier }

export const io = () =>
    new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })

//sederhanakan mesh lalu buang titik yang tidak terpakai. attrs: { nama: [array, ukuran] }
export function sederhanakan(idx, pos, target, galat, kunci) {
    const [out, err] = MeshoptSimplifier.simplify(idx, pos, 3, Math.floor(target / 3) * 3, galat, kunci ? ['LockBorder'] : [])
    return { idx: out, err }
}

export function padatkan(idx, attrs) {
    const n = attrs.POSITION[0].length / 3
    const map = new Int32Array(n).fill(-1)
    let c = 0
    const I = new Uint32Array(idx.length)
    for (let i = 0; i < idx.length; i++) {
        const v = idx[i]
        if (map[v] < 0) map[v] = c++
        I[i] = map[v]
    }
    const out = {}
    for (const [k, [a, s]] of Object.entries(attrs)) {
        const b = new Float32Array(c * s)
        for (let v = 0; v < n; v++) if (map[v] >= 0) for (let q = 0; q < s; q++) b[map[v] * s + q] = a[v * s + q]
        out[k] = [b, s]
    }
    return { idx: I, attrs: out, n: c }
}

export function normalHalus(idx, pos) {
    const n = new Float32Array(pos.length)
    for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3
        const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
        const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
        for (const k of [a, b, c]) {
            n[k] += x
            n[k + 1] += y
            n[k + 2] += z
        }
    }
    for (let i = 0; i < n.length; i += 3) {
        const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
        n[i] /= l
        n[i + 1] /= l
        n[i + 2] /= l
    }
    return n
}

//meshes: [{ nama, idx, attrs }] -> file glb terkompres meshopt
export async function tulisGlb(file, meshes, { bitPos = 16, bitUv = 12 } = {}) {
    const doc = new Document()
    const buf = doc.createBuffer()
    const scene = doc.createScene()
    const TIPE = { 1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' }
    for (const m of meshes) {
        const prim = doc.createPrimitive().setMode(m.idx ? 4 : 0)
        if (m.idx) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(m.idx).setBuffer(buf))
        for (const [k, [a, s]] of Object.entries(m.attrs)) prim.setAttribute(k, doc.createAccessor().setType(TIPE[s]).setArray(a).setNormalized(!(a instanceof Float32Array)).setBuffer(buf))
        scene.addChild(doc.createNode(m.nama).setMesh(doc.createMesh(m.nama).addPrimitive(prim)).setExtras(m.extras ?? {}))
    }
    doc.createExtension(KHRMeshQuantization).setRequired(true)
    await doc.transform(...(meshes.some((m) => m.idx) ? [reorder({ encoder: MeshoptEncoder, target: 'size' })] : []), quantize({ pattern: /^[^_]/, quantizePosition: bitPos, quantizeNormal: 10, quantizeTexcoord: bitUv, quantizeColor: 8 }))
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
    fs.mkdirSync(path.dirname(file), { recursive: true })
    await io().write(file, doc)
    console.log(path.relative(AKAR, file), (fs.statSync(file).size / 1024).toFixed(0) + ' KB', meshes.map((m) => (m.idx ? `${m.nama}:${m.idx.length / 3} segitiga` : `${m.nama}:${m.attrs.POSITION[0].length / 3} titik`)).join(', '))
}
