import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, type IUniform, type WebGLRenderer } from 'three'
import { profile as data } from '../../data/profile'
import { signAt, SIGN_PHASE } from '../../film/journey'
import type { Loader } from '../../engine/assets'
import { rng } from '../../engine/geom'
import { quality } from '../../engine/quality'
import { createLook, StageSet, type Frame } from '../../engine/StageSet'
import { Track, type Key } from '../../engine/Track'
import { GLSL_MIRROR, Mirror, NO_MIRROR } from '../../fx/Mirror'
import { GLSL_WATER } from '../../fx/Water'
import { GLSL_COMMON, GLSL_TAJAM, shared, U } from '../../fx/uniforms'
import { archGeometry, axis, floorGeometry, HALF, LENGTH, rockGeometry, side, STEP, tangent, TOP } from './shape'
import { SIGN, signTexture } from './signs'

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
}

const groups = data.skills.groups
const NG = groups.length
const NA = Math.floor(LENGTH / STEP)
//papan bergantian kiri-kanan, jaraknya sama
const at = (i: number) => 13 + (i * (LENGTH - 34)) / Math.max(1, NG - 1)
const kiri = (i: number) => (i % 2 === 0 ? -1 : 1)

const place = (i: number) => {
    const s = at(i), q = kiri(i)
    const p = axis(s).addScaledVector(side(s), q * 1.56)
    p.y = 1.95
    //papan menghadap ke arah datangnya kamera
    const n = tangent(s).multiplyScalar(-0.92).addScaledVector(side(s), -q * 0.38).normalize()
    return { s, p, n }
}
const SIGNS = groups.map((_, i) => place(i))

//cahaya batu: garis lampu di lengkung baja, papan skill, bohlam, dan cahaya siang dari ujung
const GLSL_LIGHT = /* glsl */ `
uniform float uLengkung[${NA}]; uniform float uPapan[${NG}];
uniform vec3 uPapanP[${NG}]; uniform vec3 uPapanN[${NG}];
uniform float uKeluar;
float kilat(vec3 N, vec3 V, vec3 L, float r) {
    vec3 H = normalize(V + L);
    float a = r * r, d = max(dot(N, H), 0.);
    float k = d * d * (a * a - 1.) + 1.;
    return a * a / (3.14159 * k * k + 1e-4) * (.04 + .96 * pow(1. - max(dot(V, H), 0.), 5.)) * .25;
}
//T arah jalan, M arah ke tengah lorong, s jarak dari pintu masuk
vec3 cahaya(vec3 P, vec3 N, vec3 V, vec3 T, vec3 M, float s, vec3 al, float r, float teduh) {
    vec3 c = al * vec3(.02, .028, .05) * teduh, kil = vec3(0.), dif = vec3(0.);
    int k = int(floor(s / ${STEP.toFixed(1)}));
    for (int i = -1; i <= 2; i++) {
        int id = k + i;
        if (id < 0 || id >= ${NA}) continue;
        float ds = (float(id) + .5) * ${STEP.toFixed(1)} - s;
        vec3 Lv = T * ds + M * .3;
        float d = length(Lv);
        vec3 L = Lv / d;
        float e = uLengkung[id] / (d * d * .55 + d * .5 + .2);
        dif += vec3(.62, .82, 1.25) * e * max(dot(N, L), 0.) * 2.;
        kil += vec3(.62, .82, 1.25) * e * kilat(N, V, L, r) * 1.4;
        //bohlam hangat di atap, di antara dua lengkung
        vec3 Lb = T * (ds + ${(STEP / 2).toFixed(2)}) + M * 1.9 + vec3(0., (3.62 - P.y) * .75, 0.);
        float db = length(Lb);
        float eb = uLengkung[id] * 1.9 / (db * db * .6 + .3);
        dif += vec3(1.5, .72, .26) * eb * max(dot(N, Lb / db), 0.);
        kil += vec3(1.5, .72, .26) * eb * kilat(N, V, Lb / db, r);
    }
    for (int i = 0; i < ${NG}; i++) {
        vec3 Lv = uPapanP[i] - P;
        float d2 = dot(Lv, Lv);
        if (d2 > 260.) continue;
        vec3 L = Lv / sqrt(d2);
        float e = uPapan[i] * (max(dot(-L, uPapanN[i]), 0.) + .05) * 5.2 / (d2 + 1.6);
        dif += vec3(.55, .74, 1.15) * e * max(dot(N, L), 0.);
        kil += vec3(.55, .74, 1.15) * e * kilat(N, V, L, r) * 1.6;
    }
    //siang di ujung lorong
    float u = clamp(1. - (${LENGTH.toFixed(1)} - s) / 44., 0., 1.);
    float eu = uKeluar * u * u * u * 3.4;
    dif += vec3(.95, 1.02, 1.12) * eu * (max(dot(N, T), 0.) * .8 + .06);
    kil += vec3(.95, 1.02, 1.12) * eu * kilat(N, V, T, r) * 1.1;
    return c + al * dif * teduh + kil * teduh;
}
//udara lembap di lorong: menyala dekat lampu dan makin putih ke arah keluar
vec3 udara(vec3 c, vec3 P, float s) {
    float d = distance(cameraPosition, P);
    c *= exp(-d * .016);
    float u = clamp(1. - (${LENGTH.toFixed(1)} - s) / 60., 0., 1.);
    c += vec3(.55, .66, .86) * uKeluar * pow(u, 3.) * (1. - exp(-d * .05)) * .55;
    return c + vec3(.0035, .0055, .011) * (1. - exp(-d * .03));
}
`

