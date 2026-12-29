import { N8AOPostPass } from 'n8ao'
import { MipmapBlurPass } from 'postprocessing'
import {
    Color,
    DepthTexture,
    FloatType,
    HalfFloatType,
    LinearFilter,
    Mesh,
    NoBlending,
    OrthographicCamera,
    PlaneGeometry,
    RGBAFormat,
    RGBFormat,
    Scene,
    ShaderMaterial,
    UnsignedInt101111Type,
    UnsignedIntType,
    Vector2,
    Vector3,
    WebGLRenderTarget,
    type IUniform,
    type PerspectiveCamera,
    type Texture,
    type WebGLRenderer,
} from 'three'
import { reducedMotion } from '../engine/gerak'
import { quality } from '../engine/quality'
import { createLook, type Look } from '../engine/StageSet'

//jalur gambar. ada dua ukuran:
//"dalam"  = adegan digambar di sini. di kartu grafis kuat lebih besar dari layar, lalu dirapatkan supaya tajam.
//           di perangkat lain hanya sebagian kanvasnya yang dipakai, jadi ukurannya bisa berubah tanpa tersendat
//"kanvas" = piksel layar yang sebenarnya. semua efek akhir dikerjakan satu kali di ukuran ini

const VS = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`
const LUM = 'vec3(.2126, .7152, .0722)'

const bahan = (fragmentShader: string, uniforms: Record<string, IUniform>) =>
    new ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false })

//bagian kanvas adegan yang sedang dipakai (0..1), dan batasnya supaya sisa gambar lama tidak ikut terbaca
const bagian = { uBagian: { value: new Vector2(1, 1) }, uBatas: { value: new Vector2(1, 1) } }
const BAGIAN = /* glsl */ `
uniform vec2 uBagian; uniform vec2 uBatas;
vec2 isi(vec2 uv) { return min(uv * uBagian, uBatas); }
`

//selembar penuh layar, dipakai bergantian oleh semua efek
class Lembar {
    private quad = new Mesh(new PlaneGeometry(2, 2))
    private scene = new Scene()
    private cam = new OrthographicCamera()

    constructor(private gl: WebGLRenderer) {
        this.quad.frustumCulled = false
        this.scene.add(this.quad)
    }

    gambar(m: ShaderMaterial, ke: WebGLRenderTarget | null) {
        this.quad.material = m
        this.gl.setRenderTarget(ke)
        this.gl.render(this.scene, this.cam)
    }
}

const kecil = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false })

//berkas cahaya: langit terang diburamkan memanjang dari arah matahari, terhalang benda di depannya
class Rays {
    readonly out = kecil()
    private tmp = kecil()
    private mask = bahan(
        /* glsl */ `
${BAGIAN}
uniform sampler2D tIn; uniform sampler2D tDepth; uniform vec2 uSun; uniform float uAspect; varying vec2 vUv;
void main() {
    float d = texture2D(tDepth, isi(vUv)).r;
    vec3 c = min(texture2D(tIn, isi(vUv)).rgb, vec3(6.));
    float l = dot(c, vec3(.3, .55, .15));
    vec2 q = (vUv - uSun) * vec2(uAspect, 1.);
    float dekat = exp(-dot(q, q) * 5.);
    gl_FragColor = vec4(c * smoothstep(.55, 1.8, l) * step(.99999, d) * dekat, 1.);
}`,
        { ...bagian, tIn: { value: null }, tDepth: { value: null }, uSun: { value: new Vector2() }, uAspect: { value: 1 } },
    )
    private blur = bahan(
        /* glsl */ `
