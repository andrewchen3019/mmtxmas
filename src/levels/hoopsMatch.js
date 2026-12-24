// The rules of the one-on-one at Cameron Indoor (see hoops.js), without any drawing. The basket is the origin of the
// half court: `u` runs out from under the rim towards the middle line, `v` across, `y` up, all in metres.
// 'F' is Fergs, 'D' is Duke Bear. First to WIN, a basket from behind the arc counts 3, and whoever is scored on has the ball next.
export const RIM_Y = 3.05, RIM_R = 0.2286, BALL_R = 0.12, ARC = 6.75, WIN = 11, CLOCK = 14, IDEAL = 0.62;
export const COURT = { back: -1.575, front: 12.4, side: 7.62 };
const G = 9.8, STEP = 1 / 240, HAND = { F: 1.12, D: 1.42 }, HANG = 0.56, JUMP = 5.4, FALL = 14;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), other = (w) => (w === 'F' ? 'D' : 'F');
const player = () => ({ u: 0, v: 0, y: 0, vu: 0, vv: 0, vy: 0, face: 0, stun: 0, slam: null, wind: 0 });

export class Match {
  constructor(rnd = Math.random) { this.rnd = rnd; this.events = []; this.F = player(); this.D = player(); this.ball = { u: 0, v: 0, y: 1, vu: 0, vv: 0, vy: 0 }; this.reset(); }
  reset() { this.score = { F: 0, D: 0 }; this.time = 0; this.winner = null; this.check('F'); }
  say(...e) { this.events.push(e); }
  dist(p) { return Math.hypot(p.u, p.v); }
  apart() { return Math.hypot(this.F.u - this.D.u, this.F.v - this.D.v); }
  // how much the other one is in the way of a shot, 0 to 1
  contest() { return clamp((2.4 - this.apart()) / 1.4, 0, 1); }
  // half the width of the green part of the bar
  window() { return clamp(0.13 - 0.0065 * this.dist(this.F), 0.055, 0.115) * (1 - 0.5 * this.contest()); }

  // the ball goes to `who` at the top of the arc, the other one in front
  check(who) {
    this.phase = 'check'; this.wait = 0.9; this.has = who; this.clock = CLOCK; this.charge = 0; this.armed = false; this.shot = null; this.stealT = 0; this.leap = 0;
    for (const w of ['F', 'D']) Object.assign(this[w], player(), { u: w === who ? 8.4 : 5.4, face: w === who ? Math.PI : 0 });
    this.seen = { u: this.F.u, v: this.F.v }; this.plan = null;
  }
  points(who) { return this.dist(this[who]) > ARC || Math.abs(this[who].v) > 6.6 ? 3 : 2; }

  // the ball leaves the hand of `who` for the rim, `off` metres too long and `side` metres too far left
  launch(who, off, side) {
    const p = this[who], b = this.ball, d = this.dist(p) || 1, du = -p.u / d, dv = -p.v / d;
    if (who === 'F') Object.assign(b, { u: p.u + du * 0.2, v: p.v + dv * 0.2, y: p.y + HAND.F }); // Duke Bear's leaves from his hand
    const tu = du * off - dv * side, tv = dv * off + du * side, top = Math.max(RIM_Y, b.y) + 0.85 + 0.13 * d;
    b.vy = Math.sqrt(2 * G * (top - b.y)); const t = b.vy / G + Math.sqrt(2 * (top - RIM_Y) / G);
    b.vu = (tu - b.u) / t; b.vv = (tv - b.v) / t;
    this.shot = { who, points: this.points(who), touched: false, t: 0 }; this.has = null; this.charge = 0; this.say('shoot', who);
    // blocked: the other one is up in the air right in front
    const o = this[other(who)];
    if (this.apart() < 1.5 && o.y > 0.22 && this.rnd() < (who === 'F' ? 0.5 : 0.85)) this.swat(who);
  }
  swat(who) {
    const p = this[who], d = this.dist(p) || 1, b = this.ball;
    Object.assign(b, { vu: p.u / d * 2.6 + this.rnd() - 0.5, vv: p.v / d * 2.6 + (this.rnd() - 0.5) * 4, vy: 2.2 }); this.shot.touched = true; this.has = null; this.say('block', other(who));
  }
  slam(who) { const p = this[who]; p.slam = { t: 0, u: p.u, v: p.v, met: false }; this.charge = 0; this.say('leap', who); }

