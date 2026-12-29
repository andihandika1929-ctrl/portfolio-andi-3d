import { CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, ShaderMaterial, Shape, ShapeGeometry, SRGBColorSpace, type Texture } from 'three'
import { pena } from '../../engine/draw'
import type { Loader } from '../../engine/assets'
import { patch } from '../../fx/patch'
import { GLSL_ASLI, GLSL_COMMON, GLSL_TAJAM, shared } from '../../fx/uniforms'

//gambar rancangan tiap layar, kotaknya pas dengan tampilan aslinya (ukuran asli 520 x 970)
function wireframe(k: number) {
    const c = document.createElement('canvas')
    c.width = 1040
    c.height = 1940
    const x = pena(c)
    x.scale(2, 2)
    x.fillStyle = '#061736'
    x.fillRect(0, 0, 520, 970)
    x.strokeStyle = 'rgba(120,170,255,.13)'
    x.lineWidth = 1
    for (let i = 0; i <= 520; i += 26) (x.beginPath(), x.moveTo(i, 0), x.lineTo(i, 970), x.stroke())
    for (let i = 0; i <= 970; i += 26) (x.beginPath(), x.moveTo(0, i), x.lineTo(520, i), x.stroke())
    x.strokeStyle = '#a5c8ff'
    x.lineWidth = 3
    const kotak = (a: number, b: number, w: number, h: number, r = 12, isi = false) => {
        x.beginPath()
        x.roundRect(a, b, w, h, r)
        x.fillStyle = 'rgba(140,185,255,.17)'
        if (isi) x.fill()
        x.stroke()
    }
    const bulat = (a: number, b: number, r: number, isi = false) => {
        x.beginPath()
        x.arc(a, b, r, 0, 7)
        x.fillStyle = 'rgba(140,185,255,.3)'
        if (isi) x.fill()
        x.stroke()
    }
    const baris = (a: number, b: number, w: number, h = 9) => {
        x.fillStyle = 'rgba(165,200,255,.62)'
        x.fillRect(a, b, w, h)
    }
    if (k === 0) {
        kotak(27, 44, 76, 76, 16, true)
        baris(119, 58, 156, 24)
        baris(119, 103, 246, 10)
        kotak(27, 154, 466, 347, 28)
        baris(56, 200, 244, 13)
        bulat(440, 207, 24, true)
        for (const y of [253, 331, 410]) {
            kotak(56, y, 409, 62, 18)
            bulat(86, y + 31, 7, true)
            baris(108, y + 25, 128)
            baris(350, y + 25, 91)
        }
        baris(110, 556, 300, 30)
        baris(30, 612, 460)
        baris(125, 645, 270)
        kotak(27, 690, 466, 76, 20, true)
        baris(165, 721, 234, 14)
        baris(30, 795, 462)
        kotak(27, 839, 27, 27, 6, true)
        baris(70, 841, 380)
        baris(43, 928, 434)
    } else if (k === 1) {
        baris(27, 52, 200)
        baris(27, 80, 122, 28)
        bulat(466, 70, 27)
        kotak(2, 116, 516, 880, 36)
        baris(233, 133, 54, 5)
        kotak(27, 154, 43, 43, 14, true)
        baris(82, 165, 216, 20)
        kotak(315, 173, 118, 33, 16)
        bulat(469, 189, 24)
        baris(27, 208, 200)
        kotak(27, 249, 466, 408, 20)
        baris(50, 275, 120, 13)
        kotak(50, 309, 420, 58, 14, true)
        kotak(50, 380, 204, 84, 14, true)
        kotak(266, 380, 204, 84, 14, true)
        kotak(50, 477, 420, 58, 14, true)
        baris(100, 333, 46)
        baris(345, 333, 88)
        baris(88, 397, 60)
        baris(76, 430, 90)
        baris(304, 397, 48)
        baris(292, 430, 86)
        baris(100, 502, 116)
        baris(324, 502, 114)
        kotak(356, 552, 114, 48, 14, true)
        baris(100, 618, 368, 8)
        baris(27, 676, 466, 2)
        baris(27, 698, 90)
        kotak(27, 726, 286, 40, 20)
        kotak(325, 726, 210, 40, 20)
        kotak(27, 789, 466, 72, 20)
        kotak(429, 798, 54, 54, 14, true)
        kotak(27, 878, 466, 65, 20, true)
        baris(145, 904, 230, 14)
    } else {
        baris(27, 52, 164, 12)
        baris(27, 80, 170, 28)
        kotak(403, 76, 89, 43, 21)
        kotak(27, 146, 466, 580, 28)
        baris(176, 186, 168, 15)
        for (let i = 0; i < 7; i++) baris(66 + i * 60, 246, 28, 8)
        for (let j = 0; j < 5; j++)
            for (let i = 0; i < 7; i++) {
                if (!j && i === 2) bulat(200, 303, 24, true)
                else baris(73 + i * 60, 297 + j * 75.8, 14, 13)
            }
        baris(50, 663, 420, 2)
        baris(85, 687, 350)
        baris(27, 763, 190, 14)
        kotak(400, 753, 93, 33, 16)
        kotak(27, 802, 466, 190, 28)
        bulat(69, 850, 6, true)
        baris(104, 828, 104, 16)
        baris(104, 858, 182)
        kotak(326, 834, 84, 33, 16)
        kotak(-4, 877, 528, 100, 4, true)
        kotak(36, 890, 116, 70, 20, true)
        for (const a of [83, 249, 415]) kotak(a, 900, 22, 22, 5)
    }
    const t = new CanvasTexture(c)
    t.flipY = false
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return t
}

