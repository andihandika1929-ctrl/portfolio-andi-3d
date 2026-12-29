import { AdditiveBlending, BoxGeometry, BufferAttribute, DirectionalLight, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, ShaderMaterial, Vector4, type WebGLRenderer } from 'three'
import type { Loader } from '../../engine/assets'
import { findMesh, rng } from '../../engine/geom'
import { quality } from '../../engine/quality'
import { bidik, hadapi, type Bidang } from '../../engine/lens'
import { createLook, StageSet, type Frame } from '../../engine/StageSet'
import { Track, type Key } from '../../engine/Track'
import { createBirds } from '../../fx/Birds'
import { aimEnv, EnvMix } from '../../fx/EnvMix'
import { createGroves, type FlatTree } from '../../fx/Groves'
import { Mirror, NO_MIRROR } from '../../fx/Mirror'
import { createMist, type Puff } from '../../fx/Mist'
import { createMountainMaterial } from '../../fx/Mountain'
import { LEAF, scatter, worldly, type Spot } from '../../fx/Props'
import { Sky } from '../../fx/Sky'
import { GLSL_COMMON, shared, type Mood } from '../../fx/uniforms'
import { journey, WORLD_PHASES } from '../../film/journey'
import { antara, LANGKAH, langkahDi, letak, tegak, ukuranLayar, type Langkah } from '../../film/langkah'
import { naik, SAMPAI, TENGAH, zona } from '../../film/zona'
import { bedPoint, BEDS, createYard, LAMPS, landY, YARD } from './pave'
import { createTotems, layarPonsel, PHONE } from './totem'
import { createTower } from './tower'
import { createTown } from './town'

const DEG = Math.PI / 180
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
}
const { build: B, info: I } = WORLD_PHASES
const bt = (k: number) => B.start + (B.end - B.start) * k

//cahaya di subuh dan di pagi. arah matahari: derajat dari -z, + ke kanan
const SUBUH = { az: -44, el: 2.2, sun: [0.36, 0.16, 0.11], up: [0.15, 0.2, 0.36], dn: [0.06, 0.065, 0.09], a: [0.05, 0.075, 0.155], b: [0.27, 0.165, 0.185], fog: [0.0006, 0.0032] }
const PAGI = { az: -76, el: 19, sun: [3.4, 2.5, 1.65], up: [0.6, 0.7, 0.92], dn: [0.3, 0.27, 0.24], a: [0.5, 0.6, 0.76], b: [1.15, 0.88, 0.66], fog: [0.0009, 0.0026] }

//tiga ponsel raksasa di pinggir alun-alun
const PONSEL = [
    { x: -24.42, z: 41.85, r: -0.26 },
    { x: -22.6, z: 42.3, r: -0.35 },
    { x: -20.66, z: 43.02, r: -0.45 },
]
const pasangan = (i: number): Bidang => {
    const a = PONSEL[i], b = PONSEL[i + 1]
    return { x: (a.x + b.x) / 2, y: 0.36 + PHONE.h / 2, z: (a.z + b.z) / 2, w: Math.hypot(b.x - a.x, b.z - a.z) + PHONE.w + 0.24, h: PHONE.h + 0.3, hadap: (a.r + b.r) / 2 }
}

//HP tegak: hanya satu ponsel yang didatangi, dan selama tulisan dibaca kamera melihat menaranya
const LATAR = {
    1: { p: [-9, 1.8, 40], l: [0, 13.6, 0], fov: 44 },
    2: { p: [-24, 11, 38], l: [1, 16.6, 0], fov: 44 },
} satisfies Record<1 | 2, Omit<Key, 't'>>
const dekatPonsel = (k: Langkah) => (k.gambar ? 1 : 0)

//dunia Kelarin (dulu bernama Routinely): Jam Gadang di Bukittinggi, dari subuh sampai matahari terbit
export class Plaza extends StageSet {
    track!: Track
    private hp = false //layar tegak
    private isi = 1 //gambar di ponsel tengah

    constructor() {
        super()
        this.jalur(16 / 9)
    }

