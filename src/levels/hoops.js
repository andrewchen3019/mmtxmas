// One-on-one against Duke Bear on Coach K Court: the way it looks, sounds and is controlled. The rules, the ball and
// Duke Bear's play are in hoopsMatch.js, the instant replay in hoopsReplay.js, the stadium in duke/cameron.js.
// The first win of a visit pays PRIZE health potions.
import * as THREE from 'three';
import { makePlush, plushReady, animateResident, thinPlush, rigStanding, stand, aimArm } from '../plush.js';
import { RESIDENTS } from '../residents.js';
import { animateFergs } from '../models.js';
import { input } from '../input.js';
import { touch } from '../touch.js';
import { audio } from '../audio.js';
import { ui } from '../ui.js';
import { Match, LEVELS, SKILLS, MARK, rated, levelOf, IDEAL, WIN, BALL_R } from './hoopsMatch.js';
import { Tape } from './hoopsReplay.js';

const PRIZE = 3, HOME = [3.6, 0]; // where Duke Bear waits, from the middle of the court
export const HOOPS_CONTROLS = [['W A S D', 'Move'], ['Space', 'Hold to shoot, let go in the green. On the run: floater. Backing away: fadeaway'], ['Space', 'Tap: pump fake'], ['Space', 'Close to the basket: dunk, or a layup if moving sideways'], ['E', 'With the ball: crossover, with W a spin, with S a step-back, standing still behind the back'], ['Shift', 'Sprint, until he is out of breath.'], ['C', 'Hold with the ball: post up, and back Duke Bear down with W. Then Space for a hook shot or a dunk, E to roll off him'], ['Space', 'Without the ball: jump to block or to grab a rebound'], ['E', 'On defense: steal the ball'], ['R', 'Instant replay'], ['Q', 'Stop playing']];
const KEPT = 'fergs-hoops-level'; // the ratings chosen last time
// what was kept: ratings, or the name of a level from an older version
function kept() {
  try { const v = localStorage.getItem(KEPT); if (MARK[v]) return rated(MARK[v]); const o = JSON.parse(v), r = rated(50); if (o && !('three' in o) && 'shooting' in o) { // from before there were ten of them
    const n = Object.values(o), mean = n.reduce((a, b) => a + b, 0) / n.length; Object.assign(o, { mid: o.shooting, three: o.shooting, handling: mean, strength: o.rebounding, onball: o.defence, steal: o.stealing, block: o.blocking, stamina: mean }); }
    for (const k in r) if (o[k] >= 0 && o[k] <= 100) r[k] = Math.round(o[k]); return r; } catch { return rated(50); }
}
const ABOUT = { worst: 'He has never held a basketball before.', best: 'He does not miss, and nothing gets past him.', easy: 'A wide green zone, and Duke Bear takes it slowly.', normal: 'A fair game.', hard: 'He is faster, shoots better and goes for the ball.', allstar: 'He hardly misses. Good luck!' };
const { clamp, lerp } = THREE.MathUtils;
const SHOW = { cross: 'Crossover', behind: 'Behind the back', spin: 'Spin move', back: 'Step-back' };
const NAMES = { two: 'Two-hand slam!', tomahawk: 'Tomahawk dunk!', windmill: 'Windmill dunk!', spin360: '360 dunk!', frog: 'Leapfrog dunk!', layup: 'Layup!', floater: 'Floater!', hook: 'Hook shot!', fade: 'Fadeaway!', step: 'Step-back!' };