const bulatan = (w: number, h: number, r: number) => {
    const s = new Shape(), a = w / 2, b = h / 2
    s.moveTo(-a + r, -b)
    s.lineTo(a - r, -b)
    s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false)
    s.lineTo(a, b - r)
    s.absarc(a - r, b - r, r, 0, Math.PI / 2, false)
    s.lineTo(-a + r, b)
    s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false)
    s.lineTo(-a, -b + r)
    s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false)
    return s
}

export const PHONE = { w: 1.5, h: 2.8 }
const MUKA = 0.02 //letak kacanya, sedikit di depan badannya

//letak layar satu ponsel, untuk dibidik kamera dari depan
export const layarPonsel = ({ x, z, r }: { x: number; z: number; r: number }) => ({ x: x + Math.sin(r) * MUKA, y: 0.36 + PHONE.h / 2, z: z + Math.cos(r) * MUKA, ...PHONE, hadap: r })

//papan LED setinggi orang berbentuk ponsel: rancangan bercahaya, lalu menjadi layar Kelarin yang asli
export async function createTotems(l: Loader, at: { x: number; z: number; r: number }[]) {
    const group = new Group()
    const { w: W, h: H } = PHONE
    const asli = await Promise.all(['02', '03', '04'].map((n) => l.tex(`layar/kelarin-${n}.webp`, { repeat: false, utuh: n !== '02' })))
    const badan = new ExtrudeGeometry(bulatan(W + 0.13, H + 0.13, 0.2), { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 12 })
    const logam = patch(new MeshStandardMaterial({ color: '#1b1f27', roughness: 0.28, metalness: 0.85 }), { key: 'badan-ponsel' })
    const layarG = new ShapeGeometry(bulatan(W, H, 0.15), 12)
    const uv = layarG.getAttribute('uv'), ps = layarG.getAttribute('position')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / W + 0.5, 0.5 - ps.getY(i) / H)
    const alas = new ExtrudeGeometry(bulatan(W + 0.5, 0.62, 0.12), { depth: 0.24, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 })
    const batu = patch(new MeshStandardMaterial({ color: '#4a4f57', roughness: 0.45 }), { key: 'alas-ponsel' })
    const u = at.map((_, i) => ({
        ...shared(),
        tRancang: { value: wireframe(i) },
        tAsli: { value: asli[i] as Texture },
        uTarik: { value: 0 },
        uNyata: { value: 0 },
        uTerang: { value: 1 },
    }))
    const pertama: Mesh[] = []
    at.forEach((o, i) => {
        const g = new Group()
        g.position.set(o.x, 0, o.z)
        g.rotation.y = o.r
        const y = 0.36 + H / 2
        const b = new Mesh(badan, logam)
        b.position.set(0, y, -0.12)
        const a = new Mesh(alas, batu)
        a.rotation.x = -Math.PI / 2
        a.position.set(0, 0, -0.05)
        const s = new Mesh(
            layarG,
            new ShaderMaterial({
                uniforms: u[i],
                vertexShader: /* glsl */ `varying vec2 vU; varying vec3 vW; varying vec3 vN; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
                fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_TAJAM}
${GLSL_ASLI}
uniform sampler2D tRancang; uniform sampler2D tAsli; uniform float uTarik; uniform float uNyata; uniform float uTerang;
varying vec2 vU; varying vec3 vW; varying vec3 vN;
void main() {
    vec3 rd = normalize(vW - cameraPosition), N = normalize(vN);
    float s = vU.y * .8 + vU.x * .2;
    vec3 r = texture2D(tRancang, vU).rgb;
    float gores = smoothstep(uTarik * 1.12, uTarik * 1.12 - .04, s);
    r = r * gores + vec3(.3, .6, 1.4) * exp(-pow((s - uTarik * 1.12) * 60., 2.)) * step(uTarik, .985) * step(.01, uTarik);
    float batas = uNyata * 1.2 - .1;
    float n = smoothstep(batas + .012, batas - .012, vU.y);
    vec3 c = mix(r * 2., asli(tajam(tAsli, vU)), n) + vec3(.8, 1.4, 3.2) * exp(-pow((vU.y - batas) * 80., 2.)) * step(.001, uNyata) * step(uNyata, .999);
    c *= uTerang;
    //kaca depan memantulkan langit
    float fr = .035 + .5 * pow(1. - max(dot(-rd, N), 0.), 5.);
    vec3 rr = reflect(rd, N);
    c += (mix(uFogA, uAmbUp, clamp(rr.y * 2., 0., 1.)) * .55 + uSunCol * pow(max(dot(rr, uSunDir), 0.), 120.) * 2.) * fr;
    gl_FragColor = vec4(applyFog(c, cameraPosition, vW), 1.);
}`,
            }),
        )
        s.position.set(0, y, MUKA)
        for (const m of [b, a]) m.castShadow = m.receiveShadow = true
        g.add(b, a, s)
        if (!i) pertama.push(b, s)
        group.add(g)
    })
    return {
        group,
        //terang tiap ponsel (1 = warna asli tampilannya), turun 0..1: ponsel pertama masuk ke alasnya.
        //satu = HP tegak: hanya ponsel tengah yang berdiri, isinya gambar ke berapa
        set(tarik: number, nyata: number, terang: readonly number[], turun: number, satu: number | null) {
            group.children.forEach((g, i) => (g.visible = satu === null || i === 1))
            u[1].tAsli.value = asli[satu ?? 1] as Texture
            for (const m of pertama) m.position.y = 0.36 + H / 2 - turun * (H + 0.6)
            u.forEach((q, i) => {
                const mulai = i * 0.14
                q.uTarik.value = Math.min(1, Math.max(0, (tarik - mulai) / (1 - 0.28)))
                q.uNyata.value = Math.min(1, Math.max(0, (nyata - mulai) / (1 - 0.28)))
                q.uTerang.value = terang[i]
            })
        },
    }
}
