import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { createNoise } from '../../engine/noise'

//bentuk terowongan: garis tengah berkelok pelan, penampang tapal kuda, dinding batu berlekuk
export const LENGTH = 108
export const STEP = 6.6 //jarak antar lengkung baja
export const HALF = 3.45
export const TOP = 4.75

export const axis = (s: number, out = new Vector3()) => {
    //dua kelokan lembut, lurus di ujung supaya cahaya keluarnya terlihat
    const k = Math.min(1, Math.max(0, (LENGTH - 22 - s) / 30)), h = k * k * (3 - 2 * k)
    return out.set((Math.sin(s * 0.062) * 2.6 + Math.sin(s * 0.027 + 0.6) * 1.8) * h, 0, -s)
}
export const tangent = (s: number, out = new Vector3()) => {
    const a = axis(s - 0.05), b = axis(s + 0.05)
    return out.copy(b).sub(a).normalize()
}
export const side = (s: number, out = new Vector3()) => {
    const t = tangent(s)
    return out.set(-t.z, 0, t.x) //kanan arah jalan
}

//penampang: a 0..1 dari kaki kiri lewat atap ke kaki kanan
export function profile(a: number, w = HALF, h = TOP): [number, number, number, number] {
    const tegak = h - w, pl = tegak * 2 + Math.PI * w
    let d = a * pl
    if (d < tegak) return [-w, d, 1, 0]
    d -= tegak
    if (d < Math.PI * w) {
        const g = d / w
        return [-Math.cos(g) * w, tegak + Math.sin(g) * w, Math.cos(g), -Math.sin(g)]
    }
    d -= Math.PI * w
    return [w, tegak - d, -1, 0]
}

export function rockGeometry(small: boolean) {
    const { fbm, ridge } = createNoise(41)
    const NS = small ? 260 : 520, NA = small ? 36 : 64
    const P = new Float32Array((NS + 1) * (NA + 1) * 3), U = new Float32Array((NS + 1) * (NA + 1) * 2), D = new Float32Array((NS + 1) * (NA + 1) * 2)
    const c = new Vector3(), r = new Vector3()
    const keliling = (TOP - HALF) * 2 + Math.PI * HALF
    for (let i = 0; i <= NS; i++) {
        const s = -3 + ((LENGTH + 3) * i) / NS
        axis(s, c)
        side(s, r)
        for (let j = 0; j <= NA; j++) {
            const a = j / NA
            const [x, y, nx, ny] = profile(a)
            const px = x * 0.42, py = y * 0.42, pz = s * 0.42
            //pahatan kasar + bongkah + retakan. dekat lantai melebar sedikit
            const besar = fbm(px * 0.7, py * 0.7, pz * 0.55, 3) * 1.15
            const pecah = (ridge(px * 1.9, py * 1.9, pz * 1.5, 3) - 0.45) * 0.62
            const kaki = Math.exp(-y * 2.2) * 0.12
            //di belakang lengkung baja batunya dipahat rata, supaya tidak menembus rangka & lampunya
            const jauh = Math.abs(((((s / STEP) % 1) + 1) % 1) - 0.5) * STEP
            const batas = 0.07 - 0.49 * Math.min(1, Math.max(0, (jauh - 0.32) / 1.1))
            const d = Math.max(batas, besar * 0.9 - pecah * 0.75 + 0.14 - kaki)
            const X = x - nx * d, Y = Math.max(-0.35, y - ny * d) - (j === 0 || j === NA ? 0.35 : 0)
            const k = i * (NA + 1) + j
            P[k * 3] = c.x + r.x * X
            P[k * 3 + 1] = Y
            P[k * 3 + 2] = c.z + r.z * X
            U[k * 2] = s
            U[k * 2 + 1] = a * keliling
            D[k * 2] = s
            D[k * 2 + 1] = d //cekungan lebih teduh
        }
    }
    const I: number[] = []
    for (let i = 0; i < NS; i++)
        for (let j = 0; j < NA; j++) {
            const a = i * (NA + 1) + j, b = a + 1, e = a + NA + 1, f = e + 1
            I.push(a, b, e, b, f, e)
        }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(P, 3))
    g.setAttribute('uv', new BufferAttribute(U, 2))
    g.setAttribute('data', new BufferAttribute(D, 2))
    g.setIndex(I)
    g.computeVertexNormals()
    return g
}

export function floorGeometry() {
    const NS = 160, P: number[] = [], U: number[] = [], D: number[] = [], N: number[] = [], I: number[] = []
    const c = new Vector3(), r = new Vector3()
    for (let i = 0; i <= NS; i++) {
        const s = -3 + ((LENGTH + 9) * i) / NS
        axis(s, c)
        side(s, r)
        for (let j = 0; j <= 8; j++) {
            const x = (j / 8 - 0.5) * 10
            P.push(c.x + r.x * x, 0, c.z + r.z * x)
            U.push(s, x)
            D.push(s, 0)
            N.push(0, 1, 0)
        }
    }
    for (let i = 0; i < NS; i++)
        for (let j = 0; j < 8; j++) {
            const a = i * 9 + j
            I.push(a, a + 1, a + 9, a + 1, a + 10, a + 9)
        }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(U), 2))
    g.setAttribute('data', new BufferAttribute(new Float32Array(D), 2))
    g.setIndex(I)
    return g
}

//batang mengikuti penampang (rangka baja atau garis lampu). lebar searah jalan, tebal ke dalam
export function archGeometry(offset: number, lebar: number, tebal: number, ruas = 40) {
    const w = HALF - offset, h = TOP - offset, P: number[] = [], N: number[] = [], I: number[] = []
    const cincin = [[-1, 0], [1, 0], [1, 1], [-1, 1]]
    for (let f = 0; f < 4; f++) {
        const a = cincin[f], b = cincin[(f + 1) % 4]
        const awal = P.length / 3
        for (let i = 0; i <= ruas; i++) {
            const [x, y, nx, ny] = profile(i / ruas, w, h)
            for (const q of [a, b]) {
                P.push(x + nx * q[1] * tebal, y + ny * q[1] * tebal, (q[0] * lebar) / 2)
                if (f === 0) N.push(-nx, -ny, 0)
                else if (f === 2) N.push(nx, ny, 0)
                else N.push(0, 0, f === 1 ? 1 : -1)
            }
        }
        for (let i = 0; i < ruas; i++) {
            const k = awal + i * 2
            I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
        }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3))
    g.setIndex(I)
    return g
}
