// The pool table in the Sky Lobby: pot the colours, then the black, before running out of misses. Four balls down are
// worth a health potion and a cleared table two more, once each per visit. The balls themselves are in billiardBalls.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surface } from '../materials.js';
import { glow } from '../models.js';
import { input } from '../input.js';
import { audio } from '../audio.js';
import { ui } from '../ui.js';
import { A, C, R, SPOT, FOOT, POCKETS, CUSHIONS, rack, strike, moving, place, run, sight } from './billiardBalls.js';

const BED = 0.7, OUT = 0.19, MISSES = 8, STOOL = 0.2, COLOURS = ['#f4f0e2', '#e9b90c', '#1546b8', '#c81e1e', '#5a2391', '#ee6a10', '#0f6e3a', '#7c1420', '#101012', '#e9b90c'];
const { clamp, lerp } = THREE.MathUtils;
export const POOL_CONTROLS = [['A D', 'Aim'], ['Mouse', 'Aim'], ['Shift', 'Aim finely'], ['W S', 'Top or back spin'], ['Space', 'Hold for power, let go to shoot'], ['E', 'Stop playing']];

function skin(n) { // a ball's colours: its number in a white spot on two sides, a band round the nine
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = n === 9 ? COLOURS[0] : COLOURS[n]; g.fillRect(0, 0, 256, 128);
  if (n === 9) { g.fillStyle = COLOURS[9]; g.fillRect(0, 34, 256, 60); }
  if (n) for (const x of [64, 192]) { g.fillStyle = '#f7f3e6'; g.beginPath(); g.arc(x, 64, 21, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '700 28px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, 66); }
  else { g.fillStyle = '#c81e1e'; for (const x of [32, 96, 160, 224]) { g.beginPath(); g.arc(x, 64, 4, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Billiards {
  // the middle of the table on the floor, its length along x
  constructor(B, { x, y, z }) {
    Object.assign(this, { x, z, floor: y, bed: y + BED, phase: 'idle', yaw: 0, spin: 0, power: 0, paid: 0, time: 0, balls: rack() });
    this.group = new THREE.Group(); this.group.position.set(x, y, z); B.scene.add(this.group); B.animated.push(this.group);
    this.table();
    this.meshes = COLOURS.map((_, n) => { const m = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 20), new THREE.MeshPhysicalMaterial({ map: skin(n), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 })); m.castShadow = true; m.rotation.set(n, n * 2, 0); this.group.add(m); return m; });
    // what is shown while aiming: the line, a ring where the cue ball will be, and the way the other ball will go
    const line = (col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.006).rotateX(-Math.PI / 2).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, depthWrite: false })); m.visible = false; this.group.add(m); return m; };
    this.line = line('#ffffff'); this.path = line('#ffe27a'); this.ghost = new THREE.Mesh(new THREE.RingGeometry(R - 0.004, R, 32).rotateX(-Math.PI / 2), this.line.material); this.ghost.visible = false; this.group.add(this.ghost);
    this.cue = this.stick(); this.cue.visible = false; this.group.add(this.cue);
    this.stool = new THREE.Group(); { const w = surface('oakgrain', { object: true, color: '#d8a468' }), box = (a, b, c, d, e, f) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), w); m.position.set(d, e, f); m.castShadow = m.receiveShadow = true; this.stool.add(m); }; box(0.5, 0.04, 0.42, 0, STOOL - 0.02, 0); for (const s of [-1, 1]) box(0.04, STOOL - 0.04, 0.36, s * 0.2, STOOL / 2 - 0.02, 0); } this.stool.visible = false; this.group.add(this.stool);
    this.lay();
    const X = A + OUT, Z = C + OUT; B.block(x - X, y, z - Z, x + X, y + BED + 0.05, z + Z, false, 'wood');
    const near = (l) => Math.abs(l.pos.y - y) < 1 && Math.abs(l.pos.x - x) < X + 1.1 && Math.abs(l.pos.z - z) < Z + 1.1;
    B.interactables.push({ prompt: (l) => (near(l) && !l.anyChasing && !l.anySearching ? 'Press <kbd>E</kbd> to play pool' : null), act: (l) => this.start(l) });
  }

  // ---------------------------------------------------------------- the table
  table() {
    const walnut = surface('oakgrain', { object: true, color: '#8a5432', roughness: 0.45 }), dark = surface('oakgrain', { object: true, color: '#5e3820', roughness: 0.5 }), cloth = surface('fabric', { object: true, color: '#1f8a62', scale: 0.22, roughness: 0.95 }), nose = surface('fabric', { object: true, color: '#1a7a56', scale: 0.22 });
    const leather = new THREE.MeshStandardMaterial({ color: '#17130f', roughness: 0.55 }), brass = new THREE.MeshStandardMaterial({ color: '#c9a04a', metalness: 0.9, roughness: 0.25 }), pearl = new THREE.MeshStandardMaterial({ color: '#f2ead8', roughness: 0.2 }), hole = new THREE.MeshBasicMaterial({ color: '#020202' });
    const parts = new Map(), add = (m, g, px = 0, py = 0, pz = 0) => { g = g.index ? g.toNonIndexed() : g; g.translate(px, py, pz); if (!parts.has(m)) parts.set(m, []); parts.get(m).push(g); }, box = (m, x0, y0, z0, x1, y1, z1) => add(m, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const X = A + OUT, Z = C + OUT, top = BED + 0.045;
    // the cloth, cut round the pockets, and the slate under it
    const sh = new THREE.Shape([[-A - 0.05, -C - 0.05], [A + 0.05, -C - 0.05], [A + 0.05, C + 0.05], [-A - 0.05, C + 0.05]].map((p) => new THREE.Vector2(...p))); add(cloth, new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), 0, BED, 0);
    for (const [px, pz, r] of POCKETS) { add(hole, new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), px, BED + 0.0012, pz); add(leather, new THREE.TorusGeometry(r + 0.006, 0.011, 10, 28).rotateX(Math.PI / 2), px, top - 0.004, pz); add(leather, new THREE.CylinderGeometry(r + 0.008, r - 0.006, 0.1, 28, 1, true), px, BED, pz); }
    // cushions: a sloping nose of cloth against each rail
    for (const [p, q] of CUSHIONS) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), along = p[1] === q[1], s = new THREE.Shape([[0, 0.031], [0.05, 0.043], [0.05, 0], [0.004, 0]].map((v) => new THREE.Vector2(...v))), g = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2);
      const out = along ? Math.sign(p[1]) : Math.sign(p[0]); g.rotateY(along ? -out * Math.PI / 2 : out > 0 ? 0 : Math.PI); add(nose, g, along ? (p[0] + q[0]) / 2 : p[0], BED, along ? p[1] : 0);
    }
    // the rails, stopping at the pockets, with pearl sights let into them
    const gap = 0.075;
    for (const q of [-1, 1]) {
      for (const s of [-1, 1]) { const a = s * 0.062, b = s * (A - gap + 0.05); box(walnut, Math.min(a, b), BED - 0.06, Math.min(q * (C + 0.05), q * Z), Math.max(a, b), top, Math.max(q * (C + 0.05), q * Z)); for (const f of [0.25, 0.5, 0.75]) add(pearl, new THREE.CylinderGeometry(0.009, 0.009, 0.002, 4), s * A * f, top + 0.0005, q * (C + 0.12)); }
      box(walnut, Math.min(q * (A + 0.05), q * X), BED - 0.06, -C + gap - 0.05, Math.max(q * (A + 0.05), q * X), top, C - gap + 0.05); for (const f of [-0.5, 0, 0.5]) add(pearl, new THREE.CylinderGeometry(0.009, 0.009, 0.002, 4), q * (A + 0.12), top + 0.0005, C * f);
      box(walnut, -0.063, BED - 0.06, Math.min(q * (C + 0.116), q * Z), 0.063, top, Math.max(q * (C + 0.116), q * Z));
      for (const s of [-1, 1]) { const g = new THREE.Shape(), o = OUT - 0.022, n = 0.082; g.moveTo(o, -0.048); g.lineTo(o, 0); g.absarc(0, 0, o, 0, Math.PI / 2); g.lineTo(-0.048, o); g.lineTo(-0.048, n); g.lineTo(0, n); g.absarc(0, 0, n, Math.PI / 2, 0, true); g.lineTo(n, -0.048); const cx = A + 0.022, cz = C + 0.022; // rounded brass corners
        const e = new THREE.ExtrudeGeometry(g, { depth: 0.105, bevelEnabled: false, curveSegments: 12 }).rotateX(Math.PI / 2); e.rotateY(s > 0 ? (q > 0 ? 0 : Math.PI / 2) : q > 0 ? -Math.PI / 2 : Math.PI); add(brass, e, s * cx, top - 0.001, q * cz); }
    }
    // apron with a bead along it, and turned legs on brass feet
    box(dark, -X + 0.05, BED - 0.26, -Z + 0.05, X - 0.05, BED - 0.06, Z - 0.05); box(walnut, -X + 0.03, BED - 0.29, -Z + 0.03, X - 0.03, BED - 0.255, Z - 0.03); box(dark, -A - 0.05, BED - 0.06, -C - 0.05, A + 0.05, BED - 0.034, C + 0.05);
    const leg = new THREE.LatheGeometry([[0.0, 0.02], [0.045, 0.02], [0.05, 0.06], [0.04, 0.1], [0.055, 0.24], [0.07, 0.32], [0.055, 0.345], [0.085, 0.37], [0.085, BED - 0.29]].map((p) => new THREE.Vector2(...p)), 24);
    for (const s of [-1, 1]) for (const q of [-1, 1]) { add(walnut, leg.clone(), s * (X - 0.2), 0, q * (Z - 0.2)); add(brass, new THREE.CylinderGeometry(0.05, 0.06, 0.03, 20), s * (X - 0.2), 0.015, q * (Z - 0.2)); }
    for (const [m, l] of parts) { const o = new THREE.Mesh(mergeGeometries(l.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; })), m); o.castShadow = m !== hole && m !== cloth; o.receiveShadow = true; this.group.add(o); }
    // spots on the cloth, chalk, a triangle on its hook under the end, and a long lamp over it all
    const put = (g, m, a, b, c) => { const o = new THREE.Mesh(g, m); o.position.set(a, b, c); o.castShadow = true; this.group.add(o); return o; }, white = new THREE.MeshStandardMaterial({ color: '#dfe8e0', roughness: 0.9 });
    put(new THREE.CircleGeometry(0.007, 12).rotateX(-Math.PI / 2), white, FOOT, BED + 0.0008, 0); put(new THREE.PlaneGeometry(0.003, C * 2).rotateX(-Math.PI / 2), white, SPOT, BED + 0.0007, 0);
    for (const [a, c] of [[0.5, C + 0.13], [-0.72, -C - 0.13]]) { put(new THREE.BoxGeometry(0.022, 0.02, 0.022), new THREE.MeshStandardMaterial({ color: '#2b6cc4', roughness: 1 }), a, top + 0.01, c); }
    const lamp = this.lamp = new THREE.Group(), l = (g, m, a, b, c) => { const o = new THREE.Mesh(g, m); o.position.set(a, b, c); lamp.add(o); }; l(new THREE.BoxGeometry(1.9, 0.035, 0.05), brass, 0, 1.98, 0);
    for (const a of [-0.7, 0, 0.7]) { l(new THREE.LatheGeometry([[0.035, 0.2], [0.05, 0.16], [0.12, 0.1], [0.2, 0]].map((p) => new THREE.Vector2(...p)), 28), new THREE.MeshPhysicalMaterial({ color: '#0f4a34', roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide, emissive: '#0c3a28', emissiveIntensity: 0.6 }), a, 1.76, 0); l(new THREE.CircleGeometry(0.17, 24).rotateX(Math.PI / 2), glow('#ffe6b8', 3), a, 1.785, 0); }
    for (const a of [-0.8, 0.8]) l(new THREE.CylinderGeometry(0.006, 0.006, 0.62, 6), brass, a, 2.3, 0); this.group.add(lamp);
  }
  stick() { // points along +x, its tip at 0
    const g = new THREE.Group(), add = (r0, r1, a, b, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, b - a, 16).rotateZ(-Math.PI / 2), m); o.position.x = -(a + b) / 2; o.castShadow = true; g.add(o); }, M = (color, roughness = 0.35) => new THREE.MeshStandardMaterial({ color, roughness });
    add(0.0062, 0.006, 0, 0.012, M('#2b6cc4', 1)); add(0.0064, 0.0062, 0.012, 0.035, M('#f4f0e2')); add(0.0105, 0.0064, 0.035, 0.75, M('#dcb67e')); add(0.011, 0.0105, 0.75, 0.765, M('#c9a04a')); add(0.013, 0.011, 0.765, 0.95, M('#4a2414')); add(0.0142, 0.013, 0.95, 1.2, M('#16181c', 0.9)); add(0.015, 0.0142, 1.2, 1.3, M('#4a2414')); add(0.0145, 0.015, 1.3, 1.32, M('#0c0c0c', 0.9)); return g;
  }
  lay() { this.balls.forEach((b) => { const m = this.meshes[b.n]; m.visible = !b.in; m.position.set(b.x, BED + R, b.z); }); }

  // ---------------------------------------------------------------- the writing over the picture
  hud() {
    if (!this.el) { const e = this.el = document.createElement('div'); e.id = 'pool'; e.innerHTML = '<div class="rackbar"><span class="balls"></span><span class="miss"></span></div><div class="say"></div><div class="meter"><u></u></div><div class="spin"><s></s></div>'; document.body.append(e); const q = (s) => e.querySelector(s); this.ui = { balls: q('.balls'), miss: q('.miss'), say: q('.say'), meter: q('.meter'), fill: q('.meter u'), spin: q('.spin'), dot: q('.spin s') }; }
    return this.ui;
  }
  tell(text, secs = 1.8, good = null) { const h = this.hud(); h.say.textContent = text; h.say.className = `say on ${good === null ? '' : good ? 'good' : 'bad'}`; this.said = secs; }
  show() {
    const h = this.hud(), left = MISSES - this.missed; h.balls.innerHTML = [1, 2, 3, 4, 5, 6, 7, 9, 8].map((n) => `<i class="${this.balls.find((b) => b.n === n).in ? 'in' : ''}" style="background:${n === 9 ? `linear-gradient(${COLOURS[0]} 25%,${COLOURS[9]} 25% 75%,${COLOURS[0]} 75%)` : COLOURS[n]}"></i>`).join('');
    h.miss.textContent = `${left} ${left === 1 ? 'miss' : 'misses'} left`;
  }

  // ---------------------------------------------------------------- playing
  start(lvl) {
    lvl.state = 'pool'; this.lvl = lvl; this.was = { gun: lvl.gun.visible, carry: lvl.carry.visible, fov: lvl.camera.fov };
    lvl.vel.set(0, 0, 0); lvl.velY = 0; lvl.stepOff = lvl.sunk = 0; lvl.gun.visible = lvl.carry.visible = false; this.lamp.visible = false; this.stool.visible = true; this.eye = null;
    ui.setPrompt(null); ui.setAlert(0); ui.setSense(null); ui.setControls(POOL_CONTROLS); audio.click(); this.hud(); this.el.classList.add('on'); this.fresh();
  }
  fresh() { this.balls = rack(); this.lay(); Object.assign(this, { at: new THREE.Vector3(-A - OUT - 0.3, 0, 0), missed: 0, shots: 0, yaw: 0, spin: 0, first: true }); this.aim(); this.show(); this.tell('Pot the colours, then the black', 3.2); }
  aim() { this.phase = 'aim'; this.power = this.charge = 0; this.armed = false; }
  stop() {
    const { lvl } = this; if (!lvl) return; this.el.classList.remove('on'); lvl.gun.visible = this.was.gun; lvl.carry.visible = this.was.carry; lvl.camera.fov = this.was.fov; lvl.camera.updateProjectionMatrix();
    lvl.pos.set(this.x + this.at.x, this.floor + 0.02, this.z + this.at.z); lvl.fallFrom = lvl.pos.y; lvl.camCur = null; lvl.yaw = Math.PI / 2 - this.yaw; lvl.camYaw = lvl.yaw + Math.PI; lvl.fergs.rotation.set(0, lvl.yaw, 0); lvl.fergs.visible = true;
    for (const a of ['armL', 'armR', 'legL', 'legR']) lvl.fergs.userData.limbs[a]?.rotation.set(0, 0, 0);
    for (const m of [this.cue, this.stool, this.line, this.path, this.ghost]) m.visible = false; this.lamp.visible = true; this.lvl = null; this.phase = 'idle'; lvl.state = 'play';
    for (const b of this.balls) if (b.in && !b.n) place(this.balls, b, SPOT); for (const b of this.balls) b.vx = b.vz = b.sx = b.sz = 0; this.lay();
  }
  reset() { if (this.lvl) this.stop(); this.paid = 0; this.balls = rack(); this.lay(); }
  pay(n, why) { const won = Math.max(0, n - this.paid); this.paid = Math.max(this.paid, n); for (let k = 0; k < won; k++) { this.lvl.game.potions++; audio.potion(); } if (won) { this.lvl.drink(); ui.setStats(this.lvl.game); this.tell(`${why}\n+${won} health potion${won > 1 ? 's' : ''}`, 2.6, true); } return won; }

  play(dt) {
    const k = input; if (k.justPressed('KeyE') || k.justPressed('KeyQ')) { this.stop(); return; }
    const held = k.down('Space') || k.firing, press = held && this.armed; if (!held) this.armed = true;
    if (this.phase === 'aim') {
      const slow = k.down('ShiftLeft') || k.down('ShiftRight') ? 0.12 : 1; this.yaw += (((k.down('KeyD') || k.down('ArrowRight')) - (k.down('KeyA') || k.down('ArrowLeft'))) * dt * 0.8 + (press ? 0 : k.mouseDX * 0.0014)) * slow;
      this.spin = clamp(this.spin + ((k.down('KeyW') || k.down('ArrowUp')) - (k.down('KeyS') || k.down('ArrowDown'))) * dt * 1.4, -1, 1);
      if (press) { this.charge += dt; const c = (this.charge / 1.5) % 2; this.power = Math.max(0.03, c < 1 ? c : 2 - c); } else if (this.charge > 0) { this.phase = 'swing'; this.wait = 0.09; }
    } else if (this.phase === 'swing') {
      this.wait -= dt; if (this.wait <= 0) { strike(this.balls[0], this.yaw, 0.35 + 6.4 * this.power ** 1.5, this.spin); audio.putt(this.power); this.phase = 'roll'; this.rolled = 0; this.fell = []; this.shots++; }
    } else if (this.phase === 'roll') {
      this.rolled += dt; const n = this.rolled > 7 ? 2 : 1; // a long roll-out is hurried along
      for (let i = 0; i < n; i++) run(this.balls, dt, (what, v, b) => { if (what === 'pot') { this.fell.push(b.n); this.drop(b); } else if (v > 0.12 && this.time - (this.knocked || 0) > 0.025) { this.knocked = this.time; if (what === 'ball') audio.ballClick(Math.min(1, v / 4)); else audio.knock(Math.min(0.7, v / 7)); } });
      if (!moving(this.balls)) this.judge();
    } else if (this.phase === 'over' && press) { this.fresh(); }
    if (this.lvl) this.pose(dt);
  }
  drop(b) { const m = this.meshes[b.n]; m.userData.fall = 0; m.userData.to = [b.px, b.pz]; audio.pocket(); if (b.n) this.show(); }
  judge() {
    const B = this.balls, cue = B[0], black = B.find((b) => b.n === 8), pots = this.fell.filter((n) => n && n !== 8).length, left = B.some((b) => b.n && b.n !== 8 && !b.in), scratch = cue.in, early = black.in && left, first = this.first; this.first = false;
    if (scratch) { place(B, cue, SPOT); this.spin = 0; }
    if (black.in && (early || scratch)) place(B, black, FOOT);
    this.lay(); const won = black.in, bad = scratch || early || (!pots && !won && !first); if (bad) this.missed++;
    this.show(); const down = B.filter((b) => b.n && b.in).length; let said = false;
    if (won) { said = this.pay(3, 'Table cleared!') > 0; if (!said) this.tell(`Table cleared in ${this.shots} shots!`, 9, true); audio.holed(true); this.over('Table cleared!'); return; }
    if (this.missed >= MISSES) { if (down >= 4) this.pay(1, `${down} balls down!`); audio.noJolly(); this.over(`Out of misses. ${down} of 9 potted`); return; }
    if (down >= 4) said = this.pay(1, 'Four balls down!') > 0;
    if (!said) { if (scratch) this.tell('The white went in', 1.8, false); else if (early) this.tell('The black goes last', 1.8, false); else if (!pots && !first) this.tell('Missed', 1.2, false); else if (!left) this.tell('Now the black!', 2, true); else if (pots) this.tell(pots > 1 ? `${pots} balls!` : 'Good shot!', 1.2, true); }
    if (!left && !said && !bad) this.tell('Now the black!', 2, true); this.face(); this.aim();
  }
  over(text) { this.phase = 'over'; this.armed = false; this.end = text; this.wait = this.said > 2 ? 2.6 : 0; }
  face() { const c = this.balls[0], left = this.balls.filter((b) => b.n && !b.in), t = (left.length > 1 ? left.filter((b) => b.n !== 8) : left).sort((p, q) => Math.hypot(p.x - c.x, p.z - c.z) - Math.hypot(q.x - c.x, q.z - c.z))[0]; if (t) this.yaw = Math.atan2(t.z - c.z, t.x - c.x); this.spin = 0; }

  // Fergs on his stool behind the cue ball, the cue in his hands
  pose(dt) {
    const { lvl } = this, F = lvl.fergs, L = F.userData.limbs, c = this.balls[0], cx = Math.cos(this.yaw), cz = Math.sin(this.yaw), on = this.phase === 'aim' || this.phase === 'swing';
    if (on) { // where the line leaves the table behind him
      const X = A + OUT + 0.3, Z = C + OUT + 0.3, tx = cx > 0 ? (c.x + X) / cx : cx < 0 ? (c.x - X) / cx : 99, tz = cz > 0 ? (c.z + Z) / cz : cz < 0 ? (c.z - Z) / cz : 99, t = Math.min(tx, tz); this.at = new THREE.Vector3(c.x - cx * t, 0, c.z - cz * t);
      const back = this.phase === 'swing' ? lerp(-0.02, 0.04 + this.power * 0.24, clamp(this.wait / 0.09, 0, 1)) : 0.04 + this.power * 0.24, lift = 0.075, d = R + back;
      this.cue.position.set(c.x - cx * d, BED + R + d * lift + this.spin * R * 0.55, c.z - cz * d); this.cue.rotation.set(0, -this.yaw, -lift, 'YXZ');
    }
    this.cue.visible = true; if (!on) { const r = this.yaw + 1.1; this.cue.position.set(this.at.x + Math.cos(r) * 0.24, STOOL + 1.34, this.at.z + Math.sin(r) * 0.24); this.cue.rotation.set(0, 0, Math.PI / 2); } // stood beside him while the balls run
    const joy = this.phase === 'over' && this.balls.find((b) => b.n === 8).in ? Math.abs(Math.sin(this.time * 9)) * 0.16 : 0;
    this.stool.position.set(this.at.x, 0, this.at.z); this.stool.rotation.y = Math.PI / 2 - this.yaw; lvl.yaw = Math.PI / 2 - this.yaw; lvl.pos.set(this.x + this.at.x, this.floor + STOOL, this.z + this.at.z);
    F.scale.set(1, 1, 1); F.position.copy(lvl.pos); F.position.y += joy; F.rotation.set(on ? 0.28 : 0, lvl.yaw, 0, 'YXZ'); for (const [a, s] of [['armL', 1], ['armR', -1]]) L[a]?.rotation.set(joy ? -2.6 : on ? (s > 0 ? -1.35 : -0.7) : -0.3, 0, joy || !on ? 0 : -s * 0.3); for (const a of ['legL', 'legR']) L[a]?.rotation.set(0, 0, 0);
    // the guide
    const aim = this.phase === 'aim'; for (const m of [this.line, this.ghost, this.path]) m.visible = aim;
    if (aim) {
      const h = sight(this.balls, c, this.yaw), y = BED + 0.003, len = Math.hypot(h.x - c.x, h.z - c.z); this.line.position.set(c.x + cx * R, y, c.z + cz * R); this.line.rotation.y = -this.yaw; this.line.scale.x = Math.max(0.001, len - R * 2); this.ghost.position.set(h.x, y, h.z);
      if (h.hit) { const a = Math.atan2(h.hit.z - h.z, h.hit.x - h.x); this.path.position.set(h.hit.x, y, h.hit.z); this.path.rotation.y = -a; this.path.scale.x = 0.12 + 0.34 * Math.max(0, Math.cos(a - this.yaw)); } else this.path.visible = false;
    }
    const u = this.hud(); u.meter.classList.toggle('on', aim && this.charge > 0); u.fill.style.width = `${this.power * 100}%`; u.spin.classList.toggle('on', on); u.dot.style.top = `${50 - this.spin * 32}%`;
    if (this.said > 0 && (this.said -= dt) <= 0) u.say.classList.remove('on');
    if (this.phase === 'over') { this.wait -= dt; if (this.wait <= 0 && this.end) { this.tell(`${this.end}\nSpace: play again     E: stop`, 1e9); this.end = null; } }
  }
  // low behind the cue ball to aim, up and to one side to watch the balls run
  view(cam, dt) {
    const c = this.balls[0], cx = Math.cos(this.yaw), cz = Math.sin(this.yaw), low = this.phase === 'aim' || this.phase === 'swing', V = (x, y, z) => new THREE.Vector3(this.x + x, this.bed + y, this.z + z);
    const s = this.yaw + 0.62, e = low ? V(c.x - cx * 1.02, 0.52, c.z - cz * 1.02) : V(-Math.cos(s) * 2.5, 1.45, -Math.sin(s) * 2.3), l = low ? V(c.x + cx * 0.75, 0, c.z + cz * 0.75) : V(0, 0, 0), k = 1 - Math.exp(-dt * (low ? 9 : 4));
    if (!this.eye) { this.eye = e; this.look = l; } else { this.eye.lerp(e, k); this.look.lerp(l, k); }
    const fov = clamp(52 * Math.max(1, 1.35 / cam.aspect), 45, 85); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.position.copy(this.eye); cam.lookAt(this.look);
    if (this.lvl) { const f = this.lvl.fergs.position; this.lvl.fergs.visible = Math.hypot(f.x - this.eye.x, f.z - this.eye.z) > 0.55 && !(low && Math.hypot(this.at.x - c.x, this.at.z - c.z) < 1.3); this.stool.visible = this.lvl.fergs.visible; }
  }
  update(dt) {
    this.time += dt; if (this.phase === 'idle') return; const q = new THREE.Quaternion(), ax = new THREE.Vector3();
    for (const b of this.balls) {
      const m = this.meshes[b.n];
      if (b.in) { if (m.visible && m.userData.to) { m.userData.fall += dt; const f = m.userData.fall, [x, z] = m.userData.to; m.position.x = lerp(m.position.x, x, Math.min(1, dt * 18)); m.position.z = lerp(m.position.z, z, Math.min(1, dt * 18)); m.position.y = BED + R - 4 * f * f; if (f > 0.17) { m.visible = false; m.userData.to = null; } } continue; }
      m.position.set(b.x, BED + R, b.z); const v = Math.hypot(b.sx, b.sz); if (v > 0) m.quaternion.premultiply(q.setFromAxisAngle(ax.set(b.sz / v, 0, -b.sx / v), v * dt / R));
    }
  }
  dispose() { this.el?.remove(); this.el = null; }
}
