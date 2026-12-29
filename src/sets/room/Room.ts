import {
    AdditiveBlending,
    Box3,
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    Color,
    DirectionalLight,
    DoubleSide,
    FrontSide,
    Group,
    HalfFloatType,
    LinearFilter,
    LinearMipmapLinearFilter,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    NormalBlending,
    PMREMGenerator,
    PlaneGeometry,
    ShaderMaterial,
    Vector3,
    WebGLRenderTarget,
    type Object3D,
    type Texture,
    type WebGLCubeRenderTarget,
    type WebGLRenderer,
} from 'three'
import type { Loader } from '../../engine/assets'
import { toFloat } from '../../engine/geom'
import { bidik, lebarPandang, lens, type Bidang } from '../../engine/lens'
import { quality } from '../../engine/quality'
import { StageSet, type Frame, type Look } from '../../engine/StageSet'
import { susun } from '../../engine/susun'
import { Track, type Key, type Pose } from '../../engine/Track'
import { EnvMix } from '../../fx/EnvMix'
import { GLSL_COMMON, GLSL_TAJAM, shared, U } from '../../fx/uniforms'
import { naik, zona, type NamaZona } from '../../film/zona'
import { createBeam, createDust, createSteam } from './air'
import data from './data.json'
import { L, roomMaterial, type RoomMat } from './light'
import { createOutside } from './outside'
import { createPhotos, mapPhotos } from './photos'
import { createMonitor, createPhone } from './screens'

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const arah = (az: number, el: number, o = new Vector3()) => {
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180
    return o.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a))
}

const [SX, SY, SZ, SW, SH] = data.letak.layar
export const MONITOR = { x: SX, y: SY, z: SZ, w: SW, h: SH }

//bahan: tekstur (lihat scripts/dunia/tekstur.mjs), kekasaran, logam, warna
type Bahan = { tex?: string; r: number; m?: number; warna?: string; n?: number; dua?: boolean; nyala?: string; kuat?: number }
const BAHAN: Record<string, Bahan> = {
    dinding: { tex: 'plester', r: 0.92, n: 0.7 },
    parket: { tex: 'parket', r: 0.8, n: 0.8 },
    walnut: { tex: 'walnut', r: 0.82, n: 0.7 },
    oak: { tex: 'oak', r: 0.95, n: 0.8 },
    kulit: { tex: 'kulit', r: 0.95, n: 0.8 },
    karpet: { tex: 'karpet', r: 1, n: 1 },
    linen: { tex: 'linen', r: 1, n: 0.5, dua: true },
    cat: { r: 0.62 },
    logam: { r: 0.48 },
    plastik: { r: 0.42 },
    tuts: { r: 0.55 },
    keramik: { r: 0.16 },
    kopi: { r: 0.05 },
    kuningan: { r: 0.28, m: 1, warna: '#c79a52' },
    'kayu-hp': { r: 0.6 },
    kertas: { r: 0.75 },
    tanah: { r: 1 },
    benang: { r: 0.8 },
    rute: { r: 0.35, m: 0.6, warna: '#f0b45a', nyala: '#ff9d3c', kuat: 0.5 },
    mini: { r: 0.7 },
}

//bingkai di dinding, letaknya sama dengan scripts/dunia/bl/kamar.py
const PROFIL: Bidang = { x: -1.95, y: 1.6, z: 0, w: 0.52, h: 0.6 }
const SERTIFIKAT: Bidang = { x: -1.205, y: 1.6, z: 0, w: 0.81, h: 0.63 }
const BERDUA: Bidang = { x: -1.507, y: 1.6, z: 0, w: 1.42, h: 0.63 }
const PETA: Bidang = { x: -4.02, y: 1.56, z: 0, w: 1.44, h: 1.52 }
const POLAROID: Bidang = { x: -2.745, y: 1.904, z: 0, w: 1.02, h: 0.86 }

const WAKTU = { malam: 2 + 21 / 60, pagi: 5 + 52 / 60 } //jam weker di meja
//letak jam weker, sama dengan scripts/dunia/kamar-benda.mjs
const WEKER = { p: new Vector3(0.14, 0.75, 0.2), putar: (24 * Math.PI) / 180, s: 0.86 }
const HADAP = new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), WEKER.putar)
const KANAN = new Vector3(1, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), WEKER.putar)
const POROS = new Vector3(0, 0.063, 0.024).multiplyScalar(WEKER.s).applyAxisAngle(new Vector3(0, 1, 0), WEKER.putar).add(WEKER.p)
const putar = new Matrix4(), geser = new Matrix4(), geserAwal = new Vector3()

//arah jarum di berkas aslinya: ujung terjauh dari poros, dihitung searah jarum jam dari angka 12
function arahJarum(m: Mesh) {
    const a = m.geometry.getAttribute('position'), v = new Vector3()
    let jauh = 0, sudut = 0
    for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(m.matrix).sub(POROS)
        if (v.lengthSq() > jauh) {
            jauh = v.lengthSq()
            sudut = Math.atan2(v.dot(KANAN), v.y)
        }
    }
    return sudut
}