    //saat bagian info, kamera berhenti di depan ponsel raksasa: dua ponsel dulu, lalu bergeser ke dua berikutnya
    override jalur(aspect: number) {
        const a = pasangan(0), b = pasangan(1), arah = { turun: 0.04 }
        const { lebar, tinggi } = ukuranLayar()
        this.hp = tegak()
        const baca: Key[] = this.hp
            ? LANGKAH.worldRoutinely.map((k) => ({ t: k.t, diam: true, ...(k.gambar ? hadapi(layarPonsel(PONSEL[1]), letak(k.gambar), lebar, tinggi, 44) : LATAR[k.tulis!]) }))
            : [
                  { t: SAMPAI, ...bidik(a, zona.routinely1, 44, aspect, arah) },
                  { t: TENGAH - 0.015, ...bidik(a, zona.routinely1, 44, aspect, { ...arah, dekat: 1.03 }) },
                  { t: TENGAH + 0.035, ...bidik(b, zona.routinely2, 44, aspect, arah) },
                  { t: I.end - 0.01, ...bidik(b, zona.routinely2, 44, aspect, { ...arah, dekat: 1.03 }) },
              ]
        this.track = new Track([
            { t: 0, p: [44, 30, 90], l: [2, 17, 0], fov: 33 },
            { t: B.start, p: [31, 3.4, 53.7], l: [0, 12.8, 0], fov: 37 },
            { t: bt(0.2), p: [23, 1.7, 39], l: [0, 10.4, 0], fov: 43 },
            { t: bt(0.4), p: [5, 1.6, 31], l: [0.6, 11.4, 0], fov: 47 },
            { t: bt(0.6), p: [-9, 9, 33], l: [0, 14.4, 0], fov: 46 },
            { t: bt(0.8), p: [8.2, 21.4, 13.6], l: [0.9, 20.4, 0], fov: 41 },
            { t: bt(1), p: [-24, 11, 38], l: [1, 16.6, 0], fov: 44 },
            ...baca,
            { t: 0.938, p: [-3, 2.6, 34], l: [1, 5, 2], fov: 42 },
            { t: 0.974, p: [5.7, 1.65, 9.9], l: [0, 1.75, 0], fov: 46 },
            { t: 1, p: [0.9, 1.6, 1.56], l: [-3.6, 1.6, -6.2], fov: 50 },
        ])
    }

    private tower!: Awaited<ReturnType<typeof createTower>>
    private totems!: Awaited<ReturnType<typeof createTotems>>
    private yard!: Awaited<ReturnType<typeof createYard>>
    private town!: ReturnType<typeof createTown>
    private sky!: Sky
    private env!: EnvMix
    private sun!: DirectionalLight
    private fill!: DirectionalLight
    private halo = { value: 0 }
    private bulb = { value: 0 }
    private mist!: ReturnType<typeof createMist>

