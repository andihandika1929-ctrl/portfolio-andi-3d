import { useSyncExternalStore } from 'react'
import { profile } from '../data/profile'
import { progressOf, segmentAt, signAt, TOTAL_VH, WORLD_PHASES, WORLDS, type JourneyState, type SegmentId, type WorldId } from './journey'

//layar tegak (HP, tablet): bagian info tiap dunia dibagi menjadi langkah, satu usapan satu langkah.
//satu langkah = satu gambar selebar layar, atau satu layar tulisan. di laptop gambar dan tulisannya tetap berdampingan
const layarTegak = matchMedia('(max-aspect-ratio: 1/1)')
export const tegak = () => layarTegak.matches

const pantauTegak = (f: () => void) => {
    layarTegak.addEventListener('change', f)
    return () => layarTegak.removeEventListener('change', f)
}
export const useTegak = () => useSyncExternalStore(pantauTegak, tegak)

//bagian gambar aplikasi yang dibidik, satuannya px aplikasi
export type Bidikan = {
    ukuran: readonly [number, number] //lebar & tinggi gambarnya
    x: readonly [number, number] //dari kiri sampai kanan yang harus terlihat
    y: readonly [number, number] //dari atas sampai bawah yang harus terlihat
    sisa: number //di layar yang lebih lebar, kelebihannya masuk ke kiri (1), ke kanan (0), atau dibagi
}

export type Langkah = {
    id: string
    vh: number //jatah gulir
    t: number //tempat kamera berhenti di jalurnya (waktu di dunia itu)
    gambar?: Bidikan
    tulis?: 1 | 2 //1 = masalah + solusi, 2 = hasil + teknologi + tautan
}

const KASIR = [1440, 900] as const, PONSEL = [520, 970] as const

export const LANGKAH: Record<WorldId, readonly Langkah[]> = {
    worldAwak: [
        { id: 'menu', vh: 70, t: 0.672, gambar: { ukuran: KASIR, x: [106, 562], y: [0, 560], sisa: 0 } },
        { id: 'pesanan', vh: 70, t: 0.71, gambar: { ukuran: KASIR, x: [1021, 1440], y: [0, 815], sisa: 1 } },
        { id: 'tulis1', vh: 80, t: 0.75, tulis: 1 },
        { id: 'qris', vh: 70, t: 0.79, gambar: { ukuran: KASIR, x: [704, 1180], y: [0, 712], sisa: 0.5 } },
        { id: 'dashboard', vh: 70, t: 0.83, gambar: { ukuran: KASIR, x: [278, 980], y: [0, 850], sisa: 0 } },
        { id: 'tulis2', vh: 80, t: 0.872, tulis: 2 },
    ],
    //45 px di sekeliling gambarnya = badan ponsel
    worldRoutinely: [
        { id: 'ai', vh: 70, t: 0.672, gambar: { ukuran: PONSEL, x: [-45, 565], y: [-45, 860], sisa: 0.5 } },
        { id: 'tulis1', vh: 80, t: 0.74, tulis: 1 },
        { id: 'kalender', vh: 70, t: 0.805, gambar: { ukuran: PONSEL, x: [-45, 565], y: [-45, 790], sisa: 0.5 } },
        { id: 'tulis2', vh: 80, t: 0.872, tulis: 2 },
    ],
}

const INFO = WORLD_PHASES.info
const dunia = (s: SegmentId): s is WorldId => s in LANGKAH
const jumlah = (id: WorldId) => LANGKAH[id].reduce((n, k) => n + k.vh, 0)

//awal tiap langkah di waktu dunianya (yang terakhir = akhir bagian info)
const BATAS = Object.fromEntries(
    WORLDS.map((id) => {
        let v = 0
        return [id, [0, ...LANGKAH[id].map((k) => (v += k.vh))].map((n) => INFO.start + ((INFO.end - INFO.start) * n) / jumlah(id))]
    }),
) as Record<WorldId, number[]>

//langkah yang sedang dituju. null = di luar bagian info, atau layarnya mendatar
export function langkahDi({ segment: s, local: t }: Pick<JourneyState, 'segment' | 'local'>): Langkah | null {
    if (!tegak() || !dunia(s) || t < INFO.start || t >= INFO.end) return null
    return LANGKAH[s][BATAS[s].findIndex((b) => t < b) - 1] ?? null
}

