// Canvas-painted textures for Pika's Castle: windows seen from outside and in, Persian carpets,
// verdure tapestries and gilt-framed oil paintings.
import * as THREE from 'three';

const cache = new Map();
const once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
function paint(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// A window seen from outside. 0 is unlit; 1 to 5 are rooms by lamplight with curtains; 6 a plain stair light.
export function litGlass(v) {
  return once('lit' + v, () => {
    if (!v) return new THREE.MeshPhysicalMaterial({ color: '#0b1019', roughness: 0.06, metalness: 0.1, clearcoat: 1, emissive: '#141c2c', emissiveIntensity: 0.35 });
    const R = rng(v * 977 + 3), t = paint(192, 320, (g, w, h) => {
      const wall = ['', '#c98a48', '#b86f3a', '#c79a58', '#9c4e30', '#bd9355', '#a8743c'][v];
      const a = g.createRadialGradient(w * (0.3 + R() * 0.4), h * 0.22, 4, w / 2, h * 0.4, h * 0.75);
      a.addColorStop(0, '#fff0c4'); a.addColorStop(0.16, '#f5c27a'); a.addColorStop(0.5, wall); a.addColorStop(1, '#32180b');
      g.fillStyle = a; g.fillRect(0, 0, w, h);
      if (v < 6) {
        g.fillStyle = 'rgba(255,225,170,.35)'; g.fillRect(0, h * 0.1, w, 5);                      // cornice
        g.fillStyle = 'rgba(50,22,8,.75)'; g.fillRect(w * (0.25 + R() * 0.3), h * 0.32, 46, 58);     // a picture on the far wall
        g.fillStyle = 'rgba(210,150,70,.6)'; g.fillRect(w * 0.4, h * 0.35, 26, 40);
        g.fillStyle = 'rgba(30,12,5,.8)'; g.fillRect(w * 0.15, h * 0.8, w * 0.6, h * 0.2);          // furniture
        const col = ['', '#3f0d0c', '#37120a', '#33260e', '#40110f', '#20291a'][v];
        for (const s of [0, 1]) for (let i = 0; i < 9; i++) { // heavy curtains, drawn back
          const k = i / 9, cw = w * 0.23, x = s ? w - cw + i * cw / 9 : i * cw / 9;
          g.fillStyle = col; g.globalAlpha = 0.96; g.fillRect(x, 0, cw / 9 + 1, h);
          g.globalAlpha = 0.13; g.fillStyle = i % 2 ? '#ffb469' : '#000'; g.fillRect(x, 0, cw / 9 + 1, h); g.globalAlpha = 1;
        }
      }
    });
    return new THREE.MeshStandardMaterial({ color: '#0c0906', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.8, roughness: 0.12, metalness: 0.05 });
  });
}
// The night outside, seen from a room: moonlit peaks through frosted panes
export function nightGlass() {
  return once('night', () => {
    const R = rng(41), t = paint(256, 384, (g, w, h) => {
      g.filter = 'blur(2.5px)'; const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#101d40'); s.addColorStop(0.62, '#33487c'); s.addColorStop(1, '#5d74a6'); g.fillStyle = s; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(235,240,255,${R() * 0.9})`; g.fillRect(R() * w, R() * h * 0.5, 1.3, 1.3); }
      for (const [y, c, a] of [[0.6, '#44557a', 30], [0.7, '#2c3a58', 20], [0.84, '#8a9ab8', 7]]) {
        g.fillStyle = c; g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) g.lineTo(x, h * y + Math.sin(x * 0.017 + y * 40) * a + (R() - 0.5) * a * 0.5);
        g.lineTo(w, h); g.fill();
      }
      g.filter = 'none'; const f = g.createRadialGradient(w / 2, h * 0.45, h * 0.25, w / 2, h * 0.5, h * 0.68); f.addColorStop(0, 'rgba(210,225,255,0)'); f.addColorStop(1, 'rgba(215,228,255,.22)'); g.fillStyle = f; g.fillRect(0, 0, w, h);
    });
    return new THREE.MeshStandardMaterial({ color: '#05070c', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.26, roughness: 0.08, metalness: 0.1 });
  });
}

