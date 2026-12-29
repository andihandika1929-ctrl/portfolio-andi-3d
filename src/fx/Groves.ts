import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshDepthMaterial, ShaderMaterial, type Texture } from 'three'
import { GLSL_COMMON, shared } from './uniforms'

//pohon rindang di jarak menengah-jauh: potret pohon asli (warna + arah permukaan) yang selalu menghadap kamera,
//jadi tetap menyala dan teduh mengikuti posisi matahari. jenis: urutan di scripts/dunia/pohon-datar.mjs
export type FlatTree = { x: number; y: number; z: number; h: number; k: number; balik?: boolean; terang?: number }

const JENIS = [
    { batang: 0.53, isi: 0.78, isiX: 0.984 },
    { batang: 0.545, isi: 0.918, isiX: 0.984 },
    { batang: 0.322, isi: 0.984, isiX: 0.932 },
    { batang: 0.386, isi: 0.711, isiX: 0.984 },
    { batang: 0.614, isi: 0.711, isiX: 0.984 },
    { batang: 0.448, isi: 0.984, isiX: 0.634 },
]

const V = /* glsl */ `
attribute vec4 at; attribute vec4 rupa;
uniform vec3 uArah; //dipakai saat menggambar bayangan: papan menghadap matahari
varying vec2 vUvA; varying vec3 vR; varying vec3 vK; varying float vTerang; varying float vFlip;
vec3 papan(bool bayang) {
    vec3 k = bayang ? uArah : cameraPosition - at.xyz;
    k.y = 0.;
    k = normalize(k);
    vec3 r = vec3(k.z, 0., -k.x);
    float s = at.w, f = rupa.z;
    vec2 q = position.xy; //x 0..1, y 0..1
    vec3 w = at.xyz + r * (f > 0. ? q.x - rupa.y : rupa.y - q.x) * s + vec3(0., q.y * s, 0.);
    float ay = q.y * q.y * s * .012 * uWind.z;
    w.xz += uWind.xy * ay * (sin(uTime * .9 + at.x * .4 + at.z * .7) * .6 + sin(uTime * 1.7 + at.x) * .3 + .4);
    vec2 sel = vec2(mod(rupa.x, 3.), floor(rupa.x / 3.));
    vUvA = (sel + vec2(q.x, 1. - q.y)) / vec2(3., 2.);
    vR = r; vK = k; vTerang = rupa.w; vFlip = f;
    return w;
}`

export function createGroves(c: Texture, n: Texture, trees: FlatTree[], shadow = true) {
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    const t = [...trees].sort((a, b) => b.z - a.z)
    g.setAttribute('at', new InstancedBufferAttribute(new Float32Array(t.flatMap((o) => [o.x, o.y, o.z, o.h / JENIS[o.k].isi])), 4))
    g.setAttribute(
        'rupa',
        new InstancedBufferAttribute(new Float32Array(t.flatMap((o) => [o.k, (1 - JENIS[o.k].isiX) / 2 + JENIS[o.k].batang * JENIS[o.k].isiX, o.balik ? -1 : 1, o.terang ?? 1])), 4),
    )
    g.instanceCount = t.length
    const uniforms = { ...shared(), tC: { value: c }, tN: { value: n }, uArah: shared().uSunDir }
    const mat = new ShaderMaterial({
        uniforms,
        side: DoubleSide,
        alphaToCoverage: true,
        vertexShader: `${GLSL_COMMON}\n${V}\nvarying vec3 vW;\nvoid main() { vec3 w = papan(false); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
        fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform sampler2D tC; uniform sampler2D tN;
varying vec2 vUvA; varying vec3 vR; varying vec3 vK; varying float vTerang; varying float vFlip; varying vec3 vW;
void main() {
    vec4 c = texture2D(tC, vUvA);
    float a = clamp((c.a - .42) / max(fwidth(c.a), .0001) + .5, 0., 1.);
    if (a < .02) discard;
    vec3 n = texture2D(tN, vUvA).rgb * 2. - 1.;
    vec3 N = normalize(vR * n.x * vFlip + vec3(0., n.z, 0.) - vK * n.y);
    vec3 rd = normalize(vW - cameraPosition);
    float nl = clamp((dot(N, uSunDir) + .25) / 1.25, 0., 1.);
    float tembus = pow(max(dot(rd, uSunDir), 0.), 4.);
    vec3 al = c.rgb * vTerang * 1.25;
    vec3 col = al * (mix(uAmbDn, uAmbUp, N.y * .5 + .5) * 1.1 + uSunCol * nl * .95);
    col += al * vec3(1.5, 1.3, .5) * uSunCol * tembus * .7;
    gl_FragColor = vec4(applyFog(col, cameraPosition, vW), a);
}`,
    })
    const m = new Mesh(g, mat)
    m.frustumCulled = false
    if (shadow) {
        m.castShadow = true
        const d = new MeshDepthMaterial({ side: DoubleSide })
        d.onBeforeCompile = (sh) => {
            Object.assign(sh.uniforms, uniforms)
            sh.vertexShader = `${GLSL_COMMON}\n${V}\n${sh.vertexShader}`.replace('#include <begin_vertex>', 'vec3 transformed = papan(true);')
            sh.fragmentShader = `uniform sampler2D tC; varying vec2 vUvA;\n${sh.fragmentShader}`.replace('#include <alphamap_fragment>', 'if (texture2D(tC, vUvA).a < .45) discard;')
        }
        d.customProgramCacheKey = () => 'pohon-datar-shadow'
        m.customDepthMaterial = d
    }
    return m
}
