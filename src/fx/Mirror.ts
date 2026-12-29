import { DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, PerspectiveCamera, Plane, Vector3, Vector4, WebGLRenderTarget, type Scene, type WebGLRenderer } from 'three'
import { quality } from '../engine/quality'

//pantulan bidang datar (air, lantai basah): scene digambar sekali lagi dari kamera yang dicerminkan
//benda di layer 1 (rumput, partikel, airnya sendiri) tidak ikut dipantulkan
export const NO_MIRROR = 1

const kosong = new DataTexture(new Uint8Array([60, 60, 70, 255]), 1, 1)
kosong.needsUpdate = true
const up = new Vector3(0, 1, 0)
const point = new Vector3()
const plane = new Plane()
const clip = new Vector4()
const q = new Vector4()

export class Mirror {
    readonly target: WebGLRenderTarget
    readonly uniforms = {
        tMirror: { value: null as unknown },
        uMirrorMat: { value: new Matrix4() },
    }
    private cam = new PerspectiveCamera()

    constructor(public height: number) {
        this.target = new WebGLRenderTarget(4, 4, {
            type: HalfFloatType,
            generateMipmaps: true,
            minFilter: LinearMipmapLinearFilter,
            magFilter: LinearFilter,
            depthBuffer: true,
        })
        this.uniforms.tMirror.value = this.target.texture
        this.cam.layers.set(0)
        this.cam.matrixAutoUpdate = false
    }

    setSize(w: number, h: number) {
        this.target.setSize(Math.max(4, Math.round(w * quality.mirror)), Math.max(4, Math.round(h * quality.mirror)))
    }

    render(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
        const c = this.cam
        const y = this.height
        //cerminkan posisi & arah kamera terhadap bidang y = height
        const e = camera.matrixWorld.elements
        c.position.set(camera.position.x, 2 * y - camera.position.y, camera.position.z)
        c.up.set(-e[4], e[5], -e[6])
        c.lookAt(c.position.x - e[8], c.position.y + e[9], c.position.z - e[10])
        c.updateMatrix()
        c.matrixWorld.copy(c.matrix)
        c.matrixWorldInverse.copy(c.matrixWorld).invert()
        c.near = camera.near
        c.far = camera.far
        c.projectionMatrix.copy(camera.projectionMatrix)

        const m = this.uniforms.uMirrorMat.value
        m.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        m.multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)

        //potong semua yang ada di bawah air (bidang dekat dimiringkan)
        plane.setFromNormalAndCoplanarPoint(up, point.set(0, y - 0.04, 0)).applyMatrix4(c.matrixWorldInverse)
        clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
        const p = c.projectionMatrix.elements
        q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14])
        clip.multiplyScalar(2 / clip.dot(q))
        p[2] = clip.x
        p[6] = clip.y
        p[10] = clip.z + 1
        p[14] = clip.w
        c.projectionMatrixInverse.copy(c.projectionMatrix).invert()

        const old = gl.getRenderTarget()
        const auto = gl.shadowMap.autoUpdate
        gl.shadowMap.autoUpdate = false
        //selama menggambar cermin, tekstur cermin tidak boleh dibaca
        this.uniforms.tMirror.value = kosong
        gl.setRenderTarget(this.target)
        gl.clear()
        gl.render(scene, c)
        gl.setRenderTarget(old)
        this.uniforms.tMirror.value = this.target.texture
        gl.shadowMap.autoUpdate = auto
    }

    dispose() {
        this.target.dispose()
    }
}

//glsl: warna pantulan di titik dunia wp, digeser sejauh d (riak), blur 0..1
//buram dibuat dari beberapa contoh memanjang ke atas-bawah, seperti pantulan di air sungguhan
export const GLSL_MIRROR = /* glsl */ `
uniform sampler2D tMirror;
uniform mat4 uMirrorMat;
vec3 mirrorAt(vec3 wp, vec2 d, float blur) {
    vec4 c = uMirrorMat * vec4(wp, 1.);
    vec2 uv = c.xy / c.w + d;
    vec3 s = textureLod(tMirror, clamp(uv, vec2(.002), vec2(.998)), 0.).rgb;
    if (blur >= .02) {
    s = vec3(0.);
    float w = 0., j = hash12(gl_FragCoord.xy) - .5;
    for (int i = 0; i < 7; i++) {
        float k = (float(i) - 3. + j) / 3.;
        float g = exp(-k * k * 1.6);
        vec2 q = uv + vec2(k * .22 * (fract(float(i) * .618) - .5), k) * blur * .11;
        s += textureLod(tMirror, clamp(q, vec2(.002), vec2(.998)), blur * 2.6).rgb * g;
        w += g;
    }
    s /= w;
    }
    return s;
}
`
