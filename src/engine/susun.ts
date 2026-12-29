import type { BufferGeometry, Camera, DirectionalLight, InstancedMesh, Material, Mesh, MeshDepthMaterial, Object3D, Scene, WebGLRenderer, WebGLRenderTarget } from 'three'

//menyusun shader adalah pekerjaan terlama saat membuka halaman. kalau baru disusun saat digambar,
//kartu grafis mengerjakannya satu per satu sambil menahan halaman. di sini semuanya dimulai dulu, baru ditunggu

const bingkai = () => new Promise((r) => requestAnimationFrame(r))
const lampuDi = (s: Object3D) => {
    const l: DirectionalLight[] = []
    s.traverseVisible((o) => {
        if ((o as DirectionalLight).isLight) l.push(o as DirectionalLight)
    })
    return l
}
//adegan bayangan: hanya berisi benda tertentu, supaya compile() tidak menelusuri semuanya berulang-ulang
const berisi = (o: Object3D[]) => ({ traverse: (f: (o: Object3D) => void) => o.forEach(f), traverseVisible() {} }) as unknown as Scene
const ringkas = (s: Scene, lampu: Object3D[]) => Object.create(s, { traverseVisible: { value: (f: (o: Object3D) => void) => lampu.forEach(f) } }) as Scene
const ciri = (m: Material, o: Object3D) => [m.id, m.side, !!(o as InstancedMesh).isInstancedMesh, ...Object.keys((o as Mesh).geometry.attributes)].join()

async function tunggu(gl: WebGLRenderer) {
    const belum = () => gl.info.programs?.some((p) => !(p as unknown as { isReady(): boolean }).isReady())
    while (belum()) await new Promise((r) => setTimeout(r, 12))
}

//gambar() dijalankan tanpa benar-benar menggambar: semua shader yang dipakainya disusun bersamaan
export async function susun(gl: WebGLRenderer, gambar: () => void) {
    const asli = gl.render
    gl.render = (s, c) => {
        gl.compile(s, c)
        bayangan(gl, s as Scene, c)
    }
    try {
        gambar()
    } finally {
        gl.render = asli
    }
    await tunggu(gl)
}

//versi pelan untuk adegan yang disiapkan di latar: beberapa bahan per bingkai, supaya yang sedang ditonton tetap mulus
export async function cicil(gl: WebGLRenderer, scene: Scene, camera: Camera, kanvas: WebGLRenderTarget) {
    const benda = new Map<string, Object3D>()
    scene.traverse((o) => {
        const m = (o as Mesh).material as Material | undefined
        if (m && !Array.isArray(m)) benda.set(ciri(m, o), o)
    })
    const daftar = [...benda.values()], lampu = ringkas(scene, lampuDi(scene))
    for (let i = 0; i < daftar.length; i += 3) {
        gl.setRenderTarget(kanvas)
        gl.compile(berisi(daftar.slice(i, i + 3)), camera, lampu)
        gl.setRenderTarget(null)
        await bingkai()
    }
    gl.setRenderTarget(kanvas)
    bayangan(gl, scene, camera)
    gl.setRenderTarget(null)
    await tunggu(gl)
}

//peta bayangan memakai shader sendiri yang tidak ikut di compile().
//lintasannya dijalankan juga, tapi benda yang mau digambar cukup didaftarkan ke compile().
//benda yang masih disembunyikan ikut, supaya bayangannya tidak baru disusun saat pertama muncul
function bayangan(gl: WebGLRenderer, scene: Scene, camera: Camera) {
    const semua = lampuDi(scene), lampu = semua.filter((l) => l.castShadow)
    const peta = gl.shadowMap, asli = gl.renderBufferDirect
    if (!lampu.length || !peta.enabled) return
    const semula = { autoUpdate: peta.autoUpdate, needsUpdate: peta.needsUpdate }, perlu = lampu.map((l) => l.shadow.needsUpdate)
    peta.needsUpdate = true
    for (const l of lampu) l.shadow.needsUpdate = true
    const sudah = new Set<string>(), isi = ringkas(scene, semua)
    const sembunyi: Object3D[] = [], terpotong: Object3D[] = []
    scene.traverse((o) => {
        if (!o.visible) sembunyi.push(o)
        if (o.castShadow && o.frustumCulled) terpotong.push(o)
    })
    for (const o of sembunyi) o.visible = true
    for (const o of terpotong) o.frustumCulled = false
    gl.renderBufferDirect = (_kamera, _adegan, _bentuk: BufferGeometry, m: MeshDepthMaterial, o: Object3D) => {
        const kunci = [ciri(m, o), m.alphaTest, !!m.map, !!m.alphaMap].join()
        if (sudah.has(kunci)) return
        sudah.add(kunci)
        //bahan bayangan bawaan three dipakai bersama semua adegan, jadi yang didaftarkan salinannya
        const milik = o.customDepthMaterial === m ? m : m.clone()
        gl.compile(berisi([Object.create(o, { material: { value: milik } })]), camera, isi)
    }
    try {
        peta.render(lampu, scene, camera)
    } finally {
        gl.renderBufferDirect = asli
        for (const o of sembunyi) o.visible = false
        for (const o of terpotong) o.frustumCulled = true
        Object.assign(peta, semula)
        lampu.forEach((l, i) => (l.shadow.needsUpdate = perlu[i]))
    }
}
