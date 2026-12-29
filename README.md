# Portofolio 3D Interaktif — Andi Handika

Website portofolio 3D scroll-choreographed berbasis **Three.js** + **Blender 4.0 (`.glb`)** + **Poly Haven CC0 HDRI & PBR**.

- **Live Demo (Cloud Run):** https://andi-handika-3d-549417516350.asia-south1.run.app

## Menjalankan di Komputer Lokal

Pastikan **Node.js** sudah terpasang, lalu jalankan:

```bash
node server.js
```

Buka di browser: `http://localhost:8080`

## Struktur Folder

- `index.html` — Struktur halaman, overlay UI, dan data profil/proyek.
- `styles.css` — Styling responsif, glassmorphism HUD, dan pin 3D.
- `app.js` — Scene Three.js, kamera scroll-choreographed, PBR procedural, dan pencahayaan.
- `server.js` — HTTP static server Node.js (siap lokal maupun Cloud Run).
- `assets/models/` — Model 3D `.glb` (`kamar.glb`, `gedung-bri.glb`, `menara.glb`, `terowongan.glb`, `pohon.glb`).
- `assets/pbr/` — HDRI langit (`sunset.hdr`, `dawn.hdr`) dan tekstur PBR Poly Haven.
- `assets/` — Foto profil & 5 foto Polaroid asli.
- `blender-scripts/` — Script Python Blender 4.0 untuk mengedit/mengekspor ulang model `.glb`.

## Mengganti Model 3D (`.glb`)

Anda bisa mengganti model 3D dengan hasil export Blender sendiri atau hasil *Image-to-3D* (Tripo3D / Meshy.ai) dengan menimpa file di `assets/models/`:
- `gedung-bri.glb` — Gedung BRI KC Jakarta Jelambar
- `menara.glb` — Menara Jam Bata Merah & Gerbang Terowongan
- `kamar.glb` — Kamar Awal & Ending
- `pohon.glb` — Pohon Luar Ruangan

Setelah mengganti file `.glb`, refresh browser dengan `Ctrl+Shift+R`.
