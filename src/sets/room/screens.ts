import { CanvasTexture, SRGBColorSpace, Vector4 } from 'three'
import { profile } from '../../data/profile'
import { loadFonts, MONO, pena, roundRect, SANS } from '../../engine/draw'
import { quality } from '../../engine/quality'

export type Screen = { texture: CanvasTexture }

const C = { bg: '#0a1222', bar: '#0e1a30', line: '#1c2c4a', gutter: '#4a5f88', text: '#d3def0', key: '#8fc1ff', str: '#a8e0c8', kw: '#ff9e8f', fn: '#cdb4ff', punc: '#8ea2c6', accent: '#4f8cff' }
const LOGO = 'M322 33L543 475L759.5 42L824.5 42L543 605L322 163L101 605L36 605ZM555 42L771.5 475L988 42L1053 42L771.5 605L490 42ZM146.1 384.8L378 384.8L398.1 442L117.5 442Z'

//w x h = ukuran gambar kerja, k = kerapatannya di tekstur
const canvas = (w: number, h: number, k: number) => {
    const c = document.createElement('canvas')
    c.width = w * k
    c.height = h * k
    const g = pena(c)
    g.scale(k, k)
    const texture = new CanvasTexture(c)
    texture.colorSpace = SRGBColorSpace
    texture.flipY = false
    texture.anisotropy = quality.aniso
    return { g, texture }
}

//layar monitor: kode di kiri, jendela pratinjau di kanan. isinya diambil dari data asli di profile.json.
//kursor & isi pratinjau (dunia proyek pertama) digambar di shader, jadi kanvasnya tidak dikirim ulang
export const EDITOR = { w: 1600, h: 900, atas: 152, baris: 71, kiri: 124, huruf: 42, pratinjau: [1052, 330, 512, 288] } as const
export type Monitor = Screen & {
    kursor: Vector4 //uv: x, y, lebar, tinggi
    pratinjau: Vector4 //uv: pusat x, pusat y, setengah lebar, setengah tinggi
    ketik: Vector4 //uv: awal kolom, awal baris, lebar huruf, tinggi baris
    huruf: number //jumlah huruf kalau diketik dari awal
}

