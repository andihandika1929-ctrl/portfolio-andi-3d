//tahap 1 kamar: perabot cc0 (poly haven) diringankan, ditaruh di ruangan, lalu disimpan mentah untuk dihitung cahayanya di Blender
//pakai: node scripts/dunia/kamar-benda.mjs   -> scripts/.out/kamar/benda/<nama>.glb + benda.{json,bin}
import fs from 'node:fs'
import path from 'node:path'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, flatten, join, prune, simplify, weld } from '@gltf-transform/functions'
import { MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { CACHE } from './alat.mjs'

const D = path.join(CACHE, 'aset/model'), K = path.join(CACHE, 'kamar/benda')
fs.mkdirSync(K, { recursive: true })

//p posisi, r putaran (derajat x,y,z), s skala, node: pilih sebagian, pusat: digeser supaya berdiri di titiknya
//sisa bagian segitiga yang disimpan, px ukuran tekstur, abu: warna dijadikan abu lalu dikali
const PENA = 'stationery_supplies'
const DAFTAR = [
    { nama: 'lampu-meja', id: 'desk_lamp_arm_01', sisa: 0.3, px: 512, abu: 0.32, p: [1.56, 0.765, 0.27], r: [0, 128, 0] },
    { nama: 'kursi', id: 'mid_century_lounge_chair', sisa: 1, px: 1024, p: [1.12, 0, 1.52], r: [0, 212, 0] },
    { nama: 'filodendron', id: 'potted_plant_02', sisa: 0.2, galat: 0.012, px: 512, p: [-0.27, 0, 0.42], r: [0, 40, 0], s: 0.98 },
    { nama: 'pachira', id: 'pachira_aquatica_01', node: /_d$/, pusat: true, sisa: 0.5, px: 512, p: [1.6, 0.3, 2.98], r: [0, 60, 0], s: 0.98 },
    { nama: 'sukulen', id: 'potted_plant_04', sisa: 0.75, px: 512, p: [1.76, 0.75, 0.63], r: [0, 20, 0], s: 0.8 },
    { nama: 'calathea', id: 'calathea_orbifolia_01', node: /_c$/, pusat: true, sisa: 0.5, px: 512, p: [-1.95, 0.715, 0.24], r: [0, 30, 0], s: 0.92 },
    { nama: 'buku', id: 'book_encyclopedia_set_01', sisa: 0.12, px: 1024, galat: 0.02, p: [0.2, 1.795, 0.115], r: [0, 0, 0], s: 0.98 },
    { nama: 'weker', id: 'alarm_clock_01', sisa: 0.5, px: 512, p: [0.14, 0.75, 0.2], r: [0, 24, 0], s: 0.86, pisah: true },
    { nama: 'kacamata', id: 'round_spectacles', sisa: 0.35, px: 256, abu: 0.25, p: [0.43, 0.789, 0.62], r: [0, 205, 0] },
    { nama: 'catatan', id: 'binder_notebook', node: /_closed$/, pusat: true, sisa: 0.3, px: 512, p: [0.42, 0.75, 0.58], r: [0, 82, 0] },
    { nama: 'gelas-pena', id: PENA, node: /pencilcup/, pusat: true, sisa: 1, px: 512, p: [0.4, 0.75, 0.24], r: [0, 0, 0], tekstur: 'pena' },
    { nama: 'pena-1', id: PENA, node: /pencil_new_a/, pusat: true, sisa: 1, p: [0.375, 0.76, 0.235], r: [4, 0, 80], tegak: true, tekstur: 'pena' },
    { nama: 'pena-2', id: PENA, node: /pencil_new_b/, pusat: true, sisa: 1, p: [0.415, 0.76, 0.23], r: [-9, 0, 97], tegak: true, tekstur: 'pena' },
    { nama: 'pena-3', id: PENA, node: /pen_blue/, pusat: true, sisa: 1, p: [0.405, 0.76, 0.255], r: [9, 0, 86], tegak: true, tekstur: 'pena' },
    { nama: 'pena-4', id: PENA, node: /pen_fancy/, pusat: true, sisa: 1, p: [0.53, 0.754, 0.57], r: [0, 74, 0], tekstur: 'pena' },
    { nama: 'lentera', id: 'wooden_lantern_01', sisa: 0.6, px: 512, p: [-1.07, 0.56, 0.24], r: [0, -18, 0], s: 0.82 },
    { nama: 'keranjang', id: 'wicker_basket_01', sisa: 0.35, galat: 0.02, px: 512, p: [1.6, 0, 2.98], r: [0, 60, 0], s: [1.25, 2.1, 1.6] },
]

await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const rad = (v) => (v * Math.PI) / 180
const linier = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)

