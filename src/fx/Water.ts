import { CircleGeometry, Mesh, ShaderMaterial, type IUniform, type Texture } from 'three'
import { GLSL_MIRROR, NO_MIRROR, type Mirror } from './Mirror'
import { GLSL_COMMON, shared } from './uniforms'

//glsl air bersama: danau dan petak sawah memakai fungsi yang sama
export const GLSL_WATER = /* glsl */ `
uniform sampler2D tRiak;
//kemiringan permukaan air dari dua lapis riak yang bergerak
vec2 riak(vec2 p, float besar) {
    vec2 a = texture2D(tRiak, p * .11 + uTime * vec2(.006, .011)).rg - .5;
    vec2 b = texture2D(tRiak, p.yx * .27 - uTime * vec2(.013, .008)).rg - .5;
    vec2 c = texture2D(tRiak, p * .031 + uTime * vec2(-.002, .004)).rg - .5;
    return (a * .9 + b * .55 + c * 1.1) * besar;
}
//kilau matahari yang pecah oleh riak
vec3 kilau(vec3 wp, vec2 s, float kuat) {
    vec3 V = normalize(cameraPosition - wp);
    vec3 N = normalize(vec3(-s.x * 1.4, 1., -s.y * 1.4));
    float a = max(dot(reflect(-V, N), uSunDir), 0.);
    return uSunCol * (pow(a, 900.) * 9. + pow(a, 90.) * .22) * kuat;
}
//warna air: pantulan makin kuat saat dilihat mendatar, dasar air terlihat saat dilihat dari atas
vec3 airWarna(vec3 wp, vec2 s, vec3 dasar, float geser, float buram) {
    vec3 V = normalize(cameraPosition - wp);
    vec3 N = normalize(vec3(-s.x, 1., -s.y));
    float c = max(dot(N, V), 0.);
    float fr = .02 + .98 * pow(1. - c, 5.);
    fr = mix(fr, 1., .1);
    vec3 p = mirrorAt(wp, vec2(s.x * .6, s.y) * geser, buram);
    //pantulan langit yang terlalu terang diredam supaya warnanya tidak hangus
    float l = max(p.r, max(p.g, p.b));
    p *= min(1., (1.1 + (l - 1.1) * .22) / max(l, 1.1));
    return mix(dasar, p, clamp(fr, 0., 1.));
}
`

export type WaterOptions = { mirror: Mirror; ripple: Texture; radius: number; y: number }

//permukaan danau
export function createLake(o: WaterOptions) {
    const uniforms: Record<string, IUniform> = {
        ...shared(),
        ...o.mirror.uniforms,
        tRiak: { value: o.ripple },
        uDalam: { value: [0.012, 0.022, 0.03] },
    }
    const mat = new ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
varying vec3 vW;
void main() {
    vec4 w = modelMatrix * vec4(position, 1.);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
}`,
        fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_MIRROR}
${GLSL_WATER}
uniform vec3 uDalam;
varying vec3 vW;
void main() {
    float d = distance(cameraPosition, vW);
    //angin membuat bidang air tidak rata: ada bagian tenang, ada yang beriak
    float angin = smoothstep(.25, .8, fbm3(vW.xz * vec2(.006, .021) + uTime * .004));
    float kuat = mix(.16, .55, angin);
    vec2 s = riak(vW.xz, kuat) * mix(1., .4, smoothstep(30., 500., d));
    vec3 c = airWarna(vW, s, uDalam, .24, mix(.12, .5, angin) * smoothstep(0., 60., d) + .08);
    c += kilau(vW, s, exp(-d * .0012));
    c = applyFog(c, cameraPosition, vW);
    gl_FragColor = vec4(c, 1.);
}`,
    })
    const g = new CircleGeometry(o.radius, 96)
    g.rotateX(-Math.PI / 2)
    const m = new Mesh(g, mat)
    m.position.y = o.y
    m.layers.set(NO_MIRROR)
    return m
}
