import { HalfFloatType, NoToneMapping, PCFShadowMap, PerspectiveCamera, Quaternion, SRGBColorSpace, Vector3, WebGLRenderer, WebGLRenderTarget, type Light, type Material, type Mesh, type Object3D, type Texture } from 'three'
import { applyMood, U } from '../fx/uniforms'
import { Post } from '../fx/Post'
import type { Loader } from './assets'
import { Jam } from './Jam'
import { Ketajaman } from './Ketajaman'
import { lens } from './lens'
import { reducedMotion } from './gerak'
import { kuatkan, quality } from './quality'
import type { Frame, StageSet } from './StageSet'
import { cicil, susun } from './susun'
import { createPose } from './Track'

//potongan film: progres halaman a..b memakai set ini, waktu jalur kamera t0..t1
export type Cut = { set: StageSet; a: number; b: number; t0: number; t1: number }

const right = new Vector3(), up = new Vector3(), fwd = new Vector3(), UP = new Vector3(0, 1, 0)
const qr = new Quaternion()
const HANGAT = 31 //lapisan khusus untuk pemanasan

//sutradara: memilih set yang tampil, menggerakkan kamera, lalu menggambar
export class Director {
    readonly gl: WebGLRenderer
    readonly camera = new PerspectiveCamera(38, 1, 0.1, 6000)
    readonly pose = createPose()
    private peek = new PerspectiveCamera()
    private peekPose = createPose()
    private post: Post
    private cuts: Cut[] = []
    private raf = 0
    private last = 0
    private time = 12
    private laju = 0 //kecepatannya per detik
    private mouse = { tx: 0, ty: 0, x: 0, y: 0 }
    private still = reducedMotion()
    //adegan digambar di resolusi sendiri, lepas dari ukuran kanvas
    private ketajaman: Ketajaman
    private scale = 1 //lebar gambar adegan : lebar kanvas
    private kanvas = { x: 1, y: 1 }
    private jam: Jam
    private giliran = 0
    private lewat = 0 //bingkai ke berapa yang dilewati karena sedang hemat, dan lamanya
    private terlewat = 0
    private terakhir: StageSet | null = null
    private busy = 0 //sedang menyiapkan adegan lain di latar
    private kecil = new WebGLRenderTarget(8, 8, { type: HalfFloatType, samples: quality.msaa })
    private size = { w: 1, h: 1 }
    private efek: Promise<void> //shader efek lensa, disusun selagi berkas diunduh
    private off: (() => void)[] = []
    current: Cut | null = null
    t = 0 //waktu jalur kamera di set yang sedang tampil
    gelap = [0, 0, 0, 0.5, 0.5] //gelap lembut di belakang tulisan: kiri, kanan, bawah (0..1), letak tepinya, dan lebar peralihannya
    waiting = false //set yang diminta belum siap
    shown = 0 //progres yang sedang diperlihatkan (diperhalus)
    jauh = 0 //jarak yang masih harus ditempuh kamera ke tujuannya
    //di atas 0: kamera meluncur sendiri ke tempat berhenti berikutnya, makin besar makin cepat
    pegas: () => number = () => 0
    jeda = false //layarnya sedang tertutup penuh, tidak perlu digambar
    hemat: () => boolean = () => false //layarnya hampir tertutup: selama kameranya diam cukup digambar 15 kali per detik
    //dipakai alat pemeriksa: kamera bebas & waktu beku
    override: { p: number[]; l: number[]; fov?: number; g?: [number, number, number] } | null = null
    frozen: number | null = null
    //sebelum & sesudah tiap bingkai (lenis, label, dll.)
    before: ((time: number) => void) | null = null
    after: ((d: Director) => void) | null = null

