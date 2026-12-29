//foto untuk dinding kamar: sertifikat, foto profil (sama dengan situs profesional), dan 5 tempat ikonik (lisensi di assets/sumatra/SUMBER-FOTO.md)
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { AKAR, PUBLIK } from './alat.mjs'

const O = path.join(PUBLIK, 'dunia/foto'), A = path.join(AKAR, 'assets/sumatra')
fs.mkdirSync(O, { recursive: true })
const tulis = async (s, nama, quality = 84) => console.log(nama, ((await s.webp({ quality, smartSubsample: true, effort: 6 }).toFile(path.join(O, nama + '.webp'))).size / 1024).toFixed(0) + ' KB')
await Promise.all([
    tulis(sharp(path.join(PUBLIK, 'certificates/sertifikat-bootcamp-dumbways.jpg')), 'sertifikat', 88),
    tulis(sharp(path.join(AKAR, '../Website Profesional Alwahibi wafi/assets/foto-profil.jpg')).resize(1000, 1200, { fit: 'cover' }), 'profil', 86),
    ...Object.entries({ jam: 'jam-gadang', ngarai: 'ngarai-sianok', pagaruyung: 'istana-pagaruyung', singkarak: 'danau-singkarak', masjid: 'masjid-agung-solok' }).map(([n, f]) =>
        tulis(sharp(path.join(A, f + '.jpg')).resize(800, 800, { fit: 'cover', position: 'attention' }).sharpen({ sigma: 0.6, m1: 0.5, m2: 1 }), n, 80),
    ),
])
