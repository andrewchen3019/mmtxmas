// Washrooms: the ones in Craven House F fixture by fixture from the floor plan (toilets, stalls, showers, basins
// and the cabinet beside them stand where the plan draws them), and the parts the other dormitories share.
// The plan says nothing about finishes: tiles, colours and fittings are what such a room usually has.
import * as THREE from 'three';
import { mat } from '../../models.js';

const canvas = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const tiles = (nx, ny, base, grout, vary, gap = 3) => canvas(512, (g, n) => {
  g.fillStyle = grout; g.fillRect(0, 0, n, n); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, w = n / nx, h = n / ny;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = base[Math.floor(r() * base.length)], l = 1 - r() * vary; g.fillStyle = `rgb(${c.map((v) => Math.round(v * l)).join()})`; g.fillRect(i * w + gap / 2, j * h + gap / 2, w - gap, h - gap); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(i * w + gap / 2, j * h + gap / 2, w - gap, 1.5); }
});
const glazed = (map, o = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2, ...o });
let M_ = null;
export const wash = () => (M_ ||= {
  wall: glazed(tiles(4, 8, [[240, 240, 234], [235, 236, 231]], '#b9bab4', 0.03)), band: glazed(tiles(8, 8, [[32, 62, 112], [44, 82, 138], [24, 48, 92]], '#a9b0b6', 0.1)),
  shower: glazed(tiles(8, 8, [[214, 224, 228], [204, 216, 222], [222, 230, 232]], '#a6adb0', 0.04)), floor: glazed(tiles(16, 16, [[142, 150, 156], [128, 138, 146], [156, 163, 168]], '#7a7f83', 0.1, 4), { roughness: 0.55, clearcoat: 0.15 }),
  china: new THREE.MeshPhysicalMaterial({ color: '#f6f6f2', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }), chrome: new THREE.MeshStandardMaterial({ color: '#d5dadd', roughness: 0.16, metalness: 0.95 }), steel: mat('#a9afb3', { roughness: 0.4, metalness: 0.7 }),
  stall: mat('#4c6079', { roughness: 0.45 }), seat: mat('#1b1c1e', { roughness: 0.35 }), top: new THREE.MeshPhysicalMaterial({ color: '#3c4147', roughness: 0.25, clearcoat: 0.6 }), dark: mat('#121417', { roughness: 0.8 }), paper: mat('#fbfaf5', { roughness: 1 }),
  mirror: new THREE.MeshPhysicalMaterial({ map: canvas(256, (g, n) => { // the far wall as a mirror would show it, a little out of focus
    g.filter = 'blur(3px)'; let v = g.createLinearGradient(0, 0, 0, n); v.addColorStop(0, '#d9d8d0'); v.addColorStop(0.2, '#e4e3dc'); v.addColorStop(1, '#b9bcbc'); g.fillStyle = v; g.fillRect(-9, -9, n + 18, n + 18); g.fillStyle = '#2c4a7a'; g.fillRect(-9, n * 0.5, n + 18, 12);
    g.fillStyle = '#566b86'; for (const [a, w] of [[18, 52], [92, 50], [170, 66]]) g.fillRect(a, n * 0.3, w, n); g.fillStyle = '#9aa3aa'; g.fillRect(-9, n * 0.28, n + 18, 5); g.fillStyle = '#fffaf0'; g.fillRect(60, 14, 54, 12); g.fillRect(160, 20, 40, 9);
  }), color: '#c2cbd0', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 }), cloth: new THREE.MeshStandardMaterial({ color: '#eef1f0', roughness: 0.9, side: THREE.DoubleSide }), lamp: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4e0', emissiveIntensity: 1.6 }),
  frost: new THREE.MeshStandardMaterial({ color: '#dfe9ee', transparent: true, opacity: 0.72, roughness: 0.7, depthWrite: false, side: THREE.DoubleSide }), sign: mat('#f2c81e', { roughness: 0.5 }), wood: mat('#c9b48c', { roughness: 0.6 }),
});