//sisi luar dinding jendela: tidak terlihat, hanya menahan cahaya supaya tidak bocor di sudut kamar
function tembokLuar() {
    const { xr, zf, h, jendela: [z0, z1, y0, y1] } = data.ruang, x = xr + 0.09, t = 0.05
    const P: number[] = []
    for (const [a, b, c, d] of [[-1, z0 - t, -1, h + 1], [z1 + t, zf + 1, -1, h + 1], [z0 - t, z1 + t, -1, y0 - t], [z0 - t, z1 + t, y1 + t, h + 1]]) P.push(x, c, a, x, c, b, x, d, b, x, c, a, x, d, b, x, d, a)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3))
    g.computeVertexNormals()
    const m = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide, colorWrite: false, depthWrite: false }))
    m.castShadow = true
    return m
}

export class Room extends StageSet {
    override near = 0.02
    override far = 1200
    override parallax = 0.05
    override handheld = 1.2

    //malam: kamera masuk dari sudut kamar lalu menembus layar monitor
    track!: Track
    //fajar: mundur dari monitor, lalu dinding tentang, peta asal, dan meja di dekat jendela
    private day!: Track
    //dunia di balik layar monitor (Awak Punyo), dipasang dari luar
    world: StageSet | null = null
    private rt: WebGLRenderTarget | null = null
    private segar = false

    //malam: bulan masuk lewat jendela di kanan, kisi-kisi & daunnya jatuh di dinding belakang tulisan
    readonly bulan = { az: 31, el: 11, kuat: 7, sinar: 0.07 }
    //pembukaan: kamar hanya disinari bulan, lalu monitor menyala, kodenya diketik, dan lampu menyusul
    private umur = 0 //detik sejak layar pembuka menyingkir
    private jalan = false
    private sun = new DirectionalLight('#ffa35c', 0)
    private out = createOutside()
    private beam = createBeam()
    private lampu = new Vector3(...data.letak.bohlam)
    private dust = createDust(this.lampu)
    private steam = createSteam(new Vector3(0.6, 0.83, 0.36))
    private env!: EnvMix
    private nyala: { m: MeshBasicMaterial; lapis: number; warna: Color; kuat: number }[] = []
    private jarum: { o: Object3D; asal: Matrix4; sudut: number; putaran: number }[] = [] //putaran = berapa kali berputar per jam
    private pukul = -1
    private linen!: MeshStandardMaterial
    private kelas = new Color()
    readonly layar: Record<string, { value: unknown }> = {
        ...shared(),
        tKode: { value: null },
        uKursor: { value: null },
        uKedip: { value: 1 },
        uKetik: { value: null },
        uHuruf: { value: 1e4 }, //banyaknya huruf yang sudah diketik
        uJendela: { value: null }, //letak jendela pratinjau
        uSiap: { value: 0 }, //dunia di dalam pratinjau sudah dimuat
        tDunia: { value: null },
        uDunia: { value: 0 }, //0 = kode, 1 = dunia di dalam layar
        uTerang: { value: 1 },
        uPutih: { value: 0 },
    }

    constructor() {
        super()
        this.jalur(16 / 9)
    }

