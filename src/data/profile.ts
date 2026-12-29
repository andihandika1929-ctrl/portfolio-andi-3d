import data from './profile.json'
import { LAYERS, WORLDS, type LayerId, type SegmentId, type WorldId } from '../film/journey'

//satu-satunya sumber teks website. isinya disamakan dengan profile.json di website profesional
//data yang belum ada = null (jangan dikarang)

//satu lapisan aplikasi: teknologi/isi utama + keterangan tambahan
export type LayerInfo = { text: string; detail: string | null }

//tampilan asli aplikasi: berkasnya di public/dunia/layar, ukurannya dalam px aplikasi
export type AppImage = { file: string; label: string; alt: string; width: number; height: number }

export type Project = {
    title: string
    description: string
    period: string | null
    context: string | null
    problem: string
    solution: string
    solutionPoints: string[]
    result: string
    tech: string[]
    links: { demo: string | null; github: string | null }
    live: boolean
    note: string | null //keterangan kecil di bawah gambarnya
    images: AppImage[]
    shots: Record<string, { file: string; label: string }> //bidikan di HP, satu gambar per layar (film/langkah.ts)
    layers: Record<LayerId, LayerInfo>
}

export type Contact = { id: string; label: string; text: string; href: string }
export type SkillGroup = { id: string; label: string; items: string[] }

export type Experience = {
    id: string
    role: string
    org: string
    place: string | null
    period: string
    short: string | null
    points: string[]
}

export type Education = {
    id: string
    kind: string //bootcamp | sekolah
    name: string
    org: string | null
    place: string | null
    period: string | null
    detail: string | null
    short: string | null
}

export type Certificate = { title: string; issuer: string; file: string; width: number; height: number }

export type PhotoCredit = { file: string; source: string; url: string; author: string; license: string }
export type Place = { name: string; area: string; photo: PhotoCredit }
export type Credit = { what: string; source: string; url: string; author: string; license: string }

//bagian yang punya titik di navigasi
export type StopId = Exclude<SegmentId, 'portalIn' | 'portalOut'>

//teks antarmuka (label, tombol), bukan data pribadi
export type UiText = {
    hero: Record<'greeting' | 'projects' | 'contact' | 'scrollHint', string>
    loader: { slow: string; failed: string }
    world: Record<'count' | 'of' | 'problem' | 'solution' | 'result' | 'tech' | 'demo' | 'github' | 'live' | 'notLive' | 'layers', string>
    layers: Record<LayerId, string>
    skills: { title: string; mostUsed: string }
    about: Record<'title' | 'experience' | 'education' | 'certificates', string>
    origin: { timeline: string }
    contact: Record<'title' | 'location' | 'credits' | 'close', string>
    nav: Record<'label' | 'progress' | 'home' | 'open' | 'close' | 'projects' | 'skip', string> & { stops: Record<StopId, string> }
    viewer: Record<'enlarge' | 'image' | 'close' | 'prev' | 'next' | 'hint', string>
    newTab: string
}

export type Profile = {
    identity: Record<'name' | 'role' | 'headline' | 'summary' | 'status' | 'location' | 'origin', string> & { coreStack: string[] }
    seo: { title: string; description: string }
    contacts: Contact[]
    site: { label: string; href: string }
    skills: { mostUsed: string[]; groups: SkillGroup[] }
    worlds: Record<WorldId, Project>
    experience: Experience[]
    education: Education[]
    selfTaught: string
    certificates: Certificate[]
    origin: { title: string; text: string; region: string; places: Place[]; timeline: string[] }
    credits: Credit[]
    ui: UiText
}

//anotasi tipe = json dicek saat tsc (kolom wajib hilang/salah tipe langsung error)
export const profile: Profile = data

export const getWorld = (id: WorldId): Project => profile.worlds[id]
export const worldNumber = (id: WorldId) => WORLDS.indexOf(id) + 1

//5 lapisan urut pembangunan (bawah ke atas), lengkap dengan namanya
export const layerRows = (p: Project) => LAYERS.map((id) => ({ id, name: profile.ui.layers[id], ...p.layers[id] }))

export const contactById = (id: string) => profile.contacts.find((c) => c.id === id) ?? null

export type TimelineItem = { id: string; title: string; place: string | null; period: string | null }

//perjalanan: id di origin.timeline dicari di pendidikan & pengalaman
export function timeline(): TimelineItem[] {
    return profile.origin.timeline.flatMap((id) => {
        const edu = profile.education.find((e) => e.id === id)
        if (edu) return [{ id, title: edu.short ?? edu.name, place: edu.place, period: edu.period }]
        const job = profile.experience.find((e) => e.id === id)
        return job ? [{ id, title: job.short ?? job.role, place: job.place, period: job.period }] : []
    })
}

//kredit foto (lisensi cc by / by-sa mewajibkan nama pembuat tampil) + data & aset 3d
export const allCredits = (): Credit[] => [...profile.origin.places.map((p) => ({ what: p.name, ...p.photo })), ...profile.credits]