// a curved part, written into the batch with its own smooth normals
const v3 = new THREE.Vector3(), n3 = new THREE.Vector3(), M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3(), Q = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0);
export function put(T, mt, geo, x, y, z, turn = 0, sx = 1, sy = 1, sz = 1) {
  M4.compose(new THREE.Vector3(x, y + T.dy, z), Q.setFromAxisAngle(UPV, turn), new THREE.Vector3(sx, sy, sz)); N3.getNormalMatrix(M4);
  const g = geo.index ? (geo.flat_ ||= geo.toNonIndexed()) : geo, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, k = T.bucket(mt, x, z);
  for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(M4); n3.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); k.p.push(v3.x, v3.y, v3.z); k.n.push(n3.x, n3.y, n3.z); k.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); }
  T.tris += p.count / 3;
}
const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
let G_ = null;
const geo = () => (G_ ||= {
  bowl: lathe([[0.115, 0], [0.12, 0.02], [0.1, 0.1], [0.115, 0.2], [0.175, 0.32], [0.188, 0.38], [0.18, 0.395], [0.15, 0.39], [0.125, 0.3], [0.06, 0.22], [0.001, 0.21]].map(([r, y]) => [r, y])), seat: new THREE.TorusGeometry(0.155, 0.028, 8, 20).rotateX(Math.PI / 2),
  basin: lathe([[0.215, 0], [0.2, -0.03], [0.17, -0.1], [0.1, -0.145], [0.025, -0.15], [0.001, -0.15]], 22), rim: new THREE.TorusGeometry(0.215, 0.007, 6, 24).rotateX(Math.PI / 2),
  tube: new THREE.CylinderGeometry(1, 1, 1, 10), spout: new THREE.TorusGeometry(0.055, 0.011, 8, 10, Math.PI).rotateY(Math.PI / 2), disc: new THREE.CylinderGeometry(1, 1, 1, 16), roll: new THREE.CylinderGeometry(0.055, 0.055, 0.1, 14).rotateZ(Math.PI / 2), head: new THREE.CylinderGeometry(0.03, 0.055, 0.05, 14),
});
// a round bar between two points
const bar = (T, mt, a, b, r = 0.014) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), g = geo().tube.clone(); g.scale(r, L, r); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize())); put(T, mt, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
// everything below stands with its back to a wall and looks along (fx, fz): `at(side, out)` in its own directions
const facing = (x, z, turn) => { const c = Math.cos(turn), s = Math.sin(turn); return (a, d) => [x + a * c + d * s, z - a * s + d * c]; }; // turn 0 looks to +z

export function toilet(T, x, y, z, turn) {
  const m = wash(), g = geo(), at = facing(x, z, turn), P = (a, h, d) => { const q = at(a, d); return [q[0], y + h, q[1]]; }, b = at(0, 0.4);
  put(T, m.china, g.bowl, b[0], y, b[1], turn, 1, 1, 1.32); put(T, m.seat, g.seat, b[0], y + 0.41, b[1], turn, 1, 0.7, 1.32);
  { const q = at(0, 0.1); const s = new THREE.BoxGeometry(0.26, 0.26, 0.2); put(T, m.china, s, q[0], y + 0.265, q[1], turn); }
  bar(T, m.chrome, P(0, 0.39, 0.12), P(0, 0.86, 0.12), 0.017); bar(T, m.chrome, P(0, 0.72, 0), P(0, 0.72, 0.12), 0.02); { const q = at(0, 0.12); put(T, m.chrome, g.disc, q[0], y + 0.88, q[1], 0, 0.034, 0.09, 0.034); } bar(T, m.chrome, P(0, 0.82, 0.14), P(0.03, 0.8, 0.24), 0.008);
}
export const roll = (T, x, y, z, along) => { const m = wash(), g = geo(); for (const d of [-0.075, 0.075]) { const q = along ? [x, z + d] : [x + d, z]; put(T, m.paper, g.roll, q[0], y, q[1], along ? Math.PI / 2 : 0); put(T, m.dark, g.roll, q[0], y, q[1], along ? Math.PI / 2 : 0, 1.02, 0.3, 0.3); } };
export function shower(T, x, y, z, turn) { // valve, riser, head
  const m = wash(), g = geo(), at = facing(x, z, turn), P = (a, h, d) => { const q = at(a, d); return [q[0], y + h, q[1]]; };
  bar(T, m.chrome, P(0, 2.02, 0), P(0, 2.06, 0.13), 0.012); { const q = at(0, 0.15); put(T, m.chrome, g.head, q[0], y + 2.02, q[1]); }
  bar(T, m.chrome, P(0, 1.1, 0), P(0, 1.1, 0.02), 0.075); bar(T, m.chrome, P(0, 1.1, 0.02), P(0, 1.1, 0.07), 0.022); bar(T, m.chrome, P(0, 1.1, 0.06), P(0.07, 1.06, 0.06), 0.009);
}
// a stone top with round basins, taps, soap, a long mirror and the light above it. Width along `side`, from -w/2 to w/2
export function basins(T, x, y, z, turn, w, spots, deep = 0.55) {
  const m = wash(), g = geo(), at = facing(x, z, turn), P = (a, h, d) => { const q = at(a, d); return [q[0], y + h, q[1]]; };
  const shape = new THREE.Shape(); shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2, -deep); shape.lineTo(-w / 2, -deep); shape.closePath();
  for (const s of spots) { const h = new THREE.Path(); h.absellipse(s, -deep * 0.55, 0.212, 0.17, 0, Math.PI * 2, true); shape.holes.push(h); }
  put(T, m.top, new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: false, curveSegments: 16 }).rotateX(-Math.PI / 2), x, y + 0.83, z, turn);
  const slab = (mt, a0, a1, h0, h1, d0, d1) => { const q = at((a0 + a1) / 2, (d0 + d1) / 2); put(T, mt, new THREE.BoxGeometry(a1 - a0, h1 - h0, d1 - d0), q[0], y + (h0 + h1) / 2, q[1], turn); };
  slab(m.top, -w / 2, w / 2, 0.73, 0.83, deep - 0.02, deep); slab(m.top, -w / 2, w / 2, 0.865, 0.965, 0, 0.02);
  for (const s of spots) {
    const c = at(s, deep * 0.55), b = at(s, 0.07); put(T, m.china, g.basin, c[0], y + 0.845, c[1], turn, 1, 1, 0.8); put(T, m.china, g.rim, c[0], y + 0.866, c[1], turn, 1, 1, 0.8); put(T, m.chrome, g.disc, c[0], y + 0.698, c[1], 0, 0.022, 0.006, 0.022);
    bar(T, m.chrome, P(s, 0.865, 0.07), P(s, 1.0, 0.07), 0.014); { const q = at(s, 0.125); put(T, m.chrome, g.spout, q[0], y + 1.0, q[1], turn); } bar(T, m.chrome, P(s, 1.0, 0.18), P(s, 0.965, 0.18), 0.011); bar(T, m.chrome, P(s + 0.02, 0.93, 0.07), P(s + 0.075, 0.955, 0.07), 0.007); void b;
    bar(T, m.chrome, P(s, 0.69, deep * 0.55), P(s, 0.52, deep * 0.55), 0.018); bar(T, m.chrome, P(s, 0.52, deep * 0.55), P(s, 0.52, 0), 0.018);
  }
  for (let i = 1; i < spots.length; i++) { const s = (spots[i] + spots[i - 1]) / 2; bar(T, m.chrome, P(s, 0.865, 0.09), P(s, 0.99, 0.09), 0.024); bar(T, m.chrome, P(s, 0.99, 0.09), P(s, 1.0, 0.16), 0.008); }
  slab(m.steel, -w / 2 + 0.02, w / 2 - 0.02, 1.03, 2.02, 0.002, 0.014); slab(m.mirror, -w / 2 + 0.04, w / 2 - 0.04, 1.05, 2.0, 0.012, 0.02); slab(m.steel, -w / 2 + 0.15, w / 2 - 0.15, 2.1, 2.16, 0, 0.07); slab(m.lamp, -w / 2 + 0.17, w / 2 - 0.17, 2.075, 2.1, 0.01, 0.09);
}
// a curtain gathered to one end of its rail
function curtain(T, a, b, y, top, part) {
  const m = wash(), L = Math.hypot(b[0] - a[0], b[1] - a[1]), rx = (b[0] - a[0]) / L, rz = (b[1] - a[1]) / L, n = 26; bar(T, m.chrome, [a[0], top, a[1]], [b[0], top, b[1]], 0.013);
  const at = (i) => { const u = (L * part * i) / n, w = Math.sin(i * 1.35) * 0.035; return [a[0] + rx * u - rz * w, a[1] + rz * u + rx * w]; };
  for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); T.poly(m.cloth, [[p[0], y, p[1]], [q[0], y, q[1]], [q[0], top - 0.04, q[1]], [p[0], top - 0.04, p[1]]]); }
}