    constructor(
        private canvas: HTMLCanvasElement,
        private progress: () => number,
    ) {
        this.gl = new WebGLRenderer({ canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' })
        kuatkan(this.gl.getContext())
        this.gl.outputColorSpace = SRGBColorSpace
        this.gl.toneMapping = NoToneMapping
        this.gl.shadowMap.enabled = true
        this.gl.shadowMap.type = PCFShadowMap
        this.gl.info.autoReset = false
        this.gl.debug.checkShaderErrors = import.meta.env.DEV //pemeriksaan shader hanya perlu saat pengembangan
        this.camera.layers.enable(1)
        this.peek.layers.enable(1)
        this.post = new Post(this.gl, this.camera)
        this.jam = new Jam(this.gl)
        this.ketajaman = new Ketajaman(this.jam)
        this.resize()
        this.efek = susun(this.gl, () => this.post.coba())

        const move = (e: PointerEvent) => {
            if (e.pointerType === 'touch' || this.still) return
            this.mouse.tx = (e.clientX / window.innerWidth) * 2 - 1
            this.mouse.ty = 1 - (e.clientY / window.innerHeight) * 2
        }
        const leave = () => {
            this.mouse.tx = this.mouse.ty = 0
        }
        //bilah alamat HP yang muncul/hilang tidak mengubah ukuran kanvas, jadi diabaikan
        const size = () => {
            const { w, h } = this.size
            if (canvas.clientWidth !== w || canvas.clientHeight !== h) this.resize()
        }
        window.addEventListener('pointermove', move, { passive: true })
        document.documentElement.addEventListener('pointerleave', leave)
        window.addEventListener('resize', size)
        this.off.push(
            () => window.removeEventListener('pointermove', move),
            () => document.documentElement.removeEventListener('pointerleave', leave),
            () => window.removeEventListener('resize', size),
        )
    }

    setCuts(c: Cut[]) {
        this.cuts = c
        this.shown = this.progress()
    }

    get set() {
        return this.waiting ? null : (this.current?.set ?? null)
    }

    private cutAt(p: number) {
        return this.cuts.find((c) => p <= c.b) ?? this.cuts[this.cuts.length - 1]
    }

    //set yang dibutuhkan posisi halaman sekarang
    need() {
        return this.cutAt(this.progress())?.set ?? null
    }

    //muat satu set lalu siapkan shader, tekstur, dan bentuknya di kartu grafis
    //pelan = dicicil per bingkai supaya adegan yang sedang ditonton tidak tersendat
    async prepare(set: StageSet, l: Loader, pelan = false) {
        this.busy++
        try {
            await Promise.all([set.load(l, this.gl), this.efek])
            await this.siapkan(set, pelan)
        } finally {
            this.busy--
        }
    }

    private async siapkan(set: StageSet, pelan: boolean) {
        this.ukuranSet(set)
        //shader disusun untuk kanvas antara (bukan layar), supaya tidak disusun ulang saat pertama tampil
        if (pelan) await cicil(this.gl, set.scene, this.camera, this.kecil)
        else {
            this.gl.setRenderTarget(this.kecil)
            const siap = susun(this.gl, () => this.gl.render(set.scene, this.camera))
            this.gl.setRenderTarget(null)
            await siap
        }
        if (set.udara) await susun(this.gl, () => this.post.cobaUdara(set.udara!))
        const seen = new Set<Texture>()
        set.scene.traverse((o) => {
            const m = (o as Mesh).material as (Material & Record<string, unknown>) | undefined
            if (!m || Array.isArray(m)) return
            for (const v of Object.values(m)) if ((v as Texture)?.isTexture) seen.add(v as Texture)
            const u = (m as { uniforms?: Record<string, { value: unknown }> }).uniforms
            if (u) for (const v of Object.values(u)) if ((v?.value as Texture)?.isTexture && (v.value as Texture).image) seen.add(v.value as Texture)
        })
        for (const t of seen) {
            if (t.isRenderTargetTexture) continue
            this.gl.initTexture(t)
            if (pelan) await new Promise((r) => setTimeout(r))
        }
        if (pelan) {
            this.post.hangatkan()
            await this.hangatkan(set)
        }
        set.warm = true
    }

    //gambar beberapa benda per bingkai ke kanvas kecil: bentuknya terkirim ke kartu grafis sebelum adegannya tampil.
    //yang masih disembunyikan (belum waktunya dibangun) ikut, supaya tidak tersendat saat pertama muncul
    private async hangatkan(set: StageSet) {
        const cam = new PerspectiveCamera(40, 1, set.near, set.far), o = createPose()
        set.trackAt(0, false).sample(0, o)
        cam.position.copy(o.pos)
        cam.lookAt(o.look)
        cam.updateMatrixWorld()
        cam.layers.set(HANGAT)
        const benda: Object3D[] = [], lampu: Object3D[] = []
        set.scene.traverse((b) => {
            if ((b as Light).isLight) lampu.push(b)
            else if ((b as Mesh).geometry) benda.push(b)
        })
        for (const q of lampu) q.layers.enable(HANGAT)
        for (let i = 0; i < benda.length; i += 5) {
            await new Promise((r) => requestAnimationFrame(r))
            const grup = benda.slice(i, i + 5), cull = grup.map((b) => b.frustumCulled)
            for (const b of grup) {
                b.layers.enable(HANGAT)
                b.frustumCulled = false
            }
            set.update({ t: 0, dt: 0, time: this.time, camera: cam, still: this.still, director: this })
            applyMood(set.mood)
            const buka: Object3D[] = []
            for (const b of grup) for (let o: Object3D | null = b; o; o = o.parent) if (!o.visible) buka.push(o)
            for (const o of buka) o.visible = true
            this.gl.setRenderTarget(this.kecil)
            this.gl.shadowMap.needsUpdate = true
            this.gl.render(set.scene, cam)
            this.gl.setRenderTarget(null)
            for (const o of buka) o.visible = false
            grup.forEach((b, k) => {
                b.layers.disable(HANGAT)
                b.frustumCulled = cull[k]
            })
        }
        for (const q of lampu) q.layers.disable(HANGAT)
    }

    //kanvas selalu selebar piksel layar yang sebenarnya
    resize() {
        const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight
        const pr = Math.min(window.devicePixelRatio || 1, quality.kanvas)
        const x = Math.max(1, Math.floor(w * pr)), y = Math.max(1, Math.floor(h * pr))
        this.size = { w, h }
        this.kanvas = { x, y }
        this.ketajaman.kanvas = (x * y) / 1e6
        this.gl.setPixelRatio(pr)
        this.gl.setSize(w, h, false)
        this.post.setSize(x, y)
        this.camera.aspect = w / h
        this.dalam()
        for (const c of this.cuts) c.set.setSize(x, y)
        this.susunJalur()
    }

    //letak tulisan atau bentuk layar berubah: semua jalur kamera dihitung ulang
    susunJalur() {
        for (const c of this.cuts) c.set.jalur(this.size.w / this.size.h)
        this.lewat = 3 //bingkai berikutnya pasti digambar
    }

    //resolusi adegan dari jatah pikselnya
    private dalam() {
        this.setScale(Math.min(quality.rapat, Math.sqrt(this.ketajaman.luas / this.ketajaman.kanvas)))
    }

    setScale(s: number) {
        const { x, y } = this.kanvas, { luwes, paling, kanvas } = this.ketajaman, m = luwes ? Math.max(s, Math.sqrt(paling / kanvas)) : s
        this.scale = s
        U.uRes.value.set(Math.max(2, Math.round(x * s)), Math.max(2, Math.round(y * s)))
        this.post.setDalam(U.uRes.value.x, U.uRes.value.y, Math.max(2, Math.round(x * m)), Math.max(2, Math.round(y * m)))
        if (!luwes) for (const c of this.cuts) this.ukuranCermin(c.set)
    }

    private ukuranSet(set: StageSet) {
        set.setSize(this.kanvas.x, this.kanvas.y)
        this.ukuranCermin(set)
    }

    //pantulan air tidak perlu ikut dirapatkan
    private ukuranCermin(set: StageSet) {
        const s = this.ketajaman.luwes ? 0.8 : Math.min(1, this.scale)
        set.mirror?.setSize(this.kanvas.x * s, this.kanvas.y * s)
    }

    start() {
        const loop = (ms: number) => {
            this.raf = requestAnimationFrame(loop)
            this.before?.(ms)
            if (this.jeda) {
                this.last = ms
                return
            }
            const jeda = (ms - this.last) / 1000 || 0.016
            this.last = ms
            this.frame(Math.min(0.1, jeda))
            if (this.ketajaman.hitung(jeda, this.busy > 0, this.frozen !== null || document.hidden || this.waiting)) this.dalam()
        }
        this.raf = requestAnimationFrame(loop)
    }

    stop() {
        cancelAnimationFrame(this.raf)
    }

    jump() {
        this.shown = this.progress()
        this.laju = 0
        this.mouse.x = this.mouse.y = 0
        this.post.gelap = [...this.gelap]
    }

    frame(dt: number) {
        const goal = this.progress(), w = this.still ? 0 : this.pegas()
        if (w) {
            //pegas yang tidak memantul: berangkat pelan, sampai pelan, dan tidak pernah lewat dari tujuannya
            const d = this.shown - goal, maks = w * Math.abs(d), e = Math.exp(-w * dt)
            const v = Math.min(maks, Math.max(-maks, this.laju)), y = v + w * d
            this.shown = goal + (d + y * dt) * e
            this.laju = (v - y * w * dt) * e
        } else {
            const beda = (goal - this.shown) * (this.still ? 1 : 1 - Math.exp(-dt * 9))
            this.shown += beda
            this.laju = dt ? beda / dt : 0
        }
        if (Math.abs(goal - this.shown) < 1e-5) this.shown = goal
        this.jauh = Math.abs(goal - this.shown)
        if (this.ketajaman.gerakkan(Math.abs(goal - this.shown) > 2e-4, dt)) this.dalam()
        const p = this.shown
        const cut = this.cutAt(p)
        if (!cut) return
        this.current = cut
        //"kurangi gerakan": air, daun, dan burung ikut diam
        this.time = this.frozen ?? this.time + (this.still ? 0 : dt)
        this.t = cut.t0 + (cut.t1 - cut.t0) * Math.min(1, Math.max(0, (p - cut.a) / (cut.b - cut.a)))
        this.waiting = !cut.set.warm
        this.lewat = this.jauh === 0 && this.hemat() ? (this.lewat + 1) % 4 : 0
        this.terlewat = this.waiting ? 0 : this.terlewat + dt
        if (!this.waiting && !this.lewat) {
            this.draw(cut.set, this.t, this.terlewat)
            this.terlewat = 0
        }
        this.after?.(this)
    }

    //kamera untuk set & waktu tertentu
    aim(set: StageSet, t: number, dt: number) {
        const cam = this.camera, o = this.pose, a = this.size.w / this.size.h
        set.trackAt(t, a < 1).sample(t, o)
        set.atur(o, t, dt)
        if (this.override) {
            o.pos.fromArray(this.override.p)
            o.look.fromArray(this.override.l)
            o.fov = this.override.fov ?? 38
            o.roll = 0
        }
        cam.fov = lens(o.fov, a)
        cam.near = set.near
        cam.far = set.far
        cam.up.copy(UP)
        cam.position.copy(o.pos)
        cam.lookAt(o.look)

        const m = this.mouse
        const k = 1 - Math.exp(-dt * 3)
        m.x += (m.tx - m.x) * k
        m.y += (m.ty - m.y) * k
        const diam = this.override ? 1 : set.calm(t)
        const amp = set.parallax * diam
        right.set(1, 0, 0).applyQuaternion(cam.quaternion)
        up.set(0, 1, 0).applyQuaternion(cam.quaternion)
        cam.position.addScaledVector(right, m.x * amp).addScaledVector(up, m.y * amp * 0.6)
        cam.lookAt(o.look)
        //napas kamera genggam: sangat halus
        if (!this.still && !this.override) {
            const s = this.time, g = set.handheld * diam
            qr.setFromAxisAngle(UP, (Math.sin(s * 0.43) + 0.6 * Math.sin(s * 0.97 + 1.3)) * 0.0011 * g)
            cam.quaternion.multiply(qr)
            qr.setFromAxisAngle(right.set(1, 0, 0), (Math.sin(s * 0.57 + 2) + 0.5 * Math.sin(s * 1.21)) * 0.0009 * g)
            cam.quaternion.multiply(qr)
        }
        if (o.roll) cam.quaternion.multiply(qr.setFromAxisAngle(fwd.set(0, 0, 1), o.roll))
        //geser gambar tanpa memutar kamera (seperti lensa shift), supaya bangunan tidak tertutup tulisan
        const [x, y, z] = this.override ? (this.override.g ?? [0, 0, 1]) : set.bingkai(t, a, o)
        cam.setViewOffset(a, 1, (-(z - 1) / 2 - x * z) * a, -(z - 1) / 2 + y * z, a * z, z)
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
    }

    //gambar satu set ke tekstur dari kamera diam (dipakai layar monitor di kamar)
    snapshot(set: StageSet, t: number, to: WebGLRenderTarget, fov: number, aspect: number) {
        const cam = this.peek, o = this.peekPose
        set.trackAt(t, this.size.w < this.size.h).sample(t, o)
        Object.assign(cam, { fov, aspect, near: set.near, far: set.far })
        cam.up.copy(UP)
        cam.position.copy(o.pos)
        cam.lookAt(o.look)
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
        set.update({ t, dt: 0, time: this.time, camera: cam, still: this.still, director: this })
        applyMood(set.mood)
        U.uPaparan.value = set.look.exposure
        set.mirror?.render(this.gl, set.scene, cam)
        this.gl.shadowMap.needsUpdate = true
        const old = this.gl.getRenderTarget()
        this.gl.setRenderTarget(to)
        this.gl.clear()
        this.gl.render(set.scene, cam)
        this.gl.setRenderTarget(old)
    }

    private draw(set: StageSet, t: number, dt: number) {
        this.gl.info.reset()
        this.jam.mulai((U.uRes.value.x * U.uRes.value.y) / 1e6)
        U.uTime.value = this.time
        this.aim(set, t, dt)
        const f: Frame = { t, dt, time: this.time, camera: this.camera, still: this.still, director: this }
        set.update(f)
        applyMood(set.mood)
        U.uPaparan.value = set.look.exposure
        //HP: pantulan dan bayangan bergantian, satu bingkai satu
        const semua = !quality.small || set !== this.terakhir, genap = this.giliran++ % 2 === 0
        this.terakhir = set
        this.gl.shadowMap.autoUpdate = semua || genap
        if (semua || !genap) set.mirror?.render(this.gl, set.scene, this.camera)
        const k = 1 - Math.exp(-dt * 3.2)
        this.gelap.forEach((g, i) => {
            const lama = this.post.gelap[i]
            this.post.gelap[i] = Math.abs(g - lama) < 0.003 ? g : lama + (g - lama) * k
        })
        this.post.render(set.scene, set.look, set.mood.sunDir, set.udara)
        this.jam.selesai()
    }

    dispose() {
        this.stop()
        this.kecil.dispose()
        for (const f of this.off) f()
        this.post.dispose()
        this.gl.dispose()
    }
}
