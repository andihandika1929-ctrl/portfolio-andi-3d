//ambil ketinggian Sumatra & ujung barat Jawa (proyeksi mercator) untuk peta kayu berlapis di dinding kamar
//keluaran: scripts/.out/peta/sumatra.{bin,json}
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { CACHE } from './alat.mjs'

const Z = 7, B = { barat: 94.7, timur: 108.3, utara: 6.2, selatan: -8.1 }
const X = (lon) => ((lon + 180) / 360) * 2 ** Z * 256
const Y = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z * 256
const x0 = Math.floor(X(B.barat)), x1 = Math.ceil(X(B.timur)), y0 = Math.floor(Y(B.utara)), y1 = Math.ceil(Y(B.selatan))
const W = x1 - x0, H = y1 - y0, out = new Float32Array(W * H)
const dir = path.join(CACHE, 'dem')
fs.mkdirSync(dir, { recursive: true })
const kerja = []
for (let ty = y0 >> 8; ty <= y1 >> 8; ty++)
    for (let tx = x0 >> 8; tx <= x1 >> 8; tx++)
        kerja.push((async () => {
            const f = path.join(dir, `${Z}_${tx}_${ty}.png`)
            if (!fs.existsSync(f)) {
                const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`)
                if (!r.ok) throw new Error('ubin gagal ' + r.status)
                fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()))
            }
            const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true })
            for (let y = 0; y < 256; y++)
                for (let x = 0; x < 256; x++) {
                    const i = tx * 256 + x - x0, j = ty * 256 + y - y0
                    if (i < 0 || j < 0 || i >= W || j >= H) continue
                    const k = (y * 256 + x) * info.channels
                    out[j * W + i] = data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768
                }
        })())
await Promise.all(kerja)
const O = path.join(CACHE, 'peta')
fs.mkdirSync(O, { recursive: true })
const titik = (lat, lon) => [+((X(lon) - x0) / W).toFixed(4), +((Y(lat) - y0) / H).toFixed(4)]
fs.writeFileSync(path.join(O, 'sumatra.bin'), Buffer.from(out.buffer))
fs.writeFileSync(path.join(O, 'sumatra.json'), JSON.stringify({ w: W, h: H, titik: { solok: titik(-0.799, 100.653), depok: titik(-6.402, 106.794), bukittinggi: titik(-0.305, 100.37), singkarak: titik(-0.62, 100.54), pagaruyung: titik(-0.471, 100.621) } }))
console.log(W, 'x', H, fs.readFileSync(path.join(O, 'sumatra.json'), 'utf8'))
await sharp(Buffer.from(out.map((h) => Math.max(0, Math.min(255, h < 0 ? 40 : 70 + h / 14)))), { raw: { width: W, height: H, channels: 1 } }).png().toFile(path.join(O, 'cek.png'))