    protected async build(l: Loader, gl: WebGLRenderer) {
        Object.assign(this.look, createLook({ exposure: 1.2, contrast: 1.07, saturation: 1.05, bloom: 0.42, bloomFrom: 1, rays: 0.2, vignette: 0.3, ao: 1.6, aoRadius: 1.5 }))
        this.parallax = 0.4
        const [subuh, pagi, cSubuh, cPagi, riak, kabut, gunung, lampu, semak, pC, pN] = await Promise.all([
            l.tex('langit-subuh.avif', { mip: false }),
            l.tex('langit-pagi.avif', { mip: false }),
            l.env('cahaya-subuh.hdr'),
            l.env('cahaya-pagi.hdr'),
            l.tex('tex/riak.webp', { srgb: false, utuh: true }),
            l.tex('tex/kabut.webp', { srgb: false, repeat: false, utuh: true }),
            l.glb('gunung-jamgadang.glb', true),
            l.glb('benda/lampu-jalan.glb'),
            l.glb('benda/semak.glb'),
            l.tex('tex/pohon-datar-c.avif', { repeat: false }),
            l.tex('tex/pohon-datar-n.webp', { repeat: false, srgb: false }),
        ])
        const s = this.scene

        this.sky = new Sky({ a: subuh, b: pagi, low: -4, rotA: ((0.5791 - 0.5) * 360 - SUBUH.az) * DEG, rotB: ((0.6367 - 0.5) * 360 - PAGI.az) * DEG })
        this.sky.u.uHazeH.value = 12
        s.add(this.sky.mesh)
        this.env = new EnvMix(gl, aimEnv(cSubuh, 0.5791, SUBUH.az), aimEnv(cPagi, 0.6367, PAGI.az))
        cSubuh.dispose()
        cPagi.dispose()
        s.environment = this.env.target.texture

        this.sun = new DirectionalLight('#ffffff', 0)
        this.sun.castShadow = true
        this.sun.shadow.mapSize.set(quality.shadow, quality.shadow)
        Object.assign(this.sun.shadow.camera, { left: -62, right: 62, top: 40, bottom: -34, near: 10, far: 330 })
        this.sun.shadow.bias = -0.0005
        this.sun.shadow.normalBias = 0.06
        this.sun.target.position.set(0, 6, 22)
        this.fill = new DirectionalLight('#8fa4d8', 0.5)
        this.fill.position.set(40, 40, 70)
        s.add(this.sun, this.sun.target, this.fill, this.fill.target)

        this.mirror = new Mirror(0)
        const g = findMesh(gunung, 'Gunung')
        g.material = createMountainMaterial({ mist: 0.75, fieldTop: 40 })
        g.frustumCulled = false
        g.scale.y *= 1.35 //lensa jauh membuat gunung terasa lebih tinggi
        s.add(g)

        this.town = createTown()
        s.add(this.town.mesh)
        this.yard = await createYard(l, this.mirror, riak)
        s.add(this.yard.group)
        this.tower = await createTower(l)
        s.add(this.tower.group)
        this.totems = await createTotems(l, PONSEL)
        s.add(this.totems.group)

        //lampu jalan: kaca & bohlam menyala sampai matahari terbit
        const nyala = this.bulb
        for (const m of scatter(lampu, LAMPS.map(([x, z], i) => ({ x, y: 0, z, r: i * 1.3, s: 1.12 })), {
            shadow: !quality.small,
            material: (m) => {
                const kaca = /glass|bulb/.test(m.name)
                if (kaca) Object.assign(m, { transparent: false, roughness: 0.4, metalness: 0 })
                return worldly(
                    m,
                    kaca ? { uniforms: { uNyala: nyala }, fHead: 'uniform float uNyala;', fColor: 'diffuseColor.rgb = vec3(.62, .6, .55);', fEmissive: 'totalEmissiveRadiance += vec3(3.6, 2.05, .9) * uNyala;' } : {},
                    kaca ? 'kaca-lampu' : 'benda',
                )
            },
        }))
            s.add(m)
        s.add(halos(this.halo))

        const { pohon, perdu } = taman()
        s.add(createGroves(pC, pN, pohon))
        ;['shrub_02_a', 'shrub_02_b', 'shrub_02_c', 'shrub_02_d'].forEach((n, i) => {
            const node = semak.getObjectByName(n)
            if (!node) return
            //HP: separuh semak saja, tanpa bayangan & pantulan
            const titik = perdu.filter((_, k) => k % 4 === i && (!quality.small || k % 8 < 4))
            for (const m of scatter(node, titik, { center: true, shadow: !quality.small, material: (m) => worldly(m, LEAF, 'semak') })) {
                if (quality.small) m.layers.set(NO_MIRROR)
                s.add(m)
            }
        })
        s.add(...benches())

        this.mist = createMist(kabut, embun(), { tint: [1.1, 1.08, 1.1] })
        s.add(this.mist.mesh)
        s.add(createBirds({ count: quality.small ? 9 : 17, from: [-120, 30, -40], to: [90, 38, 20], seconds: 46, size: 0.62, seed: 8 }))
        this.set(0, 0)
    }

    //v 0..5 lapisan bangunan, k 0..1 subuh ke pagi
    private set(v: number, k: number, terang = [0.4, 0.4, 0.4], turun = 0) {
        const m: Mood = this.mood
        const az = lerp(SUBUH.az, PAGI.az, k) * DEG, el = lerp(SUBUH.el, PAGI.el, k) * DEG
        m.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
        //saat matahari baru muncul warnanya jingga, lalu makin putih
        const c = (key: 'sun' | 'up' | 'dn' | 'a' | 'b', i: number) => lerp(SUBUH[key][i], PAGI[key][i], key === 'sun' ? k ** (1 + i * 0.35) : k)
        m.sun.setRGB(c('sun', 0), c('sun', 1), c('sun', 2))
        m.ambUp.setRGB(c('up', 0), c('up', 1), c('up', 2))
        m.ambDn.setRGB(c('dn', 0), c('dn', 1), c('dn', 2))
        m.fogA.setRGB(c('a', 0), c('a', 1), c('a', 2))
        m.fogB.setRGB(c('b', 0), c('b', 1), c('b', 2))
        ;(m.fog as Vector4).set(lerp(SUBUH.fog[0], PAGI.fog[0], k), lerp(SUBUH.fog[1], PAGI.fog[1], k), 0.055, -4)
        m.wind = 0.55

        this.sun.position.copy(m.sunDir).multiplyScalar(150).add(this.sun.target.position)
        this.sun.color.setRGB(1, lerp(0.42, 0.8, k), lerp(0.16, 0.56, k))
        this.sun.intensity = 3.9 * smooth(0.04, 0.85, k)
        this.fill.intensity = lerp(0.3, 0.75, k)
        this.sky.u.uMix.value = k
        this.sky.u.uTintA.value = [0.52, 0.6, 0.8]
        this.sky.u.uGain.value = [1, 0.92]
        this.sky.u.uHaze.value = lerp(0.55, 0.75, k)
        this.env.set(k)
        this.scene.environmentIntensity = lerp(0.24, 0.74, k)
        const lampu = 1 - smooth(0.35, 0.8, k)
        this.halo.value = this.bulb.value = lampu
        this.yard.uniforms.uNyala.value = lampu
        this.town.uniforms.uMalam.value = 1 - smooth(0.2, 0.75, k)

        const L = this.look
        L.exposure = lerp(1.4, 1.42, k)
        L.saturation = lerp(1.08, 1.04, k)
        L.rays = 0.34 * smooth(0.05, 0.6, k)
        L.shadows.setRGB(lerp(0.004, 0.006, k), lerp(0.008, 0.01, k), lerp(0.026, 0.024, k))
        L.highlights.setRGB(1, lerp(0.97, 0.985, k), lerp(0.94, 0.95, k))

        this.tower.set(v, k, jam(v, k))
        this.totems.set(smooth(0.05, 0.98, v), smooth(3.1, 3.95, v), terang, turun, this.hp ? this.isi : null)
    }

