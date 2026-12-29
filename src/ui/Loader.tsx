import { useEffect, useState } from 'react'
import { profile } from '../data/profile'
import { film, useFilm } from '../film/film'
import { cx } from './bits'

const { loader } = profile.ui
const MIN = 1100 //layar pembuka paling singkat tampil selama ini (md)

declare global {
    interface Window {
        rayap(ms: number): number //angka yang merayap pelan sejak halaman dibuka (skrip di index.html)
    }
}

//layar pembuka (rangkanya di index.html): garis & angka mengikuti kemajuan memuat yang sebenarnya,
//lalu kelima kolomnya naik bergantian seperti di website profesional
function pembuka(el: HTMLElement) {
    const angka = el.querySelector('.intro-angka')!
    const awal = performance.now()
    let n = Number(el.style.getPropertyValue('--p')), lalu = awal, id = 0
    el.dataset.lanjut = '1' //skrip di index.html berhenti, angkanya diteruskan dari sini
    const jalan = (ms: number) => {
        const dt = Math.min(0.1, Math.max(0, (ms - lalu) / 1000)), { ready, percent } = film.state
        lalu = ms
        const dasar = window.rayap(ms), beda = (ready ? 100 : dasar + ((100 - dasar) * percent) / 100) - n
        n = Math.min(100, n + Math.max(0, beda) * (1 - Math.exp(-dt * 6)) + (ready ? dt * 40 : 0))
        el.style.setProperty('--p', n.toFixed(2))
        angka.textContent = Math.floor(n) + '%'
        el.setAttribute('aria-valuenow', String(Math.floor(n)))
        if (n < 100 || ms - awal < MIN) {
            id = requestAnimationFrame(jalan)
            return
        }
        el.classList.add('is-buka')
        film.buka()
        setTimeout(() => el.remove(), 1500)
    }
    id = requestAnimationFrame(jalan)
    return () => cancelAnimationFrame(id)
}

export default function Loader() {
    const tutup = useFilm((s) => s.cover)
    const [lama, setLama] = useState(false)

    useEffect(() => {
        const el = document.getElementById('muat')
        return el ? pembuka(el) : film.buka()
    }, [])

    //tulisan "menyiapkan" hanya muncul kalau penutupnya bertahan lama
    useEffect(() => {
        if (!tutup) {
            setLama(false)
            return
        }
        const t = setTimeout(() => setLama(true), 700)
        return () => clearTimeout(t)
    }, [tutup])

    return (
        <div className={cx('tutup', tutup && 'is-on')} aria-hidden={!tutup}>
            <p className={cx(lama && 'is-on')} role="status">
                {lama ? loader.slow : ''}
            </p>
        </div>
    )
}
