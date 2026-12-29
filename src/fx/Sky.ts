import { BackSide, Mesh, ShaderMaterial, SphereGeometry, type Texture } from 'three'
import { GLSL_COMMON, shared } from './uniforms'

//langit dari foto panorama asli (poly haven, cc0). dua langit bisa dicampur untuk pergantian waktu
export type SkyOptions = {
    a: Texture
    b?: Texture
    low: number //batas bawah foto (derajat dari cakrawala)
    rotA: number //putaran (radian)
    rotB?: number
}

export class Sky {
    readonly mesh: Mesh
    readonly u

    constructor(o: SkyOptions) {
        this.u = {
            ...shared(),
            tA: { value: o.a },
            tB: { value: o.b ?? o.a },
            uLow: { value: (o.low * Math.PI) / 180 },
            uRot: { value: [o.rotA, o.rotB ?? o.rotA] },
            uMix: { value: 0 },
            uGain: { value: [1, 1] },
            uSat: { value: 1 },
            uHaze: { value: 0.8 },
            uHazeH: { value: 14 },
            uDim: { value: 1 },
            uTintA: { value: [1, 1, 1] },
        }
        const mat = new ShaderMaterial({
            uniforms: this.u,
            side: BackSide,
            depthWrite: false,
            depthTest: false,
            vertexShader: /* glsl */ `
varying vec3 vDir;
void main() {
    vDir = position;
    vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.);
    gl_Position = p.xyww;
}`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform sampler2D tA;
uniform sampler2D tB;
uniform float uLow;
uniform float uRot[2];
uniform float uMix;
uniform float uGain[2];
uniform float uSat;
uniform float uHaze;
uniform float uHazeH;
uniform float uDim;
uniform vec3 uTintA;
varying vec3 vDir;
vec3 pick(sampler2D t, vec3 d, float rot, float gain) {
    float el = asin(clamp(d.y, -1., 1.));
    float u = atan(d.x, -d.z) / 6.2831853 + .5 + rot / 6.2831853;
    float v = 1. - (el - uLow) / (1.5707963 - uLow);
    vec2 uv = vec2(fract(u), clamp(v, .001, .999));
    vec3 c = textureLod(t, uv, 0.).rgb;
    //balikkan kurva penyimpanan c / (1 + terang)
    c /= max(1. - max(c.r, max(c.g, c.b)), .018);
    c = max(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, uSat), 0.);
    return c * gain;
}
void main() {
    vec3 d = normalize(vDir);
    vec3 c = pick(tA, d, uRot[0], uGain[0]) * uTintA;
    if (uMix > .001) c = mix(c, pick(tB, d, uRot[1], uGain[1]), uMix);
    c *= uDim;
    float h = exp(-max(d.y, 0.) * uHazeH) * uHaze;
    c = mix(c, fogColor(d), h);
    gl_FragColor = vec4(c, 1.);
}`,
        })
        this.mesh = new Mesh(new SphereGeometry(10, 48, 24), mat)
        this.mesh.frustumCulled = false
        this.mesh.renderOrder = -1000
    }
}
