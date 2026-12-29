import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    Color,
    DoubleSide,
    FrontSide,
    InstancedBufferAttribute,
    InstancedBufferGeometry,
    Mesh,
    MeshStandardMaterial,
    ShaderMaterial,
    Sphere,
    Vector3,
    type IUniform,
    type Texture,
} from 'three'
import { patch, patchShadow, type Slots } from './patch'
import { GLSL_COMMON, shared, U } from './uniforms'

//efek pembangunan: bangunan terdiri dari ratusan keping. tiap keping punya pusat (_center) dan urutan (_order).
//uBuild 0..5 = lapisan ke berapa yang sedang dikerjakan. semua gerak dihitung dari uBuild, jadi scroll ke atas = dibongkar lagi

export type BuildUniforms = {
    uBuild: IUniform<number>
    uLo: IUniform<Vector3>
    uHi: IUniform<Vector3>
    uGlow: IUniform<Color>
    uLift: IUniform<Vector3> //asal keping: x menyebar, y dari atas, z acak
}

export const createBuildUniforms = (): BuildUniforms => ({
    uBuild: { value: 0 },
    uLo: { value: new Vector3() },
    uHi: { value: new Vector3() },
    uGlow: { value: new Color(0.25, 0.55, 1.6) },
    uLift: { value: new Vector3(5, 7, 3) },
})

const V_HEAD = /* glsl */ `
attribute vec3 _center;
attribute float _order;
uniform float uBuild; uniform vec3 uLo; uniform vec3 uHi; uniform vec3 uLift;
varying float vPanas; varying float vAcak; varying vec2 vUvK;
mat3 putar3(vec3 a, float w) {
    float c = cos(w), s = sin(w), o = 1. - c;
    return mat3(o * a.x * a.x + c, o * a.x * a.y + a.z * s, o * a.z * a.x - a.y * s,
                o * a.x * a.y - a.z * s, o * a.y * a.y + c, o * a.y * a.z + a.x * s,
                o * a.z * a.x + a.y * s, o * a.y * a.z - a.x * s, o * a.z * a.z + c);
}
const float LAMA = .3;
float kMaju; mat3 kPutar; vec3 kGeser; float kSkala; vec3 kPusat;
void hitungKeping() {
    kPusat = mix(uLo, uHi, _center);
    float u = _order * 8., L = floor(u + 1e-3), o = fract(u + 1e-3);
    float p = uBuild - L, mulai = o * (1. - LAMA - .06);
    float k = clamp((p - mulai) / LAMA, 0., 1.);
    vec3 r = hash31(dot(kPusat, vec3(12.99, 78.23, 37.72)) + u * 3.1) * 2. - 1.;
    vAcak = r.x * .5 + .5;
    float s = k - 1.;
    kMaju = 1. + 2.1 * s * s * s + 1.1 * s * s; //mendarat dengan sedikit pantulan
    float sisa = 1. - kMaju;
    vec3 keluar = normalize(vec3(kPusat.x, 0., kPusat.z) + r * .01);
    vec3 asal = keluar * uLift.x * (.6 + .4 * r.x) + vec3(r.x * uLift.z, uLift.y * (.8 + .5 * r.y), r.z * uLift.z);
    float w = sisa * 1.1;
    asal.xz = mat2(cos(w), sin(w), -sin(w), cos(w)) * asal.xz;
    kGeser = asal * sisa;
    kPutar = putar3(normalize(r + vec3(.01, .02, .03)), sisa * (1.2 + r.y));
    kSkala = smoothstep(0., .3, k);
    vPanas = smoothstep(0., .25, k) * (1. - smoothstep(mulai + LAMA - .03, mulai + LAMA + .12, p));
}
`

const V_POS = /* glsl */ `
transformed = kPusat + kPutar * (transformed - kPusat) * kSkala + kGeser;
`

