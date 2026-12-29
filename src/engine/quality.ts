//tingkat kualitas: tinggi = laptop/desktop berkartu grafis, sedang = laptop biasa, rendah = HP / perangkat lemah
//bisa dipaksa lewat ?q=tinggi|sedang|rendah

export type Tier = 'tinggi' | 'sedang' | 'rendah'

export type Quality = {
    tier: Tier
    kanvas: number //batas kepadatan piksel kanvas (1 = piksel css)
    luas: [number, number, number] //juta piksel gambar adegan: awal, paling sedikit, paling banyak
    rapat: number //gambar adegan paling besar berapa kali kanvas (di atas 1 = dirapatkan supaya lebih tajam)
    tajam: number //kuat penajam di tahap akhir (0..1)
    msaa: number
    shadow: number //ukuran peta bayangan
    mirror: number //skala resolusi pantulan air
    ao: boolean
    rays: boolean //berkas cahaya matahari
    plants: number //pengali jumlah rumput & padi
    aniso: number
    small: boolean //pakai tekstur versi kecil
}

const TIERS: Record<Tier, Quality> = {
    tinggi: { tier: 'tinggi', kanvas: 3, luas: [3.9, 1.3, 5], rapat: 1.6, tajam: 0.7, msaa: 4, shadow: 4096, mirror: 0.75, ao: true, rays: true, plants: 1, aniso: 16, small: false },
    sedang: { tier: 'sedang', kanvas: 2, luas: [2, 0.9, 3], rapat: 1.4, tajam: 0.9, msaa: 4, shadow: 2048, mirror: 0.45, ao: false, rays: true, plants: 0.6, aniso: 8, small: false },
    rendah: { tier: 'rendah', kanvas: 2.25, luas: [1.1, 0.35, 1.9], rapat: 1, tajam: 0.9, msaa: 4, shadow: 1024, mirror: 0.35, ao: false, rays: false, plants: 0.3, aniso: 4, small: true },
}

const nav = navigator as Navigator & { deviceMemory?: number }
const paksa = new URLSearchParams(window.location.search).get('q')

function detect(): Tier {
    if (paksa === 'tinggi' || paksa === 'sedang' || paksa === 'rendah') return paksa
    const coarse = matchMedia('(pointer: coarse)').matches
    const narrow = Math.min(window.innerWidth, window.innerHeight) < 600
    if (coarse || narrow || (nav.deviceMemory ?? 8) <= 4) return 'rendah'
    //kartu grafis bawaan (intel, mali, dll.) cukup tingkat sedang
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    const name = gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    if (/swiftshader|llvmpipe|basic render/i.test(name)) return 'rendah'
    if (/intel/i.test(name)) return /arc.* [ab]\d{3}/i.test(name) ? 'tinggi' : /arc|iris|xe/i.test(name) ? 'sedang' : 'rendah'
    if (/mali|adreno|powervr/i.test(name)) return 'sedang'
    if (/radeon/i.test(name) && !/\brx\b|radeon pro|radeon vii/i.test(name)) return 'sedang'
    if (/apple/i.test(name) && !/m\d+ (pro|max|ultra)/i.test(name)) return 'sedang'
    return 'tinggi'
}

export const quality: Quality = { ...TIERS[detect()] }

//HP dengan kartu grafis kuat digambar serapat piksel layarnya. sisanya tetap seperti di atas.
//namanya baru bisa dibaca setelah kanvasnya dibuat, jadi dipanggil dari Director
const KUAT = /apple|adreno\D*(6[4-9]\d|7[1-9]\d|8\d\d)|mali-g(7[6-8]|[67]1\d|72\d|9\d\d)|immortalis|xclipse|dxt-|nvidia|radeon/i

export function kuatkan(gl: WebGLRenderingContext | WebGL2RenderingContext) {
    if (quality.tier !== 'rendah' || paksa || (nav.deviceMemory ?? 8) < 4) return
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    if (info && KUAT.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) Object.assign(quality, { kanvas: 3, luas: [1.5, 0.45, 2.6] } satisfies Partial<Quality>)
}
