//tekstur ukiran rumah gadang, digambar sendiri dari bentuk dasar motif Minangkabau:
//  petak A (kiri-atas)  : kaluak paku - gulungan pucuk pakis
//  petak B (kanan-atas) : saik galamai - belah ketupat bertingkat
//  baris C (bawah)      : itiak pulang patang - barisan lengkung beriring
//  baris D (paling bawah): pucuak rabuang - segitiga rebung
//keluaran: tex/ukir-c.avif (warna) dan tex/ukir-n.avif (normal xy + kekasaran)
import path from 'node:path'
import sharp from 'sharp'
import { AKAR, buatNoise, clamp, PUBLIK } from './alat.mjs'

const S = 2048
const W = { dasar: '#571209', merah: '#7d1a10', emas: '#dba13a', krem: '#ead9b0', hijau: '#2f6a3c', biru: '#24476b', hitam: '#1a100c' }

//pita gulungan: menebal di tengah, meruncing di ujung
function gulung(cx, cy, r, putar, arah, lebar, warna) {
    const kiri = [], kanan = []
    const N = 46
    for (let i = 0; i <= N; i++) {
        const k = i / N, a = putar + arah * k * Math.PI * 3.1, rr = r * (1 - k * 0.86)
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr
        const w = lebar * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.06))) * (1 - k * 0.45)
        kiri.push([x + Math.cos(a) * w, y + Math.sin(a) * w])
        kanan.push([x - Math.cos(a) * w, y - Math.sin(a) * w])
    }
    const d = [...kiri, ...kanan.reverse()].map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join('') + 'Z'
    const ax = cx + Math.cos(putar + arah * Math.PI * 3.1) * r * 0.14, ay = cy + Math.sin(putar + arah * Math.PI * 3.1) * r * 0.14
    return `<path d="${d}" fill="${warna}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="${(lebar * 1.35).toFixed(1)}" fill="${warna}"/>`
}
const daun = (x, y, a, p, l, warna) => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((a * 180) / Math.PI).toFixed(1)})" d="M0 0C${p * 0.3} ${-l} ${p * 0.75} ${-l * 0.8} ${p} 0C${p * 0.75} ${l * 0.8} ${p * 0.3} ${l} 0 0Z" fill="${warna}"/>`

