// The traffic circle at the head of Chapel Drive: kerbs, clipped hedges and flagpoles on the island,
// bollards round the stone apron, and a campus bus waiting on the drive. Laid out from street level views.
import * as THREE from 'three';
import { surface } from '../../materials.js';
import { G, frame, octagon } from './gothic.js';

const glow = (c, i) => new THREE.MeshStandardMaterial({ color: '#222222', emissive: c, emissiveIntensity: i, roughness: 0.5 });
// half width of the island at depth z (it is a stadium: straight sides, round ends)
const SIDE = 16.9, Z0 = 215.5, Z1 = 279.6;
const halfAt = (z) => (z < 229 ? SIDE * Math.sqrt(Math.max(0, 1 - ((229 - z) / (229 - Z0)) ** 2)) : z > 264 ? SIDE * Math.sqrt(Math.max(0, 1 - ((z - 264) / (Z1 - 264)) ** 2)) : SIDE);
const inIsland = (x, z) => z > Z0 && z < Z1 && Math.abs(x + 0.4) < halfAt(z);

export function buildCircle(B, T, paved) {
  const t = G.trim(), ir = G.iron();
  // kerb round the island: short straight stones following its edge, broken where the path crosses
  const P = [];
  for (let i = 0; i <= 24; i++) { const z = Z0 + (229 - Z0) * (1 - Math.cos(i / 24 * Math.PI / 2)); P.push([halfAt(z), z]); }
  for (let z = 233; z < 264; z += 4) P.push([SIDE, z]);
  for (let i = 0; i <= 24; i++) { const z = 264 + (Z1 - 264) * Math.sin(i / 24 * Math.PI / 2); P.push([halfAt(z), z]); }
  for (const s of [-1, 1]) for (let i = 0; i < P.length - 1; i++) {
    const a = [-0.4 + s * P[i][0], P[i][1]], b = [-0.4 + s * P[i + 1][0], P[i + 1][1]];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
    if (paved((a[0] + b[0]) / 2 - s * 1.6, (a[1] + b[1]) / 2) === 'stone') continue;
    const F = s > 0 ? frame(b, a) : frame(a, b);
    F.box(T, t, -0.02, F.L + 0.02, 0, 0.13, -0.16, 0.16, true);
  }
  // kerbs along the outer edge of the drive
  for (const [x, z0, z1, s] of [[-23, 209, 266, 1], [22.4, 209, 266, -1], [-5.8, 292, 420, 1], [2.9, 292, 420, -1]]) {
    const F = s > 0 ? frame([x, z1], [x, z0]) : frame([x, z0], [x, z1]); F.box(T, t, 0, F.L, 0, 0.12, -0.15, 0.15, true);
  }
  // clipped hedges: one straight across the island with a gap for the path, one following its far edge
  const hedge = (x, z) => { if (!paved(x, z) && !paved(x + 0.8, z) && !paved(x - 0.8, z)) B.bush(x, z, 0.72, null, '#2e5e34', Math.round(x + z) % 3 === 0); };
  for (let x = -13.6; x <= 13.4; x += 1.05) hedge(x, 246);
  for (let k = 0; k <= 22; k++) { const a = (k / 22) * Math.PI; hedge(-0.4 + Math.cos(a) * 12.6, 262 + Math.sin(a) * 11.6); }
  // three flagpoles in a row, their flags hanging in the still night
  for (const [x, z, h, c] of [[8.2, 240.5, 12.5, '#0b2a78'], [11.2, 242, 14, '#8e1f2c'], [14, 240.5, 12.5, '#17356e']]) {
    const pole = surface('metal', { color: '#c9ced2', roughness: 0.4, metalness: 0.7 });
    octagon(T, t, x, z, 0.45, 0, 0.35, 0.4, t); octagon(T, pole, x, z, 0.09, 0.35, h, 0.045); octagon(T, pole, x, z, 0.1, h, h + 0.2, 0.05, pole);
    B.cyl(x, z, 0.4, 0, h, false, 'metal');
    const m = surface('fabric', { object: true, scale: 0.4, color: c, side: THREE.DoubleSide }), g = new THREE.PlaneGeometry(0.85, 1.9, 10, 8), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const u = q.getX(i) / 0.85 + 0.5, v = 0.5 - q.getY(i) / 1.9; q.setXYZ(i, u * (0.75 - 0.25 * v), q.getY(i) - u * 0.55, Math.sin(u * 11 + v * 2) * 0.11 * u); }
    g.computeVertexNormals(); const f = new THREE.Mesh(g, m); f.position.set(x + 0.07, h - 1.15, z); f.rotation.y = 0.5 + x; f.castShadow = true; B.scene.add(f);
  }
  // black bollards along the edge of the stone apron
  for (const [x, z] of [[-17, 209.8], [-13.6, 209.9], [-10.2, 209.9], [10.2, 209.9], [13.6, 209.9], [17, 209.8]]) {
    octagon(T, ir, x, z, 0.1, 0, 1, 0.1); octagon(T, ir, x, z, 0.125, 0.94, 1.0, 0.125); octagon(T, ir, x, z, 0.125, 1.0, 1.07, 0.06, ir); B.cyl(x, z, 0.12, 0, 1.07, false, 'metal');
  }
  bus(B, T, -21, 252);
}

