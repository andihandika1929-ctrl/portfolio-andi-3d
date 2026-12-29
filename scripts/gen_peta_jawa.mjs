// Generate real SRTM wooden relief map of Banten & DKI Jakarta (Pulau Jawa) -> public/dunia/foto/peta-jawa.webp
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { CACHE } from './dunia/alat.mjs'

// Bounding box: Selat Sunda, Banten (Serang/Cilegon), DKI Jakarta (Jelambar), Jawa Barat (Bogor/Bandung)
const Z = 8
const B = { barat: 105.05, timur: 107.65, utara: -5.45, selatan: -7.55 }
const X = (lon) => ((lon + 180) / 360) * 2 ** Z * 256
const Y = (lat) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** Z * 256

const x0 = Math.floor(X(B.barat)), x1 = Math.ceil(X(B.timur))
const y0 = Math.floor(Y(B.utara)), y1 = Math.ceil(Y(B.selatan))
const W = x1 - x0, H = y1 - y0
const dem = new Float32Array(W * H)

const dir = path.join(CACHE, 'dem_jawa')
fs.mkdirSync(dir, { recursive: true })

const jobs = []
for (let ty = y0 >> 8; ty <= y1 >> 8; ty++) {
    for (let tx = x0 >> 8; tx <= x1 >> 8; tx++) {
        jobs.push((async () => {
            const f = path.join(dir, `${Z}_${tx}_${ty}.png`)
            if (!fs.existsSync(f)) {
                const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx}/${ty}.png`)
                if (!r.ok) throw new Error('Tile failed ' + r.status)
                fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()))
            }
            const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true })
            for (let y = 0; y < 256; y++) {
                for (let x = 0; x < 256; x++) {
                    const i = tx * 256 + x - x0, j = ty * 256 + y - y0
                    if (i < 0 || j < 0 || i >= W || j >= H) continue
                    const k = (y * 256 + x) * info.channels
                    dem[j * W + i] = data[k] * 256 + data[k + 1] + data[k + 2] / 256 - 32768
                }
            }
        })())
    }
}
await Promise.all(jobs)

// Render carved multi-layer wooden relief RGBA buffer with subtle hillshade & dark walnut sea
const rgb = Buffer.alloc(W * H * 3)
const layers = [
    [0.5,  [222, 186, 138]],
    [90,   [206, 164, 114]],
    [280,  [188, 142, 92]],
    [600,  [166, 118, 72]],
    [1000, [142, 96,  54]],
    [1500, [118, 76,  40]],
]
for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
        const idx = y * W + x
        const h = dem[idx]
        const o = idx * 3
        // Subtle horizontal wood grain variation
        const grain = Math.sin(y * 0.45 + Math.sin(x * 0.03) * 2.5) * 6
        if (h <= 0.5) {
            // Dark charred walnut ocean backdrop + subtle shoreline shadow
            const nearLand = (x > 2 && dem[idx - 2] > 0.5) || (y > 2 && dem[(y - 2) * W + x] > 0.5)
            const s = nearLand ? 0.65 : 1.0
            rgb[o]     = Math.max(0, Math.min(255, Math.round((30 + grain * 0.5) * s)))
            rgb[o + 1] = Math.max(0, Math.min(255, Math.round((27 + grain * 0.4) * s)))
            rgb[o + 2] = Math.max(0, Math.min(255, Math.round((24 + grain * 0.3) * s)))
        } else {
            let col = layers[0][1]
            for (const [thr, c] of layers) {
                if (h >= thr) col = c
            }
            // Directional hillshade from top-left for real 3D carved wood depth!
            const hx = (x + 1 < W ? dem[idx + 1] : h) - (x > 0 ? dem[idx - 1] : h)
            const hy = (y + 1 < H ? dem[(y + 1) * W + x] : h) - (y > 0 ? dem[(y - 1) * W + x] : h)
            const shade = Math.max(0.72, Math.min(1.22, 1.0 - (hx * 0.0018 + hy * 0.0018)))
            rgb[o]     = Math.max(0, Math.min(255, Math.round(col[0] * shade + grain)))
            rgb[o + 1] = Math.max(0, Math.min(255, Math.round(col[1] * shade + grain * 0.8)))
            rgb[o + 2] = Math.max(0, Math.min(255, Math.round(col[2] * shade + grain * 0.6)))
        }
    }
}

const OUT_W = 1024, OUT_H = 1080
const baseMap = await sharp(rgb, { raw: { width: W, height: H, channels: 3 } })
    .resize(OUT_W, OUT_H, { fit: 'cover' })
    .png()
    .toBuffer()

// Project real GPS coordinates for Serang (UNSERA) & Jakarta Barat (BRI KC Jelambar)
const pt = (lat, lon) => [
    Math.round(((X(lon) - x0) / W) * OUT_W),
    Math.round(((Y(lat) - y0) / H) * OUT_H),
]
const [sx, sy] = pt(-6.118, 106.150) // Kota Serang, Banten
const [jx, jy] = pt(-6.166, 106.788) // Jakarta Barat (BRI KC Jelambar)
const mx = Math.round((sx + jx) / 2)
const my = Math.round(Math.min(sy, jy) - 92)

const overlaySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OUT_W}" height="${OUT_H}" viewBox="0 0 ${OUT_W} ${OUT_H}">
  <defs>
    <filter id="glow"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <!-- Title subtle engraving top-left -->
  <text x="54" y="76" font-family="Consolas,monospace" font-size="22" fill="#e7cfa6" fill-opacity="0.72" letter-spacing="4">PULAU JAWA · BANTEN — DKI JAKARTA</text>
  <!-- Curved route arc Serang -> Jakarta -->
  <path d="M ${sx} ${sy} Q ${mx} ${my} ${jx} ${jy}" fill="none" stroke="#fff4d6" stroke-width="5" stroke-dasharray="12 8" filter="url(#glow)"/>
  <!-- Serang Pin -->
  <circle cx="${sx}" cy="${sy}" r="18" fill="#4f8cff" fill-opacity="0.32"/>
  <circle cx="${sx}" cy="${sy}" r="9" fill="#ffffff" stroke="#2563eb" stroke-width="4"/>
  <rect x="${sx - 68}" y="${sy - 66}" width="136" height="42" rx="8" fill="#091326" fill-opacity="0.90" stroke="#4f8cff" stroke-width="1.5"/>
  <text x="${sx}" y="${sy - 39}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="19" fill="#f8fafc" letter-spacing="1.5">SERANG</text>
  <!-- Jakarta Pin -->
  <circle cx="${jx}" cy="${jy}" r="20" fill="#f37021" fill-opacity="0.38"/>
  <circle cx="${jx}" cy="${jy}" r="10" fill="#ffffff" stroke="#f37021" stroke-width="4"/>
  <rect x="${jx - 72}" y="${jy + 22}" width="144" height="42" rx="8" fill="#091326" fill-opacity="0.90" stroke="#f37021" stroke-width="1.5"/>
  <text x="${jx}" y="${jy + 49}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="19" fill="#f8fafc" letter-spacing="1.5">JAKARTA</text>
</svg>`

const outPath = 'C:/PortoWeb/portfolio-andi-v2/public/dunia/foto/peta-jawa.webp'
await sharp(baseMap)
    .composite([{ input: Buffer.from(overlaySvg) }])
    .webp({ quality: 88 })
    .toFile(outPath)

console.log('PETA_JAWA_OK', outPath, { serang: [sx, sy], jakarta: [jx, jy] })