  // inp: {u, v} where Fergs wants to go (at most 1 long), shoot: held, steal: just pressed
  update(dt, inp) {
    this.time += dt;
    const { F, D } = this;
    if (!inp.shoot) this.armed = true;
    if (this.phase === 'check') { if ((this.wait -= dt) <= 0) this.phase = 'play'; this.carry(); return; }
    if (this.phase === 'over') return;
    if (this.phase === 'scored') {
      this.fly(dt); this.body(F, dt, 0, 0, 4); this.body(D, dt, 0, 0, 4);
      if ((this.wait -= dt) <= 0) { if (Math.max(this.score.F, this.score.D) >= WIN) { this.phase = 'over'; this.winner = this.score.F > this.score.D ? 'F' : 'D'; this.say('over', this.winner); } else this.check(other(this.scorer)); }
      return;
    }
    if (this.has && (this.clock -= dt) <= 0 && !F.slam && !D.slam && !D.wind && !this.charge) { this.say('clock', this.has); this.check(other(this.has)); return; }
    this.fergs(dt, inp); if (this.phase !== 'play') return;
    this.duke(dt); if (this.phase !== 'play') return;
    // they can't walk through each other
    const gap = this.apart(), need = 0.8;
    if (gap < need && !F.slam && !D.slam && Math.abs(F.y - D.y) < 0.8) { const nu = (F.u - D.u) / (gap || 1), nv = (F.v - D.v) / (gap || 1), k = need - gap; F.u += nu * k * 0.7; F.v += nv * k * 0.7; D.u -= nu * k * 0.3; D.v -= nv * k * 0.3; }
    for (const p of [F, D]) { p.u = clamp(p.u, COURT.back + 0.3, COURT.front - 0.3); p.v = clamp(p.v, -COURT.side + 0.3, COURT.side - 0.3); }
    if (this.has) this.carry(); else { this.fly(dt); if (this.phase === 'play') this.loose(); }
  }
  body(p, dt, wu, wv, speed) {
    if (p.stun > 0) { p.stun -= dt; wu = wv = 0; }
    const k = Math.min(1, (p.y > 0 ? 2.5 : 11) * dt); p.vu += (wu * speed - p.vu) * k; p.vv += (wv * speed - p.vv) * k;
    p.u += p.vu * dt; p.v += p.vv * dt;
    if (p.y > 0 || p.vy > 0) { p.vy -= FALL * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = p.vy = 0; this.say('land', p === this.F ? 'F' : 'D'); } }
  }
  turn(p, to, dt) { p.face += Math.atan2(Math.sin(to - p.face), Math.cos(to - p.face)) * Math.min(1, dt * 11); }
  // a leap to the rim, with the ball in hand
  soar(who, dt) {
    const p = this[who], s = p.slam, o = this[other(who)], L = Math.hypot(s.u, s.v) || 1, off = who === 'D' ? HANG : 0.42, gu = s.u / L * off, gv = s.v / L * off;
    s.t += dt / 0.55; const k = Math.min(1, s.t);
    p.u = s.u + (gu - s.u) * k; p.v = s.v + (gv - s.v) * k; p.y = 2.05 * Math.sin(k * Math.PI * 0.55); p.face = Math.atan2(-p.v, -p.u);
    if (!s.met && s.t > 0.45) { s.met = true; const up = who === 'F' ? this.rnd() < 0.42 : o.y > 0.2; if (this.apart() < 1.35 && up) { this.shot = { who, points: 2, touched: true, t: 0 }; Object.assign(this.ball, { u: p.u, v: p.v, y: p.y + 1.1 }); p.slam = null; if (who === 'F') { o.vy = JUMP; o.y = 0.01; } this.swat(who); return; } }
    if (s.t >= 1) { p.slam = null; p.vy = 0; p.vu = p.vv = 0; this.shot = { who, points: 2, touched: true, t: 0 }; this.has = null; Object.assign(this.ball, { u: 0, v: 0, y: RIM_Y - 0.05, vu: 0, vv: 0, vy: -5 }); this.basket(true); }
  }

  fergs(dt, inp) {
    const { F, D } = this, mine = this.has === 'F'; this.stealT -= dt;
    if (F.slam) { this.soar('F', dt); return; }
    let len = Math.hypot(inp.u, inp.v), wu = inp.u, wv = inp.v; if (len > 1) { wu /= len; wv /= len; len = 1; }
    this.body(F, dt, wu, wv, this.charge ? 1.3 : mine ? 4.9 : 5.1);
    this.turn(F, this.charge ? Math.atan2(-F.v, -F.u) : len > 0.1 ? Math.atan2(wv, wu) : mine ? Math.atan2(-F.v, -F.u) : Math.atan2(D.v - F.v, D.u - F.u), dt);
    if (mine) {
      if (inp.shoot && this.armed && F.stun <= 0) {
        if (!this.charge) { if (this.dist(F) < 2.1 && F.y === 0) { this.armed = false; this.slam('F'); return; } this.leap = this.apart() < 1.9 ? 0.16 + this.rnd() * 0.3 : 0; this.say('gather', 'F'); }
        this.charge += dt / 0.85;
        if (this.charge > 0.28 && F.y === 0 && !this.hopped) { F.vy = 4.3; F.y = 0.01; this.hopped = true; }
      }
      if (this.charge && (!inp.shoot || this.charge >= 1)) {
        const e = this.charge - IDEAL, w = this.window(), miss = Math.abs(e) - w; this.armed = false; this.hopped = false; this.last = miss <= 0 ? 'good' : e < 0 ? 'early' : 'late';
        this.say('release', this.last);
        if (miss <= 0) this.launch('F', (this.rnd() - 0.5) * 0.05, (this.rnd() - 0.5) * 0.05);
        else this.launch('F', Math.sign(e) * Math.min(0.75, 0.15 + miss * 1.7), (this.rnd() - 0.5) * 0.16);
      }
      return;
    }
    // without the ball: jump to block or rebound, or reach for it
    if (inp.shoot && this.armed && F.y === 0 && F.stun <= 0) { F.vy = JUMP; F.y = 0.01; this.armed = false; this.say('jump', 'F'); }
    if (inp.steal && this.has === 'D' && this.stealT <= 0 && !D.slam) {
      this.stealT = 0.85; this.say('reach', 'F');
      if (this.apart() < 1.35 && this.rnd() < (D.wind ? 0.15 : 0.42)) { this.say('steal', 'F'); this.check('F'); } else F.stun = 0.35;
    }
  }

  duke(dt) {
    const { F, D } = this, r = this.dist(D);
    if (D.slam) { this.soar('D', dt); return; }
    if (this.has === 'D') {
      if (D.wind) { // going up for a shot
        D.wind += dt; this.body(D, dt, 0, 0, 0); this.turn(D, Math.atan2(-D.v, -D.u), dt);
        if (D.wind > 0.2 && D.y === 0 && !D.up) { D.vy = 4; D.y = 0.01; D.up = true; }
        if (D.wind > 0.48) {
          const c = this.contest(), base = r < 2.6 ? 0.68 : r < 5.6 ? 0.47 : 0.36, good = this.rnd() < base * (1 - 0.5 * c); D.wind = 0; D.up = false;
          this.launch('D', good ? (this.rnd() - 0.5) * 0.05 : (this.rnd() < 0.5 ? -1 : 1) * (0.24 + this.rnd() * 0.2), good ? 0 : (this.rnd() - 0.5) * 0.3);
        }
        return;
      }
      const far = this.rnd(); // where to: to the rim, a mid-range spot or behind the arc
      if (!this.plan) { const to = far < 0.42 ? 1.2 : far < 0.74 ? 3.6 + this.rnd() * 1.6 : 7.1, a = (this.rnd() - 0.5) * 2.1; this.plan = { u: Math.cos(a) * to, v: Math.sin(a) * to, side: this.rnd() < 0.5 ? -1 : 1, t: 0, there: 0 }; }
      const P = this.plan; P.t += dt;
      let gu = P.u - D.u, gv = P.v - D.v; const L = Math.hypot(gu, gv); gu /= L || 1; gv /= L || 1;
      const fu = F.u - D.u, fv = F.v - D.v, fd = Math.hypot(fu, fv) || 1;
      if (fd < 1.7 && (fu * gu + fv * gv) / fd > 0.25) { const k = 1.3 * (1.9 - fd); gu += -fv / fd * P.side * k; gv += fu / fd * P.side * k; const q = Math.hypot(gu, gv) || 1; gu /= q; gv /= q; }
      this.body(D, dt, L > 0.25 ? gu : 0, L > 0.25 ? gv : 0, 3.9); this.turn(D, Math.atan2(-D.v, -D.u) * (L < 0.6) + Math.atan2(gv, gu) * (L >= 0.6), dt);
      if (D.stun > 0) return;
      if (r < 1.95) { if (this.rnd() < 0.55 || this.apart() > 1.6) this.slam('D'); else { D.wind = 0.001; this.say('gather', 'D'); } return; }
      if (L < 0.5) P.there += dt;
      if ((P.there && (this.apart() > 1.7 || P.there > 0.55)) || this.clock < 2.2) { D.wind = 0.001; this.say('gather', 'D'); return; }
      if (P.t > 2.6) this.plan = null; // stopped: try something else
      return;
    }
    if (this.has === 'F') {
      // keeps between Fergs and the rim, a moment behind his moves
      const k = 1 - Math.exp(-dt / 0.2); this.seen.u += (F.u - this.seen.u) * k; this.seen.v += (F.v - this.seen.v) * k;
      const s = this.seen, d = Math.hypot(s.u, s.v) || 1, gap = d > 8.2 ? 2.1 : 1.2, q = Math.max(0.5, d - gap), gu = s.u / d * q - D.u, gv = s.v / d * q - D.v, L = Math.hypot(gu, gv), g = Math.min(1, L * 2.5) / (L || 1);
      this.body(D, dt, gu * g, gv * g, 4.05); this.turn(D, Math.atan2(F.v - D.v, F.u - D.u), dt);
      if (this.leap > 0 && this.charge && (this.leap -= dt) <= 0 && D.y === 0) { D.vy = JUMP; D.y = 0.01; }
      if (!this.charge && this.apart() < 0.95 && F.y === 0 && this.rnd() < 0.2 * dt) { this.say('steal', 'D'); this.check('D'); }
      return;
    }
    // the ball is loose: to where it comes down
    const b = this.ball, t = b.y > 1.2 ? (b.vy + Math.sqrt(b.vy * b.vy + 2 * G * (b.y - 1.2))) / G : 0, gu = b.u + b.vu * t - D.u, gv = b.v + b.vv * t - D.v, L = Math.hypot(gu, gv), g = Math.min(1, L * 3) / (L || 1);
    this.body(D, dt, gu * g, gv * g, 3.7); this.turn(D, Math.atan2(b.v - D.v, b.u - D.u), dt);
  }

  // in somebody's hands: dribbled, or held high for a shot
  carry() {
    const p = this[this.has], b = this.ball;
    if (this.has === 'D' && p.slam) { // one arm: swung up beside his head, then over the rim and down
      const k = Math.min(1, p.slam.t), a = Math.min(1, k / 0.55), q = clamp((k - 0.5) / 0.38, 0, 1), w = q * q * (3 - 2 * q), c = Math.cos(p.face), s = Math.sin(p.face), out = 0.42 * (1 - a) + 0.02 * a + (HANG - 0.02) * w, side = -0.36 * (1 - w);
      b.u = p.u + c * out - s * side; b.v = p.v + s * out + c * side; b.y = p.y + 0.6 + 0.85 * a - 0.12 * w - Math.max(0, k - 0.88) * 1.9; b.vu = b.vv = b.vy = 0; return;
    }
    const up = this.has === 'F' ? this.charge > 0 || F_(p) : p.wind > 0 || F_(p), c = Math.cos(p.face), s = Math.sin(p.face);
    const still = this.phase === 'check', h = up ? HAND[this.has] : 0.62, bounce = up || still ? 0 : Math.abs(Math.sin(this.time * 7.5)), side = still ? 0 : up ? (this.has === 'D' ? -0.33 : 0) : -0.34, out = this.has === 'D' ? (up ? 0.3 : 0.52) : up ? 0.1 : 0.4;
    if (!up && !still) { const n = Math.floor(this.time * 7.5 / Math.PI); if (n !== this.beat) { this.beat = n; this.say('dribble', this.has); } }
    b.u = p.u + c * out - s * side; b.v = p.v + s * out + c * side; b.y = up || still ? p.y + (still ? 0.6 : h) : BALL_R + (h - BALL_R) * bounce; b.vu = b.vv = b.vy = 0;
  }
  fly(dt) {
    const b = this.ball, s = this.shot; if (s) s.t += dt;
    for (let n = Math.max(1, Math.round(dt / STEP)), i = 0; i < n; i++) {
      const was = b.y; b.vy -= G * STEP; b.u += b.vu * STEP; b.v += b.vv * STEP; b.y += b.vy * STEP;
      const knock = (nu, ny, nv, push, e) => { b.u += nu * push; b.y += ny * push; b.v += nv * push; const vn = b.vu * nu + b.vy * ny + b.vv * nv; if (vn < 0) { b.vu -= (1 + e) * vn * nu; b.vy -= (1 + e) * vn * ny; b.vv -= (1 + e) * vn * nv; } return -vn; };
      const d = Math.hypot(b.u, b.v);
      if (d > 1e-4) { // the rim: a ring of iron
        const ru = b.u / d * RIM_R, rv = b.v / d * RIM_R, eu = b.u - ru, ev = b.v - rv, ey = b.y - RIM_Y, q = Math.hypot(eu, ev, ey);
        if (q < BALL_R + 0.01 && q > 1e-6) { const v = knock(eu / q, ey / q, ev / q, BALL_R + 0.01 - q, 0.5); if (s) s.touched = true; if (v > 0.6) this.say('rim', v); }
      }
      if (b.y > 2.82 && b.y < 4.0 && Math.abs(b.v) < 0.97 && b.u < -0.375 + BALL_R && b.u > -0.6) { const v = knock(1, 0, 0, -0.375 + BALL_R - b.u, 0.6); if (s) s.touched = true; if (v > 0.6) this.say('board', v); }
      if (this.phase === 'play' && s && was >= RIM_Y && b.y < RIM_Y && Math.hypot(b.u, b.v) < RIM_R - 0.02) { this.basket(false); }
      if (this.phase === 'scored' && b.y > 2.4 && b.y < RIM_Y) { b.vu *= 0.97; b.vv *= 0.97; b.vy = Math.max(b.vy, -3.2); } // the net holds it back
      if (b.y < BALL_R) { b.y = BALL_R; if (b.vy < -0.5) this.say('bounce', -b.vy); b.vy = -b.vy * 0.72; b.vu *= 0.86; b.vv *= 0.86; if (s) s.touched = true; }
    }
  }
  basket(dunk) { const s = this.shot; this.score[s.who] += s.points; this.scorer = s.who; this.phase = 'scored'; this.wait = 1.7; this.say('score', s.who, s.points, dunk); }
  loose() {
    const b = this.ball, s = this.shot;
    if (b.u < COURT.back || b.u > COURT.front || Math.abs(b.v) > COURT.side) { this.say('out'); this.check(other(s.who)); return; }
    if (!(s.touched || (b.y < 2.3 && b.vy < 0)) || s.t < 0.3) return;
    let best = null, bd = 9;
    for (const w of ['F', 'D']) { const p = this[w], d = Math.hypot(p.u - b.u, p.v - b.v), reach = w === 'F' ? [0.85, 1.35] : [0.8, 1.35]; if (p.stun <= 0 && d < reach[0] && b.y < p.y + reach[1] && d < bd) { best = w; bd = d; } }
    if (!best) return;
    this.say('catch', best);
    if (best !== s.who) { this.check(best); return; } // it has to go back out to the arc
    this.has = best; this.shot = null; this.clock = CLOCK; this.charge = 0; this.armed = false; this.plan = null; this.seen = { u: this.F.u, v: this.F.v };
  }
}
const F_ = (p) => !!p.slam;