const V = /* glsl */ `
attribute vec2 data;
varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec2 vD;
void main() { vU = uv; vD = data; vN = normal; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`

//dunia skill: lorong batu dengan papan-papan cahaya, berakhir di cahaya siang
export class Tunnel extends StageSet {
    track: Track
    private arch = new Float32Array(NA)
    private sign = new Float32Array(NG)
    private exit = { value: 1 }
    private led!: InstancedMesh
    private bulbs!: InstancedMesh
    private faces: ShaderMaterial[] = []
    private camS = 0

    constructor() {
        super()
        this.near = 0.05
        this.far = 220
        this.parallax = 0.12
        this.handheld = 2.2
        this.track = new Track(keys(false))
        this.tegak = new Track(keys(true))
    }

    protected async build(l: Loader, _gl: WebGLRenderer) {
        Object.assign(this.look, createLook({ exposure: 1.5, contrast: 1.08, saturation: 1.06, bloom: 0.75, bloomFrom: 0.9, rays: 0, vignette: 0.42, ao: 2.2, aoRadius: 0.9 }))
        this.look.shadows.set(0.002, 0.005, 0.016)
        this.look.highlights.set(0.97, 0.99, 1)
        const m = this.mood
        m.sun.setRGB(2.2, 2.3, 2.5)
        m.wind = 0
        const [rC, rN, gC, gN, riak] = await Promise.all([
            l.tex('tex/tebing-c.avif'),
            l.tex('tex/tebing-n.avif', { srgb: false }),
            l.tex('tex/ubin-c.avif'),
            l.tex('tex/ubin-n.avif', { srgb: false }),
            l.tex('tex/riak.webp', { srgb: false, utuh: true }),
        ])
        await Promise.all([document.fonts?.load('40px Anton'), document.fonts?.load('500 40px "Inter Variable"')]).catch(() => {})
        const s = this.scene
        s.background = new Color(0, 0, 0)
        //siang yang menyilaukan di ujung lorong
        const siang = new Mesh(new PlaneGeometry(14, 14), new MeshBasicMaterial({ color: new Color(5.2, 5.6, 6.4), side: DoubleSide }))
        siang.position.copy(axis(LENGTH + 0.6)).setY(2)
        s.add(siang)
        this.mirror = new Mirror(0)
        const cahaya: Record<string, IUniform> = {
            ...shared(),
            uLengkung: { value: this.arch },
            uPapan: { value: this.sign },
            uPapanP: { value: SIGNS.map((q) => q.p) },
            uPapanN: { value: SIGNS.map((q) => q.n) },
            uKeluar: this.exit,
        }

        const rock = new Mesh(
            rockGeometry(quality.small),
            new ShaderMaterial({
                side: DoubleSide,
                uniforms: { ...cahaya, tC: { value: rC }, tN: { value: rN } },
                vertexShader: V,
                fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_LIGHT}
uniform sampler2D tC; uniform sampler2D tN;
varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec2 vD;
void main() {
    vec3 N = normalize(vN), Vw = normalize(cameraPosition - vW);
    if (dot(N, Vw) < 0.) N = -N;
    vec2 q = vU * .34;
    vec3 c = texture2D(tC, q).rgb, c2 = texture2D(tC, q * .37 + .4).rgb;
    c = c * mix(vec3(1.), c2 * 2.4, .55);
    c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, .62) * vec3(1.02, .96, .9);
    vec3 n = texture2D(tN, q).rgb, n2 = texture2D(tN, q * .37 + .4).rgb;
    //arah permukaan dari dua ukuran tekstur
    vec3 T = normalize(dFdx(vW) * dFdy(vU.y) - dFdy(vW) * dFdx(vU.y));
    if (dot(T, vec3(0., 0., -1.)) < 0.) T = -T;
    vec3 B = normalize(cross(N, T));
    vec2 t = (n.rg - .5) * 1.5 + (n2.rg - .5) * 1.3;
    vec3 Nn = normalize(N + T * t.x - B * t.y);
    //rembesan air: jalur basah turun dari atap
    float basah = smoothstep(.5, .72, fbm3(vec2(vU.x * .8, vU.y * .22))) * .8 + smoothstep(.9, .1, vW.y) * .6;
    basah = clamp(basah, 0., 1.);
    c *= mix(1., .5, basah);
    float r = mix(.42 + .5 * n.b, .2 + .2 * n.b, basah);
    float teduh = smoothstep(.95, -.25, vD.y) * mix(.6, 1., n.b) * smoothstep(-.2, .7, vW.y + .35);
    vec3 col = cahaya(vW, Nn, Vw, T, N, vD.x, c, r, teduh);
    gl_FragColor = vec4(udara(col, vW, vD.x), 1.);
}`,
            }),
        )
        const lantai = new Mesh(
            floorGeometry(),
            new ShaderMaterial({
                side: DoubleSide,
                uniforms: { ...cahaya, ...this.mirror.uniforms, tC: { value: gC }, tN: { value: gN }, tRiak: { value: riak } },
                vertexShader: V,
                fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_LIGHT}
${GLSL_MIRROR}
${GLSL_WATER}
uniform sampler2D tC; uniform sampler2D tN;
varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec2 vD;
void main() {
    vec3 Vw = normalize(cameraPosition - vW);
    vec2 q = vU * .42;
    vec3 c = texture2D(tC, q).rgb * .34, n = texture2D(tN, q).rgb;
    float tepi = smoothstep(1.7, 2.7, abs(vU.y));
    c *= mix(1., .55, tepi);
    float g = fbm3(vU * vec2(.5, .8) + 2.3) * .75 + fbm3(vU * 2.1) * .25;
    float genang = smoothstep(.5, .56, g + (n.b - .5) * .14 + tepi * .08);
    vec2 t = (n.rg - .5) * 2. * (1. - genang);
    //riak kecil dari tetesan air
    vec2 rk = riak(vW.xz * 3.2, .06) * genang;
    for (int i = 0; i < 3; i++) {
        float w = uTime * .55 + float(i) * .37, id = floor(w), f = fract(w);
        vec2 pt = vec2(floor(vU.x / 5.) * 5. + 2.5 + (hash12(vec2(id, float(i) + floor(vU.x / 5.))) - .5) * 3.6, (hash12(vec2(id + 7., float(i) * 3.1)) - .5) * 3.4);
        vec2 dv = vU - pt;
        float d = length(dv), gel = sin((d - f * 1.5) * 34.) * exp(-pow((d - f * 1.5) * 7., 2.)) * (1. - f);
        rk += dv / max(d, .001) * gel * .05;
    }
    vec3 N = normalize(vec3(t.x * .7 - rk.x, 1., -t.y * .7 - rk.y));
    vec3 T = vec3(0., 0., -1.);
    vec3 col = cahaya(vW, N, Vw, T, vec3(0., 1., 0.), vD.x, c, mix(.34, .12, genang), mix(1., .5, tepi));
    float cv = max(Vw.y, 0.);
    float fr = mix(.03 + .42 * pow(1. - cv, 3.), .05 + .95 * pow(1. - cv, 4.), genang);
    vec3 p = mirrorAt(vW, (rk + t * .05) * vec2(.6, 1.) * .5, mix(.4, .03, genang));
    col = mix(col, p, clamp(fr, 0., 1.));
    gl_FragColor = vec4(udara(col, vW, vD.x), 1.);
}`,
            }),
        )
        lantai.layers.set(NO_MIRROR)
        rock.frustumCulled = lantai.frustumCulled = false
        s.add(rock, lantai)

        //lengkung baja & garis lampunya
        const baja = new InstancedMesh(archGeometry(0.02, 0.2, 0.17), this.solid(cahaya, [0.05, 0.055, 0.065], 0.42), NA)
        this.led = new InstancedMesh(archGeometry(0.19, 0.045, 0.022), glow([1.2, 1.65, 2.6], 1.35), NA)
        const o = new Object3D(), nyala = new Float32Array(NA)
        for (let i = 0; i < NA; i++) {
            const u = (i + 0.5) * STEP
            axis(u, o.position)
            o.lookAt(axis(u).add(tangent(u)))
            o.updateMatrix()
            baja.setMatrixAt(i, o.matrix)
            this.led.setMatrixAt(i, o.matrix)
        }
        this.led.geometry.setAttribute('nyala', instanced(nyala))
        baja.frustumCulled = this.led.frustumCulled = false
        s.add(baja, this.led)

        //kabel di atap dan bohlam bersangkar di antara lengkung
        this.bulbs = new InstancedMesh(new SphereGeometry(0.052, 14, 10), glow([3.4, 1.7, 0.62], 1.9), NA)
        const topi = new InstancedMesh(new BoxGeometry(0.1, 0.12, 0.1), this.solid(cahaya, [0.04, 0.04, 0.045], 0.5), NA)
        const m4 = new Matrix4()
        for (let i = 0; i < NA; i++) {
            const u = (i + 1) * STEP, p = axis(u)
            this.bulbs.setMatrixAt(i, m4.makeTranslation(p.x, TOP - 0.86, p.z))
            topi.setMatrixAt(i, m4.makeTranslation(p.x, TOP - 0.76, p.z))
        }
        this.bulbs.geometry.setAttribute('nyala', instanced(nyala))
        s.add(this.bulbs, topi, cable(this.solid(cahaya, [0.02, 0.02, 0.024], 0.6)))

        //papan skill
        SIGNS.forEach((q, i) => {
            const g = new Group()
            g.position.copy(q.p)
            g.lookAt(q.p.clone().add(q.n))
            const face = new ShaderMaterial({
                uniforms: { ...shared(), tP: { value: signTexture(groups[i].label, groups[i].items) }, uNyala: { value: 0 }, uKeluar: this.exit, uTulis: { value: 0 } },
                vertexShader: 'varying vec2 vU; varying vec3 vW; void main() { vU = vec2(uv.x, 1. - uv.y); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
                fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_TAJAM}
uniform sampler2D tP; uniform float uNyala; uniform float uTulis; varying vec2 vU; varying vec3 vW;
void main() {
    vec3 c = tajam(tP, vU);
    c = pow(c, vec3(1.1)) * 1.25;
    //tulisan menyala dari kiri ke kanan
    float g = smoothstep(uTulis * 1.25, uTulis * 1.25 - .12, vU.x);
    c = c * g + vec3(.4, .8, 2.) * exp(-pow((vU.x - uTulis * 1.25) * 40., 2.)) * step(.01, uTulis) * step(uTulis, .97) * .5;
    vec2 px = fract(vU * vec2(420., 252.)) - .5;
    c *= mix(1., .72 + .28 * smoothstep(.5, .2, max(abs(px.x), abs(px.y))), smoothstep(6., 2., distance(vW, cameraPosition)));
    //kaca depan: pantulan tipis di tepi
    c += vec3(.012, .018, .032);
    gl_FragColor = vec4(c * uNyala + vec3(.004, .006, .011), 1.);
}`,
            })
            this.faces.push(face)
            const f = new Mesh(new PlaneGeometry(SIGN.w, SIGN.h), face)
            f.position.z = 0.075
            const badan = new Mesh(new BoxGeometry(SIGN.w + 0.14, SIGN.h + 0.14, 0.12), this.solid(cahaya, [0.03, 0.034, 0.042], 0.3))
            g.add(badan, f)
            //dudukan ke dinding
            for (const y of [-0.7, 0.7]) {
                const b = new Mesh(new BoxGeometry(2.4, 0.08, 0.08), this.solid(cahaya, [0.04, 0.045, 0.055], 0.4))
                b.position.set(kiri(i) * 1.6, y, -0.09)
                g.add(b)
            }
            s.add(g)
        })
        s.add(dust(this.exit))
    }

    //benda padat gelap yang kena cahaya lorong (baja, bingkai, kabel)
    private solid(cahaya: Record<string, IUniform>, warna: [number, number, number], kasar: number) {
        return new ShaderMaterial({
            uniforms: { ...cahaya, uWarna: { value: warna }, uKasar: { value: kasar } },
            side: DoubleSide,
            vertexShader: /* glsl */ `
varying vec3 vW; varying vec3 vN;
void main() {
    mat4 m = modelMatrix;
#ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
#endif
    vec4 w = m * vec4(position, 1.);
    vW = w.xyz; vN = mat3(m) * normal;
    gl_Position = projectionMatrix * viewMatrix * w;
}`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_LIGHT}
uniform vec3 uWarna; uniform float uKasar; varying vec3 vW; varying vec3 vN;
void main() {
    vec3 N = normalize(vN), Vw = normalize(cameraPosition - vW);
    if (dot(N, Vw) < 0.) N = -N;
    float s = -vW.z;
    float karat = fbm3(vW.xy * 7. + vW.z * 5.);
    vec3 al = uWarna * mix(vec3(1.5, 1.15, .9), vec3(.8, .9, 1.05), karat);
    vec3 c = cahaya(vW, N, Vw, vec3(0., 0., -1.), normalize(vec3(0., 1.9 - vW.y, 0.) + N), s, al, uKasar * mix(1.3, .8, karat), 1.);
    gl_FragColor = vec4(udara(c, vW, s), 1.);
}`,
        })
    }

    //saat judul tampil di kiri, lorong digeser ke kanan
    override bingkai(t: number, aspect: number): [number, number, number] {
        const judul = 1 - smooth(SIGN_PHASE.start - 0.03, SIGN_PHASE.start + 0.05, t)
        return aspect < 1 ? [0, 0.12 * (1 - smooth(0.88, 0.95, t)), 1] : [0.15 * judul, 0, 1]
    }

    update(f: Frame) {
        const cam = f.camera.position
        this.camS = -cam.z
        const nyala = this.led.geometry.getAttribute('nyala') as BufferAttribute
        const nb = this.bulbs.geometry.getAttribute('nyala') as BufferAttribute
        const judul = 1 - smooth(SIGN_PHASE.start - 0.02, SIGN_PHASE.start + 0.05, f.t)
        for (let i = 0; i < NA; i++) {
            //menyala satu per satu di depan kamera, sedikit berkedip saat baru hidup.
            //kedipnya ikut gulir (bukan waktu), jadi diam saat pengunjung berhenti membaca
            const s = (i + 0.5) * STEP, k = clamp((this.camS + 25 - s) / 5)
            const kedip = k > 0.02 && k < 0.98 ? 0.55 + 0.45 * Math.sign(Math.sin(k * 31 + i * 3) + Math.sin(k * 53 + i)) : 1
            //selama judul tampil, lampu yang lewat di belakang tulisan dibiarkan redup
            const v = (f.still ? (k > 0 ? 1 : 0) : smooth(0, 1, k) * kedip) * (1 - 0.95 * judul * smooth(3.6, 2.4, s - this.camS))
            this.arch[i] = v
            nyala.setX(i, v)
            nb.setX(i, v)
        }
        nyala.needsUpdate = nb.needsUpdate = true
        for (let i = 0; i < NG; i++) {
            const k = clamp((this.camS + 15.5 - SIGNS[i].s) / 6)
            this.sign[i] = smooth(0, 0.5, k)
            this.faces[i].uniforms.uNyala.value = smooth(0, 0.3, k)
            this.faces[i].uniforms.uTulis.value = smooth(0.08, 1, k)
        }
        //masuk dari gelap, keluar ke cahaya putih
        const masuk = 1 - smooth(0, 0.05, f.t), keluar = smooth(0.93, 0.995, f.t)
        this.look.fade = Math.max(masuk, keluar)
        this.look.fadeColor.set(keluar > 0 ? '#f3f7ff' : '#020308')
        this.look.exposure = 1.5 - 0.35 * smooth(0.8, 0.97, f.t)
    }
}

