// The ground around Mew Mew Tower, after the Vancouver House site plan: wedge-shaped glass podium
// buildings with tilted green roofs (under snow tonight), the concrete bridge that slices between
// them, and the giant chandelier spinning beneath it.
import * as THREE from 'three';
import { glow, mat } from '../../models.js';
import { surface } from '../../materials.js';
import { mergeStatic } from '../../merge.js';
import { Batch, cladding, roomGlass, concrete, frameMetal, hash } from './geo.js';

/**
 * A wedge building. pts: [[x, z, roofHeight], ...] so that walking the list keeps the building on the
 * left hand side seen from above (front edge west -> east first). style 'shop' = big framed glass
 * storeys, 'resi' = white panels and windows in a running bond.
 */
export function wedge(B, pts, { style = 'shop', storey = 4.3, bay = 4.2, seed = 1, sign, tone, lit: litP = 0.3 } = {}) {
  const G = new Batch(), shop = style === 'shop', white = cladding(tone || (shop ? '#a9adb0' : 'white'));
  const glass = roomGlass(shop ? { shop: true, mullion: 2.1, depth: 9, gain: 0.5 } : {}), roof = surface('snow', { scale: 3, sparkle: 1 });
  const lerp = (a, b, t) => a + (b - a) * t, n = pts.length;
  // slanted bar: from A to B (world points), `h` tall downwards at each end and standing `d` proud of the wall
  const bar = (A, Bp, h, d, N, m = white) => {
    const o = (p, k, y) => [p[0] + N[0] * k, p[1] + y, p[2] + N[2] * k], up = [0, 1, 0], L = Math.hypot(Bp[0] - A[0], Bp[2] - A[2]), uv = [0, 0, L, 0, L, h, 0, h];
    G.quad(m, o(A, d, -h), o(Bp, d, -h), o(Bp, d, 0), o(A, d, 0), N, uv);
    G.quad(m, o(A, d, 0), o(Bp, d, 0), o(Bp, -0.3, 0), o(A, -0.3, 0), up, uv);
    G.quad(m, o(A, -0.05, -h), o(Bp, -0.05, -h), o(Bp, d, -h), o(A, d, -h), [0, -1, 0], uv);
  };
  let k = seed * 31;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), N = [-dz / L, 0, dx / L], nb = Math.max(1, Math.round(L / bay)), w = L / nb;
    const at = (s, y, off = 0) => [p[0] + dx * s / L + N[0] * off, y, p[1] + dz * s / L + N[2] * off], top = (s) => lerp(p[2], q[2], s / L);
    for (let b = 0; b < nb; b++) {
      const s0 = b * w, s1 = s0 + w;
      for (let f = 0; f * storey < Math.max(top(s0), top(s1)) - 0.6; f++) {
        const y0 = f * storey, a1 = Math.min(y0 + storey, top(s0)), b1 = Math.min(y0 + storey, top(s1));
        if (a1 < y0 && b1 < y0) continue;
        const A1 = Math.max(y0, a1), B1 = Math.max(y0, b1), lit = shop ? (f === 0 ? 0.9 : hash(k, 2) < 0.55 ? 0.7 : 0.12) : hash(k, 3) < litP ? 0.3 + 0.7 * hash(k, 4) : 0;
        k++;
        G.quad(glass, at(s0, y0), at(s1, y0), at(s1, B1), at(s0, A1), N, [0, 0, w, 0, w, B1 - y0, 0, A1 - y0], [w, storey, k * 3, lit]);
        if (f) bar(at(s0, y0 + 0.22), at(s1, y0 + 0.22), 0.5, 0.16 + (style === 'condo' && (b + seed) % 3 ? 1.1 : 0), N); // condo towers have shallow balconies
        if (style === 'resi') { // white panel over half the bay, swapping sides on alternate floors
          const a = (b + f) % 2 ? s0 : s0 + w * 0.5, e = a + w * 0.5;
          G.quad(white, at(a, y0, 0.1), at(e, y0, 0.1), at(e, Math.max(y0, Math.min(y0 + storey, top(e))), 0.1), at(a, Math.max(y0, Math.min(y0 + storey, top(a))), 0.1), N, [a, 0, e, 0, e, storey, a, storey]);
        }
      }
      // columns
      for (const s of b === nb - 1 ? [s0, s1] : [s0]) {
        const c = shop ? 0.17 : 0.1, a = Math.max(0, s - c), e = Math.min(L, s + c);
        G.quad(white, at(a, 0, 0.18), at(e, 0, 0.18), at(e, top(e), 0.18), at(a, top(a), 0.18), N, [0, 0, 0.3, 0, 0.3, top(e), 0, top(a)]);
        for (const [z, d] of [[a, -1], [e, 1]]) { const T = [dx / L * d, 0, dz / L * d], u = at(z, 0, d > 0 ? 0.18 : 0), v = at(z, 0, d > 0 ? 0 : 0.18); G.quad(white, u, v, [v[0], top(z), v[2]], [u[0], top(z), u[2]], T, [0, 0, 0.2, 0, 0.2, top(z), 0, top(z)]); }
      }
    }
    bar(at(0, p[2] + 0.35), at(L, q[2] + 0.35), 0.85, 0.3, N); // the thick roof edge
    // collision: a slab along every side, so the corners stay crisp however the wall is angled
    const mid = at(L / 2, 0, -0.9); B.oblock(mid[0], mid[2], L, 1.8, Math.atan2(-dz, dx), 0, Math.min(p[2], q[2]) + 0.3, true, 'stone');
  });
  for (let i = 1; i < n - 1; i++) { // tilted planted roof
    const [a, b, c] = [pts[0], pts[i], pts[i + 1]].map((p) => [p[0], p[2] + 0.12, p[1]]);
    const N = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a)).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c), new THREE.Vector3(...a))).normalize();
    G.quad(roof, a, b, c, c, [N.x, N.y, N.z], [0, 0, 1, 0, 1, 1, 1, 1]);
  }
  G.flush(B);
  // inner fill so nothing (camera or frog) ever ends up inside
  const zs = pts.map((p) => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs), hMin = Math.min(...pts.map((p) => p[2]));
  for (let z = z0 + 1; z < z1 - 1; z += 2) {
    const xs = []; pts.forEach((p, i) => { const q = pts[(i + 1) % n]; if ((p[1] - z) * (q[1] - z) < 0) xs.push(p[0] + (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1])); });
    if (xs.length === 2 && Math.abs(xs[0] - xs[1]) > 4) B.block(Math.min(...xs) + 1.8, 0, z - 1, Math.max(...xs) - 1.8, hMin, z + 1, true);
  }
  if (sign) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.font = '700 92px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(sign.text, 512, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sign.w, sign.w / 8), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: new THREE.Color(sign.color || '#ffffff').multiplyScalar(1.8) }));
    m.position.set(sign.x, sign.y, sign.z); m.rotation.y = sign.ry || 0; B.scene.add(m);
  }
}

