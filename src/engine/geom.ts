import { BufferAttribute, BufferGeometry, type Mesh, type Object3D } from 'three'

//berkas glb menyimpan angka dalam bentuk kecil (terkuantisasi). ini mengembalikannya ke meter
export function toFloat(m: Mesh): BufferGeometry {
    m.updateWorldMatrix(true, false)
    const g = new BufferGeometry()
    for (const [k, a] of Object.entries(m.geometry.attributes)) {
        const n = a.itemSize, out = new Float32Array(a.count * n)
        for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = a.getComponent(i, c)
        g.setAttribute(k, new BufferAttribute(out, n))
    }
    if (m.geometry.index) g.setIndex(m.geometry.index)
    g.applyMatrix4(m.matrixWorld)
    return g
}

export const findMesh = (root: Object3D, name: string) => {
    const o = root.getObjectByName(name)
    if (!o) throw new Error('mesh tidak ada: ' + name)
    return o as Mesh<BufferGeometry>
}

export const rng = (seed: number) => {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
