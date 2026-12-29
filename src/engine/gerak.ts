//pengunjung meminta gerakan dikurangi (pengaturan perangkatnya).
//berkas tersendiri: quality.ts memeriksa kartu grafis, jangan sampai ikut dijalankan sebelum layar pembuka bergerak
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