    get anchors() {
        return this.tower.anchors
    }

    //selama dibangun: menara di kanan & tulisan di kiri. layar tegak: menara di atas, tulisan di bawah
    override bingkai(t: number, aspect: number): [number, number, number] {
        const k = smooth(0.03, 0.13, t) * (1 - smooth(I.start, I.start + 0.07, t))
        if (this.hp) return [0, naik('routinely0') * k + antara('worldRoutinely', t, (l) => (l.tulis ? naik(`routinely${l.tulis}`) : 0)), 1 - 0.12 * k]
        const sempit = Math.max(0, 1.75 / aspect - 1)
        return [0.14 * k, 0, 1 + (0.06 + sempit * 0.5) * k]
    }

    override calm(t: number) {
        return this.hp ? 1 - antara('worldRoutinely', t, dekatPonsel) : 1
    }

    //isi ponsel mengikuti langkah yang dituju, digantinya selama kamera melihat menara
    private isiHp(t: number) {
        const k = langkahDi(journey.get())
        if (!k) this.isi = t < I.start ? 1 : this.isi
        else if (k.gambar) this.isi = k.id === 'ai' ? 1 : 2
        else if (k.tulis === 1 && Math.abs(t - k.t) < 0.008) this.isi = 2
    }

    update(f: Frame) {
        const v = clamp((f.t - B.start) / (B.end - B.start)) * 5
        const k = smooth(4.12, 5, v)
        //hanya ponsel yang sedang dilihat yang menyala penuh. saat kamera pindah, ponsel pertama turun supaya tidak lewat di belakang tulisan
        const { hp } = this
        const dekat = hp ? antara('worldRoutinely', f.t, dekatPonsel) : smooth(SAMPAI - 0.045, SAMPAI, f.t) * (1 - smooth(I.end, I.end + 0.025, f.t))
        const pindah = hp ? 0 : smooth(TENGAH - 0.012, TENGAH + 0.02, f.t)
        if (hp) this.isiHp(f.t)
        this.set(v, k, [1 - pindah, 1, pindah].map((n) => lerp(0.4, n, dekat)), pindah)
        this.look.bloomFrom = lerp(1, 8, dekat)
        this.look.vignette = lerp(0.3, hp ? 0 : 0.1, dekat)
        this.look.netral = hp ? dekat : 0
        this.yard.rumput.update(f.camera)
        //turun dari awan di awal, masuk ke lorong gelap di akhir
        const turun = 1 - smooth(0, 0.045, f.t), gelap = smooth(0.978, 0.998, f.t)
        this.look.fade = Math.max(turun, gelap)
        this.look.fadeColor.set(gelap > 0 ? '#020308' : '#f2c3a4')
    }
}

//jarum jam: pelan selama dibangun, berputar cepat saat matahari terbit
const jam = (v: number, k: number) => 4.75 + (v / 5) * 0.4 + k * 1.6

