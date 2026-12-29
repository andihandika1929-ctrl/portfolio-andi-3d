import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector3, type Texture } from 'three'
import { pena } from '../../engine/draw'
import type { Loader } from '../../engine/assets'
import { NO_MIRROR } from '../../fx/Mirror'
import { patch } from '../../fx/patch'
import { GLSL_ASLI, GLSL_COMMON, GLSL_TAJAM, shared } from '../../fx/uniforms'

//gambar rancangan layar kasir: kotak-kotaknya persis di posisi tampilan aslinya, jadi bisa "berubah" menjadi aplikasi sungguhan
function wireframe() {
    const c = document.createElement('canvas')
    c.width = 1440
    c.height = 900
    const x = pena(c)
    x.fillStyle = '#071a3a'
    x.fillRect(0, 0, 1440, 900)
    x.strokeStyle = 'rgba(120,170,255,.12)'
    x.lineWidth = 1
    for (let i = 0; i <= 1440; i += 40) (x.beginPath(), x.moveTo(i, 0), x.lineTo(i, 900), x.stroke())
    for (let i = 0; i <= 900; i += 40) (x.beginPath(), x.moveTo(0, i), x.lineTo(1440, i), x.stroke())
    x.strokeStyle = '#9cc3ff'
    x.fillStyle = 'rgba(140,185,255,.16)'
    x.lineWidth = 4
    const kotak = (a: number, b: number, w: number, h: number, r = 10, isi = false) => {
        x.beginPath()
        x.roundRect(a, b, w, h, r)
        if (isi) x.fill()
        x.stroke()
    }
    const baris = (a: number, b: number, w: number, h = 10) => {
        x.fillStyle = 'rgba(156,195,255,.6)'
        x.fillRect(a, b, w, h)
        x.fillStyle = 'rgba(140,185,255,.16)'
    }
    kotak(2, 2, 86, 896, 0, true)
    kotak(16, 20, 56, 56, 8, true)
    for (const y of [120, 200, 836]) kotak(30, y, 30, 26, 4)
    kotak(88, 2, 1350, 62, 0)
    baris(120, 24, 130, 16)
    baris(1250, 20, 100)
    x.beginPath()
    x.arc(1388, 32, 20, 0, 7)
    x.stroke()
    kotak(120, 88, 868, 48)
    let q = 120
    for (const w of [86, 120, 128, 78, 112, 104, 96]) {
        kotak(q, 152, w, 40, 20, q === 120)
        q += w + 9
    }
    for (let j = 0; j < 3; j++)
        for (let i = 0; i < 4; i++) {
            const a = 120 + i * 221, b = 208 + j * 160
            kotak(a, b, 205, 144, 12)
            baris(a + 18, b + 24, 100, 13)
            baris(a + 18, b + 50, 64, 8)
            baris(a + 18, b + 102, 74, 16)
            kotak(a + 151, b + 90, 36, 36, 6, true)
        }
    kotak(1021, 64, 417, 834, 0)
    baris(1046, 98, 110, 20)
    kotak(1046, 140, 370, 52)
    for (let i = 0; i < 4; i++) {
        baris(1046, 228 + i * 115, 128, 13)
        baris(1300, 230 + i * 115, 84, 12)
        kotak(1046, 272 + i * 115, 103, 36, 6)
    }
    for (let i = 0; i < 3; i++) {
        baris(1046, 673 + i * 28, 90, 9)
        baris(1346, 673 + i * 28, 70, 9)
    }
    baris(1256, 772, 160, 24)
    kotak(1046, 821, 369, 54, 8, true)
    //garis ukuran
    x.strokeStyle = '#ffd28a'
    x.lineWidth = 2
    x.beginPath()
    x.moveTo(120, 716)
    x.lineTo(988, 716)
    x.moveTo(120, 706)
    x.lineTo(120, 726)
    x.moveTo(988, 706)
    x.lineTo(988, 726)
    x.stroke()
    x.fillStyle = '#ffd28a'
    x.font = '500 26px "JetBrains Mono Variable", monospace'
    x.fillText('menu 4 kolom', 470, 756)
    const t = new CanvasTexture(c)
    t.flipY = false
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return t
}

