// The outside of the Bryan Center: fieldstone between bands and piers of raw concrete, tall black-framed windows, a
// deep concrete canopy with the name on it over the plaza doors, and sawtooth roof lights.
import * as THREE from 'three';
import { surface } from '../../materials.js';
import { G, frame, glassMat, seen } from './gothic.js';

const cast = () => surface('castconcrete', { snow: 0.05 }), frameM = () => surface('metal', { color: '#1c1f22', roughness: 0.5, metalness: 0.5 });
let k_ = 0, nameM = null;
// one wall: bays of about six metres, glass and blank stone taking turns
export function bryanWall(T, F, eave, onDoor) {
  const L = F.L, c = cast(), ir = frameM(), F1 = 4.35, n = Math.max(1, Math.round(L / 6)), p = L / n;
  for (const [a, b, d] of [[0, 0.45, 0.14], [F1 - 0.35, F1 + 0.35, 0.16], [eave - 0.95, eave - 0.1, 0.18]]) { let u = 0; for (let v = 0.25; v <= L + 0.25; v += 0.5) if (a < 3 && (onDoor(Math.min(v, L), 1.25) || v > L)) { if (v - 0.25 > u) F.box(T, c, u, Math.min(L, v - 0.25), a, b, 0, d); u = v + 0.25; } if (a >= 3 || u === 0) { if (a >= 3) F.box(T, c, 0, L, a, b, 0, d); } else if (u < L) F.box(T, c, u, L, a, b, 0, d); }
  for (const d of T.entries) { const u = (d.x - F.x) * F.rx + (d.z - F.z) * F.rz, w = (d.x - F.x) * F.nx + (d.z - F.z) * F.nz; if (Math.abs(w) > 0.7 || u < 0 || u > L || Math.abs(d.x + 108.555) < 0.2) continue; F.box(T, c, u - d.w / 2 - 0.9, u + d.w / 2 + 0.9, d.h + 0.25, d.h + 0.75, 0, 2.4, true); for (const s of [-1, 1]) F.box(T, c, u + s * (d.w / 2 + 0.55) - 0.25, u + s * (d.w / 2 + 0.55) + 0.25, 0, d.h + 0.25, 0, 0.5); F.box(T, glassMat('sheet', '#ffe8c0', true), u - 0.8, u + 0.8, d.h + 0.2, d.h + 0.25, 0.7, 1.9, true); }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * p, w = Math.min(p - 1.9, 3.4); if (w < 1.2) continue;
    if (L > 11 && (k_++ + i) % 3 === 2) continue; // a bay of nothing but stone
    if (onDoor(u, w / 2 + 1.4)) { win(T, F, u, F1 + 0.55, w, eave - 1.15 - F1 - 0.55, c, ir); continue; }
    win(T, F, u, 0.75, w, F1 - 1.3, c, ir); win(T, F, u, F1 + 0.55, w, eave - 1.15 - F1 - 0.55, c, ir);
  }
  if (L > 11) for (let i = 1; i < n; i++) if (!onDoor(i * p, 1.7)) F.box(T, c, i * p - 0.28, i * p + 0.28, 0, eave - 0.1, 0, 0.34);
}
function win(T, F, u, y, w, h, c, ir) {
  const n = Math.max(2, Math.round(w / 1.1)), a = u - w / 2; seen(T, F, u, y, w, h, n);
  for (let i = 0; i < n; i++) F.quad(T, glassMat('sheet', '#ffe2b4', (i * 7 + Math.round(u * 3 + y)) % 5 < 3), a + i * w / n, a + (i + 1) * w / n, y, y + h, 0.02);
  for (let i = 0; i <= n; i++) F.box(T, ir, a + i * w / n - 0.05, a + i * w / n + 0.05, y, y + h, 0, 0.1);
  for (const v of [0, h * 0.36, h - 0.1]) F.box(T, ir, a, a + w, y + v, y + v + 0.1, 0, 0.1);
  F.box(T, c, a - 0.15, a + w + 0.15, y - 0.22, y, 0, 0.24); F.box(T, c, a - 0.15, a + w + 0.15, y + h, y + h + 0.2, 0, 0.16);
}
function name() {
  if (nameM) return nameM; const e = document.createElement('canvas'); e.width = 1024; e.height = 96; const g = e.getContext('2d'); g.fillStyle = '#a69d8d'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#2b2823'; g.font = '600 54px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '6px'; g.fillText('BRYAN UNIVERSITY CENTER', 512, 50, 980);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (nameM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.12 }));
}
// the plaza front (its doors are hung by the building itself) and the roof lights
export function bryanFront(B, T) {
  const x0 = -112.58, x1 = -104.53, F = frame([x0, 10.95], [x1, 10.95]), L = F.L, warm = glassMat('sheet', '#ffdca0', true), ir = frameM(), c = cast();
  for (let i = 0; i < 5; i++) for (const [y0, y1] of [[0.1, 2.6], [2.8, 5.2], [5.4, 8]]) if (i !== 2 || y0 > 1) F.quad(T, warm, i * L / 5 + 0.08, (i + 1) * L / 5 - 0.08, y0, y1, 0.36);
  for (let i = 0; i <= 5; i++) F.box(T, ir, i * L / 5 - 0.07, i * L / 5 + 0.07, i === 2 || i === 3 ? 0 : 0, 8.2, 0, 0.45);
  for (const y of [2.6, 5.2, 8]) F.box(T, ir, 0, L, y, y + 0.2, 0, 0.45);
  F.box(T, c, -0.6, L + 0.6, 3.5, 4.5, 0.1, 7.2, true); F.quad(T, name(), 0.4, L - 0.4, 3.65, 4.35, 7.22);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) F.box(T, glassMat('sheet', '#ffe8c0', true), 0.9 + i * 1.9, 1.6 + i * 1.9, 3.44, 3.5, 1 + k * 1.5, 1.7 + k * 1.5, true);
  for (const u of [0.1, L - 0.1]) { F.box(T, c, u - 0.4, u + 0.4, 0, 3.5, 5.9, 6.7, true); const p = F.at(u, 0, 6.3); B.block(p[0] - 0.4, 0, p[2] - 0.4, p[0] + 0.4, 4.5, p[2] + 0.4, true, 'stone'); }
  for (let z = -40; z < 6; z += 5) for (let x = -128; x < -92; x += 6.2) { if (z < -15 && z > -44 && x > -100) continue; const S = frame([x, z + 2], [x + 5.2, z + 2], z < -15 ? 9.3 : 12); T.poly(glassMat('sheet', '#cfe6f4', true), [S.at(0, 0.2), S.at(5.2, 0.2), S.at(5.2, 1.5, -1.6), S.at(0, 1.5, -1.6)]); T.poly(c, [S.at(5.2, 0, -1.6), S.at(0, 0, -1.6), S.at(0, 1.5, -1.6), S.at(5.2, 1.5, -1.6)]); for (const u of [0, 5.2]) { const q = [S.at(u, 0.2), S.at(u, 1.5, -1.6), S.at(u, 0, -1.6)]; T.poly(c, q); T.poly(c, [...q].reverse()); } }
  B._lights = [...(B._lights || []), [-108.5, 2.8, 14.5]]; void G;
}
