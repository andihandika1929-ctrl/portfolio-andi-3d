import { CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PointLight, Shape, SRGBColorSpace, Vector3 } from 'three'
import { pena } from '../../engine/draw'
import type { Loader } from '../../engine/assets'
import { findMesh } from '../../engine/geom'
import { createBlueprint, createBuildUniforms, pieceMaterial, pieceMesh } from '../../fx/Build'
import { patch } from '../../fx/patch'

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const TURN = Math.PI / 6 //menara diputar 30 derajat supaya sisi kirinya kena matahari pagi
const YJ = 20.72, ZJ = 2.5 //pusat muka jam

//muka jam: angka romawi, angka empat ditulis IIII seperti Jam Gadang aslinya
function clockTexture() {
    const S = 1024, c = document.createElement('canvas')
    c.width = c.height = S
    const x = pena(c)
    const g = x.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S / 2)
    g.addColorStop(0, '#f6f3e8')
    g.addColorStop(0.75, '#eceee4')
    g.addColorStop(1, '#cfd8d2')
    x.fillStyle = g
    x.fillRect(0, 0, S, S)
    x.translate(S / 2, S / 2)
    x.strokeStyle = '#15181c'
    x.fillStyle = '#101317'
    for (const [r, w] of [[494, 12], [462, 4], [300, 3], [120, 3]]) {
        x.lineWidth = w
        x.beginPath()
        x.arc(0, 0, r, 0, 7)
        x.stroke()
    }
    for (let i = 0; i < 60; i++) {
        x.save()
        x.rotate((i * Math.PI) / 30)
        const besar = i % 5 === 0
        x.fillRect(besar ? -5 : -2, -490, besar ? 10 : 4, besar ? 32 : 26)
        x.restore()
    }
    x.font = '700 128px "Times New Roman", Georgia, serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    ;['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => {
        x.save()
        x.rotate((i * Math.PI) / 6)
        x.translate(0, -382)
        x.scale(n.length > 3 ? 0.62 : n.length > 2 ? 0.74 : 0.86, 1.02)
        x.fillText(n, 0, 6)
        x.restore()
    })
    //hiasan di tengah
    x.globalAlpha = 0.5
    x.lineWidth = 3
    for (let i = 0; i < 12; i++) {
        x.save()
        x.rotate((i * Math.PI) / 6)
        x.beginPath()
        x.ellipse(0, -205, 26, 78, 0, 0, 7)
        x.stroke()
        x.restore()
    }
    const t = new CanvasTexture(c)
    t.flipY = false
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return t
}

function hand(len: number, w: number, tail: number) {
    const s = new Shape()
    s.moveTo(-w * 0.5, -tail)
    s.lineTo(w * 0.5, -tail)
    s.lineTo(w * 0.62, len * 0.12)
    s.lineTo(w * 1.25, len * 0.62)
    s.lineTo(w * 0.35, len * 0.78)
    s.lineTo(0, len)
    s.lineTo(-w * 0.35, len * 0.78)
    s.lineTo(-w * 1.25, len * 0.62)
    s.lineTo(-w * 0.62, len * 0.12)
    s.closePath()
    return new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 })
}

