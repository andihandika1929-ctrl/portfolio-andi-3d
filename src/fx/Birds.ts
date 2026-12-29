import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type Vector3Tuple } from 'three'
import { rng } from '../engine/geom'
import { GLSL_COMMON, shared } from './uniforms'

//kawanan burung pulang petang: siluet kecil, sayapnya mengepak di shader
export function createBirds(o: { count: number; from: Vector3Tuple; to: Vector3Tuple; seconds: number; size?: number; seed?: number }) {
    const r = rng(o.seed ?? 3)
    const g = new InstancedBufferGeometry()
    //badan + dua ruas tiap sayap. z = jarak dari badan (0..1)
    const P = [0, 0, 0.34, 0, 0, -0.42, 0.06, 0, 0, -0.06, 0, 0, 0.52, 0, 0.1, 0.5, 0, -0.16, 1.1, 0, -0.2, -0.52, 0, 0.1, -0.5, 0, -0.16, -1.1, 0, -0.2]
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    g.setIndex([0, 2, 3, 2, 1, 3, 0, 4, 2, 2, 4, 5, 4, 6, 5, 0, 3, 7, 3, 8, 7, 7, 8, 9])
    const a = new Float32Array(o.count * 4)
    for (let i = 0; i < o.count; i++) {
        const b = Math.ceil(i / 2) * (i % 2 ? 1 : -1)
        a.set([b * 1.7 + (r() - 0.5) * 1.6, (r() - 0.5) * 2.2, -Math.abs(b) * 1.5 + (r() - 0.5) * 1.4, r()], i * 4)
    }
    g.setAttribute('at', new InstancedBufferAttribute(a, 4))
    g.instanceCount = o.count
    const uniforms = { ...shared(), uDari: { value: o.from }, uKe: { value: o.to }, uLama: { value: o.seconds }, uUkur: { value: o.size ?? 1 } }
    const m = new Mesh(
        g,
        new ShaderMaterial({
            uniforms,
            side: DoubleSide,
            vertexShader: /* glsl */ `
${GLSL_COMMON}
attribute vec4 at;
uniform vec3 uDari; uniform vec3 uKe; uniform float uLama; uniform float uUkur;
varying vec3 vW;
void main() {
    vec3 maju = normalize(uKe - uDari), kanan = normalize(cross(maju, vec3(0., 1., 0.)));
    float k = fract(uTime / uLama + .28);
    vec3 c = mix(uDari, uKe, k);
    c += kanan * at.x + vec3(0., 1., 0.) * (at.y + sin(uTime * .7 + at.w * 9.) * .5) + maju * at.z;
    float f = uTime * (7. + at.w * 2.) + at.w * 20.;
    //kadang melayang tanpa mengepak
    float kepak = mix(.18, 1., smoothstep(-.3, .3, sin(uTime * .9 + at.w * 30.)));
    float s = abs(position.x);
    vec3 p = position;
    p.y += (sin(f) * s * .62 + sin(f - .9) * max(s - .5, 0.) * .9) * kepak + s * .1;
    vec3 w = c + (kanan * p.x + vec3(0., 1., 0.) * p.y + maju * p.z) * uUkur;
    vW = w;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
varying vec3 vW;
void main() { gl_FragColor = vec4(applyFog(vec3(.012, .012, .02), cameraPosition, vW), 1.); }`,
        }),
    )
    m.frustumCulled = false
    return m
}
