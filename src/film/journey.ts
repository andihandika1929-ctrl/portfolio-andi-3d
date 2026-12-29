import { useSyncExternalStore } from 'react'

//bagian perjalanan, urut dari atas ke bawah halaman
export type SegmentId = 'hero' | 'portalIn' | 'worldAwak' | 'worldRoutinely' | 'tunnel' | 'portalOut' | 'about' | 'origin' | 'contact'

//vh = jatah scroll, 100 = satu tinggi layar
export const SEGMENTS: readonly { id: SegmentId; vh: number }[] = [
    { id: 'hero', vh: 130 },
    { id: 'portalIn', vh: 90 },
    { id: 'worldAwak', vh: 360 },
    { id: 'worldRoutinely', vh: 360 },
    { id: 'tunnel', vh: 240 },
    { id: 'portalOut', vh: 80 },
    { id: 'about', vh: 120 },
    { id: 'origin', vh: 120 },
    { id: 'contact', vh: 100 },
]

export const TOTAL_VH = SEGMENTS.reduce((n, s) => n + s.vh, 0)

export type Range = { start: number; end: number }

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

//awal & akhir tiap bagian dalam progres 0..1
const RANGES = (() => {
    const r = {} as Record<SegmentId, Range>
    let acc = 0
    for (const s of SEGMENTS) {
        const start = acc / TOTAL_VH
        acc += s.vh
        r[s.id] = { start, end: acc / TOTAL_VH }
    }
    return r
})()

export const segmentRange = (id: SegmentId): Range => RANGES[id]
export const segmentIndex = (id: SegmentId) => SEGMENTS.findIndex((s) => s.id === id)

//progres halaman untuk titik tertentu di dalam satu bagian
export const progressOf = (id: SegmentId, local = 0) => RANGES[id].start + (RANGES[id].end - RANGES[id].start) * clamp01(local)

//bagian + progres lokal (0..1) untuk progres halaman tertentu
export function segmentAt(progress: number): { segment: SegmentId; local: number } {
    const p = clamp01(progress)
    const s = SEGMENTS.find((q) => p < RANGES[q.id].end) ?? SEGMENTS[SEGMENTS.length - 1]
    const r = RANGES[s.id]
    return { segment: s.id, local: clamp01((p - r.start) / (r.end - r.start)) }
}

//2 dunia proyek, urut sesuai perjalanan (Post Now tidak dicantumkan, keputusan pengguna 14 Des 2026)
export const WORLDS = ['worldAwak', 'worldRoutinely'] as const
export type WorldId = (typeof WORLDS)[number]

//pembagian waktu di dalam satu dunia (progres lokal 0..1)
//arrive = kamera tiba, build = 5 lapisan dibangun, info = jeda baca, depart = pindah ke dunia berikutnya
export const WORLD_PHASES = {
    arrive: { start: 0, end: 0.12 },
    build: { start: 0.12, end: 0.6 },
    info: { start: 0.6, end: 0.9 },
    depart: { start: 0.9, end: 1 },
} as const satisfies Record<string, Range>

export type WorldPhase = keyof typeof WORLD_PHASES

export function phaseAt(local: number): WorldPhase {
    if (local < WORLD_PHASES.arrive.end) return 'arrive'
    if (local < WORLD_PHASES.build.end) return 'build'
    if (local < WORLD_PHASES.info.end) return 'info'
    return 'depart'
}

//papan skill di lorong dilewati satu per satu di antara dua waktu ini (sebelumnya: judul bagian)
export const SIGN_PHASE: Range = { start: 0.13, end: 0.89 }
//waktu papan ke-i tepat di depan kamera
export const signAt = (i: number, jumlah: number) => SIGN_PHASE.start + ((SIGN_PHASE.end - SIGN_PHASE.start) * (i + 0.62)) / jumlah

//5 lapisan aplikasi, urut dari bawah ke atas (urutan pembangunan)
export const LAYERS = ['ui', 'database', 'backend', 'frontend', 'deploy'] as const
export type LayerId = (typeof LAYERS)[number]

//progres lokal saat lapisan ke-i mulai & selesai dibangun
export function layerRange(i: number): Range {
    const { start, end } = WORLD_PHASES.build
    const step = (end - start) / LAYERS.length
    return { start: start + step * i, end: start + step * (i + 1) }
}

export type JourneyState = {
    progress: number //0..1 seluruh halaman
    segment: SegmentId //bagian yang sedang aktif
    local: number //0..1 di dalam bagian itu
}

let state: JourneyState = { progress: 0, segment: 'hero', local: 0 }
const listeners = new Set<() => void>()

export const journey = {
    get: (): JourneyState => state,

    //dipanggil penggerak scroll setiap posisi scroll berubah
    setProgress(progress: number) {
        const p = clamp01(progress)
        if (p === state.progress) return
        state = { progress: p, ...segmentAt(p) }
        for (const fn of listeners) fn()
    },

    subscribe(fn: () => void) {
        listeners.add(fn)
        return () => {
            listeners.delete(fn)
        }
    },
}

//hook untuk UI. selector sebaiknya mengembalikan nilai sederhana (string/angka/boolean) yang jarang berubah
export function useJourney<T>(selector: (s: JourneyState) => T): T {
    return useSyncExternalStore(
        journey.subscribe,
        () => selector(state),
        () => selector(state),
    )
}
