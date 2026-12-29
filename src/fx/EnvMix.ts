import { BackSide, BoxGeometry, CubeCamera, DataTexture, EquirectangularReflectionMapping, LinearFilter, LinearSRGBColorSpace, Mesh, NoBlending, PMREMGenerator, ShaderMaterial, type PixelFormat, type WebGLCubeRenderTarget, type WebGLRenderer } from 'three'

//geser peta cahaya supaya matahari di foto (u 0..1) berada di arah dunia tertentu (derajat, + = kanan dari -z)
export function aimEnv(t: DataTexture, u: number, az: number) {
    const a = (az * Math.PI) / 180
    const geser = 0.5 + Math.atan2(-Math.cos(a), Math.sin(a)) / (Math.PI * 2) - u
    const { width: w, height: h } = t.image
    const src = t.image.data as unknown as Uint16Array, n = src.length / (w * h), out = new Uint16Array(src.length)
    const k = ((Math.round(geser * w) % w) + w) % w
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * n, j = (y * w + ((x + k) % w)) * n
            for (let c = 0; c < n; c++) out[j + c] = src[i + c]
        }
    const r = new DataTexture(out, w, h, t.format as PixelFormat, t.type)
    r.flipY = t.flipY
    r.colorSpace = LinearSRGBColorSpace
    r.minFilter = r.magFilter = LinearFilter
    r.mapping = EquirectangularReflectionMapping
    r.needsUpdate = true
    return r
}

//dua cahaya lingkungan (misalnya subuh & pagi) dicampur halus. hasil pmrem berupa kubus bertingkat:
//tiap tingkat = tingkat kekasaran, jadi keenam sisinya dicampur per tingkat
export class EnvMix {
    readonly target: WebGLCubeRenderTarget
    private box: Mesh<BoxGeometry, ShaderMaterial>
    private cam: CubeCamera
    private levels: number
    private last = -1

    //a & b: foto panorama, atau hasil pmrem yang sudah jadi (kamar memotret dirinya sendiri)
    constructor(private gl: WebGLRenderer, a: DataTexture | WebGLCubeRenderTarget, b: DataTexture | WebGLCubeRenderTarget, wadah?: WebGLCubeRenderTarget) {
        const pm = new PMREMGenerator(gl)
        const jadi = (t: DataTexture | WebGLCubeRenderTarget) => ((t as DataTexture).isDataTexture ? pm.fromEquirectangular(t as DataTexture) : (t as WebGLCubeRenderTarget))
        const A = jadi(a), B = jadi(b)
        this.target = wadah ?? pm.fromEquirectangular(a as DataTexture) //wadah dengan bentuk yang sama persis
        pm.dispose()
        this.levels = this.target.texture.mipmaps?.length ?? 1
        this.cam = new CubeCamera(1, 10, this.target)
        this.box = new Mesh(
            new BoxGeometry(5, 5, 5),
            new ShaderMaterial({
                side: BackSide,
                blending: NoBlending,
                depthTest: false,
                depthWrite: false,
                uniforms: { tA: { value: A.texture }, tB: { value: B.texture }, uK: { value: 0 }, uLod: { value: 0 } },
                vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
                fragmentShader: 'uniform samplerCube tA; uniform samplerCube tB; uniform float uK; uniform float uLod; varying vec3 vD; void main() { gl_FragColor = mix(textureLod(tA, vD, uLod), textureLod(tB, vD, uLod), uK); }',
            }),
        )
        this.set(0)
    }

    set(k: number) {
        //perubahan sekecil ini tidak terlihat, tidak perlu digambar ulang
        if (k === this.last || (Math.abs(k - this.last) < 0.012 && k !== 0 && k !== 1)) return
        this.last = k
        const { gl, target, box, cam } = this
        const old = gl.getRenderTarget()
        box.material.uniforms.uK.value = k
        for (let i = 0; i < this.levels; i++) {
            box.material.uniforms.uLod.value = i
            cam.activeMipmapLevel = i
            const n = target.width >> i
            target.viewport.set(0, 0, n, n)
            cam.update(gl, box as never)
        }
        target.viewport.set(0, 0, target.width, target.height)
        gl.setRenderTarget(old)
    }
}
