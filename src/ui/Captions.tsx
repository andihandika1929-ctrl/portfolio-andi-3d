import { useLayoutEffect } from 'react'
import { aturLayar, LANGKAH, langkahDi, tengah, useTegak } from '../film/langkah'
import { layerRange, LAYERS, segmentIndex, SIGN_PHASE, useJourney, WORLD_PHASES, WORLDS, type SegmentId, type WorldId } from '../film/journey'
import { getWorld, layerRows, profile, timeline, worldNumber, type Project } from '../data/profile'
import { film, useFilm } from '../film/film'
import { BACA, SAMPAI, TAHAP2, TENGAH, zona, type NamaZona } from '../film/zona'
import { cx, Inline, Luar, Meta, Panah, Panel, Tirai, urut, useVar } from './bits'
import Credits from './Credits'
import Gambar, { Kaca } from './Gambar'
import { berkasSertifikat, bukaGambar, fotoAplikasi, fotoSertifikat } from './Penampil'

const { identity, ui } = profile
const PERJALANAN = timeline()

const INFO = WORLD_PHASES.info
const B = WORLD_PHASES.build

const ZONA = { worldAwak: 'awak', worldRoutinely: 'routinely' } as const

//yang sedang tampil: judul, layar tulisan ke-1 atau ke-2, atau (di HP) satu gambar
type Step = 'judul' | 'tulis1' | 'tulis2' | null
function stepAt(local: number, tegak: boolean): Step {
    if (local < 0.03 || local > INFO.end + 0.01) return null
    if (tegak) return local < INFO.start ? 'judul' : null //selebihnya diatur langkah.ts
    if (local < INFO.start + 0.012) return 'judul'
    if (local < BACA || Math.abs(local - TENGAH - 0.004) < 0.012) return null //kamera sedang bergeser
    return local < TENGAH ? 'tulis1' : 'tulis2'
}

const aktif = (id: SegmentId, a: number, b: number) => (s: { segment: SegmentId; local: number }) => s.segment === id && s.local >= a && s.local <= b

function Hero() {
    const buka = useFilm((s) => s.open)
    const di = useJourney(aktif('hero', 0, 0.86))
    const on = buka && di
    const [depan, ...belakang] = identity.name.split(' ')
    return (
        <section className="bagian" aria-labelledby="judul-awal">
            <Panel on={on} className="di-kiri hero" zona="hero" di={['hero', 0]}>
                <p className="sapaan" style={urut(1)}>
                    {ui.hero.greeting}
                </p>
                <h1 id="judul-awal" className="judul raksasa">
                    <Tirai i={0}>{depan}</Tirai>{' '}
                    <Tirai i={1}>
                        {belakang.join(' ')}
                        <i className="noktah" aria-hidden="true" />
                    </Tirai>
                </h1>
                <p className="peran" style={urut(3)}>
                    {identity.role}
                </p>
                <p className="inti" style={urut(4)}>
                    {identity.coreStack.join(' · ')}
                </p>
                <p className="pembuka" style={urut(5)}>
                    {identity.summary}
                </p>
                <div className="aksi" style={urut(6)}>
                    <button type="button" className="tombol utama" onClick={() => film.terbang()}>
                        {ui.hero.projects}
                    </button>
                    <button type="button" className="tombol" onClick={() => void film.go('contact', 1)}>
                        {ui.hero.contact}
                    </button>
                </div>
            </Panel>
            <p className={cx('gulir', on && 'is-on')} aria-hidden="true">
                <span className="gulir-garis" />
                {ui.hero.scrollHint}
            </p>
        </section>
    )
}

//5 garis kemajuan + nama & isi lapisan yang sedang dibangun
function Layers({ id, project }: { id: WorldId; project: Project }) {
    const kini = useJourney((s) => (s.segment === id && s.local >= B.start ? Math.min(LAYERS.length - 1, LAYERS.findIndex((_, i) => s.local < layerRange(i).end)) : -1))
    const akhir = useJourney((s) => s.segment === id && s.local >= B.end)
    const ref = useVar<HTMLOListElement>('--v', (s) => (s.segment === id ? Math.max(0, ((s.local - B.start) / (B.end - B.start)) * LAYERS.length) : segmentIndex(s.segment) > segmentIndex(id) ? LAYERS.length : 0))
    const now = akhir ? LAYERS.length - 1 : kini
    return (
        <ol ref={ref} className={cx('lapisan', now >= 0 && 'is-jalan')} aria-label={ui.world.layers}>
            {layerRows(project).map((r, i) => (
                <li key={r.id} className={cx(i === now && 'is-kini')} style={urut(i)}>
                    <span className="lapisan-garis" aria-hidden="true">
                        <i />
                    </span>
                    <div className="lapisan-isi">
                        <p className="lapisan-nama">{r.name}</p>
                        <p>{r.text}</p>
                        {r.detail && <p className="redup">{r.detail}</p>}
                    </div>
                </li>
            ))}
        </ol>
    )
}