export class Hoops {
  constructor(B, floor) {
    this.B = B; this.arena = B.arena; this.floor = floor + 0.045; this.rim = B.arena.rim; this.lvl = null; this.joy = 0; this.t = 0; this.paid = false; this.swish = 0; this.tape = new Tape(this);
    this.ratings = kept();
    this.group = new THREE.Group(); B.scene.add(this.group); B.animated.push(this.group);
    const [x, z] = [this.rim.x + 12.75 + HOME[0], this.rim.z + HOME[1]];
    this.home = new THREE.Vector3(x, this.floor, z);
    if (plushReady('dukebear')) {
      this.bear = makePlush('dukebear', RESIDENTS.dukebear.height); rigStanding(this.bear); this.bear.position.copy(this.home); this.bear.rotation.y = Math.PI / 2; this.group.add(this.bear);
      const { w, d } = this.bear.userData.body; this.solid = { min: new THREE.Vector3(x - d / 2, floor, z - w * 0.43), max: new THREE.Vector3(x + d / 2, floor + 1.05, z + w * 0.43), occlude: false, surf: 'carpet', dyn: true }; B.colliders.push(this.solid);
      B.interactables.push({ prompt: (l) => (Math.abs(l.pos.y - floor) < 1 && l.pos.distanceTo(this.home) < 3 && !l.anyChasing && !l.anySearching ? 'Press <kbd>E</kbd> to play basketball with Duke Bear' : null), act: (l) => this.start(l) });
    }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 18), new THREE.MeshStandardMaterial({ map: leather(), roughness: 0.75, emissive: '#5a2408', emissiveIntensity: 0.25 })); this.ball.castShadow = true; this.ball.position.set(x - 0.5, this.floor + BALL_R, z - 0.75); this.group.add(this.ball);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3fe05a', transparent: true, opacity: 0.85, depthWrite: false })); this.ring.visible = false; this.group.add(this.ring);
    this.draw();
  }
  at(u, y, v) { return new THREE.Vector3(this.rim.x + u, this.floor + y, this.rim.z + v); }

  // ---------------------------------------------------------------- the board over the middle
  draw(note = this.note) {
    this.note = note;
    const { canvas: c, board } = this.arena, g = c.getContext('2d'), m = this.match, W = c.width, H = c.height; g.fillStyle = '#050a1c'; g.fillRect(0, 0, W, H); g.fillStyle = '#0a2a7c'; g.fillRect(0, 0, W, 64); g.fillRect(0, H - 64, W, 64);
    g.textAlign = 'center'; g.textBaseline = 'middle'; const say = (s, x, y, px, col = '#fff', f = 'Arial, sans-serif') => { g.font = `800 ${px}px ${f}`; g.fillStyle = col; g.fillText(s, x, y); };
    say('CAMERON INDOOR', W / 2, 34, 36, '#fff', 'Georgia, serif');
    if (m && this.lvl) { say('FERGS', 130, 104, 34, '#8dff9a'); say('DUKE BEAR', 375, 104, 34, '#8fb8ff'); say(m.score.F, 130, 200, 130, '#ffd76a'); say(m.score.D, 375, 200, 130, '#ffd76a'); say(note || `FIRST TO ${WIN}`, W / 2, H - 31, 34); } else { say('MERRY', W / 2, 130, 76, '#ff5a5a', 'Georgia, serif'); say('CHRISTMAS', W / 2, 222, 76, '#7dff9a', 'Georgia, serif'); say('LET\u2019S GO DUKE!', W / 2, H - 31, 38); }
    board.needsUpdate = true;
  }
  hud() {
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'hoops'; this.el.innerHTML = '<div class="score"><span class="f">Fergs</span><b></b><i></i><b></b><span class="d">Duke Bear</span><em><u></u></em><em class="his"><u></u></em></div><div class="say"></div><div class="meter"><u></u><s></s></div><div class="hint"><kbd>R</kbd> Instant replay</div><div class="tape"><i></i>Replay<small></small></div>'; document.getElementById('hud').append(this.el); const q = (s) => this.el.querySelector(s); this.ui = { n: this.el.querySelectorAll('b'), clock: q('i'), say: q('.say'), meter: q('.meter'), ok: q('.meter u'), breath: q('em'), his: q('.his'), pin: q('s'), hint: q('.hint'), skip: q('small') }; }
    return this.ui;
  }
  tell(text, secs = 1.3, good = null) { const h = this.hud(); h.say.textContent = text; h.say.className = `say on ${good === null ? '' : good ? 'good' : 'bad'}`; h.say.style.animation = 'none'; void h.say.offsetWidth; h.say.style.animation = ''; this.sayT = secs; }
  scores() { const h = this.hud(), s = this.match.score; h.n[0].textContent = s.F; h.n[1].textContent = s.D; this.draw(); }

  // ---------------------------------------------------------------- playing
  start(lvl) {
    lvl.state = 'hoops'; this.lvl = lvl; this.was = { gun: lvl.gun.visible, carry: lvl.carry.visible, fov: lvl.camera.fov };
    lvl.vel.set(0, 0, 0); lvl.velY = 0; lvl.stepOff = lvl.sunk = 0; lvl.gun.visible = lvl.carry.visible = false; this.solid.off = true;
    ui.setPrompt(null); ui.setAlert(0); ui.setSense(null); ui.setControls(HOOPS_CONTROLS); audio.click(); this.hud(); this.el.classList.add('on'); this.again(); this.ask();
  }
  // how good should Duke Bear be? A level, or every skill by itself
  ask() {
    if (document.pointerLockElement) document.exitPointerLock();
    const r = { ...this.ratings };
    ui.overlay('How good is Duke Bear today?', `<div class="levels">${Object.entries(LEVELS).map(([id, l]) => `<button type="button" data-level="${id}">${l.name}</button>`).join('')}</div><p class="about"></p>
      <div class="skills">${[...new Set(Object.values(SKILLS).map((k) => k.group))].map((g) => `<fieldset><legend>${g}</legend>${Object.entries(SKILLS).filter(([, k]) => k.group === g).map(([id, k]) => `<label><span>${k.name}</span><input type="range" min="0" max="100" step="1" data-skill="${id}"><b></b></label>`).join('')}</fieldset>`).join('')}</div>`, [
      { label: 'Play', first: true, onClick: () => { ui.hideOverlay(); this.ratings = r; try { localStorage.setItem(KEPT, JSON.stringify(r)); } catch { /* not kept */ } this.again(); } },
      { label: 'Not now', secondary: true, onClick: () => { ui.hideOverlay(); this.stop(); } }], 'menu ratings');
    const box = document.getElementById('overlay-body'), show = () => {
      const l = levelOf(r); box.querySelector('.about').textContent = l ? ABOUT[l] : 'Your own Duke Bear.';
      for (const e of box.querySelectorAll('[data-level]')) e.setAttribute('aria-pressed', e.dataset.level === l);
      for (const e of box.querySelectorAll('[data-skill]')) { e.value = r[e.dataset.skill]; e.nextElementSibling.textContent = r[e.dataset.skill]; }
    };
    for (const e of box.querySelectorAll('[data-level]')) e.onclick = () => { Object.assign(r, rated(MARK[e.dataset.level])); show(); };
    for (const e of box.querySelectorAll('[data-skill]')) e.oninput = () => { r[e.dataset.skill] = +e.value; show(); };
    show();
  }
  // what the touch buttons are for
  get pad() { return this.tape.on ? 'hoops-tape' : this.done ? 'hoops-over' : 'hoops'; }
  again() { this.match = new Match(this.ratings); this.done = this.shown = false; this.eye = null; this.note = undefined; this.wait = 0; this.tape.clear(); this.scores(); this.tell(`${this.match.level.name}. Your ball, first to ${WIN}!`, 2.2); }
  stop() {
    const { lvl } = this; if (!lvl) return;
    this.tape.clear(); this.note = undefined; this.el.classList.remove('on'); lvl.gun.visible = this.was.gun; lvl.carry.visible = this.was.carry; lvl.camera.fov = this.was.fov; lvl.camera.updateProjectionMatrix();
    const [x, z] = [this.home.x + 1.8, this.home.z]; lvl.pos.set(x, this.floor, z); lvl.fallFrom = lvl.pos.y; lvl.yaw = -Math.PI / 2; lvl.camYaw = Math.PI / 2; lvl.camCur = null; lvl.fergs.scale.set(1, 1, 1); lvl.fergs.rotation.x = 0;
    for (const a of ['armL', 'armR', 'legL', 'legR']) { const o = lvl.fergs.userData.limbs[a]; o?.rotation.set(0, 0, 0); o?.scale.setScalar(1); }
    if (this.bear) { this.bear.position.copy(this.home); this.bear.rotation.set(0, Math.PI / 2, 0); const u = this.bear.userData; this.up = 0; u.model.position.y = 0; u.model.rotation.set(0, 0, 0); stand(this.bear, 0); u.rig.arms.forEach((a, i) => aimArm(this.bear, i, a.rest, 1, 1)); }
    this.ball.position.set(this.home.x - 0.5, this.floor + BALL_R, this.home.z - 0.75); this.solid.off = false; this.ring.visible = false; this.lvl = null; this.match = null; lvl.state = 'play'; this.draw();
  }
  far(cam, close) { this.farWas ??= cam.far; const f = close ? 105 : this.farWas; if (cam.far !== f) { cam.far = f; cam.updateProjectionMatrix(); } }
  // a new visit or a restart
  reset() { if (this.lvl) this.stop(); this.paid = false; }
  dispose() { this.el?.remove(); this.el = null; }

  // one frame of play, in place of the level's own controls
  play(dt) {
    const k = input, m = this.match;
    if (this.tape.on) { // a replay is running: any button skips it
      if (['Space', 'KeyR', 'KeyQ', 'KeyE'].some((c) => k.justPressed(c)) || !this.tape.play(dt)) this.tape.stop();
      return;
    }
    if (k.justPressed('KeyQ')) { this.stop(); return; }
    // R: at once, or as soon as nobody is in the middle of a shot or a move
    if (k.justPressed('KeyR')) this.want = this.t + 3;
    const still = m.phase !== 'play' || (m.has && !m.charge && !m.F.slam && !m.D.slam && !m.F.move && !m.D.move && !m.D.wind && !m.F.y && !m.D.y);
    if (this.want > this.t && still) { this.want = 0; if (this.tape.start()) return; }
    this.ui.hint.classList.toggle('on', !touch.on && (m.phase === 'scored' || m.phase === 'check') && this.tape.has);
    if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.tell('Go!', 0.7, true); this.pose(0); return; } // back from a replay
    const shoot = k.down('Space') || k.firing;
    if (m.phase === 'over') {
      if (!this.shown) { this.shown = true; if (this.tape.start()) return; } // the winning basket once more
      if (this.done && k.justPressed('KeyE')) { this.ask(); return; }
      if (!this.done) { this.done = true; this.finish(); }
      if (!shoot) this.free = true; if (shoot && this.free && this.overT <= this.t) { this.free = false; this.again(); return; }
    }
    // W is towards the basket, which lies to the west
    const inp = { u: -k.ahead, v: -k.right, shoot, steal: k.justPressed('KeyE'), post: k.down('KeyC'), sprint: k.down('ShiftLeft') || k.down('ShiftRight') };
    for (let n = Math.max(1, Math.ceil(dt / 0.018)), i = 0; i < n; i++) { m.update(dt / n, i ? { ...inp, steal: false } : inp); }
    if (touch.on) { // there these two are switches: off again once he is out of the post, or out of breath
      if (!m.F.post && !(m.has === 'F' && (m.phase === 'check' || m.clear))) k.keys.delete('KeyC');
      if (m.winded || m.phase !== 'play' || m.charge || m.F.slam || m.F.post) k.keys.delete('ShiftLeft');
    }
    this.tape.record(dt, m); for (const e of m.events) this.hear(e); m.events.length = 0;
    this.pose(dt); this.meter();
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.ui.say.classList.remove('on');
  }
  // the sounds of a replay; true if `what` is one of the ball's own
  noise([what, a, , dunk]) {
    const at = this.ball.getWorldPosition(new THREE.Vector3());
    if (what === 'bounce') audio.dribble(at, clamp(a / 5, 0.15, 1)); else if (what === 'dribble') audio.dribble(at, 0.5); else if (what === 'rim') audio.rim(at, clamp(a / 5, 0.1, 1)); else if (what === 'board') audio.backboard(at, clamp(a / 5, 0.1, 1));
    else if (what === 'score') { this.dunked = dunk ? a : null; audio.swish(at); if (dunk) audio.rim(at, 1); audio.crowd(this.home, a === 'F' ? 1 : 0.75); this.swish = 1; this.joy = 1; } else return false;
    return true;
  }
  hear(e) {
    const [what, a, b, dunk, style] = e;
    if (this.noise(e) && what !== 'score') return;
    if (what === 'release') { if (a !== 'good') this.tell(a === 'early' ? 'Too early' : 'Too late', 0.8, false); else this.tell('Perfect!', 0.8, true); } else if (what === 'jump' || what === 'leap') { if (a === 'F') audio.jump(); } else if (what === 'land') audio.land('wood', a === 'D' ? 0.7 : 0.4);
    else if (what === 'move') { this.tell(SHOW[a], 0.7); audio.swing(); } else if (what === 'post') { if (a === 'F') this.tell('Posting up', 0.7); } else if (what === 'dodge') audio.swing(); else if (what === 'fake') this.tell('Pump fake', 0.6); else if (what === 'ankles') { this.tell('Ankle breaker!', 1.2, true); audio.land('wood', 1); audio.crowd(this.home, 0.6); this.joy = Math.max(this.joy, 0.8); }
    else if (what === 'block') { audio.knock(1); this.joy = 0.6; if (a === 'F') this.tell('You blocked it!', 1, true); } else if (what === 'steal') { audio.knock(0.8); if (a === 'F') { this.tell(`Steal!${this.match.clear ? '\nTake it back past the arc' : ''}`, 1.4, true); this.joy = 0.7; } }
    else if (what === 'catch') { const m = this.match; audio.knock(0.6); if (a === 'F') this.tell(`Your rebound!${m.clear ? '\nTake it back past the arc' : ''}`, m.clear ? 1.8 : 1, true); } else if (what === 'clear') this.tell('Take it back past the arc first', 1.2, false); else if (what === 'cleared') { if (a === 'F') this.tell('Go!', 0.7, true); } else if (what === 'out') this.tell('Out of bounds', 1); else if (what === 'clock') { audio.buzzer(); this.tell('Shot clock', 1.1, a === 'D'); }
    else if (what === 'score') { this.scores(); this.tell(a === 'F' && NAMES[style] ? `${NAMES[style]}${b === 3 ? ' Three points!' : ''}` : dunk ? 'Duke Bear dunks!' : b === 3 ? (a === 'F' ? 'Three!' : 'Duke Bear hits a three') : a === 'F' ? 'Two points!' : style === 'hook' ? 'Duke Bear hits a hook shot' : style === 'fade' ? 'Duke Bear hits a fadeaway' : 'Duke Bear scores', 1.5, a === 'F'); }
  }
  finish() {
    const win = this.match.winner === 'F', s = this.match.score, L = this.lvl; audio.buzzer(); this.free = false; this.overT = this.t + 0.8; this.joy = 1.6; let prize = '';
    if (win) { audio.success(); if (!this.paid) { this.paid = true; L.game.potions += PRIZE; audio.potion(); L.drink(); ui.setStats(L.game); prize = ` +${PRIZE} health potions.`; } }
    this.draw(win ? 'FERGS WINS!' : 'DUKE BEAR WINS!'); this.tell(`${win ? 'You win' : 'Duke Bear wins'} ${Math.max(s.F, s.D)} to ${Math.min(s.F, s.D)}!${prize}\n${touch.on ? '' : 'Space: play again · E: difficulty · R: replay · Q: stop'}`, 1e9, win);
  }
  meter() {
    const h = this.ui, m = this.match, on = m.has === 'F' && m.charge > 0, w = m.window(); h.breath.classList.toggle('on', m.breath < 1); h.breath.classList.toggle('out', m.winded); h.breath.firstElementChild.style.width = `${m.breath * 100}%`; h.his.classList.toggle('on', m.energy < 0.98); h.his.classList.toggle('out', m.energy < 0.35); h.his.firstElementChild.style.width = `${m.energy * 100}%`; h.meter.classList.toggle('on', on); h.clock.textContent = m.phase === 'play' && m.has ? Math.max(0, Math.ceil(m.clock)) : '';
    if (on) { h.pin.style.left = `${m.charge * 100}%`; h.ok.style.left = `${(IDEAL - w) * 100}%`; h.ok.style.width = `${w * 200}%`; }
  }

  // Fergs, Duke Bear and the ball as the match has them
  pose(dt, m = this.match, t = this.t) {
    const { lvl } = this, F = lvl.fergs, L = F.userData.limbs, yaw = (p) => Math.PI / 2 - p.face, over = m.phase === 'over';
    lvl.pos.copy(this.at(m.F.u, m.F.y, m.F.v)); lvl.yaw = yaw(m.F); F.visible = true; F.position.copy(lvl.pos); const mv = m.F.move, sl = m.F.slam; F.rotation.set(m.F.stun > 0 ? 0.25 : m.charge && m.style === 'fade' && m.F.y > 0 ? -0.3 : m.F.post && !m.charge ? -0.16 : m.F.sprint ? 0.16 : mv && mv.name === 'back' ? -0.18 : 0, lvl.yaw - m.F.twist, 0);
    const sp = Math.hypot(m.F.vu, m.F.vv) / 4.6; for (const a of ['armL', 'armR']) L[a]?.rotation.set(0, 0, 0); animateFergs(F, t, m.F.y > 0 ? 0.2 : sp); F.position.y += m.F.y ? 0 : Math.abs(Math.sin(t * 11)) * 0.05 * Math.min(1, sp); F.scale.y = lerp(F.scale.y, m.charge && !m.F.y ? 0.86 : 1, Math.min(1, dt * 14));
    const mine = m.has === 'F', air = m.F.y > 0.05, cheer = over && m.winner === 'F'; let l = null, r = null;
    if (mine && (m.charge || m.F.slam)) l = r = -2.75; else if (mine && m.phase === 'play') r = -0.7 - 0.5 * Math.abs(Math.sin(m.time * 7.5)); else if (mine) l = r = -1.1; else if (air || cheer) l = r = -2.9; else if (m.has === 'D') l = r = -1.2;
    // which arm has the ball, and the arm and legs of each move
    const hand = m.F.hand > 0 ? 'r' : 'l'; if (mine && m.phase === 'play' && !m.charge && !sl && hand === 'r') { l = r; r = null; } // his own left arm is on the side the ball starts
    if (mv && mine) { l = r = mv.name === 'spin' ? -0.9 : mv.name === 'behind' ? 0.75 : -0.75; }
    if (sl) { const a = -m.F.arm; l = a; r = sl.style === 'two' ? a : -0.5; const tuck = sl.style === 'frog' ? 1.25 : sl.style === 'layup' ? 0 : 0.7; if (L.legL) L.legL.rotation.x = tuck ? tuck : -1.1; if (L.legR) L.legR.rotation.x = tuck ? tuck * (sl.style === 'frog' ? 1 : 0.4) : 0.35; }
    if (m.charge && (m.style === 'floater' || m.style === 'hook')) r = -0.8;
    const long = (a, on) => a?.scale.setScalar(lerp(a.scale.x, on ? 1.55 : 1, Math.min(1, dt * 14))); long(L.armL, sl); long(L.armR, sl?.style === 'two'); // frogs can stretch
    if (l !== null && L.armL) L.armL.rotation.x = l; if (r !== null && L.armR) L.armR.rotation.x = r; if (mine && (sl || m.charge)) { // his hands are on the ball all the way up
      const one = sl ? sl.style !== 'two' : m.style === 'floater' || m.style === 'hook', ball = this.at(m.ball.u, m.ball.y, m.ball.v); this.grip('armL', ball, one ? 0 : 1); if (!one) this.grip('armR', ball, -1);
    }
    if (cheer) F.position.y += Math.abs(Math.sin(this.t * 7)) * 0.3;
    const D = this.bear; if (D) {
      const q = m.D, u = D.userData, v = Math.hypot(q.vu, q.vv); D.position.copy(this.at(q.u, q.y, q.v)); D.rotation.set(0, yaw(q) - (q.twist || 0), 0);
      const air = q.y > 0.05, step = air ? 0 : Math.min(1, v / 2.6), glad = over && m.winner === 'D'; this.stride = (this.stride || 0) + v * dt * 4.2; this.up = clamp((this.up || 0) + dt * (q.down > 0.35 ? -6 : 2.6), 0, 1);
      animateResident(D, t, dt, { joy: glad ? 1 : 0 }); stand(D, this.up * this.up * (3 - 2 * this.up), air ? 0.55 : step, air ? 1.2 : this.stride);
      u.model.position.y += Math.abs(Math.cos(this.stride)) * 0.03 * step; u.model.rotation.set(q.fade && air ? -0.25 : q.post ? -0.14 : 0.1 * step, 0, Math.sin(this.stride) * 0.05 * step); D.updateMatrixWorld(true);
      // the arms: after the ball while he has it, up to block, out while he guards
      const shoots = m.has === 'D' && m.phase === 'check', hangs = m.phase === 'scored' && this.dunked === 'D' && q.y > 0.7;
      u.rig.arms.forEach((a, i) => {
        const s = i ? 1 : -1, e = 1 - Math.exp(-dt * 16);
        if (q.wind && !i) { aimArm(D, 0, new THREE.Vector3(-0.35, 0.35, 1), 1, e); return; }
        if ((m.has === 'D' && (i || shoots)) || (hangs && i)) { // hand on the ball, or on the rim
          const to = hangs ? this.at(0.2286 * Math.cos(q.face + Math.PI), 3.07, 0.2286 * Math.sin(q.face + Math.PI)) : this.at(m.ball.u, q.wind || q.slam || shoots ? m.ball.y : Math.max(m.ball.y, 0.5), m.ball.v);
          a.outer.parent.worldToLocal(to).sub(a.outer.position); const reach = to.length() - (hangs ? 0 : BALL_R / u.scale) * 0.8; aimArm(D, i, to, clamp(reach / 1.75, 0.8, 1.6), q.slam || hangs ? 1 : Math.min(1, e * 1.6)); return;
        }
        if (glad) aimArm(D, i, new THREE.Vector3(s * (0.5 + Math.sin(this.t * 9) * 0.2), 1, 0.2), 1.3, e); else if (air && !q.slam && m.has !== 'D' && m.phase === 'play') aimArm(D, i, new THREE.Vector3(s * 0.3, 1, 0.35), 1.5, e);
        else if (m.has === 'F') aimArm(D, i, new THREE.Vector3(s * 0.9, 0.35 + Math.sin(this.t * 5 + i * 2) * 0.12, 0.5), 1.1, e); else aimArm(D, i, new THREE.Vector3(s * 0.75, -0.6, 0.35 + Math.sin(this.stride + i * Math.PI) * 0.6 * step), 1, e);
      });
    }
    const b = m.ball, spot = !m.has && m.phase === 'play' && m.shot?.touched && b.y > 0.5; this.ring.visible = spot; // where a missed shot comes down
    if (spot) { const l = m.landing(); this.ring.position.copy(this.at(l.u, 0.02, l.v)); this.ring.scale.setScalar(1 + Math.min(1, l.t) * 0.9); }
    this.ball.position.copy(this.at(b.u, b.y, b.v)); this.ball.rotation.z -= (b.vu * dt) / BALL_R * 0.6; this.ball.rotation.x += (b.vv * dt) / BALL_R * 0.6;
  }

  // one of Fergs' arms reaches for the ball, until the hand is on it; `side`: 1 or -1 for that side of it, 0 for the middle
  grip(name, ball, side) {
    const F = this.lvl.fergs, arm = F.userData.limbs[name]; if (!arm) return; this.hands ??= {};
    const H = this.hands[name] ??= (() => { // where the hand is on the arm: the points farthest from the shoulder
      const pts = [], v = new THREE.Vector3(), up = new THREE.Matrix4(); arm.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(arm.matrixWorld).invert();
      arm.traverse((o) => { const p = o.geometry?.attributes.position; if (p) { up.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < p.count; i++) pts.push(v.fromBufferAttribute(p, i).applyMatrix4(up).clone()); } });
      pts.sort((a, b) => b.length() - a.length()); const n = Math.max(1, Math.round(pts.length * 0.04)), c = new THREE.Vector3(); for (let i = 0; i < n; i++) c.addScaledVector(pts[i], 1 / n); return { dir: c.clone().normalize(), len: c.length() };
    })();
    F.updateWorldMatrix(true, true); const k = arm.parent.getWorldScale(new THREE.Vector3()).x, to = ball.clone(); if (side) to.addScaledVector(new THREE.Vector3(1, 0, 0).transformDirection(F.matrixWorld), side * BALL_R * 0.8);
    arm.parent.worldToLocal(to).sub(arm.position); const d = Math.max(0.1, to.length() - (side ? 0.3 : 0.92) * BALL_R / k); arm.quaternion.setFromUnitVectors(H.dir, to.normalize()); arm.scale.setScalar(d / H.len);
  }

  // the camera stays behind Fergs, looking at the basket, and backs off to keep everybody in the picture
  view(cam, dt) {
    const m = this.match; if (!m) return; if (this.tape.on) { this.tape.view(cam, dt); return; } const F = m.F, b = m.ball, far = Math.max(F.u, m.D.u - 0.5, Math.min(b.u, 11)), near = clamp(1 - far / 7, 0, 1);
    const e = this.at(far + lerp(4.7, 5.6, near), lerp(3.3, 2.75, near) + F.y * 0.15, F.v * 0.72), l = this.at(Math.min(F.u, far) - 4.5 * (1 - near) - 0.4, lerp(1.55, 1.75, near) + Math.max(0, b.y - 3) * 0.22, F.v * 0.42 + b.v * 0.12), k = 1 - Math.exp(-dt * 6);
    if (!this.eye) { this.eye = e; this.look = l; } else { this.eye.lerp(e, k); this.look.lerp(l, k); }
    const fov = clamp(56 * Math.max(1, 1.25 / cam.aspect), 50, 88); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.copy(this.eye); cam.lookAt(this.look);
  }

  // every frame: the arena is only there when somebody is near it, and its crowd never quite stands still
  update(dt, lvl) {
    const c = lvl.camera.position, near = c.x < -425 && c.x > -590 && c.z > 30 && c.z < 135 && c.y < 60; this.arena.inner.visible = this.group.visible = near; if (!near) { this.far(lvl.camera, false); return; }
    this.far(lvl.camera, lvl.def.indoor(c.x, c.z, c.y) && c.x < this.home.x + 26); // from the seats there is nothing to see of the rest of the campus
    this.arena.crowd.visible = c.x < this.home.x + 52; // the doors are on the east side
    this.t += dt; this.joy = Math.max(0, this.joy - dt * 0.45); const in_ = lvl.def.indoor(lvl.pos.x, lvl.pos.z, lvl.pos.y); if (in_) this.arena.cheer(this.t, Math.min(1, this.joy));
    this.swish = Math.max(0, this.swish - dt * 2.4); this.arena.nets[0].scale.set(1 - Math.sin(this.swish * 9) * 0.12 * this.swish, 1 + Math.sin(this.swish * 12) * 0.28 * this.swish, 1 - Math.sin(this.swish * 9) * 0.12 * this.swish);
    if (this.bear) { const d = c.distanceTo(this.bear.position); this.bear.visible = d < 45; thinPlush(this.bear, d); if (!this.lvl) { const a = Math.atan2(lvl.pos.x - this.home.x, lvl.pos.z - this.home.z) - Math.PI / 2, q = Math.atan2(Math.sin(a), Math.cos(a)); animateResident(this.bear, this.t, dt, { look: d < 16 && Math.abs(q) < 2 ? q : 0 }); this.bear.userData.model.rotation.z = 0; } }
  }
}

function leather() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c4622a'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(80,30,8,0.25)' : 'rgba(255,190,130,0.18)'; g.fillRect((i * 67.3) % 256, (i * 31.7) % 128, 1.3, 1.3); }
  g.strokeStyle = '#1a0f0a'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); for (const x of [0, 128, 256]) { g.moveTo(x, 0); g.lineTo(x, 128); } g.stroke(); for (const x of [64, 192]) { g.beginPath(); g.ellipse(x, 64, 34, 52, 0, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
