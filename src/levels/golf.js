// "Frosty Links": the golf simulator in the Sky Lobby, five holes of mini golf in the snow that pay out health
// potions. The course is a little scene of its own, drawn onto the simulator's screen. Fergs putts with a candy
// cane on the mat in front of it. A hole made in par is worth a potion, a hole in one two, once each per visit.
import * as THREE from 'three';
import { mat, glow, makePresent, makeSleigh } from '../models.js';
import { input } from '../input.js';
import { touch } from '../touch.js';
import { audio } from '../audio.js';
import { ui } from '../ui.js';

const R = 0.075, CUP = 0.17, STEP = 1 / 240, MAX_STROKES = 8, W = 1280, H = 708;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
export const GOLF_CONTROLS = [['A D', 'Aim'], ['Mouse', 'Aim'], ['Space', 'Hold for power, let go to putt'], ['E', 'Stop playing']];

// Seen from the tee the course runs towards -z. outline: its edge; blocks: walls inside it; posts: round things [x, z, r]
const HOLES = [
  { name: 'Special Delivery', par: 2, outline: rect(-1.2, 1, 1.2, -8.6), cup: [0, -7.4], blocks: [rect(-0.5, -3.6, 0.5, -4.6)], build: 'gift' },
  { name: 'Snowman Corner', par: 3, outline: [[-1.1, 1], [-1.1, -6], [0.3, -7.4], [6.5, -7.4], [6.5, -5.2], [1.1, -5.2], [1.1, 1]], cup: [5.5, -6.2], posts: [[3.3, -7.0, 0.27]] },
  { name: 'The Windmill', par: 4, outline: rect(-1.5, 1, 1.5, -11), cup: [0.75, -9.8], blocks: [rect(-1.5, -5, -0.45, -6.2), rect(0.45, -5, 1.5, -6.2)], build: 'mill',
    gate: (t) => { const a = ((t * 0.9) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2); return Math.min(a, Math.PI / 2 - a) < 0.27 ? [[-0.45, -4.86], [0.45, -4.86], 0] : null; } },
  { name: 'Frozen Pond', par: 3, outline: rect(-2.4, 1, 2.4, -12), cup: [-1.2, -10.7], ice: [0, -5.6, 2.1, 2.7], posts: [[0, -3.4, 0.27], [-1.15, -5.6, 0.27], [1.2, -5.9, 0.27], [-0.2, -8.2, 0.27]] },
  { name: 'Sleigh Crossing', par: 4, outline: rect(-1.5, 1, 1.5, -13), cup: [0, -12], height: (z) => 0.45 * smoothstep(-z, 2.6, 4.6), blocks: [rect(-1.05, -10.4, -0.45, -11), rect(0.45, -10.4, 1.05, -11)], build: 'sleigh',
    gate: (t) => { const x = Math.sin(t * 1.1) * 1.0; return [[x - 0.55, -7.5], [x + 0.55, -7.5], Math.cos(t * 1.1) * 1.1]; } },
];

