import { reducedMotion } from '../engine/gerak'

type Titik = { x: number; y: number }
const jepit = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

//gambar yang bisa digeser dengan satu jari, dicubit dengan dua jari, dan diketuk dua kali.
//letaknya ditulis langsung ke style, tanpa render ulang
export class Cubit {
    private x = 0
    private y = 0
    private k = 1 //pembesaran sekarang
    private pas = 1 //pembesaran saat seluruh gambarnya muat
    private baca = 1 //pembesaran saat dibuka: hurufnya sudah enak dibaca
    private maks = 2
    private W = 1
    private H = 1
    private jari = new Map<number, Titik>()
    private laju: Titik = { x: 0, y: 0 }
    private usap: Titik = { x: 0, y: 0 }
    private lebih = 0 //seretan ke samping yang sudah melewati tepi gambar
    private mulai = 0 //waktu jari pertama menyentuh
    private ketuk = { ms: 0, x: 0, y: 0 }
    private raf = 0
    private diam = reducedMotion()
    private off: () => void

    constructor(
        private wadah: HTMLElement,
        private gambar: HTMLElement,
        private w: number,
        private h: number,
        private lebar: number | undefined, //lebar bagian gambar yang langsung terlihat saat dibuka
        private ganti: (arah: 1 | -1) => void, //terus diusap ke samping walau sudah di tepi gambar
    ) {
        const o = new AbortController(), pasang = { signal: o.signal }
        wadah.addEventListener('pointerdown', this.turun, pasang)
        wadah.addEventListener('pointermove', this.gerak, pasang)
        wadah.addEventListener('pointerup', this.naik, pasang)
        wadah.addEventListener('pointercancel', this.naik, pasang)
        wadah.addEventListener('wheel', this.roda, { ...pasang, passive: false })
        //safari: cubitan jangan sampai membesarkan seluruh halaman
        wadah.addEventListener('gesturestart', (e) => e.preventDefault(), pasang)
        window.addEventListener('resize', () => this.susun((this.W / 2 - this.x) / this.k / this.w), pasang)
        this.off = () => o.abort()
    }

    //fokus = bagian gambar yang ditaruh di tengah saat dibuka (0 kiri, 1 kanan)
    susun(fokus: number) {
        const { w, h } = this, W = (this.W = this.wadah.clientWidth), H = (this.H = this.wadah.clientHeight)
        this.pas = Math.min(W / w, H / h)
        const penuh = this.lebar ? W / this.lebar : Math.max(W / w, H / h)
        //gambar mendatar selebar atau setinggi layar. gambar ponsel utuh, kecuali HP-nya direbahkan: hampir separuh lebar layar
        this.baca = Math.max(this.pas, Math.min(0.9, w > h ? penuh : W > H ? (W * 0.45) / w : 0))
        this.maks = Math.max(1.7, this.pas * 3)
        this.k = this.baca
        this.x = W / 2 - w * this.k * fokus
        this.y = Math.max(0, (H - h * this.k) / 2)
        this.tulis()
    }

    //tombol + dan -
    besarkan(kali: number) {
        this.zum(this.k * kali, this.W / 2, this.H / 2, true)
    }

    lepas() {
        cancelAnimationFrame(this.raf)
        this.off()
    }

    private tulis(halus = false, samping = 0) {
        const { W, H } = this, lebar = this.w * this.k, tinggi = this.h * this.k
        this.x = lebar <= W ? (W - lebar) / 2 : jepit(this.x, W - lebar, 0)
        this.y = tinggi <= H ? (H - tinggi) / 2 : jepit(this.y, H - tinggi, 0)
        this.gambar.style.transition = halus && !this.diam ? 'transform 0.32s cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none'
        this.gambar.style.transform = `translate(${(this.x + samping).toFixed(2)}px, ${this.y.toFixed(2)}px) scale(${this.k.toFixed(4)})`
    }

    //titik di bawah jari tetap di bawah jari
    private zum(k: number, x: number, y: number, halus = false) {
        const n = jepit(k, this.pas, this.maks), r = n / this.k
        this.x = x - (x - this.x) * r
        this.y = y - (y - this.y) * r
        this.k = n
        this.tulis(halus)
    }

