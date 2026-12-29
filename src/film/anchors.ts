import { LAYERS, type LayerId, type WorldId } from './journey'

//posisi 5 lapisan bangunan di layar untuk dunia yang sedang tampil
//film.ts menulis tiap bingkai (tanpa render React), Labels.tsx membacanya
export type AnchorPoint = {
    x: number //piksel dari kiri & atas layar
    y: number
    show: number //0..1 seberapa jelas labelnya
}

export const labelAnchors: { world: WorldId | null; points: Record<LayerId, AnchorPoint> } = {
    world: null,
    points: Object.fromEntries(LAYERS.map((l) => [l, { x: 0, y: 0, show: 0 }])) as Record<LayerId, AnchorPoint>,
}
