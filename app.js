import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

/* ============================================================================
   KONFIGURASI & DATA ADEGAN
   ============================================================================ */
const PHOTO_SRC = window.__ANDI_PHOTO_DATA_URI__ || './assets/foto-andi.jpg';

const BRI_LAYERS = [
  {
    name: 'Desain UI & Blueprint',
    pin: 'Desain UI',
    desc: 'Kerangka arsitektur aplikasi web internal deteksi network looping dan pemetaan IP seluruh perangkat cabang.'
  },
  {
    name: 'Database & Pemetaan IP',
    pin: 'Database',
    desc: 'Struktur tabel MySQL untuk alokasi IP PC, printer validasi/passbook, scanner, EDC, dan log jaringan.'
  },
  {
    name: 'Backend & Monitoring LAN',
    pin: 'Backend / LAN',
    desc: 'Layanan real-time deteksi potensi network looping guna menjaga kestabilan core banking dan transaksi kasir.'
  },
  {
    name: 'Frontend & Operasional',
    pin: 'Frontend',
    desc: 'Antarmuka web responsif untuk fast-response troubleshooting, konfigurasi EDC, dan opname ATM/CRM.'
  },
  {
    name: 'Deploy & Audit Cabang',
    pin: 'Deploy',
    desc: 'Berjalan aktif di BRI KC Jakarta Jelambar bersama backup CCTV berkala dan pelaporan arsip operasional IT.'
  }
];

const TOOLS_LAYERS = [
  {
    name: 'Desain UI Portal & Event',
    pin: 'Desain UI',
    desc: 'Perancangan antarmuka Portal SOP Cabang, Spin Wheel Grand Prize BCF, dan Web Duck Race interaktif.'
  },
  {
    name: 'Database & Direktori',
    pin: 'Database',
    desc: 'Sentralisasi data SOP teknis harian, direktori kontak internal, serta data katalog perpustakaan & e-commerce.'
  },
  {
    name: 'Backend / RESTful API',
    pin: 'Backend / API',
    desc: 'Logika PHP, MySQL, dan RESTful API untuk pertukaran data yang cepat, akurat, dan transparan.'
  },
  {
    name: 'Frontend Vue.js & Tailwind',
    pin: 'Frontend',
    desc: 'Komponen antarmuka modern yang ringan, interaktif, dan nyaman dipakai di berbagai layar perangkat.'
  },
  {
    name: 'Deploy & Utilisasi Tim',
    pin: 'Deploy',
    desc: 'Digunakan harian oleh pekerja cabang dan menghidupkan acara internal BCF serta sharing session.'
  }
];

const SKILL_PLAQUES = [
  {
    idx: '01 / 05',
    title: 'Infrastruktur & Jaringan',
    items: ['Troubleshooting Hardware/Software', 'Jaringan LAN / WLAN', 'E-Channel & Mesin EDC', 'Monitoring Telekomunikasi']
  },
  {
    idx: '02 / 05',
    title: 'Operasional Perbankan',
    items: ['Core Banking Support', 'Backup Rekaman CCTV', 'Opname Fisik Kas ATM/CRM', 'Laporan & Arsip IT']
  },
  {
    idx: '03 / 05',
    title: 'Web Development',
    items: ['Vue.js', 'Tailwind CSS', 'JavaScript (ES6+)', 'HTML5 & CSS3']
  },
  {
    idx: '04 / 05',
    title: 'Backend & Basis Data',
    items: ['PHP', 'MySQL Database', 'RESTful API', 'IP Address Management']
  },
  {
    idx: '05 / 05',
    title: 'Administrasi & Tools',
    items: ['Microsoft Excel', 'Microsoft Word', 'Printer Validasi & Scanner', 'Tools Internal Cabang']
  }
];

const SECTION_STOPS = [0.0, 0.16, 0.39, 0.59, 0.76, 0.87, 0.985];

/* ============================================================================
   HELPER TEXTURES (WOOD, CITY NIGHT WINDOW, LIVE MONITOR, SUNSET, DAWN, POLAROID)
   ============================================================================ */
function makeWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c402c';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 26, 15, 0.22)' : 'rgba(130, 92, 62, 0.16)';
    ctx.fillRect(0, (i * 3.1) % 512, 512, 1.5 + (i % 3));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCityNightWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#070e1c');
  sky.addColorStop(0.55, '#13223b');
  sky.addColorStop(1, '#263854');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 512);

  // Distant lit Jakarta skyscrapers outside window
  const towers = [
    [24, 170, 74, 342], [108, 120, 88, 392], [208, 210, 66, 302],
    [284, 95, 92, 417], [386, 155, 102, 357]
  ];
  towers.forEach(([x, y, w, h], ti) => {
    ctx.fillStyle = '#09111f';
    ctx.fillRect(x, y, w, h);
    for (let wy = y + 14; wy < 500; wy += 16) {
      for (let wx = x + 8; wx < x + w - 10; wx += 12) {
        const seed = Math.sin(wx * 12.9 + wy * 78.2 + ti * 3.1);
        if (seed > 0.12) {
          ctx.fillStyle = seed > 0.65 ? '#ffe0a3' : '#9cc8ff';
          ctx.fillRect(wx, wy, 6, 7);
        }
      }
    }
  });

  // Subtle power lines & night haze
  ctx.strokeStyle = 'rgba(8, 14, 24, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 260);
  ctx.quadraticCurveTo(256, 295, 512, 245);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSunsetSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#101829');
  g.addColorStop(0.32, '#2d374e');
  g.addColorStop(0.56, '#7b5862');
  g.addColorStop(0.74, '#d9885b');
  g.addColorStop(0.86, '#f4ba7a');
  g.addColorStop(1.0, '#2c2530');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft painterly sunset clouds
  for (let i = 0; i < 36; i++) {
    const cx = (i * 97) % 1024;
    const cy = 120 + (i * 31) % 230;
    const rw = 90 + (i % 5) * 45;
    const rh = 18 + (i % 4) * 10;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
    cg.addColorStop(0, cy > 250 ? 'rgba(255, 194, 130, 0.42)' : 'rgba(218, 134, 102, 0.28)');
    cg.addColorStop(1, 'rgba(255, 180, 120, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant mountain horizon silhouette
  ctx.fillStyle = '#1b2234';
  ctx.beginPath();
  ctx.moveTo(0, 440);
  ctx.lineTo(180, 392);
  ctx.lineTo(390, 422);
  ctx.lineTo(640, 378);
  ctx.lineTo(860, 412);
  ctx.lineTo(1024, 388);
  ctx.lineTo(1024, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDawnSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#102d5c');
  g.addColorStop(0.38, '#2864a8');
  g.addColorStop(0.68, '#6ca4d4');
  g.addColorStop(0.84, '#b8d3e6');
  g.addColorStop(1.0, '#3a4b5c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft dawn clouds
  for (let i = 0; i < 28; i++) {
    const cx = (i * 113) % 1024;
    const cy = 70 + (i * 41) % 210;
    const rw = 100 + (i % 4) * 50;
    const cg = ctx.createRadialGradient(cx, cy, 5, cx, cy, rw);
    cg.addColorStop(0, 'rgba(232, 244, 255, 0.34)');
    cg.addColorStop(1, 'rgba(232, 244, 255, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Misty mountain silhouette behind the tower (like Screenshot 8!)
  ctx.fillStyle = 'rgba(130, 165, 195, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 445);
  ctx.lineTo(280, 395);
  ctx.lineTo(680, 265);
  ctx.lineTo(940, 390);
  ctx.lineTo(1024, 415);
  ctx.lineTo(1024, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLiveMonitorController() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 460;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const lines = [
    { t: '// BRI KC Jakarta Jelambar — IT Ops', c: '#607a9e' },
    { t: 'export const andiHandika = {', c: '#9cc0ff' },
    { t: '  nama: "Andi Handika",', c: '#eef3fa' },
    { t: '  peran: "Laporan, Arsip & IT",', c: '#eef3fa' },
    { t: '  cabang: "BRI KC Jakarta Jelambar",', c: '#60a5fa' },
    { t: '  stack: ["Vue.js", "PHP", "MySQL"],', c: '#7dd3fc' },
    { t: '  lanMonitor: "NO_LOOP_DETECTED",', c: '#4ade80' },
    { t: '  edcStatus: "ONLINE · IP_MAPPED",', c: '#4ade80' },
    { t: '  cctvBackup: "SYNCED_AUDIT_OK",', c: '#a9b8cf' },
    { t: '  portalInternal: "ACTIVE"', c: '#fbbf24' },
    { t: '};', c: '#9cc0ff' }
  ];

  const fullLength = lines.reduce((acc, l) => acc + l.t.length + 1, 0);
  let lastTick = -1;

  function update(elapsed) {
    const tick = Math.floor(elapsed * 10);
    if (tick === lastTick) return;
    lastTick = tick;

    ctx.fillStyle = '#061021';
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.fillStyle = '#0e1f3a';
    ctx.fillRect(0, 0, c.width, 38);
    ['#f87171', '#fbbf24', '#4ade80'].forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(22 + i * 18, 19, 5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#9cc0ff';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText('profil.ts  —  bri-kc-jelambar', 88, 24);

    const cycleChars = Math.floor((elapsed * 24) % (fullLength + 55));
    let remaining = Math.min(cycleChars, fullLength);

    ctx.font = '400 18px "JetBrains Mono", monospace';
    let cursorX = 52;
    let cursorY = 76;

    lines.forEach((line, i) => {
      const y = 76 + i * 31;
      ctx.fillStyle = '#2d4466';
      ctx.fillText(String(i + 1).padStart(2, ' '), 16, y);
      if (remaining > 0) {
        const slice = line.t.slice(0, remaining);
        ctx.fillStyle = line.c;
        ctx.fillText(slice, 52, y);
        if (remaining <= line.t.length) {
          cursorX = 52 + ctx.measureText(slice).width + 3;
          cursorY = y;
        }
        remaining -= (line.t.length + 1);
      }
    });

    if (Math.floor(elapsed * 2.5) % 2 === 0) {
      ctx.fillStyle = '#4f8cff';
      ctx.fillRect(cursorX, cursorY - 16, 9, 20);
    }

    // Mini sunset preview card on right of code (matching Screenshot 2!)
    const prev = ctx.createLinearGradient(520, 90, 520, 230);
    prev.addColorStop(0, '#1e3a6d');
    prev.addColorStop(0.65, '#d9885b');
    prev.addColorStop(1, '#261f2b');
    ctx.fillStyle = prev;
    ctx.fillRect(520, 96, 215, 134);
    ctx.strokeStyle = 'rgba(156, 192, 255, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(520, 96, 215, 134);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillText('BRI KC JELAMBAR 3D', 534, 218);

    // Live ping bars below preview
    for (let b = 0; b < 13; b++) {
      const h = 10 + Math.abs(Math.sin(elapsed * 3.4 + b * 0.7)) * 26;
      ctx.fillStyle = b > 9 ? '#4ade80' : '#4f8cff';
      ctx.fillRect(522 + b * 16, 286 - h, 10, h);
    }

    tex.needsUpdate = true;
  }

  update(0);
  return { texture: tex, update };
}

function makeBriSignTexture() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 170;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 768, 170);
  grad.addColorStop(0, '#00428a');
  grad.addColorStop(0.5, '#00529b');
  grad.addColorStop(1, '#003c7a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 170);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 124);
  ctx.quadraticCurveTo(320, 152, 768, 114);
  ctx.lineTo(768, 170);
  ctx.lineTo(0, 170);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f37021';
  ctx.beginPath();
  ctx.moveTo(0, 140);
  ctx.quadraticCurveTo(340, 164, 768, 132);
  ctx.lineTo(768, 170);
  ctx.lineTo(0, 170);
  ctx.closePath();
  ctx.fill();

  const cx = 315;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(cx - 42, 34, 46, 54);
  ctx.font = '900 32px Inter, Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('B', cx - 32, 74);
  ctx.font = '900 68px Inter, Arial, sans-serif';
  ctx.fillText('BRI', cx + 16, 88);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBillboardLanUiTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 340;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#071224';
  ctx.fillRect(0, 0, 512, 340);
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 328);

  ctx.fillStyle = '#112545';
  ctx.fillRect(18, 18, 476, 36);
  ctx.fillStyle = '#9cc0ff';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('LAN & IP ADDRESS MONITOR · KC JELAMBAR', 30, 41);

  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 3; col++) {
      const x = 22 + col * 112;
      const y = 70 + r * 82;
      ctx.fillStyle = '#0e1f3a';
      ctx.fillRect(x, y, 100, 70);
      ctx.strokeStyle = (r === 1 && col === 1) ? '#4ade80' : 'rgba(96, 165, 250, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 100, 70);
      ctx.fillStyle = '#eef3fa';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(`10.18.${r + 1}.${10 + col * 5}`, x + 8, y + 26);
      ctx.fillStyle = '#4ade80';
      ctx.fillText('● OK 1ms', x + 8, y + 52);
    }
  }

  // Right status column
  ctx.fillStyle = '#0c1b33';
  ctx.fillRect(366, 70, 126, 234);
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.4)';
  ctx.strokeRect(366, 70, 126, 234);
  ctx.fillStyle = '#9cc0ff';
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ['LOOP: 0', 'EDC: 14', 'ATM: 4', 'CCTV: OK', 'CORE: UP'].forEach((t, i) => {
    ctx.fillText(t, 380, 105 + i * 38);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSpinWheelTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256, cy = 256, r = 236;
  ctx.fillStyle = '#f3efe6';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
  ctx.fill();

  const colors = ['#1e3a8a', '#f37021', '#2563eb', '#0284c7', '#d97706', '#1d4ed8', '#0ea5e9', '#ea580c'];
  const labels = ['BCF', 'PRIZE', 'BRI', 'WIN', 'SOP', 'DUCK', 'GRAND', 'LUCKY'];
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = colors[i];
    ctx.fill();
    ctx.strokeStyle = '#0a1324';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((a0 + a1) / 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px Inter, sans-serif';
    ctx.fillText(labels[i], 96, 8);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#0b1628';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWetStoneTileTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0a1322';
  ctx.fillRect(0, 0, 512, 512);
  const size = 64;
  for (let y = 0; y < 512; y += size) {
    for (let x = 0; x < 512; x += size) {
      const shade = 14 + ((x * 7 + y * 13) % 14);
      ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 22})`;
      ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
      ctx.strokeStyle = 'rgba(79, 140, 255, 0.14)';
      ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkillPlaqueTexture(plaque) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  // High-contrast deep obsidian backdrop for razor-sharp readability
  ctx.fillStyle = '#050b16';
  ctx.fillRect(0, 0, c.width, c.height);

  const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  grad.addColorStop(0.5, 'rgba(15, 23, 42, 0.15)');
  grad.addColorStop(1, 'rgba(37, 99, 235, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Crisp glowing left accent bar & outer neon frame
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(32, 34, 12, 444);

  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillText(plaque.idx, 72, 82);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px Anton, Impact, sans-serif';
  ctx.fillText(plaque.title.toUpperCase(), 72, 160);

  // Divider line
  ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
  ctx.fillRect(72, 182, c.width - 120, 3);

  ctx.font = '700 32px Inter, sans-serif';
  plaque.items.forEach((item, i) => {
    const y = 246 + i * 56;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(84, y - 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(item, 112, y);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* --------------------------------------------------------------------------
   HIGH-RES PROCEDURAL PBR GENERATORS (512x512 map + bumpMap + roughnessMap)
   No SSS, low envMapIntensity (reduced fresnel rim), matte 0.85-0.95 masonry
   -------------------------------------------------------------------------- */
function _seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeBrickProceduralMaterial({
  brickColors = ['#9c7d63', '#8c6d54', '#a88a70', '#7e614a', '#96775e'],
  mortarColor = '#3b342e',
  repX = 4,
  repY = 4,
  bumpScale = 0.09,
  seed = 101
} = {}) {
  const size = 512;
  const rng = _seededRand(seed);

  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = size;
  cMap.height = cBump.height = cRough.height = size;

  const ctxM = cMap.getContext('2d');
  const ctxB = cBump.getContext('2d');
  const ctxR = cRough.getContext('2d');

  // Mortar base: dark indented bump (40), ultra-matte roughness (244 => 0.957)
  ctxM.fillStyle = mortarColor;
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = 'rgb(36,36,36)';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(244,244,244)';
  ctxR.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 4;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = Math.round(c * colW + offset + mortar * 0.5);
      const by = Math.round(r * rowH + mortar * 0.5);
      const bw = Math.round(colW - mortar);
      const bh = Math.round(rowH - mortar);

      // Color brick face
      ctxM.fillStyle = brickColors[Math.floor(rng() * brickColors.length)];
      ctxM.fillRect(bx, by, bw, bh);

      // Subtle top/bottom bevel shadow inside each brick for crisp contrast
      ctxM.fillStyle = 'rgba(255,245,230,0.08)';
      ctxM.fillRect(bx, by, bw, 3);
      ctxM.fillStyle = 'rgba(15,10,8,0.18)';
      ctxM.fillRect(bx, by + bh - 3, bw, 3);

      // Bump: raised brick face (175-220)
      const bVal = Math.floor(175 + rng() * 45);
      ctxB.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      ctxB.fillRect(bx, by, bw, bh);

      // Roughness: matte 0.86-0.93 (219-238)
      const rVal = Math.floor(219 + rng() * 19);
      ctxR.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      ctxR.fillRect(bx, by, bw, bh);
    }
  }

  // Fine mineral grain + subtle vertical weathering streaks
  for (let i = 0; i < 6500; i++) {
    const x = Math.floor(rng() * size);
    const y = Math.floor(rng() * size);
    const a = 0.04 + rng() * 0.08;
    ctxM.fillStyle = rng() > 0.5 ? `rgba(255,250,240,${a})` : `rgba(18,14,12,${a + 0.04})`;
    ctxM.fillRect(x, y, 2, 2);
    const bn = rng() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
    ctxB.fillStyle = bn;
    ctxB.fillRect(x, y, 2, 2);
  }
  for (let s = 0; s < 14; s++) {
    const sx = rng() * size;
    const sw = 8 + rng() * 22;
    const g = ctxM.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, 'rgba(20,16,14,0.16)');
    g.addColorStop(0.6, 'rgba(20,16,14,0.04)');
    g.addColorStop(1, 'rgba(15,12,10,0.14)');
    ctxM.fillStyle = g;
    ctxM.fillRect(sx, 0, sw, size);
  }

  const setup = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return new THREE.MeshStandardMaterial({
    map: setup(cMap, true),
    bumpMap: setup(cBump, false),
    bumpScale,
    roughnessMap: setup(cRough, false),
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.22
  });
}

function makeConcreteProceduralMaterial({
  baseColor = '#aeb6c0',
  stainColor = '#666e78',
  repX = 3,
  repY = 3,
  bumpScale = 0.055,
  withJoints = true,
  seed = 202
} = {}) {
  const size = 512;
  const rng = _seededRand(seed);

  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = size;
  cMap.height = cBump.height = cRough.height = size;

  const ctxM = cMap.getContext('2d');
  const ctxB = cBump.getContext('2d');
  const ctxR = cRough.getContext('2d');

  ctxM.fillStyle = baseColor;
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = 'rgb(145,145,145)';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(228,228,228)'; // ~0.89 matte
  ctxR.fillRect(0, 0, size, size);

  // Subtle architectural weathering patches & moisture blotches
  for (let i = 0; i < 42; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 24 + rng() * 75;
    const g = ctxM.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, stainColor + '26');
    g.addColorStop(1, stainColor + '00');
    ctxM.fillStyle = g;
    ctxM.fillRect(x - r, y - r, r * 2, r * 2);

    const rv = Math.floor(218 + rng() * 24);
    ctxR.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
    ctxR.beginPath();
    ctxR.arc(x, y, r * 0.7, 0, Math.PI * 2);
    ctxR.fill();
  }

  // Subtle rain streaks & bottom urban grime
  for (let s = 0; s < 18; s++) {
    const sx = rng() * size;
    const sw = 4 + rng() * 14;
    const g = ctxM.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, 'rgba(20,24,30,0.14)');
    g.addColorStop(0.55, 'rgba(20,24,30,0.02)');
    g.addColorStop(1, 'rgba(20,24,30,0.12)');
    ctxM.fillStyle = g;
    ctxM.fillRect(sx, 0, sw, size);
  }

  // Fine sand/aggregate concrete texture
  for (let i = 0; i < 8500; i++) {
    const x = Math.floor(rng() * size);
    const y = Math.floor(rng() * size);
    const light = rng() > 0.5;
    ctxM.fillStyle = light ? 'rgba(255,255,255,0.055)' : 'rgba(15,20,28,0.075)';
    ctxM.fillRect(x, y, 2, 2);
    ctxB.fillStyle = light ? 'rgba(235,235,235,0.22)' : 'rgba(40,40,40,0.24)';
    ctxB.fillRect(x, y, 2, 2);
  }

  // Cast concrete formwork panel joints & tie-rod pinholes
  if (withJoints) {
    ctxM.strokeStyle = 'rgba(18,22,28,0.22)';
    ctxM.lineWidth = 2;
    ctxB.strokeStyle = 'rgb(45,45,45)';
    ctxB.lineWidth = 3;
    [128, 256, 384].forEach((pos) => {
      ctxM.beginPath(); ctxM.moveTo(0, pos); ctxM.lineTo(size, pos); ctxM.stroke();
      ctxB.beginPath(); ctxB.moveTo(0, pos); ctxB.lineTo(size, pos); ctxB.stroke();
    });
    [256].forEach((pos) => {
      ctxM.beginPath(); ctxM.moveTo(pos, 0); ctxM.lineTo(pos, size); ctxM.stroke();
      ctxB.beginPath(); ctxB.moveTo(pos, 0); ctxB.lineTo(pos, size); ctxB.stroke();
    });
  }

  const setup = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return new THREE.MeshStandardMaterial({
    map: setup(cMap, true),
    bumpMap: setup(cBump, false),
    bumpScale,
    roughnessMap: setup(cRough, false),
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.22
  });
}

function makeTunnelConcreteMetalMaterial(repX = 4, repY = 12) {
  const size = 512;
  const rng = _seededRand(303);

  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = size;
  cMap.height = cBump.height = cRough.height = size;

  const ctxM = cMap.getContext('2d');
  const ctxB = cBump.getContext('2d');
  const ctxR = cRough.getContext('2d');

  // Rough dark concrete base
  ctxM.fillStyle = '#3c434d';
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = 'rgb(135,135,135)';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = 'rgb(228,228,228)';
  ctxR.fillRect(0, 0, size, size);

  // Heavy rough concrete aggregate & rock pockets
  for (let i = 0; i < 9000; i++) {
    const x = Math.floor(rng() * size);
    const y = Math.floor(rng() * size);
    const w = 1 + Math.floor(rng() * 3);
    const light = rng() > 0.48;
    ctxM.fillStyle = light ? 'rgba(170,182,198,0.09)' : 'rgba(12,16,22,0.16)';
    ctxM.fillRect(x, y, w, w);
    ctxB.fillStyle = light ? 'rgba(245,245,245,0.28)' : 'rgba(20,20,20,0.34)';
    ctxB.fillRect(x, y, w, w);
  }

  // Dark weathered concrete rings & riveted metal seam bands
  [0, 128, 256, 384].forEach((y) => {
    ctxM.fillStyle = '#262d36';
    ctxM.fillRect(0, y, size, 16);
    ctxB.fillStyle = 'rgb(215,215,215)';
    ctxB.fillRect(0, y, size, 14);
    ctxR.fillStyle = 'rgb(155,155,155)'; // slightly more metallic/damp band
    ctxR.fillRect(0, y, size, 16);
    for (let rx = 16; rx < size; rx += 32) {
      ctxM.fillStyle = '#525d6d';
      ctxM.beginPath(); ctxM.arc(rx, y + 8, 3.5, 0, Math.PI * 2); ctxM.fill();
      ctxB.fillStyle = 'rgb(255,255,255)';
      ctxB.beginPath(); ctxB.arc(rx, y + 8, 3.5, 0, Math.PI * 2); ctxB.fill();
    }
  });

  // Damp water-seepage vertical streaks
  for (let s = 0; s < 16; s++) {
    const sx = rng() * size;
    const sw = 8 + rng() * 24;
    ctxM.fillStyle = 'rgba(10,16,26,0.22)';
    ctxM.fillRect(sx, 0, sw, size);
    ctxR.fillStyle = 'rgb(110,110,110)'; // damp streak lower roughness
    ctxR.fillRect(sx, 0, sw, size);
  }

  const setup = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return new THREE.MeshStandardMaterial({
    map: setup(cMap, true),
    bumpMap: setup(cBump, false),
    bumpScale: 0.12,
    roughnessMap: setup(cRough, false),
    roughness: 1.0,
    metalness: 0.18,
    envMapIntensity: 0.35,
    side: THREE.DoubleSide
  });
}

function makeContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 48, 256, 256, 248);
  g.addColorStop(0, 'rgba(3, 6, 12, 0.82)');
  g.addColorStop(0.58, 'rgba(3, 6, 12, 0.56)');
  g.addColorStop(0.82, 'rgba(3, 6, 12, 0.22)');
  g.addColorStop(1, 'rgba(3, 6, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function makeBotanicalLeafClusterMaterial() {
  const size = 512;
  const rng = _seededRand(404);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Subtle dark central twigs
  ctx.strokeStyle = '#3a2b1d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 490);
  ctx.quadraticCurveTo(250, 280, 256, 65);
  ctx.stroke();
  for (let b = 0; b < 6; b++) {
    const by = 120 + b * 55;
    const dir = b % 2 === 0 ? -1 : 1;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(256, by);
    ctx.quadraticCurveTo(256 + dir * 70, by - 20, 256 + dir * 150, by - 45);
    ctx.stroke();
  }

  // 72 overlapping painted tropical leaves (dark inner canopy -> sunlit olive-green tips)
  const palette = ['#1d4224', '#26532c', '#2f6333', '#3b7338', '#4a803e', '#234a28'];
  for (let i = 0; i < 72; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.65) * 195;
    const lx = 256 + Math.cos(ang) * rad;
    const ly = 256 + Math.sin(ang) * rad;
    const lw = 22 + rng() * 24;
    const lh = 46 + rng() * 38;
    const rot = ang + (rng() - 0.5) * 1.1;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
    ctx.beginPath();
    ctx.moveTo(0, -lh * 0.5);
    ctx.bezierCurveTo(lw, -lh * 0.2, lw * 0.85, lh * 0.35, 0, lh * 0.5);
    ctx.bezierCurveTo(-lw * 0.85, lh * 0.35, -lw, -lh * 0.2, 0, -lh * 0.5);
    ctx.closePath();
    ctx.fill();

    // Central leaf midrib vein
    ctx.strokeStyle = 'rgba(180,220,140,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -lh * 0.42);
    ctx.lineTo(0, lh * 0.44);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.22
  });
}

function makeBarkProceduralMaterial() {
  const size = 512;
  const rng = _seededRand(505);
  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  cMap.width = cBump.width = size;
  cMap.height = cBump.height = size;
  const ctxM = cMap.getContext('2d');
  const ctxB = cBump.getContext('2d');

  ctxM.fillStyle = '#3f3023';
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = 'rgb(128,128,128)';
  ctxB.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const w = 3 + rng() * 12;
    const dark = rng() > 0.45;
    ctxM.fillStyle = dark ? 'rgba(22,15,10,0.45)' : 'rgba(98,78,58,0.32)';
    ctxM.fillRect(x, 0, w, size);
    ctxB.fillStyle = dark ? 'rgba(30,30,30,0.6)' : 'rgba(220,220,220,0.45)';
    ctxB.fillRect(x, 0, w, size);
  }
  const mapTex = new THREE.CanvasTexture(cMap);
  mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
  mapTex.colorSpace = THREE.SRGBColorSpace;
  const bumpTex = new THREE.CanvasTexture(cBump);
  bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({
    map: mapTex,
    bumpMap: bumpTex,
    bumpScale: 0.08,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.16
  });
}

function makeRealPhotoPolaroidTexture(imgUrl, caption, sub) {
  const c = document.createElement('canvas');
  c.width = 440;
  c.height = 530;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  function drawFrame(img) {
    ctx.fillStyle = '#f2ede3';
    ctx.fillRect(0, 0, 440, 530);
    ctx.fillStyle = '#121d30';
    ctx.fillRect(24, 24, 392, 372);
    if (img) {
      const boxW = 392, boxH = 372;
      const scale = Math.max(boxW / img.width, boxH / img.height);
      const sw = boxW / scale, sh = boxH / scale;
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 24, 24, boxW, boxH);
    }
    const vig = ctx.createRadialGradient(220, 210, 110, 220, 210, 270);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,13,27,0.25)');
    ctx.fillStyle = vig;
    ctx.fillRect(24, 24, 392, 372);

    ctx.fillStyle = '#182436';
    ctx.font = '700 24px Inter, sans-serif';
    ctx.fillText(caption, 28, 448);
    ctx.fillStyle = '#536580';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(sub, 28, 480);
    tex.needsUpdate = true;
  }

  drawFrame(null);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => drawFrame(img);
  img.src = imgUrl;
  return tex;
}

function makeNameplateTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 280;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#091529';
  ctx.fillRect(0, 0, 512, 280);
  ctx.strokeStyle = '#4f8cff';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 488, 256);
  ctx.fillStyle = '#4f8cff';
  ctx.font = '900 64px Anton, Impact, sans-serif';
  ctx.fillText('AH', 38, 104);
  ctx.fillStyle = '#eef3fa';
  ctx.font = '700 30px Inter, sans-serif';
  ctx.fillText('ANDI HANDIKA', 38, 174);
  ctx.fillStyle = '#9cc0ff';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText('IT SUPPORT · BRI KC JAKARTA JELAMBAR', 38, 214);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Helper: creates a glowing architectural blueprint wireframe clone of any Group
function createBlueprintWireframe(sourceGroup, colorHex = 0x7dd3fc) {
  const wireGroup = new THREE.Group();
  const lineMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72 });
  sourceGroup.updateMatrixWorld(true);
  sourceGroup.traverse((child) => {
    if (child.isMesh && child.geometry) {
      const edges = new THREE.EdgesGeometry(child.geometry, 18);
      const line = new THREE.LineSegments(edges, lineMat);
      line.position.copy(child.position);
      line.rotation.copy(child.rotation);
      line.scale.copy(child.scale);
      wireGroup.add(line);
    }
  });
  return wireGroup;
}

/* ============================================================================
   INISIALISASI THREE.JS & 7 ADEGAN 3D
   ============================================================================ */
function initPortfolio3D() {
  const canvas = document.getElementById('sceneCanvas');
  const preloader = document.getElementById('preloader');
  const preloaderBar = document.getElementById('preloaderBar');
  const preloaderText = document.getElementById('preloaderText');
  const labelLayer = document.getElementById('labelLayer');
  const sceneCurtain = document.getElementById('sceneCurtain');
  const hint3d = document.getElementById('hint3d');

  const setProgress = (pct, msg) => {
    if (preloaderBar) preloaderBar.style.width = `${pct}%`;
    if (preloaderText) preloaderText.textContent = `${msg} · ${pct}%`;
  };

  setProgress(18, 'MENYIAPKAN RENDERER & SHADOW');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    console.warn('WebGL unavailable:', err);
    canvas.hidden = true;
    finishPreloader();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060d1b);
  scene.fog = new THREE.FogExp2(0x060d1b, 0.011);

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0.3, 2.25, 7.2);

  const hemi = new THREE.HemisphereLight(0x9bc4ff, 0x101829, 0.45);
  scene.add(hemi);

  function configureSharpShadow(dirLight, halfSize = 9, far = 34) {
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = far;
    dirLight.shadow.camera.left = -halfSize;
    dirLight.shadow.camera.right = halfSize;
    dirLight.shadow.camera.top = halfSize;
    dirLight.shadow.camera.bottom = -halfSize;
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.02;
    dirLight.shadow.camera.updateProjectionMatrix();
  }

  // High-threshold cinematic UnrealBloomPass (only true emissives bloom, never overexposing facades!)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.22,
    0.42,
    0.94
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // Real Poly Haven CC0 360° HDRIs (both Environment Lighting AND Photographic Sky Background!)
  let sunsetBgTex = null;
  let sunsetEnvMap = null;
  let dawnBgTex = null;
  let dawnEnvMap = null;
  const darkBgColor = new THREE.Color(0x060d1b);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rgbe = new RGBELoader();
  rgbe.load('./assets/pbr/sunset.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    sunsetBgTex = hdr;
    sunsetEnvMap = pmrem.fromEquirectangular(hdr).texture;
    scene.environment = sunsetEnvMap;
    scene.environmentIntensity = 0.46;
  });
  rgbe.load('./assets/pbr/dawn.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    dawnBgTex = hdr;
    dawnEnvMap = pmrem.fromEquirectangular(hdr).texture;
  });

  // Helper to load Poly Haven PBR texture sets (Diffuse + Normal + Roughness + optional AO)
  const texLoader = new THREE.TextureLoader();
  function makePolyHavenMat(prefix, colorHex, repX, repY, roughness = 0.85, metalness = 0.05, side = THREE.FrontSide, normalScale = 1.0, hasAo = false) {
    const loadMap = (suffix, isColor) => {
      const t = texLoader.load(`./assets/pbr/${prefix}_${suffix}.jpg`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repX, repY);
      if (isColor) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const cfg = {
      color: colorHex,
      map: loadMap('diff', true),
      normalMap: loadMap('nor', false),
      normalScale: new THREE.Vector2(normalScale, normalScale),
      roughnessMap: loadMap('rough', false),
      roughness,
      metalness,
      side
    };
    if (hasAo) {
      cfg.aoMap = loadMap('ao', false);
      cfg.aoMapIntensity = 1.15;
    }
    return new THREE.MeshStandardMaterial(cfg);
  }

  const woodMat = makePolyHavenMat('wood', 0xb89374, 2, 1, 0.56, 0.06, THREE.FrontSide, 0.85, true);
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x162133, roughness: 0.34, metalness: 0.72, envMapIntensity: 0.45 });
  const wallMat = makePolyHavenMat('plaster', 0x26354a, 2, 2, 0.92, 0.02, THREE.FrontSide, 0.45, false);
  const cobblePbrMat = makePolyHavenMat('cobble', 0x4b5b6e, 6, 5, 0.48, 0.15, THREE.FrontSide, 0.95, false);
  const asphaltPbrMat = makePolyHavenMat('asphalt', 0x3b414a, 6, 4, 0.58, 0.12, THREE.FrontSide, 1.1, true);
  const sssLeafMat = new THREE.MeshStandardMaterial({ color: 0x266941, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.25 });

  // Real Poly Haven wood plank floor (4x4) + matte architectural brick/concrete materials matching all 5 reference photos
  const woodFloorMat = makePolyHavenMat('wood', 0x8f6b4e, 4, 4, 0.62, 0.04, THREE.FrontSide, 0.9, true);
  const heroBrickWallMat = makeBrickProceduralMaterial({
    brickColors: ['#6e6156', '#61544a', '#786a5e', '#594d44'],
    mortarColor: '#36302b',
    repX: 2.2,
    repY: 1.8,
    bumpScale: 0.085,
    seed: 109
  });
  const heroPlasterWallMat = makeConcreteProceduralMaterial({
    baseColor: '#7a7773',
    stainColor: '#524f4b',
    repX: 2,
    repY: 2,
    bumpScale: 0.03,
    withJoints: false,
    seed: 110
  });
  const madingBrickWallMat = makeBrickProceduralMaterial({
    brickColors: ['#b5a594', '#a89785', '#c2b3a3', '#9d8c7b'],
    mortarColor: '#72675d',
    repX: 2.2,
    repY: 1.8,
    bumpScale: 0.075,
    seed: 111
  });

  // BRI KC Jakarta Jelambar: matte weathered concrete (0.88-0.94), reflective glass, crisp red-orange-yellow accents
  const briConcreteGreyMat = makeConcreteProceduralMaterial({ baseColor: '#b4b8be', stainColor: '#6d727a', repX: 1.5, repY: 1.5, bumpScale: 0.075, seed: 211 });
  const briConcreteLightMat = makeConcreteProceduralMaterial({ baseColor: '#d2d5d9', stainColor: '#868b92', repX: 1.5, repY: 1.5, bumpScale: 0.06, seed: 212 });
  const briCoralPlasterMat = makeConcreteProceduralMaterial({ baseColor: '#c9382b', stainColor: '#701b14', repX: 1.5, repY: 1.5, bumpScale: 0.055, withJoints: false, seed: 213 });
  const briOchrePlasterMat = makeConcreteProceduralMaterial({ baseColor: '#e0a229', stainColor: '#825a10', repX: 1.5, repY: 1.5, bumpScale: 0.055, withJoints: false, seed: 214 });
  const briBlueFasciaMat = makeConcreteProceduralMaterial({ baseColor: '#124696', stainColor: '#09224d', repX: 1.5, repY: 1.0, bumpScale: 0.04, withJoints: false, seed: 215 });
  const briPaverBrickMat = makeBrickProceduralMaterial({ brickColors: ['#7d5f53', '#6e5247', '#8a6b5e', '#5e463d'], mortarColor: '#362c28', repX: 3.5, repY: 3.5, bumpScale: 0.08, seed: 216 });
  const briGlassMat = new THREE.MeshStandardMaterial({ color: 0x16293d, roughness: 0.12, metalness: 0.45, envMapIntensity: 0.95 });
  const briChampagneAluMat = new THREE.MeshStandardMaterial({ color: '#c49d68', roughness: 0.52, metalness: 0.35, envMapIntensity: 0.38 });
  const briIronMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.65, metalness: 0.48, envMapIntensity: 0.28 });

  // Red-Brick Arched Clock Tower: deep red weathered brick + weathered stone + oxidized verdigris copper roof
  const towerBrickMat = makeBrickProceduralMaterial({
    brickColors: ['#8e4030', '#7b3325', '#9d4c39', '#6c2b1f', '#873b2c'],
    mortarColor: '#362e29',
    repX: 1.4,
    repY: 1.5,
    bumpScale: 0.12,
    seed: 311
  });
  const towerStoneTrimMat = makeConcreteProceduralMaterial({
    baseColor: '#a8a296',
    stainColor: '#5a554c',
    repX: 1.4,
    repY: 1.4,
    bumpScale: 0.085,
    seed: 312
  });
  const towerCopperRoofMat = makeConcreteProceduralMaterial({
    baseColor: '#4c8774',
    stainColor: '#284c40',
    repX: 1.6,
    repY: 1.6,
    bumpScale: 0.055,
    withJoints: true,
    seed: 313
  });
  towerCopperRoofMat.metalness = 0.28;
  towerCopperRoofMat.roughness = 0.68;

  const treeBarkMat = makeBarkProceduralMaterial();
  const treeLeafMat = makeBotanicalLeafClusterMaterial();

  const tunnelArchConcreteMat = makeTunnelConcreteMetalMaterial(4, 14);
  tunnelArchConcreteMat.side = THREE.BackSide;
  const tunnelWetBrickMat = makePolyHavenMat('stonebrick', 0x9c624c, 16, 2, 0.72, 0.08, THREE.DoubleSide, 1.45, true);

  const daylightGalleryWallMat = makeConcreteProceduralMaterial({
    baseColor: '#e2e4e8',
    stainColor: '#b5bac2',
    repX: 2.5,
    repY: 2,
    bumpScale: 0.025,
    withJoints: false,
    seed: 411
  });
  const contactShadowTex = makeContactShadowTexture();
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });

  // Classic Roman-numeral clock dial texture for the Red-Brick Clock Tower
  const towerClockCanvas = document.createElement('canvas');
  towerClockCanvas.width = 256; towerClockCanvas.height = 256;
  const tctx = towerClockCanvas.getContext('2d');
  tctx.fillStyle = '#ece8dc';
  tctx.beginPath(); tctx.arc(128, 128, 122, 0, Math.PI * 2); tctx.fill();
  tctx.strokeStyle = '#262320'; tctx.lineWidth = 8; tctx.stroke();
  tctx.lineWidth = 2; tctx.beginPath(); tctx.arc(128, 128, 96, 0, Math.PI * 2); tctx.stroke();
  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  tctx.fillStyle = '#1f1c19'; tctx.font = '700 20px Georgia, serif'; tctx.textAlign = 'center'; tctx.textBaseline = 'middle';
  romans.forEach((rn, idx) => {
    const a = (idx / 12) * Math.PI * 2 - Math.PI / 2;
    tctx.fillText(rn, 128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80);
  });
  tctx.strokeStyle = '#141210'; tctx.lineWidth = 7; tctx.beginPath(); tctx.moveTo(128, 128); tctx.lineTo(128, 62); tctx.stroke();
  tctx.lineWidth = 5; tctx.beginPath(); tctx.moveTo(128, 128); tctx.lineTo(180, 102); tctx.stroke();
  const towerClockTex = new THREE.CanvasTexture(towerClockCanvas);
  towerClockTex.colorSpace = THREE.SRGBColorSpace;
  const towerClockMat = new THREE.MeshStandardMaterial({ map: towerClockTex, roughness: 0.45, metalness: 0.05 });

  setProgress(35, 'MEMBANGUN KAMAR MALAM & JENDELA KOTA');

  /* --------------------------------------------------------------------------
     ADEGAN 1: KAMAR KERJA MALAM HARI (Referensi Foto: Lantai Kayu, Bata Ekspos, Kasur, Lampu Hangat & Jendela Kota)
     -------------------------------------------------------------------------- */
  const heroGroup = new THREE.Group();
  heroGroup.position.set(2.15, 0, 0);
  scene.add(heroGroup);

  // Back warm-grey matte plaster wall + Right matte exposed brick window wall + Natural wood plank floor
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 0.3), heroPlasterWallMat);
  backWall.position.set(-0.5, 2.6, -2.2);
  backWall.receiveShadow = true;
  heroGroup.add(backWall);

  const brickWallTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 6.5), heroBrickWallMat);
  brickWallTop.position.set(4.12, 5.4, 0.2);
  brickWallTop.receiveShadow = true;
  heroGroup.add(brickWallTop);
  const brickWallBot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.35, 6.5), heroBrickWallMat);
  brickWallBot.position.set(4.12, 0.65, 0.2);
  brickWallBot.receiveShadow = true;
  heroGroup.add(brickWallBot);
  const brickWallBack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 6.5, 2.2), heroBrickWallMat);
  brickWallBack.position.set(4.12, 2.8, -2.35);
  brickWallBack.receiveShadow = true;
  heroGroup.add(brickWallBack);

  const heroFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), woodFloorMat);
  heroFloor.rotation.x = -Math.PI / 2;
  heroFloor.position.set(0, 0.01, 0.8);
  heroFloor.receiveShadow = true;
  heroGroup.add(heroFloor);

  // Wooden Bed, Grey Bedding, Pillow, Rug & Nightstand (matching reference photo, all castShadow & receiveShadow!)
  const bedGroup = new THREE.Group();
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 3.2), woodMat);
  bedFrame.position.set(0, 0.28, 0);
  bedFrame.castShadow = true; bedFrame.receiveShadow = true;
  bedGroup.add(bedFrame);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 0.14), woodMat);
  headboard.position.set(0, 0.72, -1.55);
  headboard.castShadow = true; headboard.receiveShadow = true;
  bedGroup.add(headboard);
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xb8b5ae, roughness: 0.92, metalness: 0.0 });
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.28, 3.04), mattressMat);
  mattress.position.set(0, 0.56, 0.02);
  mattress.castShadow = true; mattress.receiveShadow = true;
  bedGroup.add(mattress);
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x5c5b58, roughness: 0.94, metalness: 0.0 });
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.16, 1.85), blanketMat);
  blanket.position.set(0, 0.68, 0.52);
  blanket.castShadow = true; blanket.receiveShadow = true;
  bedGroup.add(blanket);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.52), new THREE.MeshStandardMaterial({ color: 0xc9c3b8, roughness: 0.92 }));
  pillow.position.set(0, 0.78, -1.12);
  pillow.rotation.x = 0.12;
  pillow.castShadow = true; pillow.receiveShadow = true;
  bedGroup.add(pillow);
  const bedRug = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.03, 3.5),
    makeConcreteProceduralMaterial({ baseColor: '#7a7268', stainColor: '#544e46', repX: 2, repY: 2, bumpScale: 0.04, withJoints: false, seed: 112 })
  );
  bedRug.position.set(0.65, 0.02, 0.2);
  bedRug.receiveShadow = true;
  bedGroup.add(bedRug);
  bedGroup.position.set(-3.35, 0, 1.35);
  heroGroup.add(bedGroup);

  // PC Tower with subtle RGB front fans under right side of desk + Dual Speakers + Framed Wall Posters
  const pcTower = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.82, 0.76), darkMetal);
  pcTower.position.set(2.05, 0.42, -0.35);
  pcTower.castShadow = true; pcTower.receiveShadow = true;
  heroGroup.add(pcTower);
  [0.24, 0.44, 0.64].forEach((fy, idx) => {
    const fanRing = new THREE.Mesh(
      new THREE.RingGeometry(0.055, 0.075, 16),
      new THREE.MeshBasicMaterial({ color: [0x38bdf8, 0xa855f7, 0x34d399][idx], side: THREE.DoubleSide })
    );
    fanRing.position.set(2.05, fy, 0.04);
    heroGroup.add(fanRing);
  });
  [-1.05, 1.75].forEach((sx) => {
    const spk = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.24), darkMetal);
    spk.position.set(sx, 1.32, -0.45);
    spk.castShadow = true; spk.receiveShadow = true;
    heroGroup.add(spk);
  });
  [[-1.65, 3.35], [-0.45, 3.35]].forEach(([px, py]) => {
    const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.98, 0.05), darkMetal);
    pFrame.position.set(px, py, -2.02);
    pFrame.castShadow = true; pFrame.receiveShadow = true;
    heroGroup.add(pFrame);
    const pArt = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.85), new THREE.MeshStandardMaterial({ color: 0x384b68, roughness: 0.7 }));
    pArt.position.set(px, py, -1.99);
    heroGroup.add(pArt);
  });

  // Right wall framing + REAL 3D CITY SKYSCRAPERS outside the window
  const windowCityTex = makeCityNightWindowTexture();
  const city3D = new THREE.Group();
  const bldgSpecs = [
    [7.2, -3.5, 2.2, 7.5, 2.0], [8.5, -0.8, 2.6, 10.5, 2.4], [7.8, 2.2, 2.0, 8.2, 2.2],
    [11.5, -4.2, 3.2, 12.0, 3.0], [12.2, -0.2, 3.4, 14.5, 3.2], [11.0, 3.6, 2.8, 9.8, 2.8],
    [15.8, -2.5, 4.0, 15.5, 3.8], [16.4, 2.5, 3.6, 13.0, 3.4]
  ];
  const bldgMat = new THREE.MeshStandardMaterial({
    color: 0x0e192c,
    map: windowCityTex,
    emissive: 0x8cb8ff,
    emissiveMap: windowCityTex,
    emissiveIntensity: 0.72,
    roughness: 0.72,
    envMapIntensity: 0.25
  });
  bldgSpecs.forEach(([bx, bz, bw, bh, bd], idx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgMat);
    tower.position.set(bx, bh / 2 - 2.5, bz);
    city3D.add(tower);
    if (idx % 2 === 0) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff4444 }));
      beacon.position.set(bx, bh - 2.4, bz);
      city3D.add(beacon);
    }
  });
  heroGroup.add(city3D);

  // Crisp White Window Mullions & Sheer Pleated Grey Curtain (matching reference photo!)
  const whiteFrameMat = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.55, metalness: 0.05 });
  [-1.2, 0.0, 1.2].forEach((wz) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.15, 0.1), whiteFrameMat);
    bar.position.set(4.02, 2.85, wz);
    bar.castShadow = true;
    bar.receiveShadow = true;
    heroGroup.add(bar);
  });
  [1.3, 2.85, 4.35].forEach((wy) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 2.55), whiteFrameMat);
    bar.position.set(4.02, wy, 0.0);
    bar.castShadow = true;
    bar.receiveShadow = true;
    heroGroup.add(bar);
  });
  const curtain = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 4.4, 0.92),
    new THREE.MeshStandardMaterial({ color: 0x8f8c86, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.15 })
  );
  curtain.position.set(3.86, 2.45, -1.55);
  curtain.castShadow = true;
  curtain.receiveShadow = true;
  heroGroup.add(curtain);

  // Load beveled Blender 4.0 kamar.glb with full castShadow & receiveShadow
  const gltfLoader = new GLTFLoader();
  gltfLoader.load('./assets/models/kamar.glb?v=11', (gltf) => {
    const roomModel = gltf.scene;
    roomModel.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material && obj.material.name === 'Desk_Walnut') obj.material = woodMat;
        if (obj.material && obj.material.name === 'Plant_Green') obj.material = sssLeafMat;
      }
    });
    heroGroup.add(roomModel);
  });

  // Live Animated Monitor Screen overlay mounted onto Blender Monitor_Bezel (crisp & readable!)
  const liveMonitor = createLiveMonitorController();
  const monScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.68, 1.52),
    new THREE.MeshBasicMaterial({ map: liveMonitor.texture })
  );
  monScreen.position.set(0.35, 2.18, -0.47);
  monScreen.castShadow = true;
  monScreen.receiveShadow = true;
  heroGroup.add(monScreen);

  // Real analog alarm clock face on desk
  const clockCanvas = document.createElement('canvas');
  clockCanvas.width = 256; clockCanvas.height = 256;
  const cctx = clockCanvas.getContext('2d');
  cctx.fillStyle = '#0e1726';
  cctx.beginPath(); cctx.arc(128, 128, 120, 0, Math.PI * 2); cctx.fill();
  cctx.strokeStyle = '#94a3b8'; cctx.lineWidth = 10; cctx.stroke();
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    cctx.strokeStyle = '#e2e8f0'; cctx.lineWidth = 4;
    cctx.beginPath();
    cctx.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
    cctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
    cctx.stroke();
  }
  cctx.strokeStyle = '#ffffff'; cctx.lineWidth = 6; cctx.beginPath(); cctx.moveTo(128, 128); cctx.lineTo(128, 56); cctx.stroke();
  cctx.strokeStyle = '#60a5fa'; cctx.lineWidth = 5; cctx.beginPath(); cctx.moveTo(128, 128); cctx.lineTo(182, 140); cctx.stroke();
  const clockFaceTex = new THREE.CanvasTexture(clockCanvas);
  clockFaceTex.colorSpace = THREE.SRGBColorSpace;

  const clockHero = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.12, 24),
    [
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.7 }),
      new THREE.MeshBasicMaterial({ map: clockFaceTex }),
      new THREE.MeshStandardMaterial({ color: 0x1e293b })
    ]
  );
  clockHero.rotation.x = Math.PI / 2;
  clockHero.position.set(-1.95, 1.3, 0.25);
  clockHero.castShadow = true;
  clockHero.receiveShadow = true;
  heroGroup.add(clockHero);

  const steamParticles = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xdce8ff, transparent: true, opacity: 0.22 })
    );
    s.position.set(-0.55, 1.4 + i * 0.14, 0.38);
    s.userData = { phase: i * 0.9, baseX: -0.55 };
    heroGroup.add(s);
    steamParticles.push(s);
  }

  // Hero Room Lighting: Cool Night Window Key (2048x2048) vs Rich Warm Desk Lamp & Under-Desk Strip
  const heroWindowDir = new THREE.DirectionalLight(0x6da4ff, 1.15);
  heroWindowDir.position.set(6.5, 4.6, 3.0);
  heroWindowDir.target.position.set(-0.6, 1.1, -0.8);
  configureSharpShadow(heroWindowDir, 6.2, 22);
  heroGroup.add(heroWindowDir);
  heroGroup.add(heroWindowDir.target);

  const warmLampLight = new THREE.PointLight(0xffa43d, 7.6, 13, 1.45);
  warmLampLight.position.set(1.95, 2.52, -0.05);
  warmLampLight.castShadow = true;
  warmLampLight.shadow.mapSize.set(1024, 1024);
  warmLampLight.shadow.bias = -0.0005;
  heroGroup.add(warmLampLight);

  const deskStripLight = new THREE.PointLight(0xff9f43, 3.8, 7.5, 1.6);
  deskStripLight.position.set(0.4, 1.12, -1.35);
  heroGroup.add(deskStripLight);

  const screenBlueLight = new THREE.PointLight(0x4f8cff, 2.8, 7.5, 1.6);
  screenBlueLight.position.set(0.35, 2.15, 0.65);
  heroGroup.add(screenBlueLight);

  const shelfLight = new THREE.PointLight(0xffb866, 3.4, 8, 1.6);
  shelfLight.position.set(0.4, 3.45, -1.2);
  heroGroup.add(shelfLight);

  setProgress(52, 'MEMBANGUN GEDUNG BRI + LINGKUNGAN HIDUP');

  /* --------------------------------------------------------------------------
     ADEGAN 2: GEDUNG BRI KC JAKARTA JELAMBAR — BETON REALISTIS + JALAN KOTA & VEGETASI (z = -34)
     -------------------------------------------------------------------------- */
  const briWorld = new THREE.Group();
  briWorld.position.set(2.6, -0.5, -34);
  scene.add(briWorld);

  const briKeyLight = new THREE.DirectionalLight(0xffd2a8, 1.35);
  briKeyLight.position.set(9, 13, 10);
  briKeyLight.target.position.set(0, 2.2, 0);
  configureSharpShadow(briKeyLight, 9.5, 36);
  briWorld.add(briKeyLight);
  briWorld.add(briKeyLight.target);

  const briSunsetRim = new THREE.PointLight(0xff9b54, 1.0, 22);
  briSunsetRim.position.set(-6, 4.5, -5);
  briWorld.add(briSunsetRim);
  const briBlueFill = new THREE.PointLight(0x60a5fa, 0.9, 20);
  briBlueFill.position.set(5, 3.5, 7);
  briWorld.add(briBlueFill);

  // Urban Jakarta Jl. Makaliwe Raya wet asphalt road (Poly Haven asphalt PBR + AO)
  const briGround = new THREE.Mesh(new THREE.PlaneGeometry(38, 26), asphaltPbrMat);
  briGround.rotation.x = -Math.PI / 2;
  briGround.position.set(-0.5, -0.02, 1.5);
  briGround.receiveShadow = true;
  briWorld.add(briGround);

  // Concrete sidewalk curb separating BRI parking lot from Jl. Makaliwe Raya asphalt
  const curb = new THREE.Mesh(new THREE.BoxGeometry(18, 0.14, 0.42), briConcreteGreyMat);
  curb.position.set(0, 0.05, 3.35);
  curb.castShadow = true;
  curb.receiveShadow = true;
  briWorld.add(curb);

  // Dashed white Jakarta urban road lane markings
  const laneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.84, metalness: 0.0 });
  for (let m = -6; m <= 6; m++) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.14), laneMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(m * 2.3, 0.01, 5.2);
    briWorld.add(dash);
  }

  // Real-time planar wet-asphalt reflection strip on Jl. Makaliwe Raya
  const puddleMirror = new Reflector(new THREE.PlaneGeometry(14, 3.2), {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x364354
  });
  puddleMirror.rotation.x = -Math.PI / 2;
  puddleMirror.position.set(0, 0.006, 5.1);
  briWorld.add(puddleMirror);

  // Urban street lamps along Jl. Makaliwe Raya sidewalk
  [-4.4, 4.4].forEach((lx) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 3.2, 8), darkMetal);
    pole.position.set(lx, 1.6, 3.35);
    pole.castShadow = true;
    briWorld.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.75), darkMetal);
    arm.position.set(lx, 3.16, 3.7);
    briWorld.add(arm);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
    lamp.position.set(lx, 3.1, 4.05);
    briWorld.add(lamp);
  });

  // Living Urban Greenery: roadside planter beds, instanced grass tufts & realistic Blender multi-branch trees
  const soilBedMat = makeConcreteProceduralMaterial({ baseColor: '#3a332b', stainColor: '#1f1b16', repX: 3, repY: 2, bumpScale: 0.08, withJoints: false, seed: 501 });

  [[-6.8, 0.8, 4.2, 6.2], [6.6, 0.8, 4.2, 6.2]].forEach(([px, pz, pw, pd]) => {
    const planter = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.18, pd), soilBedMat);
    planter.position.set(px, 0.07, pz);
    planter.receiveShadow = true;
    briWorld.add(planter);
  });

  // Load real Blender 4.0 multi-branch botanical tree (pohon.glb) & place around BRI and Menara
  const briTreePlacements = [
    [-6.2, 1.8, 0.95, 0.3], [-7.4, -1.2, 1.15, 1.7], [6.1, 1.6, 1.0, 2.5], [7.2, -1.4, 1.18, 4.1]
  ];
  const towerTreePlacements = [
    [-6.8, -1.8, 1.15, 0.5], [-9.2, 2.4, 1.35, 1.9], [-7.5, -5.5, 1.4, 3.2],
    [6.6, -1.5, 1.2, 0.9], [8.8, 2.8, 1.3, 2.4], [7.8, -5.2, 1.38, 4.6]
  ];
  gltfLoader.load('./assets/models/pohon.glb?v=11', (gltf) => {
    const treeProto = gltf.scene;
    treeProto.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material && obj.material.name === 'Tree_Bark') obj.material = treeBarkMat;
        if (obj.material && obj.material.name === 'Tree_Leaf') obj.material = treeLeafMat;
      }
    });
    briTreePlacements.forEach(([tx, tz, sc, ry]) => {
      const t = treeProto.clone();
      t.position.set(tx, 0.14, tz);
      t.scale.set(sc, sc, sc);
      t.rotation.y = ry;
      briWorld.add(t);
    });
    towerTreePlacements.forEach(([tx, tz, sc, ry]) => {
      const t = treeProto.clone();
      t.position.set(tx, 0.16, tz);
      t.scale.set(sc, sc, sc);
      t.rotation.y = ry;
      towerWorld.add(t);
    });
  });

  // Instanced grass tufts for living flanking vegetation in BRI & Tower worlds
  const bladeGeo = new THREE.ConeGeometry(0.045, 0.36, 4);
  bladeGeo.translate(0, 0.18, 0);
  const grassBladeMat = new THREE.MeshStandardMaterial({ color: 0x35693d, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.18 });
  const grassDummy = new THREE.Object3D();

  const briGrassCount = 260;
  const briGrassSeeds = [];
  const briGrassInst = new THREE.InstancedMesh(bladeGeo, grassBladeMat, briGrassCount);
  briGrassInst.receiveShadow = true;
  const gRng = _seededRand(707);
  for (let i = 0; i < briGrassCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const gx = side * (4.9 + gRng() * 3.8);
    const gz = -2.4 + gRng() * 6.0;
    const rotY = gRng() * Math.PI * 2;
    const sc = 0.65 + gRng() * 0.95;
    briGrassSeeds.push({ x: gx, y: 0.15, z: gz, rotY, sc, phase: gRng() * Math.PI * 2 });
    grassDummy.position.set(gx, 0.15, gz);
    grassDummy.rotation.set(0, rotY, 0);
    grassDummy.scale.set(sc, sc, sc);
    grassDummy.updateMatrix();
    briGrassInst.setMatrixAt(i, grassDummy.matrix);
  }
  briWorld.add(briGrassInst);

  // Glowing LAN & IP Monitor Billboard Stand beside the BRI building
  const billboard = new THREE.Group();
  [-1.25, 1.25].forEach((bx) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 8), darkMetal);
    pole.position.set(bx, 1.15, 0);
    pole.castShadow = true;
    billboard.add(pole);
  });
  const bbScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.55),
    new THREE.MeshBasicMaterial({ map: makeBillboardLanUiTexture() })
  );
  bbScreen.position.set(0, 1.45, 0.03);
  billboard.add(bbScreen);
  billboard.position.set(-4.35, 0, 2.3);
  billboard.rotation.y = 0.25;
  briWorld.add(billboard);

  // Rotatable BRI Building Group (Loaded from Blender 4.0 gedung-bri.glb + Procedural Matte Concrete PBR!)
  const briGroup = new THREE.Group();
  briWorld.add(briGroup);

  // Contact shadow decal directly beneath BRI building footprint
  const briContactShadow = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 6.8), contactShadowMat);
  briContactShadow.rotation.x = -Math.PI / 2;
  briContactShadow.position.set(0.15, 0.015, 0.1);
  briGroup.add(briContactShadow);

  // Glowing blueprint grid under the building foundation
  const briGrid = new THREE.GridHelper(8.4, 14, 0x60a5fa, 0x2563eb);
  briGrid.position.set(0, 0.04, 0.2);
  briGroup.add(briGrid);

  const briSolidFloors = [];
  const briWireFloors = [];
  const briLayerAnchors = [
    new THREE.Vector3(2.8, 0.65, 1.4),
    new THREE.Vector3(2.8, 1.55, 0.9),
    new THREE.Vector3(2.8, 2.45, 0.9),
    new THREE.Vector3(2.8, 3.35, 0.9),
    new THREE.Vector3(2.6, 4.45, 0.9)
  ];

  const briMatMap = {
    Stucco_Grey: briConcreteGreyMat,
    Concrete_Light: briConcreteLightMat,
    Coral_Red: briCoralPlasterMat,
    Ochre_Yellow: briOchrePlasterMat,
    BRI_Blue: briBlueFasciaMat,
    Brick_Paver: briPaverBrickMat,
    Curtain_Glass: briGlassMat,
    Champagne_Alu: briChampagneAluMat,
    Dark_Iron: briIronMat,
    Folding_Shutter: briIronMat
  };

  new GLTFLoader().load('./assets/models/gedung-bri.glb?v=11', (gltf) => {
    const root = gltf.scene;
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mName = obj.material && obj.material.name;
        if (mName && briMatMap[mName]) {
          obj.material = briMatMap[mName];
        } else if (obj.material && obj.material.isMeshStandardMaterial) {
          obj.material.envMapIntensity = 0.22;
        }
      }
    });
    for (let i = 0; i < 5; i++) {
      const fl = root.getObjectByName(`Floor_${i}`);
      if (!fl) continue;
      if (i === 0) {
        const signFace = new THREE.Mesh(
          new THREE.PlaneGeometry(3.22, 0.68),
          new THREE.MeshBasicMaterial({ map: makeBriSignTexture() })
        );
        signFace.position.set(0.25, 1.52, 1.94);
        fl.add(signFace);
      }
      const wire = createBlueprintWireframe(fl, 0x8ed4ff);
      wire.position.copy(fl.position);
      briGroup.add(wire);
      briGroup.add(fl);
      briWireFloors.push(wire);
      briSolidFloors.push(fl);
    }
  });

  // Glowing blue construction scan ring on BRI building
  const briScanRing = new THREE.Mesh(
    new THREE.RingGeometry(3.1, 3.3, 48),
    new THREE.MeshBasicMaterial({ color: 0x60a5fa, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  briScanRing.rotation.x = -Math.PI / 2;
  briGroup.add(briScanRing);

  setProgress(68, 'MEMBANGUN MENARA BATA & LANSKAP VEGETASI');

  /* --------------------------------------------------------------------------
     ADEGAN 3: MENARA LANDMARK — BATA MORTAR MATTE REALISTIS + HAMPARAN VEGETASI (z = -74)
     -------------------------------------------------------------------------- */
  const towerWorld = new THREE.Group();
  towerWorld.position.set(1.6, -0.6, -74);
  scene.add(towerWorld);

  const towerSun = new THREE.DirectionalLight(0xfff1dc, 1.55);
  towerSun.position.set(9, 15, 11);
  towerSun.target.position.set(0, 3.5, 0);
  configureSharpShadow(towerSun, 10.5, 40);
  towerWorld.add(towerSun);
  towerWorld.add(towerSun.target);

  const towerBlueBounce = new THREE.PointLight(0x60a5fa, 1.2, 22);
  towerBlueBounce.position.set(-4, 4, 6);
  towerWorld.add(towerBlueBounce);

  // Wet reflective cobblestone dawn plaza + REAL-TIME PLANAR REFLECTION!
  const towerPlaza = new THREE.Mesh(new THREE.PlaneGeometry(38, 26), cobblePbrMat);
  towerPlaza.rotation.x = -Math.PI / 2;
  towerPlaza.position.set(0, 0, 1);
  towerPlaza.receiveShadow = true;
  towerWorld.add(towerPlaza);

  const towerMirror = new Reflector(new THREE.PlaneGeometry(14, 6.2), {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x45586e
  });
  towerMirror.rotation.x = -Math.PI / 2;
  towerMirror.position.set(0, 0.02, 5.4);
  towerWorld.add(towerMirror);

  // Living Landscape around Tower: lush green grass/paddy banks flanking the plaza
  const meadowMat = makeConcreteProceduralMaterial({ baseColor: '#2d4d2c', stainColor: '#1b301a', repX: 5, repY: 4, bumpScale: 0.09, withJoints: false, seed: 601 });
  [[-11.5, 0.5], [11.5, 0.5]].forEach(([mx, mz]) => {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(13, 0.24, 24), meadowMat);
    bank.position.set(mx, 0.08, mz);
    bank.receiveShadow = true;
    towerWorld.add(bank);
  });

  const towerGrassCount = 460;
  const towerGrassSeeds = [];
  const towerGrassInst = new THREE.InstancedMesh(bladeGeo, grassBladeMat, towerGrassCount);
  towerGrassInst.receiveShadow = true;
  const tgRng = _seededRand(808);
  for (let i = 0; i < towerGrassCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const gx = side * (5.2 + tgRng() * 9.5);
    const gz = -8.0 + tgRng() * 16.5;
    const rotY = tgRng() * Math.PI * 2;
    const sc = 0.75 + tgRng() * 1.35;
    towerGrassSeeds.push({ x: gx, y: 0.18, z: gz, rotY, sc, phase: tgRng() * Math.PI * 2 });
    grassDummy.position.set(gx, 0.18, gz);
    grassDummy.rotation.set(0, rotY, 0);
    grassDummy.scale.set(sc, sc, sc);
    grassDummy.updateMatrix();
    towerGrassInst.setMatrixAt(i, grassDummy.matrix);
  }
  towerWorld.add(towerGrassInst);

  const towerGrid = new THREE.GridHelper(11, 16, 0x7dd3fc, 0x3b82f6);
  towerGrid.position.set(0, 0.03, 0);
  towerWorld.add(towerGrid);

  const towerGroup = new THREE.Group();
  towerWorld.add(towerGroup);

  // Contact shadow decal right at the base of the Menara
  const towerContactShadow = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 8.8), contactShadowMat);
  towerContactShadow.rotation.x = -Math.PI / 2;
  towerContactShadow.position.set(0, 0.022, 0);
  towerGroup.add(towerContactShadow);

  const towerSolidTiers = [];
  const towerWireTiers = [];
  const towerLayerAnchors = [
    new THREE.Vector3(2.3, 1.0, 1.8),
    new THREE.Vector3(1.8, 2.5, 1.3),
    new THREE.Vector3(1.7, 4.1, 1.2),
    new THREE.Vector3(1.6, 5.7, 1.2),
    new THREE.Vector3(1.5, 7.2, 1.1)
  ];

  const spinWheelTex = makeSpinWheelTexture();
  const spinWheelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 0.08, 32),
    [new THREE.MeshStandardMaterial({ color: 0x1e293b }), new THREE.MeshBasicMaterial({ map: spinWheelTex }), new THREE.MeshBasicMaterial({ map: spinWheelTex })]
  );
  spinWheelMesh.rotation.x = Math.PI / 2;
  spinWheelMesh.position.set(0, 0.78, 1.08);

  const towerMatMap = {
    Red_Brick: towerBrickMat,
    Weathered_Stone: towerStoneTrimMat,
    Copper_Verdigris: towerCopperRoofMat,
    Clock_Face: towerClockMat,
    Iron_Dark: briIronMat,
    Tower_Glass: briGlassMat
  };

  gltfLoader.load('./assets/models/menara.glb?v=11', (gltf) => {
    const root = gltf.scene;
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mName = obj.material && obj.material.name;
        if (mName && towerMatMap[mName]) {
          obj.material = towerMatMap[mName];
        } else if (obj.material && obj.material.isMeshStandardMaterial) {
          obj.material.envMapIntensity = 0.22;
        }
      }
    });
    for (let i = 0; i < 5; i++) {
      const tr = root.getObjectByName(`Tier_${i}`);
      if (!tr) continue;
      if (i === 1) {
        spinWheelMesh.position.set(0, 0.85, 1.56);
        tr.add(spinWheelMesh);
      }
      const wire = createBlueprintWireframe(tr, 0x7dd3fc);
      wire.position.copy(tr.position);
      towerGroup.add(wire);
      towerGroup.add(tr);
      towerWireTiers.push(wire);
      towerSolidTiers.push(tr);
    }
  });

  // Flying glowing blue assembly blocks
  const assemblyBlocks = [];
  const blockMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x2563eb,
    emissiveIntensity: 0.9,
    roughness: 0.2
  });
  for (let i = 0; i < 42; i++) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), blockMat);
    const tierY = 1.6 + (i / 42) * 5.2;
    const ang = i * 1.15;
    const r = 1.6 + (i % 4) * 0.45;
    blk.userData = { targetY: tierY, ang, r, phase: i * 0.4 };
    towerGroup.add(blk);
    assemblyBlocks.push(blk);
  }

  setProgress(82, 'MEMBANGUN TEROWONGAN BAWAH TANAH & BATA BASAH');

  /* --------------------------------------------------------------------------
     ADEGAN 4: TEROWONGAN BAWAH TANAH — BETON KASAR + BATA BASAH + RUSUK BAJA + LAMPU UTILITAS + GENANGAN REFLEKTIF
     -------------------------------------------------------------------------- */
  const tunnelGroup = new THREE.Group();
  tunnelGroup.position.set(1.6, 0, 0); // Aligned dead-center with Red-Brick Tower Archway (x = 1.6)!
  scene.add(tunnelGroup);

  // Outer arched concrete vault (side: THREE.BackSide, RepeatWrapping rough concrete PBR)
  const archVaultGeo = new THREE.CylinderGeometry(5.15, 5.15, 72, 32, 1, true, 0, Math.PI);
  archVaultGeo.rotateZ(Math.PI / 2);
  archVaultGeo.rotateY(Math.PI / 2);
  const archVault = new THREE.Mesh(archVaultGeo, tunnelArchConcreteMat);
  archVault.position.set(0, -1.35, -124);
  archVault.receiveShadow = true;
  tunnelGroup.add(archVault);

  // Exposed wet red-brick lower tunnel side walls (matching reference photo!)
  [-4.75, 4.75].forEach((wx) => {
    const brickStrip = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.35, 72), tunnelWetBrickMat);
    brickStrip.position.set(wx, -0.35, -124);
    brickStrip.receiveShadow = true;
    tunnelGroup.add(brickStrip);

    // Raised concrete side curb / walkway along tunnel edges
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.34, 72), briConcreteGreyMat);
    walkway.position.set(wx > 0 ? 4.05 : -4.05, -1.48, -124);
    walkway.receiveShadow = true;
    tunnelGroup.add(walkway);
  });

  // Wet dark concrete base channel + thin glossy water puddle floor (roughness 0.08) + real-time Reflector
  const tunnelFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 72),
    new THREE.MeshStandardMaterial({ map: makeWetStoneTileTexture(), roughness: 0.11, metalness: 0.25, envMapIntensity: 1.35 })
  );
  tunnelFloor.rotation.x = -Math.PI / 2;
  tunnelFloor.position.set(0, -1.62, -124);
  tunnelFloor.receiveShadow = true;
  tunnelGroup.add(tunnelFloor);

  const tunnelMirror = new Reflector(new THREE.PlaneGeometry(6.6, 68), {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0x3b4858
  });
  tunnelMirror.rotation.x = -Math.PI / 2;
  tunnelMirror.position.set(0, -1.58, -124);
  tunnelGroup.add(tunnelMirror);

  const puddleGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1524,
    roughness: 0.06,
    metalness: 0.28,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.65
  });
  for (let p = 0; p < 14; p++) {
    const px = ((p % 3) - 1) * 1.25;
    const pz = -94 - p * 4.6;
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.0 + (p % 3) * 0.42, 20), puddleGlassMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.scale.set(1.0, 2.0, 1.0);
    puddle.position.set(px, -1.56, pz);
    tunnelGroup.add(puddle);
  }

  // Heavy dark curved steel I-beam tunnel ribs + overhead cable trays + warm wall bulkhead utility lamps
  const ribSteelMat = new THREE.MeshStandardMaterial({
    color: 0x222831,
    roughness: 0.64,
    metalness: 0.62,
    envMapIntensity: 0.42
  });
  const bulkheadLensMat = new THREE.MeshBasicMaterial({ color: 0xffe4b0 });
  for (let i = 0; i < 16; i++) {
    const z = -92 - i * 4.2;
    const steelRib = new THREE.Mesh(new THREE.TorusGeometry(4.92, 0.22, 10, 36, Math.PI), ribSteelMat);
    steelRib.position.set(0, -1.35, z);
    tunnelGroup.add(steelRib);

    // Small warm bulkhead utility lamps mounted on BOTH left & right tunnel walls (matching reference!)
    [-4.42, 4.42].forEach((lx) => {
      const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.48), ribSteelMat);
      fixture.position.set(lx, 0.72, z + 2.1);
      tunnelGroup.add(fixture);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.34), bulkheadLensMat);
      lens.position.set(lx > 0 ? lx - 0.04 : lx + 0.04, 0.72, z + 2.1);
      tunnelGroup.add(lens);
    });

    if (i % 3 === 0) {
      const wpL = new THREE.PointLight(0xffcb78, 3.2, 14, 1.6);
      wpL.position.set(-3.4, 0.9, z + 2.1);
      tunnelGroup.add(wpL);
      const wpR = new THREE.PointLight(0xffcb78, 3.2, 14, 1.6);
      wpR.position.set(3.4, 0.9, z + 2.1);
      tunnelGroup.add(wpR);
    }
  }
  // Overhead industrial cable trays running the length of the tunnel ceiling
  [-1.65, 1.65].forEach((tx) => {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 70), ribSteelMat);
    tray.position.set(tx, 3.1, -124);
    tunnelGroup.add(tray);
  });

  const tunnelAmbientFill = new THREE.PointLight(0x88b4e6, 3.5, 44);
  tunnelAmbientFill.position.set(0, 1.8, -122);
  tunnelGroup.add(tunnelAmbientFill);

  // Bright radiant daylight tunnel exit portal at far end
  const exitPortal = new THREE.Mesh(
    new THREE.CircleGeometry(4.6, 32),
    new THREE.MeshBasicMaterial({ color: 0xf0f7ff, fog: false })
  );
  exitPortal.position.set(0, 1.4, -158.5);
  tunnelGroup.add(exitPortal);
  const exitGlowLight = new THREE.PointLight(0xeef6ff, 15, 38, 1.35);
  exitGlowLight.position.set(0, 1.4, -154);
  tunnelGroup.add(exitGlowLight);

  // 5 Alternating LEFT & RIGHT high-contrast Emissive 3D Skill Plaques (straight & crisp along camera path)
  const plaqueMeshes = [];
  SKILL_PLAQUES.forEach((plaque, i) => {
    const z = -99 - i * 10.6;
    const side = i % 2 === 0 ? -1 : 1;
    const g = new THREE.Group();
    const pTex = makeSkillPlaqueTexture(plaque);
    const pMat = new THREE.MeshStandardMaterial({
      map: pTex,
      emissive: 0xffffff,
      emissiveMap: pTex,
      emissiveIntensity: 0.88,
      roughness: 0.35,
      metalness: 0.1
    });
    const plaqueBoard = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.35, 0.08), [
      darkMetal, darkMetal, darkMetal, darkMetal, pMat, darkMetal
    ]);
    g.add(plaqueBoard);
    [-0.65, 0.65].forEach((by) => {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.09, 0.09), darkMetal);
      bracket.position.set(side * 2.7, by, -0.06);
      g.add(bracket);
    });
    g.position.set(side * 1.62, 0.92, z);
    g.rotation.y = side * -0.16;
    tunnelGroup.add(g);
    plaqueMeshes.push(g);
  });

  /* --------------------------------------------------------------------------
     ADEGAN 5: TENTANG SAYA — RUANG GALERI SIANG TERANG (Lantai Kayu, Bata Ekspos & Beton Matte, z = -182)
     -------------------------------------------------------------------------- */
  const aboutGroup = new THREE.Group();
  aboutGroup.position.set(-2.2, 0.6, -182);
  scene.add(aboutGroup);

  const galleryWall = new THREE.Mesh(new THREE.BoxGeometry(14, 9.0, 0.4), daylightGalleryWallMat);
  galleryWall.position.set(0, 0.4, -0.5);
  galleryWall.receiveShadow = true;
  aboutGroup.add(galleryWall);

  const galleryFloor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), woodFloorMat);
  galleryFloor.rotation.x = -Math.PI / 2;
  galleryFloor.position.set(0, -3.35, 4.5);
  galleryFloor.receiveShadow = true;
  aboutGroup.add(galleryFloor);

  // Architectural wooden baseboard (plint) & black overhead track-spotlight bar
  const aboutPlint = new THREE.Mesh(new THREE.BoxGeometry(14, 0.24, 0.12), woodMat);
  aboutPlint.position.set(0, -3.22, -0.26);
  aboutGroup.add(aboutPlint);
  const aboutTrack = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.07, 0.08), darkMetal);
  aboutTrack.position.set(0, 2.65, 0.35);
  aboutGroup.add(aboutTrack);
  [-1.2, 0, 1.2].forEach((sx) => {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 10), darkMetal);
    head.position.set(sx, 2.52, 0.42);
    head.rotation.x = 0.45;
    aboutGroup.add(head);
  });

  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(3.45, 4.25, 0.22), new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.65, metalness: 0.05 }));
  frameOuter.castShadow = true;
  frameOuter.receiveShadow = true;
  aboutGroup.add(frameOuter);
  const matBoard = new THREE.Mesh(new THREE.BoxGeometry(3.15, 3.95, 0.24), new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.88 }));
  matBoard.receiveShadow = true;
  aboutGroup.add(matBoard);
  const photoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 });
  new THREE.TextureLoader().load(PHOTO_SRC, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    photoMat.map = tex;
    photoMat.needsUpdate = true;
  });
  const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 3.32), photoMat);
  photoPlane.position.z = 0.135;
  aboutGroup.add(photoPlane);

  const aboutDaylight = new THREE.DirectionalLight(0xfffaf2, 1.5);
  aboutDaylight.position.set(4.5, 5.2, 6.5);
  aboutDaylight.target = frameOuter;
  configureSharpShadow(aboutDaylight, 6.5, 22);
  aboutGroup.add(aboutDaylight);
  const aboutFill = new THREE.PointLight(0xf4f8ff, 3.6, 18);
  aboutFill.position.set(-2.5, 2.5, 5.2);
  aboutGroup.add(aboutFill);

  /* --------------------------------------------------------------------------
     ADEGAN 6: DARI SERANG KE JAKARTA — RUANGAN MADING SIANG TERANG (Lantai Kayu, Bata Ekspos, Track Lights, z = -212)
     -------------------------------------------------------------------------- */
  const originGroup = new THREE.Group();
  originGroup.position.set(2.35, 0.5, -212);
  scene.add(originGroup);

  const originWall = new THREE.Mesh(new THREE.BoxGeometry(14.5, 9.0, 0.4), daylightGalleryWallMat);
  originWall.position.set(0, 0.4, -0.5);
  originWall.receiveShadow = true;
  originGroup.add(originWall);

  // Exposed light-beige brick side wall & natural warm wood floor (matching Daylight Mading reference!)
  const originBrickSide = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.0, 12), madingBrickWallMat);
  originBrickSide.position.set(-5.8, 0.4, 5.2);
  originBrickSide.receiveShadow = true;
  originGroup.add(originBrickSide);

  const originFloor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), woodFloorMat);
  originFloor.rotation.x = -Math.PI / 2;
  originFloor.position.set(0, -3.25, 4.5);
  originFloor.receiveShadow = true;
  originGroup.add(originFloor);

  // Overhead black track-spotlight rail illuminating the Mading Portfolio board evenly
  const madingTrack = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.08, 0.09), darkMetal);
  madingTrack.position.set(0.05, 3.25, 0.35);
  originGroup.add(madingTrack);
  [-2.2, -0.7, 0.8, 2.3].forEach((sx) => {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.22, 10), darkMetal);
    head.position.set(sx, 3.12, 0.42);
    head.rotation.x = 0.45;
    originGroup.add(head);
  });

  // Clean cork/wood mading board backing + frame on bright daylight wall
  const madingFrame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.2, 0.14), woodMat);
  madingFrame.position.set(0.05, 0.35, -0.22);
  madingFrame.castShadow = true;
  madingFrame.receiveShadow = true;
  originGroup.add(madingFrame);
  const madingCork = new THREE.Mesh(
    new THREE.BoxGeometry(6.85, 4.85, 0.16),
    makeConcreteProceduralMaterial({ baseColor: '#c7a982', stainColor: '#8a6f4d', repX: 3, repY: 2, bumpScale: 0.04, withJoints: false, seed: 901 })
  );
  madingCork.position.set(0.05, 0.35, -0.19);
  madingCork.receiveShadow = true;
  originGroup.add(madingCork);

  const polaroidsData = [
    { img: './assets/polaroid-banten.jpg', caption: 'Masjid Agung Banten', sub: 'Serang · Kota Asal', pos: [-2.15, 1.38, 0.05], rot: 0.08 },
    { img: './assets/polaroid-kaibon.jpg', caption: 'Keraton Kaibon', sub: 'Cagar Budaya Serang', pos: [0.05, 1.65, 0.06], rot: -0.05 },
    { img: './assets/polaroid-serang.jpg', caption: 'Kota Serang, Banten', sub: 'SMAN 2 & UNSERA (2022)', pos: [2.2, 1.25, 0.05], rot: 0.06 },
    { img: './assets/polaroid-monas.jpg', caption: 'Monumen Nasional', sub: 'Langkah Karir di Jakarta', pos: [-1.05, -0.88, 0.07], rot: -0.07 },
    { img: './assets/polaroid-bri.jpg', caption: 'BRI KC Jelambar', sub: 'Agu 2024 – Sekarang', pos: [1.28, -0.95, 0.07], rot: 0.05 }
  ];
  const pinPoints = [];
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
  polaroidsData.forEach((p) => {
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(1.62, 1.96, 0.03),
      new THREE.MeshStandardMaterial({ map: makeRealPhotoPolaroidTexture(p.img, p.caption, p.sub), roughness: 0.55, metalness: 0.0 })
    );
    card.position.set(...p.pos);
    card.rotation.z = p.rot;
    card.castShadow = true;
    card.receiveShadow = true;
    originGroup.add(card);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), pinMat);
    pin.position.set(p.pos[0], p.pos[1] + 0.85, p.pos[2] + 0.06);
    pin.castShadow = true;
    originGroup.add(pin);
    pinPoints.push(pin.position.clone());
  });
  originGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pinPoints), new THREE.LineBasicMaterial({ color: 0xe11d48 })));

  const originDaylight = new THREE.DirectionalLight(0xfffaf0, 1.5);
  originDaylight.position.set(3.8, 5.4, 7.2);
  originDaylight.target = madingFrame;
  configureSharpShadow(originDaylight, 7.5, 24);
  originGroup.add(originDaylight);
  const originFill = new THREE.PointLight(0xeef5ff, 3.6, 20);
  originFill.position.set(-2.2, 2.6, 5.5);
  originGroup.add(originFill);

  /* --------------------------------------------------------------------------
     ADEGAN 7: KONTAK — KAMAR BLENDER 3D PAGI HARI (z = -244)
     -------------------------------------------------------------------------- */
  const contactGroup = new THREE.Group();
  contactGroup.position.set(2.15, 0, -244);
  scene.add(contactGroup);

  const morningWall = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 0.3), daylightGalleryWallMat);
  morningWall.position.set(-0.5, 2.6, -2.2);
  morningWall.receiveShadow = true;
  contactGroup.add(morningWall);

  // Mullioned morning window looking onto dawn sky
  [-1.2, 0.0, 1.2].forEach((wz) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.6, 0.08), darkMetal);
    bar.position.set(4.06, 2.7, wz);
    bar.castShadow = true;
    contactGroup.add(bar);
  });
  [1.2, 2.7, 4.3].forEach((wy) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 4.6), darkMetal);
    bar.position.set(4.06, wy, -0.1);
    bar.castShadow = true;
    contactGroup.add(bar);
  });

  // Load real Blender 4.0 kamar.glb into morning Contact scene!
  gltfLoader.load('./assets/models/kamar.glb?v=11', (gltf) => {
    const morningModel = gltf.scene;
    morningModel.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material && obj.material.name === 'Desk_Walnut') obj.material = woodMat;
        if (obj.material && obj.material.name === 'Plant_Green') obj.material = sssLeafMat;
      }
    });
    contactGroup.add(morningModel);
  });

  // Clean 3D AH — Andi Handika business card stand on the Blender walnut desk
  const cardStandBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.45), darkMetal);
  cardStandBase.position.set(0.35, 1.12, 0.32);
  cardStandBase.castShadow = true;
  contactGroup.add(cardStandBase);
  const cardPlane = new THREE.Mesh(
    new THREE.BoxGeometry(1.62, 0.9, 0.05),
    new THREE.MeshStandardMaterial({ map: makeNameplateTexture(), roughness: 0.32, metalness: 0.2 })
  );
  cardPlane.position.set(0.35, 1.6, 0.3);
  cardPlane.rotation.x = -0.14;
  cardPlane.castShadow = true;
  contactGroup.add(cardPlane);

  const morningSun = new THREE.DirectionalLight(0xffe9cc, 1.75);
  morningSun.position.set(7, 8, 6);
  morningSun.target.position.set(0, 1.4, 0);
  configureSharpShadow(morningSun, 6.5, 26);
  contactGroup.add(morningSun);
  contactGroup.add(morningSun.target);
  const morningFill = new THREE.PointLight(0xdbeafe, 2.2, 16);
  morningFill.position.set(-1.5, 3.2, 3.8);
  contactGroup.add(morningFill);

  /* --------------------------------------------------------------------------
     SLEEK MINIMAL CALLOUT PINS & DRAG-TO-ROTATE INTERACTION
     -------------------------------------------------------------------------- */
  let pinnedBriLayer = null;
  let pinnedToolsLayer = null;

  const briPins = BRI_LAYERS.map((l, idx) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'pin-3d';
    const sp = document.createElement('span');
    sp.textContent = l.pin;
    el.appendChild(sp);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      pinnedBriLayer = idx;
    });
    labelLayer.appendChild(el);
    return el;
  });

  const toolsPins = TOOLS_LAYERS.map((l, idx) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'pin-3d';
    const sp = document.createElement('span');
    sp.textContent = l.pin;
    el.appendChild(sp);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      pinnedToolsLayer = idx;
    });
    labelLayer.appendChild(el);
    return el;
  });

  let isDragging = false;
  let dragStartX = 0;
  let userBriRotY = 0, userToolsRotY = 0;
  let targetUserBriRotY = 0, targetUserToolsRotY = 0;

  window.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.panel, header, nav, dialog, button, a')) return;
    if (currentPanel.startsWith('bri') || currentPanel.startsWith('tools')) {
      isDragging = true;
      dragStartX = e.clientX;
      canvas.classList.add('sedang-geser');
    }
  });
  window.addEventListener('pointermove', (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    if (!isDragging) return;
    const dx = (e.clientX - dragStartX) * 0.009;
    dragStartX = e.clientX;
    if (currentPanel.startsWith('bri')) targetUserBriRotY += dx;
    if (currentPanel.startsWith('tools')) targetUserToolsRotY += dx;
  }, { passive: true });
  window.addEventListener('pointerup', () => {
    isDragging = false;
    canvas.classList.remove('sedang-geser');
  });

  /* --------------------------------------------------------------------------
     KOREOGRAFI KAMERA (HERO -> MONITOR -> BRI SUNSET -> TOWER -> ARCHWAY -> TUNNEL -> ROOM)
     -------------------------------------------------------------------------- */
  const panels = Array.from(document.querySelectorAll('.panel'));
  const dots = Array.from(document.querySelectorAll('.titik-btn'));
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  const btnSkip = document.getElementById('btnSkipJourney');

  const briLayerNum = document.getElementById('briLayerNum');
  const briLayerName = document.getElementById('briLayerName');
  const briLayerFill = document.getElementById('briLayerFill');
  const briLayerDesc = document.getElementById('briLayerDesc');

  const toolsLayerNum = document.getElementById('toolsLayerNum');
  const toolsLayerName = document.getElementById('toolsLayerName');
  const toolsLayerFill = document.getElementById('toolsLayerFill');
  const toolsLayerDesc = document.getElementById('toolsLayerDesc');

  const skillHudIdx = document.getElementById('skillHudIdx');
  const skillHudTitle = document.getElementById('skillHudTitle');
  const skillHudItems = document.getElementById('skillHudItems');

  const camKeyframes = [
    { t: 0.00, pos: [0.35, 2.25, 7.2], look: [1.35, 1.95, -0.3] },       // Hero room + city window
    { t: 0.09, pos: [1.85, 2.18, 2.8], look: [2.45, 2.15, -0.5] },       // Zooming INTO live monitor
    { t: 0.13, pos: [2.48, 2.18, 0.15], look: [2.5, 2.18, -0.8] },       // Inside monitor
    { t: 0.16, pos: [-1.1, 2.4, -22.2], look: [1.1, 2.0, -34.0] },       // BRI Sunset Blueprint + Puddles
    { t: 0.25, pos: [2.2, 3.0, -21.6], look: [1.7, 2.35, -34.0] },       // BRI Constructing Solid
    { t: 0.34, pos: [6.8, 2.6, -25.4], look: [2.3, 2.0, -34.0] },        // BRI Side Showcase
    { t: 0.39, pos: [-1.8, 3.4, -58.5], look: [0.8, 3.2, -74.0] },       // Tower Wireframe + Flying Blocks
    { t: 0.48, pos: [1.6, 3.8, -58.0], look: [1.3, 3.4, -74.0] },        // Tower Solid Sunlit Dawn
    { t: 0.54, pos: [1.6, 1.35, -64.5], look: [1.6, 0.9, -74.0] },       // Descending to Tower Archway!
    { t: 0.575, pos: [1.6, 0.85, -75.5], look: [1.6, 0.85, -94.0] },     // Passing STRAIGHT through Tower Archway into Tunnel Mouth!
    { t: 0.60, pos: [1.6, 0.9, -91.5], look: [1.6, 0.85, -108.0] },      // Dead-Center Inside Textured Concrete Tunnel!
    { t: 0.725, pos: [1.6, 0.98, -148.0], look: [1.6, 1.15, -159.0] },   // Approaching Radiant Daylight Tunnel Exit!
    { t: 0.76, pos: [0.8, 0.75, -174.4], look: [-1.45, 0.65, -182.0] },  // About Framed Portrait (Daylight Gallery)
    { t: 0.835, pos: [0.6, 0.75, -175.2], look: [-1.55, 0.65, -182.0] },
    { t: 0.87, pos: [-0.9, 0.6, -203.0], look: [0.85, 0.55, -212.0] },   // 5 Real Polaroids Mading Wall (Daylight)
    { t: 0.94, pos: [-0.5, 0.5, -203.6], look: [1.05, 0.5, -212.0] },
    { t: 0.97, pos: [-0.4, 2.3, -236.2], look: [1.15, 1.8, -244.0] },    // Contact Morning Room
    { t: 1.00, pos: [0.35, 2.25, -236.8], look: [1.35, 1.85, -244.3] }
  ];

  function sampleCamera(t) {
    for (let i = 0; i < camKeyframes.length - 1; i++) {
      const a = camKeyframes[i], b = camKeyframes[i + 1];
      if (t >= a.t && t <= b.t) {
        const u = (t - a.t) / Math.max(0.0001, b.t - a.t);
        const s = u * u * (3 - 2 * u);
        return {
          pos: [
            THREE.MathUtils.lerp(a.pos[0], b.pos[0], s),
            THREE.MathUtils.lerp(a.pos[1], b.pos[1], s),
            THREE.MathUtils.lerp(a.pos[2], b.pos[2], s)
          ],
          look: [
            THREE.MathUtils.lerp(a.look[0], b.look[0], s),
            THREE.MathUtils.lerp(a.look[1], b.look[1], s),
            THREE.MathUtils.lerp(a.look[2], b.look[2], s)
          ]
        };
      }
    }
    const last = camKeyframes[camKeyframes.length - 1];
    return { pos: last.pos, look: last.look };
  }

  function getActivePanelName(t) {
    if (t < 0.13) return 'hero';
    if (t < 0.25) return 'bri0';
    if (t < 0.31) return 'bri1';
    if (t < 0.365) return 'bri2';
    if (t < 0.465) return 'tools0';
    if (t < 0.515) return 'tools1';
    if (t < 0.565) return 'tools2';
    if (t < 0.74) return 'skill';
    if (t < 0.85) return 'about';
    if (t < 0.955) return 'origin';
    return 'contact';
  }

  function getActiveDotIndex(t) {
    if (t < 0.13) return 0;
    if (t < 0.365) return 1;
    if (t < 0.565) return 2;
    if (t < 0.74) return 3;
    if (t < 0.85) return 4;
    if (t < 0.955) return 5;
    return 6;
  }

  let targetScroll = 0, smoothScroll = 0;
  let mouseX = 0, mouseY = 0, smoothMouseX = 0, smoothMouseY = 0;
  let currentPanel = 'hero';

  function updateTargetScroll() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetScroll = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
    pinnedBriLayer = null;
    pinnedToolsLayer = null;
  }
  window.addEventListener('scroll', updateTargetScroll, { passive: true });

  function jumpToSection(idx) {
    const t = SECTION_STOPS[idx] ?? 0;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (Math.abs(t - targetScroll) > 0.22 && sceneCurtain) {
      sceneCurtain.classList.add('tampil');
      setTimeout(() => {
        window.scrollTo({ top: t * maxScroll, behavior: 'instant' });
        smoothScroll = t;
        targetScroll = t;
        setTimeout(() => sceneCurtain.classList.remove('tampil'), 220);
      }, 220);
    } else {
      window.scrollTo({ top: t * maxScroll, behavior: 'smooth' });
    }
  }

  document.querySelectorAll('[data-jump]').forEach((el) => {
    el.addEventListener('click', () => {
      const mobileMenu = document.getElementById('mobileMenu');
      if (mobileMenu && mobileMenu.open) mobileMenu.close();
      jumpToSection(Number(el.dataset.jump));
    });
  });
  document.getElementById('btnHome')?.addEventListener('click', () => jumpToSection(0));
  btnSkip?.addEventListener('click', () => jumpToSection(4));
  const btnToggle3D = document.getElementById('btnToggle3D');
  btnToggle3D?.addEventListener('click', () => {
    const light = document.body.classList.toggle('mode-ringan');
    btnToggle3D.textContent = light ? 'Mode 3D Penuh' : 'Mode Ringan';
  });
  const mobileMenu = document.getElementById('mobileMenu');
  document.getElementById('btnOpenMenu')?.addEventListener('click', () => mobileMenu?.showModal());
  document.getElementById('btnCloseMenu')?.addEventListener('click', () => mobileMenu?.close());
  const creditsDialog = document.getElementById('creditsDialog');
  document.getElementById('btnOpenCredits')?.addEventListener('click', () => creditsDialog?.showModal());
  document.getElementById('btnCloseCredits')?.addEventListener('click', () => creditsDialog?.close());

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  });

  /* --------------------------------------------------------------------------
     ANIMATION LOOP & SMOOTH SCROLL-DRIVEN ATMOSPHERE TRANSITION
     -------------------------------------------------------------------------- */
  const projVec = new THREE.Vector3();
  const clock = new THREE.Clock();
  const cNightBg = new THREE.Color(0x060d1b);
  const cSunsetFog = new THREE.Color(0x281e28);
  const cDawnFog = new THREE.Color(0x2c3c54);
  const cTunnelBg = new THREE.Color(0x070d18);
  const cDaylightBg = new THREE.Color(0xe3ecf5);
  const cHemiNightSky = new THREE.Color(0x88b4ff);
  const cHemiDaySky = new THREE.Color(0xf8fbff);
  const cHemiNightGround = new THREE.Color(0x101829);
  const cHemiDayGround = new THREE.Color(0xc8bfa8);
  const dynamicBgColor = new THREE.Color(0x060d1b);

  function projectPins(group, anchors, pinEls, activeLayer, show) {
    const w = window.innerWidth, h = window.innerHeight;
    pinEls.forEach((el, i) => {
      if (!show || w < 900) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      projVec.copy(anchors[i]);
      group.localToWorld(projVec);
      projVec.project(camera);
      if (projVec.z > 1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      const x = (projVec.x * 0.5 + 0.5) * w;
      const y = (-projVec.y * 0.5 + 0.5) * h;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(0, -50%)`;
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.classList.toggle('sorot', i === activeLayer);
    });
  }

  function animate() {
    requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();

    smoothScroll += (targetScroll - smoothScroll) * 0.085;
    smoothMouseX += (mouseX - smoothMouseX) * 0.06;
    smoothMouseY += (mouseY - smoothMouseY) * 0.06;
    userBriRotY += (targetUserBriRotY - userBriRotY) * 0.1;
    userToolsRotY += (targetUserToolsRotY - userToolsRotY) * 0.1;

    const t = smoothScroll;

    // STRICT PER-SCENE VISIBILITY CULLING (Zero bleed-through between worlds!)
    heroGroup.visible = t < 0.145;
    briWorld.visible = t >= 0.125 && t < 0.375;
    towerWorld.visible = t >= 0.365 && t < 0.585;
    tunnelGroup.visible = t >= 0.565 && t < 0.755;
    aboutGroup.visible = t >= 0.74 && t < 0.86;
    originGroup.visible = t >= 0.845 && t < 0.965;
    contactGroup.visible = t >= 0.945;

    // SMOOTH SCROLL-DRIVEN SKY, FOG, HEMISPHERE & ACES EXPOSURE (1.0 - 1.15) TRANSITION
    const exitDayMix = THREE.MathUtils.smoothstep(t, 0.70, 0.765);
    if (briWorld.visible && sunsetBgTex) {
      scene.background = sunsetBgTex;
      scene.environment = sunsetEnvMap;
      scene.backgroundBlurriness = 0.04;
      scene.backgroundIntensity = 0.68;
      scene.fog.color.copy(cSunsetFog);
      scene.fog.density = 0.0065;
      hemi.color.setHex(0xffd7b5);
      hemi.groundColor.setHex(0x28232c);
      hemi.intensity = 0.62;
      renderer.toneMappingExposure = 1.02;
    } else if (towerWorld.visible && dawnBgTex) {
      scene.background = dawnBgTex;
      scene.environment = dawnEnvMap;
      scene.backgroundBlurriness = 0.03;
      scene.backgroundIntensity = 0.82;
      scene.fog.color.copy(cDawnFog);
      scene.fog.density = 0.0055;
      hemi.color.setHex(0xeaf2ff);
      hemi.groundColor.setHex(0x3a4038);
      hemi.intensity = 0.72;
      renderer.toneMappingExposure = 1.05;
    } else if (contactGroup.visible && dawnBgTex) {
      scene.background = dawnBgTex;
      scene.environment = dawnEnvMap;
      scene.backgroundBlurriness = 0.02;
      scene.backgroundIntensity = 0.92;
      scene.fog.color.copy(cDaylightBg);
      scene.fog.density = 0.0035;
      hemi.color.copy(cHemiDaySky);
      hemi.groundColor.copy(cHemiDayGround);
      hemi.intensity = 1.08;
      renderer.toneMappingExposure = 1.12;
    } else if (t >= 0.565) {
      // Smooth gradient from dark tunnel -> radiant tunnel exit -> bright natural daylight mading!
      dynamicBgColor.lerpColors(cTunnelBg, cDaylightBg, exitDayMix);
      scene.background = dynamicBgColor;
      scene.backgroundIntensity = 1.0;
      if (dawnEnvMap) scene.environment = dawnEnvMap;
      scene.fog.color.copy(dynamicBgColor);
      scene.fog.density = THREE.MathUtils.lerp(0.0115, 0.0035, exitDayMix);
      hemi.color.lerpColors(cHemiNightSky, cHemiDaySky, exitDayMix);
      hemi.groundColor.lerpColors(cHemiNightGround, cHemiDayGround, exitDayMix);
      hemi.intensity = THREE.MathUtils.lerp(0.38, 1.12, exitDayMix);
      renderer.toneMappingExposure = THREE.MathUtils.lerp(1.02, 1.12, exitDayMix);
    } else {
      // Hero night room
      scene.background = cNightBg;
      scene.backgroundIntensity = 1.0;
      if (sunsetEnvMap) scene.environment = sunsetEnvMap;
      scene.fog.color.copy(cNightBg);
      scene.fog.density = 0.0105;
      hemi.color.copy(cHemiNightSky);
      hemi.groundColor.copy(cHemiNightGround);
      hemi.intensity = 0.45;
      renderer.toneMappingExposure = 1.04;
    }

    if (heroGroup.visible) {
      liveMonitor.update(elapsed);
      screenBlueLight.intensity = 3.5 + Math.sin(elapsed * 4.5) * 0.3;
    }

    // Gentle wind sway on living outdoor grass flanking BRI & Menara
    if (briWorld.visible) {
      for (let i = 0; i < briGrassCount; i++) {
        const gs = briGrassSeeds[i];
        grassDummy.position.set(gs.x, gs.y, gs.z);
        grassDummy.rotation.set(0, gs.rotY, Math.sin(elapsed * 1.9 + gs.phase) * 0.12);
        grassDummy.scale.set(gs.sc, gs.sc, gs.sc);
        grassDummy.updateMatrix();
        briGrassInst.setMatrixAt(i, grassDummy.matrix);
      }
      briGrassInst.instanceMatrix.needsUpdate = true;
    }
    if (towerWorld.visible) {
      for (let i = 0; i < towerGrassCount; i++) {
        const gs = towerGrassSeeds[i];
        grassDummy.position.set(gs.x, gs.y, gs.z);
        grassDummy.rotation.set(0, gs.rotY, Math.sin(elapsed * 1.7 + gs.phase) * 0.13);
        grassDummy.scale.set(gs.sc, gs.sc, gs.sc);
        grassDummy.updateMatrix();
        towerGrassInst.setMatrixAt(i, grassDummy.matrix);
      }
      towerGrassInst.instanceMatrix.needsUpdate = true;
    }

    const camState = sampleCamera(t);
    camera.position.set(
      camState.pos[0] + smoothMouseX * 0.25,
      camState.pos[1] - smoothMouseY * 0.14,
      camState.pos[2]
    );
    camera.lookAt(camState.look[0], camState.look[1], camState.look[2]);

    // Coffee steam
    if (heroGroup.visible) {
      steamParticles.forEach((p) => {
        const cycle = (elapsed * 0.45 + p.userData.phase) % 1;
        p.position.y = 1.42 + cycle * 0.7;
        p.position.x = p.userData.baseX + Math.sin(elapsed * 2 + p.userData.phase) * 0.05;
        p.material.opacity = Math.sin(cycle * Math.PI) * 0.24;
      });
    }

    // BRI WIREFRAME-TO-SOLID CONSTRUCTION (t in 0.15..0.28)
    const briBuild = THREE.MathUtils.clamp((t - 0.155) / 0.13, 0, 1);
    const briLayerIdx = pinnedBriLayer !== null ? pinnedBriLayer : Math.min(4, Math.floor(briBuild * 5));
    const effectiveBriBuild = pinnedBriLayer !== null ? (pinnedBriLayer + 1) / 5 : briBuild;

    briSolidFloors.forEach((fl, i) => {
      const prog = THREE.MathUtils.clamp(effectiveBriBuild * 5 - i, 0, 1);
      fl.visible = prog > 0.02;
      fl.scale.set(1, Math.max(0.01, prog), 1);
      briWireFloors[i].visible = prog < 0.98;
    });
    briScanRing.position.y = effectiveBriBuild * 4.8;
    briScanRing.visible = effectiveBriBuild > 0.02 && effectiveBriBuild < 0.98;
    briGroup.rotation.y = -0.22 + userBriRotY;

    if (briLayerNum) {
      const info = BRI_LAYERS[briLayerIdx];
      briLayerNum.textContent = `LAPISAN ${briLayerIdx + 1} / 5`;
      briLayerName.textContent = info.name;
      briLayerFill.style.width = `${(briLayerIdx + 1) * 20}%`;
      briLayerDesc.textContent = info.desc;
    }

    // TOWER WIREFRAME-TO-SOLID + FLYING BLUE BLOCKS CONSTRUCTION (t in 0.38..0.50)
    const towerBuild = THREE.MathUtils.clamp((t - 0.385) / 0.115, 0, 1);
    const toolsLayerIdx = pinnedToolsLayer !== null ? pinnedToolsLayer : Math.min(4, Math.floor(towerBuild * 5));
    const effectiveTowerBuild = pinnedToolsLayer !== null ? (pinnedToolsLayer + 1) / 5 : towerBuild;

    towerSolidTiers.forEach((tr, i) => {
      const prog = THREE.MathUtils.clamp(effectiveTowerBuild * 5 - i, 0, 1);
      tr.visible = prog > 0.02;
      tr.scale.set(1, Math.max(0.01, prog), 1);
      towerWireTiers[i].visible = prog < 0.98;
    });

    assemblyBlocks.forEach((blk) => {
      const bandY = effectiveTowerBuild * 7.5;
      const dist = Math.abs(blk.userData.targetY - bandY);
      const active = effectiveTowerBuild < 0.95 && dist < 1.8;
      blk.visible = active;
      if (active) {
        const spread = dist * 0.85;
        const a = blk.userData.ang + elapsed * 0.9;
        blk.position.set(
          Math.cos(a) * (blk.userData.r + spread),
          blk.userData.targetY + Math.sin(elapsed * 3 + blk.userData.phase) * 0.15,
          Math.sin(a) * (blk.userData.r + spread)
        );
        blk.rotation.set(elapsed, a, 0);
      }
    });
    spinWheelMesh.rotation.y = elapsed * 1.1;
    towerGroup.rotation.y = -0.18 + userToolsRotY;

    if (toolsLayerNum) {
      const info = TOOLS_LAYERS[toolsLayerIdx];
      toolsLayerNum.textContent = `LAPISAN ${toolsLayerIdx + 1} / 5`;
      toolsLayerName.textContent = info.name;
      toolsLayerFill.style.width = `${(toolsLayerIdx + 1) * 20}%`;
      toolsLayerDesc.textContent = info.desc;
    }

    // Skill tunnel plaque HUD sync (hide left box on desktop once deep in tunnel so LEFT & RIGHT plaques shine!)
    const skillLocal = THREE.MathUtils.clamp((t - 0.59) / 0.145, 0, 0.999);
    const skillIdx = Math.floor(skillLocal * SKILL_PLAQUES.length);
    if (skillHudIdx) {
      const sp = SKILL_PLAQUES[skillIdx];
      skillHudIdx.textContent = sp.idx;
      skillHudTitle.textContent = sp.title;
      skillHudItems.textContent = sp.items.join(' · ');
    }
    plaqueMeshes.forEach((pm, i) => {
      pm.position.y = 0.72 + Math.sin(elapsed * 1.1 + i) * 0.07;
    });

    const panelName = getActivePanelName(t);
    const hideSkillOnDesktop = panelName === 'skill' && window.innerWidth >= 900 && t > 0.605;
    if (panelName !== currentPanel || panelName === 'skill') {
      currentPanel = panelName;
      panels.forEach((p) => {
        const isActive = p.dataset.panel === panelName && !(p.dataset.panel === 'skill' && hideSkillOnDesktop);
        p.classList.toggle('aktif', isActive);
      });
      const canDrag = panelName.startsWith('bri') || panelName.startsWith('tools');
      canvas.classList.toggle('bisa-geser', canDrag);
      if (hint3d) hint3d.classList.toggle('tampil', canDrag);
    }

    const dotIdx = getActiveDotIndex(t);
    dots.forEach((d, i) => d.classList.toggle('aktif', i === dotIdx));
    navLinks.forEach((link) => {
      const j = Number(link.dataset.jump);
      link.classList.toggle('aktif', j === dotIdx || (j === 1 && dotIdx === 2));
    });
    if (btnSkip) btnSkip.classList.toggle('sembunyi', dotIdx >= 4);

    projectPins(briGroup, briLayerAnchors, briPins, briLayerIdx, panelName === 'bri0' || panelName === 'bri1');
    projectPins(towerGroup, towerLayerAnchors, toolsPins, toolsLayerIdx, panelName === 'tools0' || panelName === 'tools1');

    composer.render();
  }

  function finishPreloader() {
    setProgress(100, 'SIAP MASUK');
    setTimeout(() => {
      if (preloader) preloader.classList.add('selesai');
      setTimeout(() => {
        if (preloader) preloader.style.display = 'none';
      }, 1150);
    }, 260);
  }

  updateTargetScroll();
  animate();
  finishPreloader();
}

initPortfolio3D();