    override jalur(aspect: number) {
        const tegak = aspect < 1
        //titik akhir malam = layar monitor pas memenuhi layar pengunjung, jadi dihitung dari bentuk layarnya
        const fov = 32 //sama dengan lensa awal dunia Awak Punyo
        const k = Math.tan((lens(fov, aspect) * Math.PI) / 360)
        const d = Math.min(SH / 2 / k, SW / 2 / (k * aspect)) * 0.98
        const dekat: Omit<Key, 't'> = { p: [SX, SY, SZ + d], l: [SX, SY, SZ], fov }
        this.jarak = d
        //layar tegak: monitor memenuhi lebar layar di atas tulisan
        const depan = (lebar: number, x: number, y: number): Omit<Key, 't'> => {
            const j = (SW * 1.08) / lebar / 2 / lebarPandang(38, aspect)
            return { p: [SX + x * j, SY + y * j, SZ + j], l: [SX + 0.02, SY, SZ], fov: 38 }
        }
        this.track = new Track(
            tegak
                ? [
                      { t: 0, ...depan(0.68, -0.4, 0.05) },
                      { t: 0.55, ...depan(0.82, -0.28, 0.045) },
                      { t: 0.8, ...depan(1.2, -0.12, 0.03) },
                      { t: 1, ...dekat },
                  ]
                : [
                      { t: 0, p: [-0.64, 1.31, 2.1], l: [1, 1.22, 0.4], fov: 40 },
                      { t: 0.55, p: [-0.36, 1.29, 1.78], l: [0.97, 1.2, 0.35], fov: 38 },
                      { t: 0.8, p: [0.3, 1.24, 1.36], l: [0.87, 1.185, 0.3], fov: 34 },
                      { t: 1, ...dekat },
                  ],
        )
        //fajar: mundur dari monitor, lalu berhenti di depan tiap bingkai di dinding. lihat Captions.tsx untuk tulisannya
        const b = (o: Bidang, z: NamaZona, dekat = 1, geser = 0) => bidik(o, zona[z], 37, aspect, { dekat, geser, turun: 0.02 })
        const buka: Key[] = tegak
            ? [
                  { t: 1.1, p: [0.5, 1.3, 2.05], l: [0.74, 1.12, 0.25], fov: 38 },
                  { t: 1.2, p: [-0.5, 1.45, 3.5], l: [-0.35, 1.35, 0.2], fov: 40 },
                  { t: 1.265, ...b(PROFIL, 'about1', 0.94) },
                  { t: 1.33, ...b(PROFIL, 'about1') },
                  { t: 1.375, ...b(SERTIFIKAT, 'about2') },
                  { t: 1.455, ...b(SERTIFIKAT, 'about2', 1.04) },
              ]
            : [
                  { t: 1.1, p: [0.36, 1.3, 2.05], l: [0.62, 1.15, 0.25], fov: 38 },
                  { t: 1.2, p: [-0.5, 1.5, 3.7], l: [-0.55, 1.28, 0.2], fov: 42 },
                  { t: 1.275, ...b(BERDUA, 'about1', 1, -0.07) },
                  { t: 1.34, ...b(BERDUA, 'about1', 1.04, -0.04) },
                  { t: 1.4, ...b(SERTIFIKAT, 'about2', 1, 0.05) },
                  { t: 1.46, ...b(SERTIFIKAT, 'about2', 1.03, 0.07) },
              ]
        const akhir: Key[] = tegak
            ? [
                  { t: 1.88, p: [-0.72, 1.24, 1.66], l: [0.4, 0.96, 0.4], fov: 37 },
                  { t: 2, p: [-0.62, 1.2, 1.56], l: [0.42, 0.95, 0.42], fov: 37 },
              ]
            : [
                  { t: 1.88, p: [-0.75, 1.2, 1.5], l: [0.42, 0.92, 0.45], fov: 36 },
                  { t: 2, p: [-0.68, 1.17, 1.44], l: [0.44, 0.92, 0.46], fov: 36 },
              ]
        this.day = new Track([
            { t: 1, ...dekat },
            ...buka,
            { t: 1.55, ...b(PETA, 'origin1', 1, 0.05) },
            { t: 1.625, ...b(PETA, 'origin1', 1.04, 0.03) },
            { t: 1.675, ...b(POLAROID, 'origin2', 1, -0.04) },
            { t: 1.745, ...b(POLAROID, 'origin2', 1.04, -0.06) },
            ...akhir,
        ])
    }
    private jarak = 0.6

    override trackAt(t: number) {
        return t < 1 ? this.track : this.day
    }

    //goyangan kamera hilang saat menembus layar, supaya sambungan ke dunia di dalamnya pas
    override calm(t: number) {
        return t < 1 ? 1 - smooth(0.8, 0.97, t) : smooth(1.01, 1.1, t)
    }

    //pembuka & kontak: meja di kanan, tulisan di dinding kiri. layar tegak: meja di atas, tulisan di bawah
    override bingkai(t: number, aspect: number): [number, number, number] {
        const awal = 1 - smooth(0.35, 0.82, t), k = smooth(1.78, 1.9, t)
        //HP pendek: ruang di atas tulisan sempit, jadi mejanya dijauhkan sampai muat
        if (aspect < 1) return [0, naik('hero') * awal + (naik('contact') - 0.02) * k, 1 + (clamp(0.38 / (zona.contact[3] - zona.contact[2]), 1, 1.5) - 1) * k]
        return [0.1 * awal + 0.135 * k, 0.015 * k, 1 + 0.12 * k]
    }

    nyalakan() {
        this.jalan = true
    }

    //saat dibuka kamera mendekat pelan ke meja
    override atur(o: Pose, t: number) {
        const k = (1 - Math.min(1, this.umur / 6)) ** 3 * (1 - smooth(0, 0.3, t))
        if (t >= 1 || k <= 0) return
        o.pos.addScaledVector(geserAwal.subVectors(o.pos, o.look).normalize(), 0.5 * k)
        o.pos.y += 0.06 * k
    }

    override setSize() {
        this.rt?.dispose()
        this.rt = null
        this.segar = false
    }

