import { BoxGeometry, CanvasTexture, Color, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PMREMGenerator, PointLight, RepeatWrapping, SRGBColorSpace, type WebGLRenderer } from 'three'
import type { Loader } from '../../engine/assets'
import { rng } from '../../engine/geom'
import { bidik, hadapi, lebarPandang } from '../../engine/lens'
import { quality } from '../../engine/quality'
import { createLook, StageSet, type Frame } from '../../engine/StageSet'
import { Track, type Key, type Pose } from '../../engine/Track'
import { createBirds } from '../../fx/Birds'
import { createMist, type Puff } from '../../fx/Mist'
import { Sky } from '../../fx/Sky'
import { journey, WORLD_PHASES } from '../../film/journey'
import { antara, LANGKAH, langkahDi, letak, tegak as layarTegak, ukuranLayar, type Langkah } from '../../film/langkah'
import { naik, SAMPAI, TENGAH, zona } from '../../film/zona'
import { createCinema, GAMBAR } from './cinema'
import { createHouse } from './house'

const DEG = Math.PI / 180
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
}
//matahari terbenam sedikit di kiri rumah makan, rendah di atas pegunungan seberang danau
const SUN = { az: -7 * DEG, el: 8 * DEG }
const { build: B, info: I } = WORLD_PHASES
const bt = (k: number) => B.start + (B.end - B.start) * k
const LAYAR = { x: -15.6, y: 5.72, z: 6.4, w: 7.7, h: 4.95, hadap: -0.2 } //layar proyektor, lihat cinema.ts

//HP tegak: selama tulisan dibaca, kamera melihat rumah makannya dari depan
const LATAR = {
    1: { p: [2.2, 3.8, 23], l: [0.6, 7, 3], fov: 42 },
    2: { p: [0, 3, 46], l: [0, 7, 0], fov: 36 },
} satisfies Record<1 | 2, Omit<Key, 't'>>
const SLIDE: Record<string, number> = { menu: 0, pesanan: 0, qris: 1, dashboard: 2 }
const dekatLayar = (k: Langkah) => (k.gambar ? 1 : 0)

//dunia Awak Punyo: tepi timur Danau Singkarak saat senja, rumah makan bagonjong dibangun di tengah sawah
export class Valley extends StageSet {
    track!: Track
    private sisi = 1 //1 = layar mendatar, 0 = tegak
    private slide = 0

    constructor() {
        super()
        this.jalur(16 / 9)
    }

    //saat bagian info, kamera berhenti tepat di depan layar proyektor dan layarnya mengisi ruang di samping tulisan
    override jalur(aspect: number) {
        const tegak = layarTegak(), arah = { turun: 0.09, geser: -0.05 }
        this.sisi = tegak ? 0 : 1
        const { lebar, tinggi } = ukuranLayar()
        const akhir: Key[] = [
            ...(tegak
                ? //HP: berhenti tepat di depan bagian layarnya, satu bagian satu langkah
                  LANGKAH.worldAwak.map((k): Key => ({ t: k.t, diam: true, ...(k.gambar ? hadapi(GAMBAR, letak(k.gambar), lebar, tinggi, 41) : LATAR[k.tulis!]) }))
                : [
                      { t: SAMPAI, ...bidik(LAYAR, zona.awak1, 41, aspect, arah) },
                      { t: TENGAH - 0.015, ...bidik(LAYAR, zona.awak1, 41, aspect, { ...arah, dekat: 1.03 }) },
                      { t: TENGAH + 0.03, ...bidik(LAYAR, zona.awak2, 41, aspect, arah) },
                      { t: I.end - 0.01, ...bidik(LAYAR, zona.awak2, 41, aspect, { ...arah, dekat: 1.03 }) },
                  ]),
            { t: 1, p: [-17, 52, 42], l: [-14, 62, -60], fov: 46 },
        ]
        const awal: Key[] = tegak
            ? [
                  { t: 0, p: [-15.5, 5.6, 95], l: [0, 8.6, 0], fov: 32 },
                  { t: B.start, p: [-11.5, 3.6, 62], l: [-2, 8, 0], fov: 35 },
                  { t: bt(0.2), p: [-13.5, 3.3, 45], l: [-1, 8, 0], fov: 38 },
                  { t: bt(0.4), p: [-15, 3.3, 31], l: [0, 6.6, 0], fov: 40 },
                  { t: bt(0.6), p: [4.6, 3.3, 30], l: [0, 8, 0], fov: 42 },
                  { t: bt(0.8), p: [16, 4.4, 28], l: [0.5, 7.6, 0], fov: 41 },
                  { t: bt(1), p: [2.2, 3.8, 23], l: [0.6, 7, 3], fov: 42 },
              ]
            : [
                  { t: 0, p: [-15.5, 5.6, 95], l: [0, 8.6, 0], fov: 32 },
                  { t: B.start, p: [-11.5, 3.6, 62], l: [0, 8.6, 0], fov: 35 },
                  { t: bt(0.2), p: [-13.5, 3.3, 45], l: [-0.5, 9, 0], fov: 38 },
                  { t: bt(0.4), p: [-15, 3.3, 31], l: [0, 6.4, 0], fov: 40 },
                  { t: bt(0.6), p: [4.6, 3.3, 30], l: [0, 8.8, 0], fov: 42 },
                  { t: bt(0.8), p: [19.5, 5, 26], l: [0.5, 7.8, 0], fov: 41 },
                  { t: bt(1), p: [2.2, 3.8, 21], l: [-0.2, 7, 3], fov: 44 },
              ]
        this.track = new Track([...awal, ...akhir])
    }