const cloth = (t, extra = {}) => new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.96, sheen: 0.35, sheenRoughness: 0.7, ...extra });

// Hand-knotted carpet: field of small motifs, central medallion, corner pieces and guard borders
export function persian(field = '#8e1f22', border = '#1d2547', accent = '#c79a5a', s = 5) {
  return once('rug' + field + border + s, () => cloth(paint(1024, 700, (g, w, h) => {
    const R = rng(s * 311 + 9), P = [accent, '#e4d3ae', border, '#4c6f7c', '#a9502e', '#2e4a3c'];
    g.fillStyle = border; g.fillRect(0, 0, w, h);
    const flower = (x, y, r, c1, c2) => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.fillStyle = i % 2 ? c1 : c2; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.42, r * 0.22, a, 0, 7); g.fill(); } g.fillStyle = '#e8d8b0'; g.beginPath(); g.arc(x, y, r * 0.24, 0, 7); g.fill(); };
    const band = (o, c, t) => { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(o, o, w - 2 * o, h - 2 * o); };
    band(10, accent, 6); band(20, field, 8); band(30, '#e4d3ae', 3);
    const bw = 66;
    for (let i = 0; i < 26; i++) { const x = 55 + i * (w - 110) / 25; for (const y of [bw, h - bw]) flower(x, y, i % 2 ? 19 : 13, P[i % 6], accent); }
    for (let i = 1; i < 16; i++) { const y = 66 + i * (h - 132) / 16; for (const x of [bw, w - bw]) flower(x, y, i % 2 ? 19 : 13, P[i % 6], accent); }
    band(98, '#e4d3ae', 3); band(107, '#a9502e', 10); band(116, accent, 3);
    const o = 120; g.fillStyle = field; g.fillRect(o, o, w - 2 * o, h - 2 * o);
    for (let i = 0; i < 24; i++) for (let j = 0; j < 14; j++) { const x = o + 18 + i * 33.5 + (j % 2) * 16, y = o + 18 + j * 33; if (x < w - o - 10 && y < h - o - 8) { flower(x, y, 9, P[(i * 3 + j) % 6], P[(i + j * 2) % 6]); g.strokeStyle = P[(i + j) % 6]; g.lineWidth = 1.4; g.beginPath(); g.arc(x + 14, y + 6, 9, R() * 3, 3 + R() * 3); g.stroke(); } }
    const lobed = (cx, cy, rx, ry, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, k = 1 + 0.08 * Math.abs(Math.sin(a * 8)); g.lineTo(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k); } g.fill(); };
    for (const [k, c] of [[1, border], [0.92, accent], [0.88, border], [0.62, '#a9502e'], [0.56, '#e4d3ae'], [0.4, field], [0.2, border]]) lobed(w / 2, h / 2, 215 * k, 150 * k, c);
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; flower(w / 2 + Math.cos(a) * 160, h / 2 + Math.sin(a) * 110, 14, P[i % 6], '#e4d3ae'); }
    flower(w / 2, h / 2, 34, accent, '#e4d3ae');
    for (const [x, y] of [[o, o], [w - o, o], [o, h - o], [w - o, h - o]]) { g.save(); g.beginPath(); g.rect(o, o, w - 2 * o, h - 2 * o); g.clip(); lobed(x, y, 120, 92, border); lobed(x, y, 104, 78, accent); lobed(x, y, 98, 72, '#4c6f7c'); flower(x + (x < w / 2 ? 40 : -40), y + (y < h / 2 ? 30 : -30), 20, field, '#e4d3ae'); g.restore(); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,235,200,.06)'; g.fillRect(R() * w, R() * h, 1 + R() * 7, 1); } // wear and knots
    g.globalAlpha = 0.46; g.fillStyle = '#5b3a2a'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; // faded with age
  })));
}
export function verdure(s = 1) {
  return once('verdure' + s, () => cloth(paint(640, 512, (g, w, h) => {
    const R = rng(s * 733 + 5); g.fillStyle = '#4b4a32'; g.fillRect(0, 0, w, h);
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#8d8a68'); sky.addColorStop(0.5, '#6a6a48'); sky.addColorStop(1, '#2d3222'); g.fillStyle = sky; g.fillRect(40, 40, w - 80, h - 80);
    g.save(); g.beginPath(); g.rect(40, 40, w - 80, h - 80); g.clip();
    for (let i = 0; i < 7; i++) { const x = 60 + i * 88 + R() * 30; g.fillStyle = '#33261a'; g.fillRect(x, h * 0.3, 9 + R() * 9, h * 0.6); }
    for (let i = 0; i < 2600; i++) { const y = 40 + Math.pow(R(), 1.3) * (h - 80), d = y / h, c = [[74, 82, 46], [48, 62, 40], [108, 104, 60], [58, 74, 66], [90, 70, 40]][Math.floor(R() * 5)].map((q) => Math.round(q * (1.15 - d * 0.5))); g.fillStyle = `rgb(${c})`; g.beginPath(); g.ellipse(R() * w, y, 4 + R() * 9, 2 + R() * 4, R() * 3, 0, 7); g.fill(); }
    g.fillStyle = '#7b5836'; g.beginPath(); g.ellipse(w * 0.55, h * 0.66, 58, 26, 0, 0, 7); g.fill(); for (const x of [-42, -28, 28, 42]) g.fillRect(w * 0.55 + x, h * 0.67, 7, 66); g.beginPath(); g.ellipse(w * 0.55 + 66, h * 0.54, 17, 11, 0.4, 0, 7); g.fill(); g.fillRect(w * 0.55 + 42, h * 0.54, 17, 50);
    g.strokeStyle = '#b89a62'; g.lineWidth = 4; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(w * 0.55 + 62, h * 0.53); g.quadraticCurveTo(w * 0.55 + 62 + q * 34, h * 0.46, w * 0.55 + 62 + q * 22, h * 0.36); g.stroke(); }
    g.restore(); g.strokeStyle = '#7a3a28'; g.lineWidth = 26; g.strokeRect(22, 22, w - 44, h - 44); g.strokeStyle = '#b08c50'; g.lineWidth = 3; g.strokeRect(38, 38, w - 76, h - 76); g.strokeRect(7, 7, w - 14, h - 14);
    for (let i = 0; i < 64; i++) { const t = i / 64; g.fillStyle = ['#b08c50', '#4c6248', '#c2ab74'][i % 3]; for (const y of [22, h - 22]) { g.beginPath(); g.arc(t * w + 5, y, 7, 0, 7); g.fill(); } }
    for (let y = 0; y < h; y += 2) { g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(0, y, w, 1); }
  })));
}
// The pictures in the gilt frames are files, public/paintings/<id>.jpg, so that anyone can hang their own. A file of
// any shape and size will do: it is trimmed to the frame. If it is missing, the old painted scene `s` hangs there.
export function picture(id, fw, fh, s) {
  return once('picture' + id, () => {
    const k = 1024 / Math.max(fw, fh), c = document.createElement('canvas'); c.width = Math.round(fw * k); c.height = Math.round(fh * k);
    const g = c.getContext('2d'); g.fillStyle = '#2a2013'; g.fillRect(0, 0, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const img = new Image();
    img.onload = () => {
      const z = Math.max(c.width / img.width, c.height / img.height), w = img.width * z, h = img.height * z;
      g.imageSmoothingQuality = 'high'; g.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h); t.needsUpdate = true;
    };
    img.onerror = () => { g.drawImage(oil(s), 0, 0, c.width, c.height); t.needsUpdate = true; };
    img.src = `${import.meta.env.BASE_URL}paintings/${id}.jpg`;
    return new THREE.MeshPhysicalMaterial({ roughness: 0.7, clearcoat: 0.08, clearcoatRoughness: 0.5, map: t });
  });
}
// Dark varnished oils: glen landscapes (even) and sitters (odd), drawn `k` times their size
export function oil(s = 0, k = 1) {
  return once(`oil${s}/${k}`, () => paint(320 * k, 256 * k, (g, w, h) => {
    w /= k; h /= k; g.scale(k, k);
    const R = rng(s * 577 + 21);
    if (s % 2) {
      const b = g.createRadialGradient(w * 0.4, h * 0.35, 8, w / 2, h / 2, w * 0.6); b.addColorStop(0, '#5a452c'); b.addColorStop(1, '#120b06'); g.fillStyle = b; g.fillRect(0, 0, w, h);
      g.filter = `blur(${2 * k}px)`; const E = (c, x, y, a, b2, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b2, r, 0, 7); g.fill(); }, cx = w / 2 + 4, cy = h * 0.36, hair = ['#2b1a0f', '#8d8578', '#4a2c16'][s % 3];
      E(['#191517', '#321214', '#161d26'][s % 3], w / 2, h * 1.05, 84, 118); E('#2a2220', w / 2 - 44, h * 0.98, 26, 80, 0.25); // coat
      E(hair, cx, cy - 4, 30, 37); g.fillStyle = '#6d4630'; g.fillRect(cx - 12, cy + 18, 24, 32); // hair, neck
      const f = g.createRadialGradient(cx - 9, cy - 5, 2, cx, cy + 3, 36); f.addColorStop(0, '#d2a47a'); f.addColorStop(0.55, '#a87350'); f.addColorStop(1, '#4b2c1a'); g.fillStyle = f; g.beginPath(); g.ellipse(cx, cy + 4, 21, 28, 0, 0, 7); g.fill();
      E(hair, cx + 3, cy - 21, 23, 11, 0.15); g.fillStyle = '#cfc4aa'; g.beginPath(); g.moveTo(cx - 17, cy + 43); g.lineTo(cx + 17, cy + 43); g.lineTo(cx, cy + 88); g.fill(); E('#1a1412', cx, cy + 46, 13, 5); // linen and cravat
      g.filter = `blur(${1.2 * k}px)`; for (const q of [-8, 8]) { E('rgba(50,26,14,.75)', cx + q, cy + 1, 5, 2.6); E('rgba(70,38,20,.7)', cx + q, cy - 5, 6, 1.4); } E('rgba(90,48,28,.6)', cx + 3, cy + 9, 2.5, 7); E('rgba(110,45,34,.8)', cx, cy + 20, 7, 1.8); if (s % 3) { E(hair, cx - 18, cy + 12, 4, 13); E(hair, cx + 18, cy + 12, 4, 13); } g.filter = 'none';
    } else {
      const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#5d5a4a'); b.addColorStop(0.45, '#d0ab6c'); b.addColorStop(0.5, '#5a5036'); b.addColorStop(1, '#1c170d'); g.fillStyle = b; g.fillRect(0, 0, w, h);
      for (const [y, c, a] of [[0.42, '#6e6a5a', 32], [0.52, '#4a4630', 20], [0.72, '#2a2613', 10]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * y + Math.sin(x * 0.021 + s + y * 30) * a + R() * 5); g.lineTo(w, h); g.fill(); }
      g.fillStyle = 'rgba(230,205,150,.65)'; g.beginPath(); g.ellipse(w * 0.5, h * 0.68, 78, 7, 0, 0, 7); g.fill();
    }
    for (let i = 0; i < 700; i++) { g.strokeStyle = R() < 0.5 ? 'rgba(0,0,0,.1)' : 'rgba(255,220,160,.07)'; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.lineTo(x + R() * 16, y + R() * 5); g.stroke(); }
  }).image);
}