    protected async build(l: Loader, gl: WebGLRenderer) {
        const nama = [...new Set(Object.values(BAHAN).flatMap((b) => b.tex ?? []))]
        const [root, foto, petaJawa, ...sisa] = await Promise.all([
            l.glb('kamar.glb'),
            createPhotos(),
            l.tex('foto/peta-jawa.webp', { repeat: false }),
            ...['lampu', 'layar', 'malam', 'fajar'].map((n) => l.tex(`kamar-${n}.avif`, { srgb: false, repeat: false, mip: false, aniso: 1 })),
            ...nama.flatMap((n) => [l.tex(`tex/${n}-c.avif`), l.tex(`tex/${n}-n.avif`, { srgb: false })]),
        ])
        const peta = sisa.slice(0, 4) as Texture[]
        const tex = new Map(nama.map((n, i) => [n, [sisa[4 + i * 2], sisa[5 + i * 2]] as [Texture, Texture]]))
        const { scene } = this
        root.updateMatrixWorld(true)
        const jadi = new Map<string, MeshStandardMaterial>()

        const bahan = (n: string, pakaiPeta: boolean) => {
            const key = n + (pakaiPeta ? '-p' : '')
            const ada = jadi.get(key)
            if (ada) return ada
            const b = BAHAN[n] ?? { r: 0.6 }
            const m = new MeshStandardMaterial({ vertexColors: true, roughness: b.r, metalness: b.m ?? 0, color: b.warna ?? '#ffffff', side: b.dua ? DoubleSide : FrontSide })
            if (b.tex) {
                const [c, d] = tex.get(b.tex)!
                m.map = c
                m.normalMap = m.roughnessMap = d
                m.normalScale.setScalar(b.n ?? 1)
            }
            if (b.nyala) {
                m.emissive.set(b.nyala)
                m.emissiveIntensity = b.kuat ?? 1
            }
            const extra: RoomMat = pakaiPeta ? { peta } : {}
            if (n === 'linen') {
                //tirai tipis: cahaya jendela tembus dari belakang
                extra.fEmissive = /* glsl */ `
{
    float y = smoothstep(.55, 1., vWPos.y) * smoothstep(2.62, 2.2, vWPos.y);
    float d = smoothstep(.75, .0, abs(vWPos.z - 1.65) - .95);
    totalEmissiveRadiance += diffuseColor.rgb * (vec3(.10, .17, .34) * uKuat.z * .06 + vec3(1.5, .95, .62) * uKuat.w * .09) * (.35 + .65 * y) * d;
}`
                this.linen = m
            }
            jadi.set(key, roomMaterial(m, n, extra))
            return m
        }

        const taruh = (m: Mesh, bayang = true) => {
            m.castShadow = bayang
            m.receiveShadow = true
            scene.add(m)
            return m
        }
        const kali = (g: BufferGeometry) => {
            const u = g.getAttribute('uv')
            if (u) for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 16, u.getY(i) * 16)
        }
        const kode = createMonitor(), hp = createPhone()
        this.layar.tKode.value = kode.texture
        this.layar.uKursor.value = kode.kursor
        this.layar.uKetik.value = kode.ketik
        this.layar.uJendela.value = kode.pratinjau

        const benda: Mesh[] = []
        root.traverse((o) => {
            const m = o as Mesh
            if (m.isMesh) benda.push(m)
        })
        const miniBoxes: Box3[] = []
        for (const m of benda) {
            const n = m.name
            const jenis = n.slice(0, 2)
            if (jenis === 'S_' || jenis === 'V_') {
                const g = toFloat(m), b = n.slice(2)
                kali(g)
                if (jenis === 'S_') {
                    g.setAttribute('lm', g.getAttribute('uv1'))
                    g.deleteAttribute('uv1')
                }
                if (b === 'benang') continue // Sembunyikan benang lama dari titik Solok Sumatra
                if (b === 'foto') {
                    mapPhotos(g)
                    const f = new MeshStandardMaterial({ map: foto, roughness: 0.42, color: '#e1e1e1' })
                    taruh(new Mesh(g, roomMaterial(f, 'foto', { peta, fHead: GLSL_TAJAM, fEdit: (s) => s.replace('#include <map_fragment>', 'diffuseColor.rgb *= tajam(map, vMapUv);') })), false)
                } else if (b === 'layar') {
                    const s = new Mesh(g, this.monitor())
                    s.name = 'layar'
                    scene.add(s)
                } else if (b === 'layar-hp') scene.add(new Mesh(g, this.phone(hp.texture)))
                else if (b === 'led') scene.add(new Mesh(g, this.berpijar(0, '#ffb066', 5)))
                else if (b.startsWith('mini')) {
                    g.computeBoundingBox()
                    if (g.boundingBox) miniBoxes.push(g.boundingBox.clone())
                    continue // Ganti miniatur Rumah Gadang & Jam Gadang dengan miniatur Gedung BRI & Monas!
                }
                else taruh(new Mesh(g, bahan(b, jenis === 'S_')))
                continue
            }
            //perabot dengan tekstur sendiri
            const mat = m.material as MeshStandardMaterial
            m.updateWorldMatrix(true, false)
            m.matrixAutoUpdate = false
            m.matrix.copy(m.matrixWorld)
            if (/arm_01_light/.test(mat.name)) m.material = this.berpijar(0, '#ffc684', 26)
            else if (/lantern_01_glass/.test(mat.name)) m.material = this.berpijar(0, '#ff9a45', 0.55, true)
            else if (mat.transparent) {
                m.visible = false
                continue
            } else {
                const key = mat.name
                mat.vertexColors = false
                if (!jadi.has(key)) jadi.set(key, roomMaterial(mat, 'benda', { sendiri: true }))
                m.material = jadi.get(key)!
            }
            taruh(m, !/light|glass/.test(mat.name))
            const j = /(hour|houd|minute|second)_hand/.exec(n)
            if (j) this.jarum.push({ o: m, asal: m.matrix.clone(), sudut: arahJarum(m), putaran: j[1] === 'second' ? 60 : j[1] === 'minute' ? 1 : 1 / 12 })
        }