const F_HEAD = /* glsl */ `
varying float vPanas; varying float vAcak; varying vec2 vUvK;
uniform vec3 uGlow; uniform float uBuild;
#ifdef BERTEKSTUR
uniform sampler2D tWarna; uniform sampler2D tRelief; uniform float uRelief; uniform vec2 uUlang;
vec3 gRelief;
//normal dari tekstur tanpa data tangen
vec3 ukirNormal(vec3 N, vec2 uv, vec2 n) {
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
    vec2 a = dFdx(uv), b = dFdy(uv);
    vec3 p1 = cross(q1, N), p0 = cross(N, q0);
    vec3 T = p1 * a.x + p0 * b.x, B = p1 * a.y + p0 * b.y;
    float d = max(dot(T, T), dot(B, B));
    return d == 0. ? N : normalize(N + (T * n.x - B * n.y) * inversesqrt(d));
}
#endif
`

export type PieceMaterial = {
    color?: Texture
    relief?: Texture
    bump?: number
    tint?: string
    rough?: number
    metal?: number
    repeat?: [number, number]
    env?: number
    double?: boolean
    roughMul?: [number, number] //kekasaran = a + b * tekstur
    extra?: Partial<Slots> & { key: string }
}

//material untuk satu bahan bangunan (batu, kayu, ijuk, ...)
export function pieceMaterial(name: string, b: BuildUniforms, o: PieceMaterial) {
    const mat = new MeshStandardMaterial({
        color: o.tint ?? '#ffffff',
        roughness: o.rough ?? 1,
        metalness: o.metal ?? 0,
        envMapIntensity: o.env ?? 1,
        vertexColors: true,
        side: o.double ? DoubleSide : FrontSide,
    })
    const tex = !!o.color
    const uniforms: Record<string, IUniform> = { ...b, ...(o.extra?.uniforms ?? {}) }
    if (tex) Object.assign(uniforms, { tWarna: { value: o.color }, tRelief: { value: o.relief }, uRelief: { value: o.bump ?? 1 }, uUlang: { value: o.repeat ?? [1, 1] } })
    const [ra, rb] = o.roughMul ?? [0.35, 0.65]
    const slots: Slots = {
        key: 'keping-' + (o.extra?.key ?? name) + (tex ? '-t' : ''),
        uniforms,
        defines: tex ? { BERTEKSTUR: '' } : undefined,
        vHead: V_HEAD + (o.extra?.vHead ?? ''),
        vNormal: `hitungKeping(); objectNormal = kPutar * objectNormal;`,
        vPos: V_POS,
        vEnd: `vUvK = uv * 32.;` + (o.extra?.vEnd ?? ''),
        fHead: F_HEAD + (o.extra?.fHead ?? ''),
        fColor:
            (tex
                ? /* glsl */ `
diffuseColor.rgb *= texture2D(tWarna, vUvK * uUlang).rgb;
gRelief = texture2D(tRelief, vUvK * uUlang).rgb;`
                : '') + (o.extra?.fColor ?? ''),
        fRough: (tex ? `roughnessFactor = clamp(${ra.toFixed(3)} + ${rb.toFixed(3)} * gRelief.b, .05, 1.) * roughness;` : '') + (o.extra?.fRough ?? ''),
        fNormal: (tex ? `normal = ukirNormal(normal, vUvK, (gRelief.rg * 2. - 1.) * uRelief * mix(1., .35, smoothstep(15., 90., vViewPosition.z)));` : '') + (o.extra?.fNormal ?? ''),
        fEmissive: /* glsl */ `
{
    //keping yang baru datang masih "gambar rancangan" yang menyala, lalu menjadi benda sungguhan
    float tepi = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02, .06, .16), vPanas * .75);
    totalEmissiveRadiance += uGlow * vPanas * vPanas * (.25 + 1.6 * tepi);
}` + (o.extra?.fEmissive ?? ''),
        fLight: o.extra?.fLight,
        fEnd: o.extra?.fEnd,
    }
    patch(mat, slots)
    const shadow: Slots = { key: 'keping', uniforms: { ...b }, vHead: V_HEAD, vPos: `hitungKeping();` + V_POS }
    return { mat, shadow }
}

