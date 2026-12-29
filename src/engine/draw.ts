//alat gambar bersama untuk tekstur layar (monitor & hp)
export const MONO = "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, Consolas, monospace"
export const SANS = "'Inter Variable', Inter, system-ui, sans-serif"

//tunggu font lokal siap sebelum menggambar (gagal = pakai font cadangan)
export function loadFonts(): Promise<void> {
    if (typeof document === 'undefined' || !document.fonts) return Promise.resolve()
    return Promise.all([
        document.fonts.load(`500 16px ${MONO}`),
        document.fonts.load(`700 16px ${MONO}`),
        document.fonts.load(`600 16px ${SANS}`),
    ]).then(
        () => undefined,
        () => undefined,
    )
}

//dpr dibatasi 2 supaya tekstur tidak membengkak
export const screenScale = () => Math.min(2, Math.max(1, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1))

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
}

//pena untuk kanvas tekstur, dikerjakan prosesor (willReadFrequently).
//kalau lewat kartu grafis, Chrome menyusun shader-nya sendiri dulu dan film tersendat
export const pena = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!