        // Pasang peta kayu relief Pulau Jawa (Serang Banten -> BRI KC Jakarta Jelambar) tepat di dalam bingkai PETA
        // Balik UV Y secara langsung karena ImageBitmap di Three.js mengabaikan flipY
        const petaGeo = new PlaneGeometry(1.37, 1.45)
        const petaUv = petaGeo.getAttribute('uv')
        for (let i = 0; i < petaUv.count; i++) petaUv.setY(i, 1 - petaUv.getY(i))
        const petaMesh = new Mesh(
            petaGeo,
            new MeshStandardMaterial({ map: petaJawa, roughness: 0.56, metalness: 0.04 })
        )
        petaMesh.position.set(PETA.x, PETA.y, 0.068)
        petaMesh.receiveShadow = true
        scene.add(petaMesh)

        // Pasang miniatur 3D Gedung BRI (kiri) & Monas (kanan) persis di posisi miniatur rak buku!
        if (miniBoxes.length >= 2) {
            miniBoxes.sort((a, b) => (a.min.x + a.max.x) - (b.min.x + b.max.x))
            const [briBox, monasBox] = miniBoxes
            const briCtr = briBox.getCenter(new Vector3())
            const monasCtr = monasBox.getCenter(new Vector3())

            // 1. Miniatur Gedung BRI KC Jakarta Jelambar di rak (kiri)
            const miniBri = new Group()
            const mConc = new MeshStandardMaterial({ color: '#cfd3da', roughness: 0.78 })
            const mGlass = new MeshStandardMaterial({ color: '#1b2d42', emissive: '#ffbe66', emissiveIntensity: 0.18, roughness: 0.25, metalness: 0.4 })
            const mChamp = new MeshStandardMaterial({ color: '#c89b62', roughness: 0.52 })
            const mRed = new MeshStandardMaterial({ color: '#c83428', roughness: 0.65 })
            const mYel = new MeshStandardMaterial({ color: '#dfb12c', roughness: 0.65 })
            const mBlue = new MeshStandardMaterial({ color: '#004b93', emissive: '#1e6bd6', emissiveIntensity: 0.25, roughness: 0.4 })
            const mDark = new MeshStandardMaterial({ color: '#1e242c', roughness: 0.55, metalness: 0.5 })
            const part = (mat: MeshStandardMaterial, w: number, h: number, d: number, x: number, y: number, z: number) => {
                const mm = new Mesh(new BoxGeometry(w, h, d), mat)
                mm.position.set(x, y, z)
                mm.castShadow = mm.receiveShadow = true
                miniBri.add(mm)
            }
            part(mConc, 0.21, 0.012, 0.11, 0, 0.006, 0)         // Dasar paving
            part(mConc, 0.18, 0.135, 0.088, 0.005, 0.078, -0.004) // Badan 5 lantai
            part(mGlass, 0.056, 0.155, 0.062, -0.062, 0.088, 0.018) // Tower kaca sudut kiri
            part(mChamp, 0.007, 0.165, 0.066, -0.091, 0.092, 0.018) // Bingkai champagne kiri
            part(mChamp, 0.007, 0.165, 0.066, -0.033, 0.092, 0.018) // Bingkai champagne kanan
            part(mDark, 0.058, 0.024, 0.064, -0.062, 0.166, 0.018)  // Louver puncak tower
            part(mRed, 0.008, 0.112, 0.012, -0.020, 0.088, 0.043)   // Bay merah kiri
            part(mRed, 0.008, 0.112, 0.012, 0.024, 0.088, 0.043)    // Bay merah kanan
            part(mYel, 0.008, 0.112, 0.012, 0.038, 0.088, 0.043)    // Bay kuning kiri
            part(mYel, 0.008, 0.112, 0.012, 0.082, 0.088, 0.043)    // Bay kuning kanan
            part(mBlue, 0.082, 0.018, 0.008, 0.002, 0.042, 0.047)   // Papan fascia BRI biru
            part(mDark, 0.07, 0.022, 0.05, 0.045, 0.156, 0.0)       // Pergola atap
            miniBri.position.set(briCtr.x, briBox.min.y, briCtr.z)
            miniBri.rotation.y = 0.18
            scene.add(miniBri)

            // 2. Miniatur 3D Monas (Monumen Nasional) di rak (kanan)
            const miniMonas = new Group()
            const mGranite = new MeshStandardMaterial({ color: '#6b6a65', roughness: 0.82 })
            const mMarble = new MeshStandardMaterial({ color: '#edeae0', roughness: 0.45 })
            const mGold = new MeshStandardMaterial({ color: '#f6c343', emissive: '#e8a81c', emissiveIntensity: 0.25, roughness: 0.22, metalness: 0.92 })
            const mpart = (mat: MeshStandardMaterial, w: number, h: number, d: number, y: number, ry = 0) => {
                const mm = new Mesh(new BoxGeometry(w, h, d), mat)
                mm.position.set(0, y, 0)
                mm.rotation.y = ry
                mm.castShadow = mm.receiveShadow = true
                miniMonas.add(mm)
            }
            const mh = Math.max(0.24, monasBox.max.y - monasBox.min.y)
            const sc = mh / 0.28
            mpart(mGranite, 0.125, 0.014, 0.125, 0.007) // Pelataran bawah
            mpart(mGranite, 0.095, 0.014, 0.095, 0.021) // Pelataran atas
            mpart(mMarble, 0.055, 0.018, 0.055, 0.036)  // Leher cawan
            mpart(mMarble, 0.088, 0.020, 0.088, 0.055)  // Cawan Monas
            mpart(mMarble, 0.028, 0.055, 0.028, 0.092)  // Tugu bawah
            mpart(mMarble, 0.023, 0.055, 0.023, 0.145)  // Tugu tengah
            mpart(mMarble, 0.018, 0.055, 0.018, 0.198)  // Tugu atas
            mpart(mMarble, 0.036, 0.012, 0.036, 0.230)  // Dek observasi puncak
            mpart(mGold, 0.016, 0.016, 0.016, 0.244, 0.2) // Lidah api emas bawah
            mpart(mGold, 0.011, 0.016, 0.011, 0.258, 0.6) // Lidah api emas tengah
            mpart(mGold, 0.006, 0.014, 0.006, 0.271, 1.0) // Lidah api emas puncak
            miniMonas.scale.setScalar(sc)
            miniMonas.position.set(monasCtr.x, monasBox.min.y, monasCtr.z)
            miniMonas.rotation.y = -0.25
            scene.add(miniMonas)
        }

