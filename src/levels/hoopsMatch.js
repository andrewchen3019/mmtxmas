// The rules of the one-on-one at Cameron Indoor (see hoops.js), without any drawing. The basket is the origin of the
// half court: `u` runs out from under the rim towards the middle line, `v` across, `y` up, all in metres.
// 'F' is Fergs, 'D' is Duke Bear. First to WIN, a basket from behind the arc counts 3, and whoever is scored on has the ball next.
// After a steal or a rebound play goes on; the new owner first has to take the ball back past the arc.
export const RIM_Y = 3.05, RIM_R = 0.2286, BALL_R = 0.12, ARC = 6.75, WIN = 11, CLOCK = 14, IDEAL = 0.62;
const DASH = 1.3, TIRE = 2.2, REST = 4.5; // Fergs' sprint: how much faster, seconds until he is out of breath, and until he has it all back
const CHASE = 4; // Duke Bear's speed after a loose ball
// How good Duke Bear is:
// finishing: `rim`: his aim close in, `rimCalm`: how much Fergs in his face spoils it, `reject`: Fergs' chance to block him in the air, `fumble`: how often he loses the ball on a dunk
// mid-range: `mid`, `midCalm`, and `fade`: how often he fades away from Fergs. Threes: `deep`, `deepCalm`, and `range`: metres behind the arc he shoots from
// handling: `grip`: Fergs' chance to steal the ball; `dribble`: speed of his moves, `every`: seconds between them, `combo`: chance of another one straight away
// strength: `push`: how fast Fergs backs him down; `bull`: his speed against Fergs' body, `shove`: how much of it Fergs gives way, `post`: how often he backs Fergs down; `read`, `guess`: seconds and metres he is off on a rebound, `reach` how far he gets to it
// on the ball: `green`: how wide Fergs' green part is; `gap`: room he leaves; `lag`: seconds behind Fergs' moves; `bite`: how easily he falls for fakes and moves
// steals: `poke`: tries per second, `strip`: how many work. Blocks: `block`: chance, `late`: seconds his jump can be late, `long`: his reach
// speed: `legs`, and `quick`: his first step, and how soon he is back on his feet. Stamina: `tires`: points all the other ratings lose per minute of play
export const LEVELS = {
  worst: { name: 'Worst ever', reject: 1, fumble: 1, rim: 0, mid: 0, deep: 0, rimCalm: 1.5, midCalm: 1.5, deepCalm: 1.5, fade: 0, range: 0, grip: 1, dribble: 3, every: 99, combo: 0, push: 4.5, bull: 0.3, shove: 0.3, post: 0, read: 2.5, guess: 4, reach: 0.35, green: 2.6, gap: 4, lag: 1.5, bite: 4, poke: 0.5, strip: 0, block: 0, late: 1, long: 1.1, legs: 0.3, quick: 4, tires: 40 },
  easy: { name: 'Easy', reject: 0.72, fumble: 0, rim: 0.7, mid: 0.7, deep: 0.7, rimCalm: 1, midCalm: 1, deepCalm: 1, fade: 0.06, range: 0, grip: 0.58, dribble: 4.4, every: 6, combo: 0, push: 2.5, bull: 0.64, shove: 0.62, post: 0.06, read: 0.35, guess: 1.2, reach: 0.85, green: 1.4, gap: 1.7, lag: 0.24, bite: 1.35, poke: 0.3, strip: 0.2, block: 0.25, late: 0.32, long: 1.45, legs: 0.86, quick: 9, tires: 11 },
  normal: { name: 'Normal', reject: 0.58, fumble: 0, rim: 1, mid: 1, deep: 1, rimCalm: 1, midCalm: 1, deepCalm: 1, fade: 0.12, range: 0.2, grip: 0.42, dribble: 5, every: 3, combo: 0.1, push: 2.1, bull: 0.72, shove: 0.7, post: 0.14, read: 0.12, guess: 0.7, reach: 0.85, green: 1, gap: 1.3, lag: 0.12, bite: 1, poke: 0.5, strip: 0.4, block: 0.5, late: 0.26, long: 1.5, legs: 1, quick: 11, tires: 7 },
  hard: { name: 'Hard', reject: 0.48, fumble: 0, rim: 1.14, mid: 1.14, deep: 1.14, rimCalm: 1, midCalm: 1, deepCalm: 1, fade: 0.2, range: 0.5, grip: 0.33, dribble: 5.6, every: 2, combo: 0.25, push: 1.7, bull: 0.78, shove: 0.74, post: 0.2, read: 0.07, guess: 0.45, reach: 0.85, green: 0.8, gap: 1.15, lag: 0.08, bite: 0.75, poke: 0.75, strip: 0.54, block: 0.62, late: 0.22, long: 1.53, legs: 1.07, quick: 12, tires: 5 },
  allstar: { name: 'All-Star', reject: 0.4, fumble: 0, rim: 1.27, mid: 1.27, deep: 1.27, rimCalm: 1, midCalm: 1, deepCalm: 1, fade: 0.3, range: 1, grip: 0.25, dribble: 6.2, every: 1.3, combo: 0.4, push: 1.35, bull: 0.85, shove: 0.8, post: 0.28, read: 0.04, guess: 0.25, reach: 0.85, green: 0.62, gap: 1.05, lag: 0.05, bite: 0.5, poke: 1, strip: 0.66, block: 0.74, late: 0.18, long: 1.57, legs: 1.14, quick: 13.5, tires: 3 },
  best: { name: 'Best ever', reject: 0, fumble: 0, rim: 1.78, mid: 1.78, deep: 1.78, rimCalm: 0, midCalm: 0, deepCalm: 0, fade: 0.5, range: 2.2, grip: 0.03, dribble: 8, every: 0.4, combo: 0.8, push: 0.3, bull: 1.15, shove: 0.97, post: 0.5, read: 0, guess: 0, reach: 1.3, green: 0.3, gap: 0.9, lag: 0.01, bite: 0, poke: 3, strip: 1, block: 1, late: 0.08, long: 1.8, legs: 1.4, quick: 20, tires: 0 },
};
// Each of his skills is rated 0 to 100 and sets these numbers; the levels are the marks at 0, 30, 50, 70, 90 and 100
export const SKILLS = {
  finishing: { group: 'Scoring', name: 'Finishing', sets: ['rim', 'rimCalm', 'reject', 'fumble'] },
  mid: { group: 'Scoring', name: 'Mid-range', sets: ['mid', 'midCalm', 'fade'] },
  three: { group: 'Scoring', name: 'Three-point', sets: ['deep', 'deepCalm', 'range'] },
  handling: { group: 'Creation', name: 'Ball handling', sets: ['grip', 'dribble', 'every', 'combo'] },
  strength: { group: 'Creation', name: 'Strength', sets: ['push', 'bull', 'shove', 'post', 'read', 'guess', 'reach'] },
  onball: { group: 'Defense', name: 'On-ball defense', sets: ['green', 'gap', 'lag', 'bite'] },
  steal: { group: 'Defense', name: 'Steal', sets: ['poke', 'strip'] },
  block: { group: 'Defense', name: 'Block', sets: ['block', 'late', 'long'] },
  speed: { group: 'Physical', name: 'Speed', sets: ['legs', 'quick'] },
  stamina: { group: 'Physical', name: 'Stamina', sets: ['tires'] },
};
export const MARK = { worst: 0, easy: 30, normal: 50, hard: 70, allstar: 90, best: 100 };
const SPENT = 60; // the most points he can lose by getting tired
export const rated = (n) => Object.fromEntries(Object.keys(SKILLS).map((k) => [k, n]));
// the name of a level if all ratings are at its mark, else null
export const levelOf = (r) => Object.keys(MARK).find((l) => Object.values(r).every((n) => n === MARK[l])) || null;
export function skilled(r) {
  const at = Object.values(MARK), marks = Object.keys(MARK).map((l) => LEVELS[l]), o = { name: LEVELS[levelOf(r)]?.name || 'Custom' };
  for (const [k, { sets }] of Object.entries(SKILLS)) for (const a of sets) {
    let i = 0; while (i < at.length - 2 && r[k] >= at[i + 1]) i++; const x = (r[k] - at[i]) / (at[i + 1] - at[i]); o[a] = marks[i][a] + (marks[i + 1][a] - marks[i][a]) * x;
  }
  return o;
}
export const COURT = { back: -1.575, front: 12.4, side: 7.62 };
const G = 9.8, STEP = 1 / 240, HAND = { F: 1.12, D: 1.42 }, HANG = 0.56, JUMP = 5.4, FALL = 14;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), other = (w) => (w === 'F' ? 'D' : 'F');
// Fergs' dribble moves [seconds, speed, chance to put Duke Bear on the floor], and his ways to the rim: seconds in the air
export const MOVES = { cross: [0.28, 6.6, 0.24], behind: [0.3, 5.4, 0.2], spin: [0.46, 5.2, 0.16], back: [0.26, 6.2, 0.18] };
const FLIGHT = { two: 0.55, tomahawk: 0.55, windmill: 0.68, spin360: 0.7, frog: 0.72, layup: 0.52 };
// The glass with its frame, its mount and the clock on top, as boxes [from, to] of u, y, v
export const BOARD = [[[-0.46, 2.78, -0.94], [-0.35, 3.99, 0.94]], [[-0.82, 3.14, -0.26], [-0.42, 3.66, 0.26]], [[-0.61, 4.04, -0.41], [-0.4, 4.52, 0.41]]];
const GIRTH = 0.74, TALL = { F: 1.02, D: 1.1 }, WIDE = { F: 0.25, D: 0.4 }; // how near they get to each other, and the size of each one
const STEEP = { F: 1.05, D: 0.85 }; // how far round the side of the rim, in radians, a dunk can end
const player = () => ({ twist: 0, move: null, hand: 1, down: 0, u: 0, v: 0, y: 0, vu: 0, vv: 0, vy: 0, face: 0, stun: 0, slam: null, wind: 0 });

