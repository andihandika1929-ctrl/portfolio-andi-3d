//unduh aset poly haven (lisensi cc0) secara paralel
//pakai: node scripts/dunia/unduh-aset.mjs tipe:id:resolusi ...
//tipe: model (gltf), tex (diff/nor/arm jpg), hdr (hdr), jpg (langit tonemapped)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
const UA = { 'user-agent': 'portfolio-3d-asset-fetch/1.0' }
const root = 'scripts/.out/aset'
const jobs = []
const getJson = async (u) => { for (let i = 0; i < 4; i++) { try { const r = await fetch(u, { headers: UA }); if (r.ok) return await r.json() } catch {} await new Promise((s) => setTimeout(s, 800 * (i + 1))) } throw new Error('gagal ' + u) }
const save = async (file, o) => {
    if (fs.existsSync(file) && fs.statSync(file).size === o.size) return 0
    for (let i = 0; i < 4; i++) {
        try {
            const r = await fetch(o.url, { headers: UA })
            if (!r.ok) throw new Error(r.status)
            const b = Buffer.from(await r.arrayBuffer())
            if (o.md5 && crypto.createHash('md5').update(b).digest('hex') !== o.md5) throw new Error('md5')
            fs.mkdirSync(path.dirname(file), { recursive: true })
            fs.writeFileSync(file, b)
            return b.length
        } catch (e) { if (i === 3) console.log('GAGAL', file, String(e)) ; await new Promise((s) => setTimeout(s, 1000 * (i + 1))) }
    }
    return 0
}
for (const a of process.argv.slice(2)) {
    const [t, id, res] = a.split(':')
    jobs.push((async () => {
        const f = await getJson(`https://api.polyhaven.com/files/${id}`)
        const list = []
        if (t === 'model') {
            const g = f.gltf[res].gltf
            list.push([`${root}/model/${id}/${id}.gltf`, g])
            for (const [k, v] of Object.entries(g.include)) list.push([`${root}/model/${id}/${k}`, v])
        } else if (t === 'tex') {
            for (const [m, n] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['arm', 'arm'], ['Displacement', 'disp']]) if (f[m]?.[res]?.jpg) list.push([`${root}/tex/${id}/${n}.jpg`, f[m][res].jpg])
            if (!list.length) console.log('kosong', id, Object.keys(f))
        } else if (t === 'hdr') list.push([`${root}/hdr/${id}_${res}.hdr`, f.hdri[res].hdr])
        else if (t === 'jpg') list.push([`${root}/hdr/${id}_tm.jpg`, f.tonemapped])
        const n = (await Promise.all(list.map(([p, o]) => save(p, o)))).reduce((a, b) => a + b, 0)
        console.log('ok', t, id, res ?? '', (n / 1e6).toFixed(1) + 'MB')
    })().catch((e) => console.log('GAGAL', a, String(e))))
}
await Promise.all(jobs)