// ------------------------------------------------------------------ the ball
// Moves ball b = {x, z, vx, vz} on for one step at time t. Returns 'in' when it drops, 'wall' for a knock, else null
function step(hole, b, t) {
  let hit = null;
  const on = hole.ice && ((b.x - hole.ice[0]) / hole.ice[2]) ** 2 + ((b.z - hole.ice[1]) / hole.ice[3]) ** 2 < 1;
  const v = Math.hypot(b.vx, b.vz), slow = on ? 0.18 + 0.05 * v : 1.1 + 0.35 * v;
  if (hole.height) b.vz -= 7 * (hole.height(b.z + 0.01) - hole.height(b.z - 0.01)) / 0.02 * STEP;
  if (v > 0) { const k = Math.max(0, 1 - slow * STEP / v); b.vx *= k; b.vz *= k; }
  b.x += b.vx * STEP; b.z += b.vz * STEP;
  const knock = (px, pz, r, push = 0) => { // off a point on a wall, or off a post
    const dx = b.x - px, dz = b.z - pz, d = Math.hypot(dx, dz);
    if (d >= r || d < 1e-6) return;
    const nx = dx / d, nz = dz / d, vn = (b.vx - push) * nx + b.vz * nz;
    b.x = px + nx * r; b.z = pz + nz * r;
    if (vn < 0) { b.vx -= 1.75 * vn * nx; b.vz -= 1.75 * vn * nz; if (vn < -0.35) hit = 'wall'; }
  };
  const edge = (p, q, push) => { const ex = q[0] - p[0], ez = q[1] - p[1], k = clamp(((b.x - p[0]) * ex + (b.z - p[1]) * ez) / (ex * ex + ez * ez), 0, 1); knock(p[0] + ex * k, p[1] + ez * k, push === undefined ? R : R + 0.12, push); };
  for (const P of [hole.outline, ...(hole.blocks || [])]) P.forEach((p, i) => edge(p, P[(i + 1) % P.length]));
  for (const [x, z, r] of hole.posts || []) knock(x, z, r + R);
  const g = hole.gate?.(t); if (g) edge(g[0], g[1], g[2]);
  const cx = hole.cup[0] - b.x, cz = hole.cup[1] - b.z, d = Math.hypot(cx, cz);
  if (d < CUP) { // slow enough it drops, faster it is only pulled round the lip
    if (Math.hypot(b.vx, b.vz) < 3.4 && d < CUP * 0.75) return 'in';
    b.vx += cx / d * 9 * STEP; b.vz += cz / d * 9 * STEP;
  }
  return hit;
}

