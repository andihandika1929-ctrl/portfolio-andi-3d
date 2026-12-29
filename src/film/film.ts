import { useSyncExternalStore } from 'react'
import { reducedMotion } from '../engine/gerak'
import type { Dunia } from './dunia'
import { journey, progressOf, segmentAt, type JourneyState, type SegmentId } from './journey'
import { diKamar, diLorong, langkahDi } from './langkah'
import { Scroll } from './scroll'
import { zona, zonaKini } from './zona'

//mesin 3d diunduh terpisah: layar pembuka tampil lebih dulu tanpa menunggunya
const unduh = import('./dunia')
unduh.catch(() => {}) //kegagalannya ditangani di start()

//satu film untuk seluruh halaman:
//kamar malam → menembus monitor → Awak Punyo → Kelarin → lorong skill → kamar saat fajar
export type FilmState = {
    ready: boolean //adegan pertama siap ditonton
    open: boolean //layar pembuka sudah menyingkir, tulisan boleh masuk
    percent: number
    cover: boolean //layar ditutup sebentar (loncat jauh, atau adegan berikutnya belum siap)
    failed: boolean //perangkat tidak bisa menampilkan 3d
    //HP tegak: kamera hampir sampai di tempat berhentinya (tulisan boleh masuk), lalu benar-benar diam (gambar aslinya boleh tampil)
    near: boolean
    still: boolean
}

let state: FilmState = { ready: false, open: false, percent: 0, cover: false, failed: false, near: false, still: false }
const pendengar = new Set<() => void>()
const ubah = (o: Partial<FilmState>) => {
    if (Object.entries(o).every(([k, v]) => state[k as keyof FilmState] === v)) return
    state = { ...state, ...o }
    for (const f of pendengar) f()
}

export function useFilm<T>(pilih: (s: FilmState) => T): T {
    return useSyncExternalStore(
        (f) => {
            pendengar.add(f)
            return () => pendengar.delete(f)
        },
        () => pilih(state),
        () => pilih(state),
    )
}

//gelap lembut di belakang tulisan yang sedang tampil: kiri, kanan, bawah, letak tepi, lebar peralihan.
//saat judul, gelapnya melebar halus. saat membaca, gelapnya berhenti tepat di tepi gambar supaya gambarnya tetap terang
const batas = { nilai: 0.45 }
function gelapUntuk(j: JourneyState): number[] {
    const n = zonaKini(j), lorong = j.segment === 'tunnel' && j.local < 0.9
    const baca = n && /[12]$/.test(n)
    if (window.innerWidth > window.innerHeight) {
        if (n && baca) return n.startsWith('about') ? [0, 1, 0, zona[n][1] - 0.03, 0.26] : n === 'origin1' ? [1, 0, 0, zona[n][0] + 0.05, 0.085] : [1, 0, 0, zona[n][0] + 0.035, 0.34]
        return [lorong ? (j.local < 0.12 ? 0.75 : 0) : !n ? 0 : n === 'hero' ? 0.5 : 0.86, 0, 0, 0.74, 0.74]
    }
    if (n) batas.nilai = 1 - zona[n][3]
    else if (lorong) batas.nilai = j.local < 0.12 ? 0.4 : 0.26
    return [0, 0, lorong ? 0.9 : !n ? 0 : baca || n === 'contact' ? 0.98 : 0.86, batas.nilai + 0.11, 0.18]
}

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms))
//sisa jarak kamera (dalam progres halaman) saat dianggap diam
const DIAM = 3e-4
//HP tegak: tulisan baru boleh masuk kalau kameranya sudah hampir sampai.
//di depan bingkai dinding dan meja, kameranya sudah hampir diam jauh sebelum itu
function sampai(s: JourneyState, { jauh, shown }: Dunia['director']) {
    if (langkahDi(s)) return jauh < 1.4e-3
    if (diKamar(s)) return jauh < (s.segment === 'contact' ? 0.02 : 6.5e-3)
    if (diLorong(s)) return jauh < 0.012
    return segmentAt(shown).segment === s.segment //bagian yang mengikuti gulir: cukup adegannya sudah berganti
}

class Film {
    private dunia: Dunia | null = null
    private scroll: Scroll | null = null
    private loncat = false

    get state() {
        return state
    }