        //matahari sungguhan: bayangan kusen & ranting bergerak di dinding
        const s = this.sun
        s.castShadow = true
        s.shadow.mapSize.setScalar(quality.shadow)
        Object.assign(s.shadow.camera, { left: -3.9, right: 3.9, top: 2.3, bottom: -2.3, near: 1, far: 16 })
        s.shadow.bias = -0.0004
        s.shadow.normalBias = 0.006
        s.shadow.radius = 2.5
        s.shadow.needsUpdate = true //sekali di awal supaya shader-nya siap sebelum fajar
        s.target.position.set(-1.4, 1.3, 1.6)
        scene.add(s, s.target, this.out.group, this.dust.points, this.steam.mesh, tembokLuar())

        this.udara = this.beam.material //shader-nya ikut disiapkan di awal

        //kaca jendela memantulkan seisi kamar
        await this.potret(gl)
    }

    private berpijar(lapis: number, warna: string, kuat: number, tembus = false) {
        const m = new MeshBasicMaterial({ color: warna, transparent: tembus, blending: tembus ? AdditiveBlending : NormalBlending, depthWrite: !tembus })
        this.nyala.push({ m, lapis, warna: new Color(warna), kuat })
        return m
    }

    //jarum jam weker diputar di poros tengah muka jam. pukul dalam jam (2.35 = 2:21)
    private setel(pukul: number) {
        if (pukul === this.pukul) return
        this.pukul = pukul
        for (const { o, asal, sudut, putaran } of this.jarum) {
            putar.makeRotationAxis(HADAP, sudut - pukul * putaran * Math.PI * 2)
            o.matrix.makeTranslation(POROS).multiply(putar).multiply(geser.makeTranslation(-POROS.x, -POROS.y, -POROS.z)).multiply(asal)
            o.matrixWorldNeedsUpdate = true
        }
    }

    private monitor() {
        return new ShaderMaterial({
            uniforms: this.layar,
            vertexShader: 'varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_TAJAM}
uniform sampler2D tKode; uniform sampler2D tDunia; uniform float uDunia; uniform float uTerang; uniform float uPutih; uniform float uKedip; uniform float uHuruf; uniform float uSiap;
uniform vec4 uKursor; uniform vec4 uKetik; uniform vec4 uJendela;
varying vec2 vUv; varying vec3 vW;
void main() {
    vec3 k = tajam(tKode, vUv);
    //kode diketik huruf demi huruf; yang belum diketik masih sewarna latar
    vec2 s = (vUv - uKetik.xy) / uKetik.zw, kini = vec2(mod(uHuruf, 40.), floor(uHuruf / 40.));
    float belum = step(0., s.x) * step(s.x, 36.) * step(0., s.y) * step(s.y, 9.) * step(kini.x + kini.y * 40., floor(s.x) + floor(s.y) * 40.);
    k = mix(k, vec3(.0030, .0060, .0160), belum);
    vec4 kur = uHuruf < 360. ? vec4(uKetik.xy + (kini + vec2(0., .13)) * uKetik.zw, uKursor.zw) : uKursor;
    vec2 e = fwidth(vUv), c = smoothstep(kur.xy - e, kur.xy, vUv) * smoothstep(kur.xy + kur.zw + e, kur.xy + kur.zw, vUv);
    k = mix(k, vec3(1.), c.x * c.y * uKedip) * uTerang;
    //jendela pratinjau: dunia proyek pertama terlihat kecil sejak awal, lalu dibesarkan sampai memenuhi layar
    if (uSiap > 0.) {
        float b = 1. - pow(1. - uDunia, 2.2), sudut = .012 * smoothstep(0., .1, b) * (1. - b);
        vec2 pusat = mix(uJendela.xy, vec2(.5), b), h = mix(uJendela.zw, vec2(.5), b);
        vec2 q = abs(vUv - pusat) * vec2(1.7776, 1.), w = h * vec2(1.7776, 1.) + .004 * b - sudut;
        float d = length(max(q - w, 0.)) + min(max(q.x - w.x, q.y - w.y), 0.) - sudut;
        k *= 1. - .6 * smoothstep(0., .4, uDunia) * exp(-max(d, 0.) * 9.);
        vec2 p = (vUv - pusat) / (2. * h) + .5;
        k = mix(k, texture2D(tDunia, vec2(p.x, 1. - p.y)).rgb * mix(min(1., uTerang), 1., b), smoothstep(.0014, -.0014, d) * uSiap);
        k += vec3(.45, .7, 1.2) * smoothstep(.0045, .0, abs(d)) * smoothstep(0., .1, uDunia) * (1. - b);
    }
    //layar sedikit meredup kalau dilihat dari samping
    vec3 v = normalize(cameraPosition - vW);
    k *= mix(.55 + .45 * smoothstep(.1, .8, v.z), 1., uDunia);
    gl_FragColor = vec4(mix(k, vec3(6., 6.4, 7.), uPutih), 1.);
}`,
        })
    }

    private phone(t: Texture) {
        return new ShaderMaterial({
            uniforms: { tMap: { value: t }, uTerang: this.layar.uTerang },
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            fragmentShader: /* glsl */ `
${GLSL_TAJAM}
uniform sampler2D tMap; uniform float uTerang; varying vec2 vUv;
void main() {
    vec2 q = abs(vUv - .5) * vec2(1., 2.13), b = vec2(.5, 1.065) - .1;
    if (length(max(q - b, 0.)) > .1) discard;
    gl_FragColor = vec4(tajam(tMap, vUv) * uTerang, 1.);
}`,
        })
    }

    //kamar memotret dirinya sendiri (malam & fajar) untuk pantulan di kayu, logam, dan keramik
    private async potret(gl: WebGLRenderer) {
        const pm = new PMREMGenerator(gl), o = { size: quality.small ? 128 : 256, position: L.uProbe.value }
        const ambil = (s: Object3D = this.scene) => pm.fromScene(s as never, 0, 0.05, 1000, o) as WebGLCubeRenderTarget
        const kosong = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: '#000000' }))
        const gelap = () => (this.scene.environment = ambil(kosong).texture)
        await susun(gl, () => {
            gelap()
            ambil()
        })
        gelap()
        const auto = gl.shadowMap.autoUpdate
        gl.shadowMap.autoUpdate = true
        this.suasana(0, 0)
        const a = ambil()
        this.suasana(1.75, 0)
        const b = ambil(), c = ambil()
        gl.shadowMap.autoUpdate = auto
        this.env = new EnvMix(gl, a, b, c)
        this.scene.environment = this.env.target.texture
        pm.dispose()
    }

    //semua cahaya untuk waktu t (0..1 malam, 1..2 fajar)
    private suasana(t: number, dunia: number) {
        const siang = t >= 1
        const k = L.uKuat.value, look = this.look
        const pagi = siang ? lerp(0.62, 1, smooth(1.05, 1.9, t)) : 0
        //lampu berkedip sekali sebelum menyala penuh
        const u = siang ? 99 : this.umur
        const layar = smooth(0.75, 1.05, u), nyala = 0.55 * smooth(1.5, 1.56, u) - 0.42 * smooth(1.62, 1.68, u) + 0.87 * smooth(1.76, 2.3, u)
        const lampu = siang ? 0.12 : nyala
        k.set(siang ? 0.2 : 4 * nyala, siang ? 0.5 : 2.6 * layar, siang ? 0 : 3.4, pagi * 9)
        //cahaya layar ikut warna isinya: biru untuk kode, jingga untuk dunia Awak Punyo
        this.kelas.set('#7fb2ff').lerp(new Color('#ffb27a'), siang ? 0 : dunia)
        const putih = siang ? smooth(1.09, 1.0, t) ** 1.5 : 0
        L.uTint.value[1].copy(this.kelas).lerp(new Color('#ffffff'), putih)
        k.y = lerp(k.y * (1 + dunia * 0.8), 14, putih)
        this.layar.uPutih.value = putih
        this.layar.uTerang.value = siang ? 1.5 : 1.3 * layar
        this.layar.uHuruf.value = u > 4 ? 1e4 : Math.max(0, (u - 1.25) * 150)
        this.layar.uDunia.value = siang ? 0 : dunia
        for (const n of this.nyala) n.m.color.copy(n.warna).multiplyScalar(n.kuat * lampu)

        //matahari naik pelan. awalnya rendah supaya bayangan kisi jendela lewat di atas foto, bukan di wajah.
        //arahnya membuat sinar membelok di sudut dinding peta
        //malam: bulan masuk lewat jendela, kisi-kisinya jatuh di dinding kiri
        const el = 2.3 + 1.7 * smooth(1.48, 1.6, t) + 4.2 * smooth(1.7, 2, t)
        if (siang) arah(19, el, this.mood.sunDir)
        else arah(this.bulan.az, this.bulan.el, this.mood.sunDir)
        if (siang) this.sun.color.set('#ffb877').lerp(new Color('#ffd6a6'), smooth(1.2, 2, t))
        else this.sun.color.set('#86a8ff')
        this.sun.intensity = siang ? pagi * 15 : this.bulan.kuat
        this.sun.position.copy(this.sun.target.position).addScaledVector(this.mood.sunDir, 8)
        this.sun.updateMatrixWorld()
        this.out.uniforms.uFajar.value = siang ? 1 : 0
        ;(this.out.leaves.material as MeshStandardMaterial).emissiveIntensity = siang ? 0.35 : 0
        this.dust.uniforms.uSiang.value = pagi
        this.dust.uniforms.uMalamD.value = siang ? 0 : 1
        this.steam.uniforms.uWarnaU.value.set(siang ? '#ffd2a0' : '#ffbe82')
        this.steam.uniforms.uKuatU.value = siang ? 0.4 : 0.16

        look.exposure = siang ? 1.12 : 1.45
        look.contrast = siang ? 1.03 : 1.05
        look.saturation = siang ? 1.04 : 1.06
        look.shadows.setRGB(siang ? 0.006 : 0, siang ? 0.005 : 0.004, siang ? 0.012 : 0.018)
        look.highlights.setRGB(1, siang ? 0.985 : 0.98, siang ? 0.95 : 0.95)
        look.bloom = siang ? 0.6 : 0.7
        //di depan foto & sertifikat: kertasnya tidak berpendar, sudut gambar tidak digelapkan
        const foto = smooth(1.2, 1.27, t) * (1 - smooth(1.78, 1.86, t))
        look.bloomFrom = lerp(1, 5, foto)
        look.vignette = lerp(0.3, 0.12, foto)
        look.grain = 0.009
        look.ao = 1.1
        look.aoRadius = 0.22
        look.rays = 0
        look.fade = siang ? smooth(1.035, 1.0, t) : 0
        look.fadeColor.set('#f3f7ff')
    }

    //gambar dunia di balik monitor ke tekstur, dari sudut yang nanti dipakai kamera setelah menembus layar
    private intip(f: Frame) {
        const w = this.world
        if (!w?.warm) return false
        if (!this.rt) {
            const { width: x, height: y } = f.director.gl.domElement, maks = quality.small ? 1280 : quality.tier === 'tinggi' ? 2560 : 2048
            const lebar = Math.min(maks, Math.round(1.08 * Math.max(x, (y * SW) / SH)))
            this.rt = new WebGLRenderTarget(lebar, Math.round((lebar * SH) / SW), { type: HalfFloatType, samples: quality.msaa || 2, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter })
            this.rt.texture.anisotropy = quality.aniso
            this.layar.tDunia.value = this.rt.texture
            this.segar = false
        }
        //kartu grafis kuat: dunia di dalam layar ikut bergerak. selain itu cukup satu foto
        if (!this.segar || (quality.tier === 'tinggi' && f.t > 0.72)) {
            f.director.snapshot(w, 0, this.rt, (Math.atan(SH / 2 / this.jarak) * 360) / Math.PI, SW / SH)
            this.segar = true
        }
        return true
    }

    update(f: Frame) {
        const malam = f.t < 1
        if (f.still || !malam || f.director.frozen !== null) this.umur = 99
        else if (this.jalan) this.umur += f.dt
        const ada = malam && f.t > 0.6 && this.intip(f)
        const dunia = ada ? smooth(0.66, 0.88, f.t) : 0
        if (f.t < 0.5) {
            //dunia di balik layar digambar sekali begitu siap, supaya tidak tersendat saat jendelanya terbuka
            if (malam && !this.rt) this.intip(f)
            this.segar = false
        }
        const uji = import.meta.env.DEV ? (window as unknown as { __malam?: (r: Room, sesudah: boolean) => void }).__malam : undefined
        uji?.(this, false)
        this.suasana(f.t, dunia)
        uji?.(this, true)
        if (this.layar.uSiap.value !== 1 && this.rt) this.layar.uSiap.value = f.director.frozen === null ? Math.min(1, (this.layar.uSiap.value as number) + f.dt * 1.4) : 1
        //menjelang menembus layar, setelan gambar berpindah ke setelan dunia di dalamnya
        if (ada) mixLook(this.look, this.world!.look, smooth(0.78, 0.985, f.t))
        this.env.set(malam ? 0 : 1)
        this.layar.uKedip.value = this.umur < 4 || f.time % 1.1 < 0.6 ? 1 : 0
        this.setel((malam ? WAKTU.malam : WAKTU.pagi) + Math.floor(f.time % 3600) / 3600)
        const sinar = malam ? this.bulan.sinar : L.uKuat.value.w * 0.008
        this.udara = sinar > 0.001 ? this.beam.material : null
        this.beam.set(f.camera, sinar, this.sun.color)
        this.dust.uniforms.uTinggi.value = U.uRes.value.y
    }
}

const ANGKA = ['exposure', 'contrast', 'saturation', 'bloom', 'bloomFrom', 'vignette', 'grain'] as const
function mixLook(a: Look, b: Look, k: number) {
    for (const n of ANGKA) a[n] = lerp(a[n], b[n], k)
    a.shadows.lerp(b.shadows, k)
    a.highlights.lerp(b.highlights, k)
    a.ao *= 1 - k
}
