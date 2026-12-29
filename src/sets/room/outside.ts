import { BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, ShaderMaterial, SphereGeometry, Vector3, type IUniform } from 'three'
import { rng } from '../../engine/geom'
import { quality } from '../../engine/quality'
import { patch, patchShadow, type Slots } from '../../fx/patch'
import { GLSL_COMMON, GLSL_JENDELA, shared } from '../../fx/uniforms'

//pemandangan dari jendela lantai tiga: atap rumah, pohon, menara di cakrawala, tiang & kabel, ranting yang bergoyang
//uFajar 0 = malam (jendela menyala), 1 = matahari terbit
const KABUT = /* glsl */ `
    float jauh = 1. - exp(-length(vW - cameraPosition) * mix(.0010, .0030, uFajar));
    vec3 kabut = mix(vec3(.085, .092, .150), vec3(1.2, .66, .44) * (.75 + 1.6 * pow(max(dot(rd, uSunDir), 0.), 8.)), uFajar);
    gl_FragColor = vec4(mix(c, kabut, jauh), 1.);`

export function createOutside() {
    const r = rng(69), group = new Group()
    const u: Record<string, IUniform> = { ...shared(), uFajar: { value: 0 } }
    const TANAH = -7.2

    const langit = new Mesh(
        new SphereGeometry(800, 32, 20),
        new ShaderMaterial({
            uniforms: u,
            side: BackSide,
            depthWrite: false,
            vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform float uFajar; varying vec3 vD;
void main() {
    vec3 d = normalize(vD);
    float h = max(d.y, 0.), s = max(dot(d, uSunDir), 0.);
    vec3 malam = mix(vec3(.050, .080, .165), vec3(.008, .016, .045), smoothstep(0., .5, h)) + vec3(.110, .080, .070) * exp(-h * 13.);
    vec2 g = floor(d.zy / d.x * 420.);
    malam += vec3(.5, .6, .8) * step(.9975, hash12(g)) * smoothstep(.12, .34, h) * .6;
    vec2 q = vec2(d.z / (h + .12), 1. / (h + .12));
    float awan = smoothstep(.45, .85, fbm3(q * vec2(1.1, 1.7) + vec2(uTime * .004, 3.)));
    malam = mix(malam, vec3(.085, .115, .195) * (.8 + 2.2 * pow(s, 6.)) + vec3(.030, .018, .010), awan * .5 * smoothstep(.02, .22, h));
    vec3 pagi = mix(vec3(1.9, .85, .42), vec3(.98, .62, .55), smoothstep(0., .12, h));
    pagi = mix(pagi, vec3(.36, .50, .82), smoothstep(.06, .5, h));
    pagi += vec3(2.6, 1.25, .45) * pow(s, 12.) * .55 + vec3(3., 1.7, .8) * pow(s, 90.) + vec3(60., 38., 20.) * smoothstep(.99962, .99985, s);
    pagi = mix(pagi, vec3(1.5, .82, .66) * (.7 + 1.6 * pow(s, 6.)), awan * .55 * smoothstep(.03, .2, h));
    gl_FragColor = vec4(mix(malam, pagi, uFajar), 1.);
}`,
        }),
    )
    langit.frustumCulled = false
    langit.renderOrder = -10
    group.add(langit)

    //====== rumah & menara ======
    const P: number[] = [], N: number[] = [], C: number[] = [], D: number[] = []
    const quad = (p: number[][], n: number[], w: Color, uv: number[][], jenis: number, k: number) => {
        for (const i of [0, 1, 2, 0, 2, 3]) {
            P.push(...p[i])
            N.push(...n)
            C.push(w.r, w.g, w.b)
            D.push(...uv[i], jenis, k)
        }
    }
    const kotak = (x: number, y: number, z: number, w: number, h: number, d: number, putar: number, warna: Color, atap: Color | null, jenis: number) => {
        const c = Math.cos(putar), s = Math.sin(putar), k = Math.floor(r() * 1000), W = w / 2, E = d / 2 //k bulat supaya jendelanya tidak berkedip
        const T = (a: number, b: number, e: number) => [x + a * c + e * s, y + b, z - a * s + e * c], V = (a: number, b: number, e: number) => [a * c + e * s, b, -a * s + e * c]
        const sisi = [[-W, E, W, E, 0, 1, w], [W, E, W, -E, 1, 0, d], [W, -E, -W, -E, 0, -1, w], [-W, -E, -W, E, -1, 0, d]]
        for (const [a, b, e, f, m, n, l] of sisi) quad([T(a, 0, b), T(e, 0, f), T(e, h, f), T(a, h, b)], V(m, 0, n), warna, [[0, 0], [l, 0], [l, h], [0, h]], jenis, k)
        if (!atap) return quad([T(-W, h, E), T(W, h, E), T(W, h, -E), T(-W, h, -E)], [0, 1, 0], warna, [[0, 0], [1, 0], [1, 1], [0, 1]], 2, k)
        const t = d * 0.34, o = 0.5
        quad([T(-W - o, h - 0.2, E + o), T(W + o, h - 0.2, E + o), T(W + o, h + t, 0), T(-W - o, h + t, 0)], V(0, 0.8, 0.6), atap, [[0, 0], [w, 0], [w, d / 2], [0, d / 2]], 1, k)
        quad([T(W + o, h - 0.2, -E - o), T(-W - o, h - 0.2, -E - o), T(-W - o, h + t, 0), T(W + o, h + t, 0)], V(0, 0.8, -0.6), atap, [[0, 0], [w, 0], [w, d / 2], [0, d / 2]], 1, k)
        for (const q of [-1, 1]) quad([T(W * q, h, E), T(W * q, h, -E), T(W * q, h + t, 0), T(W * q, h + t, 0)], V(q, 0, 0), warna, [[0, 90], [1, 90], [1, 91], [0, 91]], 2, k)
    }
    const dinding = ['#c9c2b2', '#b8b9b4', '#d2c29f', '#a8b2b4', '#c7ad98', '#d8d4c8'].map((c) => new Color(c)), genting = ['#7a3b2a', '#5a2f26', '#4a4f57', '#8a4a34', '#6a6e74'].map((c) => new Color(c))
    for (let i = 0; i < 230; i++) {
        const x = 10 + r() ** 1.5 * 190, z = (r() - 0.5) * (50 + x * 2.1)
        kotak(x, TANAH, z, 7 + r() * 5, 3 + (r() < 0.35 && x > 26 ? 3 : 0) + r() * 0.8, 6 + r() * 3, Math.round(r() * 3) * 0.12 + (r() < 0.5 ? 0 : Math.PI / 2), dinding[Math.floor(r() * 6)], genting[Math.floor(r() * 5)], 0)
    }
    //menara di cakrawala, bergerombol seperti pusat kota yang jauh, lampu merah di puncaknya
    const merah: number[][] = []
    for (let i = 0; i < 46; i++) {
        const pusat = [-0.62, -0.36, 0.05, 0.42][i % 4], x = 640 + r() * 620, z = x * (pusat + (r() - 0.5) * (i % 3 ? 0.16 : 0.6)), h = 34 + r() ** 1.7 * 135
        kotak(x, TANAH, z, 20 + r() * 20, h, 18 + r() * 12, 0.1 + r() * 0.6, new Color('#8d949e'), null, 3)
        if (h > 88) merah.push([x - 12, TANAH + h + 3, z])
    }
    //tiang listrik & kabel di depan jendela
    const hitam = new Color('#0b0c0e')
    kotak(7.4, TANAH, -1.6, 0.17, 11, 0.17, 0, hitam, null, 2)
    kotak(7.4, 3.3, -1.6, 0.09, 0.09, 1.5, 0.15, hitam, null, 2)
    const kabel = (a: number[], b: number[], turun: number) => {
        for (let i = 0; i < 14; i++) {
            const g = (t: number) => a.map((v, q) => v + (b[q] - v) * t - (q === 1 ? Math.sin(t * Math.PI) * turun : 0))
            const p = g(i / 14), q = g((i + 1) / 14)
            quad([p, q, [q[0], q[1] + 0.017, q[2]], [p[0], p[1] + 0.017, p[2]]], [-1, 0, 0], hitam, [[0, 0], [0, 0], [0, 0], [0, 0]], 2, 0)
        }
    }
    for (const [dz, dy] of [[-0.6, 0.06], [-0.2, 0.06], [0.25, 0.06], [0.62, 0.06], [0, -0.7], [0, -0.85]]) {
        kabel([7.4, 3.35 + dy, -1.6 + dz], [15, 3.2 + dy, 24 + dz], 0.9 + 0.1 * dz)
        kabel([7.4, 3.35 + dy, -1.6 + dz], [6.4, 3.4 + dy, -26 + dz], 0.8)
    }
    //lampu jalan & lampu teras di sela-sela atap
    for (let i = 0; i < 110; i++) {
        const x = 16 + r() ** 1.4 * 170, z = (r() - 0.5) * (40 + x * 2), y = TANAH + 3.4 + r() * 3.4, b = 0.09 + x * 0.0011
        quad([[x, y - b, z - b], [x, y - b, z + b], [x, y + b, z + b], [x, y + b, z - b]], [-1, 0, 0], hitam, [[0, 0], [1, 0], [1, 1], [0, 1]], 4, r())
    }
    for (const [x, y, z] of merah) quad([[x, y - 1.6, z - 1.6], [x, y - 1.6, z + 1.6], [x, y + 1.6, z + 1.6], [x, y + 1.6, z - 1.6]], [-1, 0, 0], hitam, [[0, 0], [1, 0], [1, 1], [0, 1]], 4, 2)
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3))
    geo.setAttribute('color', new BufferAttribute(new Float32Array(C), 3))
    geo.setAttribute('data', new BufferAttribute(new Float32Array(D), 4))
    const kota = new Mesh(
        geo,
        new ShaderMaterial({
            uniforms: u,
            side: DoubleSide,
            vertexShader: /* glsl */ `
attribute vec3 color; attribute vec4 data; varying vec3 vC; varying vec3 vN; varying vec4 vD; varying vec3 vW;
void main() { vC = color; vN = normal; vD = data; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_JENDELA}
uniform float uFajar; varying vec3 vC; varying vec3 vN; varying vec4 vD; varying vec3 vW;
void main() {
    vec3 N = normalize(vN), rd = normalize(vW - cameraPosition), al = vC, em = vec3(0.);
    if (vD.z > 3.5) {
        float d = length(vD.xy - .5);
        if (d > .5) discard;
        vec3 w = vD.w > 1.5 ? vec3(3.4, .25, .16) * (.55 + .45 * sin(uTime * 2.1 + vW.z)) : mix(vec3(7., 3.6, 1.4), vec3(4., 5., 6.5), step(.8, vD.w));
        gl_FragColor = vec4(w * smoothstep(.5, .1, d) * mix(1., .1, uFajar), 1.);
        return;
    }
    bool menara = vD.z > 2.5;
    if (vD.z < .5 || menara) {
        vec2 q = vD.xy / (menara ? vec2(3.4, 3.2) : vec2(2.3, 3.)), id = floor(q);
        float j = menara ? jendela(q, vec2(.14, .34), vec2(.86, .8)) : jendela(q, vec2(.24, .3), vec2(.76, .78)), k = floor(vD.w + .5);
        float n = hash12(id + k * .37), m = hash12(id * 3.1 + k * .71);
        al = mix(al, vec3(.05, .06, .075), j);
        vec3 w = mix(vec3(1.7, .92, .38), vec3(.9, 1.05, 1.3), step(.78, m));
        em = w * j * step(menara ? .7 : .52, n) * mix(menara ? 1.5 : 1.7, .12, uFajar) * (.3 + 1.1 * m * m);
    } else if (vD.z < 1.5) al *= .85 + .15 * sin(vD.y * 18.);
    float nl = max(dot(N, uSunDir), 0.), tepi = pow(1. - abs(dot(N, rd)), 3.) * max(dot(rd, uSunDir), 0.);
    vec3 sky = mix(vec3(.075, .105, .190), vec3(.42, .36, .40), uFajar);
    vec3 c = al * (sky * (.55 + .45 * N.y) + mix(vec3(.30, .44, .78) * nl, vec3(2.6, 1.35, .62) * (nl * .7 + tepi * .5), uFajar)) + em;
    ${KABUT}
}`,
        }),
    )
    kota.frustumCulled = false
    group.add(kota)

    //====== pohon di sela-sela rumah: gumpalan daun dengan tepi bergerigi ======
    const tajuk = new IcosahedronGeometry(1, quality.small ? 2 : 3), JP = quality.small ? 60 : 150
    {
        const a = tajuk.getAttribute('position')
        const v = new Vector3()
        for (let i = 0; i < a.count; i++) {
            v.fromBufferAttribute(a, i)
            v.multiplyScalar(1 + 0.17 * Math.sin(v.x * 4.1 + 1) * Math.sin(v.y * 3.7 + 2) + 0.12 * Math.sin(v.z * 6.3 + v.x * 3))
            a.setXYZ(i, v.x, v.y, v.z)
        }
        tajuk.computeVertexNormals()
    }
    const pohon = new InstancedMesh(
        tajuk,
        new ShaderMaterial({
            uniforms: u,
            vertexShader: /* glsl */ `
varying vec3 vN; varying vec3 vW;
void main() {
    vec4 w = instanceMatrix * vec4(position, 1.);
    vN = mat3(instanceMatrix) * normal; vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
}`,
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform float uFajar; varying vec3 vN; varying vec3 vW;
void main() {
    vec3 N = normalize(vN), rd = normalize(vW - cameraPosition);
    float n = vnoise(vW.zy * 4.3 + vW.x * 2.1) * .55 + vnoise(vW.zy * 11. - vW.x * 5.) * .45, tepi = abs(dot(N, rd));
    if (tepi < n * .62) discard;
    float rumpun = smoothstep(.25, .8, n), nl = max(dot(N, uSunDir), 0.), tembus = pow(max(dot(rd, uSunDir), 0.), 5.);
    vec3 al = mix(vec3(.030, .062, .028), vec3(.085, .125, .040), rumpun);
    vec3 sky = mix(vec3(.170, .250, .470), vec3(.42, .36, .40), uFajar);
    vec3 c = al * (sky * (.45 + .55 * N.y) * (.4 + .9 * rumpun) + mix(vec3(1.1, 1.6, 2.9) * nl * rumpun, vec3(2.6, 1.35, .62) * (nl * .7 + tembus * 1.8 * rumpun), uFajar));
    //lampu jalan menerangi daun dari bawah
    c += al * vec3(1.5, .72, .26) * max(-N.y - .1, 0.) * (1. - uFajar) * .8;
    ${KABUT}
}`,
        }),
        JP,
    )
    {
        const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), Y = new Vector3(0, 1, 0)
        for (let i = 0; i < JP; i++) {
            //tiga gumpalan per pohon
            const k = Math.floor(i / 3), a = rng(900 + k), x = 17 + a() ** 1.4 * 120, z = (a() - 0.5) * (34 + x * 1.9), t = 2.6 + a() * 2.6
            p.set(x + (r() - 0.5) * t, TANAH + 3.4 + a() * 3.6 + (r() - 0.3) * t * 0.7, z + (r() - 0.5) * t * 1.3)
            s.set(t * (0.7 + r() * 0.35), t * (0.55 + r() * 0.3), t * (0.7 + r() * 0.35))
            pohon.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(Y, r() * 6.28), s))
        }
    }
    pohon.frustumCulled = false
    group.add(pohon)

    //====== ranting di luar jendela: siluet + bayangan bergoyang di dinding saat fajar ======
    const daun = new BufferGeometry()
    daun.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 0.3, 0.17, 0.02, 0.62, 0.15, 0.01, 1, 0, -0.06, 0.62, -0.15, 0.01, 0.3, -0.17, 0.02]), 3))
    daun.setIndex([0, 1, 5, 1, 2, 5, 2, 4, 5, 2, 3, 4])
    daun.computeVertexNormals()
    const slot: Slots = {
        key: 'daun-jendela',
        vPos: /* glsl */ `
{
    float fase = instanceMatrix[3].z * 2.1 + instanceMatrix[3].y * 3.;
    transformed.y += (sin(uTime * 1.3 + fase) * .09 + sin(uTime * 2.7 + fase * 1.7) * .05) * position.x;
    transformed.z += sin(uTime * .9 + fase * .6) * .12 * position.x;
}`,
        fog: false,
    }
    const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s3 = new Vector3()
    const JML = 150
    const ranting = new InstancedMesh(daun, patch(new MeshStandardMaterial({ color: '#33502a', roughness: 0.7, side: DoubleSide, emissive: '#6b7d1c', emissiveIntensity: 0 }), slot), JML)
    ranting.instanceMatrix.setUsage(DynamicDrawUsage)
    let n = 0
    for (let c = 0; c < 9; c++) {
        //tiap ranting menjuntai dari atas
        const z0 = [0.0, 0.3, 0.7, 1.1, -0.35, 2.7, 3.1, -0.7, 3.4][c], x0 = 3.2 + r() * 1.1, y0 = 3.05 + r() * 0.3, pj = [1.25, 0.95, 0.7, 0.5, 1.6, 0.8, 1.2, 1.6, 1.5][c], miring = (r() - 0.5) * 0.7
        for (let i = 0; i < JML / 9 && n < JML; i++) {
            const t = r()
            p.set(x0 + (r() - 0.5) * 0.35, y0 - t * pj, z0 + miring * t + (r() - 0.5) * 0.3 * (1 - t * 0.5))
            q.setFromEuler(e.set((r() - 0.5) * 1.6, r() * 6.28, -0.5 - r() * 0.9))
            const u1 = 0.1 + r() * 0.1
            ranting.setMatrixAt(n++, m4.compose(p, q, s3.set(u1, u1, u1)))
        }
    }
    ranting.count = n
    ranting.castShadow = true
    patchShadow(ranting, slot)
    ranting.frustumCulled = false
    group.add(ranting)
    return { group, uniforms: u, leaves: ranting }
}
