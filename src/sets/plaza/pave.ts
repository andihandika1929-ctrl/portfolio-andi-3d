import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Path, Shape, ShapeGeometry, type IUniform, type Texture } from 'three'
import type { Loader } from '../../engine/assets'
import { rng } from '../../engine/geom'
import { GLSL_MIRROR, type Mirror } from '../../fx/Mirror'
import { patch } from '../../fx/patch'
import { Tufts } from '../../fx/Plants'
import { GLSL_WATER } from '../../fx/Water'

//alun-alun: lingkaran batu di puncak bukit, di luarnya tanah menurun ke kota
export const YARD = { x: 0, z: 20, r: 72 }
export type Bed = { x: number; z: number; a: number; b: number; r: number }
//taman berbibir batu
export const BEDS: Bed[] = [
    { x: -27, z: 7, a: 7.5, b: 15, r: 0.28 },
    { x: 31, z: -8, a: 8, b: 14, r: -0.42 },
    { x: -9, z: -36, a: 17, b: 6.5, r: -0.2 },
    { x: -42, z: 44, a: 7, b: 13, r: 0.1 },
    { x: 46, z: 27, a: 6.5, b: 13, r: 0.2 },
]

//tempat lampu jalan (dipakai lantai untuk lingkaran cahayanya)
export const LAMPS: [number, number][] = [
    [-17, 20], [-15.5, -8], [18.5, 10], [15, -21], [-31, 32], [34, 40], [-6, -25], [38, 8], [-20, 66], [22, 72],
]

const tinggi = (x: number, z: number) => {
    const d = Math.hypot(x - YARD.x, z - YARD.z) - YARD.r
    if (d <= 0) return 0
    const k = Math.min(1, d / 95)
    return -17 * k * k * (3 - 2 * k) - Math.max(0, d - 95) * 0.02
}
export const landY = tinggi

function disc() {
    const NA = 128, R = [0, 6, 14, 24, 36, 48, 60, 68, 72, 73, 76, 80, 86, 94, 104, 116, 130, 146, 164, 184, 210, 250, 320, 420]
    const p: number[] = [], i: number[] = []
    for (const r of R)
        for (let a = 0; a <= NA; a++) {
            const w = (a / NA) * Math.PI * 2, x = YARD.x + Math.cos(w) * r, z = YARD.z + Math.sin(w) * r
            p.push(x, tinggi(x, z), z)
        }
    for (let j = 0; j < R.length - 1; j++)
        for (let a = 0; a < NA; a++) {
            const q = j * (NA + 1) + a, w = q + NA + 1
            i.push(q, q + 1, w, w, q + 1, w + 1)
        }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
    g.setIndex(i)
    g.computeVertexNormals()
    return g
}

