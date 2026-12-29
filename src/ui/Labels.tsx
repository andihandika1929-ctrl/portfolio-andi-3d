import { useEffect, useRef } from 'react'
import { profile } from '../data/profile'
import { labelAnchors } from '../film/anchors'
import { LAYERS, type LayerId } from '../film/journey'

const SISI = 74 //panjang garis mendatar
const NAIK = 30 //garis miring naik sejauh ini
const JARAK = 34 //jarak tegak antar label

//nama lapisan yang menempel di bangunan: titik, garis tipis, lalu tulisannya
//posisi ditulis langsung ke style tiap bingkai (tanpa render ulang)
export default function Labels() {
    const host = useRef<HTMLDivElement>(null)
    const el = useRef<Partial<Record<LayerId, HTMLDivElement | null>>>({})

    useEffect(() => {
        let raf = 0, awal = 0
        const jalan = () => {
            raf = requestAnimationFrame(jalan)
            //di balik layar pemuat label tergambar samar dulu, supaya tidak tersendat saat pertama tampil
            if (awal++ < 40) return
            const lebar = window.innerWidth
            const muat = lebar >= 900 && labelAnchors.world !== null
            const urutan = LAYERS.map((id) => ({ id, a: labelAnchors.points[id] })).sort((p, q) => p.a.y - q.a.y)
            let batas = -Infinity
            for (const { id, a } of urutan) {
                const e = el.current[id]
                if (!e) continue
                const show = muat ? a.show : 0
                if (show < 0.01) {
                    if (e.style.opacity !== '0') e.style.opacity = '0'
                    continue
                }
                //tulisan digeser ke bawah kalau menabrak label di atasnya, garisnya mengikuti
                const y = Math.max(a.y - NAIK, batas + JARAK)
                batas = y
                const kiri = a.x > lebar * 0.88 //terlalu ke tepi kanan: label dibalik ke kiri
                e.style.opacity = show.toFixed(2)
                e.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0)${kiri ? ' scaleX(-1)' : ''}`
                e.dataset.sisi = kiri ? 'kiri' : 'kanan'
                e.style.setProperty('--dy', `${(y - a.y).toFixed(1)}px`)
                const dx = 26, dy = y - a.y
                e.style.setProperty('--pj', `${Math.hypot(dx, dy).toFixed(1)}px`)
                e.style.setProperty('--sudut', `${Math.atan2(dy, dx).toFixed(4)}rad`)
                e.style.setProperty('--k', show.toFixed(3))
            }
        }
        raf = requestAnimationFrame(jalan)
        return () => cancelAnimationFrame(raf)
    }, [])

    //hiasan: teks yang sama sudah ada di daftar lapisan (Captions)
    return (
        <div ref={host} className="label" aria-hidden="true" style={{ ['--sisi' as string]: `${SISI}px` }}>
            {LAYERS.map((id) => (
                <div
                    key={id}
                    ref={(e) => {
                        el.current[id] = e
                    }}
                >
                    <i className="label-titik" />
                    <i className="label-miring" />
                    <span>{profile.ui.layers[id]}</span>
                </div>
            ))}
        </div>
    )
}
