import { useRef } from 'react'
import { profile, type StopId } from '../data/profile'
import { film, useFilm } from '../film/film'
import { segmentIndex, useJourney, type SegmentId } from '../film/journey'
import { langkahDi } from '../film/langkah'
import { cx, Luar } from './bits'
import { Logo } from './Logo'

const { nav } = profile.ui

//titik berhenti tiap bagian: tempat tulisannya sudah tampil penuh
const STOPS: [StopId, number][] = [
    ['hero', 0],
    ['worldAwak', 0.07],
    ['worldRoutinely', 0.07],
    ['tunnel', 0.06],
    ['about', 0.45],
    ['origin', 0.42],
    ['contact', 1],
]
const BERHENTI = Object.fromEntries(STOPS) as Record<StopId, number>
const pergi = (id: StopId) => void film.go(id, BERHENTI[id])

//bagian peralihan dihitung sebagai bagian sesudahnya
const titik = (s: SegmentId): StopId => (s === 'portalIn' ? 'worldAwak' : s === 'portalOut' ? 'about' : s)

const MENU: [StopId, string][] = [
    ['worldAwak', nav.projects],
    ['tunnel', nav.stops.tunnel],
    ['about', nav.stops.about],
    ['contact', nav.stops.contact],
]

export default function Nav() {
    const siap = useFilm((s) => s.open)
    const kini = useJourney((s) => titik(s.segment))
    const awal = useJourney((s) => s.segment === 'hero' && s.local < 0.86)
    const gambar = useJourney((s) => !!langkahDi(s)?.gambar) //HP: satu gambar sedang memenuhi layar
    const lewat = useJourney((s) => segmentIndex(s.segment) <= segmentIndex('tunnel')) && !gambar
    const menu = useRef<HTMLDialogElement>(null)
    const buka = () => {
        menu.current?.showModal()
        film.lock(true)
    }
    const pilih = (id: StopId) => {
        menu.current?.close()
        film.lock(false) //dibuka sekarang juga: kalau menunggu menunya selesai menutup, gulirannya ikut dibatalkan
        pergi(id)
    }
    const cocok = (id: StopId) => kini === id || (id === 'worldAwak' && kini === 'worldRoutinely')

    return (
        <>
            <header className={cx('kepala', siap && 'is-on', gambar && 'is-gambar')}>
                <button type="button" className={cx('merek', !awal && 'is-nama')} onClick={() => pergi('hero')} aria-label={`${profile.identity.name}, ${nav.home}`}>
                    <Logo />
                    <span aria-hidden="true">{profile.identity.name}</span>
                </button>
                <nav aria-label={nav.label} className="menu">
                    {MENU.map(([id, teks]) => (
                        <button key={id} type="button" aria-current={cocok(id) ? 'true' : undefined} onClick={() => pergi(id)}>
                            {teks}
                        </button>
                    ))}
                    <Luar className="tombol tipis" href={profile.site.href}>
                        {profile.site.label}
                    </Luar>
                </nav>
                <button type="button" className="buka-menu" onClick={buka} aria-label={nav.open} aria-haspopup="dialog">
                    <i />
                    <i />
                </button>
            </header>

            <dialog ref={menu} className="menu-hp" onClose={() => film.lock(false)} aria-label={nav.label} data-lenis-prevent>
                <button type="button" className="tutup-menu" onClick={() => menu.current?.close()} aria-label={nav.close}>
                    <i />
                    <i />
                </button>
                <ul>
                    {STOPS.map(([id]) => (
                        <li key={id}>
                            <button type="button" className="judul" aria-current={kini === id ? 'true' : undefined} onClick={() => pilih(id)}>
                                {nav.stops[id]}
                            </button>
                        </li>
                    ))}
                </ul>
                <Luar className="tombol" href={profile.site.href}>
                    {profile.site.label}
                </Luar>
            </dialog>

            <nav className={cx('titik', siap && 'is-on')} aria-label={nav.progress}>
                {STOPS.map(([id]) => (
                    <button key={id} type="button" aria-current={kini === id ? 'step' : undefined} onClick={() => pergi(id)}>
                        <span>{nav.stops[id]}</span>
                        <i aria-hidden="true" />
                    </button>
                ))}
            </nav>

            <button type="button" className={cx('lewati', awal && 'is-awal', siap && lewat && 'is-on')} tabIndex={siap && lewat ? 0 : -1} onClick={() => pergi('about')}>
                {nav.skip}
            </button>
        </>
    )
}
