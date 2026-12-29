import Lenis from 'lenis'
import { reducedMotion } from '../engine/gerak'
import { journey } from './journey'
import { keFilm, keHalaman, satuLangkah, tegak, TOTAL_TEGAK } from './langkah'

const batas = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
const halus = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

//penggerak scroll: posisi halaman → progres perjalanan. Lenis hanya menghaluskan roda mouse
export class Scroll {
    private lenis = reducedMotion() ? null : new Lenis({ autoRaf: false, smoothWheel: true, lerp: 0.1 })
    private limit = batas()
    private lebar = window.innerWidth
    private tinggi = window.innerHeight
    //HP tegak: letak halaman (px) dan letak filmnya (vh) saat jari menyentuh. berlaku sampai halamannya benar-benar diam
    private usapan: { y: number; dari: number } | null = null
    private disentuh = false
    private tunda = 0
    private bingkai = 0
    private off = new AbortController()

    constructor(awal: number) {
        history.scrollRestoration = 'manual'
        const pasang = { passive: true, signal: this.off.signal }
        //ditunggu satu bingkai lagi: kalau HP-nya sempat tersendat, gulirannya mungkin belum selesai
        const diam = () => {
            clearTimeout(this.tunda)
            cancelAnimationFrame(this.bingkai)
            this.tunda = window.setTimeout(() => (this.bingkai = requestAnimationFrame(() => this.rapikan())), 140)
        }
        const sync = () => {
            journey.setProgress(keFilm(this.letak()))
            if (this.usapan) diam()
        }
        window.addEventListener('scroll', sync, pasang)
        const sentuh = (e: TouchEvent) => {
            this.disentuh = e.touches.length > 0
            if (e.type !== 'touchstart') diam()
            else if (e.touches.length === 1) this.usapan = tegak() ? this.mulai() : null
        }
        for (const n of ['touchstart', 'touchend', 'touchcancel'] as const) window.addEventListener(n, sentuh, pasang)
        //ukuran layar berubah: progres dipertahankan (abaikan bilah alamat HP yang muncul/hilang)
        const ukur = () => {
            const p = journey.get().progress
            const besar = window.innerWidth !== this.lebar || Math.abs(window.innerHeight - this.tinggi) > this.tinggi * 0.25
            this.lebar = window.innerWidth
            this.tinggi = window.innerHeight
            this.limit = batas()
            if (besar) this.to(p, true)
            else sync()
        }
        window.addEventListener('resize', ukur, pasang)
        this.to(awal, true)
    }

    private mulai() {
        const di = keHalaman(journey.get().progress), y = window.scrollY, h = window.innerHeight
        //sentilan beruntun bisa mendorong halaman sampai ke ujungnya padahal filmnya belum. disamakan dulu, supaya usapan ini punya ruang
        if (Math.min(y, this.limit - y) < h && Math.abs(y - di * this.limit) > h) this.pindah(di * this.limit)
        return { y: window.scrollY, dari: di * TOTAL_TEGAK }
    }

    //letak yang dipakai film (0..1). selama diusap, halamannya boleh terdorong jauh tapi filmnya hanya maju satu langkah
    private letak() {
        const { usapan: u, limit } = this, y = window.scrollY
        return u ? satuLangkah(u.dari, ((y - u.y) / limit) * TOTAL_TEGAK) / TOTAL_TEGAK : y / limit
    }

    //halamannya sudah diam: letaknya disamakan dengan filmnya. tidak terlihat, karena semua isinya menempel di layar
    private rapikan() {
        if (this.disentuh || !this.usapan) return
        this.usapan = null
        const y = keHalaman(journey.get().progress) * this.limit
        if (Math.abs(y - window.scrollY) > 1) this.pindah(y)
    }

    private pindah(y: number) {
        this.lenis?.resize()
        this.lenis?.scrollTo(y, { immediate: true, force: true })
        window.scrollTo({ top: y, behavior: 'instant' })
    }

    raf(ms: number) {
        this.lenis?.raf(ms)
    }

    //loncat = langsung, selain itu digulirkan halus
    to(p: number, loncat = false, detik?: number) {
        this.limit = batas()
        this.usapan = null
        const y = keHalaman(p) * this.limit
        if (this.lenis && !loncat) {
            const duration = detik ?? Math.min(2.4, 0.7 + Math.abs(y - window.scrollY) / 3200)
            this.lenis.resize()
            this.lenis.scrollTo(y, { duration, easing: halus, force: true })
            return
        }
        this.pindah(y)
        journey.setProgress(p)
    }

    //dikunci saat menu atau jendela kredit terbuka
    lock(ya: boolean) {
        if (ya) this.lenis?.stop()
        else this.lenis?.start()
        document.documentElement.style.overflow = ya ? 'hidden' : ''
    }

    dispose() {
        clearTimeout(this.tunda)
        cancelAnimationFrame(this.bingkai)
        this.off.abort()
        this.lenis?.destroy()
    }
}