uniform sampler2D tIn; uniform vec2 uSun; uniform float uLen; varying vec2 vUv;
void main() {
    vec2 dir = (uSun - vUv) * uLen / 12.;
    vec2 uv = vUv; vec3 s = vec3(0.); float w = 1., tw = 0.;
    for (int i = 0; i < 12; i++) { s += texture2D(tIn, uv).rgb * w; tw += w; w *= .93; uv += dir; }
    gl_FragColor = vec4(s / tw, 1.);
}`,
        { tIn: { value: null }, uSun: { value: new Vector2() }, uLen: { value: 0.3 } },
    )

    setSize(w: number, h: number) {
        for (const t of [this.out, this.tmp]) t.setSize(Math.max(4, w >> 2), Math.max(4, h >> 2))
        this.mask.uniforms.uAspect.value = w / Math.max(1, h)
    }

    render(lembar: Lembar, input: Texture, depth: Texture | null, sun: Vector2) {
        const { mask, blur, out, tmp } = this
        mask.uniforms.tIn.value = input
        mask.uniforms.tDepth.value = depth
        mask.uniforms.uSun.value.copy(sun)
        blur.uniforms.uSun.value.copy(sun)
        lembar.gambar(mask, tmp)
        const sapu = (dari: WebGLRenderTarget, ke: WebGLRenderTarget, panjang: number) => {
            blur.uniforms.tIn.value = dari.texture
            blur.uniforms.uLen.value = panjang
            lembar.gambar(blur, ke)
        }
        sapu(tmp, out, 0.22)
        sapu(out, tmp, 0.8)
        sapu(tmp, out, 0.12)
    }

    dispose() {
        this.out.dispose()
        this.tmp.dispose()
    }
}

//pendar: bagian yang sangat terang dikumpulkan di gambar kecil lalu dilebarkan
class Pendar {
    private terang = kecil()
    private lebar = new MipmapBlurPass()
    readonly saring = bahan(
        /* glsl */ `
${BAGIAN}
uniform sampler2D tIn; uniform vec2 uGeser; uniform float uMulai; varying vec2 vUv;
void main() {
    //satu titik yang terlalu terang tidak boleh melebar menjadi kilatan
    vec3 s = vec3(0.); float w = 0.;
    for (int i = 0; i < 4; i++) {
        vec2 o = vec2(i == 0 || i == 2 ? -1. : 1., i < 2 ? -1. : 1.);
        vec3 c = clamp(texture2D(tIn, isi(vUv + o * uGeser)).rgb, 0., 64.);
        float k = 1. / (1. + .35 * dot(c, ${LUM}));
        s += c * k; w += k;
    }
    s /= w;
    gl_FragColor = vec4(s * smoothstep(uMulai, uMulai + .4, dot(s, ${LUM})), 1.);
}`,
        { ...bagian, tIn: { value: null }, uGeser: { value: new Vector2() }, uMulai: { value: 1 } },
    )

    constructor(private gl: WebGLRenderer) {
        this.lebar.levels = quality.small ? 5 : 6
        this.lebar.radius = 0.78
        this.lebar.initialize(gl, false, HalfFloatType)
    }

    get texture() {
        return this.lebar.texture
    }

    setSize(w: number, h: number) {
        const x = Math.max(4, w >> 1), y = Math.max(4, h >> 1)
        this.terang.setSize(x, y)
        this.lebar.setSize(x, y)
        this.saring.uniforms.uGeser.value.set(0.25 / x, 0.25 / y)
    }

    render(lembar: Lembar, input: Texture) {
        this.saring.uniforms.tIn.value = input
        lembar.gambar(this.saring, this.terang)
        this.lebar.render(this.gl, this.terang, null as unknown as WebGLRenderTarget)
    }

    dispose() {
        this.terang.dispose()
        this.lebar.dispose()
    }
}

//tahap akhir seperti di laboratorium film: dirapatkan & dipertajam, pencahayaan, tone mapping, warna, vinyet, butiran, tutupan
const AKHIR = /* glsl */ `
${BAGIAN}
uniform sampler2D tIn; uniform sampler2D tPendar; uniform sampler2D tRays; uniform sampler2D tUdara; uniform float uUdara;
uniform vec2 uKanvas; uniform vec2 uDalam; uniform float uTajam;
uniform float uPendar; uniform float uRays; uniform float uExposure; uniform float uContrast; uniform float uSaturation;
uniform vec3 uShadows; uniform vec3 uHighlights; uniform float uVignette; uniform float uGrain; uniform float uNetral;
uniform float uFade; uniform vec3 uFadeColor; uniform float uSeed; uniform float uGelap[5];
varying vec2 vUv;

//cahaya sangat terang ditekan ke 0..1 selama dicampur, supaya tepinya tetap halus
vec3 tekan(vec3 c) { return c / (1. + max(dot(c, ${LUM}), 0.) * uExposure); }
vec3 lepas(vec3 c) { return c / max(1. - dot(c, ${LUM}) * uExposure, 1e-3); }
vec3 baca(vec2 uv) { return tekan(max(texture2D(tIn, isi(uv)).rgb, 0.)); }
//terang menurut mata
float rasa(vec3 c) { return sqrt(max(dot(c, ${LUM}) * uExposure, 0.)); }

