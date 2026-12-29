import sharp from 'sharp'
import path from 'node:path'

const layarDir = 'C:/PortoWeb/portfolio-andi-v2/public/dunia/layar'
const fotoDir = 'C:/PortoWeb/portfolio-andi-v2/public/dunia/foto'
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function makeBriSvg(title, badge, cards, rows) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900">
  <defs>
    <linearGradient id="hdr" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#0857c3"/>
      <stop offset="100%" stop-color="#307fe2"/>
    </linearGradient>
  </defs>
  <rect width="1440" height="900" fill="#f4f8fd"/>
  <rect width="1440" height="82" fill="url(#hdr)"/>
  <rect y="78" width="1440" height="6" fill="#71c5eb"/>
  <text x="164" y="51" font-family="Arial,sans-serif" font-weight="800" font-size="24" fill="#ffffff" letter-spacing="1">KC JAKARTA JELAMBAR</text>
  <text x="1396" y="50" text-anchor="end" font-family="Consolas,monospace" font-size="18" fill="#d8f0fc">${badge}</text>
  <text x="48" y="142" font-family="Arial,sans-serif" font-weight="800" font-size="34" fill="#0857c3">${title}</text>
  ${cards.map((c, i) => `
    <rect x="${48 + i * 336}" y="172" width="312" height="142" rx="16" fill="#ffffff" stroke="#71c5eb" stroke-width="2.2"/>
    <rect x="${48 + i * 336}" y="172" width="312" height="8" rx="4" fill="${i % 2 === 0 ? '#0857c3' : '#307fe2'}"/>
    <text x="${72 + i * 336}" y="214" font-family="Consolas,monospace" font-weight="700" font-size="15" fill="#307fe2">${c[0]}</text>
    <text x="${72 + i * 336}" y="268" font-family="Arial,sans-serif" font-weight="800" font-size="42" fill="#0857c3">${c[1]}</text>
    <text x="${72 + i * 336}" y="298" font-family="Arial,sans-serif" font-size="15" fill="#475569">${c[3]}</text>
  `).join('')}
  <rect x="48" y="344" width="1344" height="512" rx="16" fill="#ffffff" stroke="#bfdbfe" stroke-width="2"/>
  <rect x="48" y="344" width="1344" height="56" rx="16" fill="#0857c3"/>
  <text x="76" y="379" font-family="Consolas,monospace" font-weight="700" font-size="18" fill="#ffffff">IP ADDRESS</text>
  <text x="320" y="379" font-family="Consolas,monospace" font-weight="700" font-size="18" fill="#ffffff">PERANGKAT / UNIT</text>
  <text x="760" y="379" font-family="Consolas,monospace" font-weight="700" font-size="18" fill="#ffffff">VLAN / PORT</text>
  <text x="1060" y="379" font-family="Consolas,monospace" font-weight="700" font-size="18" fill="#ffffff">LATENCY</text>
  <text x="1240" y="379" font-family="Consolas,monospace" font-weight="700" font-size="18" fill="#ffffff">STATUS</text>
  ${rows.map((r, i) => `
    <line x1="48" y1="${458 + i * 74}" x2="1392" y2="${458 + i * 74}" stroke="#e2ecf8" stroke-width="1.5"/>
    <text x="76" y="${442 + i * 74}" font-family="Consolas,monospace" font-weight="700" font-size="20" fill="#0857c3">${r[0]}</text>
    <text x="320" y="${442 + i * 74}" font-family="Arial,sans-serif" font-weight="600" font-size="20" fill="#0f172a">${r[1]}</text>
    <text x="760" y="${442 + i * 74}" font-family="Consolas,monospace" font-size="19" fill="#475569">${r[2]}</text>
    <text x="1060" y="${442 + i * 74}" font-family="Consolas,monospace" font-weight="700" font-size="19" fill="#307fe2">${r[3]}</text>
    <rect x="1232" y="${418 + i * 74}" width="120" height="34" rx="17" fill="#e0f2fe" stroke="#71c5eb" stroke-width="1.5"/>
    <text x="1292" y="${441 + i * 74}" text-anchor="middle" font-family="Consolas,monospace" font-weight="700" font-size="16" fill="#0857c3">${r[4]}</text>
  `).join('')}