async function buat(o) {
    const doc = await io.read(path.join(D, o.id, o.id + '.gltf'))
    const r = doc.getRoot()
    if (o.node) for (const n of r.listNodes()) if (n.getMesh() && !o.node.test(n.getName())) n.dispose()
    doc.createExtension(EXTTextureWebP).setRequired(true)
    const rata = new Map()
    await Promise.all(
        r.listTextures().map(async (t) => {
            const img = t.getImage()
            if (!img) return
            const pakai = r.listMaterials()
            const normal = pakai.some((m) => m.getNormalTexture() === t), dasar = pakai.some((m) => m.getBaseColorTexture() === t)
            let s = sharp(Buffer.from(img))
            if (o.px) s = s.resize(o.px, o.px, { fit: 'inside' })
            if (dasar && o.abu) s = s.modulate({ saturation: 0.12 }).linear(o.abu, 0)
            const b = await s.webp({ quality: normal ? 80 : 76, alphaQuality: 80 }).toBuffer()
            if (dasar) {
                const { channels } = await sharp(b).stats()
                rata.set(t, channels.slice(0, 3).map((c) => linier(c.mean / 255)))
            }
            t.setImage(new Uint8Array(b)).setMimeType('image/webp')
        }),
    )
    for (const e of r.listExtensionsUsed()) if (/specular|ior|transmission|volume/i.test(e.extensionName)) e.dispose()
    //jarum jam tetap terpisah supaya bisa diputar
    doc.setLogger(new Logger(Logger.Verbosity.ERROR))
    await doc.transform(dedup(), flatten(), ...(o.pisah ? [] : [join({ keepNamed: false })]), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: o.sisa, error: o.galat ?? 0.002 }), prune({ keepAttributes: true }))

    //penempatan
    const lo = new Vector3(1e9, 1e9, 1e9), hi = new Vector3(-1e9, -1e9, -1e9), v = new Vector3()
    const isi = r.listNodes().filter((n) => n.getMesh())
    for (const n of isi) {
        const m = new Matrix4().fromArray(n.getWorldMatrix())
        for (const p of n.getMesh().listPrimitives()) {
            const a = p.getAttribute('POSITION')
            for (let i = 0, e = []; i < a.getCount(); i++) {
                v.fromArray(a.getElement(i, e)).applyMatrix4(m)
                lo.min(v)
                hi.max(v)
            }
        }
    }
    const geser = new Vector3()
    if (o.pusat) geser.set(-(lo.x + hi.x) / 2, -lo.y, -(lo.z + hi.z) / 2)
    if (o.tegak) geser.set(-lo.x, -(lo.y + hi.y) / 2, -(lo.z + hi.z) / 2)
    const s = Array.isArray(o.s) ? o.s : [o.s ?? 1, o.s ?? 1, o.s ?? 1]
    const M = new Matrix4().compose(new Vector3(...o.p), new Quaternion().setFromEuler(new Euler(rad(o.r[0]), rad(o.r[1]), rad(o.r[2]), 'YXZ')), new Vector3(...s)).multiply(new Matrix4().makeTranslation(geser))
    const bagian = []
    let t = 0
    for (const n of isi) {
        const m = M.clone().multiply(new Matrix4().fromArray(n.getWorldMatrix()))
        n.setMatrix(m.toArray())
        n.setName(o.nama + (isi.length > 1 ? '_' + n.getName() : ''))
        const nm = new Matrix4().copy(m).invert().transpose()
        n.getMesh().listPrimitives().forEach((p, q) => {
            const a = p.getAttribute('POSITION'), b = p.getAttribute('NORMAL'), jml = a.getCount()
            const P = new Float32Array(jml * 3), N = new Float32Array(jml * 3), e = []
            for (let i = 0; i < jml; i++) {
                v.fromArray(a.getElement(i, e)).applyMatrix4(m).toArray(P, i * 3)
                v.fromArray(b.getElement(i, e)).transformDirection(nm).toArray(N, i * 3)
            }
            const mat = p.getMaterial(), f = mat.getBaseColorFactor()
            const c = (rata.get(mat.getBaseColorTexture()) ?? [1, 1, 1]).map((x, k) => x * f[k])
            const I = Uint32Array.from(p.getIndices().getArray())
            t += I.length / 3
            bagian.push({ benda: o.nama, node: n.getName(), prim: q, bahan: mat.getName(), tembus: mat.getAlphaMode() === 'BLEND', warna: c, P, N, I })
        })
    }
    await io.write(path.join(K, o.nama + '.glb'), doc)
    console.log(o.nama.padEnd(14), t, 'segitiga', isi.map((n) => n.getName()).join(' '), 'tinggi', ((hi.y - lo.y) * s[1]).toFixed(2))
    return bagian
}

