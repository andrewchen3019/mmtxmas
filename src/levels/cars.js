// Cars, modelled in code: a body lofted from cross-sections with cut wheel arches, a curved cabin with tinted
// windows, lamps, grille, door lines, mirrors and spoked wheels. Every car of a kind shares its geometry.
// Built facing +z, wheels on y = 0. `l` is the way along the car (front +), `w` the way out from the middle.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, glow } from '../models.js';
import { surface } from '../materials.js';

const { clamp, lerp } = THREE.MathUtils;
const KINDS = {
  // half length, width, axles [front, rear], wheel radius, height of the bonnet, belt and boot along the car (rear to front),
  // cabin: rear and front foot, rear and front of the roof, its height, and how far up the side windows are split
  sedan: { L: 2.34, W: 1.84, axles: [1.42, -1.38], R: 0.33, top: [[-2.34, 0.95], [-1.9, 1.02], [-1.3, 1.0], [0, 0.95], [1.0, 0.94], [1.7, 0.85], [2.34, 0.68]], cab: [-1.72, 1.12, -0.98, 0.2, 1.44], split: [0.5, 0.9], doors: [0.86, -0.14, -1.0] },
  suv: { L: 2.32, W: 1.92, axles: [1.4, -1.38], R: 0.38, top: [[-2.32, 1.06], [-1.8, 1.08], [0, 1.06], [1.0, 1.06], [1.75, 1.0], [2.32, 0.84]], cab: [-2.2, 1.12, -1.86, 0.36, 1.74], split: [0.36, 0.68], doors: [0.86, -0.12, -1.0] },
  hatch: { L: 2.05, W: 1.78, axles: [1.28, -1.26], R: 0.32, top: [[-2.05, 0.96], [-1.6, 0.99], [0, 0.95], [0.9, 0.95], [1.5, 0.87], [2.05, 0.68]], cab: [-1.92, 1.08, -1.45, 0.26, 1.5], split: [0.44, 0.8], doors: [0.8, -0.24, -0.98] },
};
export const CAR_KINDS = Object.keys(KINDS);