</svg>`
}

function makePortalSvg(title, accent, items) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="970" viewBox="0 0 520 970">
  <defs>
    <linearGradient id="phdr" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0857c3"/>
      <stop offset="100%" stop-color="#307fe2"/>
    </linearGradient>
  </defs>
  <rect width="520" height="970" fill="#f4f8fd"/>
  <rect width="520" height="132" fill="url(#phdr)"/>
  <rect y="126" width="520" height="6" fill="#71c5eb"/>
  <text x="32" y="56" font-family="Consolas,monospace" font-size="15" fill="#d8f0fc">PORTAL INTERNAL · BRI JELAMBAR</text>
  <text x="32" y="98" font-family="Arial,sans-serif" font-weight="800" font-size="28" fill="#ffffff">${title}</text>
  ${items.map((it, i) => `
    <rect x="28" y="${158 + i * 150}" width="464" height="128" rx="18" fill="#ffffff" stroke="#71c5eb" stroke-width="2"/>
    <rect x="28" y="${158 + i * 150}" width="8" height="128" rx="4" fill="${i % 2 === 0 ? '#0857c3' : '#307fe2'}"/>
    <text x="56" y="${198 + i * 150}" font-family="Consolas,monospace" font-weight="700" font-size="14" fill="${accent}">${it[0]}</text>
    <text x="56" y="${234 + i * 150}" font-family="Arial,sans-serif" font-weight="800" font-size="23" fill="#0857c3">${it[1]}</text>
    <text x="56" y="${266 + i * 150}" font-family="Arial,sans-serif" font-size="16" fill="#475569">${it[2]}</text>
  `).join('')}
</svg>`
}

const briScreens = {
    'awak-02': makeBriSvg('Monitoring LAN & Pemetaan IP Cabang', 'ONLINE · ANDI HANDIKA', [
        ['TOTAL PERANGKAT', '64', '#60a5fa', 'PC, Printer, EDC & ATM'],
        ['NETWORK LOOPING', '0', '#4ade80', 'Zero loop terdeteksi'],
        ['MESIN EDC AKTIF', '14', '#fbbf24', 'IP Terpetakan Rapi'],
        ['CORE BANKING', '99.9%', '#4ade80', 'Stabil & Terpantau'],
    ], [
        ['10.18.1.10', 'Core Banking Teller 01', 'VLAN 10 · Gi0/1', '1 ms', 'ONLINE'],
        ['10.18.1.14', 'Printer Passbook CS 02', 'VLAN 10 · Gi0/4', '1 ms', 'ONLINE'],
        ['10.18.2.21', 'Mesin EDC Merchant Counter', 'VLAN 20 · Gi0/11', '2 ms', 'ONLINE'],
        ['10.18.3.05', 'ATM / CRM Lobby Utama', 'VLAN 30 · Gi0/18', '1 ms', 'ONLINE'],
        ['10.18.4.02', 'NVR Backup CCTV Audit', 'VLAN 40 · Gi0/22', '1 ms', 'SYNCED'],
        ['10.18.1.25', 'Scanner Dokumen Arsip', 'VLAN 10 · Gi0/8', '2 ms', 'ONLINE'],
    ]),
    'awak-04': makeBriSvg('Deteksi Network Looping Real-Time', 'GUARD ACTIVE · KC JELAMBAR', [
        ['SPANNING TREE', 'OK', '#4ade80', 'Root Bridge Aman'],
        ['PORT TERPANTAU', '48', '#60a5fa', 'Switch Core Lantai 1-4'],
        ['BROADCAST STORM', '0%', '#4ade80', 'Trafik Normal'],
        ['LAST SCAN', '1s', '#7dd3fc', 'Auto-refresh Real-time'],
    ], [
        ['SW-CORE-01', 'Switch Ruang Server Utama', 'Trunk 10G', '0.4 ms', 'CLEAN'],
        ['SW-LT1-TL', 'Switch Area Teller & Kasir', 'VLAN 10', '0.8 ms', 'CLEAN'],
        ['SW-LT2-CS', 'Switch Customer Service', 'VLAN 10', '0.9 ms', 'CLEAN'],
        ['SW-LT3-OP', 'Switch Operasional & Arsip', 'VLAN 15', '1.1 ms', 'CLEAN'],
        ['SW-EDC-01', 'Switch E-Channel & EDC', 'VLAN 20', '1.0 ms', 'CLEAN'],
        ['SW-CCTV-1', 'Switch Keamanan & NVR', 'VLAN 40', '0.7 ms', 'CLEAN'],
    ]),
    'awak-07': makeBriSvg('Dashboard Operasional & Audit Cabang', 'BRI KC JAKARTA JELAMBAR', [
        ['OPNAME ATM/CRM', 'OK', '#4ade80', 'Dual Control CRO'],
        ['BACKUP CCTV', '100%', '#60a5fa', 'Sesuai Standar Audit'],
        ['TIKET SUPPORT', '0 Open', '#4ade80', 'Fast-Response Solved'],
        ['LAPORAN ARSIP', 'TERTIB', '#fbbf24', 'Terverifikasi Harian'],
    ], [
        ['EDC-01..14', 'Konfigurasi IP & Maintenance EDC', 'Harian', '14/14', 'OK'],
        ['ATM-01..04', 'Opname Fisik Kas ATM / CRM', 'Dual Control', '4/4', 'VERIFIED'],
        ['CCTV-NVR', 'Backup Rekaman Video Cabang', 'Audit Std', '30 Hari', 'SYNCED'],
        ['PC-TELLER', 'Troubleshooting PC & Passbook', 'SLA < 10m', '100%', 'SOLVED'],
        ['ARSIP-IT', 'Pelaporan & Dokumentasi Aset', 'Bulanan', 'Lengkap', 'ARCHIVED'],
        ['PORTAL-WEB', 'Aplikasi Web Internal Cabang', 'Intranet', 'v2.4', 'ACTIVE'],
    ]),
    'awak-10': makeBriSvg('Log Pemeliharaan & Arsip IT', 'HISTORY · MYSQL DATABASE', [
        ['TOTAL LOG', '412', '#60a5fa', 'Tercatat di MySQL'],
        ['UPTIME LAN', '99.98%', '#4ade80', 'Kuartal Berjalan'],
        ['PERANGKAT', '64 Unit', '#7dd3fc', 'Terinventarisasi'],
        ['STATUS AUDIT', 'PASS', '#4ade80', 'Zero Temuan'],
    ], [
        ['LOG-412', 'Audit IP Mapping & Switch Port', 'Andi Handika', 'Hari ini', 'DONE'],
        ['LOG-411', 'Backup Rekaman CCTV Mingguan', 'Andi Handika', 'Kemarin', 'DONE'],
        ['LOG-410', 'Konfigurasi Ulang Printer Validasi', 'Andi Handika', '2 hari lalu', 'DONE'],
        ['LOG-409', 'Pendampingan Opname Kas CRM', 'Tim CRO & IT', '3 hari lalu', 'DONE'],
        ['LOG-408', 'Update Direktori Portal SOP', 'Andi Handika', '5 hari lalu', 'DONE'],
        ['LOG-407', 'Pengecekan Stabilitas Link Core', 'Andi Handika', '1 minggu', 'DONE'],
    ]),
}

