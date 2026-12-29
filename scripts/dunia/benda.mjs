//benda cc0 (poly haven) diperkecil untuk web: segitiga dikurangi, tekstur jadi webp, geometri dipadatkan
//pakai: node scripts/dunia/benda.mjs [nama ...]   -> public/dunia/benda/<nama>.glb
import fs from 'node:fs'
import path from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, flatten, join, meshopt, prune, simplify, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { CACHE, PUBLIK } from './alat.mjs'

const D = path.join(CACHE, 'aset/model'), KELUAR = path.join(PUBLIK, 'dunia/benda')
fs.mkdirSync(KELUAR, { recursive: true })

//nama di web: { id, sisa: bagian segitiga yang disimpan, px: ukuran tekstur, galat, gabung, buang: nama node yang tidak dipakai }
const DAFTAR = {
    'lampu-jalan': { id: 'street_lamp_01', sisa: 0.18, px: 512, galat: 0.002, gabung: true },
    semak: { id: 'shrub_02', sisa: 0.6, px: 512, galat: 0.01 },
}

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])

async function buat(nama) {
    const o = DAFTAR[nama]
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
    const doc = await io.read(path.join(D, o.id, o.id + '.gltf'))
    const r = doc.getRoot()
    if (o.buang) for (const n of r.listNodes()) if (o.buang.test(n.getName())) n.dispose()
    //tekstur diganti webp kecil (ekstensi khusus yang tidak perlu dibuang)
    doc.createExtension(EXTTextureWebP).setRequired(true)
    await Promise.all(
        r.listTextures().map(async (t) => {
            const img = t.getImage()
            if (!img) return
            const normal = r.listMaterials().some((m) => m.getNormalTexture() === t)
            t.setImage(new Uint8Array(await sharp(Buffer.from(img)).resize(o.px, o.px, { fit: 'inside' }).webp({ quality: normal ? 82 : 78, alphaQuality: 80 }).toBuffer())).setMimeType('image/webp')
        }),
    )
    for (const e of r.listExtensionsUsed()) if (/specular|ior|transmission|volume/i.test(e.extensionName)) e.dispose()
    await doc.transform(dedup(), ...(o.gabung ? [flatten(), join()] : []), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: o.sisa, error: o.galat }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
    const file = path.join(KELUAR, nama + '.glb')
    await io.write(file, doc)
    let t = 0
    for (const m of r.listMeshes()) for (const p of m.listPrimitives()) t += p.getIndices().getCount() / 3
    console.log(nama.padEnd(16), (fs.statSync(file).size / 1024).toFixed(0) + ' KB', t, 'segitiga', r.listNodes().map((n) => n.getName()).join(' '))
}

const mau = process.argv.slice(2)
await Promise.all(Object.keys(DAFTAR).filter((n) => !mau.length || mau.includes(n)).map(buat))