    //layar pembuka mulai menyingkir: kamar dinyalakan, tulisan menyusul sesaat kemudian
    buka() {
        if (!state.ready || state.open) return
        this.scroll?.lock(false)
        this.dunia?.sets.room.nyalakan()
        setTimeout(() => ubah({ open: true }), 400)
    }

    async start(canvas: HTMLCanvasElement) {
        if (this.scroll) return
        const p = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('p')) || 0 : 0
        this.scroll = new Scroll(p)
        //gulir dikunci selama memuat, supaya film selalu terbuka dari adegan pertama
        this.scroll.lock(true)
        try {
            const { Dunia } = await unduh
            const dunia = (this.dunia = new Dunia(canvas)), d = dunia.director
            canvas.addEventListener('webglcontextlost', (e) => {
                e.preventDefault()
                d.stop()
                this.gagal()
            })
            d.before = (ms) => {
                this.scroll?.raf(ms)
                d.gelap = gelapUntuk(journey.get())
            }
            d.after = () => {
                //adegan berikutnya belum selesai dimuat → layar ditutup dulu
                const cover = this.loncat || d.waiting
                ubah({ cover, near: !cover && sampai(journey.get(), d), still: !cover && d.jauh < DIAM })
                dunia.label()
            }
            await dunia.siapkan(
                (persen) => !state.ready && ubah({ percent: Math.max(state.percent, Math.min(99, Math.round(persen))) }),
                () => ubah({ ready: true, percent: 100 }),
            )
        } catch (e) {
            console.error(e)
            this.gagal()
        }
    }

    //perangkat tidak bisa menampilkan 3d: tulisannya tetap bisa dibaca sambil digulir
    private gagal() {
        if (state.failed) return
        ubah({ failed: true, ready: true, cover: false, near: true, still: true })
        const jalan = (ms: number) => {
            this.scroll?.raf(ms)
            requestAnimationFrame(jalan)
        }
        requestAnimationFrame(jalan)
    }

    //pindah ke bagian lain (menu, titik navigasi, "lewati perjalanan")
    async go(id: SegmentId, local = 0) {
        const s = this.scroll
        if (!s) return
        const p = progressOf(id, local)
        const dekat = Math.abs(p - journey.get().progress) < 0.09
        if (state.failed || !state.open || dekat) return s.to(p, state.failed)
        //jauh: tutup layar, loncat, lalu buka lagi (bukan ngebut melewati semua dunia)
        this.loncat = true
        ubah({ cover: true })
        await tunggu(420)
        s.to(p, true)
        this.dunia?.director.jump()
        await tunggu(120)
        this.loncat = false
    }

    //"Lihat proyek" di pembuka: kamera terbang sendiri menembus layar monitor ke proyek pertama
    terbang() {
        const p = progressOf('worldAwak', 0.07)
        if (state.failed || reducedMotion()) return void this.go('worldAwak', 0.07)
        this.scroll?.to(p, false, 4.4)
    }

    lock(ya: boolean) {
        this.scroll?.lock(ya)
    }

    //gambar dibuka penuh: dunianya tertutup, jadi berhenti digambar supaya HP tidak panas
    jeda(ya: boolean) {
        this.lock(ya)
        if (this.dunia) this.dunia.director.jeda = ya
    }

    //letak tulisan berubah: kamera membidik ulang ke ruang yang kosong
    susunJalur() {
        this.dunia?.director.susunJalur()
    }

    //pegangan untuk alat pemeriksa gambar (hanya saat pengembangan)
    alat() {
        const dunia = () => this.dunia
        return {
            get d() {
                return dunia()?.director
            },
            get sets() {
                return dunia()?.sets
            },
            ready: new Promise<void>((r) => {
                const cek = () => (state.open ? r() : setTimeout(cek, 50))
                cek()
            }),
            set: (p: number) => {
                this.scroll?.to(p, true)
                dunia()?.director.jump()
            },
            pose: (o: Dunia['director']['override']) => {
                const d = dunia()?.director
                if (d) d.override = o
            },
            info: () => {
                const r = dunia()?.director.gl.info.render
                return { calls: r?.calls, tris: r?.triangles }
            },
            progressOf,
            warm: () => !!this.dunia && Object.values(this.dunia.sets).every((s) => s.warm),
        }
    }
}

export const film = new Film()
if (import.meta.env.DEV) Object.defineProperty(window, '__film', { configurable: true, get: () => (window as { __alat?: unknown }).__alat ?? ((window as { __alat?: unknown }).__alat = film.alat()) })