const portalScreens = {
    'kelarin-02': makePortalSvg('Portal SOP & Direktori', '#0857c3', [
        ['SOP TEKNIS', 'Troubleshooting Printer Passbook', 'Panduan cepat kendala teller & CS'],
        ['JARINGAN', 'Standar Pemetaan IP & EDC', 'Format alokasi IP tiap unit cabang'],
        ['AUDIT CCTV', 'Prosedur Backup Rekaman', 'Jadwal & verifikasi media arsip'],
        ['DIREKTORI', 'Kontak Internal Cabang', 'Ekstensi & PIC operasional cepat'],
        ['WEB APP', 'Vue.js + PHP + MySQL', 'Akses ringan dari intranet cabang'],
    ]),
    'kelarin-03': makePortalSvg('Spin Wheel Grand Prize', '#307fe2', [
        ['PROGRAM BCF', 'Undian Interaktif Cabang', 'Transparan, seru & real-time'],
        ['HADIAH UTAMA', 'Grand Prize BCF Jelambar', 'Animasi putaran halus 60 FPS'],
        ['PESERTA', 'Import Daftar dari Excel', 'Otomatis tanpa duplikasi nama'],
        ['AUDIO & FX', 'Confetti & Sound Effect', 'Menghidupkan acara kebersamaan'],
        ['STACK', 'Vue.js & Tailwind CSS', 'Dibangun mandiri untuk acara BRI'],
    ]),
    'kelarin-04': makePortalSvg('Web Duck Race Interaktif', '#0857c3', [
        ['SHARING SESSION', 'Pengacak Giliran Presentasi', 'Balapan bebek interaktif di layar'],
        ['REAL-TIME', 'Kecepatan Acak & Adil', 'Semua pekerja ikut bersorak'],
        ['CUSTOM TIM', 'Tambah Nama Pekerja Instan', 'Siap dipakai di rapat mingguan'],
        ['KARYA LAIN', 'SI Perpustakaan SMAN 6 Serang', 'PHP + MySQL katalog & peminjaman'],
        ['KARYA LAIN', 'E-Commerce Suku Cadang PC', 'Fullstack web mandiri'],
    ]),
}

