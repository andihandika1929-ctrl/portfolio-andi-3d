import { DoubleSide, MeshDepthMaterial, ShaderChunk, type IUniform, type Material, type Mesh, type WebGLProgramParametersWithUniforms } from 'three'
import { GLSL_COMMON, shared } from './uniforms'

//menyisipkan potongan glsl ke material bawaan three (tetap dapat cahaya, bayangan, dan pantulan pbr)
export type Slots = {
    key: string //pembeda program shader
    uniforms?: Record<string, IUniform>
    defines?: Record<string, string>
    vHead?: string
    vNormal?: string //boleh mengubah objectNormal
    vPos?: string //boleh mengubah transformed
    vEnd?: string //setelah vWPos dihitung
    fHead?: string
    fColor?: string //boleh mengubah diffuseColor
    fRough?: string //boleh mengubah roughnessFactor / metalnessFactor
    fNormal?: string //boleh mengubah normal (ruang kamera)
    fEmissive?: string //boleh mengubah totalEmissiveRadiance
    fLight?: string //setelah cahaya dihitung: reflectedLight
    fEnd?: string //boleh mengubah gl_FragColor sebelum kabut
    fEdit?: (src: string) => string //ubah seluruh naskah fragment (paling akhir)
    fog?: boolean //default ya
}

const V_WPOS = /* glsl */ `
vec4 wp4 = vec4(transformed, 1.);
#ifdef USE_INSTANCING
wp4 = instanceMatrix * wp4;
#endif
vWPos = (modelMatrix * wp4).xyz;
`

//warna per titik dijepit: di segitiga yang sangat tipis nilainya bisa meleset jauh dan jadi kilatan putih
const WARNA = ShaderChunk.color_fragment.replaceAll('vColor', 'clamp(vColor, 0., 2.)')

const put = (src: string, chunk: string, add: string, before = false) => {
    const tag = `#include <${chunk}>`
    if (!src.includes(tag)) return src
    return src.replace(tag, before ? `${add}\n${tag}` : `${tag}\n${add}`)
}

function inject(sh: WebGLProgramParametersWithUniforms, s: Slots) {
    Object.assign(sh.uniforms, shared(), s.uniforms)
    let v = sh.vertexShader
    v = `varying vec3 vWPos;\n${GLSL_COMMON}\n${s.vHead ?? ''}\n${v}`
    if (s.vNormal) v = put(v, 'beginnormal_vertex', s.vNormal)
    if (s.vPos) v = put(v, 'begin_vertex', s.vPos)
    v = put(v, 'project_vertex', V_WPOS + (s.vEnd ?? ''))
    sh.vertexShader = v

    let f = sh.fragmentShader
    f = put(f, 'common', `varying vec3 vWPos;\n${GLSL_COMMON}\n${s.fHead ?? ''}`)
    if (s.fColor) f = put(f, 'color_fragment', s.fColor)
    if (s.fRough) f = put(f, 'metalnessmap_fragment', s.fRough)
    if (s.fNormal) f = put(f, 'normal_fragment_maps', s.fNormal)
    if (s.fEmissive) f = put(f, 'emissivemap_fragment', s.fEmissive)
    if (s.fLight) f = put(f, 'aomap_fragment', s.fLight)
    const end = (s.fEnd ?? '') + (s.fog === false ? '' : '\ngl_FragColor.rgb = applyFog(gl_FragColor.rgb, cameraPosition, vWPos);\n')
    f = put(f, 'opaque_fragment', end).replace('#include <color_fragment>', WARNA)
    sh.fragmentShader = s.fEdit ? s.fEdit(f) : f
}

export function patch<T extends Material>(mat: T, slots: Slots): T {
    ;(mat as Material & { fog?: boolean }).fog = false
    if (slots.defines) mat.defines = { ...(mat.defines ?? {}), ...slots.defines }
    mat.onBeforeCompile = (sh) => inject(sh, slots)
    mat.customProgramCacheKey = () => slots.key + (slots.fog === false ? '-nofog' : '')
    return mat
}

//bayangan harus ikut bergerak dengan bentuk yang diubah di vertex shader
export function patchShadow(mesh: Mesh, slots: Slots) {
    const d = new MeshDepthMaterial({ side: DoubleSide })
    d.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, shared(), slots.uniforms)
        let v = `${GLSL_COMMON}\n${slots.vHead ?? ''}\n${sh.vertexShader}`
        v = put(v, 'begin_vertex', slots.vPos ?? '')
        sh.vertexShader = v
    }
    d.customProgramCacheKey = () => slots.key + '-shadow'
    mesh.customDepthMaterial = d
}
