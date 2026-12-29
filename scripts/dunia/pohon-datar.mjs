//potret pohon dari blender (pohon_gambar.py) disusun jadi satu lembar: warna + transparansi, dan arah permukaan
//keluaran: public/dunia/tex/pohon-datar-c[-k].avif dan -n[-k].webp, 3 kolom x 2 baris
import path from 'node:path'
import sharp from 'sharp'
import { CACHE, PUBLIK } from './alat.mjs'

const S = 768, KOL = 3, BAR = 2
const URUT = ['jacaranda_tree-0', 'jacaranda_tree-1', 'tree_small_02-1', 'island_tree_02-0', 'island_tree_02-1', 'tree_small_02-0']
const W = S * KOL, H = S * BAR
const warna = Buffer.alloc(W * H * 4), normal = Buffer.alloc(W * H * 3)
const info = []

for (let k = 0; k < URUT.length; k++) {
    const f = (x) => path.join(CACHE, 'pohon', `${URUT[k]}-${x}.png`)
    //potong ruang kosong, pangkal batang tetap di bawah
    const { data, info: i0 } = await sharp(f('c')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    let x0 = i0.width, x1 = 0, y0 = i0.height, y1 = 0
    for (let y = 0; y < i0.height; y++)
        for (let x = 0; x < i0.width; x++)
            if (data[(y * i0.width + x) * 4 + 3] > 20) (x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y))
    const w = x1 - x0 + 1, h = y1 - y0 + 1, s = (S - 12) / Math.max(w, h)
    const ww = Math.round(w * s), hh = Math.round(h * s)
    const ambil = (x) => sharp(f(x)).ensureAlpha().extract({ left: x0, top: y0, width: w, height: h }).resize(ww, hh).raw().toBuffer()
    const [c, n] = await Promise.all([ambil('c'), ambil('n')])
    const ox = (k % KOL) * S + ((S - ww) >> 1), oy = Math.floor(k / KOL) * S + (S - hh - 2)
    for (let y = 0; y < hh; y++)
        for (let x = 0; x < ww; x++) {
            const a = (y * ww + x) * 4, b = (y + oy) * W + x + ox
            for (let q = 0; q < 3; q++) {
                warna[b * 4 + q] = c[a + q]
                normal[b * 3 + q] = n[a + q]
            }
            warna[b * 4 + 3] = c[a + 3]
        }
    //posisi batang di lembar (0..1 mendatar) supaya pohon berdiri tepat di tempatnya
    info.push({ nama: URUT[k], lebar: +(ww / hh).toFixed(3), batang: +((i0.width / 2 - x0) / w).toFixed(3), isi: +(hh / S).toFixed(3), isiX: +(ww / S).toFixed(3) })
}
//warna di tepi daun dilebarkan ke bagian kosong supaya tidak ada garis hitam
for (let p = 0; p < 10; p++) {
    const lama = Buffer.from(warna), ln = Buffer.from(normal)
    for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
            const i = y * W + x
            if (lama[i * 4] | lama[i * 4 + 1] | lama[i * 4 + 2]) continue
            let n = 0
            const t = [0, 0, 0, 0, 0, 0]
            for (const j of [i - 1, i + 1, i - W, i + W]) {
                if (!(lama[j * 4] | lama[j * 4 + 1] | lama[j * 4 + 2])) continue
                n++
                for (let q = 0; q < 3; q++) (t[q] += lama[j * 4 + q], t[q + 3] += ln[j * 3 + q])
            }
            if (n) for (let q = 0; q < 3; q++) (warna[i * 4 + q] = t[q] / n, normal[i * 3 + q] = t[q + 3] / n)
        }
}
const c = sharp(warna, { raw: { width: W, height: H, channels: 4 } }), n = sharp(normal, { raw: { width: W, height: H, channels: 3 } })
const ke = (x) => path.join(PUBLIK, 'dunia/tex', x)
await Promise.all([
    c.clone().avif({ quality: 52, effort: 4 }).toFile(ke('pohon-datar-c.avif')),
    n.clone().resize(W / 2, H / 2).webp({ quality: 72 }).toFile(ke('pohon-datar-n.webp')),
    c.clone().resize(W / 2, H / 2).avif({ quality: 52, effort: 4 }).toFile(ke('pohon-datar-c-k.avif')),
    n.clone().resize(W / 4, H / 4).webp({ quality: 72 }).toFile(ke('pohon-datar-n-k.webp')),
])
console.log(JSON.stringify(info))