//cahaya bulat lembut di sekitar lampu (udara lembap)
function halos(kuat: { value: number }) {
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute('at', new InstancedBufferAttribute(new Float32Array(LAMPS.flatMap(([x, z]) => [x, 3.95, z])), 3))
    g.instanceCount = LAMPS.length
    const m = new Mesh(
        g,
        new ShaderMaterial({
            uniforms: { ...shared(), uKuat: kuat },
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            vertexShader: /* glsl */ `attribute vec3 at; varying vec2 vU; varying float vD; void main() { vU = position.xy; vec4 c = viewMatrix * vec4(at, 1.); vD = -c.z; c.xyz += vec3(position.xy * 2.6, .4); gl_Position = projectionMatrix * c; }`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform float uKuat; varying vec2 vU; varying float vD;
void main() {
    float r = length(vU);
    float a = (exp(-r * r * 9.) * .5 + exp(-r * 3.2) * .22) * smoothstep(1., .6, r);
    gl_FragColor = vec4(vec3(1., .56, .24) * a * uKuat * exp(-vD * .004) * .9, 1.);
}`,
        }),
    )
    m.frustumCulled = false
    m.renderOrder = 12
    return m
}

function taman() {
    const r = rng(91)
    const pohon: FlatTree[] = [], perdu: Spot[] = []
    const di = (b: number, u: number, v: number, h: number, k: number) => {
        const [x, y, z] = bedPoint(BEDS[b], u, v)
        pohon.push({ x, y, z, h, k, balik: r() < 0.5, terang: 0.9 + r() * 0.25 })
    }
    di(0, -1, -8, 9.5, 0)
    di(0, 1.4, 2, 6.2, 2)
    di(0, -2, 9.5, 8.4, 1)
    di(1, 1, 6, 9, 1)
    di(1, 0, -5, 10, 0)
    di(1, -3, 0.5, 5.6, 5)
    di(2, -10, 0, 6, 2)
    di(2, 9, -1, 5.4, 5)
    di(3, 0, -6, 9.5, 0)
    di(3, 1, 5, 6.4, 2)
    di(4, 0, -5, 9.4, 1)
    di(4, 1, 6, 6, 5)
    BEDS.forEach((b) => {
        const n = Math.round((b.a + b.b) * 1.7)
        for (let i = 0; i < n; i++) {
            const a = (i / n) * 6.2832 + r() * 0.3, q = 0.5 + r() * 0.36
            const [x, y, z] = bedPoint(b, Math.cos(a) * b.a * q, Math.sin(a) * b.b * q)
            perdu.push({ x, y: y - 0.05, z, r: r() * 6.28, s: 0.5 + r() * 0.5 })
        }
    })
    //pohon di lereng luar alun-alun, makin rapat makin jauh
    for (let i = 0; i < 230; i++) {
        const a = r() * 6.2832, q = YARD.r + 5 + r() ** 1.2 * 120
        const x = YARD.x + Math.cos(a) * q, z = YARD.z + Math.sin(a) * q
        const k = [0, 0, 1, 1, 2, 5][Math.floor(r() * 6)]
        pohon.push({ x, y: landY(x, z) - 0.4, z, h: (k < 2 ? 8 : 5.5) + r() * 4.5, k, balik: r() < 0.5, terang: 0.75 + r() * 0.4 })
    }
    return { pohon, perdu }
}

//bangku batu & kayu menghadap menara
function benches() {
    const out: Mesh[] = []
    const kayu = worldly(new MeshStandardMaterial({ color: '#5d3a22', roughness: 0.55 }), {}, 'bangku-kayu')
    const batu = worldly(new MeshStandardMaterial({ color: '#8c9096', roughness: 0.5 }), {}, 'bangku-batu')
    for (const [x, z] of [[-17.6, 11], [-17, 14.6], [21, -1], [20, 14.5], [-29, 28], [33, 35]] as const) {
        const r = Math.atan2(-x, -z)
        for (const [m, px, py, w, h, d] of [[batu, -0.8, 0.2, 0.22, 0.4, 0.46], [batu, 0.8, 0.2, 0.22, 0.4, 0.46], [kayu, 0, 0.43, 2.1, 0.06, 0.52]] as const) {
            const b = new Mesh(new BoxGeometry(w, h, d), m)
            b.position.set(x + Math.cos(r) * px, py, z - Math.sin(r) * px)
            b.rotation.y = r
            b.castShadow = b.receiveShadow = true
            out.push(b)
        }
    }
    return out
}

function embun(): Puff[] {
    const r = rng(14), out: Puff[] = []
    for (let i = 0; i < 40; i++) {
        const a = r() * 6.2832, q = 62 + r() * 110
        const x = Math.cos(a) * q, z = 10 + Math.sin(a) * q
        out.push({ x, y: landY(x, z) + 4 + r() * 5, z, w: 50 + r() * 60, h: 9 + r() * 10, a: 0.3 + r() * 0.35 })
    }
    for (let i = 0; i < 12; i++) out.push({ x: (r() - 0.5) * 80, y: 1 + r() * 1.2, z: -28 + r() * 40, w: 22 + r() * 20, h: 2.6 + r() * 2, a: 0.12 + r() * 0.14 })
    return out
}