//jalur jalan: mendekat ke tiap papan dari sisi seberangnya, lalu kembali ke tengah
function keys(tegak: boolean): Key[] {
    const k: Key[] = []
    const pos = (s: number, x: number, y: number): [number, number, number] => {
        const p = axis(s).addScaledVector(side(s), x)
        return [p.x, y, p.z]
    }
    const T0 = SIGN_PHASE.start, T1 = SIGN_PHASE.end
    //selama judul tampil, kamera di antara dua lengkung supaya lampunya tidak menabrak tulisan
    k.push({ t: 0, p: pos(-0.2, 0, 1.55), l: pos(9.5, 0, 1.75), fov: 50 })
    k.push({ t: T0 - 0.015, p: pos(2.2, 0, 1.58), l: pos(11.8, 0, 1.75), fov: 50 })
    for (let i = 0; i < NG; i++) {
        const { s, p } = SIGNS[i], q = kiri(i), t = signAt(i, NG)
        const a = axis(s + 5)
        //layar tegak: papan tepat di tengah, sedikit lebih jauh supaya muat
        if (tegak) k.push({ t, p: pos(s - 4.9, -q * 0.7, 1.62), l: [p.x, 1.9, p.z], fov: 48 })
        else k.push({ t, p: pos(s - 4.2, -q * 1.0, 1.62), l: [p.x * 0.66 + a.x * 0.34, 1.88, p.z * 0.66 + a.z * 0.34], fov: 50 })
        if (i < NG - 1) {
            const m = (s + at(i + 1)) / 2 - 1.2
            k.push({ t: t + (0.5 * (T1 - T0)) / NG, p: pos(m, 0, 1.6), l: pos(m + 9, 0, 1.8), fov: 52 })
        }
    }
    k.push({ t: 0.94, p: pos(LENGTH - 13, 0, 1.6), l: pos(LENGTH + 6, 0, 1.9), fov: 50 })
    k.push({ t: 1, p: pos(LENGTH - 1.5, 0, 1.6), l: pos(LENGTH + 16, 0, 1.9), fov: 54 })
    return k
}

