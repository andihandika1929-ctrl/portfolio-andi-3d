import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, type IUniform } from 'three'
import { rng } from '../../engine/geom'
import { GLSL_COMMON, GLSL_JENDELA, shared } from '../../fx/uniforms'
import { landY, YARD } from './pave'

//kota Bukittinggi di sekeliling bukit: rumah-rumah berjendela, sebagian beratap gonjong
export function createTown() {
    const r = rng(2026)
    const P: number[] = [], N: number[] = [], C: number[] = [], D: number[] = []
    const dinding = ['#d8d0c0', '#c9c4b8', '#d9c9a6', '#b9c0c0', '#cfb9a4', '#e2ded2'].map((c) => new Color(c))
    const genting = ['#7a3b2a', '#5a2f26', '#454a52', '#8a4a34', '#3b4038', '#6a6e74'].map((c) => new Color(c))
    const quad = (a: number[], b: number[], c: number[], d: number[], n: number[], w: Color, uv: number[][], jenis: number, acak: number) => {
        for (const [p, t] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]] as const) {
            P.push(...p)
            N.push(...n)
            C.push(w.r, w.g, w.b)
            D.push(uv[t][0], uv[t][1], jenis, acak)
        }
    }
    const rumah = (x: number, y: number, z: number, w: number, d: number, h: number, th: number, putar: number, gonjong: boolean) => {
        const c = Math.cos(putar), s = Math.sin(putar), k = Math.floor(r() * 1000) //bilangan bulat supaya jendelanya tidak berkedip
        const T = (a: number, b: number, e: number) => [x + a * c + e * s, y + b, z - a * s + e * c]
        const V = (a: number, b: number, e: number) => [a * c + e * s, b, -a * s + e * c]
        const wd = dinding[Math.floor(r() * dinding.length)], wg = genting[Math.floor(r() * genting.length)]
        const W = w / 2, E = d / 2
        const sisi = (a: number[], b: number[], n: number[], l: number) =>
            quad(T(a[0], -3, a[1]), T(b[0], -3, b[1]), T(b[0], h, b[1]), T(a[0], h, a[1]), n, wd, [[0, -3], [l, -3], [l, h], [0, h]], 0, k)
        sisi([-W, E], [W, E], V(0, 0, 1), w)
        sisi([W, E], [W, -E], V(1, 0, 0), d)
        sisi([W, -E], [-W, -E], V(0, 0, -1), w)
        sisi([-W, -E], [-W, E], V(-1, 0, 0), d)
        //atap: bubungan lurus, atau melengkung naik di ujung
        const S = gonjong ? 10 : 1, o = 0.7
        const yb = (t: number) => h + th * (gonjong ? 0.55 + 0.75 * Math.abs(t) ** 3 : 1)
        const lb = (t: number) => (W + o) * t * (gonjong ? 1 + 0.12 * Math.abs(t) ** 6 : 1)
        const n = V(0, 0.8, 0.6), m = V(0, 0.8, -0.6)
        for (let i = 0; i < S; i++) {
            const a = -1 + (2 * i) / S, b = -1 + (2 * (i + 1)) / S
            const e0 = h - 0.25 + (gonjong ? 0.5 * Math.abs(a) ** 3 : 0), e1 = h - 0.25 + (gonjong ? 0.5 * Math.abs(b) ** 3 : 0)
            quad(T((W + o) * a, e0, E + o), T((W + o) * b, e1, E + o), T(lb(b), yb(b), 0), T(lb(a), yb(a), 0), n, wg, [[0, 0], [1, 0], [1, 1], [0, 1]], 1, k)
            quad(T((W + o) * b, e1, -E - o), T((W + o) * a, e0, -E - o), T(lb(a), yb(a), 0), T(lb(b), yb(b), 0), m, wg, [[0, 0], [1, 0], [1, 1], [0, 1]], 1, k)
        }
        for (const q of [-1, 1]) {
            const a = T(W * q, h, E), b = T(W * q, h, -E), e = T(lb(q) * 0.96, yb(q) - 0.1, 0)
            quad(q > 0 ? a : b, q > 0 ? b : a, e, e, V(q, 0, 0), wd, [[0, 90], [1, 90], [1, 91], [0, 91]], 2, k)
        }
    }
    for (let i = 0; i < 520; i++) {
        const a = r() * Math.PI * 2, q = YARD.r + 16 + r() ** 1.3 * 150
        const x = YARD.x + Math.cos(a) * q, z = YARD.z + Math.sin(a) * q
        const besar = r() < 0.16
        const w = besar ? 12 + r() * 16 : 7 + r() * 6, d = besar ? 9 + r() * 8 : 6 + r() * 5
        const h = besar ? 6 + r() * 7 : 3 + (r() < 0.45 ? 3.1 : 0)
        rumah(x, landY(x, z) - 0.5, z, w, d, h, 1.6 + r() * 1.8 + (besar ? 1.2 : 0), Math.round(a / 0.4) * 0.4 + (r() < 0.5 ? 0 : Math.PI / 2), r() < 0.2)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3))
    g.setAttribute('data', new BufferAttribute(new Float32Array(D), 4))
    const uniforms: Record<string, IUniform> = { ...shared(), uMalam: { value: 1 } }
    const m = new Mesh(
        g,
        new ShaderMaterial({
            uniforms,
            side: DoubleSide,
            vertexShader: /* glsl */ `
attribute vec3 color; attribute vec4 data; varying vec3 vC; varying vec3 vN; varying vec4 vD; varying vec3 vW;
void main() { vC = color; vN = normal; vD = data; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_JENDELA}
uniform float uMalam; varying vec3 vC; varying vec3 vN; varying vec4 vD; varying vec3 vW;
void main() {
    vec3 N = normalize(vN), rd = normalize(vW - cameraPosition);
    vec3 al = vC, em = vec3(0.);
    if (vD.z < .5) {
        //dinding: jendela berbaris per lantai, sebagian menyala
        vec2 q = vD.xy / vec2(2.3, 3.1), id = floor(q);
        float j = jendela(q, vec2(.27, .3), vec2(.73, .76)) * step(0., vD.y), k = floor(vD.w + .5);
        float n = hash12(id + k * .37);
        al *= mix(.75, 1., smoothstep(-2., 4., vD.y)) * (.9 + .2 * vnoise(vD.xy * 1.7));
        al = mix(al, vec3(.05, .06, .075), j);
        em = vec3(1.5, .82, .34) * j * step(.62, n) * uMalam * (.6 + .7 * hash12(id * 3.1 + k * .71));
        em += j * mix(uFogA, uFogB, .3) * .12;
    } else if (vD.z < 1.5) {
        al *= .8 + .3 * vnoise(vW.xz * 3.) ;
        al *= .86 + .14 * sin(vD.y * 60.);
    }
    float nl = max(dot(N, uSunDir), 0.);
    float tepi = pow(1. - abs(dot(N, rd)), 3.) * max(dot(rd, uSunDir), 0.);
    vec3 c = al * (mix(uAmbDn, uAmbUp, N.y * .5 + .5) + uSunCol * (nl * .85 + tepi * .3)) + em;
    gl_FragColor = vec4(applyFog(c, cameraPosition, vW), 1.);
}`,
        }),
    )
    m.frustumCulled = false
    return { mesh: m, uniforms }
}