export function createMonitor(): Monitor {
    const { w: W, h: H, atas, baris: lh, kiri, huruf, pratinjau: [px, py, pw, ph] } = EDITOR
    const { g, texture } = canvas(W, H, quality.small ? 1 : 1.6)
    const { identity, skills, worlds } = profile
    const q = (s: string) => `'${s}'`
    type Tok = [string, string]
    const isi = (k: string, v: string): Tok[] => [['    ' + k, C.key], [': ', C.punc], [q(v), C.str], [',', C.punc]]
    const daftar = (k: string, v: string[]): Tok[] => [['    ' + k, C.key], [': [', C.punc], ...v.flatMap((s, i): Tok[] => [[q(s), C.str], [i < v.length - 1 ? ', ' : '', C.punc]]), ['],', C.punc]]
    const baris: Tok[][] = [
        [['const ', C.kw], ['developer', C.fn], [' = {', C.punc]],
        isi('nama', identity.name),
        isi('peran', 'IT Support & Web Dev'),
        isi('asal', identity.origin),
        isi('domisili', identity.location),
        daftar('stack', ['LAN / IP', 'Vue.js']),
        [['}', C.punc]],
        [],
        [['export default ', C.kw], ['developer', C.fn]],
    ]
    const panjang = baris.map((t) => t.reduce((a, [s]) => a + s.length, 0))
    const cw = huruf * 0.6 //huruf JetBrains Mono selalu selebar ini
    const n = panjang.length - 1
    const kursor = new Vector4((kiri + cw * panjang[n] + 5) / W, (atas + n * lh - 26) / H, 4.5 / W, 52 / H)

    const gambar = () => {
        g.fillStyle = C.bg
        g.fillRect(0, 0, W, H)
        //bilah atas + tab
        g.fillStyle = C.bar
        g.fillRect(0, 0, W, 72)
        ;['#ff6b5e', '#f6be4f', '#5fcf6a'].forEach((c, i) => {
            g.fillStyle = c
            g.beginPath()
            g.arc(38 + i * 30, 36, 9, 0, 7)
            g.fill()
        })
        g.fillStyle = C.bg
        g.fillRect(150, 10, 232, 62)
        g.fillStyle = C.accent
        g.fillRect(150, 10, 232, 3)
        g.textBaseline = 'middle'
        g.textAlign = 'left'
        g.fillStyle = '#5aa2ff'
        g.font = `700 25px ${SANS}`
        g.fillText('TS', 174, 43)
        g.fillStyle = C.text
        g.font = `600 27px ${SANS}`
        g.fillText('profil.ts', 220, 42)
        //kode
        g.font = `500 ${huruf}px ${MONO}`
        g.fillStyle = '#101d36'
        g.fillRect(0, atas + n * lh - lh / 2, W, lh)
        baris.forEach((t, i) => {
            const y = atas + i * lh
            g.fillStyle = C.gutter
            g.textAlign = 'right'
            g.font = `500 30px ${MONO}`
            g.fillText(String(i + 1), 84, y)
            g.textAlign = 'left'
            g.font = `500 ${huruf}px ${MONO}`
            let x = kiri
            for (const [s, c] of t) {
                g.fillStyle = c
                g.fillText(s, x, y)
                x += cw * s.length
            }
        })
        //bingkai jendela pratinjau
        g.shadowColor = 'rgba(0,0,0,.55)'
        g.shadowBlur = 46
        g.shadowOffsetY = 16
        roundRect(g, px - 2, py - 50, pw + 4, ph + 52, 14)
        g.fillStyle = '#16264a'
        g.fill()
        g.shadowColor = 'transparent'
        g.shadowBlur = g.shadowOffsetY = 0
        g.fillStyle = '#5aa2ff'
        g.beginPath()
        g.arc(px + 26, py - 25, 6, 0, 7)
        g.fill()
        g.fillStyle = C.text
        g.font = `600 23px ${SANS}`
        g.fillText(worlds.worldAwak.title, px + 46, py - 24)
        g.fillStyle = '#070e1c'
        g.fillRect(px, py, pw, ph)
        //kerangka halaman, terlihat selama dunianya masih dimuat
        g.fillStyle = '#14233f'
        for (const [x, y, w, h] of [[36, 40, 190, 26], [36, 84, 280, 12], [36, 106, 240, 12], [36, 146, 132, 100], [186, 146, 132, 100], [336, 146, 132, 100]]) {
            roundRect(g, px + x, py + y, w, h, 6)
            g.fill()
        }
        //bilah bawah
        g.fillStyle = '#1d4fc4'
        g.fillRect(0, H - 44, W, 44)
        g.fillStyle = '#ffffff'
        g.font = `600 22px ${SANS}`
        g.fillText('main', 30, H - 21)
        g.textAlign = 'right'
        g.fillText('TypeScript', W - 30, H - 21)
        g.textAlign = 'left'
        texture.needsUpdate = true
    }
    gambar()
    void loadFonts().then(gambar)
    return {
        texture,
        kursor,
        pratinjau: new Vector4((px + pw / 2) / W, (py + ph / 2) / H, pw / 2 / W, ph / 2 / H),
        ketik: new Vector4(kiri / W, (atas - lh / 2) / H, cw / W, lh / H),
        huruf: baris.length * 40,
    }
}

//layar HP: kartu kontak
export function createPhone(): Screen {
    const W = 560, H = 1194, { g, texture } = canvas(W, H, quality.small ? 1 : 1.5)
    const { identity, contacts } = profile
    const gambar = () => {
        const l = g.createLinearGradient(0, 0, 0, H)
        l.addColorStop(0, '#12306b')
        l.addColorStop(0.55, '#0b1730')
        l.addColorStop(1, '#070d1a')
        g.fillStyle = l
        g.fillRect(0, 0, W, H)
        g.save()
        g.translate(W / 2, 200)
        g.fillStyle = '#4f8cff'
        g.font = `900 96px ${SANS}`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText('AH', 0, 0)
        g.restore()
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillStyle = '#ffffff'
        g.font = `700 46px ${SANS}`
        g.fillText(identity.name, W / 2, 330)
        g.fillStyle = '#9cc0ff'
        g.font = `500 27px ${SANS}`
        g.fillText(identity.role, W / 2, 380)
        contacts.slice(0, 5).forEach((c, i) => {
            const y = 470 + i * 124
            roundRect(g, 36, y, W - 72, 104, 26)
            g.fillStyle = 'rgba(255,255,255,.09)'
            g.fill()
            g.textAlign = 'left'
            g.fillStyle = '#ffffff'
            g.font = `650 31px ${SANS}`
            g.fillText(c.label, 68, y + 36)
            g.fillStyle = '#a9bbd8'
            let px = 24
            do g.font = `500 ${px}px ${SANS}`
            while (g.measureText(c.text).width > W - 140 && px-- > 15)
            g.fillText(c.text, 68, y + 74)
        })
        texture.needsUpdate = true
    }
    gambar()
    void loadFonts().then(gambar)
    return { texture }
}