vec3 ambil(vec2 uv, float skala) {
    if (skala > 1.08) {
        //dari gambar yang lebih besar: rata-rata empat titik di dalam satu piksel layar
        vec2 o = .25 / uKanvas;
        return (baca(uv - o) + baca(uv + o) + baca(uv + vec2(o.x, -o.y)) + baca(uv + vec2(-o.x, o.y))) * .25;
    }
    if (skala > .98) return baca(uv);
    //dari gambar yang lebih kecil: kurva catmull-rom, jauh lebih tajam dari pembesaran biasa
    vec2 p = uv * uDalam, c = floor(p - .5) + .5, f = p - c;
    vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (1.5 * f - 2.5), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (.5 * f - .5);
    vec2 w = w1 + w2, a = (c - 1.) / uDalam, b = (c + w2 / w) / uDalam, d = (c + 2.) / uDalam;
    float n1 = w.x * w0.y, n2 = w0.x * w.y, n3 = w.x * w.y, n4 = w3.x * w.y, n5 = w.x * w3.y;
    vec3 s = baca(vec2(b.x, a.y)) * n1 + baca(vec2(a.x, b.y)) * n2 + baca(b) * n3 + baca(vec2(d.x, b.y)) * n4 + baca(vec2(b.x, d.y)) * n5;
    return max(s / (n1 + n2 + n3 + n4 + n5), 0.);
}

//penajam: beda terang dengan tetangganya dibesarkan, tapi tidak pernah sampai melewati batas (tidak ada garis tepi putih)
vec3 jernih(vec2 uv) {
    float skala = uDalam.x / uKanvas.x;
    vec3 c = ambil(uv, skala);
    vec2 o = max(1., 1. / skala) / uKanvas;
    float e = rasa(c), a = rasa(baca(uv + vec2(0., o.y))), b = rasa(baca(uv - vec2(0., o.y))), d = rasa(baca(uv + vec2(o.x, 0.))), f = rasa(baca(uv - vec2(o.x, 0.)));
    float mn = min(min(a, b), min(d, f)), mx = max(max(a, b), max(d, f));
    float k = max(-.1875, min(max(-mn / (4. * mx + 1e-3), (1. - mx) / (4. * mn - 4.001)), 0.)) * uTajam;
    float h = clamp((k * (a + b + d + f) + e) / (4. * k + 1.), 0., .998);
    return lepas(c * clamp((h * h + 1e-4) / (e * e + 1e-4), .5, 2.));
}

