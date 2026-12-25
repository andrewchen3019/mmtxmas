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
// A stag at gaze, nose to the right: outline (closed) and antlers, in units of a hundredth of its length
const STAG = [[112, -60], [108, -53], [92, -51], [85, -38], [79, -14], [74, 6], [72, 22], [70, 45], [73, 70], [65, 70], [63, 46], [59, 22], [53, 13], [50, 40], [47, 68], [39, 68], [43, 42], [41, 14], [10, 13], [-20, 8], [-28, 20], [-24, 34], [-34, 52], [-31, 70], [-39, 70], [-42, 52], [-37, 34], [-46, 18], [-51, 30], [-60, 48], [-59, 68], [-67, 68], [-68, 46], [-61, 28], [-65, 8], [-67, -8], [-74, -6], [-69, -18], [-56, -25], [-20, -23], [20, -25], [44, -31], [58, -45], [67, -64], [73, -73], [62, -80], [79, -80], [91, -75], [103, -68]];
const ANTLERS = [[[80, -77], [66, -96], [62, -114], [70, -134]], [[69, -92], [84, -104], [87, -112]], [[63, -110], [78, -122], [80, -132]], [[65, -124], [55, -136], [54, -144]], [[86, -77], [102, -94], [107, -112], [100, -134]], [[99, -90], [115, -99], [119, -108]], [[106, -108], [121, -118], [124, -128]], [[104, -122], [112, -136], [112, -144]]];
// Woven verdure: a wood full of broad leaves, a glimpse of hills, a stag among the flowers, all in faded wool
export function verdure(s = 1) {
  return once('verdure' + s, () => cloth(paint(1024, 820, (g, w, h) => {
    const R = rng(s * 733 + 5), pick = (a) => a[Math.floor(R() * a.length)], M = 66;
    const smooth = (P, close) => { const n = P.length; g.beginPath(); if (close) { g.moveTo((P[n - 1][0] + P[0][0]) / 2, (P[n - 1][1] + P[0][1]) / 2); for (let i = 0; i < n; i++) g.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[(i + 1) % n][0]) / 2, (P[i][1] + P[(i + 1) % n][1]) / 2); } else { g.moveTo(...P[0]); for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(P[i][0], P[i][1], i === n - 2 ? P[i + 1][0] : (P[i][0] + P[i + 1][0]) / 2, i === n - 2 ? P[i + 1][1] : (P[i][1] + P[i + 1][1]) / 2); } };
    // one leaf: a light half, a dark half and a pale rib
    const leaf = (x, y, l, a, [c1, c2, c3], fat = 0.34) => {
      g.save(); g.translate(x, y); g.rotate(a);
      for (const q of [-1, 1]) { g.fillStyle = q < 0 ? c1 : c2; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.25, q * l * fat, l * 0.7, q * l * fat * 0.9, l, 0); g.lineTo(0, 0); g.fill(); }
      if (l > 14) { g.strokeStyle = c3; g.lineWidth = Math.max(0.8, l * 0.03); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.93, 0); g.stroke(); if (l > 34) for (let k = 0.2; k < 0.85; k += 0.16) for (const q of [-1, 1]) { g.lineWidth = l * 0.014; g.beginPath(); g.moveTo(l * k, 0); g.lineTo(l * (k + 0.12), q * l * fat * 0.62 * Math.sin(k * Math.PI)); g.stroke(); } }
      g.restore();
    };
    const FAR = [['#7f8464', '#6b7257', '#99997a'], ['#74795a', '#5f684f', '#8f8f6c'], ['#6d7a70', '#5b685f', '#8b9484']], MID = [['#66703f', '#48552f', '#8b8a55'], ['#556443', '#3a4a33', '#7d8559'], ['#7b7743', '#5b5a33', '#a29a62'], ['#4b6058', '#354843', '#74877a']], NEAR = [['#5c6b3c', '#37472a', '#9a9a60'], ['#476052', '#2c403a', '#7f9682'], ['#847a42', '#5d5730', '#b5a868'], ['#6d5a34', '#4a3d25', '#a08a55']];
    g.save(); g.beginPath(); g.rect(M, M, w - 2 * M, h - 2 * M); g.clip();
    const sky = g.createLinearGradient(0, M, 0, h * 0.6); sky.addColorStop(0, '#8f967f'); sky.addColorStop(1, '#c0b78f'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (const [y, c, k] of [[0.42, '#8f9a8a', 34], [0.48, '#78866f', 22], [0.55, '#6a7450', 14]]) { const P = []; for (let x = -20; x <= w + 40; x += 60) P.push([x, h * y + Math.sin(x * 0.011 + y * 60) * k + (R() - 0.5) * k * 0.5]); smooth(P); g.lineTo(w + 40, h); g.lineTo(-20, h); g.fillStyle = c; g.fill(); }
    { const x = w * 0.43, y = h * 0.43; g.fillStyle = '#b3a481'; g.fillRect(x, y - 44, 60, 52); g.fillRect(x - 14, y - 66, 18, 74); g.fillRect(x + 54, y - 58, 18, 66); g.fillStyle = '#77553f'; for (const [a, b, c] of [[x - 5, y - 92, 13], [x + 63, y - 82, 13], [x + 30, y - 66, 34]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a + c, b + 26); g.lineTo(a - c, b + 26); g.fill(); } g.fillStyle = '#5c4f3c'; for (let i = 0; i < 4; i++) g.fillRect(x + 6 + i * 14, y - 30, 5, 10); }
    for (let i = 0; i < 500; i++) { const x = R() * w, y = h * (0.47 + R() * 0.12); leaf(x, y, 9 + R() * 8, R() * 6.3, pick(FAR)); }
    const lawn = g.createLinearGradient(0, h * 0.56, 0, h); lawn.addColorStop(0, '#77794c'); lawn.addColorStop(1, '#39412a'); g.fillStyle = lawn; g.fillRect(0, h * 0.58, w, h);
    // four trees whose crowns meet overhead, open towards the hills
    for (const [x, lean, t] of [[0.13, 26, 26], [0.29, -14, 17], [0.72, 18, 18], [0.88, -30, 27]]) {
      const X = x * w, P = (k) => X + lean * Math.sin(k * 2.2);
      for (let q = 0; q < 3; q++) { g.strokeStyle = ['#3b2d1f', '#5d4a30', '#80694399'][q]; g.lineWidth = t * [1, 0.55, 0.14][q]; g.beginPath(); g.moveTo(P(1) - q * t * 0.14, h * 0.8); for (let k = 0.9; k >= 0; k -= 0.1) g.lineTo(P(k) - q * t * 0.14, h * (0.1 + 0.7 * k)); g.stroke(); }
      for (let i = 0; i < 330; i++) { const a = R() * 6.3, r = Math.sqrt(R()); leaf(X + lean * 0.4 + Math.cos(a) * r * w * 0.17, h * 0.2 + Math.sin(a) * r * h * 0.21, 20 + R() * 20, Math.PI / 2 + (R() - 0.5) * 2.6, pick(i < 130 ? NEAR : MID)); }
    }
    { // the stag
      const k = w * 0.00175, X = w * 0.49, Y = h * 0.665, at = (P) => P.map(([x, y]) => [X + x * k, Y + y * k]);
      g.fillStyle = 'rgba(30,32,18,.45)'; g.beginPath(); g.ellipse(X, Y + 70 * k, 92 * k, 8 * k, 0, 0, 7); g.fill();
      const coat = g.createLinearGradient(0, Y - 40 * k, 0, Y + 70 * k); coat.addColorStop(0, '#a87a48'); coat.addColorStop(0.5, '#8a5f37'); coat.addColorStop(1, '#5c4029');
      smooth(at(STAG), true); g.fillStyle = coat; g.fill(); g.strokeStyle = '#3a291a'; g.lineWidth = 2.6; g.stroke(); g.save(); g.clip();
      for (let i = 0; i < 420; i++) { const x = X + (R() * 200 - 80) * k, y = Y + (R() * 160 - 85) * k; g.strokeStyle = R() < 0.5 ? 'rgba(212,170,110,.35)' : 'rgba(52,34,20,.3)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 9 * k, y + 5 * k); g.stroke(); }
      g.fillStyle = 'rgba(225,200,150,.5)'; g.beginPath(); g.ellipse(X + 8 * k, Y + 12 * k, 48 * k, 6 * k, 0, 0, 7); g.fill(); g.restore();
      g.fillStyle = '#1c130c'; g.beginPath(); g.arc(X + 91 * k, Y - 67 * k, 2.1 * k, 0, 7); g.arc(X + 111 * k, Y - 60 * k, 2 * k, 0, 7); g.fill();
      g.lineCap = 'round'; for (const [c, d] of [['#3a291a', 6.4], ['#c9ad78', 3.8]]) { g.strokeStyle = c; ANTLERS.forEach((A, i) => { smooth(at(A)); g.lineWidth = d * k * (i % 4 ? 0.62 : 0.85); g.stroke(); }); }
    }
    // undergrowth: broad leaves in tufts with flowers between them, over the hooves
    for (let i = 0; i < 70; i++) { const y = h * (0.77 + 0.16 * i / 70), x = R() * w, n = 6 + Math.floor(R() * 4), l = 30 + 52 * i / 70, c = pick(NEAR); for (let j = 0; j < n; j++) leaf(x, y + l * 0.5, l * (0.8 + R() * 0.4), -Math.PI / 2 + (j / (n - 1) - 0.5) * 2.5, c, 0.2 + R() * 0.1); }
    for (let i = 0; i < 90; i++) { const x = R() * w, y = h * (0.74 + R() * 0.18), r = 5 + R() * 5, c = pick(['#b6543f', '#d8c794', '#c98f55', '#7f8fa0', '#c4a3a0']); g.fillStyle = c; for (let j = 0; j < 5; j++) { const a = j * 1.257 + i; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.55, r * 0.4, a, 0, 7); g.fill(); } g.fillStyle = '#e0c46e'; g.beginPath(); g.arc(x, y, r * 0.3, 0, 7); g.fill(); }
    g.restore();
    // border: a running garland on madder red between gold bands
    g.strokeStyle = '#6f2f24'; g.lineWidth = M - 12; g.strokeRect(M / 2, M / 2, w - M, h - M);
    const walk = (f) => { const A = w - M, B = h - M, L = 2 * (A + B), n = 92; for (let i = 0; i < n; i++) { let d = i / n * L; const q = d < A ? [d, 0, 0] : (d -= A) < B ? [A, d, 1] : (d -= B) < A ? [A - d, B, 2] : [0, B - (d - A), 3]; f(M / 2 + q[0], M / 2 + q[1], q[2] * Math.PI / 2, i); } };
    walk((x, y, a, i) => { for (const q of [-1, 1]) leaf(x, y, 25, a + q * 0.85, pick(MID), 0.3); if (i % 3 === 0) { g.fillStyle = ['#d1b477', '#c77a55', '#d9cba2'][(i / 3) % 3]; for (let j = 0; j < 6; j++) { g.beginPath(); g.arc(x + Math.cos(j * 1.047) * 7, y + Math.sin(j * 1.047) * 7, 5, 0, 7); g.fill(); } g.fillStyle = '#7a3a28'; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); } });
    g.strokeStyle = '#b4935a'; for (const [o, t] of [[M - 5, 5], [M + 2, 2], [6, 6]]) { g.lineWidth = t; g.strokeRect(o, o, w - 2 * o, h - 2 * o); }
    // the weave: ribs across, and warps that show a little between them
    for (let y = 0; y < h; y += 3) { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(0, y, w, 1); g.fillStyle = 'rgba(255,240,205,.05)'; g.fillRect(0, y + 1, w, 1); }
    for (let i = 0; i < 9000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,235,200,.07)'; g.fillRect(R() * w, Math.floor(R() * h / 3) * 3 + 1, 3 + R() * 9, 2); }
    g.globalAlpha = 0.16; g.fillStyle = '#7a6446'; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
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