//petak A: satu perempat dicerminkan 4 arah
function petakA(R) {
    const q = [
        gulung(R * 0.27, R * 0.27, R * 0.19, 2.4, 1, R * 0.021, W.emas),
        gulung(R * 0.36, R * 0.09, R * 0.085, 0.4, -1, R * 0.013, W.krem),
        gulung(R * 0.09, R * 0.36, R * 0.085, 1.2, 1, R * 0.013, W.krem),
        gulung(R * 0.42, R * 0.41, R * 0.07, 3.6, -1, R * 0.012, W.emas),
        gulung(R * 0.115, R * 0.115, R * 0.075, 3.9, -1, R * 0.013, W.emas),
        daun(R * 0.4, R * 0.27, -0.5, R * 0.095, R * 0.026, W.hijau),
        daun(R * 0.27, R * 0.42, 1.05, R * 0.075, R * 0.022, W.hijau),
        daun(R * 0.19, R * 0.045, 0.35, R * 0.09, R * 0.02, W.hijau),
        daun(R * 0.045, R * 0.19, 1.2, R * 0.09, R * 0.02, W.hijau),
        daun(R * 0.47, R * 0.17, 1.9, R * 0.08, R * 0.02, W.emas),
        daun(R * 0.17, R * 0.47, -0.35, R * 0.08, R * 0.02, W.emas),
        `<circle cx="${R * 0.27}" cy="${R * 0.27}" r="${R * 0.018}" fill="${W.krem}"/>`,
        `<circle cx="${R * 0.44}" cy="${R * 0.33}" r="${R * 0.012}" fill="${W.krem}"/>`,
        `<circle cx="${R * 0.33}" cy="${R * 0.465}" r="${R * 0.012}" fill="${W.krem}"/>`,
    ].join('')
    const h = R / 2
    const bunga = Array.from({ length: 8 }, (_, i) => daun(h, h, (i * Math.PI) / 4, R * 0.075, R * 0.021, i % 2 ? W.emas : W.krem)).join('') + `<circle cx="${h}" cy="${h}" r="${R * 0.018}" fill="${W.merah}"/>`
    return `<rect width="${R}" height="${R}" fill="${W.merah}"/><g id="q">${q}</g><g transform="matrix(-1 0 0 1 ${R} 0)">${q}</g><g transform="matrix(1 0 0 -1 0 ${R})">${q}</g><g transform="matrix(-1 0 0 -1 ${R} ${R})">${q}</g>${bunga}`
}
//petak B: ketupat bertingkat
function petakB(R) {
    let o = `<rect width="${R}" height="${R}" fill="${W.hitam}"/>`
    const n = 3, c = R / n
    const wajik = (x, y, r, f) => `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z" fill="${f}"/>`
    for (let j = 0; j <= n * 2; j++)
        for (let i = 0; i <= n; i++) {
            const x = (i + (j % 2) / 2) * c, y = (j * c) / 2
            o += wajik(x, y, c * 0.46, W.emas) + wajik(x, y, c * 0.405, W.merah) + wajik(x, y, c * 0.29, j % 2 ? W.hijau : W.biru) + wajik(x, y, c * 0.235, W.krem) + wajik(x, y, c * 0.185, W.dasar)
            for (let k = 0; k < 4; k++) o += daun(x, y, (k * Math.PI) / 2, c * 0.16, c * 0.04, W.emas)
        }
    return o
}
//baris C: lengkung S beriring
function barisC(L, T) {
    const n = 16, c = L / n
    let o = `<rect width="${L}" height="${T}" fill="${W.dasar}"/><rect y="${T * 0.05}" width="${L}" height="${T * 0.06}" fill="${W.emas}"/><rect y="${T * 0.89}" width="${L}" height="${T * 0.06}" fill="${W.emas}"/>`
    for (let i = -1; i <= n; i++) {
        const x = i * c
        o += gulung(x + c * 0.62, T * 0.38, T * 0.17, 2.7, 1, T * 0.032, W.krem) + gulung(x + c * 0.38, T * 0.64, T * 0.17, 5.85, 1, T * 0.032, W.emas)
        o += daun(x + c * 0.86, T * 0.72, -1.2, T * 0.26, T * 0.045, W.hijau)
        o += `<circle cx="${x + c * 0.12}" cy="${T * 0.27}" r="${T * 0.035}" fill="${W.emas}"/>`
    }
    return o
}
//baris D: segitiga rebung
function barisD(L, T) {
    const n = 20, c = L / n
    let o = `<rect width="${L}" height="${T}" fill="${W.merah}"/><rect y="${T * 0.9}" width="${L}" height="${T * 0.07}" fill="${W.emas}"/><rect y="${T * 0.03}" width="${L}" height="${T * 0.05}" fill="${W.krem}"/>`
    for (let i = 0; i < n; i++) {
        const x = i * c
        const s = (k, f) => `<path d="M${x + c * (0.5 - 0.47 * k)} ${T * 0.88}L${x + c * 0.5} ${T * (0.88 - 0.74 * k)}L${x + c * (0.5 + 0.47 * k)} ${T * 0.88}Z" fill="${f}"/>`
        o += s(1, W.emas) + s(0.84, W.hijau) + s(0.62, W.krem) + s(0.48, W.dasar)
        o += daun(x + c * 0.5, T * 0.86, -Math.PI / 2, T * 0.26, T * 0.05, W.emas)
        o += daun(x + c, T * 0.14, Math.PI / 2, T * 0.3, T * 0.05, W.krem) + daun(x, T * 0.14, Math.PI / 2, T * 0.3, T * 0.05, W.krem)
    }
    return o
}