//Jam Gadang yang dibangun lapis demi lapis
export async function createTower(l: Loader) {
    const group = new Group()
    group.rotation.y = TURN
    const b = createBuildUniforms()
    b.uLift.value.set(6, 11, 4)
    const nyala = { value: 0 }, siang = { value: 0 }
    const pasang = (n: string) => Promise.all([l.tex(`tex/${n}-c.avif`), l.tex(`tex/${n}-n.avif`, { srgb: false })])
    const [glb, plester, ubin, cadas, kayu, ukir, ijuk] = await Promise.all([l.glb('jam.glb'), pasang('plester'), pasang('ubin'), pasang('cadas'), pasang('kayu'), pasang('ukir'), pasang('ijuk')])
    const add = (n: string, m: ReturnType<typeof pieceMaterial>, cast = true) => {
        const mesh = pieceMesh(findMesh(glb, n), m, cast)
        group.add(mesh)
        return mesh
    }
    const ex = findMesh(glb, 'plester').userData as { lo: number[]; hi: number[] }
    b.uLo.value.fromArray(ex.lo)
    b.uHi.value.fromArray(ex.hi)

    //noda air hujan & lumut tipis di tembok supaya tidak seperti baru dicat
    const usang = {
        key: 'plester',
        fColor: /* glsl */ `
{
    float jejak = fbm3(vec2((vWPos.x + vWPos.z) * 1.6, vWPos.y * .16)), noda = fbm3(vWPos.xy * .5 + vWPos.zy * .31);
    diffuseColor.rgb *= mix(vec3(1.), vec3(.66, .64, .58), smoothstep(.55, .9, jejak) * .3);
    diffuseColor.rgb *= mix(vec3(1.), vec3(.55, .58, .48), smoothstep(1.7, .0, vWPos.y) * smoothstep(.3, .7, noda) * .6);
}`,
    }
    add('plester', pieceMaterial('plester', b, { color: plester[0], relief: plester[1], bump: 0.9, tint: '#fffdf8', roughMul: [0.55, 0.45], extra: usang }))
    add('batu', pieceMaterial('batu', b, { color: ubin[0], relief: ubin[1], bump: 0.9, tint: '#e6e2da' }))
    add('bata', pieceMaterial('bata', b, { color: cadas[0], relief: cadas[1], bump: 1.2, tint: '#e8d2ba' }))
    add('kayu', pieceMaterial('kayu', b, { color: kayu[0], relief: kayu[1], bump: 0.7, tint: '#ffffff', roughMul: [0.35, 0.5] }))
    add('ukir', pieceMaterial('ukir', b, { color: ukir[0], relief: ukir[1], bump: 1.5, roughMul: [0.25, 0.6] }))
    add('ijuk', pieceMaterial('ijuk', b, { color: ijuk[0], relief: ijuk[1], bump: 1.4, tint: '#a5968c' }))
    add('logam', pieceMaterial('logam', b, { tint: '#f6c343', metal: 0.92, rough: 0.24, env: 1.6 }))
    add('kaca', pieceMaterial('kaca', b, {
        rough: 0.1,
        env: 1.3,
        extra: {
            key: 'kaca-jam',
            uniforms: { uNyala: nyala, uSiang: siang },
            fHead: 'uniform float uNyala; uniform float uSiang;',
            fColor: 'diffuseColor.rgb = vec3(.02, .024, .03);',
            fEmissive: 'totalEmissiveRadiance += vec3(1.3, .7, .3) * smoothstep(vAcak * .6, vAcak * .6 + .2, uNyala) * (1. - uSiang * .92) * (.35 + .4 * vnoise(vWPos.xy * 2.));',
        },
    }), false)
    const muka = clockTexture()
    add('jam', pieceMaterial('jam', b, {
        rough: 0.35,
        extra: {
            key: 'muka-jam',
            uniforms: { tJam: { value: muka }, uNyala: nyala, uSiang: siang },
            fHead: 'uniform sampler2D tJam; uniform float uNyala; uniform float uSiang;',
            fColor: 'diffuseColor.rgb = texture2D(tJam, vUvK).rgb * .9;',
            fEmissive: /* glsl */ `
{
    vec3 j = texture2D(tJam, vUvK).rgb;
    float r = length(vUvK - .5);
    totalEmissiveRadiance += j * j * vec3(1., .84, .56) * smoothstep(0., .35, uNyala) * mix(1.15, .06, uSiang) * (1.15 - r * .9);
}`,
        },
    }), false)
    add('lampu', pieceMaterial('lampu', b, {
        rough: 0.5,
        extra: {
            key: 'lampu-jam',
            uniforms: { uNyala: nyala, uSiang: siang },
            fHead: 'uniform float uNyala; uniform float uSiang;',
            fColor: 'diffuseColor.rgb = vec3(.8, .75, .65);',
            fEmissive: 'totalEmissiveRadiance += vec3(3.4, 2., .95) * uNyala * (1. - uSiang);',
        },
    }), false)

    const garis = createBlueprint(findMesh(glb, 'Garis'), b)
    garis.frustumCulled = false
    group.add(garis)

    //jarum jam di keempat sisi
    const besi = patch(new MeshStandardMaterial({ color: '#0c0e11', roughness: 0.38, metalness: 0.6 }), { key: 'jarum' })
    const jamG = hand(0.72, 0.075, 0.2), menitG = hand(1.14, 0.052, 0.3)
    const muka4 = [0, 1, 2, 3].map((i) => {
        const g = new Group(), h = new Mesh(jamG, besi), m = new Mesh(menitG, besi)
        g.rotation.y = (i * Math.PI) / 2
        h.position.set(0, YJ, ZJ + 0.11)
        m.position.set(0, YJ, ZJ + 0.16)
        h.castShadow = m.castShadow = true
        g.add(h, m)
        group.add(g)
        return { h, m }
    })

    //lampu sorot dari pelataran ke dinding putih
    const sorot = [[-7.6, 4.6, 9.4, 1], [8.8, 4.6, 7.4, 0.8]].map(([x, y, z, p]) => {
        const q = new PointLight('#ffffff', 0, 44, 1.6)
        q.position.set(x, y, z)
        q.userData.power = p * 330
        group.add(q)
        return q
    })

    group.updateMatrixWorld(true)
    const w = (x: number, y: number, z: number) => group.localToWorld(new Vector3(x, y, z))
    return {
        group,
        //v 0..5 lapisan, pagi 0..1, jam = pukul berapa (misalnya 5.5 = 05.30)
        set(v: number, pagi: number, jam: number) {
            b.uBuild.value = v
            garis.visible = v < 4.8
            const n = Math.min(1, Math.max(0, (v - 4.02) / 0.28))
            nyala.value = n
            siang.value = pagi
            //selama dibangun, garis rancangan memancarkan cahaya biru ke batunya. setelah itu berganti lampu sorot
            const biru = Math.min(1, Math.max(0, v * 1.4)) * (1 - n)
            for (const q of sorot) {
                q.color.setRGB(lerp(1, 0.3, biru), lerp(0.72, 0.5, biru), lerp(0.42, 1, biru))
                q.intensity = q.userData.power * (biru * 0.85 + n * (1 - pagi))
            }
            const k = Math.min(1, Math.max(0, (v - 3.62) / 0.12))
            for (const { h, m } of muka4) {
                h.visible = m.visible = false
            }
        },
        anchors: {
            ui: w(-3.4, 13, 3.2),
            database: w(-6.6, 1.9, 6.6),
            backend: w(-3.1, 8, 3.1),
            frontend: w(3.1, 16.6, 2.6),
            deploy: w(1.6, YJ, ZJ + 0.4),
        },
    }
}