export class Match {
  // ratings: as made by rated(), or the name of a level
  constructor(ratings = 'normal', rnd = Math.random) { this.ratings = typeof ratings === 'string' ? rated(MARK[ratings] ?? 50) : ratings; this.level = skilled(this.ratings); this.rnd = rnd; this.events = []; this.F = player(); this.D = player(); this.ball = { u: 0, v: 0, y: 1, vu: 0, vv: 0, vy: 0 }; this.reset(); }
  reset() { this.fresh = 1; this.score = { F: 0, D: 0 }; this.time = 0; this.played = 0; this.lost = 0; this.winner = null; this.check('F'); }
  // the longer they play the worse Duke Bear gets at everything, as fast as his stamina lets him
  tire(dt) {
    const was = Math.floor(this.played); this.played += dt; if (Math.floor(this.played) === was) return;
    this.lost = Math.min(SPENT, skilled(this.ratings).tires * this.played / 60); if (!this.lost) return;
    const name = this.level.name, r = { ...this.ratings }; for (const k in r) if (k !== 'stamina') r[k] = Math.max(0, r[k] - this.lost); this.level = skilled(r); this.level.name = name;
  }
  get energy() { return 1 - this.lost / SPENT; }
  // seconds Duke Bear needs to get over something
  daze(secs) { return secs * clamp(11 / this.level.quick, 0.5, 2); }
  say(...e) { this.events.push(e); }
  // out of the backboard: the way out of `box` for a ball at b, or null
  hit(b, [lo, hi]) {
    const q = [b.u, b.y, b.v], c = q.map((x, i) => clamp(x, lo[i], hi[i])), d = q.map((x, i) => x - c[i]), l = Math.hypot(...d);
    if (l >= BALL_R) return null; if (l > 1e-6) return { n: d.map((x) => x / l), push: BALL_R - l };
    const f = b.u > (lo[0] + hi[0]) / 2; return { n: [f ? 1 : -1, 0, 0], push: (f ? hi[0] - b.u : b.u - lo[0]) + BALL_R };
  }
  // a body high enough to reach the glass stays on its own side of it
  offGlass(w) {
    const p = this[w], [lo, hi] = BOARD[0], r = WIDE[w]; if (p.y + TALL[w] < lo[1] || p.y > hi[1] || Math.abs(p.v) > hi[2] + r) return;
    if (p.u > (lo[0] + hi[0]) / 2) p.u = Math.max(p.u, hi[0] + r); else p.u = Math.min(p.u, lo[0] - r);
  }
  // they are solid: neither walks, jumps or lands through the other
  apartFrom(dt) {
    const { F, D } = this, share = F.slam ? 0 : D.slam ? 1 : F.post ? 0.1 : F.move ? 0.3 : this.has === 'D' ? this.level.shove : 0.7; // how much of it Fergs gives way
    for (let i = 0; i < 6; i++) {
      for (const w of ['F', 'D']) { const p = this[w]; p.u = clamp(p.u, COURT.back + 0.3, COURT.front - 0.3); p.v = clamp(p.v, -COURT.side + 0.3, COURT.side - 0.3); this.offGlass(w); }
      const gap = this.apart(), dy = Math.abs(F.y - D.y); if (gap >= GIRTH - 1e-4 || dy > 1.7) return;
      const k = dy > 1.12 ? Math.min(GIRTH - gap, i ? 0 : dt * 5) : GIRTH - gap; // one comes down on the other: he is eased aside in time
      let nu = (F.u - D.u) / (gap || 1), nv = (F.v - D.v) / (gap || 1); if (gap < 1e-3) { nu = 0; nv = 1; }
      const f = i < 2 ? share : i < 4 ? 1 - share : 0.5; if (i > 1) { const t = 0.5 * (this.F.v >= this.D.v ? 1 : -1); nv += t; const l = Math.hypot(nu, nv) || 1; nu /= l; nv /= l; } // against the glass or a line: slide along it
      F.u += nu * k * f; F.v += nv * k * f; D.u -= nu * k * (1 - f); D.v -= nv * k * (1 - f);
    }
  }
  dist(p) { return Math.hypot(p.u, p.v); }
  apart() { return Math.hypot(this.F.u - this.D.u, this.F.v - this.D.v); }
  // how much the other one is in the way of a shot, 0 to 1
  contest() { return clamp((2.4 - this.apart()) / 1.4, 0, 1) * (this.D.down > 0 ? 0 : this.charge && this.style === 'fade' ? 0.8 : this.charge && this.style === 'hook' ? 0.5 : 1); }
  // half the width of the green part of the bar: narrower from far out, and narrowest for a fadeaway from there
  window() {
    const d = this.dist(this.F), deep = Math.max(0, d - 7.7), fade = this.style === 'fade' ? 0.8 - 0.4 * clamp((d - 5) / 3, 0, 1) : 1;
    return Math.max(0.012, clamp(0.13 - 0.0065 * d, 0.055, 0.115) * Math.max(0.12, 1 - 0.38 * deep) * (1 - 0.48 * this.contest()) * fade * this.level.green);
  }