//tengah satu langkah di waktu dunianya
export function tengah(id: WorldId, langkah: string) {
    const i = LANGKAH[id].findIndex((k) => k.id === langkah)
    return (BATAS[id][i] + BATAS[id][i + 1]) / 2
}

//tempat kamera untuk kemajuan halaman p. selama satu langkah kameranya diam, jadi gambarnya tidak pernah berhenti separuh jalan
export function tempatKamera(p: number) {
    const s = segmentAt(p), k = langkahDi(s)
    return k ? progressOf(s.segment, k.t) : p
}

//nilai tiap langkah di sepanjang jalur kamera, berubah halus di antara dua tempat berhenti
export function antara(id: WorldId, t: number, nilai: (k: Langkah) => number) {
    const halus = (a: number, b: number) => {
        const u = Math.min(1, Math.max(0, (t - a) / (b - a)))
        return u * u * (3 - 2 * u)
    }
    let dari = INFO.start + 0.027, lama = 0
    for (const k of LANGKAH[id]) {
        const n = nilai(k)
        if (t <= k.t) return lama + (n - lama) * halus(dari, k.t)
        dari = k.t
        lama = n
    }
    return lama * (1 - halus(dari, INFO.end + 0.03))
}

//jatah gulir di layar tegak: di luar bagian info sama seperti di laptop, di dalamnya lebih panjang.
//titik = pasangan [kemajuan, gulir] dalam vh
const TITIK: [number, number][] = [[0, 0]]
let lebih = 0
for (const id of WORLDS) {
    const a = progressOf(id, INFO.start) * TOTAL_VH, b = progressOf(id, INFO.end) * TOTAL_VH
    TITIK.push([a, a + lebih])
    lebih += jumlah(id) - (b - a)
    TITIK.push([b, b + lebih])
}
export const TOTAL_TEGAK = TOTAL_VH + lebih
TITIK.push([TOTAL_VH, TOTAL_TEGAK])

function pindah(v: number, dari: 0 | 1, ke: 0 | 1) {
    const i = Math.max(1, TITIK.findIndex((q) => v <= q[dari]))
    const a = TITIK[i - 1], b = TITIK[i]
    return a[ke] + ((v - a[dari]) / (b[dari] - a[dari])) * (b[ke] - a[ke])
}

//letak halaman (0..1 dari atas ke bawah) → kemajuan film, dan sebaliknya
export const keFilm = (g: number) => (tegak() ? pindah(Math.min(1, Math.max(0, g)) * TOTAL_TEGAK, 1, 0) / TOTAL_VH : g)
export const keHalaman = (p: number) => (tegak() ? pindah(Math.min(1, Math.max(0, p)) * TOTAL_VH, 0, 1) / TOTAL_TEGAK : p)

//lorong skill: judulnya, lalu satu papan satu usapan. kamar saat fajar: foto, sertifikat, peta, foto kampung, kontak
const PAPAN = profile.skills.groups.length
const LORONG: [SegmentId, number][] = [['tunnel', 0.06], ...profile.skills.groups.map((_, i): [SegmentId, number] => ['tunnel', signAt(i, PAPAN)])]
const KAMAR: [SegmentId, number][] = [['about', 0.4], ['about', 0.76], ['origin', 0.4], ['origin', 0.78], ['contact', 1]]
const MASUK = 0.2 //kamar mulai dibaca di bagian "about" ini
export const diKamar = ({ segment: s, local: t }: Pick<JourneyState, 'segment' | 'local'>) => tegak() && (s === 'origin' || s === 'contact' || (s === 'about' && t >= MASUK))
export const diLorong = ({ segment: s, local: t }: Pick<JourneyState, 'segment' | 'local'>) => tegak() && s === 'tunnel' && t < 0.92

