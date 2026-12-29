//ubah tekstur mentah poly haven jadi pasangan ringan untuk web:
//  <nama>-c.avif = warna, <nama>-n.avif = normal xy (R,G) + kekasaran (B). versi -k = kecil untuk HP
//pakai: node scripts/dunia/tekstur.mjs [nama ...]
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { AKAR, PUBLIK } from './alat.mjs'

const SUMBER = path.join(AKAR, 'scripts/.out/aset/tex')
const KELUAR = path.join(PUBLIK, 'dunia/tex')
fs.mkdirSync(KELUAR, { recursive: true })

//nama di web: [id poly haven, ukuran, mutu warna, terang (pengali warna, opsional), jenuh (0 = abu, opsional)]
const DAFTAR = {
    rumput: ['leafy_grass', 1024, 55],
    lumpur: ['brown_mud_leaves_01', 1024, 55],
    tanah: ['brown_mud_03', 1024, 55],
    batu: ['grey_stone_path', 1024, 55],
    'dinding-batu': ['mossy_stone_wall', 1024, 55],
    cadas: ['rock_boulder_cracked', 1024, 52],
    kelapa: ['palm_bark', 512, 55],
    ijuk: ['thatch_roof_angled', 1024, 58],
    kayu: ['dark_wooden_planks', 1024, 55],
    granit: ['granite_tile', 1024, 55],
    ubin: ['large_grey_tiles', 1024, 55],
    tebing: ['rock_face_03', 1024, 52],
    plester: ['painted_plaster_wall', 1024, 55, 1.36],
    //kamar
    parket: ['herringbone_parquet', 1024, 56],
    walnut: ['walnut_veneer', 1024, 58, 0.92, 1.25],
    oak: ['oak_veneer_01', 1024, 54, 1.25, 0.8],
    karpet: ['curly_teddy_natural', 512, 55, 1, 0.45],
    kulit: ['fabric_leather_02', 512, 55, 1.6, 0],
    linen: ['hessian_230', 512, 55, 1.55, 0.15],
}

export async function pasangan(nama, [id, px, mutu, terang = 1, jenuh = 1]) {
    const f = (n) => path.join(SUMBER, id, n + '.jpg')
    for (const [ukuran, akhiran] of [[px, ''], [Math.max(256, px / 2), '-k']]) {
        const warna = sharp(f('diff')).resize(ukuran, ukuran).modulate({ saturation: jenuh || 0.0001 }).linear(terang, 0).avif({ quality: mutu, chromaSubsampling: '4:4:4', effort: 4 }).toFile(path.join(KELUAR, `${nama}-c${akhiran}.avif`))
        const [n, a] = await Promise.all(['nor', 'arm'].map((k) => sharp(f(k)).resize(ukuran, ukuran).removeAlpha().raw().toBuffer()))
        const b = Buffer.alloc(ukuran * ukuran * 3)
        for (let i = 0; i < ukuran * ukuran; i++) {
            b[i * 3] = n[i * 3]
            b[i * 3 + 1] = n[i * 3 + 1]
            b[i * 3 + 2] = a[i * 3 + 1]
        }
        await Promise.all([
            warna,
            sharp(b, { raw: { width: ukuran, height: ukuran, channels: 3 } }).avif({ quality: 62, chromaSubsampling: '4:4:4', effort: 4 }).toFile(path.join(KELUAR, `${nama}-n${akhiran}.avif`)),
        ])
    }
    const kb = (s) => (fs.statSync(path.join(KELUAR, `${nama}-${s}.avif`)).size / 1024).toFixed(0)
    console.log(nama.padEnd(16), 'warna', kb('c'), 'KB, normal', kb('n'), 'KB')
}

const mau = process.argv.slice(2)
await Promise.all(Object.entries(DAFTAR).filter(([k]) => !mau.length || mau.includes(k)).map(([k, v]) => pasangan(k, v)))