//ubah posisi terkuantisasi menjadi meter, atribut lain dibiarkan kecil
export function pieceMesh(src: Mesh, m: { mat: MeshStandardMaterial; shadow: Slots }, cast = true) {
    src.updateWorldMatrix(true, false)
    const g = new BufferGeometry()
    for (const [k, a] of Object.entries(src.geometry.attributes)) if (k !== 'position') g.setAttribute(k, a)
    const a = src.geometry.getAttribute('position'), out = new Float32Array(a.count * 3), v = new Vector3()
    for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).applyMatrix4(src.matrixWorld).toArray(out, i * 3)
    g.setAttribute('position', new BufferAttribute(out, 3))
    g.setIndex(src.geometry.index)
    const mesh = new Mesh(g, m.mat)
    mesh.name = src.name
    mesh.castShadow = cast
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    if (cast) patchShadow(mesh, m.shadow)
    return mesh
}

//gambar rancangan: garis cahaya setebal piksel tetap, muncul berurutan seperti ditarik pena
export function createBlueprint(src: Mesh, b: BuildUniforms) {
    src.updateWorldMatrix(true, false)
    const p = src.geometry.getAttribute('position'), o = src.geometry.getAttribute('_order')
    const n = p.count / 2, A = new Float32Array(n * 3), B = new Float32Array(n * 3), T = new Float32Array(n), v = new Vector3()
    for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(p, i * 2).applyMatrix4(src.matrixWorld).toArray(A, i * 3)
        v.fromBufferAttribute(p, i * 2 + 1).applyMatrix4(src.matrixWorld).toArray(B, i * 3)
        T[i] = o.getX(i * 2) * 8
    }
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute('a', new InstancedBufferAttribute(A, 3))
    g.setAttribute('b', new InstancedBufferAttribute(B, 3))
    g.setAttribute('t', new InstancedBufferAttribute(T, 1))
    g.instanceCount = n
    g.boundingSphere = new Sphere(new Vector3(0, 8, 0), 40)
    const mat = new ShaderMaterial({
        uniforms: { ...shared(), ...b, uRes: U.uRes, uTebal: { value: 1.5 } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        vertexShader: /* glsl */ `
attribute vec3 a; attribute vec3 b; attribute float t;
uniform float uBuild; uniform vec2 uRes; uniform float uTebal;
varying float vS; varying float vU; varying float vBaru; varying vec3 vW;
void main() {
    //garis ditarik sepanjang tahap pertama
    float k = clamp((uBuild - t * .82) / .14, 0., 1.);
    vec3 e = mix(a, b, k);
    vec4 A = projectionMatrix * viewMatrix * vec4(a, 1.), B = projectionMatrix * viewMatrix * vec4(e, 1.);
    float dekat = .02;
    if (A.w < dekat && B.w < dekat) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (A.w < dekat) A = mix(B, A, (B.w - dekat) / (B.w - A.w));
    if (B.w < dekat) B = mix(A, B, (A.w - dekat) / (A.w - B.w));
    vec2 d = (B.xy / B.w - A.xy / A.w) * uRes;
    float l = length(d);
    d = l > 1e-4 ? d / l : vec2(1., 0.);
    vec4 P = mix(A, B, position.x);
    float w = uTebal * uRes.y / 900. * 2.2;
    P.xy += vec2(-d.y, d.x) * position.y * w / uRes * P.w;
    if (k <= 0.) P = vec4(2., 2., 2., 1.);
    vS = position.y; vU = position.x;
    vBaru = 1. - smoothstep(.0, .22, uBuild - t * .82 - .1);
    vW = mix(a, e, position.x);
    gl_Position = P;
}`,
        fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform float uBuild;
varying float vS; varying float vU; varying float vBaru; varying vec3 vW;
void main() {
    float inti = exp(-vS * vS * 7.);
    float g = inti * (.75 + .25 * sin(uTime * 3. + vW.y * 2. + vW.x));
    vec3 c = mix(vec3(.16, .42, 1.25), vec3(1., 1.5, 2.6), vBaru);
    float hilang = (1. - smoothstep(1.2, 4.2, uBuild) * .9) * (1. - smoothstep(4.2, 4.8, uBuild));
    gl_FragColor = vec4(c * g * hilang * 1.35, 1.);
}`,
    })
    const mesh = new Mesh(g, mat)
    mesh.renderOrder = 20
    return mesh
}
