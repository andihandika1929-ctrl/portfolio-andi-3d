//noise halus untuk bentuk batuan (dihitung sekali saat memuat)
export function createNoise(seed: number) {
    const p = new Uint8Array(512)
    let a = seed >>> 0
    const r = () => {
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const q = Array.from({ length: 256 }, (_, i) => i)
    for (let i = 255; i > 0; i--) {
        const j = Math.floor(r() * (i + 1))
        ;[q[i], q[j]] = [q[j], q[i]]
    }
    for (let i = 0; i < 512; i++) p[i] = q[i & 255]
    const f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
    const g = (h: number, x: number, y: number, z: number) => {
        const u = h & 1 ? -x : x, v = h & 2 ? -y : y, w = h & 4 ? -z : z
        return h & 8 ? u + v : h & 16 ? v + w : u + w
    }
    const n3 = (x: number, y: number, z: number) => {
        const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z)
        x -= X
        y -= Y
        z -= Z
        const u = f(x), v = f(y), w = f(z)
        const h = (i: number, j: number, k: number) => p[p[p[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]
        const l = (a: number, b: number, t: number) => a + (b - a) * t
        return l(
            l(l(g(h(0, 0, 0), x, y, z), g(h(1, 0, 0), x - 1, y, z), u), l(g(h(0, 1, 0), x, y - 1, z), g(h(1, 1, 0), x - 1, y - 1, z), u), v),
            l(l(g(h(0, 0, 1), x, y, z - 1), g(h(1, 0, 1), x - 1, y, z - 1), u), l(g(h(0, 1, 1), x, y - 1, z - 1), g(h(1, 1, 1), x - 1, y - 1, z - 1), u), v),
            w,
        )
    }
    const fbm = (x: number, y: number, z: number, o = 4) => {
        let s = 0, a = 0.5
        for (let i = 0; i < o; i++) {
            s += n3(x, y, z) * a
            x = x * 2.03 + 7.1
            y = y * 2.03 - 3.7
            z = z * 2.03 + 1.9
            a *= 0.5
        }
        return s
    }
    //punggungan tajam seperti batu pecah
    const ridge = (x: number, y: number, z: number, o = 3) => {
        let s = 0, a = 0.5
        for (let i = 0; i < o; i++) {
            const n = 1 - Math.abs(n3(x, y, z)) * 2
            s += n * n * a
            x = x * 2.1 + 3.3
            y = y * 2.1 + 9.2
            z = z * 2.1 - 5.4
            a *= 0.5
        }
        return s
    }
    return { n3, fbm, ridge }
}