  // the ball goes to `who` at the top of the arc, the other one in front
  check(who) {
    this.phase = 'check'; this.handT = 0.8; this.wait = 0.9; this.has = who; this.clock = CLOCK; this.charge = 0; this.armed = false; this.shot = null; this.stealT = 0; this.clear = null; this.leap = 0; this.style = null; this.moveT = 0; this.stepped = 0; this.hopped = false; this.breath = 1; this.winded = false;
    for (const w of ['F', 'D']) Object.assign(this[w], player(), { u: w === who ? 8.4 : w === 'D' ? 6.4 : 5.4, face: w === who ? Math.PI : 0 });
    this.seen = { u: this.F.u, v: this.F.v }; this.plan = null; this.from = null;
  }
  points(who) { return this.dist(this[who]) > ARC || Math.abs(this[who].v) > 6.6 ? 3 : 2; }

  // the ball leaves the hand of `who` for the rim, `off` metres too long and `side` metres too far left
  launch(who, off, side, lift = 0) {
    const p = this[who], b = this.ball, d = this.dist(p) || 1, du = -p.u / d, dv = -p.v / d;
    if (who === 'F') Object.assign(b, { u: p.u + du * 0.2, v: p.v + dv * 0.2, y: p.y + HAND.F }); // Duke Bear's leaves from his hand
    const tu = du * off - dv * side, tv = dv * off + du * side, top = Math.max(RIM_Y, b.y) + 0.85 + 0.13 * d + lift;
    b.vy = Math.sqrt(2 * G * (top - b.y)); const t = b.vy / G + Math.sqrt(2 * (top - RIM_Y) / G);
    b.vu = (tu - b.u) / t; b.vv = (tv - b.v) / t;
    this.shot = { who, points: this.points(who), touched: false, t: 0, style: who === 'F' ? this.style : null }; this.has = null; this.charge = 0; this.F.post = false; this.say('shoot', who);
    // blocked: the other one is up in the air right in front
    const o = this[other(who)];
    if (this.apart() < (who === 'F' ? this.level.long : 1.5) && o.y > 0.22 && this.rnd() < (who === 'F' ? (this.style === 'layup' || this.style === 'floater' ? 0.22 : this.style === 'hook' ? 0.16 : this.style === 'fade' ? 0.42 : 0.5) * 2 * this.level.block * (this.dist(p) > 5 ? 0.55 : 1) : this.level.reject)) this.swat(who);
  }
  swat(who) {
    const p = this[who], d = this.dist(p) || 1, b = this.ball;
    Object.assign(b, { vu: p.u / d * 2.6 + this.rnd() - 0.5, vv: p.v / d * 2.6 + (this.rnd() - 0.5) * 4, vy: 2.2 }); this.shot.touched = true; this.has = null; this.say('block', other(who));
  }
  slam(who, style = 'two') { const p = this[who]; if (who === 'D') { p.move = null; p.twist = 0; p.post = false; } p.slam = { post: p.post, t: 0, u: p.u, v: p.v, met: false, style, side: Math.sign(p.vv || this.rnd() - 0.5) }; if (who === 'F') { this.style = style; p.move = null; p.twist = 0; p.post = false; } this.charge = 0; this.say('leap', who); }