// ---------------------------------------------------------------- Craven House F
// x runs along the building, z towards the window. `z` turns the plan's depth into the game's (the corridor is wider there)
const ROOMS = {
  1: { region: [-226.66, 216.56, -220.17, 220.2], stalls: { front: 218.6, back: 220.14, walls: [-221.7], ends: [-220.19, -222.63], doors: [[-221.6, -220.78, -1], [-222.45, -221.85, -1]], toilets: [[-220.75, true], [-222.2, false]] },
    sinks: { from: -226.62, to: -224.45, back: 216.79, at: [-226.05, -225.36, -224.67] }, bin: [-224.4, -223.86], bench: [-223.3, -222.3, 216.73],
    showers: [{ r: [-225.58, 218.55, -224.68, 219.42], open: 'e', head: ['s', -225.13], seat: true }, { r: [-226.62, 218.42, -225.8, 220.2], open: 's', head: ['w', 219.2] }], pads: [[-223.23, 219.6]], window: [-223.22, -222.18, 220.6] },
  2: { region: [-226.7, 216.5, -220.18, 220.17], stalls: { front: 218.63, back: 220.13, walls: [-223.3, -224.24, -225.18], ends: [null, -226.69], doors: [[-224.05, -223.48, -1], [-224.98, -224.42, -1], [-226.1, -225.28, -1]], toilets: [[-223.76, false], [-224.7, false], [-226.0, true]] },
    sinks: { from: -226.66, to: -224.47, back: 216.73, at: [-226.1, -225.37, -224.65] }, bin: [-224.42, -223.7],
    showers: [{ r: [-221.1, 216.68, -220.2, 217.52], open: 'w', head: ['e', 217.1], cell: -222.02 }, { r: [-221.1, 217.62, -220.2, 218.52], open: 'w', head: ['e', 218.07], cell: -222.02 }, { r: [-221.1, 219.26, -220.2, 220.13], open: 'w', head: ['n', -220.65], seat: true }],
    screen: [-223.3, -220.2, 218.63, [-223.1, -222.25]], window: [-223.22, -222.18, 220.6] },
};
const inside = (r, x, z, e = 0) => x > r[0] - e && x < r[2] + e && z > r[1] - e && z < r[3] + e;
// thin lines of the plan are the partitions between the stalls: they are made here, not as walls up to the ceiling
export const isPartition = (f, w, zOut) => { const r = ROOMS[f]?.region; return !!r && Math.min(w[2] - w[0], w[3] - w[1]) < 0.105 && w[0] > r[0] && w[2] < r[2] + 0.02 && w[1] > zOut(r[1] + 0.15) && w[3] < r[3] + 0.03; };
export const inWashroom = (f, x, z, zOut) => { const r = ROOMS[f]?.region; return !!r && x > r[0] && x < r[2] && z > zOut(r[1]) && z < r[3]; };

