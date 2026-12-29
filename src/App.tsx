import { useEffect, useRef, type CSSProperties } from 'react'
import { profile } from './data/profile'
import { film, useFilm } from './film/film'
import { TOTAL_VH, useJourney } from './film/journey'
import { langkahDi, TOTAL_TEGAK } from './film/langkah'
import { Luar } from './ui/bits'
import Captions from './ui/Captions'
import Labels from './ui/Labels'
import Loader from './ui/Loader'
import Nav from './ui/Nav'
import Penampil from './ui/Penampil'
import './ui/ui.css'

function Panggung() {
    const ref = useRef<HTMLCanvasElement>(null)
    const gagal = useFilm((s) => s.failed)
    const gambar = useJourney((s) => !!langkahDi(s)?.gambar) //HP: satu gambar sedang memenuhi layar
    useEffect(() => {
        if (ref.current) film.start(ref.current)
    }, [])
    return (
        <>
            <canvas ref={ref} className="panggung" aria-hidden="true" hidden={gagal} />
            {gagal && (
                <div className="cadangan">
                    <p hidden={gambar}>
                        {profile.ui.loader.failed}{' '}
                        <Luar className="tautan" href={profile.site.href}>
                            {profile.site.label}
                        </Luar>
                    </p>
                </div>
            )}
        </>
    )
}

export default function App() {
    return (
        <>
            <Panggung />
            <Nav />
            <Captions />
            <Labels />
            <Loader />
            <Penampil />
            <div aria-hidden="true" className="penyangga" style={{ '--panjang': TOTAL_VH + 100, '--tegak': TOTAL_TEGAK + 100 } as CSSProperties} />
        </>
    )
}
