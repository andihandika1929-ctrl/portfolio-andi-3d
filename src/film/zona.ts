import type { Zona } from '../engine/lens'
import { WORLD_PHASES, type JourneyState } from './journey'
import { langkahDi, tegak } from './langkah'

//ruang kosong untuk gambar di samping (atau di atas) tiap blok tulisan.
//ui mengukur letak tulisannya lalu mencatat di sini, kamera tiap adegan membidik supaya isinya pas di ruang itu.
//jadi gambar tidak pernah tertutup tulisan, di laptop maupun HP ukuran apa pun
export type NamaZona = 'hero' | 'awak0' | 'awak1' | 'awak2' | 'routinely0' | 'routinely1' | 'routinely2' | 'about1' | 'about2' | 'origin1' | 'origin2' | 'contact'

export const zona = {} as Record<NamaZona, Zona>
for (const n of ['hero', 'awak0', 'awak1', 'awak2', 'routinely0', 'routinely1', 'routinely2', 'origin1', 'origin2', 'contact'] as const) zona[n] = [0.46, 0.97, 0.1, 0.92]
for (const n of ['about1', 'about2'] as const) zona[n] = [0.04, 0.54, 0.1, 0.92]

//tinggi tengah ruang gambar, dihitung dari tengah layar (0.1 = 10% layar di atas tengah)
export const naik = (n: NamaZona) => 0.5 - (zona[n][2] + zona[n][3]) / 2

//bagian info dibagi dua layar baca: masalah + solusi, lalu hasil + teknologi + tautan.
//waktu di bawah ini untuk layar mendatar, layar tegak memakai langkah.ts
const INFO = WORLD_PHASES.info
export const TENGAH = INFO.start + (INFO.end - INFO.start) * 0.55
//kamera sampai di gambarnya dulu (SAMPAI), tulisannya menyusul (BACA). kalau terbalik, gambarnya lewat di belakang tulisan
export const SAMPAI = INFO.start + 0.068
export const BACA = INFO.start + 0.062
//di HP bagian tentang & asal juga dibagi dua: foto lalu sertifikat, peta lalu foto tempat
export const TAHAP2 = { about: 0.55, origin: 0.56 }

//blok tulisan yang sedang tampil
export function zonaKini({ segment: s, local: t }: JourneyState): NamaZona | null {
    if (s === 'hero') return t < 0.86 ? 'hero' : null
    if (s === 'worldAwak' || s === 'worldRoutinely') {
        const n = s === 'worldAwak' ? 'awak' : 'routinely'
        if (t < 0.03 || t > INFO.end + 0.01) return null
        if (tegak() && t >= INFO.start) {
            const k = langkahDi({ segment: s, local: t })
            return k?.tulis ? `${n}${k.tulis}` : null
        }
        return `${n}${t < INFO.start + 0.012 ? 0 : t < TENGAH ? 1 : 2}`
    }
    if (s === 'about') return t > 0.2 && t < 0.92 ? (t < TAHAP2.about ? 'about1' : 'about2') : null
    if (s === 'origin') return t > 0.24 && t < 0.92 ? (t < TAHAP2.origin ? 'origin1' : 'origin2') : null
    if (s === 'contact') return t > 0.26 ? 'contact' : null
    return null
}
