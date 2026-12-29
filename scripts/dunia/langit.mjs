//siapkan langit: latar beresolusi tinggi (avif) + peta cahaya kecil (hdr) untuk pencahayaan & pantulan
//foto panorama asli dari poly haven (cc0). bangunan di cakrawala foto dihapus lalu diganti awan tipis
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { AKAR, clamp, lerp, PUBLIK, smooth } from './alat.mjs'

const SUMBER = path.join(AKAR, 'scripts/.out/aset/hdr')
const KELUAR = path.join(PUBLIK, 'dunia')
const BAWAH = -4 //derajat di bawah cakrawala yang ikut disimpan

//batas: fungsi tinggi benda di cakrawala yang harus dihapus
const LANGIT = {
    senja: { id: 'the_sky_is_on_fire', lebar: 6144, batas: (u) => batasSenja(u), mutu: 72 },
    subuh: { id: 'citrus_orchard_road_puresky', lebar: 4096, mutu: 70 },
    pagi: { id: 'table_mountain_1_puresky', lebar: 4096, mutu: 70 },
}

//====== pembaca & penulis .hdr (rgbe) ======
function bacaHdr(f) {
    const b = fs.readFileSync(f)
    let p = 0
    const baris = () => {
        let s = ''
        while (b[p] !== 10) s += String.fromCharCode(b[p++])
        p++
        return s
    }
    let l
    do l = baris()
    while (l !== '')
    const [, h, , w] = baris().split(' ').map(Number)
    const out = new Float32Array(w * h * 3)
    const row = new Uint8Array(w * 4)
    for (let y = 0; y < h; y++) {
        p += 4
        for (let c = 0; c < 4; c++) {
            let x = 0
            while (x < w) {
                const n = b[p++]
                if (n > 128) {
                    const v = b[p++]
                    for (let i = 0; i < n - 128; i++) row[c * w + x++] = v
                } else for (let i = 0; i < n; i++) row[c * w + x++] = b[p++]
            }
        }
        for (let x = 0; x < w; x++) {
            const e = row[3 * w + x], f = e ? 2 ** (e - 136) : 0
            for (let c = 0; c < 3; c++) out[(y * w + x) * 3 + c] = row[c * w + x] * f
        }
    }
    return { w, h, d: out }
}
function tulisHdr(f, { w, h, d }) {
    const head = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`)
    const body = []
    const enc = new Uint8Array(w * 4)
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const k = (y * w + x) * 3, m = Math.max(d[k], d[k + 1], d[k + 2])
            if (m < 1e-9) enc[x] = enc[w + x] = enc[2 * w + x] = enc[3 * w + x] = 0
            else {
                const e = Math.ceil(Math.log2(m) + 1e-9), s = 256 / 2 ** e
                for (let c = 0; c < 3; c++) enc[c * w + x] = Math.min(255, d[k + c] * s)
                enc[3 * w + x] = e + 128
            }
        }
        const b = [2, 2, w >> 8, w & 255]
        for (let c = 0; c < 4; c++) {
            let x = 0
            while (x < w) {
                let r = 1
                while (x + r < w && r < 127 && enc[c * w + x + r] === enc[c * w + x]) r++
                if (r > 2) {
                    b.push(128 + r, enc[c * w + x])
                    x += r
                } else {
                    let n = 1
                    while (x + n < w && n < 128 && !(enc[c * w + x + n] === enc[c * w + x + n + 1] && enc[c * w + x + n] === enc[c * w + x + n + 2])) n++
                    b.push(n)
                    for (let i = 0; i < n; i++) b.push(enc[c * w + x + i])
                    x += n
                }
            }
        }
        body.push(Buffer.from(b))
    }
    fs.writeFileSync(f, Buffer.concat([head, ...body]))
}

//batas benda di cakrawala (derajat) untuk tiap arah u: gedung, bukit, dan tiang lampu di foto senja
const batasSenja = (u) => {
    const kota = 1 - smooth(0.468, 0.505, u) + smooth(0.895, 0.935, u)
    const lampu = smooth(0.185, 0.215, u) * (1 - smooth(0.245, 0.28, u))
    return 1.3 + clamp(kota) * 13.5 + lampu * 18
}

//di bawah batas, langit diganti cerminan awan tepat di atasnya, jadi teksturnya tetap alami
function bersihkan(d, W, H, batas) {
    const src = Float32Array.from(d)
    const kaBaris = (el) => (H * (90 - el)) / (90 - BAWAH)
    for (let x = 0; x < W; x++) {
        const yb = kaBaris(batas(x / W)), lunak = H * 0.01
        for (let y = Math.max(0, Math.floor(yb - lunak)); y < H; y++) {
            const t = smooth(yb - lunak, yb + lunak, y)
            const m = clamp(2 * yb - y - lunak, 0, H - 1), i = Math.floor(m), v = m - i
            for (let c = 0; c < 3; c++) {
                const g = lerp(src[(i * W + x) * 3 + c], src[(Math.min(H - 1, i + 1) * W + x) * 3 + c], v)
                d[(y * W + x) * 3 + c] = lerp(src[(y * W + x) * 3 + c], g, t)
            }
        }
    }
}

//ukuran ulang data float (bilinear, sumbu x menyambung)
function ukur(src, w, h, W, H) {
    const out = new Float32Array(W * H * 3)
    for (let y = 0; y < H; y++) {
        const fy = clamp(((y + 0.5) * h) / H - 0.5, 0, h - 1), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), v = fy - y0
        for (let x = 0; x < W; x++) {
            const fx = ((x + 0.5) * w) / W - 0.5 + w, x0 = Math.floor(fx) % w, x1 = (x0 + 1) % w, u = fx - Math.floor(fx)
            for (let c = 0; c < 3; c++)
                out[(y * W + x) * 3 + c] = lerp(lerp(src[(y0 * w + x0) * 3 + c], src[(y0 * w + x1) * 3 + c], u), lerp(src[(y1 * w + x0) * 3 + c], src[(y1 * w + x1) * 3 + c], u), v)
        }
    }
    return out
}
const keGamma = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)

async function buat(nama, o) {
    //1) latar: warna & terang dari hdr 4k (tidak terpotong), detail halus dari foto 8k
    //disimpan dengan kurva c / (1 + terang), shader membaliknya jadi langit bisa benar-benar menyala
    const hd = bacaHdr(path.join(SUMBER, o.id + '_4k.hdr'))
    const hh = Math.round((hd.h * (90 - BAWAH)) / 180)
    const W = o.lebar, H = Math.round((hh * W) / hd.w)
    const data = ukur(hd.d.subarray(0, hd.w * hh * 3), hd.w, hh, W, H)
    const f = path.join(SUMBER, o.id + '_tm.jpg')
    const m = await sharp(f).metadata()
    const foto = () => sharp(f).extract({ left: 0, top: 0, width: m.width, height: Math.round((m.height * (90 - BAWAH)) / 180) }).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).removeAlpha()
    const [tajam, lembut] = await Promise.all([foto().greyscale().raw().toBuffer(), foto().greyscale().blur(3).raw().toBuffer()])
    const lum = new Float32Array(W * H)
    for (let i = 0; i < W * H; i++) lum[i] = data[i * 3] * 0.2126 + data[i * 3 + 1] * 0.7152 + data[i * 3 + 2] * 0.0722
    const med = Float32Array.from(lum.filter((_, i) => i % 97 === 0)).sort()[Math.floor(lum.length / 97 / 2)]
    const skala = (o.terang ?? 0.24) / med
    for (let i = 0; i < W * H; i++) {
        const d = lembut[i] > 250 ? 1 : clamp(((tajam[i] + 4) / (lembut[i] + 4)) ** 1.8, 0.7, 1.45)
        for (let c = 0; c < 3; c++) data[i * 3 + c] = Math.max(0, data[i * 3 + c]) * skala * d
    }
    if (o.batas) bersihkan(data, W, H, o.batas)
    const b8 = Buffer.alloc(W * H * 3), lihat = Buffer.alloc(W * H * 3)
    for (let i = 0; i < W * H; i++) {
        const M = Math.min(60, Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]))
        for (let c = 0; c < 3; c++) {
            const v = Math.min(data[i * 3 + c], 60) / (1 + M)
            b8[i * 3 + c] = 255 * clamp(keGamma(v)) + 0.5
            lihat[i * 3 + c] = 255 * clamp(keGamma(v * 1.25)) + 0.5
        }
    }
    const raw = { raw: { width: W, height: H, channels: 3 } }
    await Promise.all([
        sharp(b8, raw).avif({ quality: o.mutu, chromaSubsampling: '4:4:4', effort: 3 }).toFile(path.join(KELUAR, `langit-${nama}.avif`)),
        sharp(b8, raw).resize(2048).avif({ quality: o.mutu, effort: 3 }).toFile(path.join(KELUAR, `langit-${nama}-k.avif`)),
        sharp(lihat, raw).resize(1500).jpeg({ quality: 80 }).toFile(path.join(AKAR, `scripts/.out/langit-${nama}.jpg`)),
    ])
    //2) peta cahaya 256x128
    const s = bacaHdr(path.join(SUMBER, o.id + '_1k.hdr'))
    const w = 256, h = 128, d = new Float32Array(w * h * 3), kx = s.w / w, ky = s.h / h
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
            for (let c = 0; c < 3; c++) {
                let a = 0
                for (let j = 0; j < ky; j++) for (let i = 0; i < kx; i++) a += s.d[((y * ky + j) * s.w + x * kx + i) * 3 + c]
                d[(y * w + x) * 3 + c] = a / (kx * ky)
            }
    tulisHdr(path.join(KELUAR, `cahaya-${nama}.hdr`), { w, h, d })
    //arah matahari = titik paling terang
    let best = 0, bi = 0
    for (let i = 0; i < s.w * (s.h / 2 + 8); i++) {
        const l = s.d[i * 3] + s.d[i * 3 + 1] + s.d[i * 3 + 2]
        if (l > best) {
            best = l
            bi = i
        }
    }
    const kb = (n) => (fs.statSync(path.join(KELUAR, n)).size / 1024).toFixed(0) + ' KB'
    console.log(nama, `${W}x${H}`, kb(`langit-${nama}.avif`), 'cahaya', kb(`cahaya-${nama}.hdr`), 'matahari u=' + ((bi % s.w) / s.w).toFixed(4), 'el=' + (90 - (Math.floor(bi / s.w) / s.h) * 180).toFixed(1), 'terang', best.toFixed(0))
}

const mau = process.argv.slice(2)
await Promise.all(Object.entries(LANGIT).filter(([k]) => !mau.length || mau.includes(k)).map(([k, v]) => buat(k, v)))