const W = 7.4, H = (W * 900) / 1440
const PINGGIR = 1.045 //pinggiran kain putih di luar gambar
export const SCREEN = { pos: new Vector3(-15.6, 5.75, 6.4), rot: -0.2, w: W, h: H }
//letak gambarnya saja, tanpa pinggiran kain
export const GAMBAR = { ...SCREEN.pos, w: W / PINGGIR, h: H / PINGGIR, hadap: SCREEN.rot }

//kerucut cahaya dari lensa proyektor ke layar
function sorotan(P: Vector3) {
    const n = 40, m = 6, pos: number[] = [], nor: number[] = [], jar: number[] = [], idx: number[] = []
    const u = new Vector3(), v = new Vector3(), a = new Vector3()
    for (let i = 0; i <= n; i++) {
        const w = (i / n) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w)
        a.set((c * W) / 2, (s * H) / 2, 0.05).sub(P)
        u.set((-s * W) / 2, (c * H) / 2, 0).cross(v.copy(a)).normalize()
        for (let j = 0; j <= m; j++) {
            const k = j / m
            pos.push(P.x + a.x * k + c * 0.03, P.y + a.y * k + s * 0.03, P.z + a.z * k)
            nor.push(u.x, u.y, u.z)
            jar.push(k)
            if (i < n && j < m) {
                const q = i * (m + 1) + j
                idx.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2)
            }
        }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
    g.setAttribute('jarak', new BufferAttribute(new Float32Array(jar), 1))
    g.setIndex(idx)
    return g
}

