import { MeshStandardMaterial, type IUniform, type Texture } from 'three'
import type { Loader } from '../../engine/assets'
import { GLSL_MIRROR, type Mirror } from '../../fx/Mirror'
import { patch } from '../../fx/patch'
import { GLSL_WATER } from '../../fx/Water'

//batas peta jarak (harus sama dengan scripts/dunia/lembah.mjs)
const PETA = { x0: -96, x1: 96, z0: -48, z1: 116 }

//tanah lembah: rumput, tanah padat, jalan batu, dinding batu halaman, dan air sawah dalam satu material
export async function createGround(l: Loader, mirror: Mirror, ripple: Texture) {
    const warna = (n: string) => l.tex(`tex/${n}-c.avif`)
    const relief = (n: string) => l.tex(`tex/${n}-n.avif`, { srgb: false })
    const [peta, rC, rN, lC, tC, tN, bC, bN, dC, dN] = await Promise.all([
        l.tex('lembah-peta.webp', { srgb: false, repeat: false, mip: false, utuh: true }),
        warna('rumput'),
        relief('rumput'),
        warna('lumpur'),
        warna('tanah'),
        relief('tanah'),
        warna('batu'),
        relief('batu'),
        warna('dinding-batu'),
        relief('dinding-batu'),
    ])
    const uniforms: Record<string, IUniform> = {
        ...mirror.uniforms,
        tRiak: { value: ripple },
        tPeta: { value: peta },
        uPeta: { value: [PETA.x0, PETA.z0, PETA.x1 - PETA.x0, PETA.z1 - PETA.z0] },
        tRC: { value: rC },
        tRN: { value: rN },
        tLC: { value: lC },
        tTC: { value: tC },
        tTN: { value: tN },
        tBC: { value: bC },
        tBN: { value: bN },
        tDC: { value: dC },
        tDN: { value: dN },
        uCahayaRumah: { value: 0 }, //cahaya hangat dari rumah makan (tahap deploy)
    }
    const mat = patch(new MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
        key: 'tanah-lembah',
        uniforms,
        fHead: /* glsl */ `
${GLSL_MIRROR}
${GLSL_WATER}
uniform sampler2D tPeta; uniform vec4 uPeta;
uniform sampler2D tRC; uniform sampler2D tRN; uniform sampler2D tLC; uniform sampler2D tTC; uniform sampler2D tTN;
uniform sampler2D tBC; uniform sampler2D tBN; uniform sampler2D tDC; uniform sampler2D tDN;
uniform float uCahayaRumah;
float gAir; float gPadi; float gBasah; float gRough; vec3 gNw; vec2 gNt; float gDinding;
`,
        fColor: /* glsl */ `
{
    vec3 Ng = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
    if (Ng.y < 0.) Ng = -Ng;
    vec2 p = vWPos.xz;
    vec3 m = texture2D(tPeta, clamp((p - uPeta.xy) / uPeta.zw, 0., 1.)).rgb;
    float n1 = vnoise(p * 3.1), n2 = vnoise(p * 9.7), n3 = fbm3(p * .22);
    gAir = (m.r - .5) * 3. + (n1 - .5) * .09 + (n2 - .5) * .035;
    float jalan = (m.g - .5) * 3. + (n1 - .5) * .35 + (n2 - .5) * .12;
    float darat = step(gAir, 0.);
    gPadi = (1. - darat) * m.b;
    float rumput = darat * m.b;
    //tekstur
    vec3 cR = texture2D(tRC, p * .52).rgb * texture2D(tRC, p * .071 + .3).rgb * 3.4;
    vec3 cT = texture2D(tTC, p * .46).rgb;
    vec3 cB = texture2D(tBC, p * .38).rgb;
    vec4 nR = texture2D(tRN, p * .52), nT = texture2D(tTN, p * .46), nB = texture2D(tBN, p * .38);
    float wR = clamp(smoothstep(.25, .75, rumput + (n1 - .5) * .7 + (nT.b - .5) * .4), 0., 1.);
    float wB = smoothstep(-.25, .2, jalan);
    vec3 c = mix(cT * vec3(.78, .7, .6), cR * vec3(.78, .92, .52) * mix(.75, 1.2, n3), wR);
    vec3 nn = mix(nT.rgb, nR.rgb, wR);
    c = mix(c, cB * vec3(1., .96, .9), wB);
    nn = mix(nn, nB.rgb, wB);
    //dinding batu di sisi halaman (bagian curam)
    gDinding = smoothstep(.72, .5, Ng.y);
    vec2 q = abs(Ng.x) > abs(Ng.z) ? vec2(vWPos.z, -vWPos.y) : vec2(vWPos.x, -vWPos.y);
    c = mix(c, texture2D(tDC, q * .42).rgb, gDinding);
    nn = mix(nn, texture2D(tDN, q * .42).rgb, gDinding);
    //lumpur basah di tepi air
    gBasah = max(smoothstep(-.34, -.02, gAir), smoothstep(.32, .02, vWPos.y));
    c = mix(c, c * vec3(.42, .38, .34), gBasah * (1. - gDinding * .5));
    vec3 lum = texture2D(tLC, p * .31).rgb * vec3(.62, .55, .45);
    c = mix(c, lum, step(0., gAir));
    gRough = mix(.8 + .2 * nn.b, .4, gBasah * .7);
    if (gAir > 0.) gRough = 1.;
    gNt = (nn.rg - .5) * 2.;
    gNw = Ng;
    diffuseColor.rgb = c;
}`,
        fRough: /* glsl */ `roughnessFactor = clamp(gRough, .05, 1.);`,
        fNormal: /* glsl */ `
{
    vec3 N = normalize((vec4(normal, 0.) * viewMatrix).xyz);
    float dd = distance(cameraPosition, vWPos);
    float kuat = mix(1.1, .25, smoothstep(10., 70., dd)) * (gAir > 0. ? 0. : 1.);
    vec3 T = gDinding > .5 ? (abs(gNw.x) > abs(gNw.z) ? vec3(0, 0, 1) : vec3(1, 0, 0)) : vec3(1, 0, 0);
    vec3 B = gDinding > .5 ? vec3(0, 1, 0) : vec3(0, 0, -1);
    N = normalize(N + (T * gNt.x + B * gNt.y) * kuat);
    normal = normalize((viewMatrix * vec4(N, 0.)).xyz);
}`,
        fEnd: /* glsl */ `
if (gAir > 0.) {
    float d = distance(cameraPosition, vWPos);
    float angin = smoothstep(.35, .8, fbm3(vWPos.xz * .07 + uTime * .03));
    vec2 s = riak(vWPos.xz * 1.6, mix(.035, .15, angin)) * mix(1., .55, smoothstep(10., 80., d));
    vec3 dasar = gl_FragColor.rgb * .55;
    vec3 c = airWarna(vWPos, s, dasar, .16, mix(.03, .22, angin) + .05);
    //air di sela padi menggelap dan memantulkan hijau daun
    c = mix(c, c * vec3(.42, .5, .36), gPadi * .85);
    c += kilau(vWPos, s, 1.) * (1. - gPadi * .7);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, c, smoothstep(0., .07, gAir));
}`,
    })
    return { mat, uniforms }
}