export async function createYard(l: Loader, mirror: Mirror, ripple: Texture) {
    const group = new Group()
    const c = (n: string) => l.tex(`tex/${n}-c.avif`), r = (n: string) => l.tex(`tex/${n}-n.avif`, { srgb: false })
    const [pC, pN, gC, gN, rC, rN] = await Promise.all([c('ubin'), r('ubin'), c('granit'), r('granit'), c('rumput'), r('rumput')])
    const uniforms: Record<string, IUniform> = {
        ...mirror.uniforms,
        tRiak: { value: ripple },
        tPC: { value: pC },
        tPN: { value: pN },
        tGC: { value: gC },
        tGN: { value: gN },
        tRC: { value: rC },
        uLampu: { value: LAMPS.flat() },
        uNyala: { value: 0 },
        uBasah: { value: 1 },
    }
    const mat = patch(new MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
        key: 'alun-alun',
        uniforms,
        fHead: /* glsl */ `
${GLSL_MIRROR}
${GLSL_WATER}
uniform sampler2D tPC; uniform sampler2D tPN; uniform sampler2D tGC; uniform sampler2D tGN; uniform sampler2D tRC;
uniform float uLampu[${LAMPS.length * 2}]; uniform float uNyala; uniform float uBasah;
float gLantai; float gGenang; float gR; vec2 gN2;
`,
        fColor: /* glsl */ `
{
    vec2 p = vWPos.xz;
    float r = length(p), d = distance(p, vec2(${YARD.x.toFixed(1)}, ${YARD.z.toFixed(1)}));
    gLantai = 1. - smoothstep(${(YARD.r - 1.2).toFixed(1)}, ${(YARD.r - 1).toFixed(1)}, d);
    //pola: lantai granit gelap dibagi kotak oleh pita batu terang, searah menara. di sekeliling menara melingkar
    vec2 q = mat2(.8660254, .5, -.5, .8660254) * p;
    vec2 kotak = q / 5.4, sel = floor(kotak), f = abs(fract(kotak) - .5) * 5.4;
    vec2 aw = max(fwidth(q), vec2(.001));
    float pita = max(smoothstep(2.7 - .26 - aw.x, 2.7 - .26 + aw.x, f.x), smoothstep(2.7 - .26 - aw.y, 2.7 - .26 + aw.y, f.y));
    //garis miring di sebagian kotak
    float mir = abs(abs(fract(kotak.x) - .5) - abs(fract(kotak.y) - .5)) * 5.4 * .7071;
    float am = max(aw.x, aw.y);
    pita = max(pita, smoothstep(.14 + am, .14 - am, mir) * step(.5, hash12(sel + 3.)));
    float ar = max(fwidth(r), .001);
    float dalam = smoothstep(15.6 + ar, 15.6 - ar, r);
    float cincin = max(smoothstep(.3 + ar, .3 - ar, abs(r - 15.3)), smoothstep(.2 + ar, .2 - ar, abs(r - 13.2)));
    float w = atan(p.y, p.x), sek = abs(fract(w / 6.2831853 * 24.) - .5) / 24. * 6.2831853 * r;
    cincin = max(cincin, smoothstep(.13 + ar, .13 - ar, .1309 * r - sek) * step(13.2, r));
    pita = mix(pita, cincin, dalam);
    vec3 cG = texture2D(tGC, p * .21).rgb, cP = texture2D(tPC, p * .3).rgb;
    vec3 nG = texture2D(tGN, p * .21).rgb, nP = texture2D(tPN, p * .3).rgb;
    float nada = mix(.72, 1.3, hash12(sel + 11.));
    vec3 c1 = mix(cG * vec3(1.5, 1.5, 1.52) * nada, cP * vec3(1.3, 1.26, 1.2), pita);
    vec3 nn = mix(nG, nP, pita);
    float kotor = fbm3(p * .33);
    c1 *= mix(.7, 1.15, kotor);
    //genangan tipis sehabis hujan: hanya di bagian yang rendah dan sela ubin
    float g = fbm3(p * .13 + 3.7) * .7 + fbm3(p * .47) * .3;
    gGenang = smoothstep(.565, .625, g + (nn.b - .5) * .1) * gLantai * uBasah;
    c1 *= mix(1., .58, uBasah * (1. - gGenang * .2));
    vec3 cR = texture2D(tRC, p * .4).rgb * vec3(.62, .75, .42) * mix(.6, 1.15, kotor);
    diffuseColor.rgb = mix(cR, c1, gLantai);
    gR = mix(.95, mix(mix(.34, .6, nn.b), .06, gGenang), gLantai);
    gN2 = (nn.rg - .5) * 2. * (1. - gGenang) * gLantai;
}`,
        fRough: `roughnessFactor = clamp(gR, .05, 1.);`,
        fNormal: /* glsl */ `
{
    vec3 N = normalize((vec4(normal, 0.) * viewMatrix).xyz);
    float dd = distance(cameraPosition, vWPos);
    N = normalize(N + vec3(gN2.x, 0., -gN2.y) * mix(.9, .12, smoothstep(6., 50., dd)));
    normal = normalize((viewMatrix * vec4(N, 0.)).xyz);
}`,
        fEmissive: /* glsl */ `
if (uNyala > .001) {
    float t = 0.;
    for (int i = 0; i < ${LAMPS.length}; i++) {
        vec2 q = vWPos.xz - vec2(uLampu[i * 2], uLampu[i * 2 + 1]);
        t += 1. / (1. + dot(q, q) * .16 + dot(q, q) * dot(q, q) * .0025);
    }
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .58, .26) * t * 2.1 * uNyala;
}`,
        fEnd: /* glsl */ `
if (gLantai > .01) {
    float d = distance(cameraPosition, vWPos);
    vec2 s = riak(vWPos.xz * 2.4, .05) * gGenang + gN2 * .06 * smoothstep(60., 5., d);
    vec3 V = normalize(cameraPosition - vWPos);
    float cv = max(V.y, 0.);
    float fr = .02 + .98 * pow(1. - cv, 5.);
    //batu basah: pantulan buram dan tidak pernah penuh. genangan: bening
    float kasar = .025 + .4 * pow(1. - cv, 4.);
    float kuat = mix(kasar, mix(fr, 1., .05), gGenang) * uBasah * gLantai;
    float buram = mix(.42 + .3 * smoothstep(0., 40., d), .02, gGenang);
    vec3 m = mirrorAt(vWPos, vec2(s.x * .6, s.y) * .5, buram);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, m, clamp(kuat, 0., 1.));
    gl_FragColor.rgb += kilau(vWPos, s * 1.5 + gN2 * .12, .35 + .65 * gGenang) * .5;
}`,
    })
    const lantai = new Mesh(disc(), mat)
    lantai.receiveShadow = true
    lantai.frustumCulled = false
    group.add(lantai)

    //taman: bibir batu + tanah berumput
    const batu = patch(new MeshStandardMaterial({ map: gC, color: '#cfd2d6', roughness: 0.5 }), { key: 'bibir' })
    const hijau = patch(new MeshStandardMaterial({ map: rC, normalMap: null, color: '#8fa365', roughness: 1 }), { key: 'taman' })
    rN.dispose()
    const rand = rng(77), titik: number[] = []
    for (const o of BEDS) {
        const luar = new Shape().absellipse(0, 0, o.a, o.b, 0, Math.PI * 2, false, 0)
        luar.holes.push(new Path().absellipse(0, 0, o.a - 0.42, o.b - 0.42, 0, Math.PI * 2, true, 0))
        const g = new ExtrudeGeometry(luar, { depth: 0.4, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 40 })
        const isi = new ShapeGeometry(new Shape().absellipse(0, 0, o.a - 0.3, o.b - 0.3, 0, Math.PI * 2, false, 0), 40)
        for (const [geo, m, y] of [[g, batu, 0], [isi, hijau, 0.34]] as const) {
            //uv = meter
            const uv = geo.getAttribute('uv'), ps = geo.getAttribute('position')
            for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) * 0.5, (ps.getY(i) + ps.getZ(i)) * 0.5)
            const k = new Mesh(geo, m)
            k.rotation.set(-Math.PI / 2, 0, -o.r)
            k.position.set(o.x, y, o.z)
            k.castShadow = geo === g
            k.receiveShadow = true
            group.add(k)
        }
        const n = Math.round(o.a * o.b * 16)
        for (let i = 0; i < n; i++) {
            const a = rand() * 6.2832, q = Math.sqrt(rand()) * 0.94
            const u = Math.cos(a) * q * (o.a - 0.4), v = Math.sin(a) * q * (o.b - 0.4)
            titik.push(...bedPoint(o, u, v))
        }
    }
    const rumput = new Tufts({ points: new Float32Array(titik), blades: 9, height: 0.24, width: 0.008, spread: 0.17, lean: 0.8, root: '#26401a', tip: '#7a9a3c', dry: '#9a9148', seed: 5, wind: 0.25 })
    group.add(rumput.group)
    return { group, uniforms, rumput }
}

//titik di dalam taman (u,v = sumbu elips) menjadi posisi dunia
export function bedPoint(o: Bed, u: number, v: number): [number, number, number] {
    const c = Math.cos(o.r), s = Math.sin(o.r)
    return [o.x + u * c - v * s, 0.34, o.z + u * s + v * c]
}
