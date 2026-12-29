import { Group, PointLight, Vector3, type Mesh } from 'three'
import type { Loader } from '../../engine/assets'
import { findMesh } from '../../engine/geom'
import { quality } from '../../engine/quality'
import { createBlueprint, createBuildUniforms, pieceMaterial, pieceMesh } from '../../fx/Build'

// Gedung BRI KC Jakarta Jelambar yang dibangun lapis demi lapis
export async function createHouse(l: Loader) {
    const group = new Group()
    const b = createBuildUniforms()
    const nyala = { value: 0 } //0..1 lampu dinyalakan satu per satu
    const pasang = (n: string) => Promise.all([l.tex(`tex/${n}-c.avif`), l.tex(`tex/${n}-n.avif`, { srgb: false })])
    const [glb, sign, cadas, kayu, ukir, ijuk] = await Promise.all([
        l.glb('rumah.glb'),
        l.tex('foto/papan-bri.webp', { repeat: false }),
        pasang('cadas'),
        pasang('kayu'),
        pasang('ukir'),
        pasang('ijuk'),
    ])
    await document.fonts?.load('40px Anton').catch(() => {})

    const add = (n: string, m: ReturnType<typeof pieceMaterial>, cast = true) => {
        const mesh = pieceMesh(findMesh(glb, n), m, cast)
        group.add(mesh)
        return mesh
    }
    const ex = (findMesh(glb, 'kayu') as Mesh).userData as { lo: number[]; hi: number[] }
    b.uLo.value.fromArray(ex.lo)
    b.uHi.value.fromArray(ex.hi)

    add('batu', pieceMaterial('batu', b, { color: cadas[0], relief: cadas[1], bump: 1.1, tint: '#d8cfc4' }))
    add('kayu', pieceMaterial('kayu', b, { color: kayu[0], relief: kayu[1], bump: 0.8, tint: '#fff2e2', roughMul: [0.3, 0.55] }))
    add('ukir', pieceMaterial('ukir', b, { color: ukir[0], relief: ukir[1], bump: 1.5, roughMul: [0.25, 0.6] }))
    add('ijuk', pieceMaterial('ijuk', b, { color: ijuk[0], relief: ijuk[1], bump: 1.4, tint: '#d8c3a6', repeat: [1, 1] }))
    add('logam', pieceMaterial('logam', b, { tint: '#b9bec6', metal: 1, rough: 0.36, env: 1.1 }))
    add('cat', pieceMaterial('cat', b, { rough: 0.45 }), false)
    add('nama', pieceMaterial('nama', b, {
        rough: 0.45,
        extra: {
            key: 'nama',
            uniforms: { tNama: { value: sign }, uNyala: nyala },
            fHead: 'uniform sampler2D tNama; uniform float uNyala;',
            fColor: 'diffuseColor.rgb = texture2D(tNama, vUvK).rgb;',
            fEmissive: 'totalEmissiveRadiance += texture2D(tNama, vUvK).rgb * smoothstep(.1, .3, uNyala) * .45;',
        },
    }), false)
    add('lampu', pieceMaterial('lampu', b, {
        rough: 0.5,
        extra: {
            key: 'lampu',
            uniforms: { uNyala: nyala },
            fHead: 'uniform float uNyala;',
            fColor: 'diffuseColor.rgb = vec3(.75, .6, .42);',
            fEmissive: /* glsl */ `
{
    float on = smoothstep(vAcak * .6, vAcak * .6 + .12, uNyala);
    float n = max(dot(normalize(vNormal), normalize(vViewPosition)), 0.);
    totalEmissiveRadiance += vec3(2.7, 1.12, .3) * on * (.35 + .65 * n) * (.94 + .06 * sin(uTime * 7. + vAcak * 40.));
}`,
        },
    }), false)
    add('kaca', pieceMaterial('kaca', b, {
        rough: 0.12,
        env: 1.4,
        extra: {
            key: 'kaca',
            uniforms: { uNyala: nyala },
            fHead: /* glsl */ `
uniform float uNyala;
varying vec3 vNormalW;
//ruang dalam tiruan: sinar pandang diteruskan ke kotak ruangan di balik kaca
vec3 ruang(vec3 wp, vec3 rd, float ac) {
    vec3 n = abs(vNormalW.x) > .5 ? vec3(sign(vNormalW.x), 0., 0.) : vec3(0., 0., sign(vNormalW.z));
    vec3 s = n.x != 0. ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
    float u = dot(wp, s) / 3.2, v = (wp.y - 2.8) / 3.1;
    vec3 o = vec3(fract(u + ac * 3.), clamp(v, 0., 1.), 0.);
    vec3 d = vec3(dot(rd, s) / 3.2, rd.y / 3.1, max(-dot(rd, n), .02) / 4.2);
    vec3 t = (step(0., d) - o) / (abs(d) + 1e-5) * sign(d);
    t = abs(t);
    float m = min(t.x, min(t.y, t.z));
    vec3 h = o + d * m;
    vec3 c = m == t.z ? vec3(.62, .3, .12) * (.75 + .25 * step(.06, fract(h.x * 9.))) : m == t.y ? (d.y > 0. ? vec3(.28, .13, .05) : vec3(.4, .22, .1)) : vec3(.5, .22, .09);
    //rak & meja sebagai bayangan gelap
    if (m == t.z) c *= mix(.32, 1., step(.3, h.y)) * mix(.55, 1., step(.02, abs(fract(h.y * 5.) - .5) - .42 + .06));
    float lampu = exp(-length((h - vec3(.5, .86, .5)) * vec3(1.6, 1.8, 1.2)) * 2.1);
    return c * (.3 + 2.6 * lampu);
}`,
            vHead: 'varying vec3 vNormalW;',
            vEnd: 'vNormalW = normal;',
            fColor: 'diffuseColor.rgb = vec3(.012, .013, .018);',
            fEmissive: /* glsl */ `
{
    float on = smoothstep(vAcak * .7, vAcak * .7 + .1, uNyala);
    vec3 rd = normalize(vWPos - cameraPosition);
    totalEmissiveRadiance += ruang(vWPos, rd, vAcak) * vec3(1., .72, .42) * on * 1.25;
}`,
        },
    }), false)

    const garis = createBlueprint(findMesh(glb, 'Garis'), b)
    group.add(garis)

    //cahaya lentera ke sekitarnya
    const lights: PointLight[] = []
    const spots = quality.tier === 'rendah' ? [[0, 5, 7.4, 60]] : [[0, 4.9, 7.6, 42], [-6.4, 4.8, 5.6, 34], [6.4, 4.8, 5.6, 34]]
    for (const [x, y, z, p] of spots) {
        const q = new PointLight('#ff9a45', 0, 22, 1.8)
        q.position.set(x, y, z)
        q.userData.power = p
        lights.push(q)
        group.add(q)
    }

    return {
        group,
        //build 0..5 (lapisan ke-n), lampu ikut lapisan terakhir
        set(v: number) {
            b.uBuild.value = v
            garis.visible = v < 4.8
            const n = Math.min(1, Math.max(0, (v - 4.1) / 0.85))
            nyala.value = n
            for (const q of lights) q.intensity = (q.userData.power as number) * n
        },
        //titik tengah tiap lapisan Gedung BRI untuk label
        anchors: {
            ui: new Vector3(-5.8, 14.5, 4.3),
            database: new Vector3(4.8, 2.6, 6.2),
            backend: new Vector3(-0.85, 8.2, 4.1),
            frontend: new Vector3(4.65, 11.2, 4.1),
            deploy: new Vector3(-0.4, 5.2, 4.4),
        },
    }
}
