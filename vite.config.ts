import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

//gambar pratinjau tautan (WhatsApp, LinkedIn) butuh alamat lengkap, dan alamat itu diisi Vercel saat build
const alamat = process.env.VERCEL_PROJECT_PRODUCTION_URL
const pratinjau: Plugin = {
    name: 'pratinjau-tautan',
    transformIndexHtml: () => {
        if (!alamat) return []
        const isi = { 'og:url': `https://${alamat}/`, 'og:image': `https://${alamat}/og.jpg`, 'og:image:width': '1200', 'og:image:height': '630' }
        return Object.entries(isi).map(([property, content]) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' as const }))
    },
}

export default defineConfig({
    plugins: [react(), pratinjau],
    //siapkan library 3D dari awal, supaya halaman tidak dimuat ulang di tengah jalan saat pengembangan
    optimizeDeps: {
        include: ['three', 'postprocessing', 'n8ao', 'lenis', 'react-dom/client'],
    },
    server: { port: 5173 },
})