    private di(e: PointerEvent | WheelEvent): Titik {
        const b = this.wadah.getBoundingClientRect()
        return { x: e.clientX - b.left, y: e.clientY - b.top }
    }

    private get tetap() {
        return this.w * this.k <= this.W + 1
    }

    private turun = (e: PointerEvent) => {
        if (e.button) return
        cancelAnimationFrame(this.raf)
        this.wadah.setPointerCapture(e.pointerId)
        this.jari.set(e.pointerId, this.di(e))
        this.laju = { x: 0, y: 0 }
        this.usap = { x: 0, y: 0 }
        this.lebih = 0
        this.mulai = this.jari.size === 1 ? e.timeStamp : 0
    }

    private gerak = (e: PointerEvent) => {
        const lama = this.jari.get(e.pointerId)
        if (!lama) return
        const kini = this.di(e), dx = kini.x - lama.x, dy = kini.y - lama.y
        if (this.jari.size === 2) {
            const [lain] = [...this.jari].filter(([id]) => id !== e.pointerId).map(([, t]) => t)
            const jauh = (a: Titik) => Math.hypot(a.x - lain.x, a.y - lain.y)
            //jari yang satu diam, jadi titik tengahnya bergeser separuh
            this.x += dx / 2
            this.y += dy / 2
            this.zum((this.k * jauh(kini)) / Math.max(1, jauh(lama)), (kini.x + lain.x) / 2, (kini.y + lain.y) / 2)
        } else if (this.jari.size === 1) {
            this.y += dy
            this.usap.x += dx
            this.usap.y += dy
            this.laju = { x: this.laju.x * 0.6 + dx * 0.4, y: this.laju.y * 0.6 + dy * 0.4 }
            this.seret(dx)
            this.tulis(false, this.lebih * 0.35)
        }
        this.jari.set(e.pointerId, kini)
    }

    //gambarnya ikut jari sampai ke tepinya, sisanya dicatat di lebih
    private seret(dx: number) {
        const balik = this.lebih * dx < 0 ? Math.sign(dx) * Math.min(Math.abs(dx), Math.abs(this.lebih)) : 0
        const batas = this.W - this.w * this.k, x = this.x + dx - balik
        const luar = this.tetap ? x - batas / 2 : x - jepit(x, batas, 0)
        this.x = x - luar
        this.lebih += balik + luar
    }

    private naik = (e: PointerEvent) => {
        const t = this.jari.get(e.pointerId)
        if (!t) return
        this.jari.delete(e.pointerId)
        if (this.jari.size) return
        if (!this.mulai) {
            //selesai dicubit: kalau hampir pas, dipaskan sekalian
            if (this.k < this.pas * 1.15) this.zum(this.pas, this.W / 2, this.H / 2, true)
            return
        }
        const { usap, ketuk, lebih, tetap } = this, jauh = Math.hypot(usap.x, usap.y)
        if (e.type === 'pointerup' && jauh < 9 && e.timeStamp - this.mulai < 280) {
            const dua = e.timeStamp - ketuk.ms < 320 && Math.hypot(t.x - ketuk.x, t.y - ketuk.y) < 34
            this.ketuk = { ms: dua ? 0 : e.timeStamp, ...t }
            if (dua) this.zum(this.k > this.baca * 1.2 ? this.pas : this.baca * 1.9, t.x, t.y, true)
            return
        }
        if (lebih || tetap) {
            this.tulis(true)
            if (Math.abs(lebih) > (tetap ? 56 : 80) && Math.abs(usap.x) > Math.abs(usap.y) * 1.4) this.ganti(lebih < 0 ? 1 : -1)
        } else if (!this.diam) this.luncur(performance.now())
    }

    //setelah dilepas gambarnya masih meluncur sebentar
    private luncur(lalu: number) {
        this.raf = requestAnimationFrame((ms) => {
            const n = jepit((ms - lalu) / 16.7, 0, 3), { laju } = this
            this.x += laju.x * n
            this.y += laju.y * n
            laju.x *= 0.94 ** n
            laju.y *= 0.94 ** n
            this.tulis()
            if (Math.hypot(laju.x, laju.y) > 0.15) this.luncur(ms)
        })
    }

    private roda = (e: WheelEvent) => {
        e.preventDefault()
        const { x, y } = this.di(e)
        this.zum(this.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), x, y)
    }
}
