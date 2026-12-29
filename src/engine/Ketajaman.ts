import type { Jam } from './Jam'
import { quality } from './quality'

const JEDA = 0.22 //detik diam sebelum gambarnya dijernihkan
const jepit = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

//ketajaman gambar mengikuti kekuatan perangkat. satuannya juta piksel.
//selama digulir gambarnya harus lancar, begitu berhenti gambarnya harus jernih: saat itulah orang membaca dan melihat foto
export class Ketajaman {
    //ukuran boleh berubah kapan saja tanpa tersendat: kanvas adegan dipesan sekali, hanya sebagiannya yang dipakai
    readonly luwes = !quality.ao
    kanvas = 1 //juta piksel layar
    private min = quality.luas[1]
    private maks = quality.luas[2]
    private gerak = quality.luas[0]
    private jernih = 0
    private tenang = 0
    private biaya = 0 //milidetik kartu grafis per juta piksel
    private batas = this.maks
    private d: number[] = []
    private g: number[] = []
    private jeda = 0
    private lancar = 0
    private semula = { rata: 0, luas: 0 }

    constructor(private jam: Jam) {}

    get diam() {
        return this.luwes && this.tenang > JEDA
    }

    get luas() {
        return this.diam ? Math.max(this.gerak, this.jernih) : this.gerak
    }

    get paling() {
        return Math.min(this.maks, this.kanvas * quality.rapat ** 2)
    }

    //dipanggil sebelum menggambar. true = ukurannya berubah
    gerakkan(bergerak: boolean, dt: number) {
        const dulu = this.luas, sudah = this.diam
        this.tenang = bergerak ? 0 : this.tenang + dt
        if (this.diam && !sudah) {
            const { biaya, kanvas } = this
            //setajam layar selama masih 30 gambar per detik, lebih rapat lagi kalau kartu grafisnya longgar
            this.jernih = Math.min(this.paling, biaya ? Math.max(Math.min(kanvas, 30 / biaya), 15 / biaya) : Math.min(kanvas, this.gerak * 1.6))
        }
        return this.luas !== dulu
    }

    //dipanggil sesudah menggambar. true = ukurannya berubah
    hitung(dt: number, sibuk: boolean, abaikan: boolean) {
        const ms = this.jam.ambil()
        if (abaikan || dt > 0.25) {
            this.d.length = this.g.length = 0
            return false
        }
        const dulu = this.luas
        if (this.luwes && this.jam.ada) this.ikuti(ms)
        else if (!this.diam) this.raba(dt, ms, sibuk)
        return this.luas !== dulu
    }

    //ada stopwatch: ukuran mengikuti waktu kartu grafis sedikit demi sedikit, jadi tidak pernah terlihat melompat
    private ikuti(ms: number) {
        if (!ms) return
        this.g.push(ms / this.jam.luas)
        if (this.g.length < 10) return
        this.biaya = this.g.sort((a, b) => a - b)[5]
        this.g.length = 0
        const cukup = jepit(12.5 / this.biaya, this.min, this.paling), g = this.gerak
        if (this.diam) {
            this.gerak = cukup
            if (this.biaya * this.jernih > 38) this.jernih = 30 / this.biaya
        } else if (cukup < g * 0.92) this.gerak = Math.max(cukup, g * 0.65)
        else if (cukup > g * 1.1) this.gerak = Math.min(cukup, g * 1.12)
    }

    //tersendat: piksel dikurangi sesuai besarnya keterlambatan, dikembalikan kalau tidak menolong (layar memang 30 gambar per detik)
    //lancar: piksel ditambah selama kartu grafis masih longgar. tanpa stopwatch cukup sekali dicoba, dibatalkan kalau menjadi berat
    private raba(dt: number, ms: number, sibuk: boolean) {
        const { d, g, semula } = this
        if (this.jeda > 0) {
            this.jeda--
            return
        }
        d.push(dt)
        if (ms) g.push(ms)
        if (d.length < 60) return
        //rata-rata tanpa 6 bingkai terlambat, supaya sendatan sesaat tidak ikut dihitung
        const rata = d.sort((a, b) => a - b).slice(0, 54).reduce((a, b) => a + b) / 54
        const kartu = g.length > 20 ? g.sort((a, b) => a - b)[Math.floor(g.length * 0.6)] : 0
        d.length = g.length = 0
        const berat = rata > (sibuk ? 0.03 : 0.0185) //di bawah ±55 gambar per detik
        if (semula.rata) {
            const gagal = this.gerak < semula.luas ? berat && rata > semula.rata * 0.94 : berat || rata > semula.rata * 1.1
            semula.rata = 0
            if (gagal) {
                if (this.gerak > semula.luas) this.batas = semula.luas
                this.gerak = semula.luas
                this.jeda = 900
                return
            }
        }
        if (berat && this.gerak > this.min) {
            //keterlambatan yang bukan karena kartu grafis tidak akan tertolong oleh gambar yang lebih kecil
            if (kartu && kartu < 9) return
            this.batas = this.gerak * 0.95
            this.coba(rata, Math.max(this.min, this.gerak * jepit(kartu ? 12.5 / kartu : 0.0165 / rata, 0.4, 0.8)))
        } else if (!sibuk && !berat && this.gerak < this.batas * 0.92) {
            if (kartu ? kartu < 8 : !this.jam.ada && rata < 0.0175 && ++this.lancar === 3) this.coba(rata, Math.min(this.batas, this.gerak * (kartu ? Math.min(1.5, 10 / kartu) : 1.6)))
        }
    }

    private coba(rata: number, luas: number) {
        this.semula = { rata, luas: this.gerak }
        this.jeda = 12
        this.gerak = luas
    }
}