/** one portal frame of the bridge: two tapered legs, rounded haunches and a cantilevered cross-beam */
let bentGeo = null;
export function bent(B, x, z, a, m) {
  if (!bentGeo) {
    const s = new THREE.Shape(); s.moveTo(-6.3, 8.9); s.lineTo(-6.3, 7.9); s.quadraticCurveTo(-5.0, 7.5, -4.95, 6.0); s.lineTo(-5.1, 0); s.lineTo(-3.1, 0); s.lineTo(-3.15, 5.2); s.quadraticCurveTo(-3.1, 7.3, -1.0, 7.4); s.lineTo(1.0, 7.4);
    s.quadraticCurveTo(3.1, 7.3, 3.15, 5.2); s.lineTo(3.1, 0); s.lineTo(5.1, 0); s.lineTo(4.95, 6.0); s.quadraticCurveTo(5.0, 7.5, 6.3, 7.9); s.lineTo(6.3, 8.9); s.closePath();
    bentGeo = new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 10 }); bentGeo.translate(0, 0, -0.75);
  }
  const me = new THREE.Mesh(bentGeo, m); me.position.set(x, 0, z); me.rotation.y = a + Math.PI / 2; me.castShadow = me.receiveShadow = true; B.scene.add(me);
  const ax = Math.sin(a), az = Math.cos(a); // across the deck
  for (const s of [-4.1, 4.1]) B.oblock(x + ax * s, z + az * s, 1.65, 2.15, a, 0, 8.9, true, 'stone');
}