export class Golf {
  // screen: {x, y, z, w, h} its middle and size, facing +z; the mat lies in front of it, on floor height `floor`
  constructor(B, { screen, floor }) {
    Object.assign(this, { s: screen, floor, phase: 'idle', index: 0, time: 0, paid: HOLES.map(() => 0), tick: 0, scores: [] });
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(screen.w, screen.h), new THREE.MeshBasicMaterial({ map: this.rt.texture, color: '#c4c4c4' }));
    m.position.set(screen.x, screen.y, screen.z);
    this.room = new THREE.Group(); this.room.add(m); // what is in the lobby: the screen, and the ball on the mat
    this.puck = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), mat('#ffffff', { roughness: 0.3 })); this.puck.visible = false; this.room.add(this.puck);
    B.scene.add(this.room); B.animated.push(this.room);
    this.card = document.createElement('canvas'); this.card.width = W; this.card.height = H;
    this.tex = new THREE.CanvasTexture(this.card); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.over = new THREE.Scene(); this.over.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false })));
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
    this.cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 200);
    const near = (l) => Math.abs(l.pos.y - floor) < 1 && Math.abs(l.pos.x - screen.x) < 1.9 && l.pos.z > screen.z && l.pos.z < screen.z + 4.4;
    B.interactables.push({ prompt: (l) => (near(l) && !l.anyChasing && !l.anySearching ? 'Press <kbd>E</kbd> to play mini golf' : null), act: (l) => this.start(l) });
  }

  // ---------------------------------------------------------------- the course
  build(i) {
    const hole = this.hole = HOLES[i]; this.index = i;
    this.scene?.traverse((o) => { if (o.isMesh && o.userData.own) o.geometry.dispose(); });
    const S = this.scene = new THREE.Scene(), y = (z) => hole.height?.(z) ?? 0;
    S.background = new THREE.Color('#7fb4e6'); S.fog = new THREE.Fog('#c3dcf2', 18, 90);
    S.add(new THREE.HemisphereLight('#dcecff', '#a9b4c6', 2.1));
    const sun = new THREE.DirectionalLight('#ffe9c8', 3.2); sun.position.set(-6, 9, 1); sun.target.position.set(1, 0, -6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 0.5, far: 40 }); sun.shadow.bias = -0.002; S.add(sun, sun.target);
    const add = (geo, m, x, yy, z, o = S) => { const k = new THREE.Mesh(geo, m); k.position.set(x, yy, z); k.castShadow = k.receiveShadow = true; k.userData.own = true; o.add(k); return k; };
    const snow = mat('#eef4fb', { roughness: 0.95 }), green = mat('#2f8f4a', { roughness: 0.95 }), red = mat('#d3222c', { roughness: 0.4 }), white = mat('#ffffff', { roughness: 0.4 }), wood = mat('#7a5236', { roughness: 0.9 });
    add(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), snow, 0, -0.05, -40);
    // the green
    if (hole.height) {
      const [a, , c] = hole.outline, g = new THREE.PlaneGeometry(c[0] - a[0], a[1] - c[1], 1, 90).rotateX(-Math.PI / 2), p = g.attributes.position, mz = (a[1] + c[1]) / 2;
      for (let k = 0; k < p.count; k++) p.setY(k, y(p.getZ(k) + mz)); g.computeVertexNormals(); add(g, green, 0, 0, mz).castShadow = false;
    } else add(new THREE.ShapeGeometry(new THREE.Shape(hole.outline.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), green, 0, 0, 0).castShadow = false;
    if (hole.ice) { const [x, z, a, b] = hole.ice; add(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(a, 1, b), new THREE.MeshPhysicalMaterial({ color: '#bfe4f5', roughness: 0.12, clearcoat: 1 }), x, 0.004, z).castShadow = false; }
    // candy cane kerbs, laid outside the line the ball bounces off
    const mid = hole.outline.reduce((s, [x, z]) => [s[0] + x / hole.outline.length, s[1] + z / hole.outline.length], [0, 0]);
    let area = 0; hole.outline.forEach(([x, z], k) => { const [a, b] = hole.outline[(k + 1) % hole.outline.length]; area += x * b - a * z; });
    hole.outline.forEach((p, k) => {
      const q = hole.outline[(k + 1) % hole.outline.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(2, Math.round(L / 0.42)), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, s = area > 0 ? 1 : -1;
      for (let j = 0; j < n; j++) { const c = (j + 0.5) / n * L, x = p[0] + ux * c + uz * 0.08 * s, z = p[1] + uz * c - ux * 0.08 * s; add(new THREE.BoxGeometry(L / n + 0.002, 0.24, 0.16), j % 2 ? red : white, x, y(z) + 0.06, z).rotation.y = Math.atan2(-uz, ux); }
      add(new THREE.SphereGeometry(0.15, 16, 12), red, p[0] + (p[0] - mid[0] > 0 ? 0.06 : -0.06), y(p[1]) + 0.17, p[1] + (p[1] - mid[1] > 0 ? 0.06 : -0.06));
    });
    // tee, cup and flag
    add(new THREE.BoxGeometry(0.7, 0.012, 0.5), mat('#245f38'), 0, 0, 0);
    const [cx, cz] = hole.cup, cy = y(cz);
    add(new THREE.RingGeometry(CUP, CUP + 0.035, 32).rotateX(-Math.PI / 2), white, cx, cy + 0.008, cz); add(new THREE.CircleGeometry(CUP, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#06120a' }), cx, cy + 0.007, cz);
    this.flag = new THREE.Group(); this.flag.position.set(cx, cy, cz); S.add(this.flag);
    add(new THREE.CylinderGeometry(0.014, 0.014, 1.5, 8), white, 0, 0.75, 0, this.flag); const f = new THREE.PlaneGeometry(0.5, 0.3, 10, 1); f.translate(0.25, 0, 0); this.cloth = add(f, mat('#d3222c', { side: THREE.DoubleSide }), 0, 1.33, 0, this.flag);
    // what stands in the way
    this.spin = this.sled = null;
    const man = (x, z, k = 1) => { const yy = y(z); add(new THREE.SphereGeometry(0.27 * k, 24, 16), white, x, yy + 0.2 * k, z); add(new THREE.SphereGeometry(0.19 * k, 20, 14), white, x, yy + 0.55 * k, z); add(new THREE.SphereGeometry(0.13 * k, 20, 14), white, x, yy + 0.81 * k, z); add(new THREE.ConeGeometry(0.03 * k, 0.16 * k, 8).rotateX(Math.PI / 2), mat('#f08020'), x, yy + 0.82 * k, z + 0.18 * k); for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.018 * k, 8, 6), mat('#101010'), x + s * 0.05 * k, yy + 0.86 * k, z + 0.115 * k); add(new THREE.TorusGeometry(0.13 * k, 0.035 * k, 8, 20).rotateX(Math.PI / 2), red, x, yy + 0.7 * k, z); add(new THREE.CylinderGeometry(0.09 * k, 0.09 * k, 0.15 * k, 16), mat('#17181c'), x, yy + 0.99 * k, z); add(new THREE.CylinderGeometry(0.15 * k, 0.15 * k, 0.02 * k, 16), mat('#17181c'), x, yy + 0.92 * k, z); };
    for (const [x, z] of hole.posts || []) man(x, z);
    const box = (x, z, w, h, d, m) => { add(new THREE.BoxGeometry(w, h, d), m, x, y(z) + h / 2, z); for (const [a, b] of [[w + 0.01, 0.14], [0.14, d + 0.01]]) add(new THREE.BoxGeometry(a, h + 0.012, b), mat('#ffd24a', { roughness: 0.35 }), x, y(z) + h / 2, z); const p = makePresent(0.3, 1); p.position.set(x, y(z) + h, z); S.add(p); };
    if (hole.build === 'gift') box(0, -4.1, 1, 0.7, 1, red);
    if (hole.build === 'mill') {
      const wall = mat('#f3e3cf', { roughness: 0.9 }); for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.05, 0.62, 1.2), wall, s * 0.975, 0.31, -5.6);
      add(new THREE.BoxGeometry(3.0, 0.18, 1.2), wood, 0, 0.7, -5.6); add(new THREE.CylinderGeometry(0.62, 0.85, 1.7, 8), wall, 0, 1.6, -5.65); add(new THREE.ConeGeometry(0.85, 0.8, 8), red, 0, 2.8, -5.65); add(new THREE.ConeGeometry(0.5, 0.42, 8), white, 0, 3.02, -5.65);
      add(new THREE.PlaneGeometry(0.26, 0.36), glow('#ffc870', 1.6), 0, 1.15, -4.86);
      this.spin = new THREE.Group(); this.spin.position.set(0, 1.75, -4.8); S.add(this.spin); add(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 16).rotateX(Math.PI / 2), wood, 0, 0, 0, this.spin);
      for (let k = 0; k < 4; k++) { const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; this.spin.add(arm); add(new THREE.BoxGeometry(0.06, 1.66, 0.04), wood, 0, -0.85, 0, arm); add(new THREE.BoxGeometry(0.34, 1.15, 0.025), k % 2 ? red : white, 0.14, -1.08, 0, arm); }
    }
    if (hole.build === 'sleigh') {
      for (const s of [-1, 1]) box(s * 0.75, -10.7, 0.6, 0.45, 0.6, s > 0 ? red : mat('#2a62b8', { roughness: 0.4 }));
      this.sled = new THREE.Group(); const sl = makeSleigh(1.1); sl.rotation.y = Math.PI / 2; this.sled.add(sl); this.sled.position.set(0, y(-7.5), -7.5); S.add(this.sled);
      add(new THREE.BoxGeometry(3, 0.006, 0.34), mat('#dfeaf5'), 0, y(-7.5) + 0.004, -7.5);
    }
    // woods and hills round it
    const inside = (x, z) => { let c = false; const P = hole.outline; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > z) !== (P[b][1] > z) && x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) c = !c; return c; };
    const clear = (x, z) => [-1.1, 0, 1.1].every((a) => [-1.1, 0, 1.1].every((b) => !inside(x + a, z + b))), rnd = (n) => { const s = Math.sin(n * 127.1 + i * 311.7) * 43758.5453; return s - Math.floor(s); };
    const needles = mat('#1f5a38', { roughness: 0.95 }), cones = [[0.75, 1.0, 0.85], [0.58, 0.85, 1.4], [0.38, 0.7, 1.9]].map(([r, h, yy]) => [new THREE.ConeGeometry(r, h, 9), new THREE.ConeGeometry(r * 0.72, h * 0.6, 9), yy, h]);
    for (let k = 0; k < 95; k++) {
      const x = (rnd(k) - 0.5) * 34 + 1, z = 1.5 - rnd(k + 200) * 34, s = 0.7 + rnd(k + 400) * 1.1; if (!clear(x, z) || (z > -1.5 && Math.abs(x) < 3)) continue;
      const t = new THREE.Group(); t.position.set(x, -0.05, z); t.scale.setScalar(s); S.add(t); add(new THREE.CylinderGeometry(0.1, 0.13, 0.5, 7), wood, 0, 0.25, 0, t);
      for (const [a, b, yy, h] of cones) { add(a, needles, 0, yy, 0, t); add(b, snow, 0, yy + h * 0.225, 0, t); }
    }
    for (let k = 0; k < 16; k++) { const a = -Math.PI * (k + 0.5) / 16, r = 62 + rnd(k + 9) * 14, h = 12 + rnd(k + 30) * 17; add(new THREE.ConeGeometry(h * 1.25, h, 6), mat('#8ea6c4', { flatShading: true }), Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r).rotation.y = k; add(new THREE.ConeGeometry(h * 0.52, h * 0.42, 6), mat('#f4f8ff', { flatShading: true }), Math.cos(a) * r, h * 0.8 - 1, Math.sin(a) * r).rotation.y = k; }
    for (const [x, z] of [[-2.7, -1.5], [2.6, -3.2]]) if (clear(x, z)) man(x, z, 1.4);
    // the ball, and the dotted line it is aimed along
    this.ball = add(new THREE.SphereGeometry(R, 24, 16), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 }), 0, 0, 0);
    this.dots = Array.from({ length: 12 }, () => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true })); d.userData.own = true; S.add(d); return d; });
    this.b = { x: 0, z: 0, vx: 0, vz: 0 }; this.strokes = 0; this.sink = 0; this.eye = null; this.aimAtCup(true); this.follow(1);
  }
  y(z) { return this.hole.height?.(z) ?? 0; }
  aimAtCup(tee) { const [x, z] = this.hole.cup; this.yaw = tee ? 0 : Math.atan2(-(x - this.b.x), -(z - this.b.z)); }

  // ---------------------------------------------------------------- playing
  start(lvl) {
    lvl.state = 'golf';
    this.lvl = lvl; this.fov = lvl.camera.fov; this.was = { gun: lvl.gun.visible, carry: lvl.carry.visible };
    lvl.vel.set(0, 0, 0); lvl.velY = 0;
    lvl.pos.set(this.s.x - 0.78, this.floor + 0.04, this.s.z + 0.85); lvl.yaw = Math.PI / 2;
    lvl.gun.visible = lvl.carry.visible = false;
    if (!this.club) { // a candy cane, held by its hook
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d3222c'; for (let k = -1; k < 3; k++) { g.beginPath(); g.moveTo(0, k * 32); g.lineTo(64, k * 32 + 32); g.lineTo(64, k * 32 + 48); g.lineTo(0, k * 32 + 16); g.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 1);
      const path = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -0.3, 0.12], [0, -0.52, 0.21], [0, -0.555, 0.24], [0.07, -0.565, 0.25], [0.12, -0.56, 0.25]].map((p) => new THREE.Vector3(...p)));
      this.club = new THREE.Group(); const m = new THREE.Mesh(new THREE.TubeGeometry(path, 40, 0.018, 10), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3 })); m.castShadow = true; this.club.add(m);
    }
    this.club.position.set(0, 0.56, 0.12); lvl.fergs.add(this.club);
    ui.setPrompt(null); ui.setAlert(0); ui.setSense(null); ui.setControls(GOLF_CONTROLS);
    audio.click();
    this.round();
  }
  round() { this.scores = []; this.build(0); this.enter('title', 2.2); }
  stop() {
    const { lvl } = this; if (!lvl) return;
    lvl.fergs.remove(this.club); lvl.gun.visible = this.was.gun; lvl.carry.visible = this.was.carry;
    lvl.camera.fov = this.fov; lvl.camera.updateProjectionMatrix(); lvl.camCur = null; lvl.camYaw = 0; lvl.yaw = Math.PI;
    for (const a of ['armL', 'armR']) if (lvl.fergs.userData.limbs[a]) lvl.fergs.userData.limbs[a].rotation.set(0, 0, 0);
    this.puck.visible = false; this.lvl = null; this.phase = 'idle'; lvl.state = 'play';
    this.build(this.index); this.draw();
  }
  // a new visit or a restart: everything is to be won again
  reset() { if (this.lvl) this.stop(); this.paid.fill(0); }
  enter(phase, wait = 0) { this.phase = phase; this.wait = wait; this.power = 0; this.charge = 0; this.armed = false; this.draw(); }

  // one frame of play, in place of the level's own controls
  play(dt) {
    const k = input;
    if (k.justPressed('KeyE') || k.justPressed('KeyQ')) { this.stop(); return; }
    const held = k.down('Space') || k.firing, press = held && this.armed; if (!held) this.armed = true;
    this.wait -= dt;
    if (this.phase === 'title' && (this.wait <= 0 || press)) this.enter('aim');
    else if (this.phase === 'aim') {
      const slow = k.down('ShiftLeft') || k.down('ShiftRight') ? 0.3 : 1, turn = -k.right;
      this.yaw += (turn * dt * 0.9 - k.mouseDX * 0.0018) * slow;
      if (press) { this.charge += dt; const c = (this.charge / 1.25) % 2; this.power = Math.max(0.04, c < 1 ? c : 2 - c); this.draw(); } else if (this.charge > 0) { this.shot = this.power; this.phase = 'swing'; this.wait = 0.16; }
    } else if (this.phase === 'swing' && this.wait <= 0) {
      const v = 0.5 + 7.5 * this.shot; this.b.vx = -Math.sin(this.yaw) * v; this.b.vz = -Math.cos(this.yaw) * v;
      this.strokes++; this.still = 0; this.rolled = 0; this.enter('roll'); audio.putt(this.shot);
    } else if (this.phase === 'roll') this.roll(dt);
    else if (this.phase === 'done' && (this.wait <= 0 || (press && this.wait < 1.6))) {
      if (this.index + 1 < HOLES.length) { this.build(this.index + 1); this.enter('title', 1.8); } else this.enter('card');
    } else if (this.phase === 'card' && press) this.round();
    if (this.lvl) this.pose(dt);
  }
  roll(dt) {
    const b = this.b; this.rolled += dt;
    for (let n = Math.round(dt / STEP), i = 0; i < n; i++) {
      const r = step(this.hole, b, this.time + i * STEP);
      if (r === 'in') { this.finish(true); return; }
      if (r === 'wall' && this.time - (this.knockT || 0) > 0.06) { this.knockT = this.time; audio.knock(Math.min(1, Math.hypot(b.vx, b.vz) / 5)); }
    }
    this.still = Math.hypot(b.vx, b.vz) < 0.05 ? this.still + dt : 0;
    if (this.still < 0.25 && this.rolled < 14) return;
    b.vx = b.vz = 0;
    if (this.strokes >= MAX_STROKES) this.finish(false); else { this.aimAtCup(false); this.enter('aim'); }
  }
  finish(holed) {
    const { index: i, strokes, hole } = this, due = !holed ? 0 : strokes === 1 ? 2 : strokes <= hole.par ? 1 : 0, won = this.won = Math.max(0, due - this.paid[i]);
    this.paid[i] += won; this.holed = holed; this.scores.push(holed ? strokes : null);
    if (holed) audio.holed(strokes <= hole.par); else audio.noJolly();
    for (let k = 0; k < won; k++) { this.lvl.game.potions++; audio.potion(); }
    if (won) this.lvl.drink(); // straight away if he needs one
    ui.setStats(this.lvl.game);
    this.enter('done', 3);
  }

  // Fergs on the mat: he looks along the line, draws the club back and swings
  pose(dt) {
    const { lvl, s } = this, F = lvl.fergs, L = F.userData.limbs, back = this.phase === 'aim' ? -0.25 - this.power * 0.9 : this.phase === 'swing' ? lerp(0.5, -0.25 - this.shot * 0.9, clamp(this.wait / 0.16, 0, 1)) : this.phase === 'roll' && this.rolled < 0.5 ? 0.7 : 0;
    this.sw = this.phase === 'swing' ? back : (this.sw || 0) + (back - (this.sw || 0)) * Math.min(1, dt * 9);
    const joy = this.phase === 'done' && this.holed ? Math.abs(Math.sin(this.time * 9)) * 0.16 : 0;
    lvl.yaw = Math.PI / 2; F.visible = true; F.scale.set(1, 1, 1); F.rotation.set(0, lvl.yaw, 0); F.position.copy(lvl.pos); F.position.y += joy;
    this.club.rotation.set(0, 0, 0); this.club.rotation.z = this.sw; // he stands side-on, so the swing is sideways for him
    for (const [a, side] of [['armL', 1], ['armR', -1]]) if (L[a]) { L[a].rotation.x = joy ? -2.6 : -0.75; L[a].rotation.z = joy ? 0 : -side * 0.35 + this.sw * 0.3; }
    for (const a of ['legL', 'legR']) if (L[a]) L[a].rotation.x = 0;
    const fly = this.phase === 'roll' ? this.rolled / 0.22 : 0; // the ball leaves the mat and goes into the screen
    this.puck.visible = ['title', 'aim', 'swing'].includes(this.phase) || (this.phase === 'roll' && fly < 1);
    this.puck.position.set(s.x - 0.40, this.floor + 0.09 + fly * 0.35, s.z + 0.73 - fly * 0.7);
  }
  // the room's camera: far enough back that the whole screen fits
  view(cam) {
    const d = 3.45, tall = this.s.h / 0.84, wide = this.s.w / 0.93 / cam.aspect;
    cam.fov = clamp(2 * Math.atan(Math.max(tall, wide) / 2 / d) * 180 / Math.PI, 20, 95); cam.updateProjectionMatrix();
    cam.position.set(this.s.x, this.s.y + 0.02, this.s.z + d); cam.lookAt(this.s.x, this.s.y - 0.03, this.s.z);
  }
  // the camera on the course
  follow(k) {
    const { b, hole, cam } = this, roll = this.phase === 'roll' || this.phase === 'done', idle = this.phase === 'idle';
    const a = idle ? Math.sin(this.time * 0.25) * 0.35 : this.yaw, back = idle ? 3.4 : 2.1, high = idle ? 2.1 : 1.25, fx = -Math.sin(a), fz = -Math.cos(a);
    const e = new THREE.Vector3(b.x - fx * back, this.y(b.z) + high, b.z - fz * back), l = new THREE.Vector3(b.x + fx * 2.2, this.y(b.z + fz * 2) + 0.1, b.z + fz * 2.2);
    if (roll) { const c = new THREE.Vector3(hole.cup[0], this.y(hole.cup[1]), hole.cup[1]); l.lerp(c, this.phase === 'done' ? 0.8 : 0.25); }
    if (!this.eye) { this.eye = e; this.look = l; } else { this.eye.lerp(e, k); this.look.lerp(l, k); }
    cam.position.copy(this.eye); cam.lookAt(this.look);
  }

  // every frame, played or not: the course moves on and is drawn onto the screen
  update(dt, lvl) {
    const on = this.phase !== 'idle', far = Math.abs(lvl.pos.y - this.floor) > 2 || Math.hypot(lvl.pos.x - this.s.x, lvl.pos.z - this.s.z) > 26;
    if (!on && far) return;
    if (!this.scene) { this.build(0); this.draw(); }
    this.time += dt;
    if (!on && this.tick++ % 6) return; // nobody plays: a few pictures a second will do
    const { b } = this;
    if (this.spin) this.spin.rotation.z = this.time * 0.9;
    if (this.sled) this.sled.position.x = Math.sin(this.time * 1.1) * 1.0;
    if (this.sled) this.sled.scale.x = 1, this.sled.rotation.y = Math.cos(this.time * 1.1) < 0 ? Math.PI : 0;
    const p = this.cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9 - this.time * 6) * 0.05 * p.getX(i) * 2); p.needsUpdate = true;
    if (this.phase === 'done' && this.holed) { this.sink = Math.min(1, this.sink + dt * 5); b.x = lerp(b.x, this.hole.cup[0], this.sink); b.z = lerp(b.z, this.hole.cup[1], this.sink); }
    this.ball.visible = this.sink < 1; this.ball.position.set(b.x, this.y(b.z) + R - this.sink * 0.2, b.z); this.ball.rotation.x += b.vz * dt / R; this.ball.rotation.z -= b.vx * dt / R;
    const aim = this.phase === 'aim' || this.phase === 'swing';
    this.dots.forEach((d, i) => { const s = 0.28 + i * 0.22 * (0.7 + this.power * 1.3), x = b.x - Math.sin(this.yaw) * s, z = b.z - Math.cos(this.yaw) * s; d.visible = aim; d.position.set(x, this.y(z) + 0.014, z); d.material.opacity = 1 - i / 13; });
    this.follow(1 - Math.exp(-dt * (this.phase === 'aim' ? 7 : 4)));
    const r = lvl.renderer, was = r.getRenderTarget(), auto = r.autoClear;
    r.autoClear = true; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.autoClear = false; r.render(this.over, this.flat); r.autoClear = auto; r.setRenderTarget(was);
  }

  // ---------------------------------------------------------------- the writing on the screen
  draw() {
    const g = this.card.getContext('2d'), { phase, hole } = this; g.clearRect(0, 0, W, H); g.textBaseline = 'middle';
    const font = (px, w = 700) => { g.font = `${w} ${px}px "Trebuchet MS", "Segoe UI", sans-serif`; };
    const text = (s, x, y, px, col = '#fff', al = 'center', w = 700) => { font(px, w); g.textAlign = al; g.lineWidth = px * 0.16; g.lineJoin = 'round'; g.strokeStyle = 'rgba(12,30,60,0.75)'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); };
    const plate = (x, y, w, h) => { g.fillStyle = 'rgba(12,26,52,0.78)'; g.beginPath(); g.roundRect(x, y, w, h, 22); g.fill(); g.strokeStyle = '#ffd76a'; g.lineWidth = 4; g.stroke(); };
    if (phase === 'idle') { plate(W / 2 - 330, 60, 660, 180); text('FROSTY LINKS', W / 2, 122, 78, '#ffd76a'); text('Mini golf for health potions', W / 2, 192, 34); }
    else if (phase === 'card') {
      const par = HOLES.reduce((s, h) => s + h.par, 0), sum = this.scores.reduce((s, n) => s + (n ?? MAX_STROKES + 1), 0);
      plate(290, 40, 700, 628); text('Scorecard', W / 2, 92, 54, '#ffd76a');
      HOLES.forEach((h, i) => { const y = 168 + i * 66, n = this.scores[i]; text(`${i + 1}  ${h.name}`, 330, y, 32, '#fff', 'left'); text(`Par ${h.par}`, 800, y, 28, '#b9cdea'); text(n ?? '–', 920, y, 36, n && n <= h.par ? '#8dffa0' : '#fff'); });
      text(`Total ${sum}   Par ${par}`, W / 2, 520, 40); text(touch.on ? 'Putt: play again     Stop: stop' : 'Space: play again     E: stop', W / 2, 610, 32, '#ffd76a');
    } else {
      plate(26, 22, 430, 104); text(`${this.index + 1}  ${hole.name}`, 50, 56, 34, '#ffd76a', 'left'); text(`Par ${hole.par}     Stroke ${this.strokes + (phase === 'aim' || phase === 'swing' || phase === 'title' ? 1 : 0)}`, 50, 98, 28, '#fff', 'left');
      if (phase === 'title') { text(`Hole ${this.index + 1}`, W / 2, 250, 92, '#ffd76a'); text(hole.name, W / 2, 340, 56); if (!this.index) text(touch.on ? 'Stick: aim     Hold Putt: power     Let go: putt' : 'A D: aim     Hold Space: power     Let go: putt', W / 2, 440, 34); }
      if (phase === 'aim' && this.power) { const x = 1190, y0 = 610, h = 420; plate(x - 34, y0 - h - 22, 68, h + 44); const k = g.createLinearGradient(0, y0, 0, y0 - h); k.addColorStop(0, '#4fd06a'); k.addColorStop(0.6, '#ffd24a'); k.addColorStop(1, '#ff4a3a'); g.fillStyle = k; g.fillRect(x - 16, y0 - h * this.power, 32, h * this.power); }
      if (phase === 'done') {
        const d = this.strokes - hole.par, say = !this.holed ? 'Out of strokes' : this.strokes === 1 ? 'Hole in one!' : d <= -2 ? 'Eagle!' : d === -1 ? 'Birdie!' : d === 0 ? 'Par!' : `In the hole in ${this.strokes}`;
        text(say, W / 2, 270, 100, this.holed ? '#ffd76a' : '#fff'); if (this.won) text(this.won > 1 ? `+${this.won} health potions` : '+1 health potion', W / 2, 370, 54, '#ff9aa8');
      }
    }
    this.tex.needsUpdate = true;
  }
  dispose() { this.rt.dispose(); this.tex.dispose(); }
}
