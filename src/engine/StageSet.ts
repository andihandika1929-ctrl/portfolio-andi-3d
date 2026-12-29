import { Color, Scene, type PerspectiveCamera, type ShaderMaterial, type WebGLRenderer } from 'three'
import type { Loader } from './assets'
import type { Director } from './Director'
import type { Pose, Track } from './Track'
import type { Mirror } from '../fx/Mirror'
import { createMood, type Mood } from '../fx/uniforms'

//satu "set film": punya scene, jalur kamera, suasana, dan setelan gambar sendiri
export type Frame = {
    t: number //0..1 di jalur kamera set ini
    dt: number
    time: number
    camera: PerspectiveCamera
    still: boolean //pengunjung memilih "kurangi gerakan"
    director: Director
}

export type Look = {
    exposure: number
    contrast: number
    saturation: number
    shadows: Color //pewarna bagian gelap
    highlights: Color //pewarna bagian terang
    bloom: number
    bloomFrom: number //mulai bersinar di kecerahan ini
    vignette: number
    netral: number //0..1 di HP, tepat di depan gambar aplikasi: tanpa pewarnaan film, jadi warnanya persis gambar asli
    grain: number
    rays: number
    ao: number
    aoRadius: number
    fade: number //0..1 tertutup warna
    fadeColor: Color
}

export const createLook = (o: Partial<Look> = {}): Look => ({
    exposure: 1,
    contrast: 1,
    saturation: 1,
    shadows: new Color(0, 0, 0),
    highlights: new Color(1, 1, 1),
    bloom: 0.5,
    bloomFrom: 1,
    vignette: 0.35,
    netral: 0,
    grain: 0.009,
    rays: 0,
    ao: 1.6,
    aoRadius: 0.8,
    fade: 0,
    fadeColor: new Color(0, 0, 0),
    ...o,
})

export abstract class StageSet {
    readonly scene = new Scene()
    readonly mood: Mood = createMood()
    readonly look: Look = createLook()
    mirror: Mirror | null = null
    udara: ShaderMaterial | null = null //cahaya yang melayang di udara: digambar kecil lalu ditambahkan di tahap akhir
    near = 0.1
    far = 6000
    ready = false //berkas sudah termuat
    warm = false //sudah siap di kartu grafis
    loading: Promise<void> | null = null
    parallax = 0.35 //geser kamera mengikuti mouse (meter)
    handheld = 1 //kuat goyangan halus kamera genggam
    abstract track: Track

    protected abstract build(l: Loader, gl: WebGLRenderer): Promise<void>
    abstract update(f: Frame): void
    //letak gambar di layar: x digeser ke kanan, y ke atas (bagian dari layar), z dijauhkan (1 = tetap)
    bingkai(_t: number, _aspect: number, _pose: Pose): [number, number, number] {
        return [0, 0, 1]
    }

    //perubahan kamera di luar jalurnya (misalnya mendekat pelan saat film dibuka)
    atur(_pose: Pose, _t: number, _dt: number) {}

    //pengali goyangan & geseran kamera di waktu t (0 = diam)
    calm(_t: number) {
        return 1
    }

    //jalur kamera untuk layar tegak (HP), kalau bidikannya harus berbeda
    tegak: Track | null = null

    //set dengan lebih dari satu jalur kamera menimpa ini
    trackAt(_t: number, tegak: boolean): Track {
        return (tegak && this.tegak) || this.track
    }

    load(l: Loader, gl: WebGLRenderer): Promise<void> {
        this.loading ??= this.build(l, gl).then(() => {
            this.ready = true
        })
        return this.loading
    }

    //ukuran layar berubah (piksel sebenarnya)
    setSize(_w: number, _h: number) {}
    //jalur kamera disusun ulang untuk bentuk layar & letak tulisan yang sekarang (lihat film/zona.ts)
    jalur(_aspect: number) {}
}
