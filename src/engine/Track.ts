import { Vector3 } from 'three'

//jalur kamera: titik kunci di waktu t (0..1), diperhalus dengan kurva hermite
//p posisi, l titik pandang, fov lensa, roll kemiringan, diam = kamera berhenti dulu di sini
export type Key = {
    t: number
    p: [number, number, number]
    l: [number, number, number]
    fov?: number
    roll?: number
    diam?: boolean
}

export type Pose = { pos: Vector3; look: Vector3; fov: number; roll: number }

export const createPose = (): Pose => ({ pos: new Vector3(), look: new Vector3(0, 0, -1), fov: 38, roll: 0 })

const N = 8

export class Track {
    private t: number[]
    private v: Float64Array
    private m: Float64Array

    constructor(keys: Key[]) {
        const n = keys.length
        this.t = keys.map((k) => k.t)
        this.v = new Float64Array(n * N)
        this.m = new Float64Array(n * N)
        let fov = 38
        keys.forEach((k, i) => {
            fov = k.fov ?? fov
            this.v.set([...k.p, ...k.l, fov, k.roll ?? 0], i * N)
        })
        //kemiringan di tiap titik = rata-rata berbobot dua ruas di sebelahnya
        for (let i = 0; i < n; i++)
            for (let c = 0; c < N && !keys[i].diam; c++) {
                const at = (j: number) => this.v[j * N + c]
                if (i === 0 || i === n - 1) {
                    const a = i === 0 ? 0 : n - 2
                    this.m[i * N + c] = n > 1 ? ((at(a + 1) - at(a)) / (this.t[a + 1] - this.t[a])) * 0.6 : 0
                    continue
                }
                const h0 = this.t[i] - this.t[i - 1], h1 = this.t[i + 1] - this.t[i]
                const s0 = (at(i) - at(i - 1)) / h0, s1 = (at(i + 1) - at(i)) / h1
                let m = (s0 * h1 + s1 * h0) / (h0 + h1)
                //jangan melewati nilai kunci: gerakan tetap luwes tapi kamera tidak menembus tanah
                if (s0 * s1 <= 0) m = c === 1 || c >= 6 ? 0 : Math.sign(m) * Math.min(Math.abs(m) * 0.4, 1.5 * Math.min(Math.abs(s0), Math.abs(s1)))
                else m = Math.sign(m) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(s0), Math.abs(s1)))
                this.m[i * N + c] = m
            }
    }

    sample(t: number, out: Pose): Pose {
        const T = this.t, n = T.length
        let i = 0
        while (i < n - 2 && t > T[i + 1]) i++
        const h = T[i + 1] - T[i]
        const u = Math.min(1, Math.max(0, (t - T[i]) / h))
        const u2 = u * u, u3 = u2 * u
        const a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * h, c = -2 * u3 + 3 * u2, d = (u3 - u2) * h
        const g = (k: number) => a * this.v[i * N + k] + b * this.m[i * N + k] + c * this.v[(i + 1) * N + k] + d * this.m[(i + 1) * N + k]
        out.pos.set(g(0), g(1), g(2))
        out.look.set(g(3), g(4), g(5))
        out.fov = g(6)
        out.roll = g(7)
        return out
    }
}
