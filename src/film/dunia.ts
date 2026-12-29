import { Vector3 } from 'three'
import { Loader } from '../engine/assets'
import { Director, type Cut } from '../engine/Director'
import type { StageSet } from '../engine/StageSet'
import { Plaza } from '../sets/plaza/Plaza'
import { Room } from '../sets/room/Room'
import { Tunnel } from '../sets/tunnel/Tunnel'
import { Valley } from '../sets/valley/Valley'
import { labelAnchors } from './anchors'
import { journey, LAYERS, layerRange, segmentRange, WORLD_PHASES } from './journey'
import { diKamar, diLorong, langkahDi, tempatKamera, type Langkah } from './langkah'

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms))
const v = new Vector3()
const LUNCUR = { gambar: 7.4, jauh: 6, kamar: 5 } //kamar = juga lorong skill. di HP, kamera berpindah ke langkah berikutnya dalam ±0,8 detik (sesama gambar) sampai ±1,2 detik

//bagian berat dari film: mesin 3d dan keempat adegannya.
//film.ts mengunduhnya terpisah, supaya layar pembuka bisa tampil lebih dulu
export class Dunia {
    readonly sets = { room: new Room(), valley: new Valley(), plaza: new Plaza(), tunnel: new Tunnel() }
    readonly director: Director

    constructor(canvas: HTMLCanvasElement) {
        const { room, valley, plaza, tunnel } = this.sets
        this.director = new Director(canvas, () => tempatKamera(journey.get().progress))
        let lalu: Langkah | null = null, laju = 0
        this.director.pegas = () => {
            const s = journey.get(), k = langkahDi(s)
            if (k && k !== lalu) laju = k.gambar && lalu?.gambar ? LUNCUR.gambar : LUNCUR.jauh
            lalu = k
            return k ? laju : diKamar(s) || diLorong(s) ? LUNCUR.kamar : 0
        }
        //HP: gambar aslinya menutupi hampir seluruh layar, jadi kartu grafisnya boleh istirahat
        this.director.hemat = () => !!langkahDi(journey.get())?.gambar
        room.world = valley
        const r = segmentRange
        const cuts: Cut[] = [
            { set: room, a: 0, b: r('portalIn').end, t0: 0, t1: 0.9999 },
            { set: valley, a: r('worldAwak').start, b: r('worldAwak').end, t0: 0, t1: 1 },
            { set: plaza, a: r('worldRoutinely').start, b: r('worldRoutinely').end, t0: 0, t1: 1 },
            { set: tunnel, a: r('tunnel').start, b: r('tunnel').end, t0: 0, t1: 1 },
            { set: room, a: r('portalOut').start, b: 1, t0: 1, t1: 2 },
        ]
        this.director.setCuts(cuts)
    }

    //adegan yang sedang dilihat dimuat dulu, sisanya menyusul satu per satu di latar
    async siapkan(kabar: (persen: number) => void, siap: () => void) {
        const d = this.director, sisa = new Set<StageSet>(Object.values(this.sets))
        const pertama = d.need() ?? this.sets.room
        //0-78% = berkas diunduh, sisanya = shader & tekstur disiapkan (lamanya tidak bisa diketahui, jadi angkanya merayap)
        let berkas = 0
        const awal = performance.now()
        const rayap = setInterval(() => kabar(berkas * 78 + 20 * (1 - Math.exp(-(performance.now() - awal) / 4200))), 60)
        await d.prepare(pertama, new Loader((p) => (berkas = p.done / Math.max(p.total, 1)))).finally(() => clearInterval(rayap))
        sisa.delete(pertama)
        d.resize()
        d.start()
        await tunggu(120)
        siap()
        while (sisa.size) {
            const s = [d.need(), ...sisa].find((x) => x && sisa.has(x))!
            sisa.delete(s)
            await d.prepare(s, new Loader(), true).catch((e) => console.error(e))
        }
    }

    //label lapisan: titik 3d di bangunan → posisi di layar
    label() {
        const d = this.director, { valley, plaza } = this.sets
        const dunia = d.set === valley ? 'worldAwak' : d.set === plaza ? 'worldRoutinely' : null
        labelAnchors.world = dunia
        if (!dunia) return
        const anchors = d.set === valley ? valley.anchors : plaza.anchors
        const w = window.innerWidth, h = window.innerHeight, akhir = WORLD_PHASES.build.end
        LAYERS.forEach((id, i) => {
            const a = labelAnchors.points[id], g = layerRange(i)
            v.copy(anchors[id]).project(d.camera)
            a.x = (v.x * 0.5 + 0.5) * w
            a.y = (0.5 - v.y * 0.5) * h
            const muncul = Math.min(1, Math.max(0, (d.t - g.start) / (g.end - g.start)) * 3)
            const hilang = 1 - Math.min(1, Math.max(0, (d.t - akhir - 0.005) / 0.02))
            const depan = v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.95
            a.show = depan ? muncul * hilang : 0
        })
    }
}
