import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { film } from '../film/film'
import { journey, type JourneyState, type SegmentId } from '../film/journey'
import { profile } from '../data/profile'

export const cx = (...n: (string | false | null | undefined)[]) => n.filter(Boolean).join(' ')

//urutan muncul bergantian, dibaca css lewat var(--i)
export const urut = (i: number) => ({ '--i': i }) as CSSProperties

//judul yang naik dari balik tirai
export function Tirai({ i, children }: { i: number; children: ReactNode }) {
    return (
        <span className="tirai" style={urut(i)}>
            <span>{children}</span>
        </span>
    )
}

type PanelProps = {
    on: boolean
    className?: string
    zona?: string //nama ruang gambar di sebelahnya (film/zona.ts)
    tahap?: number //di HP isinya tampil bergantian: anak dengan data-tahap yang sama
    //tempat panel ini di perjalanan: keyboard yang masuk ke tautan di panel tersembunyi membawa halaman ke sini
    di: [SegmentId, number]
    children: ReactNode
}

//satu blok tulisan. selalu ada di halaman (mesin pencari & pembaca layar), yang tidak aktif cukup transparan
export function Panel({ on, className, zona, tahap, di, children }: PanelProps) {
    return (
        <div className={cx('panel', className, on && 'is-on')} data-zona={zona} data-langkah={tahap} onFocus={on ? undefined : () => void film.go(di[0], di[1])}>
            {children}
        </div>
    )
}

//teks dengan `kode` → <code>
export function Inline({ text }: { text: string }) {
    return (
        <>
            {text.split('`').map((t, i) => (i % 2 ? <code key={i}>{t}</code> : t))}
        </>
    )
}

//"Nov–Des 2026 · Dibuat di Dumbways", nilai kosong dilewati
export function Meta({ items, i }: { items: (string | null)[]; i?: number }) {
    const isi = items.filter((t): t is string => !!t)
    if (!isi.length) return null
    return (
        <p className="meta" style={i === undefined ? undefined : urut(i)}>
            {isi.map((t) => (
                <span key={t}>{t}</span>
            ))}
        </p>
    )
}

export function Luar({ href, className, children, konteks }: { href: string; className?: string; children: ReactNode; konteks?: string }) {
    const luar = !href.startsWith('mailto:')
    return (
        <a className={className} href={href} target={luar ? '_blank' : undefined} rel={luar ? 'noopener noreferrer' : undefined}>
            {children}
            {(konteks || luar) && (
                <span className="sr">
                    {konteks ? ` ${konteks}` : ''} {luar ? profile.ui.newTab : ''}
                </span>
            )}
        </a>
    )
}

export function Panah({ className }: { className?: string }) {
    return (
        <svg className={cx('ikon', className)} viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 14 14 6M7.5 6H14v6.5" />
        </svg>
    )
}

//tulis angka progres langsung ke style (tanpa render ulang tiap bingkai)
export function useVar<T extends HTMLElement>(nama: string, hitung: (s: JourneyState) => number) {
    const ref = useRef<T>(null)
    const fn = useRef(hitung)
    useEffect(() => {
        let lama = NaN
        const tulis = () => {
            const n = Math.round(fn.current(journey.get()) * 1000) / 1000
            if (n === lama) return
            lama = n
            ref.current?.style.setProperty(nama, String(n))
        }
        tulis()
        return journey.subscribe(tulis)
    }, [nama])
    return ref
}