//layar tegak: kameranya sampai dulu, baru tulisannya masuk
const useSampai = () => {
    const tegak = useTegak(), dekat = useFilm((s) => s.near)
    return dekat || !tegak
}

function World({ id }: { id: WorldId }) {
    const p = getWorld(id), tegak = useTegak()
    const step = useJourney((s) => (s.segment === id ? (langkahDi(s)?.id ?? stepAt(s.local, tegak)) : null))
    const dekat = useSampai(), diam = useFilm((s) => s.still)
    const muat = useJourney((s) => segmentIndex(s.segment) >= segmentIndex(id) - 1)
    const langkah = tegak ? LANGKAH[id] : [], kini = langkah.findIndex((k) => k.id === step)
    const judul = `judul-${id}`
    const gambar = (dari: number, sampai: number) => langkah.slice(dari, sampai).map((k) => k.gambar && <Gambar key={k.id} id={id} langkah={k} on={step === k.id && diam} muat={muat} />)
    const batas = langkah.findIndex((k) => k.tulis === 1)
    return (
        <section className="bagian" aria-labelledby={judul}>
            <Panel on={step === 'judul' && dekat} className="di-kiri dunia" zona={`${ZONA[id]}0`} di={[id, 0.3]}>
                <p className="nomor" style={urut(0)}>
                    {ui.world.count} {worldNumber(id)} {ui.world.of} {WORLDS.length}
                </p>
                <h2 id={judul} className="judul besar">
                    {p.title.split(' ').map((k, i) => (
                        <span key={k}>
                            <Tirai i={i + 1}>{k}</Tirai>{' '}
                        </span>
                    ))}
                </h2>
                <p className="pembuka" style={urut(3)}>
                    {p.description}
                </p>
                <Meta i={4} items={[p.period, p.context]} />
                <Layers id={id} project={p} />
            </Panel>

            {gambar(0, batas)}

            <Panel on={step === 'tulis1' && dekat} className="di-kiri baca" zona={`${ZONA[id]}1`} di={[id, tegak ? tengah(id, 'tulis1') : SAMPAI + 0.025]}>
                <p className="judul kecil" aria-hidden="true">
                    {p.title}
                </p>
                <h3 className="sub">{ui.world.problem}</h3>
                <p className="kuat">
                    <Inline text={p.problem} />
                </p>
                <h3 className="sub">{ui.world.solution}</h3>
                <p>
                    <Inline text={p.solution} />
                </p>
                {p.solutionPoints.length > 0 && (
                    <ul className="butir">
                        {p.solutionPoints.map((t) => (
                            <li key={t}>
                                <Inline text={t} />
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>

            {gambar(batas, langkah.length)}

            <Panel on={step === 'tulis2' && dekat} className="di-kiri baca" zona={`${ZONA[id]}2`} di={[id, tegak ? tengah(id, 'tulis2') : TENGAH + 0.06]}>
                <p className="judul kecil" aria-hidden="true">
                    {p.title}
                </p>
                <h3 className="sub">{ui.world.result}</h3>
                <p className="kuat">
                    <Inline text={p.result} />
                </p>
                <h3 className="sub">{ui.world.tech}</h3>
                <ul className="teknologi">
                    {p.tech.map((t) => (
                        <li key={t}>{t}</li>
                    ))}
                </ul>
                <div className="aksi">
                    {p.links.demo && (
                        <Luar className="tombol utama" href={p.links.demo} konteks={p.title}>
                            {ui.world.demo}
                            <Panah />
                        </Luar>
                    )}
                    {p.links.github && (
                        <Luar className="tombol" href={p.links.github} konteks={p.title}>
                            {ui.world.github}
                            <Panah />
                        </Luar>
                    )}
                    <span className={cx('status', p.live && 'is-hidup')}>{p.live ? ui.world.live : ui.world.notLive}</span>
                </div>
            </Panel>

            {tegak ? (
                <ol className={cx('langkah', kini >= 0 && 'is-on')} aria-hidden="true">
                    {langkah.map((k, i) => (
                        <li key={k.id} className={cx(i <= kini && 'is-lewat')} />
                    ))}
                </ol>
            ) : (
                //HP rebah: gambarnya kecil karena berdampingan dengan tulisan, jadi bisa dibuka penuh. di laptop tombol ini tidak tampil
                <button type="button" className={cx('perbesar', (step === 'tulis1' || step === 'tulis2') && 'is-on')} onClick={() => bukaGambar(p.images.map(fotoAplikasi), step === 'tulis2' ? p.images.length - 1 : 0)}>
                    <Kaca />
                    {ui.viewer.enlarge} {ui.viewer.image}
                </button>
            )}
        </section>
    )
}

//waktu tiap papan skill lewat di depan kamera (lihat keys() di sets/tunnel/Tunnel.ts)
const PAPAN = profile.skills.groups.length
const papanAt = (t: number) => {
    const i = Math.floor(((t - SIGN_PHASE.start) / (SIGN_PHASE.end - SIGN_PHASE.start)) * PAPAN + 0.2)
    return i >= 0 && i < PAPAN ? i : -1
}

function Skills() {
    const judul = useJourney(aktif('tunnel', 0.02, 0.12)), sampai = useSampai()
    const kini = useJourney((s) => (s.segment === 'tunnel' ? papanAt(s.local) : -1))
    return (
        <section className="bagian" aria-labelledby="judul-skill">
            <Panel on={judul && sampai} className="di-kiri" di={['tunnel', 0.06]}>
                <h2 id="judul-skill" className="judul besar">
                    <Tirai i={0}>Skill &</Tirai> <Tirai i={1}>tech stack</Tirai>
                </h2>
                <h3 className="sub" style={urut(3)}>
                    {ui.skills.mostUsed}
                </h3>
                <p className="pembuka" style={urut(4)}>
                    {profile.skills.mostUsed.join(', ')}
                </p>
            </Panel>
            {/* papan di lorong terlalu kecil untuk layar HP, jadi isinya ditulis juga di sini */}
            <dl className="papan">
                {profile.skills.groups.map((g, i) => (
                    <div key={g.id} className={cx(i === kini && sampai && 'is-on')}>
                        <dt>{g.label}</dt>
                        <dd>{g.items.join(', ')}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}

function About() {
    const tegak = useTegak(), sampai = useSampai()
    const on = useJourney(aktif('about', 0.2, 0.92)) && sampai
    const tahap = useJourney((s) => (s.segment === 'about' && s.local >= TAHAP2.about ? 2 : 1))
    const kursus = profile.education.filter((e) => e.kind !== 'sekolah')
    const sertifikat = (i = 0) => bukaGambar(profile.certificates.map(fotoSertifikat), i)
    return (
        <section className="bagian" aria-labelledby="judul-tentang">
            <Panel on={on} className="di-kanan" zona="about1 about2" tahap={tahap} di={['about', 0.45]}>
                <h2 id="judul-tentang" className="judul sedang" data-tahap="1">
                    <Tirai i={0}>{ui.about.title}</Tirai>
                </h2>
                <p className="pembuka" style={urut(1)} data-tahap="1">
                    {profile.selfTaught} {identity.status}
                </p>
                <div className="riwayat" style={urut(2)} data-tahap="1">
                    <h3 className="sub">{ui.about.experience}</h3>
                    {profile.experience.map((e) => (
                        <div key={e.id}>
                            <p className="kuat">{e.role}</p>
                            <Meta items={[e.org, e.place, e.period]} />
                            <ul className="butir">
                                {e.points.map((t) => (
                                    <li key={t}>{t}</li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
                <div className="riwayat" style={urut(3)} data-tahap="2">
                    <h3 className="sub">{ui.about.education}</h3>
                    {kursus.map((e) => (
                        <div key={e.id}>
                            <p className="kuat">{e.name}</p>
                            <Meta items={[e.org, e.period]} />
                        </div>
                    ))}
                    {profile.certificates.map((c, i) =>
                        tegak ? (
                            <button key={c.file} type="button" className="tautan" onClick={() => sertifikat(i)}>
                                {c.title}
                                <Kaca />
                            </button>
                        ) : (
                            <Luar key={c.file} className="tautan" href={berkasSertifikat(c)}>
                                {c.title}
                                <Panah />
                            </Luar>
                        ),
                    )}
                </div>
                {/* HP: sertifikat yang tergantung di dindingnya juga bisa diketuk */}
                {tegak && <button type="button" className="ketuk" data-tahap="2" tabIndex={-1} aria-hidden="true" onClick={() => sertifikat()} />}
            </Panel>
        </section>
    )
}

function Origin() {
    const sampai = useSampai()
    const on = useJourney(aktif('origin', 0.24, 0.92)) && sampai
    const tahap = useJourney((s) => (s.segment === 'origin' && s.local >= TAHAP2.origin ? 2 : 1))
    const kata = profile.origin.title.split(' ke ')
    return (
        <section className="bagian" aria-labelledby="judul-asal">
            <Panel on={on} className="di-kiri" zona="origin1 origin2" tahap={tahap} di={['origin', 0.42]}>
                <h2 id="judul-asal" className="judul sedang" data-tahap="1">
                    <Tirai i={0}>{kata[0]}</Tirai> <Tirai i={1}>ke {kata[1]}</Tirai>
                </h2>
                <p className="pembuka" style={urut(2)} data-tahap="1">
                    {profile.origin.text}
                </p>
                <h3 className="sub perjalanan" data-tahap="2">
                    {ui.origin.timeline}
                </h3>
                <ol className="jalur" style={urut(3)} data-tahap="2">
                    {PERJALANAN.map((t) => (
                        <li key={t.id}>
                            <p className="kuat">{t.title}</p>
                            <Meta items={[t.place, t.period]} />
                        </li>
                    ))}
                </ol>
            </Panel>
        </section>
    )
}

function Contact() {
    const sampai = useSampai()
    const on = useJourney(aktif('contact', 0.35, 1)) && sampai
    const [a, b] = ui.contact.title.split(' ')
    return (
        <section className="bagian" aria-labelledby="judul-kontak">
            <Panel on={on} className="di-kiri" zona="contact" di={['contact', 1]}>
                <h2 id="judul-kontak" className="judul besar">
                    <Tirai i={0}>{a}</Tirai> <Tirai i={1}>{b}</Tirai>
                </h2>
                <ul className="kontak" style={urut(2)}>
                    {profile.contacts.map((c) => (
                        <li key={c.id}>
                            <Luar href={c.href}>
                                <span className="kontak-nama">{c.label}</span>
                                <span className="kontak-isi">{c.text}</span>
                                <Panah />
                            </Luar>
                        </li>
                    ))}
                </ul>
                <div className="kaki" style={urut(3)}>
                    <p>
                        {ui.contact.location}: {identity.location}
                    </p>
                    <Credits />
                </div>
            </Panel>
        </section>
    )
}

//letak tiap blok tulisan diukur, supaya kamera tahu ruang mana yang kosong untuk gambarnya
function ukur() {
    const W = window.innerWidth, H = document.querySelector('.panggung')?.clientHeight || window.innerHeight
    const tegak = W <= window.innerHeight, menu = (document.querySelector<HTMLElement>('.kepala')?.offsetHeight ?? 60) - 6
    //34 px teratas dari keterangan gambar hanya gelap lembutnya
    const bawah = (document.querySelector('.tulisan')?.clientHeight ?? H) - (document.querySelector<HTMLElement>('.keterangan')?.offsetHeight ?? 110) + 26
    let berubah = aturLayar({ lebar: W, tinggi: H, atas: menu + 2, bawah })
    for (const el of document.querySelectorAll<HTMLElement>('[data-zona]')) {
        const nama = el.dataset.zona!.split(' ') as NamaZona[], semula = el.dataset.langkah
        nama.forEach((n, i) => {
            if (nama.length > 1) el.dataset.langkah = String(i + 1)
            const { offsetLeft: x, offsetTop: y, offsetWidth: w } = el
            const z = tegak ? ([0.035, 0.965, menu / H, (y - 16) / H] as const) : x + w / 2 < W / 2 ? ([(x + w + 40) / W, 0.965, menu / H, 0.95] as const) : ([0.045, (x - 48) / W, menu / H, 0.95] as const)
            if (z.some((v, k) => Math.abs(v - zona[n][k]) > 0.004)) {
                zona[n] = z
                berubah = true
            }
        })
        if (semula) el.dataset.langkah = semula
    }
    if (berubah) film.susunJalur()
}

//tulisan di atas film. posisinya tetap di layar, halaman digulir lewat penyangga di App
export default function Captions() {
    const tegak = useTegak()
    useLayoutEffect(ukur, [tegak])
    useLayoutEffect(() => {
        window.addEventListener('resize', ukur)
        document.fonts.addEventListener('loadingdone', ukur)
        return () => {
            window.removeEventListener('resize', ukur)
            document.fonts.removeEventListener('loadingdone', ukur)
        }
    }, [])
    return (
        <main id="isi" className="tulisan">
            <Hero />
            {WORLDS.map((id) => (
                <World key={id} id={id} />
            ))}
            <Skills />
            <About />
            <Origin />
            <Contact />
        </main>
    )
}
