import { useState } from 'react'
import { getWorld, profile } from '../data/profile'
import type { WorldId } from '../film/journey'
import { letak, useLayar, type Langkah } from '../film/langkah'
import { cx } from './bits'
import { alamat, bukaGambar, fotoAplikasi } from './Penampil'

const { viewer } = profile.ui

export const Kaca = () => (
    <svg className="ikon" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <circle cx="8.6" cy="8.6" r="5.6" />
        <path d="m13 13 4 4M6.2 8.6H11M8.6 6.2V11" />
    </svg>
)

//HP tegak: satu gambar aplikasi selebar layar. kamera berhenti tepat di depannya, lalu gambar aslinya tampil persis di atasnya.
//gambar asli ini digambar browser, jadi selalu setajam layar HP-nya, sekuat apa pun kartu grafisnya
export default function Gambar({ id, langkah, on, muat }: { id: WorldId; langkah: Langkah; on: boolean; muat: boolean }) {
    useLayar() //dihitung ulang kalau ukuran layarnya berubah
    const [siap, setSiap] = useState(false)
    const p = getWorld(id), bidikan = langkah.gambar!, { file, label } = p.shots[langkah.id]
    const i = p.images.findIndex((g) => g.file === file), g = p.images[i]
    const { x, y, w, h } = letak(bidikan)
    const buka = () => bukaGambar(p.images.map(fotoAplikasi), i, (bidikan.x[0] + bidikan.x[1]) / 2 / g.width)
    return (
        <figure className={cx('gambar', on && 'is-on')}>
            <div className="gambar-bingkai">
                {/* sudut layar ponsel membulat, sama dengan bentuknya di dunia 3d */}
                <div className={cx('gambar-asli', siap && 'is-siap')} style={{ left: x, top: y, width: w, height: h, borderRadius: g.width < g.height ? w * 0.1 : 0 }} onClick={buka}>
                    {muat && <img src={alamat(g)} alt={g.alt} decoding="async" draggable={false} onLoad={(e) => void e.currentTarget.decode().then(() => setSiap(true), () => setSiap(true))} />}
                </div>
            </div>
            <figcaption className="keterangan">
                <p>
                    <span className="redup">
                        {p.title}
                        {p.note && `, ${p.note}`}
                    </span>
                    <strong>{label}</strong>
                </p>
                <button type="button" className="tombol" onClick={buka} aria-label={`${viewer.enlarge} ${viewer.image}: ${label}`}>
                    <Kaca />
                    {viewer.enlarge}
                </button>
            </figcaption>
        </figure>
    )
}