    private sky!: Sky
    private sun!: DirectionalLight
    private isi!: DirectionalLight
    private house!: Awaited<ReturnType<typeof createHouse>>
    private cinema!: Awaited<ReturnType<typeof createCinema>>

    protected async build(l: Loader, gl: WebGLRenderer) {
        Object.assign(this.look, createLook({ exposure: 0.98, contrast: 1.07, saturation: 1.06, bloom: 0.36, bloomFrom: 1, rays: 0.25, vignette: 0.36, ao: 1.4, aoRadius: 1.3 }))
        this.look.shadows.set(0.008, 0.013, 0.034)
        this.look.highlights.set(1, 0.985, 0.95)
        this.look.fadeColor.set('#f2c3a4')
        const m = this.mood
        m.sunDir.set(Math.sin(SUN.az) * Math.cos(SUN.el), Math.sin(SUN.el), -Math.cos(SUN.az) * Math.cos(SUN.el))
        m.fog.set(0.00055, 0.0014, 0.04, 0)
        m.wind = 0.25

        const [langit, cahaya, kabut, lampuGlb, batuC, batuN] = await Promise.all([
            l.tex('langit-senja.avif', { mip: false }),
            l.env('cahaya-senja.hdr'),
            l.tex('tex/kabut.webp', { srgb: false, repeat: false, utuh: true }),
            l.glb('benda/lampu-jalan.glb'),
            l.tex('tex/ubin-c.avif'),
            l.tex('tex/ubin-n.avif', { srgb: false }),
        ])
        const s = this.scene

        // Langit senja Jakarta Barat
        const sky = new Sky({ a: langit, low: -4, rotA: (0.16 * 360 + 7) * DEG })
        sky.u.uHaze.value = 0.65
        sky.u.uHazeH.value = 11
        s.add(sky.mesh)
        const pm = new PMREMGenerator(gl)
        s.environment = pm.fromEquirectangular(cahaya).texture
        s.environmentRotation.y = 156.8 * DEG
        cahaya.dispose()

        const sun = new DirectionalLight(new Color(1, 0.62, 0.35), 3.1)
        sun.position.copy(m.sunDir).multiplyScalar(120)
        sun.castShadow = true
        sun.shadow.mapSize.set(quality.shadow, quality.shadow)
        Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 34, bottom: -30, near: 10, far: 260 })
        sun.shadow.bias = -0.0004
        sun.shadow.normalBias = 0.05
        const isi = new DirectionalLight(new Color(0.62, 0.66, 0.96), 1.25)
        isi.position.set(30, 42, 90)
        s.add(sun, sun.target, isi, isi.target)
        Object.assign(this, { sky, sun, isi })
        this.petang(0)

        // === LINGKUNGAN PERKOTAAN JAKARTA BARAT: JL. MAKALIWE RAYA, GROGOL PETAMBURAN ===
        const Y0 = 1.9
        const urban = new Group()

        // Hamparan tanah perkotaan gelap + aspal Jl. Makaliwe Raya (4 lajur) + trotoar beton
        const groundCity = new Mesh(
            new PlaneGeometry(520, 420),
            new MeshStandardMaterial({ color: '#1b1f27', roughness: 0.92, metalness: 0.05 })
        )
        groundCity.rotation.x = -Math.PI / 2
        groundCity.position.set(0, Y0 - 0.04, 12)
        groundCity.receiveShadow = true
        urban.add(groundCity)

        // Aspal Jl. Makaliwe Raya (basah reflektif menangkap cahaya senja!)
        const asphalt = new Mesh(
            new PlaneGeometry(260, 18),
            new MeshStandardMaterial({ color: '#242933', roughness: 0.36, metalness: 0.14, envMapIntensity: 1.15 })
        )
        asphalt.rotation.x = -Math.PI / 2
        asphalt.position.set(0, Y0 + 0.01, 17.8)
        asphalt.receiveShadow = true
        urban.add(asphalt)

        // Trotoar depan BRI & trotoar seberang jalan
        batuC.wrapS = batuC.wrapT = RepeatWrapping
        batuN.wrapS = batuN.wrapT = RepeatWrapping
        batuC.repeat.set(48, 3)
        batuN.repeat.set(48, 3)
        const sidewalkMat = new MeshStandardMaterial({ color: '#8f939a', map: batuC, normalMap: batuN, roughness: 0.85 })
        for (const sz of [8.2, 27.6]) {
            const sw = new Mesh(new BoxGeometry(260, 0.22, 2.8), sidewalkMat)
            sw.position.set(0, Y0 + 0.09, sz)
            sw.receiveShadow = true
            urban.add(sw)
        }

        // Marka jalan Jl. Makaliwe Raya (garis putus-putus putih + garis ganda kuning tengah)
        const whiteLineMat = new MeshBasicMaterial({ color: '#d8e0ea' })
        const yellowLineMat = new MeshBasicMaterial({ color: '#eab308' })
        for (const my of [17.55, 18.05]) {
            const med = new Mesh(new PlaneGeometry(240, 0.14), yellowLineMat)
            med.rotation.x = -Math.PI / 2
            med.position.set(0, Y0 + 0.025, my)
            urban.add(med)
        }
        for (let ix = -18; ix <= 18; ix++) {
            for (const lz of [13.4, 22.2]) {
                const dash = new Mesh(new PlaneGeometry(3.2, 0.16), whiteLineMat)
                dash.rotation.x = -Math.PI / 2
                dash.position.set(ix * 7.2, Y0 + 0.025, lz)
                urban.add(dash)
            }
        }

        // Lampu Jalan Perkotaan (PJU) di sepanjang trotoar Jl. Makaliwe Raya
        const bulbMat = new MeshBasicMaterial({ color: '#ffd488' })
        for (const lx of [-28, -12, 12, 28, 44]) {
            const lamp = lampuGlb.clone()
            lamp.position.set(lx, Y0 + 0.18, 9.2)
            lamp.scale.setScalar(1.25)
            urban.add(lamp)
            const pt = new PointLight('#ffad55', 18, 22, 1.7)
            pt.position.set(lx, Y0 + 6.2, 11.2)
            urban.add(pt)
            const bulb = new Mesh(new BoxGeometry(0.45, 0.12, 0.25), bulbMat)
            bulb.position.set(lx, Y0 + 6.45, 10.6)
            urban.add(bulb)
        }

        // Tekstur fasad kaca perkantoran modern (garis horizontal curtain-wall elegan, bukan totol acak!)
        const makeFacadeTex = (isRuko: boolean) => {
            const c = document.createElement('canvas')
            c.width = 512
            c.height = 512
            const ctx = c.getContext('2d')!
            const rr = rng(isRuko ? 77 : 42)
            // Latar beton/kaca biru-abu perkotaan yang lembut (bukan hitam pekat!)
            ctx.fillStyle = isRuko ? '#4a4e57' : '#263042'
            ctx.fillRect(0, 0, 512, 512)
            if (isRuko) {
                // Fasad ruko Jakarta: lantai jelas, beton pemisah, kanopi/balkon, jendela teratur
                for (let fl = 0; fl < 4; fl++) {
                    const y = fl * 128
                    ctx.fillStyle = '#626770'
                    ctx.fillRect(0, y, 512, 24) // pelat beton lantai
                    ctx.fillStyle = '#333944'
                    ctx.fillRect(0, y + 24, 512, 8) // bayangan bawah pelat
                    for (let col = 0; col < 4; col++) {
                        const x = 18 + col * 124
                        const lit = rr() > 0.42
                        ctx.fillStyle = lit ? '#e5b878' : '#1b2433'
                        ctx.fillRect(x, y + 40, 96, 68)
                        ctx.strokeStyle = '#9aa3b0'
                        ctx.lineWidth = 3
                        ctx.strokeRect(x, y + 40, 96, 68)
                        // Mullion tengah jendela
                        ctx.beginPath()
                        ctx.moveTo(x + 48, y + 40)
                        ctx.lineTo(x + 48, y + 108)
                        ctx.stroke()
                    }
                }
            } else {
                // Gedung pencakar langit Jakarta: curtain wall kaca horizontal + spandrel baja
                for (let fl = 0; fl < 16; fl++) {
                    const y = fl * 32
                    ctx.fillStyle = '#1b2230'
                    ctx.fillRect(0, y, 512, 10) // spandrel antar lantai
                    const floorLit = rr() > 0.45
                    for (let seg = 0; seg < 8; seg++) {
                        const x = seg * 64
                        const on = floorLit && rr() > 0.35
                        ctx.fillStyle = on ? (rr() > 0.3 ? '#ffd89a' : '#a8cfff') : '#2a374d'
                        ctx.fillRect(x + 3, y + 10, 58, 20)
                    }
                }
            }
            const t = new CanvasTexture(c)
            t.colorSpace = SRGBColorSpace
            t.wrapS = t.wrapT = RepeatWrapping
            return t
        }

        const rukoTex = makeFacadeTex(true)
        const towerTex = makeFacadeTex(false)
        const rukoMat = new MeshStandardMaterial({
            color: '#c9c4bc',
            map: rukoTex,
            emissive: new Color('#ffbe78'),
            emissiveMap: rukoTex,
            emissiveIntensity: 0.22,
            roughness: 0.82,
            metalness: 0.05,
        })
        const rukoTrimMat = new MeshStandardMaterial({ color: '#7a7e86', roughness: 0.84 })
        const towerMat = new MeshStandardMaterial({
            color: '#8896ad',
            map: towerTex,
            emissive: new Color('#ffcb85'),
            emissiveMap: towerTex,
            emissiveIntensity: 0.26,
            roughness: 0.32,
            metalness: 0.55,
            envMapIntensity: 1.15,
        })
        const towerCrownMat = new MeshStandardMaterial({ color: '#3b4659', roughness: 0.55, metalness: 0.5 })
        const beaconMat = new MeshBasicMaterial({ color: '#ff4d4d' })

        // Deretan ruko bertingkat realistis kiri & kanan (ada parapet atap, kanopi lantai 1, & lis beton!)
        const rukos: [number, number, number, number, number][] = [
            [-28, -0.5, 11, 10.5, 9],
            [-41, -0.5, 12, 12.2, 9],
            [-56, -1.0, 14, 9.8, 10],
            [20,  -0.5, 11, 11.4, 9],
            [33,  -0.5, 13, 13.6, 9.5],
            [49,  -1.0, 14, 10.8, 10],
        ]
        for (const [bx, bz, bw, bh, bd] of rukos) {
            const gR = new Group()
            const body = new Mesh(new BoxGeometry(bw, bh, bd), rukoMat)
            body.position.set(0, bh / 2, 0)
            body.castShadow = body.receiveShadow = true
            gR.add(body)
            // Parapet atap & kanopi lantai dasar biar siluetnya ruko beneran (bukan kubus polos!)
            const roofTrim = new Mesh(new BoxGeometry(bw + 0.5, 0.55, bd + 0.5), rukoTrimMat)
            roofTrim.position.set(0, bh + 0.25, 0)
            gR.add(roofTrim)
            const canopy = new Mesh(new BoxGeometry(bw + 0.2, 0.22, 1.8), rukoTrimMat)
            canopy.position.set(0, 3.3, bd / 2 + 0.85)
            gR.add(canopy)
            gR.position.set(bx, Y0, bz)
            urban.add(gR)
        }

        // Skyline gedung bertingkat Jakarta Barat (berundak/setback, ada penthouse atap & antena menara!)
        const skyline: [number, number, number, number, number, boolean][] = [
            [-115, -108, 22, 42, 18, false],
            [-84,  -118, 20, 58, 18, true],
            [-52,  -130, 22, 48, 18, false],
            [-16,  -142, 24, 68, 20, true],
            [24,   -136, 22, 74, 20, true],
            [62,   -122, 20, 54, 18, false],
            [98,   -112, 24, 46, 20, true],
        ]
        for (const [tx, tz, tw, th, td, hasSpire] of skyline) {
            const gT = new Group()
            const main = new Mesh(new BoxGeometry(tw, th, td), towerMat)
            main.position.set(0, th / 2, 0)
            gT.add(main)
            // Setback lantai atas / mahkota gedung biar siluet Jakarta-nya realistis!
            const crown = new Mesh(new BoxGeometry(tw * 0.72, th * 0.16, td * 0.72), towerCrownMat)
            crown.position.set(0, th + th * 0.08, 0)
            gT.add(crown)
            if (hasSpire) {
                const spire = new Mesh(new BoxGeometry(0.45, 9, 0.45), towerCrownMat)
                spire.position.set(0, th + th * 0.16 + 4.5, 0)
                gT.add(spire)
                const beacon = new Mesh(new BoxGeometry(0.7, 0.7, 0.7), beaconMat)
                beacon.position.set(0, th + th * 0.16 + 9.2, 0)
                gT.add(beacon)
            }
            gT.position.set(tx, Y0, tz)
            urban.add(gT)
        }

        s.add(urban)

        this.house = await createHouse(l)
        this.cinema = await createCinema(l)
        s.add(this.house.group, this.cinema.group)

        // Kabut tipis senja kota & burung melintas
        s.add(createMist(kabut, mist()).mesh)
        s.add(createBirds({ count: quality.small ? 10 : 18, from: [95, 36, -120], to: [-130, 49, -160], seconds: 70, size: 0.95 }))
    }

    get anchors() {
        return this.house.anchors
    }

    override calm(t: number) {
        return smooth(0, 0.05, t) * (this.sisi ? 1 : 1 - antara('worldAwak', t, dekatLayar))
    }

    //selama dibangun: rumah makan di kanan & tulisan di kiri. layar tegak: rumah di atas, tulisan di bawah
    override bingkai(t: number, aspect: number, pose: Pose): [number, number, number] {
        const k = smooth(0.02, 0.13, t) * (1 - smooth(I.start, I.start + 0.07, t))
        //sejauh apa gambar perlu dijauhkan supaya seluruh rumah (±25 m) muat
        const lebar = 2 * Math.hypot(pose.pos.x, pose.pos.z - 4) * lebarPandang(pose.fov, aspect)
        if (!this.sisi) return [0, naik('awak0') * k + antara('worldAwak', t, (l) => (l.tulis ? naik(`awak${l.tulis}`) : 0)), 1 + (Math.max(0.9, 25 / lebar) - 1) * k]
        return [0.165 * k, 0, 1 + (Math.max(1.1, 25 / 0.66 / lebar) - 1) * k]
    }

    //0 = matahari di atas pegunungan, 1 = petang: langit meredup sehingga lampu & layar proyektor menonjol
    private petang(k: number) {
        const m = this.mood
        m.sun.setRGB(3.4, 1.75, 0.85).multiplyScalar(lerp(1, 0.3, k))
        m.ambUp.setRGB(0.56, 0.53, 0.76).multiplyScalar(lerp(1, 0.62, k))
        m.ambDn.setRGB(0.22, 0.18, 0.17).multiplyScalar(lerp(1, 0.55, k))
        m.fogA.setRGB(0.27, 0.25, 0.38).multiplyScalar(lerp(1, 0.75, k))
        m.fogB.setRGB(0.86, 0.45, 0.27).multiplyScalar(lerp(1, 0.55, k))
        this.sky.u.uDim.value = lerp(1, 0.52, k)
        this.sun.intensity = lerp(3.2, 0.9, k)
        this.isi.intensity = lerp(1.15, 0.95, k)
        this.scene.environmentIntensity = lerp(0.8, 0.58, k)
    }

    //gambar di layar mengikuti langkah yang dituju. selama tulisan dibaca layarnya tidak terlihat: saat itulah gambarnya diganti
    private slideHp(t: number) {
        const k = langkahDi(journey.get())
        if (!k) this.slide = t < I.start ? 0 : this.slide
        else if (k.gambar) this.slide = SLIDE[k.id]
        else if (k.tulis === 1 && Math.abs(t - k.t) < 0.005) this.slide = 1
        return this.slide
    }

    update(f: Frame) {
        const v = clamp((f.t - B.start) / (B.end - B.start)) * 5
        this.house.set(v)
        //layar: rancangan digambar bersama lapisan UI, menjadi aplikasi sungguhan saat lapisan frontend dipasang
        //proyektor diredupkan selama layarnya lewat di belakang tulisan, lalu menyala begitu kamera sampai di depannya
        const hp = !this.sisi
        const dekat = hp ? antara('worldAwak', f.t, dekatLayar) : smooth(SAMPAI - 0.045, SAMPAI, f.t) * (1 - smooth(I.end, I.end + 0.025, f.t))
        const nyala = lerp(lerp(0.42, 0.06, smooth(4.2, 4.8, v) * (1 - smooth(I.end, I.end + 0.025, f.t))), 1, dekat)
        //selama dibaca, layarnya tidak berpendar dan sudut gambarnya tidak digelapkan
        this.look.bloomFrom = lerp(1, 8, dekat)
        this.look.vignette = lerp(0.38, hp ? 0 : 0.1, dekat)
        this.look.netral = hp ? dekat : 0
        const gambar = hp ? this.slideHp(f.t) : Math.min(3, Math.floor(clamp((f.t - I.start - 0.09) / (I.end - I.start - 0.09)) * 4))
        this.cinema.set(smooth(0, 0.95, v), smooth(3.1, 3.85, v), gambar, nyala, f.still ? Infinity : f.dt, this.look.netral)
        this.look.fade = smooth(0.925, 0.995, f.t)
        //senja turun sedikit demi sedikit sejak lampu menyala, terang lagi saat kamera naik ke awan
        this.petang((0.3 * smooth(4, 5, v) + 0.7 * smooth(I.start, I.start + 0.1, f.t)) * (1 - smooth(0.88, 0.96, f.t)))
        //baru menyala setelah kamera keluar dari layar monitor, supaya sambungannya tidak terasa
        const masuk = smooth(0, 0.06, f.t)
        this.look.ao = 1.6 * masuk
        this.look.rays = 0.3 * masuk
    }
}

function mist(): Puff[] {
    const r = rng(12)
    const out: Puff[] = []
    for (let i = 0; i < 20; i++) {
        const z = -60 - r() ** 1.4 * 420, w = 90 + r() * 140 - z * 0.12
        out.push({ x: (r() - 0.5) * (240 - z * 1.2), y: 2.5 + r() * 5 - z * 0.008, z, w, h: 9 + r() * 12 - z * 0.02, a: 0.28 + r() * 0.25 })
    }
    return out
}