const H = S / 2, T = S / 4
const gambar = `<g>${petakA(H)}</g><g transform="translate(${H} 0)"><svg width="${H}" height="${H}">${petakB(H)}</svg></g><g transform="translate(0 ${H})"><svg width="${S}" height="${T}">${barisC(S, T)}</svg></g><g transform="translate(0 ${H + T})"><svg width="${S}" height="${T}">${barisD(S, T)}</svg></g>`
const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">${gambar}</svg>`)
//relief: warna cerah = menonjol
const TINGGI = { [W.dasar]: 0, [W.merah]: 0.12, [W.hitam]: 0, [W.hijau]: 0.62, [W.biru]: 0.5, [W.emas]: 0.85, [W.krem]: 1 }
let sv = svg.toString()
for (const [k, v] of Object.entries(TINGGI)) {
    const g = Math.round(v * 255).toString(16).padStart(2, '0')
    sv = sv.replaceAll(k, `#${g}${g}${g}`)
}
const [warna, tajam, lunak] = await Promise.all([
    sharp(svg).removeAlpha().raw().toBuffer(),
    sharp(Buffer.from(sv)).removeAlpha().greyscale().blur(1.6).raw().toBuffer(),
    sharp(Buffer.from(sv)).removeAlpha().greyscale().blur(7).raw().toBuffer(),
])
const { fbm } = buatNoise(3)
const usang = new Float32Array(S * S)
for (let y = 0; y < S; y += 2)
    for (let x = 0; x < S; x += 2) {
        const v = 0.55 * fbm(x / 130, y / 130, 3) + 0.45 * fbm(x / 11, y / 40, 2)
        usang[y * S + x] = usang[y * S + x + 1] = usang[(y + 1) * S + x] = usang[(y + 1) * S + x + 1] = v
    }
const c = Buffer.alloc(S * S * 3), n = Buffer.alloc(S * S * 3)
const h = (x, y) => {
    const k = ((y + S) % S) * S + ((x + S) % S)
    return tajam[k] * 0.55 + lunak[k] * 0.45
}
for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
        const k = y * S + x, q = h(x, y) / 255
        const celah = clamp(0.42 + 0.75 * (tajam[k] / 255) - 0.35 * (lunak[k] / 255 - tajam[k] / 255)), u = usang[k]
        const pudar = clamp(0.92 + u * 0.35, 0.55, 1.15) * celah
        for (let i = 0; i < 3; i++) c[k * 3 + i] = clamp(warna[k * 3 + i] * pudar * 0.94 + 5, 0, 255)
        n[k * 3] = clamp(127.5 - (h(x + 1, y) - h(x - 1, y)) * 2.1, 0, 255)
        n[k * 3 + 1] = clamp(127.5 + (h(x, y + 1) - h(x, y - 1)) * 2.1, 0, 255)
        n[k * 3 + 2] = clamp((0.78 - q * 0.28 + u * 0.18) * 255, 0, 255)
    }
const raw = { raw: { width: S, height: S, channels: 3 } }
const KE = (f) => path.join(PUBLIK, 'dunia/tex', f)
await Promise.all([
    sharp(c, raw).avif({ quality: 62, chromaSubsampling: '4:4:4', effort: 4 }).toFile(KE('ukir-c.avif')),
    sharp(c, raw).resize(1024).avif({ quality: 58, effort: 4 }).toFile(KE('ukir-c-k.avif')),
    sharp(n, raw).avif({ quality: 62, chromaSubsampling: '4:4:4', effort: 4 }).toFile(KE('ukir-n.avif')),
    sharp(n, raw).resize(1024).avif({ quality: 58, chromaSubsampling: '4:4:4', effort: 4 }).toFile(KE('ukir-n-k.avif')),
    sharp(c, raw).resize(1100).jpeg({ quality: 85 }).toFile(path.join(AKAR, 'scripts/.out/ukir.jpg')),
])
console.log('ukiran siap')