// a smooth height along the car through the points [[l, h], ...]
function along(keys, l) {
  const n = keys.length;
  l = clamp(l, keys[0][0], keys[n - 1][0]);
  let i = 0;
  while (i < n - 2 && l > keys[i + 1][0]) i++;
  const slope = (k) => { const a = keys[Math.max(0, k - 1)], b = keys[Math.min(n - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [x0, y0] = keys[i], [x1, y1] = keys[i + 1], d = x1 - x0, t = (l - x0) / d, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * d * slope(i) + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * d * slope(i + 1);
}
// a grid of points fn(a, b) -> [w, y, l], a from `as`, b from `bs`; its faces turn away from the middle of the car
function patch(fn, as, bs, side = 1) {
  const pos = [], uv = [], idx = [], A = as.length, B = bs.length;
  for (const a of as) for (const b of bs) { const [w, y, l] = fn(a, b); pos.push(w * side, y, l); uv.push(w * side + y, l); }
  for (let i = 0; i + 1 < A; i++) for (let j = 0; j + 1 < B; j++) { const k = i * B + j; idx.push(k, k + 1, k + B, k + 1, k + B + 1, k + B); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, mid = new THREE.Vector3(), v = new THREE.Vector3();
  g.computeBoundingBox(); g.boundingBox.getCenter(mid);
  mid.set(mid.x * 0.3, 0.55, Math.abs(mid.z) > 1.9 ? mid.z * 0.7 : mid.z);
  let out = 0;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(mid); out += v.x * n.getX(i) + v.y * n.getY(i) + v.z * n.getZ(i); }
  if (out < 0) { for (let i = 0; i < idx.length; i += 3) { const q = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = q; } g.setIndex(idx); g.computeVertexNormals(); }
  // no seam where the two halves meet
  const N = g.attributes.normal;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 1e-4) { v.fromBufferAttribute(N, i).setX(0).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
let detail = 1; // below 1 for cars only seen from afar
const steps = (a, b, n) => { n = Math.max(1, Math.round(n * detail)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

const built = {};
function model(kind, far = false) {
  const key = kind + far;
  if (built[key]) return built[key];
  detail = far ? 0.4 : 1;
  const K = KINDS[kind], { L, W, R } = K, parts = { paint: [], glass: [], black: [], chrome: [], head: [], tail: [], snow: [] };
  const both = (name, fn, as, bs) => { for (const s of [1, -1]) parts[name].push(patch(fn, as, bs, s)); };
  const at = (name, geo, w, y, l, rx = 0, ry = 0, rz = 0) => { geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(w, y, l)); parts[name].push(geo); };

  // ------------------------------------------------ the lower body
  const RA = R + 0.055, round = 0.17, floor = R * 0.62;
  const section = (l) => { // half width, top and bottom at l
    const a = Math.abs(l), q = Math.max(0, (a / L - 0.5) / 0.5), d = clamp((round - (L - a)) / round, 0, 1), inset = round * (1 - Math.sqrt(1 - d * d));
    return [W / 2 * (1 - 0.11 * q * q) - inset, along(K.top, l) - inset * 0.7, floor + 0.1 * q * q + inset * 0.4];
  };
  const PROFILE = [[0.93, 0], [0.975, 0.1], [0.995, 0.28], [1, 0.5], [0.985, 0.66], [0.99, 0.72], [0.965, 0.88], [0.915, 0.965], [0.8, 0.995], [0.4, 1.022], [0, 1.03]];
  const curve = new THREE.CatmullRomCurve3(PROFILE.map(([w, y]) => new THREE.Vector3(w, y, 0)), false, 'catmullrom', 0.4), pt = new THREE.Vector3();
  const body = (l, k) => {
    const [w, top, low] = section(l); curve.getPoint(k, pt);
    let y = low + (top - low) * pt.y, x = Math.max(0, w * pt.x);
    for (const c of K.axles) {
      const d = Math.abs(l - c);
      if (d >= RA + 0.05) continue;
      const arch = d < RA ? R + Math.sqrt(RA * RA - d * d) : 0;
      if (k < 0.62) { if (y < arch) y = arch; const e = Math.hypot(d, y - R) - RA; x += 0.014 * Math.max(0, 1 - Math.abs(e) / 0.06); } // a lip round the wheel
    }
    return [x, y, l];
  };
  const ls = new Set(steps(-L + round, L - round, 26));
  for (const c of K.axles) for (const [i, a] of steps(0, Math.PI, 14).entries()) { ls.add(c + Math.cos(a) * RA); if (!i || a === Math.PI) ls.add(c + Math.cos(a) * (RA + 0.012)); }
  for (const t of steps(0, 1, 6)) { const d = round * (1 - Math.sin(t * Math.PI / 2)); ls.add(L - d); ls.add(d - L); }
  const LS = [...ls].sort((a, b) => a - b).filter((l, i, all) => !i || l - all[i - 1] > 1e-4), KS = steps(0, 1, 26);
  both('paint', body, LS, KS);
  for (const e of [-1, 1]) both('paint', (k, q) => { const [w, y] = body(e * L, k); return [w * (1 - q), y, e * (L + 0.03 * (1 - (1 - q) ** 2))]; }, KS, steps(0, 1, 6)); // nose and tail
  // what is under it, and the dark wells behind the wheels
  at('black', new THREE.BoxGeometry(W * 0.86, 0.16, K.axles[0] - K.axles[1] - 2 * RA), 0, floor + 0.05, (K.axles[0] + K.axles[1]) / 2);
  at('black', new THREE.BoxGeometry(W * 0.62, 0.3, L * 1.86), 0, floor + 0.2, 0);
  for (const c of K.axles) at('black', new THREE.CylinderGeometry(RA + 0.03, RA + 0.03, W * 0.8, 28), 0, R, c, 0, 0, Math.PI / 2);

  // ------------------------------------------------ the cabin
  const [rb, fb, rt, ft, roof] = K.cab, belt = along(K.top, 0) - 0.05, hb = W / 2 * 0.89, ht = W / 2 * 0.69;
  // once round half of it at height t (0 belt, 1 roof): s 0 middle of the windscreen, 0.3 to 0.7 the side, 1 middle of the rear window
  const ring = (s, t, off = 0) => {
    const F = lerp(fb, ft, t) + off, B = lerp(rb, rt, t) - off, h = lerp(hb, ht, t ** 1.25) + off, rc = 0.13;
    const y = lerp(belt, roof - 0.04, t), end = (q) => { const w = q * (h - rc); return w; }, bow = (w) => 0.1 * (1 - (w / h) ** 2) - 0.03;
    if (s <= 0.22) { const w = end(s / 0.22); return [w, y, F - 0.07 + bow(w)]; }
    if (s < 0.3) { const a = (s - 0.22) / 0.08 * Math.PI / 2, w = h - rc + Math.sin(a) * rc; return [w, y, F - 0.07 + bow(h - rc) - rc + Math.cos(a) * rc]; }
    const f0 = F - 0.07 + bow(h - rc) - rc, b0 = B + 0.07 - bow(h - rc) + rc;
    if (s <= 0.7) return [h + 0.012 * Math.sin((s - 0.3) / 0.4 * Math.PI), y, lerp(f0, b0, (s - 0.3) / 0.4)];
    if (s < 0.78) { const a = (s - 0.7) / 0.08 * Math.PI / 2; return [h - rc + Math.cos(a) * rc, y, b0 - Math.sin(a) * rc]; }
    const w = end((1 - s) / 0.22); return [w, y, B + 0.07 - bow(w)];
  };
  const SS = [...steps(0, 0.22, 6), ...steps(0.22, 0.3, 5).slice(1), ...steps(0.3, 0.7, 14).slice(1), ...steps(0.7, 0.78, 5).slice(1), ...steps(0.78, 1, 6).slice(1)];
  both('paint', (s, t) => ring(s, t), SS, steps(0, 1, 8));
  const top = (s, q, lift = 0) => { // from the edge of the roof to its middle, the first part rolled over
    const [w, y, l] = ring(s, 1), a = Math.min(1, q / 0.25) * Math.PI / 2, m = (rt + ft) / 2, k = 1 - (q < 0.25 ? (1 - Math.cos(a)) * 0.07 : lerp(0.07, 1, (q - 0.25) / 0.75));
    return [w * k, y + 0.03 * Math.sin(a) + 0.03 * (1 - k * k) + lift, m + (l - m) * (0.6 + 0.4 * Math.min(1, k + (1 - k) * 0.3))];
  };
  both('paint', (s, q) => top(s, q), SS, [...steps(0, 0.25, 4), ...steps(0.25, 1, 5).slice(1)]);
  const pane = (s0, s1, t0 = 0.12, t1 = 0.9) => both('glass', (s, t) => ring(s, t, 0.006), steps(s0, s1, 8), steps(t0, t1, 5));
  pane(0, 0.222, 0.06, 0.94); pane(0.778, 1, 0.14, 0.9);
  const [m0, m1] = K.split.map((f) => 0.3 + 0.4 * f);
  pane(0.306, m0 - 0.008); pane(m0 + 0.008, m1 - 0.006); if (m1 < 0.66) pane(m1 + 0.008, 0.692, 0.16, 0.88);
  // chrome along the foot of the side windows
  both('chrome', (s, t) => ring(s, t, 0.009), steps(0.304, 0.694, 8), steps(0.075, 0.1, 1));

  // ------------------------------------------------ details
  for (const l of K.doors) both('black', (a, k) => { const p = body(l + a, k); p[0] += 0.003; return p; }, [-0.005, 0.005], steps(0.09, 0.66, 14));
  both('black', (l, k) => { const p = body(l, k); p[0] += 0.004; return p; }, steps(K.axles[1] + RA + 0.03, K.axles[0] - RA - 0.03, 10), steps(0, 0.1, 2)); // sills
  const box = (w, h, d, n, rad) => (far ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, n, rad));
  const [w0] = section(0), yTop = along(K.top, 0);
  for (const s of [-1, 1]) {
    for (const l of [K.doors[1] + 0.14, K.doors[2] + 0.18]) at('chrome', box(0.03, 0.028, 0.17, 2, 0.012), s * (w0 + 0.004), yTop - 0.15, l);
    at('paint', new THREE.SphereGeometry(1, 16, 12).scale(0.1, 0.07, 0.06), s * (w0 + 0.065), belt + 0.13, fb - 0.32);
    at('black', new THREE.BoxGeometry(0.12, 0.025, 0.05), s * (w0 - 0.01), belt + 0.09, fb - 0.32);
    at('black', new THREE.CylinderGeometry(0.03, 0.03, 0.1, 12), s * W * 0.3, floor + 0.07, -L + 0.02, Math.PI / 2);
  }
  // lamps lie flush in the body and wrap round its corners
  for (const [name, e, k0, k1, back, across] of [['head', 1, 0.5, 0.63, 0.34, 0.36], ['tail', -1, 0.44, 0.61, 0.26, 0.4]]) {
    const ks = steps(k0, k1, 5);
    both(name, (l, k) => { const p = body(e * l, k + (e > 0 ? 0.02 * (L - l) / back : 0)); p[0] += 0.007; return p; }, [...steps(L - back, L - round, 4), ...steps(0, 1, 6).slice(1).map((t) => L - round * (1 - Math.sin(t * Math.PI / 2)))], ks);
    both(name, (k, q) => { const [w, y] = body(e * L, k); return [w * (1 - q) + 0.007 * (1 - q / across), y, e * (L + 0.03 * (1 - (1 - q) ** 2) + 0.007)]; }, ks, steps(0, across, 5));
  }
  const ny = along(K.top, L - 0.05);
  at('black', box(W * 0.46, 0.13, 0.06, 2, 0.025), 0, ny - 0.17, L + 0.008);
  for (const k of [-1, 0, 1]) at('chrome', new THREE.BoxGeometry(W * 0.43, 0.01, 0.01), 0, ny - 0.17 + k * 0.035, L + 0.04);
  at('black', box(W * 0.62, 0.11, 0.08, 2, 0.03), 0, floor + 0.2, L - 0.002);
  at('black', box(W * 0.72, 0.13, 0.08, 2, 0.03), 0, floor + 0.19, -L + 0.002);
  at('chrome', box(0.46, 0.11, 0.02, 1, 0.006), 0, (floor + yTop) / 2 + 0.06, -L - 0.032);

  // ------------------------------------------------ wheels: tyre, dished rim and five double spokes
  const tyre = new THREE.LatheGeometry([[0.68, -0.1], [0.9, -0.112], [0.975, -0.095], [1, -0.06], [1, 0.06], [0.975, 0.095], [0.9, 0.112], [0.68, 0.1]].map(([r, y]) => new THREE.Vector2(r * R, y)), far ? 12 : 30);
  const rim = new THREE.LatheGeometry([[0.7, 0.1], [0.66, 0.098], [0.63, 0.06], [0.6, 0.0]].map(([r, y]) => new THREE.Vector2(r * R, y)), far ? 12 : 30);
  for (const c of K.axles) for (const s of [-1, 1]) {
    const [w] = section(c), x = s * (w - 0.115), turn = -s * Math.PI / 2; // +y of the wheel points out of the car
    at('black', tyre.clone(), x, R, c, 0, 0, turn); at('chrome', rim.clone(), x, R, c, 0, 0, turn);
    at('black', new THREE.CylinderGeometry(R * 0.66, R * 0.66, 0.02, 24), x, R, c, 0, 0, turn);
    at('chrome', new THREE.CylinderGeometry(R * 0.15, R * 0.18, 0.05, 14), x + s * 0.06, R, c, 0, 0, turn);
    for (let k = 0; k < (far ? 0 : 10); k++) {
      const a = Math.floor(k / 2) / 5 * Math.PI * 2 + (k % 2 ? 0.17 : -0.17), g = new THREE.BoxGeometry(0.03, R * 0.56, 0.026);
      g.translate(0, R * 0.38, 0); at('chrome', g.applyMatrix4(new THREE.Matrix4().makeRotationX(a)), x + s * 0.062, R, c);
    }
  }

  // ------------------------------------------------ fresh snow on the roof and bonnet
  const soft = (q) => Math.sqrt(clamp(q, 0, 1));
  both('snow', (s, q) => { const p = top(s, 0.18 + q * 0.82); p[1] += 0.055 * soft(q * 5) - 0.006; return p; }, SS, [0, 0.03, 0.08, 0.16, 0.3, 0.6, 1]);
  const h0 = fb + 0.14, h1 = L - 0.2;
  both('snow', (l, q) => { const p = body(l, 1), w = section(l)[0] * 0.8; return [w * q, p[1] - 0.03 * q * q + 0.045 * soft((1 - q) * 6) * soft(Math.min(l - h0, h1 - l) / 0.12) - 0.004, l]; }, [h0, ...steps(h0 + 0.03, h1 - 0.03, 10), h1], [0, 0.4, 0.75, 0.88, 0.95, 1]);

  const out = { L, W, H: roof, geos: {} };
  for (const [name, list] of Object.entries(parts)) {
    out.geos[name] = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    list.forEach((g) => g.dispose());
  }
  detail = 1;
  return (built[key] = out);
}

const paints = new Map();
const paint = (color) => {
  if (!paints.has(color)) paints.set(color, new THREE.MeshPhysicalMaterial({ color, metalness: 0.45, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.05 }));
  return paints.get(color);
};
const over = (n) => ({ polygonOffset: true, polygonOffsetFactor: -0.5 * n, polygonOffsetUnits: -4 * n });
let looks = null;
const look = () => (looks ||= {
  // (glass, trim and snow lie a few millimetres off the paint: the offset keeps them on top of it from afar)
  glass: new THREE.MeshPhysicalMaterial({ color: '#0a0f15', metalness: 0.2, roughness: 0.05, clearcoat: 1, ...over(1) }),
  black: mat('#0f1012', { roughness: 0.75 }), chrome: new THREE.MeshStandardMaterial({ color: '#b9bfc6', metalness: 0.9, roughness: 0.28, ...over(2) }),
  head: new THREE.MeshPhysicalMaterial({ color: '#dfe6ee', roughness: 0.06, metalness: 0.45, clearcoat: 1, ...over(2) }),
  tail: new THREE.MeshPhysicalMaterial({ color: '#7a0508', roughness: 0.15, clearcoat: 1, emissive: '#ff1010', emissiveIntensity: 0.35, ...over(2) }),
  snow: Object.assign(surface('snow', { sparkle: 1, variation: 0.17 }), over(3)),
});

// A parked car
export function car(B, x, z, rotY = 0, color = '#c62828', kind = 'sedan') {
  const { geos, L, W, H } = model(kind), g = new THREE.Group();
  for (const [name, geo] of Object.entries(geos)) {
    const m = new THREE.Mesh(geo, name === 'paint' ? paint(color) : look()[name]);
    m.castShadow = name === 'paint' || name === 'black'; m.receiveShadow = true;
    g.add(m);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  B.scene.add(g);
  const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY)), hw = W / 2 * c + L * s, hd = W / 2 * s + L * c;
  B.block(x - hw, 0, z - hd, x + hw, H, z + hd, true);
}

// Many moving cars with their lamps lit, a few draw calls for all of them. `list`: [{color, kind}];
// place(i, position, turn) moves car i, and `done()` hands the lot over once a frame
export function carFleet(scene, list) {
  const sets = CAR_KINDS.map((kind) => {
    const mine = list.map((c, i) => (c.kind === kind ? i : -1)).filter((i) => i >= 0);
    if (!mine.length) return null;
    const meshes = Object.entries(model(kind, true).geos).map(([name, geo]) => {
      const m = new THREE.InstancedMesh(geo, name === 'paint' ? paint('#ffffff') : name === 'head' ? glow('#fff6e0', 8) : name === 'tail' ? glow('#ff2010', 6) : look()[name], mine.length);
      if (name === 'paint') mine.forEach((i, k) => m.setColorAt(k, new THREE.Color(list[i].color)));
      m.frustumCulled = false; // they are all over the place
      scene.add(m);
      return m;
    });
    return { mine, meshes };
  }).filter(Boolean);
  const where = list.map((_, i) => { const s = sets.find((q) => q.mine.includes(i)); return [s, s.mine.indexOf(i)]; }), o = new THREE.Object3D();
  return {
    place(i, pos, turn) { o.position.copy(pos); o.rotation.y = turn; o.updateMatrix(); const [s, k] = where[i]; for (const m of s.meshes) m.setMatrixAt(k, o.matrix); },
    done() { for (const s of sets) for (const m of s.meshes) m.instanceMatrix.needsUpdate = true; },
  };
}
