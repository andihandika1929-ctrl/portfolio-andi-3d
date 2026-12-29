//daftar ukuran model mentah: segitiga, bahan, kotak batas
import fs from 'node:fs'
import path from 'node:path'
import { getBounds, NodeIO } from '@gltf-transform/core'
import { CACHE } from './alat.mjs'
const D = path.join(CACHE, 'aset/model')
for (const id of process.argv.length > 2 ? process.argv.slice(2) : fs.readdirSync(D)) {
    const doc = await new NodeIO().read(path.join(D, id, id + '.gltf')).catch((e) => (console.log(id, 'gagal', e.message), null))
    if (!doc) continue
    const r = doc.getRoot()
    let t = 0
    for (const m of r.listMeshes()) for (const p of m.listPrimitives()) t += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3
    const b = getBounds(r.listScenes()[0])
    const d = b.max.map((v, i) => +(v - b.min[i]).toFixed(2))
    console.log(id.padEnd(30), String(Math.round(t)).padStart(8), 'segitiga', JSON.stringify(d), 'dari', JSON.stringify(b.min.map((v) => +v.toFixed(2))), r.listMeshes().length, 'mesh', r.listMaterials().map((m) => m.getName()).join(','), r.listNodes().map((n) => n.getName()).slice(0, 8).join(' '))
}