  // inp: {u, v} where Fergs wants to go (at most 1 long), shoot, post and sprint: held, steal: just pressed
  update(dt, inp) {
    this.time += dt;
    const { F, D } = this;
    if (!inp.shoot) this.armed = true;
    if (this.phase === 'check') { if ((this.wait -= dt) <= 0) this.phase = 'play'; this.carry(); return; }
    if (this.phase === 'over') return;
    if (this.phase === 'scored') {
      this.fly(dt); this.body(F, dt, 0, 0, 4); this.body(D, dt, 0, 0, 4); this.apartFrom(dt);
      if ((this.wait -= dt) <= 0) { if (Math.max(this.score.F, this.score.D) >= WIN) { this.phase = 'over'; this.winner = this.score.F > this.score.D ? 'F' : 'D'; this.say('over', this.winner); } else this.check(other(this.scorer)); }
      return;
    }
    if (this.has && (this.clock -= dt) <= 0 && !F.slam && !D.slam && !D.wind && !this.charge) { this.say('clock', this.has); this.check(other(this.has)); return; }
    this.tire(dt); this.fergs(dt, inp); if (this.phase !== 'play') return;
    this.duke(dt); if (this.phase !== 'play') return;
    this.apartFrom(dt);
    if (this.clear && (this.has !== this.clear || this.points(this.clear) === 3)) { if (this.has === this.clear) { this.say('cleared', this.clear); this.clock = CLOCK; } this.clear = null; this.plan = null; }
    if (this.has) this.carry(dt); else { this.fly(dt); if (this.phase === 'play') this.loose(); }
  }
  body(p, dt, wu, wv, speed) {
    if (p.stun > 0) { p.stun -= dt; wu = wv = 0; }
    const k = Math.min(1, (p.y > 0 ? 2.5 : p === this.D ? this.level.quick : 11) * dt); p.vu += (wu * speed - p.vu) * k; p.vv += (wv * speed - p.vv) * k;
    p.u += p.vu * dt; p.v += p.vv * dt;
    if (p.y > 0 || p.vy > 0) { p.vy -= FALL * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = p.vy = 0; this.say('land', p === this.F ? 'F' : 'D'); } }
  }
  turn(p, to, dt) { p.face += Math.atan2(Math.sin(to - p.face), Math.cos(to - p.face)) * Math.min(1, dt * 11); }
  // a leap to the rim, with the ball in hand
  soar(who, dt) {
    const p = this[who], s = p.slam, o = this[other(who)], L = Math.hypot(s.u, s.v) || 1, side = clamp(Math.atan2(s.v, s.u), -STEEP[who], STEEP[who]), off = who === 'D' ? HANG : 0.42, gu = Math.cos(side) * off, gv = Math.sin(side) * off;
    s.t += dt / (FLIGHT[s.style] + (who === 'D' ? 0.12 : 0)); const k = Math.min(1, s.t);
    if (s.style === 'layup') { // past the side of the rim, and the ball laid up softly
      const a = clamp(Math.atan2(s.v, s.u) + s.side * 0.55, -1.3, 1.3), k2 = k * k * (3 - 2 * k); p.u = s.u + (Math.cos(a) * 0.95 - s.u) * k2; p.v = s.v + (Math.sin(a) * 0.95 - s.v) * k2; p.y = 1.05 * Math.sin(k * Math.PI * 0.62); p.face = Math.atan2(-p.v, -p.u);
      if (k >= 0.8) { p.slam = null; p.vy = 0.4; p.vu *= 0.3; p.vv *= 0.3; const good = this.rnd() < 0.93 - 0.25 * this.contest(); this.carry(); this.launch(who, good ? 0 : 0.3, good ? 0 : (this.rnd() - 0.5) * 0.3); }
      return;
    }
    if (s.style === 'spin360') p.twist = Math.PI * 2 * Math.min(1, k / 0.8);
    const h = s.u < 0.5 ? Math.min(1, k / 0.5) : k; p.u = s.u + (gu - s.u) * h; p.v = s.v + (gv - s.v) * h; /* from behind the glass: under it first, then up */ p.y = 2.05 * Math.sin(k * Math.PI * 0.55); p.face = Math.atan2(-p.v, -p.u);
    if (who === 'D' && !s.met && s.t > 0.25 && s.t < 0.9 && this.apart() < 1.5 && o.y > 0.2) { // Fergs is up there with him
      s.met = true; if (this.rnd() < this.level.reject) { this.shot = { who, points: 2, touched: true, t: 0 }; Object.assign(this.ball, { u: p.u, v: p.v, y: p.y + 1.1 }); p.slam = null; this.swat(who); return; }
    }
    if (who === 'F' && !s.met && s.t > 0.45) { s.met = true; const up = this.rnd() < 0.84 * this.level.block * (s.post ? 0.55 : 1); if (this.apart() < this.level.long - 0.15 && up) { this.shot = { who, points: 2, touched: true, t: 0 }; Object.assign(this.ball, { u: p.u, v: p.v, y: p.y + 1.1 }); p.slam = null; o.vy = JUMP; o.y = 0.01; this.swat(who); return; } }
    if (s.t >= 1 && who === 'D' && this.rnd() < this.level.fumble) { // off the back of the rim, and away
      p.slam = null; p.vy = p.vu = p.vv = 0; this.shot = { who, points: 2, touched: true, t: 0 }; this.has = null; this.say('rim', 5);
      Object.assign(this.ball, { u: 0.5, v: 0, y: RIM_Y + 0.3, vu: 2 + this.rnd() * 2.5, vv: (this.rnd() - 0.5) * 4, vy: 2.5 }); return;
    }
    if (s.t >= 1) { p.slam = null; p.twist = 0; p.vy = 0; p.vu = p.vv = 0; this.shot = { who, points: 2, touched: true, t: 0, style: s.style }; this.has = null; Object.assign(this.ball, { u: 0, v: 0, y: RIM_Y - 0.05, vu: 0, vv: 0, vy: -5 }); this.basket(true); }
  }

  fergs(dt, inp) {
    const { F, D } = this, mine = this.has === 'F'; this.stealT -= dt; this.moveT -= dt; this.stepped -= dt; this.fresh = Math.min(1, this.fresh + dt * 0.12); D.down = Math.max(0, D.down - dt);
    if (F.slam) { this.soar('F', dt); return; }
    let len = Math.hypot(inp.u, inp.v), wu = inp.u, wv = inp.v; if (len > 1) { wu /= len; wv /= len; len = 1; }
    if (F.move) { this.trick(dt); return; }
    const r = this.dist(F) || 1, in_ = -(F.vu * F.u + F.vv * F.v) / r; // how fast he is going at the basket
    if (this.charge && this.style === 'fade' && F.y > 0) { F.vu = F.u / r * 2.1; F.vv = F.v / r * 2.1; }
    // back to the basket: he leans on Duke Bear and shoves him towards the rim
    const post = mine && !!inp.post && !this.clear && !this.charge && F.y === 0 && F.stun <= 0; if (post && !F.post) this.say('post'); if (mine) F.post = post || (!!this.charge && F.post); const push = post && this.leaning();
    F.sprint = !!inp.sprint && !post && !this.charge && !this.winded && len > 0.3 && F.y === 0 && F.stun <= 0; const dash = F.sprint ? DASH : 1;
    this.breath = clamp(this.breath + (F.sprint ? -dt / TIRE : dt / REST), 0, 1); if (!this.breath) this.winded = true; else if (this.breath > 0.3) this.winded = false;
    this.body(F, dt, wu, wv, post ? (push ? this.level.push : 2.9) : this.charge ? (this.style === 'floater' ? 2.6 : 1.3) : (mine ? 4.9 : 5.1) * dash);
    this.turn(F, this.charge ? Math.atan2(-F.v, -F.u) : post ? Math.atan2(F.v, F.u) : len > 0.1 ? Math.atan2(wv, wu) : mine ? Math.atan2(-F.v, -F.u) : Math.atan2(D.v - F.v, D.u - F.u), dt);
    if (mine) {
      if (inp.steal && !this.charge && this.moveT <= 0 && F.y === 0 && F.stun <= 0) { this.start(wu, wv, len); return; }
      if (this.clear) { if (inp.shoot && this.armed) { this.armed = false; this.say('clear'); } return; }
      if (inp.shoot && this.armed && F.stun <= 0) {
        if (!this.charge) { const away = (wu * F.u + wv * F.v) / r, lane = this.apart() > 1.5 || this.dist(D) > r || D.down > 0;
          if (F.y === 0 && (r < 2.1 || (r < 3.3 && in_ > 3.4 && lane))) { this.armed = false; this.slam('F', this.finish(r, wu, wv, away, lane)); return; }
          this.style = this.stepped > 0 ? 'step' : away > 0.45 ? 'fade' : F.post && r < 5.2 ? 'hook' : in_ > 2.4 && r < 4.7 ? 'floater' : 'jump';
          this.leap = 0.14 + this.rnd() * this.level.late; this.say('gather', 'F'); }
        this.charge += dt / 0.85;
        if (this.charge > 0.28 && F.y === 0 && !this.hopped) { F.vy = 4.3; F.y = 0.01; this.hopped = true; }
      }
      if (this.charge && !inp.shoot && this.charge < 0.2 && F.y === 0) { // only a tap: a pump fake
        this.charge = 0; this.armed = false; this.leap = 0; this.say('fake'); if (this.apart() < 2.3 && D.y === 0 && D.down <= 0 && this.rnd() < 0.65 * this.fresh * this.level.bite) { D.vy = JUMP; D.y = 0.01; } this.fresh *= 0.55; return;
      }
      if (this.charge && (!inp.shoot || this.charge >= 1)) {
        const e = this.charge - IDEAL, w = this.window(), miss = Math.abs(e) - w; this.armed = false; this.hopped = false; this.last = miss <= 0 ? 'good' : e < 0 ? 'early' : 'late';
        this.say('release', this.last);
        if (miss <= 0) this.launch('F', (this.rnd() - 0.5) * 0.05, (this.rnd() - 0.5) * 0.05, this.style === 'floater' || this.style === 'hook' ? 0.6 : 0);
        else this.launch('F', Math.sign(e) * Math.min(0.75, 0.15 + miss * 1.7 + 0.05 * clamp(this.dist(F) - 7.9, 0, 3)), (this.rnd() - 0.5) * 0.16);
      }
      return;
    }
    // without the ball: jump to block or rebound, or reach for it
    if (inp.shoot && this.armed && F.y === 0 && F.stun <= 0) { F.vy = JUMP; F.y = 0.01; this.armed = false; this.say('jump', 'F'); }
    if (inp.steal && this.has === 'D' && this.stealT <= 0 && !D.slam) {
      this.stealT = 0.85; this.say('reach', 'F');
      if (this.apart() < 1.35 && this.rnd() < (D.wind ? 0.36 : 1) * this.level.grip * (D.post ? 0.5 : 1)) this.rob('F'); else F.stun = 0.35;
    }
  }

  // is Duke Bear right behind his back, between him and the basket?
  leaning() { const { F, D } = this, r = this.dist(F) || 1; return this.apart() < 1.05 && ((D.u - F.u) * -F.u + (D.v - F.v) * -F.v) / (r * (this.apart() || 1)) > 0.3; }

  // E with the ball: which dribble move, from where he is heading
  start(wu, wv, len) {
    const { F, D } = this, r = this.dist(F) || 1, iu = -F.u / r, iv = -F.v / r, ahead = len > 0.1 ? wu * iu + wv * iv : 0, across = len > 0.1 ? wv * iu - wu * iv : 0;
    const roll = F.post && this.leaning(); F.post = false; // out of the post he rolls off Duke Bear's back
    const name = roll ? 'spin' : len <= 0.1 ? 'behind' : ahead < -0.6 ? 'back' : ahead > 0.75 ? 'spin' : 'cross', side = Math.abs(across) > 0.3 ? Math.sign(across) : F.hand, [secs, speed, floor] = MOVES[name];
    // straight at the basket he goes round whichever side of Duke Bear is open
    const past = roll && Math.abs(across) > 0.3 ? side : name === 'spin' ? Math.sign(-((D.v - F.v) * iu - (D.u - F.u) * iv)) || side : side, f = { cross: 0.45, behind: 0.15, spin: 0.8, back: -1 }[name], q = name === 'back' ? 0 : Math.sqrt(1 - f * f) * past;
    F.move = { name, t: 0, secs, u: (iu * f - iv * q) * speed, v: (iv * f + iu * q) * speed, side: past, from: F.hand }; if (name !== 'back') F.hand = -F.hand; this.moveT = secs + 0.4; this.say('move', name);
    if (this.apart() < 1.9 && D.y === 0 && D.down <= 0 && this.rnd() < floor * this.fresh * this.level.bite) { D.stun = D.down = this.daze(1.15); D.vu = D.vv = 0; this.say('ankles'); }
    else if (roll && D.down <= 0) D.stun = Math.max(D.stun, this.daze(0.3 * this.level.bite)); // he was leaning the wrong way
    this.fresh *= 0.6;
  }
  trick(dt) {
    const { F } = this, m = F.move; m.t += dt; const k = Math.min(1, m.t / m.secs), e = 1 - 0.55 * k * k; F.vu = m.u * e; F.vv = m.v * e; F.u += F.vu * dt; F.v += F.vv * dt;
    if (m.name === 'spin') F.twist = m.side * Math.PI * 2 * k * k * (3 - 2 * k); this.turn(F, Math.atan2(-F.v, -F.u), dt);
    if (k >= 1) { F.move = null; F.twist = 0; if (m.name === 'back') { F.vu = F.vv = 0; this.stepped = 0.7; } }
  }
  // how he finishes at the rim: from far out a frog's leap, sideways or in traffic a layup, else one of the dunks
  finish(r, wu, wv, away, lane) {
    if (r >= 2.35) return 'frog';
    const across = Math.abs(wu * this.F.v - wv * this.F.u) / (r || 1); if (across > 0.6 || (away > 0.3 && r > 0.8)) return 'layup';
    const all = lane ? ['two', 'tomahawk', 'windmill', 'spin360'] : ['two', 'tomahawk'], left = all.filter((s) => s !== this.lastDunk); return (this.lastDunk = left[Math.floor(this.rnd() * left.length)]);
  }

  duke(dt) {
    const { F, D } = this, r = this.dist(D);
    if (D.slam) { this.soar('D', dt); return; }
    if (this.has === 'D') {
      this.handT -= dt; if (D.move) { this.juke(dt); return; }
      if (D.wind) { // going up for a shot
        D.wind += dt; const back = D.fade && D.y > 0; if (back) { D.vu = D.u / (r || 1) * 1.9; D.vv = D.v / (r || 1) * 1.9; } this.body(D, dt, 0, 0, 0); this.turn(D, Math.atan2(-D.v, -D.u), dt);
        if (D.dunk) { if (D.wind > 0.26) { D.wind = 0; D.dunk = false; this.slam('D'); } return; } // the ball goes up first: time to jump
        if (D.wind > 0.2 && D.y === 0 && !D.up) { D.vy = 4; D.y = 0.01; D.up = true; }
        if (D.wind > 0.48) {
          const kind = D.hook ? 'mid' : r < 2.6 ? 'rim' : this.points('D') === 3 ? 'deep' : 'mid', aim = this.level[kind], calm = this.level[`${kind}Calm`], c = this.contest() * (D.fade || D.hook ? 0.65 : 1);
          const base = Math.min(0.99, { rim: 0.88, mid: 0.72, deep: 0.56 }[kind] * aim) * (1 - 0.08 * calm * Math.max(0, r - 7.4)), good = this.rnd() < base * (1 - (kind === 'rim' ? 0.4 : 0.3) * calm * c), style = D.hook ? 'hook' : D.fade ? 'fade' : null; D.wind = 0; D.up = D.fade = D.hook = false;
          this.launch('D', good ? (this.rnd() - 0.5) * 0.05 : (this.rnd() < 0.5 ? -1 : 1) * (0.24 + this.rnd() * 0.2 + Math.max(0, 0.7 - aim) * 1.6), good ? 0 : (this.rnd() - 0.5) * 0.3); if (this.shot) this.shot.style = style;
        }
        return;
      }
      if (this.clear) { const a = Math.atan2(D.v, Math.max(D.u, 0.4)); this.plan = { u: Math.cos(a) * 7.3, v: clamp(Math.sin(a) * 7.3, -6.4, 6.4), side: this.plan?.side || 1, t: 0, there: 0 }; }
      if (!this.plan) { const to = this.pick(), a = (this.rnd() - 0.5) * 2.1; this.plan = { u: Math.cos(a) * to, v: Math.sin(a) * to, side: this.rnd() < 0.5 ? -1 : 1, t: 0, there: 0 }; }
      const P = this.plan; P.t += dt;
      let gu = P.u - D.u, gv = P.v - D.v; const L = Math.hypot(gu, gv); gu /= L || 1; gv /= L || 1;
      const fu = F.u - D.u, fv = F.v - D.v, fd = Math.hypot(fu, fv) || 1;
      const wall = fd < 1.35 && F.y < 0.3 && this.dist(F) < r && -(fu * D.u + fv * D.v) / (fd * r) > 0.5; // Fergs stands between him and the basket
      const ahead = (fu * gu + fv * gv) / fd > 0.25;
      if (wall && r < 6 && !P.asked && !this.clear && D.stun <= 0) { P.asked = true; if (this.rnd() < this.level.post) { P.post = D.post = true; P.back = 0; this.say('post', 'D'); } }
      if (P.post) { // his back to the basket, he shoves Fergs towards it; then a dunk, or a hook shot over him
        P.back += dt; this.body(D, dt, -D.u / (r || 1), -D.v / (r || 1), 3.4 * this.level.legs * this.level.bull); this.turn(D, Math.atan2(D.v, D.u), dt);
        if (r < 1.95 && D.u >= -0.05 && D.stun <= 0) { D.post = false; D.dunk = true; D.wind = 0.001; this.say('gather', 'D'); } else if ((P.back > 1.5 || this.clock < 2.2) && r < 6 && D.stun <= 0) { D.post = false; D.hook = true; D.wind = 0.001; this.say('gather', 'D'); } else if (fd > 1.9 || P.back > 2.6 || D.u < -0.05) { P.post = D.post = false; }
        return;
      }
      if (ahead && fd < 1.6 && this.handT <= 0 && D.stun <= 0 && D.y === 0 && L > 0.8) { this.dodge(gu, gv, P.side); return; }
      if (fd < 1.7 && (fu * gu + fv * gv) / fd > 0.25) { const k = 1.3 * (1.9 - fd); gu += -fv / fd * P.side * k; gv += fu / fd * P.side * k; const q = Math.hypot(gu, gv) || 1; gu /= q; gv /= q; }
      this.body(D, dt, L > 0.25 ? gu : 0, L > 0.25 ? gv : 0, 4.2 * this.level.legs * (wall ? this.level.bull : 1)); this.turn(D, Math.atan2(-D.v, -D.u) * (L < 0.6) + Math.atan2(gv, gu) * (L >= 0.6), dt);
      if (D.stun > 0 || this.clear) return;
      if (r < 1.95 && D.u < -0.05) { this.plan = { u: 1.4, v: Math.sign(D.v || 1) * 1.1, side: P.side, t: P.t, there: 0 }; return; } // behind the glass: round to the front first
      if (r < 1.95) { D.dunk = this.apart() > 1.6 || this.rnd() < (wall ? 0.25 : 0.55); D.wind = 0.001; this.say('gather', 'D'); return; }
      if (L < 0.5) P.there += dt;
      if ((P.there && (this.apart() > 1.7 || P.there > 0.55)) || this.clock < 2.2) { D.fade = r > 2.6 && this.apart() < 1.7 && this.rnd() < this.level.fade; D.wind = 0.001; this.say('gather', 'D'); return; }
      if (P.t > 2.6) this.plan = null; // stopped: try something else
      return;
    }
    if (this.has === 'F') {
      // keeps between Fergs and the rim, a moment behind his moves
      const k = 1 - Math.exp(-dt / this.level.lag); this.seen.u += (F.u - this.seen.u) * k; this.seen.v += (F.v - this.seen.v) * k;
      const s = this.seen, d = Math.hypot(s.u, s.v) || 1, gap = this.charge ? 0.95 : F.post ? 0.7 : d > 10.6 ? 2 : this.level.gap, q = Math.max(0.5, d - gap), gu = s.u / d * q - D.u, gv = s.v / d * q - D.v, L = Math.hypot(gu, gv), g = Math.min(1, L * 2.5) / (L || 1);
      this.body(D, dt, gu * g, gv * g, (this.charge ? 5 : F.sprint ? 5.5 : 4.6) * this.level.legs); // out at him as soon as he goes up
      this.turn(D, Math.atan2(F.v - D.v, F.u - D.u), dt);
      if (this.leap > 0 && D.stun <= 0 && this.charge && (this.leap -= dt) <= 0 && D.y === 0 && this.apart() < 1.9) { D.vy = JUMP; D.y = 0.01; }
      if (!this.charge && !F.move && D.stun <= 0 && this.apart() < 0.95 && F.y === 0 && this.rnd() < this.level.poke * (F.post ? 0.07 : F.sprint ? 1.2 : 1) * dt) this.swipe();
      return;
    }
    // the ball is loose: to where it comes down
    // (he takes a moment to read the bounce, and never reads it quite right)
    const b = this.ball, s = this.shot; if (s.touched) { s.loose = (s.loose || 0) + dt; s.guess ??= [(this.rnd() - 0.5) * this.level.guess, (this.rnd() - 0.5) * this.level.guess]; }
    const l = this.landing(), k = s.touched && b.y > 0.5 && s.loose < 1.6 ? 1 : 0, gu = l.u + (s.guess?.[0] || 0) * k - D.u, gv = l.v + (s.guess?.[1] || 0) * k - D.v, L = Math.hypot(gu, gv), g = Math.min(1, L * 3) / (L || 1);
    const go = !s.touched ? 0.35 : s.loose < this.level.read ? 0 : 1; this.body(D, dt, gu * g * go, gv * g * go, CHASE * this.level.legs); this.turn(D, Math.atan2(b.v - D.v, b.u - D.u), dt);
  }

  // Duke Bear reaches for the ball: he gets it, or misses and is off balance for a moment
  swipe() {
    if (this.rnd() < this.level.strip) { this.rob('D'); return; }
    this.D.stun = this.daze(0.15); this.say('reach', 'D');
  }
  // how far from the rim he wants to shoot: more often from where he is good
  pick() {
    const l = this.level, a = [l.rim, l.mid, l.deep].map((x) => (x + 0.05) ** 3), w = [0.42 * a[0], 0.32 * a[1], 0.26 * a[2]]; let q = this.rnd() * (w[0] + w[1] + w[2]);
    if ((q -= w[0]) < 0) return 1.2; if ((q -= w[1]) < 0) return 3.6 + this.rnd() * 1.6; return 7.1 + this.rnd() * l.range;
  }
  // his own dribble moves: past Fergs on one side, and with good hands another one right after it
  dodge(gu, gv, side) {
    const spin = this.rnd() < 0.3, secs = spin ? 0.42 : 0.3, v = this.level.dribble; this.D.move = { name: spin ? 'spin' : 'cross', t: 0, secs, side, u: (gu * 0.55 - gv * side * 0.83) * v, v: (gv * 0.55 + gu * side * 0.83) * v }; this.say('dodge');
  }
  juke(dt) {
    const { F, D } = this, m = D.move; m.t += dt; const k = Math.min(1, m.t / m.secs), e = 1 - 0.5 * k * k; D.vu = m.u * e; D.vv = m.v * e; D.u += D.vu * dt; D.v += D.vv * dt; if (m.name === 'spin') D.twist = m.side * Math.PI * 2 * k * k * (3 - 2 * k);
    this.turn(D, Math.atan2(-D.v, -D.u), dt); if (k < 1 && D.stun <= 0) return;
    D.move = null; D.twist = 0; this.handT = this.level.every; const P = this.plan, r = this.dist(D) || 1;
    if (P && r > 2.2 && this.apart() < 1.5 && this.dist(F) < r && this.rnd() < this.level.combo) { P.side = -m.side; this.dodge(-D.u / r, -D.v / r, P.side); }
  }

  // where a loose ball will be when it is `h` above the floor on its way down
  landing(h = 1.2) { const b = this.ball, t = b.y > h ? (b.vy + Math.sqrt(b.vy * b.vy + 2 * G * (b.y - h))) / G : 0; return { u: b.u + b.vu * t, v: b.v + b.vv * t, t }; }
  // in somebody's hands; it takes a moment to get there from where it was caught or knocked away
  carry(dt = 0) {
    this.hold(); const f = this.from, b = this.ball;
    if (f) { if ((f.k -= dt / 0.16) <= 0) this.from = null; else for (const a of ['u', 'v', 'y']) b[a] += (f[a] - b[a]) * f.k; }
    const g = this[this.has].u > -0.4; for (const box of BOARD) if (this.hit(b, box)) b.u = g ? box[1][0] + BALL_R : box[0][0] - BALL_R; // on his side of the glass
  }
  // dribbled, or held high for a shot
  hold() {
    const p = this[this.has], b = this.ball;
    if (this.has === 'D' && p.slam) { // one arm: swung up beside his head, then over the rim and down
      const k = Math.min(1, p.slam.t), a = Math.min(1, k / 0.55), q = clamp((k - 0.5) / 0.38, 0, 1), w = q * q * (3 - 2 * q), c = Math.cos(p.face), s = Math.sin(p.face), out = 0.42 * (1 - a) + 0.02 * a + (HANG - 0.02) * w, side = -0.36 * (1 - w);
      b.u = p.u + c * out - s * side; b.v = p.v + s * out + c * side; b.y = p.y + 0.6 + 0.85 * a - 0.12 * w - Math.max(0, k - 0.88) * 1.9; b.vu = b.vv = b.vy = 0; return;
    }
    if (this.has === 'F' && (p.slam || p.move)) { this.show(p, b); return; }
    const up = this.has === 'F' ? this.charge > 0 || F_(p) : p.wind > 0 || F_(p), c = Math.cos(p.face + p.twist), s = Math.sin(p.face + p.twist);
    const still = this.phase === 'check', h = up ? HAND[this.has] : 0.62, swing = p.move && this.has === 'D' && p.move.name === 'cross' ? Math.cos(p.move.t / p.move.secs * Math.PI * 2) : 1, bounce = up || still ? 0 : Math.abs(Math.sin(this.time * 7.5)), side = still ? 0 : up ? (this.has === 'D' ? -0.33 : 0) : -0.34 * (this.has === 'F' ? p.hand : swing), out = this.has === 'D' ? (up ? 0.3 : 0.52) : up ? 0.1 : 0.4;
    if (!up && !still) { const n = Math.floor(this.time * 7.5 / Math.PI); if (n !== this.beat) { this.beat = n; this.say('dribble', this.has); } }
    b.u = p.u + c * out - s * side; b.v = p.v + s * out + c * side; b.y = up || still ? p.y + (still ? 0.6 : h) : BALL_R + (h - BALL_R) * bounce; b.vu = b.vv = b.vy = 0;
  }
  // the ball during Fergs' moves; `arm` is the angle of the ball arm, 0 down, a quarter turn ahead, a half turn up
  show(p, b) {
    let out, side, y; const m = p.move, s = p.slam, f = p.face + p.twist, ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    if (m) {
      const k = m.t / m.secs, a = m.from, low = 0.16 + 0.34 * Math.abs(Math.cos(k * Math.PI)); // one hard bounce from hand to hand
      if (m.name === 'spin') { out = 0.3; side = -0.3 * a; y = 0.5; } else if (m.name === 'back') { out = 0.36; side = -0.3 * a; y = 0.2 + 0.36 * k; } else { out = (m.name === 'behind' ? -0.36 : 0.42) * Math.sin(k * Math.PI) + 0.12; side = -0.34 * a * Math.cos(k * Math.PI); y = low; }
    } else {
      const k = Math.min(1, s.t), w = ease((k - 0.6) / 0.32), one = s.style !== 'two', drop = Math.max(0, k - 0.9) * 0.6; let arm = Math.PI * 0.98;
      if (s.style === 'windmill') arm = Math.PI * (0.5 - 1.5 * ease(k / 0.72)); else if (s.style === 'tomahawk') arm = Math.PI * (0.45 + 0.75 * ease(k / 0.6)); else if (s.style === 'layup') arm = Math.PI * (0.35 + 0.6 * ease(k / 0.75)); else arm = Math.PI * (0.4 + 0.58 * ease(k / 0.5));
      p.arm = arm; const R = 0.5; out = Math.sin(arm) * R; y = 0.56 - Math.cos(arm) * R; side = one ? -0.24 : 0;
      if (s.style !== 'layup') { out += (0.42 - out) * w; y += (1.14 - y) * w - drop; side *= 1 - w * 0.75; p.arm = arm + ((s.style === 'windmill' ? -Math.PI * 1.2 : Math.PI * 0.8) - arm) * w; } y += p.y;
    }
    const c = Math.cos(f), n = Math.sin(f); b.u = p.u + c * out - n * side; b.v = p.v + n * out + c * side; b.y = Math.max(BALL_R, y); b.vu = b.vv = b.vy = 0;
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
      for (const box of BOARD) { const h = this.hit(b, box); if (h) { const v = knock(h.n[0], h.n[1], h.n[2], h.push, 0.6); if (s) s.touched = true; if (v > 0.6) this.say('board', v); } }
      if (this.phase === 'play' && s && was >= RIM_Y && b.y < RIM_Y && Math.hypot(b.u, b.v) < RIM_R - 0.02) { this.basket(false); }
      if (this.phase === 'scored' && b.y > 2.4 && b.y < RIM_Y) { b.vu *= 0.97; b.vv *= 0.97; b.vy = Math.max(b.vy, -3.2); } // the net holds it back
      if (b.y < BALL_R) { b.y = BALL_R; if (b.vy < -0.5) this.say('bounce', -b.vy); b.vy = -b.vy * 0.72; b.vu *= 0.86; b.vv *= 0.86; if (s) s.touched = true; }
    }
  }
  basket(dunk) { const s = this.shot; this.score[s.who] += s.points; this.scorer = s.who; this.phase = 'scored'; this.wait = 1.7; this.say('score', s.who, s.points, dunk, s.style); }
  loose() {
    const b = this.ball, s = this.shot;
    if (b.u < COURT.back || b.u > COURT.front || Math.abs(b.v) > COURT.side) { this.say('out'); this.check(other(s.who)); return; }
    if (!(s.touched || (b.y < 2.3 && b.vy < 0)) || s.t < 0.3) return;
    let best = null, bd = 9;
    for (const w of ['F', 'D']) { const p = this[w], d = Math.hypot(p.u - b.u, p.v - b.v), reach = w === 'F' ? [p.y > 0.1 ? 1.2 : 0.95, p.y > 0.1 ? 1.7 : 1.4] : [this.level.reach, 1.4], q = d - (w === 'F' ? (p.y > 0.1 ? 0.45 : 0.1) : this.level.reach - 0.85); if (p.stun <= 0 && d < reach[0] && b.y < p.y + reach[1] && q < bd) { best = w; bd = q; } }
    if (!best) return;
    if (best !== s.who) this.clear = best; // it has to go back out past the arc before he may shoot
    this.take(best); this.say('catch', best);
  }
  // `who` knocks the ball out of the other one's hands and plays on with it
  rob(who) { const o = this[other(who)]; this.clear = this.points(who) === 3 ? null : who; this.take(who); o.stun = who === 'F' ? 0.75 : 0.5; this.say('steal', who); }
  // the ball is now in the hands of `best`
  take(best) {
    const b = this.ball; this.from = { u: b.u, v: b.v, y: b.y, k: 1 }; this.stealT = 0.9; this.leap = 0; this.stepped = 0;
    this.has = best; this.shot = null; this.clock = CLOCK; this.charge = 0; this.armed = false; this.style = null; this.hopped = false; this.F.move = null; this.F.post = false; this.F.twist = 0; Object.assign(this.D, { move: null, twist: 0, post: false, fade: false, hook: false }); this.handT = 0.5; this.moveT = 0.15; this.plan = null; this.D.wind = 0; this.D.up = this.D.dunk = false; this.seen = { u: this.F.u, v: this.F.v };
  }
}
const F_ = (p) => !!p.slam;
