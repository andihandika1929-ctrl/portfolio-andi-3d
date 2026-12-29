import { useRef } from 'react'
import { allCredits, profile } from '../data/profile'
import { film } from '../film/film'
import { Luar } from './bits'

const { contact } = profile.ui
const KREDIT = allCredits()

//kredit foto & data: lisensinya mewajibkan nama pembuat tampil di website
export default function Credits() {
    const ref = useRef<HTMLDialogElement>(null)
    const buka = () => {
        ref.current?.showModal()
        film.lock(true)
    }
    return (
        <>
            <button type="button" className="tautan" onClick={buka}>
                {contact.credits}
            </button>
            <dialog ref={ref} className="jendela" aria-labelledby="judul-kredit" onClose={() => film.lock(false)} onClick={(e) => e.target === ref.current && ref.current?.close()} data-lenis-prevent>
                <div>
                    <h2 id="judul-kredit" className="judul kecil">
                        {contact.credits}
                    </h2>
                    <ul>
                        {KREDIT.map((k) => (
                            <li key={k.what}>
                                <p className="kuat">{k.what}</p>
                                <Luar className="tautan" href={k.url}>
                                    {k.source}
                                </Luar>
                                <p className="meta">
                                    <span>{k.author}</span>
                                    <span>{k.license}</span>
                                </p>
                            </li>
                        ))}
                    </ul>
                    <button type="button" className="tombol" onClick={() => ref.current?.close()}>
                        {contact.close}
                    </button>
                </div>
            </dialog>
        </>
    )
}