//kurva aces (hill): kontras & gulungan cahaya khas film
vec3 lengkung(vec3 c) { return (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); }
vec3 aces(vec3 c) {
    const mat3 A = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
    const mat3 B = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
    return clamp(B * lengkung(A * c), 0., 1.);
}
float acak(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
void main() {
    vec2 uv = vUv;
    vec3 c = jernih(uv) + texture2D(tPendar, uv).rgb * uPendar;
    if (uRays > .001) c += texture2D(tRays, uv).rgb * uRays;
    if (uUdara > .5) c += texture2D(tUdara, uv).rgb;
    c *= uExposure;
    vec3 polos = c;
    //campuran dua kurva: per warna (kaya) + per terang (menjaga jingga tetap jingga, tidak menguning)
    float l0 = max(dot(c, ${LUM}), 1e-4);
    vec3 jaga = c * (aces(vec3(l0)).g / l0);
    jaga = mix(jaga, vec3(dot(jaga, ${LUM})), smoothstep(.75, 1.6, max(jaga.r, max(jaga.g, jaga.b))) * .75);
    c = mix(aces(c), min(jaga, vec3(1.)), .55);
    //warna diatur di ruang gamma supaya terasa seperti di editor foto
    vec3 g = pow(c, vec3(1. / 2.2));
    float l = dot(g, ${LUM});
    g = mix(vec3(l), g, uSaturation);
    g = (g - .5) * uContrast + .5;
    g += uShadows * (1. - l) * (1. - l);
    g *= mix(vec3(1.), uHighlights, smoothstep(.2, 1., l));
    //di depan gambar aplikasi di HP: hanya lengkungnya yang dipakai, itu bisa dibalik tepat oleh asli() di uniforms.ts
    g = mix(g, pow(clamp(lengkung(polos), 0., 1.), vec3(1. / 2.2)), uNetral);
    //gelap lembut di belakang tulisan. dikalikan (bukan ditimpa), jadi warna langit tidak menjadi keruh
    vec3 ge = smoothstep(vec3(0.), vec3(1.), vec3(uGelap[3] - uv.x, uv.x - uGelap[3], uGelap[3] - uv.y) / uGelap[4]);
    float gl = min(dot(pow(ge, vec3(.8)), vec3(uGelap[0], uGelap[1], uGelap[2])), 1.);
    g = mix(g, vec3(l) * vec3(.86, .97, 1.2), gl * .4);
    g = g * (1. - gl * .88) + vec3(.008, .018, .04) * gl;
    vec2 q = uv - .5;
    float v = smoothstep(.85, .2, length(q * vec2(1.05, 1.2)));
    g *= mix(1., v, uVignette);
    g = mix(g, uFadeColor, uFade);
    //butiran sangat halus, gunanya mencegah garis-garis di gradasi langit
    float n = acak(gl_FragCoord.xy + uSeed) + acak(gl_FragCoord.yx * 1.37 - uSeed) - 1.;
    g += n * uGrain * (.35 + .65 * (1. - l));
    gl_FragColor = vec4(pow(max(g, 0.), vec3(2.2)), 1.);
    #include <colorspace_fragment>
}`

const v = new Vector3()

export class Post {
    gelap = [0, 0, 0, 0.5, 0.5]
    private lembar: Lembar
    private adegan: WebGLRenderTarget
    private ao: (N8AOPostPass & { outputTargetInternal: WebGLRenderTarget; autoDetectTransparency: boolean }) | null = null
    private buang = new WebGLRenderTarget(1, 1, { depthBuffer: false }) //hasil ao dibaca langsung, salinannya tidak dipakai
    private pendar: Pendar
    private rays = quality.rays ? new Rays() : null
    private udara = kecil()
    private sun = new Vector2(0.5, 0.5)
    private akhir: ShaderMaterial
    private frame = 0
    private diam = reducedMotion()

    constructor(
        private gl: WebGLRenderer,
        private camera: PerspectiveCamera,
    ) {
        gl.autoClear = false
        this.lembar = new Lembar(gl)
        this.adegan = this.buatAdegan()
        if (quality.ao) {
            this.ao = new N8AOPostPass(new Scene(), camera, 4, 4) as NonNullable<Post['ao']>
            this.ao.autoDetectTransparency = false //benda tembus pandang tidak perlu digambar ulang, bedanya tidak terlihat
            Object.assign(this.ao.configuration, { gammaCorrection: false, halfRes: true, aoSamples: 12, denoiseSamples: 4, denoiseRadius: 8, distanceFalloff: 0.6 })
            this.ao.setDepthTexture(this.adegan.depthTexture!)
        }
        this.pendar = new Pendar(gl)
        const u = (value: unknown) => ({ value })
        this.akhir = bahan(AKHIR, {
            ...bagian,
            tIn: u(null), tPendar: u(this.pendar.texture), tRays: u(this.rays?.out.texture ?? null), tUdara: u(this.udara.texture), uUdara: u(0),
            uKanvas: u(new Vector2(1, 1)), uDalam: u(new Vector2(1, 1)), uTajam: u(quality.tajam),
            uPendar: u(0), uRays: u(0), uExposure: u(1), uContrast: u(1), uSaturation: u(1),
            uShadows: u(new Color(0, 0, 0)), uHighlights: u(new Color(1, 1, 1)), uVignette: u(0), uGrain: u(0), uNetral: u(0),
            uFade: u(0), uFadeColor: u(new Color(0, 0, 0)), uSeed: u(0), uGelap: u(this.gelap),
        })
    }

    //kanvas adegan. selain di kartu grafis kuat dipakai format ringkas (setengah ukuran memori, sama terangnya)
    private buatAdegan() {
        const ctx = this.gl.getContext() as WebGL2RenderingContext
        const ringkas = quality.tier !== 'tinggi' && this.gl.extensions.has('EXT_color_buffer_float')
        const bisa = ctx.getInternalformatParameter(ctx.RENDERBUFFER, ringkas ? ctx.R11F_G11F_B10F : ctx.RGBA16F, ctx.SAMPLES) as Int32Array | null
        const t = new WebGLRenderTarget(4, 4, {
            type: ringkas ? UnsignedInt101111Type : HalfFloatType,
            format: ringkas ? RGBFormat : RGBAFormat,
            minFilter: LinearFilter,
            magFilter: LinearFilter,
            samples: Math.min(quality.msaa, bisa?.length ? Math.max(...bisa) : 0),
            resolveDepthBuffer: quality.ao || quality.rays,
        })
        //kedalaman hanya dibutuhkan bayangan sudut & berkas cahaya
        if (quality.ao || quality.rays) t.depthTexture = new DepthTexture(4, 4, quality.ao ? FloatType : UnsignedIntType)
        return t
    }

    //ukuran layar (piksel)
    setSize(w: number, h: number) {
        this.akhir.uniforms.uKanvas.value.set(w, h)
        this.pendar.setSize(w, h)
        this.rays?.setSize(w, h)
        this.udara.setSize(Math.max(4, Math.round(w / 3)), Math.max(4, Math.round(h / 3)))
    }

    //ukuran gambar adegan (piksel) di dalam kanvas sebesar W x H
    setDalam(w: number, h: number, W: number, H: number) {
        const t = this.adegan
        if (t.width !== W || t.height !== H) {
            t.setSize(W, H)
            this.ao?.setSize(W, H)
        }
        //tanpa gunting (scissor): di windows justru lebih lambat
        t.viewport.set(0, 0, w, h)
        bagian.uBagian.value.set(w / W, h / H)
        bagian.uBatas.value.set((w - 0.5) / W, (h - 0.5) / H)
        this.akhir.uniforms.uDalam.value.set(w, h)
    }

    render(scene: Scene, look: Look, sunDir: Vector3, udara: ShaderMaterial | null = null) {
        const { gl, camera, ao, rays, lembar } = this, u = this.akhir.uniforms
        gl.setRenderTarget(this.adegan)
        gl.clear()
        gl.render(scene, camera)
        let gambar = this.adegan.texture
        if (ao && look.ao > 0.01) {
            ao.scene = scene
            ao.configuration.intensity = look.ao
            ao.configuration.aoRadius = look.aoRadius
            ao.render(gl, this.adegan, this.buang)
            gambar = ao.outputTargetInternal.texture
        }
        this.pendar.saring.uniforms.uMulai.value = look.bloomFrom
        this.pendar.render(lembar, gambar)
        //posisi matahari di layar, berkas cahaya hanya kalau matahari di depan kamera
        v.copy(sunDir).multiplyScalar(1000).add(camera.position).project(camera)
        this.sun.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5)
        const kuat = rays ? look.rays * Math.max(0, Math.min(1, (sunDir.dot(camera.getWorldDirection(v)) - 0.35) * 2.5)) : 0
        if (rays && kuat > 0.001) rays.render(lembar, gambar, this.adegan.depthTexture, this.sun)
        if (udara) lembar.gambar(udara, this.udara)

        if (!this.diam) this.frame++
        u.tIn.value = gambar
        u.uRays.value = kuat
        u.uUdara.value = udara ? 1 : 0
        u.uPendar.value = look.bloom
        u.uExposure.value = look.exposure
        u.uContrast.value = look.contrast
        u.uSaturation.value = look.saturation
        u.uShadows.value.copy(look.shadows)
        u.uHighlights.value.copy(look.highlights)
        u.uVignette.value = look.vignette
        u.uGrain.value = look.grain
        u.uNetral.value = look.netral
        u.uFade.value = look.fade
        u.uFadeColor.value.copy(look.fadeColor)
        u.uSeed.value = (this.frame % 97) * 7.31
        u.uGelap.value = this.gelap
        lembar.gambar(this.akhir, null)
    }

    //semua lintasan dijalankan sekali (untuk susun(), supaya shader-nya siap)
    coba() {
        this.render(new Scene(), createLook({ rays: 1 }), this.camera.getWorldDirection(new Vector3()))
    }

    cobaUdara(m: ShaderMaterial) {
        this.lembar.gambar(m, this.udara)
        this.gl.setRenderTarget(null)
    }

    //berkas cahaya baru dipakai di dunia pertama: digambar sekali di latar supaya tidak tersendat saat dimasuki
    hangatkan() {
        this.rays?.render(this.lembar, this.adegan.texture, this.adegan.depthTexture, this.sun)
        this.gl.setRenderTarget(null)
    }

    dispose() {
        this.adegan.dispose()
        this.buang.dispose()
        this.ao?.dispose()
        this.pendar.dispose()
        this.rays?.dispose()
        this.udara.dispose()
        this.akhir.dispose()
    }
}
