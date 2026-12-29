import { CanvasTexture, SRGBColorSpace } from 'three'
import { pena } from '../../engine/draw'

//papan cahaya satu kelompok skill: judul besar dan daftar isinya (semua dari data profil)
export const SIGN = { w: 3, h: 1.8 }

export function signTexture(judul: string, isi: string[]) {
    const c = document.createElement('canvas')
    const W = (c.width = 1280), H = (c.height = 768)
    const x = pena(c)
    x.fillStyle = '#02050c'
    x.fillRect(0, 0, W, H)
    //garis cahaya di sisi kiri
    x.fillStyle = '#5b96ff'
    x.shadowColor = '#2f6bff'
    x.shadowBlur = 34
    x.fillRect(58, 74, 9, H - 148)
    x.shadowBlur = 26
    x.shadowColor = 'rgba(90,150,255,.85)'
    x.fillStyle = '#f2f7ff'
    x.textBaseline = 'alphabetic'
    x.font = '400 158px Anton, Impact, sans-serif'
    const J = judul.toUpperCase()
    const lebar = x.measureText(J).width
    if (lebar > W - 190) x.font = `400 ${Math.floor((158 * (W - 190)) / lebar)}px Anton, Impact, sans-serif`
    x.fillText(J, 112, 218)
    //isi dua kolom kalau banyak
    const dua = isi.length > 5
    const baris = dua ? Math.ceil(isi.length / 2) : isi.length
    const tinggi = Math.min(92, 430 / baris)
    x.shadowBlur = 12
    x.shadowColor = 'rgba(90,150,255,.5)'
    isi.forEach((t, i) => {
        const kol = dua ? Math.floor(i / baris) : 0, br = dua ? i % baris : i
        const px = 114 + kol * 590, py = 322 + br * tinggi
        x.fillStyle = '#7fb0ff'
        x.beginPath()
        x.arc(px + 8, py - 15, 7, 0, 7)
        x.fill()
        x.fillStyle = '#d8e6ff'
        let u = 46
        x.font = `500 ${u}px "Inter Variable", Inter, sans-serif`
        while (x.measureText(t).width > (dua ? 520 : 1040) && u > 26) x.font = `500 ${--u}px "Inter Variable", Inter, sans-serif`
        x.fillText(t, px + 36, py)
    })
    const t = new CanvasTexture(c)
    t.flipY = false
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return t
}
