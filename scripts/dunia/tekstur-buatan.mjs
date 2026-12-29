//tekstur yang dihitung sendiri: riak air (normal), gumpalan kabut (alfa)
import path from 'node:path'
import sharp from 'sharp'
import { acak, buatNoise, clamp, PUBLIK, smooth } from './alat.mjs'

const KE = (n) => path.join(PUBLIK, 'dunia/tex', n)

//riak: jumlah banyak gelombang dengan bilangan gelombang bulat, jadi bisa diulang tanpa sambungan
async function riak() {
    const S = 512, r = acak(3), H = new Float32Array(S * S)
    const g = []
    for (let i = 0; i < 90; i++) {
        const k = 3 + Math.floor(r() ** 1.6 * 34), a = r() * Math.PI * 2
        const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k)
        const kk = Math.hypot(kx, ky) || 1
        g.push([kx, ky, r() * 6.283, 1 / kk ** 1.15])
    }
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            let h = 0
            for (const [kx, ky, p, a] of g) h += a * Math.sin(((kx * x + ky * y) / S) * 6.283185 + p)
            H[y * S + x] = h
        }
    const b = Buffer.alloc(S * S * 3)
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const dx = H[y * S + ((x + 1) % S)] - H[y * S + ((x - 1 + S) % S)], dy = H[((y + 1) % S) * S + x] - H[((y - 1 + S) % S) * S + x], k = (y * S + x) * 3
            b[k] = 127.5 + 127 * clamp(dx * 3.2, -1, 1)
            b[k + 1] = 127.5 + 127 * clamp(dy * 3.2, -1, 1)
            b[k + 2] = 127.5 + 60 * clamp(H[y * S + x], -2, 2)
        }
    await sharp(b, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 88, smartSubsample: true }).toFile(KE('riak.webp'))
}

//kabut: gumpalan lembut, tepinya hilang
async function kabut() {
    const W = 512, H = 256, { fbm } = buatNoise(11), b = Buffer.alloc(W * H * 3)
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const u = x / W, v = y / H
            const n = fbm(u * 5, v * 3.2, 5) * 0.5 + 0.5
            const m = smooth(0, 0.28, u) * smooth(1, 0.72, u) * smooth(0, 0.42, v) * smooth(1, 0.55, v)
            const a = clamp(smooth(0.28, 0.82, n) * m * 1.25)
            b.fill(a * 255, (y * W + x) * 3, (y * W + x) * 3 + 3)
        }
    await sharp(b, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 80 }).toFile(KE('kabut.webp'))
}
await Promise.all([riak(), kabut()])
console.log('riak + kabut siap')