const instanced = (a: Float32Array) => new InstancedBufferAttribute(a.slice(), 1)

//benda bercahaya sendiri dengan nyala per instance
function glow(warna: [number, number, number], kuat: number) {
    return new ShaderMaterial({
        uniforms: { ...shared(), uWarna: { value: warna }, uKuat: { value: kuat } },
        side: DoubleSide,
        vertexShader: 'attribute float nyala; varying float vNy; varying vec3 vW; void main() { vNy = nyala; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `${GLSL_COMMON}\nuniform vec3 uWarna; uniform float uKuat; varying float vNy; varying vec3 vW;\nvoid main() { gl_FragColor = vec4(uWarna * uKuat * vNy * exp(-distance(cameraPosition, vW) * .012) + vec3(.006), 1.); }`,
    })
}

function cable(m: ShaderMaterial) {
    const n = Math.floor(LENGTH / 0.55), g = new Group()
    for (const x of [-0.14, 0.1]) {
        const P: number[] = [], N: number[] = [], I: number[] = []
        for (let i = 0; i <= n; i++) {
            const s = (i / n) * LENGTH, c = axis(s), r = side(s), y = TOP - 0.66 - 0.1 * Math.abs(Math.sin((s / STEP) * Math.PI))
            for (let j = 0; j < 5; j++) {
                const w = (j / 5) * Math.PI * 2, rx = Math.cos(w), ry = Math.sin(w)
                P.push(c.x + r.x * (x + rx * 0.018), y + ry * 0.018, c.z + r.z * (x + rx * 0.018))
                N.push(r.x * rx, ry, r.z * rx)
            }
        }
        for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) {
            const a = i * 5 + j, b = i * 5 + ((j + 1) % 5)
            I.push(a, b, a + 5, b, b + 5, a + 5)
        }
        const q = new BufferGeometry()
        q.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
        q.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3))
        q.setIndex(I)
        const k = new Mesh(q, m)
        k.frustumCulled = false
        g.add(k)
    }
    return g
}

