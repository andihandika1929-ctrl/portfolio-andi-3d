import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, NoBlending, PlaneGeometry, Points, ShaderMaterial, Vector3, type PerspectiveCamera } from 'three'
import { rng } from '../../engine/geom'
import { quality } from '../../engine/quality'
import { GLSL_COMMON, shared } from '../../fx/uniforms'
import data from './data.json'

const { xl, xr, zf, h, jendela: [z0, z1, y0, y1] } = data.ruang
const f = (v: number) => v.toFixed(4)

//jendela di dinding kanan. fungsi ini menjawab: apakah titik p terkena matahari yang masuk lewat petak kaca?
const JENDELA = /* glsl */ `
float lewatJendela(vec3 p) {
    float s = (${f(xr + 0.06)} - p.x) / max(uSunDir.x, .05);
    vec2 q = p.zy + uSunDir.zy * s;
    float k = .006 + s * .006;
    vec2 lo = vec2(${f(z0 + 0.04)}, ${f(y0 + 0.05)}), hi = vec2(${f(z1 - 0.04)}, ${f(y1 - 0.04)}), petak = vec2(${f((z1 - z0) / 4)}, ${f((y1 - y0) / 3)});
    vec2 a = smoothstep(lo - k, lo + k, q) * smoothstep(hi + k, hi - k, q);
    vec2 g = abs(fract((q - vec2(${f(z0)}, ${f(y0)})) / petak + .5) - .5) * petak;
    vec2 b = smoothstep(.013 - k, .013 + k, g);
    float daun = smoothstep(.36, .62, vnoise(q * vec2(5., 6.) + vec2(sin(uTime * .5) * .25, uTime * .05)) + (2.35 - q.y) * .45);
    return a.x * a.y * b.x * b.y * daun;
}`

//berkas cahaya dari jendela: debu di udara menangkap sinar bulan atau matahari (dihitung sepanjang garis pandang)
export function createBeam() {
    const u = { ...shared(), uInv: { value: new Matrix4() }, uKuatB: { value: 0 }, uWarnaB: { value: new Color(1, 0.62, 0.32) } }
    const material = new ShaderMaterial({
        uniforms: u,
        blending: NoBlending,
        depthTest: false,
        depthWrite: false,
        defines: { LANGKAH: quality.small ? 14 : 30 },
        vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: /* glsl */ `
${GLSL_COMMON}
${JENDELA}
uniform mat4 uInv; uniform float uKuatB; uniform vec3 uWarnaB; varying vec2 vP;
void main() {
    vec4 f = uInv * vec4(vP, 1., 1.);
    vec3 ro = cameraPosition, rd = normalize(f.xyz / f.w - ro);
    vec3 a = (vec3(${f(xl)}, 0., 0.) - ro) / rd, b = (vec3(${f(xr)}, ${f(h)}, ${f(zf)}) - ro) / rd, lo = min(a, b), hi = max(a, b);
    float t0 = max(max(lo.x, lo.y), max(lo.z, 0.)), t1 = min(min(hi.x, hi.y), hi.z);
    gl_FragColor = vec4(0., 0., 0., 1.);
    if (t1 <= t0) return;
    float dt = (t1 - t0) / float(LANGKAH), t = t0 + dt * hash12(gl_FragCoord.xy), s = 0.;
    for (int i = 0; i < LANGKAH; i++) {
        vec3 p = ro + rd * t;
        s += lewatJendela(p) * (.6 + .8 * vnoise(p.xz * 2.3 + p.y * 1.7 + uTime * .06));
        t += dt;
    }
    float fase = .35 + 1.9 * pow(max(dot(rd, uSunDir), 0.), 3.);
    gl_FragColor.rgb = uWarnaB * s * dt * fase * uKuatB;
}`,
    })
    return {
        material,
        set(cam: PerspectiveCamera, kuat: number, warna: Color) {
            u.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert()
            u.uKuatB.value = kuat
            u.uWarnaB.value.copy(warna)
        },
    }
}

//butir debu melayang: terlihat di cahaya lampu (malam) & di sinar matahari (fajar)
export function createDust(lampu: Vector3) {
    const n = quality.small ? 140 : 420, r = rng(5), P = new Float32Array(n * 3), A = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
        const dekat = i % 4 === 0
        P[i * 3] = dekat ? 0.7 + r() * 1.3 : -4.6 + r() * 6.6
        P[i * 3 + 1] = dekat ? 0.8 + r() * 0.8 : 0.2 + r() * 2.3
        P[i * 3 + 2] = dekat ? 0.1 + r() * 1 : 0.1 + r() * 3.6
        A[i * 2] = r()
        A[i * 2 + 1] = r()
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(P, 3))
    g.setAttribute('acak', new BufferAttribute(A, 2))
    const u = { ...shared(), uSiang: { value: 0 }, uMalamD: { value: 1 }, uLampuP: { value: lampu }, uTinggi: { value: 900 } }
    const m = new Points(
        g,
        new ShaderMaterial({
            uniforms: u,
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            vertexShader: /* glsl */ `
${GLSL_COMMON}
${JENDELA}
attribute vec2 acak; uniform float uSiang; uniform float uMalamD; uniform vec3 uLampuP; uniform float uTinggi; varying vec3 vC;
void main() {
    vec3 p = position + vec3(sin(uTime * .11 + acak.x * 40.), sin(uTime * .07 + acak.y * 50.) * .7, cos(uTime * .09 + acak.x * 70.)) * .14;
    vec3 d = p - uLampuP;
    float l = exp(-dot(d, d) * 5.) * step(p.y, uLampuP.y + .05) * uMalamD;
    vC = vec3(1.1, .7, .36) * l * .9 + vec3(1.5, .95, .5) * lewatJendela(p) * uSiang;
    vC *= .35 + .65 * sin(uTime * (.5 + acak.y) + acak.x * 30.) * .5 + .3;
    vec4 mv = viewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uTinggi * (.0016 + .0022 * acak.y) / -mv.z, 1., 9.);
}`,
            fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord - .5; float a = smoothstep(.5, .05, length(q)); gl_FragColor = vec4(vC * a, a); }',
        }),
    )
    m.frustumCulled = false
    m.layers.set(1)
    return { points: m, uniforms: u }
}

//uap kopi
export function createSteam(at: Vector3) {
    const u = { ...shared(), uKuatU: { value: 0.5 }, uWarnaU: { value: new Color(1, 0.75, 0.5) } }
    const m = new Mesh(
        new PlaneGeometry(0.11, 0.24, 1, 1),
        new ShaderMaterial({
            uniforms: u,
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv; vec4 c = viewMatrix * modelMatrix * vec4(0., position.y, 0., 1.); c.x += position.x; gl_Position = projectionMatrix * c; }',
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform float uKuatU; uniform vec3 uWarnaU; varying vec2 vUv;
void main() {
    float y = vUv.y, x = (vUv.x - .5) * 2.;
    x += (vnoise(vec2(y * 2.2 - uTime * .35, 1.7)) - .5) * 1.2 * y;
    float g = fbm3(vec2(x * 1.6, y * 2.4 - uTime * .32)) * fbm3(vec2(x * 3. + 4., y * 4. - uTime * .5));
    float a = smoothstep(.12, .42, g) * smoothstep(.75, .1, abs(x)) * smoothstep(0., .12, y) * smoothstep(1., .35, y);
    gl_FragColor = vec4(uWarnaU * a * uKuatU, 1.);
}`,
        }),
    )
    m.position.copy(at)
    m.position.y += 0.12
    m.layers.set(1)
    return { mesh: m, uniforms: u }
}