//bagian yang dibaca selayar demi selayar: letaknya di halaman (vh dari atas), berikut tempat berhenti dan akhir tiap langkahnya
const diHalaman = (id: SegmentId, t: number) => pindah(progressOf(id, t) * TOTAL_VH, 0, 1)
const bagian = (awal: number, akhir: number, daftar: [SegmentId, number][]) => {
    const henti = daftar.map(([id, t]) => diHalaman(id, t))
    return { awal, akhir, langkah: henti.map((h, i) => ({ henti: h, akhir: i + 1 < henti.length ? (h + henti[i + 1]) / 2 : akhir })) }
}
const BAGIAN = [
    ...WORLDS.map((id) => bagian(diHalaman(id, INFO.start), diHalaman(id, INFO.end), LANGKAH[id].map((k) => [id, tengah(id, k.id)]))),
    bagian(diHalaman('worldRoutinely', 0.95), diHalaman('tunnel', 0.92), LORONG),
    bagian(diHalaman('about', MASUK), TOTAL_TEGAK + 1, KAMAR),
]

//peralihan tanpa isi (awan, lalu cahaya putih dan kamar yang belum bertulisan): dilewati sampai ke seberangnya, tidak pernah berhenti di tengahnya
const KOSONG = [
    [diHalaman('worldAwak', 0.94), diHalaman('worldRoutinely', 0.07)],
    [diHalaman('tunnel', 0.92), diHalaman('about', MASUK)],
]

const AMBANG = 6 //vh. usapan yang lebih pendek dari ini dianggap tidak sengaja
const JAUH = 150 //vh. di luar langkah, sentilan terkuat pun tidak melompati proses pembangunannya

//satu usapan paling jauh satu langkah, pelan atau sekuat apa pun: tidak ada gambar yang terlewat, dan tidak pernah macet.
//dari = letak saat jari menyentuh, geser = sejauh apa halamannya terdorong (vh). hasilnya letak yang dipakai film
export function satuLangkah(dari: number, geser: number) {
    const maju = geser > 0, sini = BAGIAN.find((b) => dari >= b.awal && dari < b.akhir)
    if (sini) {
        if (Math.abs(geser) < AMBANG) return dari
        const sebelah = sini.langkah[sini.langkah.findIndex((k) => dari < k.akhir) + (maju ? 1 : -1)]
        if (sebelah) return sebelah.henti
        //sudah di langkah paling ujung: keluar dari bagian info
        dari = maju ? sini.akhir : sini.awal
        geser -= maju ? AMBANG : -AMBANG
    }
    let ke = dari + Math.min(JAUH, Math.max(-JAUH, geser))
    const kosong = KOSONG.find(([a, b]) => ke > a && ke < b)
    if (kosong) ke = kosong[maju ? 1 : 0]
    const tiba = BAGIAN.find((b) => b !== sini && (maju ? dari < b.awal && ke >= b.awal : dari >= b.akhir && ke <= b.akhir))
    return tiba ? tiba.langkah[maju ? 0 : tiba.langkah.length - 1].henti : ke
}

//ruang untuk gambar di layar (px), diukur ui: di bawah menu dan di atas keterangannya
export type Layar = { lebar: number; tinggi: number; atas: number; bawah: number }
let layar: Layar = { lebar: window.innerWidth, tinggi: window.innerHeight, atas: 60, bawah: window.innerHeight - 90 }
const pendengar = new Set<() => void>()

export function aturLayar(o: Layar) {
    if ((Object.keys(o) as (keyof Layar)[]).every((k) => Math.abs(o[k] - layar[k]) < 1)) return false
    layar = o
    for (const f of pendengar) f()
    return true
}

export const useLayar = () =>
    useSyncExternalStore(
        (f) => {
            pendengar.add(f)
            return () => pendengar.delete(f)
        },
        () => layar,
    )

export type Kotak = { x: number; y: number; w: number; h: number }

//letak seluruh gambar di layar (px) untuk satu bidikan. dipakai kamera dan gambar aslinya, jadi keduanya selalu pas
export function letak({ ukuran: [w, h], x: [x0, x1], y: [y0, y1], sisa }: Bidikan): Kotak {
    const ruang = layar.bawah - layar.atas
    const k = Math.min(layar.lebar / (x1 - x0), ruang / (y1 - y0), 1.2)
    const kiri = x0 - (layar.lebar / k - (x1 - x0)) * sisa
    //kalau seluruh tingginya muat, gambarnya ditaruh di tengah
    const turun = Math.max(0, (ruang - (h - 2 * y0) * k) / 2)
    return { x: -kiri * k, y: layar.atas - y0 * k + turun, w: w * k, h: h * k }
}

export const ukuranLayar = () => layar