//debu halus yang melayang di cahaya
function dust(keluar: { value: number }) {
    const r = rng(5), n = quality.small ? 220 : 700, P = new Float32Array(n * 3), R = new Float32Array(n)
    for (let i = 0; i < n; i++) {
        const s = r() * LENGTH, c = axis(s), q = side(s), x = (r() - 0.5) * 4.4
        P.set([c.x + q.x * x, 0.2 + r() * 3.4, c.z + q.z * x], i * 3)
        R[i] = r()
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(P, 3))
    g.setAttribute('acak', new BufferAttribute(R, 1))
    const m = new Points(
        g,
        new ShaderMaterial({
            uniforms: { ...shared(), uKeluar: keluar, uRes: U.uRes },
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            vertexShader: `${GLSL_COMMON}
attribute float acak; uniform vec2 uRes; varying float vA;
void main() {
    vec3 p = position + vec3(sin(uTime * .21 + acak * 40.), sin(uTime * .13 + acak * 90.), sin(uTime * .17 + acak * 60.)) * .22;
    vec4 v = viewMatrix * vec4(p, 1.);
    float d = -v.z;
    vA = smoothstep(.35, 1.4, d) * smoothstep(17., 5., d) * (.25 + .75 * acak);
    gl_PointSize = clamp((1.2 + acak * 2.2) * 9. / max(d, .4), 1., 9.) * max(uRes.y / 1000., 1.);
    gl_Position = projectionMatrix * v;
}`,
            fragmentShader: `varying float vA; void main() { float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.5, .68, 1.) * exp(-r * r * 18.) * vA * .32, 1.); }`,
        }),
    )
    m.frustumCulled = false
    m.layers.set(NO_MIRROR)
    return m
}