// Replace Dumbways certificate frame with Andi Handika's genuine academic & professional credential plaque!
const certSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1380" height="980" viewBox="0 0 1380 980">
  <rect width="1380" height="980" fill="#f7f4ec"/>
  <rect x="44" y="44" width="1292" height="892" fill="none" stroke="#1e3a5f" stroke-width="6"/>
  <rect x="60" y="60" width="1260" height="860" fill="none" stroke="#c59d45" stroke-width="2.5"/>
  <rect x="598" y="108" width="184" height="62" rx="10" fill="#003d82"/>
  <text x="690" y="149" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="30" fill="#ffffff" letter-spacing="4">UNSERA</text>
  <text x="690" y="236" text-anchor="middle" font-family="Georgia,serif" font-size="32" fill="#475569" letter-spacing="6">SARJANA KOMPUTER (S.KOM)</text>
  <line x1="410" y1="262" x2="970" y2="262" stroke="#c59d45" stroke-width="2"/>
  <text x="690" y="344" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" fill="#64748b">Diberikan kepada</text>
  <text x="690" y="438" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="72" fill="#0f172a">ANDI HANDIKA</text>
  <text x="690" y="510" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" fill="#334155">Program Studi S1 Teknik Informatika · Universitas Serang Raya</text>
  <text x="690" y="556" text-anchor="middle" font-family="Consolas,monospace" font-size="24" fill="#003d82" font-weight="700">OKT 2018 – OKT 2022  ·  IPK 3.21 / 4.00</text>
  <rect x="260" y="624" width="860" height="128" rx="14" fill="#eef3fa" stroke="#cbd5e1" stroke-width="2"/>
  <text x="690" y="672" text-anchor="middle" font-family="Consolas,monospace" font-size="20" fill="#2563eb" font-weight="700">PT BANK RAKYAT INDONESIA (PERSERO) TBK</text>
  <text x="690" y="716" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" fill="#0f172a" font-weight="700">Petugas Laporan, Arsip, dan IT — KC Jakarta Jelambar</text>
  <text x="690" y="846" text-anchor="middle" font-family="Consolas,monospace" font-size="18" fill="#64748b" letter-spacing="3">INFRASTRUKTUR LAN · CORE BANKING · VUE.JS · PHP · MYSQL</text>
</svg>`

// Prepare crisp official white BRI logo for top-left of every BRI dashboard header!
const logoSrc = 'C:/Users/andih/.gemini/antigravity/brain/f80999f3-2c2d-493c-9f19-1593431424ab/.user_uploaded/media_1798565001468_89706a11.png'
const rawLogo = await sharp(logoSrc).trim().ensureAlpha().resize({ height: 38 }).raw().toBuffer({ resolveWithObject: true })
for (let i = 0; i < rawLogo.data.length; i += 4) {
    if (rawLogo.data[i + 3] > 0) {
        rawLogo.data[i] = 255
        rawLogo.data[i + 1] = 255
        rawLogo.data[i + 2] = 255
    }
}
const whiteBriSmall = await sharp(rawLogo.data, { raw: { width: rawLogo.info.width, height: rawLogo.info.height, channels: 4 } }).png().toBuffer()

for (const [name, svg] of Object.entries(briScreens)) {
    const buf = Buffer.from(svg.replace(/&(?!(amp|lt|gt|quot|apos);)/g, '&amp;').replace(/SLA < 10m/g, 'SLA &lt; 10m'))
    const composited = await sharp(buf).composite([{ input: whiteBriSmall, left: 42, top: 21 }]).png().toBuffer()
    await sharp(composited).resize(1440, 900).webp({ quality: 86 }).toFile(path.join(layarDir, `${name}-hd.webp`))
    await sharp(composited).resize(1024, 640).webp({ quality: 82 }).toFile(path.join(layarDir, `${name}.webp`))
    await sharp(composited).resize(512, 320).webp({ quality: 78 }).toFile(path.join(layarDir, `${name}-k.webp`))
    console.log('SCREEN_OK', name)
}
for (const [name, svg] of Object.entries(portalScreens)) {
    const buf = Buffer.from(svg.replace(/&(?!(amp|lt|gt|quot|apos);)/g, '&amp;'))
    await sharp(buf).resize(520, 970).webp({ quality: 86 }).toFile(path.join(layarDir, `${name}-hd.webp`))
    await sharp(buf).resize(390, 728).webp({ quality: 82 }).toFile(path.join(layarDir, `${name}.webp`))
    await sharp(buf).resize(260, 485).webp({ quality: 78 }).toFile(path.join(layarDir, `${name}-k.webp`))
    console.log('SCREEN_OK', name)
}
await sharp(Buffer.from(certSvg.replace(/&(?!(amp|lt|gt|quot|apos);)/g, '&amp;'))).resize(1380, 980).webp({ quality: 88 }).toFile(path.join(fotoDir, 'sertifikat.webp'))
console.log('CERT_OK sertifikat.webp')
