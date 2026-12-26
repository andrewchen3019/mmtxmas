// Instant replay for the one-on-one (see hoops.js): the last seconds of the match are kept, and the last big play in them is
// shown again in slow motion from the side of the court.
import * as THREE from 'three';
import { touch } from '../touch.js';

const KEEP = 10, BEFORE = 2.7, AFTER = 1.15; // seconds kept, and shown before and after the big play
const BIG = new Set(['score', 'steal', 'block', 'ankles']);
const { clamp, lerp } = THREE.MathUtils;
const NUM = ['u', 'v', 'y', 'vu', 'vv', 'twist', 'arm'];
const blend = (a, b, k) => {
  const o = { ...a }; for (const n of NUM) if (typeof a[n] === 'number' && typeof b[n] === 'number') o[n] = lerp(a[n], b[n], k);
  if (a.face !== undefined) o.face = a.face + Math.atan2(Math.sin(b.face - a.face), Math.cos(b.face - a.face)) * k;
  return o;
};
const body = (p) => ({ ...p, slam: p.slam && { ...p.slam }, move: p.move && { ...p.move } });

export class Tape {
  constructor(game) { this.game = game; this.clear(); }
  clear() { this.frames = []; this.t = 0; this.on = false; this.game.el?.classList.remove('taping'); }
  // is there a big play to show?
  get has() { return this.frames.some((f) => f.big); }

  record(dt, m) {
    const f = this.frames, last = f[f.length - 1]; if (m.phase === 'over' && last?.phase === 'over') return; // nothing more happens
    this.t += dt;
    f.push({ t: this.t, F: body(m.F), D: body(m.D), ball: { ...m.ball }, has: m.has, charge: m.charge, style: m.style, phase: m.phase, winner: m.winner, time: m.time, events: m.events.map((e) => [...e]),
      big: m.events.some((e) => BIG.has(e[0])), cut: m.phase === 'check' && last?.phase !== 'check' }); // cut: they are back at the top of the arc
    while (f.length && f[0].t < this.t - KEEP) f.shift();
  }

  start() {
    const f = this.frames; if (f.length < 20) return false;
    let k = f.length - 1; while (k >= 0 && !f[k].big) k--;
    const mid = k < 0 ? null : f[k].t; let i = k < 0 ? f.length - 1 : k, j = i; const from = mid === null ? this.t - 4 : mid - BEFORE;
    while (i > 0 && f[i - 1].t > from && !f[i].cut) i--;
    if (mid !== null) while (j < f.length - 1 && f[j + 1].t < mid + AFTER && !f[j + 1].cut) j++;
    if (j - i < 8) return false;
    this.i = i; this.end = j; this.first = f[i].t; this.now = f[i].t; this.mid = mid; this.eye = null; this.side = (f[Math.max(k, i)].F.v > 0 ? -1 : 1); this.on = true;
    const g = this.game; g.el.classList.add('taping'); g.ui.skip.textContent = touch.on ? '' : 'Space: skip'; this.note = g.note; g.draw('INSTANT REPLAY'); this.play(0); return true;
  }
  stop() {
    const g = this.game, m = g.match; this.on = false; g.el.classList.remove('taping'); g.draw(this.note); g.eye = null; g.dunked = m.phase === 'scored' ? g.dunked : null;
    if (m.phase === 'play') { g.wait = 0.9; g.tell('Ready?', 0.9); } m.armed = false; // the press that skipped it is no shot
    g.pose(0);
  }
  // one frame of it; false at the end
  play(dt) {
    const f = this.frames, slow = this.mid !== null && this.now > this.mid - 0.75 && this.now < this.mid + 0.35 ? 0.35 : 0.75, d = dt * slow; this.now += d;
    while (this.i < this.end && f[this.i + 1].t <= this.now) { this.i++; for (const e of f[this.i].events) this.game.noise(e); }
    if (this.i >= this.end) return false;
    const a = f[this.i], b = f[this.i + 1], k = clamp((this.now - a.t) / (b.t - a.t), 0, 1);
    this.seen = { ...a, F: blend(a.F, b.F, k), D: blend(a.D, b.D, k), ball: blend(a.ball, b.ball, k), charge: a.charge && b.charge ? lerp(a.charge, b.charge, k) : a.charge };
    this.game.pose(d, this.seen, this.now); return true;
  }
  // low at the side of the court, drifting round while it follows the ball
  view(cam, dt) {
    const g = this.game, { ball: b, F, D } = this.seen, p = this.now - this.first, near = Math.min(b.u, (F.u + D.u) / 2);
    const e = g.at(clamp(near + 3.4 - p * 0.5, 2.6, 10.5), 1.35 + Math.max(0, b.y - 1.5) * 0.2, this.side * (5.6 - p * 0.25)), l = g.at(lerp((F.u + D.u) / 2, b.u, 0.55), clamp(lerp(1, b.y, 0.65), 0.9, 2.9), lerp((F.v + D.v) / 2, b.v, 0.55)), k = 1 - Math.exp(-dt * 5);
    if (!this.eye) { this.eye = e; this.look = l; } else { this.eye.lerp(e, k); this.look.lerp(l, k); }
    const fov = clamp(55 * Math.max(1, 1.25 / cam.aspect), 45, 84); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.copy(this.eye); cam.lookAt(this.look);
  }
}