// A white and blue campus bus drawn up along the west side of the circle, facing away from the Chapel
function bus(B, T, cx, cz) {
  const w = 1.27, l = 5.9, white = surface('metal', { color: '#e8ecef', roughness: 0.4, metalness: 0.2, snow: 0.35 }), blue = surface('metal', { color: '#0a2f8a', roughness: 0.4, metalness: 0.2 });
  const x0 = cx - w, x1 = cx + w, z0 = cz - l, z1 = cz + l, dark = G.iron(), win = glow('#ffe2a8', 0.55), tail = glow('#ff2010', 2.2), head = glow('#fff2d0', 2), sign = glow('#ffa21a', 2);
  T.box(white, x0, 0.38, z0, x1, 3.05, z1); T.box(white, x0 + 0.2, 3.05, z0 + 1, x1 - 0.2, 3.25, z1 - 2); T.box(dark, x0 + 0.08, 0.2, z0 + 0.1, x1 - 0.08, 0.4, z1 - 0.1);
  for (const F of [frame([x1, z1], [x1, z0]), frame([x0, z0], [x0, z1])]) {
    F.box(T, blue, 0, F.L, 0.62, 1.05, 0, 0.015); F.quad(T, dark, 0.3, F.L - 0.3, 1.45, 2.65, 0.012);
    for (let i = 0; i < 7; i++) F.quad(T, win, 0.4 + i * 1.6, 1.86 + i * 1.6, 1.52, 2.58, 0.02);
    for (const u of [2.4, F.L - 2.8]) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, b = a + Math.PI / 6; T.poly(dark, [F.at(u, 0.48, 0.03), F.at(u + Math.cos(a) * 0.48, 0.48 + Math.sin(a) * 0.48, 0.03), F.at(u + Math.cos(b) * 0.48, 0.48 + Math.sin(b) * 0.48, 0.03)]); T.poly(white, [F.at(u, 0.48, 0.04), F.at(u + Math.cos(a) * 0.22, 0.48 + Math.sin(a) * 0.22, 0.04), F.at(u + Math.cos(b) * 0.22, 0.48 + Math.sin(b) * 0.22, 0.04)]); }
  }
  const R = frame([x1, z0], [x0, z0]), A = frame([x0, z1], [x1, z1]); // back (towards the Chapel) and front
  R.box(T, blue, 0, R.L, 0.62, 1.05, 0, 0.015); R.quad(T, dark, 0.3, R.L - 0.3, 1.5, 2.5, 0.012); R.quad(T, sign, 0.8, R.L - 0.8, 2.66, 2.9, 0.02);
  for (const u of [0.12, R.L - 0.34]) { R.quad(T, tail, u, u + 0.22, 1.15, 1.45, 0.02); A.quad(T, head, u, u + 0.24, 0.7, 0.9, 0.03); }
  A.quad(T, win, 0.12, A.L - 0.12, 1.25, 2.55, 0.02); A.quad(T, sign, 0.4, A.L - 0.4, 2.65, 2.95, 0.02);
  B.block(x0, 0, z0, x1, 3.2, z1, true, 'metal');
}