export function restrooms(B, T, floors, ceil, walls, zOut) {
  const m = wash();
  for (const f of [1, 2]) {
    const R = ROOMS[f], y = floors[f], Z = zOut, r = [R.region[0], Z(R.region[1]), R.region[2], Z(R.region[3])], W = walls[f];
    const solid = (mt, x0, h0, z0, x1, h1, z1, block = true) => { T.box(mt, Math.min(x0, x1), y + h0, Math.min(z0, z1), Math.max(x0, x1), y + h1, Math.max(z0, z1)); if (block) B.block(Math.min(x0, x1), y + h0, Math.min(z0, z1), Math.max(x0, x1), y + h1, Math.max(z0, z1), false, 'tile'); };
    // the floor: small mosaic tiles, everywhere that is not wall
    T.poly(m.floor, [[r[0], y + 0.008, r[3]], [r[2], y + 0.008, r[3]], [r[2], y + 0.008, r[1]], [r[0], y + 0.008, r[1]]], [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]].map(([a, b]) => [a * 1.25, b * 1.25]));
    B.zone(r[0], r[1], r[2], r[3], 'tile', y - 0.4, y + 2.6);
    // wall tiles on every face of a wall that looks into the room, with a blue band at chest height
    const tiled = (mt, a, b, h0, h1, e = 0.007) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * e, nz = (b[0] - a[0]) / L * e, s = 1.25, u0 = (a[0] + a[1]) * s, u1 = u0 + L * s; T.poly(mt, [[a[0] + nx, y + h0, a[1] + nz], [b[0] + nx, y + h0, b[1] + nz], [b[0] + nx, y + h1, b[1] + nz], [a[0] + nx, y + h1, a[1] + nz]], [[u0, h0 * s], [u1, h0 * s], [u1, h1 * s], [u0, h1 * s]]); };
    const free = (x, z) => inside(r, x, z) && !W.some((w) => inside(w, x, z));
    for (const w of W) if (w[2] > r[0] - 0.3 && w[0] < r[2] + 0.3 && w[3] > r[1] - 0.3 && w[1] < r[3] + 0.3) for (const [a, b] of [[[w[0], w[3]], [w[2], w[3]]], [[w[2], w[3]], [w[2], w[1]]], [[w[2], w[1]], [w[0], w[1]]], [[w[0], w[1]], [w[0], w[3]]]]) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.05)), dx = (b[0] - a[0]) / n, dz = (b[1] - a[1]) / n, nx = -dz * n / L * 0.03, nz = dx * n / L * 0.03; let from = -1;
      for (let i = 0; i <= n; i++) { const ok = i < n && free(a[0] + dx * (i + 0.5) + nx, a[1] + dz * (i + 0.5) + nz); if (ok && from < 0) from = i; if (!ok && from >= 0) { const p = [a[0] + dx * from, a[1] + dz * from], q = [a[0] + dx * i, a[1] + dz * i]; tiled(m.wall, p, q, 0, 1.4); tiled(m.band, p, q, 1.4, 1.5); tiled(m.wall, p, q, 1.5, ceil); from = -1; } }
    }
    // toilets, and the stalls round them: blue panels on steel feet, doors ajar
    const S = R.stalls, zf = Z(S.front), panel = (x0, z0, x1, z1) => { solid(m.stall, x0, 0.28, z0, x1, 2.02, z1); };
    for (const x of S.walls) { panel(x - 0.014, zf, x + 0.014, S.back); solid(m.steel, x - 0.02, 0, zf - 0.012, x + 0.02, 2.08, zf + 0.03); }
    const posts = [S.ends[0] ?? S.walls[0], S.ends[1]], shut = [...S.doors].sort((a, b) => a[0] - b[0]); let x = Math.min(...posts); const xe = Math.max(...posts);
    for (const [a, b] of [...shut, [xe, xe]]) { if (a - x > 0.03) { panel(x, zf - 0.012, a, zf + 0.012); for (const e of [x + 0.03, a - 0.03]) solid(m.steel, e - 0.018, 0, zf - 0.016, e + 0.018, 0.3, zf + 0.016, false); } x = b; }
    T.box(m.steel, Math.min(...posts), y + 2.02, zf - 0.02, xe, y + 2.07, zf + 0.02);
    const leaf = (hx, w, dir, turn, zz = zf) => { const g = new THREE.BoxGeometry(w, 1.72, 0.022); g.translate(dir * w / 2, 0, 0); put(T, m.stall, g, hx, y + 1.15, zz, turn); const q = [hx + Math.cos(turn) * dir * (w - 0.07), zz - Math.sin(turn) * dir * (w - 0.07)]; put(T, m.chrome, geo().disc, q[0], y + 1.05, q[1], 0, 0.03, 0.05, 0.03); };
    S.doors.forEach(([a, b], i) => leaf(b, b - a - 0.015, -1, 1.12 + (i % 3) * 0.16));
    for (const [tx, big] of S.toilets) {
      toilet(T, tx, y, S.back - 0.005, Math.PI); B.block(tx - 0.2, y, S.back - 0.72, tx + 0.2, y + 0.42, S.back, false, 'tile');
      const side = [...S.walls, ...posts].filter((v) => v < tx).sort((a, b) => b - a)[0], other = [...S.walls, ...posts].filter((v) => v > tx).sort((a, b) => a - b)[0], near = tx - side < other - tx ? [side, 1] : [other, -1], wx = near[0] + near[1] * (S.walls.includes(near[0]) ? 0.016 : 0.012);
      solid(m.steel, wx, 0.62, S.back - 0.98, wx + near[1] * 0.1, 0.78, S.back - 0.68, false); roll(T, wx + near[1] * 0.07, y + 0.6, S.back - 0.83, true);
      if (big) { const g0 = near[0] + near[1] * 0.07; bar(T, m.chrome, [g0, y + 0.88, S.back - 0.3], [g0, y + 0.88, S.back - 1.3], 0.017); for (const d of [0.3, 1.3]) bar(T, m.chrome, [g0, y + 0.88, S.back - d], [near[0], y + 0.88, S.back - d], 0.017); bar(T, m.chrome, [tx - 0.4, y + 0.98, S.back - 0.07], [tx + 0.4, y + 0.98, S.back - 0.07], 0.017); for (const d of [-0.4, 0.4]) bar(T, m.chrome, [tx + d, y + 0.98, S.back - 0.07], [tx + d, y + 0.98, S.back], 0.017); }
      else { const h = other - 0.03; bar(T, m.chrome, [h, y + 1.6, zf + 0.5], [h - 0.06, y + 1.62, zf + 0.5], 0.009); }
    }
    // the way into the wide shower goes through a changing area of its own
    if (R.screen) { const [a, b, z0, [d0, d1]] = R.screen, zz = Z(z0); panel(a, zz - 0.012, d0, zz + 0.012); panel(d1, zz - 0.012, b, zz + 0.012); T.box(m.steel, a, y + 2.02, zz - 0.02, b, y + 2.07, zz + 0.02); leaf(d0, d1 - d0 - 0.015, 1, -1.25, zz); }
    // showers: tiled up to the ceiling, a sill to step over, a curtain
    for (const s of R.showers) {
      const [x0, q0, x1, q1] = [s.r[0], Z(s.r[1]), s.r[2], Z(s.r[3])]; const e = 0.012;
      T.poly(m.shower, [[x0, y + 0.02, q1], [x1, y + 0.02, q1], [x1, y + 0.02, q0], [x0, y + 0.02, q0]], [[x0, q1], [x1, q1], [x1, q0], [x0, q0]].map(([a, b]) => [a * 1.8, b * 1.8])); put(T, m.steel, geo().disc, (x0 + x1) / 2, y + 0.024, (q0 + q1) / 2, 0, 0.06, 0.008, 0.06);
      const side = { s: [[x0, q0], [x1, q0]], n: [[x1, q1], [x0, q1]], e: [[x1, q0], [x1, q1]], w: [[x0, q1], [x0, q0]] };
      for (const k of 'snew') if (k !== s.open) tiled(m.shower, ...side[k], 0, ceil, e);
      const o = side[s.open], low = s.seat ? 0.012 : 0.06; if (s.open === 's') solid(m.top, x0, 0, q0 - 0.05, x1, low, q0 + 0.05); else { const c = s.open === 'e' ? x1 : x0; solid(m.top, c - 0.05, 0, q0, c + 0.05, low, q1); }
      curtain(T, o[0], o[1], y + 0.12, y + 2.05, 0.3);
      const [w, p] = s.head; if (w === 'e') shower(T, x1 - e, y, Z(p), -Math.PI / 2); else if (w === 'w') shower(T, x0 + e, y, Z(p), Math.PI / 2); else shower(T, p, y, w === 'n' ? q1 - e : q0 + e, w === 'n' ? Math.PI : 0);
      { const c = w === 'w' ? x0 + 0.03 : x1 - 0.03, d = w === 'w' ? 1 : -1; solid(m.chrome, c, 1.28, q1 - 0.3, c + d * 0.09, 1.295, q1 - 0.08, false); for (const [i, t] of [m.sign, m.stall].entries()) { const h = 0.16 - i * 0.03; put(T, t, geo().disc, c + d * 0.045, y + 1.295 + h / 2, q1 - 0.24 + i * 0.1, 0, 0.026, h, 0.026); } }
      if (s.seat) { const back = s.open === 'w' ? x1 : x0, d = s.open === 'w' ? -1 : 1; solid(m.wood, back, 0.44, q0 + 0.08, back + d * 0.36, 0.47, q0 + 0.5); bar(T, m.chrome, [back + d * 0.07, y + 0.86, q0 + 0.1], [back + d * 0.07, y + 0.86, q1 - 0.1], 0.017); for (const v of [q0 + 0.1, q1 - 0.1]) bar(T, m.chrome, [back, y + 0.86, v], [back + d * 0.07, y + 0.86, v], 0.017); }
      if (s.cell !== undefined) { // the dry half in front of the curtain: tiled side wall, bench and hooks, and its own door
        const c = s.cell; for (const zz of s === R.showers[0] ? [Z(217.585)] : []) { solid(m.shower, c, 0, zz - 0.045, x1, 2.1, zz + 0.045); solid(m.top, c, 2.1, zz - 0.05, x1, 2.13, zz + 0.05, false); for (const [d, k] of [[-0.052, -1], [0.052, 1]]) tiled(m.shower, k < 0 ? [x1, zz + d] : [c, zz + d], k < 0 ? [c, zz + d] : [x1, zz + d], 0, 2.1, 0.001); }
        for (const h of [q0 + 0.2, q0 + 0.34]) bar(T, m.chrome, [x0 - 0.45 + h - q0, y + 1.65, q1 - 0.01], [x0 - 0.45 + h - q0, y + 1.68, q1 - 0.07], 0.009);
        { const w = q1 - q0 - 0.04, g = new THREE.BoxGeometry(w, 1.72, 0.022); g.translate(w / 2, 0, 0); put(T, m.stall, g, c, y + 1.15, q1 - 0.02, Math.PI - 0.35 - (q0 % 1) * 0.2); }
      }
    }
    if (f === 2) solid(m.shower, -222.06, 0, Z(218.52) + 0.005, -220.2, 2.1, Z(218.63) - 0.013);
    // basins, and the steel cabinet for paper towels and rubbish beside them
    const k = R.sinks, cx = (k.from + k.to) / 2; basins(T, cx, y, Z(k.back) + 0.008, 0, k.to - k.from, k.at.map((v) => v - cx)); B.block(k.from, y + 0.7, Z(k.back), k.to, y + 0.9, Z(k.back) + 0.55, false, 'tile');
    { const [a, b] = R.bin, z0 = Z(k.back), z1 = z0 + 0.42; solid(m.steel, a, 0, z0, b, 1.95, z1); T.box(m.dark, a + 0.08, y + 1.32, z1, b - 0.08, y + 1.36, z1 + 0.004); T.box(m.paper, a + 0.12, y + 1.24, z1, b - 0.12, y + 1.33, z1 + 0.012); T.box(m.dark, a + 0.08, y + 0.78, z1, b - 0.08, y + 0.98, z1 + 0.004); T.box(m.chrome, a + 0.03, y + 0.1, z1, b - 0.03, y + 0.115, z1 + 0.006); T.box(m.chrome, a + 0.03, y + 1.12, z1, b - 0.03, y + 1.13, z1 + 0.006); }
    if (R.bench) { const [a, b, z0] = R.bench, zz = Z(z0); solid(m.wood, a, 0.44, zz, b, 0.48, zz + 0.3); for (const v of [a + 0.12, b - 0.12]) solid(m.steel, v - 0.02, 0, zz + 0.04, v + 0.02, 0.44, zz + 0.26, false); }
    // frosted glass in the window, lamps in the ceiling, a drain, and the yellow sign after mopping
    { const [a, b, zz] = R.window; T.poly(m.frost, [[b, y + 0.7, zz], [a, y + 0.7, zz], [a, y + 2.5, zz], [b, y + 2.5, zz]]); }
    for (const [lx, lz] of [[-225.4, Z(217.9)], [-222.7, Z(217.9)], [-222.7, 219.5]]) { T.box(m.steel, lx - 0.33, y + ceil - 0.05, lz - 0.33, lx + 0.33, y + ceil - 0.005, lz + 0.33); T.poly(m.lamp, [[lx - 0.3, y + ceil - 0.052, lz - 0.3], [lx + 0.3, y + ceil - 0.052, lz - 0.3], [lx + 0.3, y + ceil - 0.052, lz + 0.3], [lx - 0.3, y + ceil - 0.052, lz + 0.3]]); const l = new THREE.PointLight('#fff1dc', 2.2, 6, 1.6); l.position.set(lx, y + ceil - 0.4, lz); B.scene.add(l); }
    put(T, m.steel, geo().disc, -224.2, y + 0.011, Z(218.1), 0, 0.075, 0.006, 0.075);
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.28, 0.6, 0.012); g.rotateX(s * 0.22); put(T, m.sign, g, -224.0, y + 0.3, Z(218.25) + s * 0.07, 0.5); }
  }
}