//layar tancap: bioskop lapangan khas kampung, memutar aplikasi yang sedang dibangun
export async function createCinema(l: Loader) {
    const g = new Group()
    g.position.copy(SCREEN.pos)
    g.rotation.y = SCREEN.rot
    const [kc, kn, ...slides] = await Promise.all([
        l.tex('tex/kayu-c.avif'),
        l.tex('tex/kayu-n.avif', { srgb: false }),
        //HP mendatangi tiga gambar pertama dari dekat, jadi teksturnya tidak dikecilkan
        ...['02', '04', '07', '10'].map((n) => l.tex(`layar/awak-${n}.webp`, { repeat: false, utuh: n !== '10' })),
    ])

    //tiang bambu/kayu, palang, dan tali
    const kayu = patch(new MeshStandardMaterial({ map: kc, roughness: 0.85, color: '#c9a27a' }), { key: 'kayu-polos' })
    kn.dispose()
    const tiang = (x: number, y: number, z: number, r: number, h: number, rx = 0, rz = 0) => {
        const m = new Mesh(new CylinderGeometry(r * 0.85, r, h, 10), kayu)
        m.position.set(x, y, z)
        m.rotation.set(rx, 0, rz)
        m.castShadow = m.receiveShadow = true
        g.add(m)
    }
    const dasar = 1.9 - SCREEN.pos.y
    const atas = H / 2 + 0.75
    for (const s of [-1, 1]) {
        tiang(s * (W / 2 + 0.42), (dasar + atas) / 2, 0, 0.09, atas - dasar)
        tiang(s * (W / 2 + 0.42), dasar + 1.9, -1.25, 0.055, 4.6, 0.6)
    }
    tiang(0, H / 2 + 0.38, 0, 0.055, W + 1.4, 0, Math.PI / 2)
    tiang(0, -H / 2 - 0.34, 0, 0.045, W + 1.2, 0, Math.PI / 2)

    const u = {
        ...shared(),
        tRancang: { value: wireframe() },
        tA: { value: slides[0] as Texture },
        tB: { value: slides[1] as Texture },
        uTarik: { value: 0 }, //rancangan digambar 0..1
        uNyata: { value: 0 }, //rancangan berubah jadi tampilan asli 0..1
        uGanti: { value: 0 }, //perpindahan gambar A ke B
        uTerang: { value: 1 },
        uKibar: { value: 1 }, //kain bergelombang ditiup angin
    }
    const kain = new Mesh(
        new PlaneGeometry(W, H, 36, 22),
        new ShaderMaterial({
            uniforms: u,
            side: DoubleSide,
            vertexShader: /* glsl */ `
${GLSL_COMMON}
uniform float uKibar;
varying vec2 vU; varying vec3 vW; varying vec3 vN; varying float vL;
float lekuk(vec2 p) {
    float t = uTime * .9;
    float tepi = smoothstep(0., .12, p.x) * smoothstep(1., .88, p.x);
    return (sin(p.x * 9. + t) * .5 + sin(p.y * 6. - t * .7 + p.x * 4.) * .5 + sin(p.x * 23. - t * 1.7) * .16) * .035 * tepi * uWind.z * 1.6 * uKibar;
}
void main() {
    vU = vec2(uv.x, 1. - uv.y);
    vec3 p = position;
    float h = lekuk(uv), e = .01;
    p.z += h;
    vec3 n = normalize(vec3(-(lekuk(uv + vec2(e, 0.)) - h) / (e * ${W.toFixed(1)}), -(lekuk(uv + vec2(0., e)) - h) / (e * ${H.toFixed(2)}), 1.));
    vN = normalize(mat3(modelMatrix) * n);
    vec4 w = modelMatrix * vec4(p, 1.);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
}`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_TAJAM}
${GLSL_ASLI}
uniform sampler2D tRancang; uniform sampler2D tA; uniform sampler2D tB;
uniform float uTarik; uniform float uNyata; uniform float uGanti; uniform float uTerang;
varying vec2 vU; varying vec3 vW; varying vec3 vN;
void main() {
    vec2 q = (vU - .5) * ${PINGGIR} + .5;
    vec3 rd = normalize(vW - cameraPosition);
    vec3 N = normalize(vN);
    bool depan = gl_FrontFacing;
    if (!depan) { N = -N; }
    vec3 kain = vec3(.72, .7, .66);
    float tembus = .32 + .5 * max(dot(-N, uSunDir), 0.);
    vec3 c = kain * (mix(uAmbDn, uAmbUp, N.y * .5 + .5) * .9 + uSunCol * (max(dot(N, uSunDir), 0.) * .8 + tembus * .13));
    c *= .9 + .1 * sin(vU.x * 700.) * sin(vU.y * 500.) * exp(-distance(cameraPosition, vW) * .1);
    //tepi gambar dihaluskan selebar satu piksel lebih sedikit, seperti cahaya proyektor yang tidak setajam pisau
    vec2 halus = fwidth(q) * 1.4 + .0012, tp = smoothstep(vec2(0.), halus, q) * smoothstep(vec2(0.), halus, 1. - q);
    float dalam = tp.x * tp.y;
    vec3 r = texture2D(tRancang, q).rgb;
    float gores = smoothstep(uTarik * 1.15, uTarik * 1.15 - .05, q.x * .7 + q.y * .3);
    r = mix(vec3(.004, .012, .035), r, gores) + vec3(.35, .65, 1.4) * exp(-pow((q.x * .7 + q.y * .3 - uTarik * 1.15) * 60., 2.)) * step(uTarik, .98) * step(.01, uTarik);
    float ganti = smoothstep(0., 1., clamp((uGanti * 1.3 - q.x * .3), 0., 1.));
    vec3 a = asli(mix(tajam(tA, q), tajam(tB, q), ganti));
    float batas = uNyata * 1.2 - .1;
    float n = smoothstep(batas + .015, batas - .015, q.x);
    vec3 g = mix(pow(r, vec3(1.22)) * 2.8, a, n) + vec3(1., 1.6, 3.2) * exp(-pow((q.x - batas) * 70., 2.)) * step(.001, uNyata) * step(uNyata, .999);
    //di dalam gambar warna kainnya hampir hilang, jadi hitamnya tetap hitam
    float nyala = dalam * clamp(uTerang * 3., 0., 1.);
    c = c * mix(1., .02, nyala) + g * dalam * uTerang * (depan ? 1. : .35);
    gl_FragColor = vec4(mix(applyFog(c, cameraPosition, vW), c, nyala * .85), 1.);
}`,
        }),
    )
    kain.castShadow = true
    g.add(kain)

    //proyektor di atas meja kecil + berkas cahayanya
    const P = new Vector3(1.5, 3.05 - SCREEN.pos.y, 6.1)
    const hitam = patch(new MeshStandardMaterial({ color: '#15171c', roughness: 0.45, metalness: 0.4 }), { key: 'logam-polos' })
    const kotak = (m: MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number) => {
        const b = new Mesh(new BoxGeometry(w, h, d), m)
        b.position.set(x, y, z)
        b.castShadow = b.receiveShadow = true
        g.add(b)
    }
    kotak(hitam, P.x, P.y, P.z + 0.22, 0.34, 0.24, 0.42)
    kotak(kayu, P.x, P.y - 0.15, P.z + 0.22, 0.8, 0.05, 0.62)
    for (const a of [-1, 1]) for (const b of [-1, 1]) kotak(kayu, P.x + a * 0.34, (dasar + P.y - 0.15) / 2, P.z + 0.22 + b * 0.24, 0.05, P.y - 0.15 - dasar, 0.05)
    for (const [x, z] of [[-2.7, 2.7], [0, 2.6], [2.6, 2.8], [-1.7, 4.3]]) {
        kotak(kayu, x, dasar + 0.42, z, 1.9, 0.05, 0.32)
        for (const s of [-1, 1]) kotak(kayu, x + s * 0.8, dasar + 0.2, z, 0.06, 0.42, 0.28)
    }
    const bg = sorotan(P)
    const sinar = new Mesh(
        bg,
        new ShaderMaterial({
            uniforms: { ...shared(), uTerang: u.uTerang, uPoros: { value: new Vector3(0, 0, 0.05).sub(P).normalize() } },
            transparent: true,
            depthWrite: false,
            side: DoubleSide,
            blending: AdditiveBlending,
            vertexShader: /* glsl */ `attribute float jarak; uniform vec3 uPoros; varying float vJ; varying vec3 vW; varying vec3 vN; varying vec3 vP; void main() { vJ = jarak; vN = mat3(modelMatrix) * normal; vP = mat3(modelMatrix) * uPoros; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform float uTerang; varying float vJ; varying vec3 vW; varying vec3 vN; varying vec3 vP;
void main() {
    float debu = .6 + .8 * fbm3(vec2(vW.x + vW.z * .6, vW.y) * 1.3 + uTime * vec2(.12, .05));
    //memudar ke pinggir kerucut, jadi tidak ada garis tepi yang tajam
    vec3 V = normalize(cameraPosition - vW);
    float pinggir = abs(dot(normalize(vN), V));
    //dari belakang proyektor cahayanya hampir tidak terlihat, dari samping paling jelas
    float samping = smoothstep(.02, .4, 1. - abs(dot(vP, V)));
    //dijepit 0..1: di ujung lensa segitiganya sangat tipis, nilainya bisa meleset jauh dan jadi kilatan putih
    float j = clamp(vJ, 0., 1.);
    float a = exp(-j * 7.) * .42 * smoothstep(.8, .3, j) * pinggir * pinggir * samping;
    gl_FragColor = vec4(vec3(.72, .85, 1.) * a * debu * uTerang * .5, 1.);
}`,
        }),
    )
    sinar.layers.set(NO_MIRROR)
    sinar.renderOrder = 15
    g.add(sinar)

    let kini = 0, tuju = 0, ganti = 1
    return {
        group: g,
        //draw 0..1 rancangan ditarik, real 0..1 menjadi tampilan asli, slide = gambar ke berapa, nyala = terang proyektor (1 = warna asli gambarnya),
        //tenang 0..1 = kainnya ditarik rata
        set(draw: number, real: number, slide: number, nyala: number, dt: number, tenang = 0) {
            u.uKibar.value = 1 - tenang
            u.uTarik.value = draw
            u.uNyata.value = real
            //pergantian gambar berjalan sendiri (0,6 detik), jadi tidak berhenti di tengah saat gulir berhenti
            ganti = Math.min(1, ganti + dt / 0.6)
            if (ganti === 1) {
                kini = tuju
                if (slide !== kini) {
                    tuju = slide
                    ganti = dt === Infinity ? 1 : 0
                }
            }
            u.tA.value = slides[kini] as Texture
            u.tB.value = slides[tuju] as Texture
            u.uGanti.value = ganti
            u.uTerang.value = Math.min(1, draw * 6) * nyala
        },
    }
}