/** "Spinning Chandelier": tiers of S-curved arms with candles, ropes of faceted crystal, huge pendants */
export function chandelier(B, x, y, z) {
  const spin = new THREE.Group(); spin.position.set(x, y, z);
  const g = new THREE.Group(); spin.add(g);
  const crystal = new THREE.MeshPhysicalMaterial({ color: '#f4f8ff', metalness: 0.15, roughness: 0.03, clearcoat: 1, envMapIntensity: 2.4, emissive: '#ffe2b0', emissiveIntensity: 0.32, flatShading: true });
  const brass = new THREE.MeshStandardMaterial({ color: '#8d8f92', metalness: 1, roughness: 0.25 }), wax = mat('#efe6d2', { roughness: 0.6 }), flame = glow('#ffd79a', 9);
  const add = (geo, m, px, py, pz, s) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); if (s) o.scale.set(...s); g.add(o); return o; };
  const oct = new THREE.OctahedronGeometry(0.1), drop = new THREE.LatheGeometry([[0, 0.34], [0.03, 0.3], [0.05, 0.16], [0.12, -0.06], [0.1, -0.18], [0, -0.26]].map(([a, b]) => new THREE.Vector2(a, b)), 7);
  add(new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.09, -0.6], [0.24, -0.85], [0.1, -1.1], [0.08, -1.8], [0.3, -2.1], [0.12, -2.4], [0.08, -3.2], [0.34, -3.55], [0.2, -3.95], [0, -4.1]].map(([a, b]) => new THREE.Vector2(a, b)), 20), brass, 0, 0, 0);
  add(drop, crystal, 0, -4.5, 0, [2, 2, 2]);
  for (const [r, yy, n, o] of [[1.15, -1.3, 8, 0], [1.9, -2.2, 12, 0.13], [2.5, -3.3, 16, 0]]) {
    const ends = [];
    for (let i = 0; i < n; i++) {
      const a = o + i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), P = (q, h) => new THREE.Vector3(c * q, h, s * q);
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P(0.1, yy + 0.25), P(r * 0.35, yy - 0.18), P(r * 0.75, yy - 0.3), P(r, yy)]), 14, 0.028, 6), brass, 0, 0, 0);
      add(new THREE.CylinderGeometry(0.13, 0.06, 0.06, 12), crystal, c * r, yy + 0.03, s * r);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), wax, c * r, yy + 0.2, s * r); add(new THREE.SphereGeometry(0.05, 8, 8), flame, c * r, yy + 0.42, s * r, [0.8, 1.9, 0.8]);
      add(drop, crystal, c * r, yy - 0.4, s * r); add(drop, crystal, c * r * 0.7, yy - 0.66, s * r * 0.7, [0.8, 0.8, 0.8]); ends.push(P(r, yy));
    }
    ends.forEach((p, i) => { const q = ends[(i + 1) % n]; for (let k = 1; k < 7; k++) { const t = k / 7, v = p.clone().lerp(q, t); add(oct, crystal, v.x, v.y - Math.sin(t * Math.PI) * 0.34, v.z, [0.55, 0.55, 0.55]); } });
    for (let i = 0; i < n; i += 2) for (let k = 1; k < 9; k++) { const t = k / 9, p = ends[i]; add(oct, crystal, p.x * t, yy + 0.95 * (1 - t) * (1 - t), p.z * t, [0.45, 0.45, 0.45]); }
  }
  mergeStatic(g);
  const l = new THREE.PointLight('#ffe0b0', 26, 26, 1.35); l.position.y = -2.4; spin.add(l);
  B.scene.add(spin);
  spin.userData.update = (t) => { spin.rotation.y = t * 0.12; };
  return spin;
}
export { concrete, frameMetal };

/** a plain city block of flats, built the same way: rectangle (centre, size) with lit rooms behind its glass */
export function block(B, x, z, w, d, h, o = {}) {
  const a = w / 2, b = d / 2;
  wedge(B, [[x - a, z + b, h], [x + a, z + b, h], [x + a, z - b, h], [x - a, z - b, h]], { style: 'condo', storey: 3, bay: 3.6, seed: Math.abs(Math.round(x * 3 + z)), ...o });
  const core = surface('plaster', { color: '#6d6f73' });
  B.box(x, h, z, w * 0.4, 3.4, d * 0.35, core, { collide: false });
}
