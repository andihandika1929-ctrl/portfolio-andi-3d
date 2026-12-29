import { Color, MeshStandardMaterial, ShaderChunk, Vector3, Vector4, type IUniform, type Texture } from 'three'
import { patch, type Slots } from '../../fx/patch'
import data from './data.json'

//cahaya kamar sudah dihitung di Blender untuk 4 sumber: lampu, layar monitor, malam (jendela), fajar (jendela)
//di sini keempatnya dicampur, jadi lampu bisa diredupkan & fajar datang pelan-pelan tanpa menghitung ulang
export const L = {
    uKuat: { value: new Vector4(1, 1, 1, 0) },
    uTint: { value: [new Color(1, 0.68, 0.36), new Color(0.6, 0.8, 1), new Color(1, 1, 1), new Color(1, 1, 1)] },
    uProbe: { value: new Vector3(-0.2, 1.35, 1.95) },
    uKotakLo: { value: new Vector3(data.ruang.xl, 0, 0) },
    uKotakHi: { value: new Vector3(data.ruang.xr + 0.06, data.ruang.h, data.ruang.zf) },
    uSpek: { value: 1 },
}

const [bx, by, bz] = data.letak.bohlam, [sx, sy, sz] = data.letak.layar
const v3 = (x: number, y: number, z: number) => `vec3(${x.toFixed(4)}, ${y.toFixed(4)}, ${z.toFixed(4)})`

const HEAD = /* glsl */ `
uniform vec4 uKuat; uniform vec3 uTint[4]; uniform vec3 uProbe; uniform vec3 uKotakLo; uniform vec3 uKotakHi; uniform float uSpek;
#ifdef PETA
uniform sampler2D tL0; uniform sampler2D tL1; uniform sampler2D tL2; uniform sampler2D tL3;
varying vec2 vLm;
#else
varying vec4 vLampu;
#endif
//arah datang cahaya tiap lapis: supaya serat kayu & lekuk tetap bereaksi terhadap cahaya yang sudah dihitung
float lekuk(vec3 src, vec3 n, vec3 ng) {
    vec3 d = normalize(src - vWPos);
    return clamp((max(dot(n, d), 0.) + .22) / (max(dot(ng, d), 0.) + .22), 0., 2.);
}
vec3 cahayaKamar(vec3 n, vec3 ng) {
    vec3 a, b, c, d;
#ifdef PETA
    const vec3 G = vec3(2.4);
    a = pow(texture2D(tL0, vLm).rgb, G) * ${data.peta[0].toFixed(4)};
    b = pow(texture2D(tL1, vLm).rgb, G) * ${data.peta[1].toFixed(4)};
    c = pow(texture2D(tL2, vLm).rgb, G) * ${data.peta[2].toFixed(4)};
    d = pow(texture2D(tL3, vLm).rgb, G) * ${data.peta[3].toFixed(4)};
#else
    vec4 q = clamp(vLampu, 0., 2.);
    a = vec3(q.x); b = vec3(q.y); c = q.z * vec3(.66, .93, 1.75); d = q.w * vec3(1.12, .96, .82);
#endif
    a *= uTint[0] * uKuat.x * lekuk(${v3(bx, by, bz)}, n, ng);
    b *= uTint[1] * uKuat.y * lekuk(${v3(sx, sy, sz)}, n, ng);
    c *= uTint[2] * uKuat.z * lekuk(vec3(2.1, 1.7, 1.65), n, ng);
    d *= uTint[3] * uKuat.w * lekuk(vec3(2.1, 1.7, 1.65), n, ng);
    return a + b + c + d;
}
//pantulan disesuaikan dengan ukuran ruangan, supaya jendela terpantul di tempat yang benar
vec3 kotak(vec3 r) {
    vec3 m = max((uKotakHi - vWPos) / r, (uKotakLo - vWPos) / r);
    return vWPos + r * min(min(m.x, m.y), m.z) - uProbe;
}
`

const ENV = ShaderChunk.envmap_physical_pars_fragment.replace(
    'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
    'reflectVec = normalize(kotak(transformDirectionByInverseViewMatrix( reflectVec, viewMatrix )));',
)
if (ENV === ShaderChunk.envmap_physical_pars_fragment) console.warn('kamar: potongan pantulan three berubah')

//tekstur kita: xy = arah permukaan, b = kekasaran
const KASAR = /* glsl */ `
float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
roughnessFactor *= texture2D(roughnessMap, vRoughnessMapUv).b;
#endif`
const LEKUK = /* glsl */ `
#ifdef USE_NORMALMAP_TANGENTSPACE
{
    vec3 mapN = vec3(texture2D(normalMap, vNormalMapUv).xy * 2. - 1., 0.);
    mapN.z = sqrt(max(1. - dot(mapN.xy, mapN.xy), 0.));
    mapN.xy *= normalScale;
    normal = normalize(tbn * mapN);
}
#endif`

export type RoomMat = Partial<Slots> & { peta?: Texture[]; sendiri?: boolean }

//peta = cahaya dari gambar (permukaan besar), tanpa peta = cahaya per titik (benda kecil)
//sendiri = material dari berkas glb (tekstur normal & kekasaran bentuk standar)
export function roomMaterial(m: MeshStandardMaterial, key: string, o: RoomMat = {}) {
    const { peta, sendiri, ...x } = o
    const uniforms: Record<string, IUniform> = { ...L, ...x.uniforms }
    if (peta) peta.forEach((t, i) => (uniforms['tL' + i] = { value: t }))
    return patch(m, {
        fog: false,
        ...x,
        key: `kamar-${peta ? 'p' : 't'}-${sendiri ? 's' : 'k'}-${key}`,
        defines: { ...(peta ? { PETA: '' } : {}), ...x.defines },
        uniforms,
        vHead: (peta ? 'attribute vec2 lm; varying vec2 vLm;' : 'attribute vec4 _lampu; varying vec4 vLampu;') + (x.vHead ?? ''),
        vEnd: (peta ? 'vLm = lm;' : `vLampu = pow(_lampu, vec4(2.4)) * vec4(${data.titik.map((v) => v.toFixed(4)).join(', ')});`) + (x.vEnd ?? ''),
        fHead: HEAD + (x.fHead ?? ''),
        fEdit: (f) => {
            f = f.replace('#include <envmap_physical_pars_fragment>', ENV)
            if (!sendiri) f = f.replace('#include <roughnessmap_fragment>', KASAR).replace('#include <normal_fragment_maps>', LEKUK)
            f = f.replace(
                '#include <lights_fragment_maps>',
                /* glsl */ `#include <lights_fragment_maps>
{
    vec3 nW = normalize((vec4(normal, 0.) * viewMatrix).xyz), gW = normalize((vec4(nonPerturbedNormal, 0.) * viewMatrix).xyz);
    vec3 E = cahayaKamar(nW, gW);
    iblIrradiance = vec3(0.);
    irradiance += E;
    //pojok yang gelap tidak ikut memantulkan seisi ruangan
    radiance *= uSpek * clamp(dot(E, vec3(.3, .5, .2)) * 7. + .12, 0., 1.);
}`,
            )
            return x.fEdit ? x.fEdit(f) : f
        },
    })
}
