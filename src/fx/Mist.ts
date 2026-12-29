import { InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh, ShaderMaterial, type Texture } from 'three'
import { NO_MIRROR } from './Mirror'
import { GLSL_COMMON, shared } from './uniforms'

//gumpalan kabut tipis: gambar lembut yang selalu menghadap kamera dan hanyut pelan
export type Puff = { x: number; y: number; z: number; w: number; h: number; a: number }

export function createMist(tex: Texture, puffs: Puff[], o: { drift?: number; tint?: [number, number, number] } = {}) {
    const g = new InstancedBufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    //yang jauh digambar lebih dulu
    const s = [...puffs].sort((a, b) => a.z - b.z)
    g.setAttribute('at', new InstancedBufferAttribute(new Float32Array(s.flatMap((p) => [p.x, p.y, p.z, p.a])), 4))
    g.setAttribute('uk', new InstancedBufferAttribute(new Float32Array(s.flatMap((p, i) => [p.w, p.h, (i * 0.618) % 1])), 3))
    g.instanceCount = s.length
    const uniforms = { ...shared(), tKabut: { value: tex }, uKuat: { value: 1 }, uHanyut: { value: o.drift ?? 0.4 }, uWarna: { value: o.tint ?? [1.12, 1.1, 1.1] } }
    const m = new Mesh(
        g,
        new ShaderMaterial({
            uniforms,
            transparent: true,
            depthWrite: false,
            vertexShader: /* glsl */ `
${GLSL_COMMON}
attribute vec4 at; attribute vec3 uk;
uniform float uHanyut;
varying vec2 vUv; varying float vA; varying vec3 vW;
void main() {
    vec3 c = at.xyz;
    c.x += (sin(uTime * .05 * uHanyut + uk.z * 6.28) * .5 + sin(uTime * .021 * uHanyut + uk.z * 17.)) * uk.x * .16;
    c.y += sin(uTime * .09 + uk.z * 9.) * uk.y * .04;
    vec3 k = cameraPosition - c; k.y = 0.;
    float jarak = length(k);
    k /= max(jarak, .01);
    vec3 r = vec3(k.z, 0., -k.x);
    vec3 w = c + r * position.x * uk.x + vec3(0., 1., 0.) * position.y * uk.y;
    vUv = vec2(uk.z > .5 ? position.x + .5 : .5 - position.x, .5 - position.y);
    vA = at.w * smoothstep(uk.x * .12, uk.x * .55, jarak);
    vW = w;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform sampler2D tKabut; uniform float uKuat; uniform vec3 uWarna;
varying vec2 vUv; varying float vA; varying vec3 vW;
void main() {
    float a = texture2D(tKabut, vUv).r * vA * uKuat;
    if (a < .003) discard;
    vec3 c = fogColor(normalize(vW - cameraPosition)) * uWarna;
    gl_FragColor = vec4(c, a);
}`,
        }),
    )
    m.frustumCulled = false
    m.layers.set(NO_MIRROR)
    m.renderOrder = 10
    return { mesh: m, uniforms }
}
