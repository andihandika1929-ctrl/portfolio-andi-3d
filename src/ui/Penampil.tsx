import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { profile, type AppImage, type Certificate } from '../data/profile'
import { film } from '../film/film'
import { Cubit } from './cubit'

const { viewer, world } = profile.ui
const LAYAR = `${import.meta.env.BASE_URL}dunia/layar/`

//satu gambar yang bisa dibuka penuh. ukurannya px css saat pembesarannya 1, samar = versi kecil selama yang besar diunduh,
//lebar = bagian yang langsung terlihat saat dibuka (kalau kosong: setinggi layar)
export type Foto = { src: string; samar?: string; label: string; alt: string; width: number; height: number; lebar?: number }

//-hd = berkas ukuran penuh
export const alamat = (g: AppImage) => `${LAYAR}${g.file}-hd.webp`
export const fotoAplikasi = (g: AppImage): Foto => ({ ...g, src: alamat(g), samar: `${LAYAR}${g.file}-k.webp` })
export const berkasSertifikat = (c: Certificate) => `${import.meta.env.BASE_URL}certificates/${c.file}`
export const fotoSertifikat = (c: Certificate): Foto => ({ ...c, src: berkasSertifikat(c), label: c.title, alt: `${c.title}, ${c.issuer}`, lebar: c.width * 0.58 })

type Isi = { daftar: Foto[]; i: number; fokus: number }
let minta: ((isi: Isi) => void) | null = null
//fokus = bagian gambar yang langsung terlihat (0 kiri, 1 kanan)
export const bukaGambar = (daftar: Foto[], i = 0, fokus = 0.5) => minta?.({ daftar, i, fokus })

const Panah = ({ balik }: { balik?: boolean }) => (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={balik ? 'm14.5 6-6 6 6 6' : 'm9.5 6 6 6-6 6'} />
    </svg>
)

//jendela penuh layar: gambarnya bisa dicubit, digeser, dan diketuk dua kali
export default function Penampil() {
    const jendela = useRef<HTMLDialogElement>(null)
    const wadah = useRef<HTMLDivElement>(null)
    const gambar = useRef<HTMLImageElement>(null)
    const alat = useRef<Cubit>(null)
    const [isi, setIsi] = useState<Isi | null>(null)
    const foto = isi?.daftar[isi.i], n = isi?.daftar.length ?? 0

    const ganti = (arah: 1 | -1) => setIsi((s) => s && s.daftar.length > 1 ? { ...s, i: (s.i + arah + s.daftar.length) % s.daftar.length, fokus: 0 } : s)

    useEffect(() => {
        minta = (b) => {
            setIsi(b)
            jendela.current?.showModal()
            film.jeda(true)
            //tombol kembali di HP menutup gambarnya, bukan meninggalkan halaman
            history.pushState({ gambar: true }, '')
        }
        const kembali = () => jendela.current?.close()
        window.addEventListener('popstate', kembali)
        return () => {
            minta = null
            window.removeEventListener('popstate', kembali)
        }
    }, [])

    useLayoutEffect(() => {
        if (!isi || !foto || !wadah.current || !gambar.current) return
        const c = (alat.current = new Cubit(wadah.current, gambar.current, foto.width, foto.height, foto.lebar, ganti))
        c.susun(isi.fokus)
        //gambar berikutnya diunduh lebih dulu
        if (n > 1) new Image().src = isi.daftar[(isi.i + 1) % n].src
        return () => c.lepas()
    }, [isi])

    return (
        <dialog
            ref={jendela}
            className="penampil"
            aria-label={foto?.label}
            data-lenis-prevent
            onClose={() => {
                film.jeda(false)
                setIsi(null)
                if (history.state?.gambar) history.back()
            }}
            onKeyDown={(e) => {
                if (e.key === 'ArrowRight') ganti(1)
                else if (e.key === 'ArrowLeft') ganti(-1)
                else if (e.key === '+' || e.key === '=') alat.current?.besarkan(1.4)
                else if (e.key === '-') alat.current?.besarkan(1 / 1.4)
            }}
        >
            {foto && isi && (
                <>
                    <header>
                        <p aria-live="polite">
                            <strong>{foto.label}</strong>
                            {n > 1 && (
                                <span>
                                    {isi.i + 1} {world.of} {n}
                                </span>
                            )}
                        </p>
                        <button type="button" className="tutup-menu" onClick={() => jendela.current?.close()} aria-label={viewer.close}>
                            <i />
                            <i />
                        </button>
                    </header>
                    <div ref={wadah} className="penampil-wadah">
                        <img key={foto.src} ref={gambar} src={foto.src} alt={foto.alt} width={foto.width} height={foto.height} style={foto.samar ? { backgroundImage: `url(${foto.samar})` } : undefined} draggable={false} />
                    </div>
                    <footer>
                        {n > 1 && (
                            <button type="button" onClick={() => ganti(-1)} aria-label={viewer.prev}>
                                <Panah balik />
                            </button>
                        )}
                        <p>{viewer.hint}</p>
                        {n > 1 && (
                            <button type="button" onClick={() => ganti(1)} aria-label={viewer.next}>
                                <Panah />
                            </button>
                        )}
                    </footer>
                </>
            )}
        </dialog>
    )
}