//miniatur dua dunia proyek di rak: bangunan yang sama, dipadatkan jadi pajangan kecil
const WARNA = { plester: [0.78, 0.75, 0.68], batu: [0.32, 0.31, 0.29], bata: [0.36, 0.13, 0.08], kaca: [0.03, 0.04, 0.05], kayu: [0.2, 0.09, 0.04], jam: [0.85, 0.83, 0.76], logam: [0.18, 0.17, 0.15], ijuk: [0.045, 0.035, 0.03], ukir: [0.42, 0.2, 0.06], lampu: [0.8, 0.6, 0.3], nama: [0.3, 0.2, 0.1], cat: [0.3, 0.07, 0.05] }
function mini({ nama, dari, segitiga, tinggi, p, r }) {
    const f = path.join(CACHE, 'bangunan', dari), kepala = JSON.parse(fs.readFileSync(f + '.json', 'utf8')), bin = fs.readFileSync(f + '.bin')
    let o = 0
    const mesh = kepala.mesh.map((m) => {
        const P = new Float32Array(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + m.sudut * 12))
        o += m.sudut * 48
        return { nama: m.nama, P }
    })
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
    for (const m of mesh) for (let i = 0; i < m.P.length; i++) (lo[i % 3] = Math.min(lo[i % 3], m.P[i])), (hi[i % 3] = Math.max(hi[i % 3], m.P[i]))
    const s = tinggi / (hi[1] - lo[1]), total = mesh.reduce((a, m) => a + m.P.length / 9, 0)
    const M = new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(0, rad(r), 0)), new Vector3(s, s, s)).multiply(new Matrix4().makeTranslation(-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2))
    const P = [], N = [], C = []
    const a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3()
    for (const m of mesh) {
        const peta = new Map(), pos = [], idx = new Uint32Array(m.P.length / 3)
        for (let i = 0; i < idx.length; i++) {
            const k = [0, 1, 2].map((q) => Math.round(m.P[i * 3 + q] * 100)).join()
            let v = peta.get(k)
            if (v === undefined) {
                peta.set(k, (v = pos.length / 3))
                pos.push(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2])
            }
            idx[i] = v
        }
        const mau = Math.min(idx.length, Math.max(12, Math.floor((segitiga * (idx.length / 3)) / total)) * 3)
        const [out] = MeshoptSimplifier.simplifySloppy(idx, new Float32Array(pos), 3, null, mau, 0.05)
        for (let i = 0; i < out.length; i += 3) {
            a.fromArray(pos, out[i] * 3).applyMatrix4(M)
            b.fromArray(pos, out[i + 1] * 3).applyMatrix4(M)
            c.fromArray(pos, out[i + 2] * 3).applyMatrix4(M)
            n.copy(b).sub(a).cross(c.clone().sub(a))
            if (n.lengthSq() < 1e-16) continue
            n.normalize()
            for (const q of [a, b, c]) {
                P.push(q.x, q.y, q.z)
                N.push(n.x, n.y, n.z)
                C.push(...WARNA[m.nama])
            }
        }
    }
    console.log(nama.padEnd(14), P.length / 9, 'segitiga, tinggi', tinggi)
    return { benda: nama, node: nama, prim: 0, bahan: 'mini', tembus: false, warna: [1, 1, 1], C: new Float32Array(C), P: new Float32Array(P), N: new Float32Array(N), I: Uint32Array.from({ length: P.length / 3 }, (_, i) => i) }
}

const semua = (await Promise.all(DAFTAR.map(buat))).flat()
semua.push(mini({ nama: 'mini-jam', dari: 'jam', segitiga: 5200, tinggi: 0.33, p: [1.5, 1.796, 0.13], r: 28 }), mini({ nama: 'mini-rumah', dari: 'rumah', segitiga: 5200, tinggi: 0.2, p: [1.06, 1.796, 0.135], r: 14 }))
const potong = []
const kepala = semua.map(({ P, N, I, C, ...x }) => {
    potong.push(Buffer.from(P.buffer), Buffer.from(N.buffer), Buffer.from(I.buffer))
    if (C) potong.push(Buffer.from(C.buffer))
    return { ...x, titik: P.length / 3, sudut: I.length, berwarna: !!C }
})
fs.writeFileSync(path.join(CACHE, 'kamar/benda.bin'), Buffer.concat(potong))
fs.writeFileSync(path.join(CACHE, 'kamar/benda.json'), JSON.stringify(kepala))
console.log('jumlah', kepala.reduce((a, b) => a + b.titik, 0), 'titik', kepala.reduce((a, b) => a + b.sudut / 3, 0), 'segitiga')
