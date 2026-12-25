// The game's sound: recordings from the field (public/sounds, made by tools/gen_sounds.py) placed in a
// 3D world. Everything with a place in a scene is heard from its direction through a head model (HRTF),
// loses its highs with distance, is muffled by the walls in between, and rings in the room around the
// listener. Each scene hands over what can be heard there (see `scene` below); ROOMS in acoustics.js has
// the rooms.
import SOUNDS from './sounds.json';
import { ROOMS, impulse, roomSounds } from './acoustics.js';
import { jukebox } from './music.js';
import { voiceFx } from './voiceFx.js';

let ctx = null;
// the busses: `out` is the open air, muffled indoors; `room` the tone of the room; `sfx` everything close by
let master = null, world = null, music = null, sfx = null, out = null, outTone = null, roomBus = null, send = null, wets = null;
let muted = false, unlocked = false;
const MASTER = 0.72;
const VOICE = 3.0; // the bears' voices, over the noise of a fight
const MAX_VOICES = 28; // one-shots at once; the quiet ones are dropped first

const SPEECH = true; // false: lines of the intro without a recording are only shown as subtitles
let voices = 0; // bears talking right now
// The bears' recordings by name (src/voices/contact-1.mp3 is 'contact-1'). Placeholders are .wav, so
// any other format wins over them.
const voiceFiles = {};
for (const [path, url] of Object.entries(import.meta.glob('./voices/*.{wav,mp3,ogg,m4a}', { eager: true, query: '?url', import: 'default' }))) {
  const [, id, ext] = path.match(/([^/]+)\.(\w+)$/);
  if (ext !== 'wav' || !voiceFiles[id]) voiceFiles[id] = url;
}
const clips = {}; // decoded recordings; silent placeholders are left out
let clipsAsked = null; // a promise, once they are loading

const rand = (a, b) => a + Math.random() * (b - a);
const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
const ease = (param, v, t = 0.15) => param.setTargetAtTime(v, ctx.currentTime, t);

function ensure() {
  if (!unlocked) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = gain(muted ? 0 : MASTER);
    // gentle glue, then a limiter so an eruption beside a gunfight doesn't clip
    const comp = ctx.createDynamicsCompressor(), lim = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 2.2; comp.attack.value = 0.012; comp.release.value = 0.25;
    lim.threshold.value = -5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    master.connect(comp).connect(lim).connect(ctx.destination);
    music = gain(); music.connect(master);
    world = gain(); world.connect(master); // everything but the music: it falls silent when Fergs dies
    sfx = gain(); sfx.connect(world);
    roomBus = gain(); roomBus.connect(world);
    out = gain(); outTone = filt('lowpass', 20000, 0.5); out.connect(outTone).connect(world);
    // two reverbs, so one room can fade into the next
    send = gain();
    wets = [0, 1].map(() => { const c = ctx.createConvolver(), into = gain(0), g = gain(0); send.connect(into).connect(c).connect(g).connect(world); return { c, into, g, name: null }; });
    load(CORE);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// ------------------------------------------------------------------ the recordings
const STEPS = ['snow', 'gravel', 'stone', 'tile', 'wood', 'carpet', 'metal', 'grass', 'leaves', 'ice'].map((s) => `step_${s}`);
const CORE = [...STEPS, 'click', 'coin', 'jingle', 'cork', 'gulp', 'clink', 'cloth', 'croak', 'thump', 'glock']; // always at hand
const FIGHT = ['grinchgun', 'jollygun', 'whiz', 'bodyfall', 'punch', 'roar', 'growl', 'grunt', 'rustle', 'timpani']; // in every stealth scene
const bank = {}, asked = {}; // decoded sounds, and the promises of those on their way
function load(names) {
  return Promise.all([...new Set(names)].map((n) => (asked[n] ||= fetch(`${import.meta.env.BASE_URL}sounds/${n}.mp3`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((d) => ctx.decodeAudioData(d))
    .then((b) => {
      if (!asked[n]) return; // no longer wanted
      // decoders keep a different amount of an mp3's padding: measure where the first take begins
      const x = b.getChannelData(0), lead = SOUNDS[n].lead || 0;
      let i = Math.floor(lead * b.sampleRate * 0.9); const last = i + b.sampleRate * 0.08;
      while (i < last && Math.abs(x[i]) < 0.004) i++;
      bank[n] = { buf: b, shift: Math.max(lead, i / b.sampleRate - 0.003) };
    })
    .catch((e) => { delete asked[n]; console.warn(`Sound ${n} could not be loaded:`, e); }))));
}
// forget what the new scene has no use for: decoded, a minute of sound is 10 MB
function keepOnly(names) { const keep = new Set([...CORE, ...names]); for (const n of Object.keys(asked)) if (!keep.has(n)) { delete asked[n]; delete bank[n]; } }

// ------------------------------------------------------------------ hearing
const ear = { x: 0, y: 0, z: 0 }, facing = { x: 0, z: -1 };
const talking = new Set(); // the bears that are speaking now: their voices move with them
// how far to the right of the listener a place is: -1 (left) to 1
const rightOf = (p) => { const x = p.x - ear.x, z = p.z - ear.z; return (x * -facing.z + z * facing.x) / ((Math.hypot(x, z) + 0.4) * (Math.hypot(facing.x, facing.z) || 1)); };
const distance = (p) => Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z);
function placeAt(node, p, t = 0) {
  if (node.positionX) {
    if (t) { ease(node.positionX, p.x, t); ease(node.positionY, p.y, t); ease(node.positionZ, p.z, t); } else { node.positionX.value = p.x; node.positionY.value = p.y; node.positionZ.value = p.z; }
  } else node.setPosition(p.x, p.y, p.z);
}
// air soaks up the highs over a distance; a wall takes nearly all of them
const WALL = [[1, 20000], [0.5, 1100], [0.3, 600], [0.18, 380]];
const airCut = (d) => 20000 / (1 + (d / 45) ** 1.4);
// where a sound ends up: tone -> head -> bus, and a send to the reverb that fades less with distance
// than the sound itself, which is what makes far things sound far
function spot(p, { ref = 2, bus = sfx, walls = null, wet = 1, rolloff = 1, hrtf = true }) {
  const d = distance(p), [wg, wc] = WALL[walls ?? S?.world?.walls?.(p) ?? 0];
  const tone = filt('lowpass', Math.min(wc, airCut(d)), 0.5), level = gain(wg), pan = ctx.createPanner(), rev = gain(wet * echoOf(d, ref) * through(bus));
  pan.panningModel = hrtf ? 'HRTF' : 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = ref; pan.rolloffFactor = rolloff; pan.maxDistance = 1e5;
  placeAt(pan, p);
  tone.connect(level); level.connect(pan).connect(bus); level.connect(rev).connect(send);
  return { in: tone, tone, level, pan, rev, ref, wet, free() { pan.disconnect(); rev.disconnect(); } };
}
// indoors, what is outside barely sets the room ringing
const through = (bus) => (bus === out && indoors() ? ROOMS[S.at].leak[0] * 0.25 : 1);
const echoOf = (d, ref) => Math.pow(ref / Math.max(ref, d), 0.6);

let live = 0;
// Play one take of a recording. With `at` it comes from that place in the scene (heard at full loudness
// up to `ref` metres away), without it from right here. `outside`: it is part of the open air.
function play(name, { at = null, vol = 1, rate = 1, vary = 0.05, take = null, ref = 2, far = 90, delay = 0, bus = sfx, wet = 1, cut = 0, low = 0, len = 0, attack = 0.002, bend = 0, walls = null, rolloff = 1, path = null, outside = false } = {}) {
  if (!ensure() || muted) return null;
  if (outside) { bus = out; if (indoors()) walls = 0; } // the walls of the room already muffle all of the open air
  const s = bank[name];
  if (!s) { load([name]); return null; }
  const d = at ? distance(at) : 0;
  if (d > far || live >= MAX_VOICES || (live > MAX_VOICES * 0.7 && (vol * ref) / Math.max(ref, d) < 0.12)) return null;
  const T = SOUNDS[name].takes, i = take ?? pickTake(name, T.length), [start, dur] = T[i % T.length];
  const r = rate * (1 + rand(-vary, vary)), t0 = ctx.currentTime + delay, secs = Math.min(len || 1e9, dur / r);
  const src = ctx.createBufferSource(), env = gain(0);
  src.buffer = s.buf; src.playbackRate.value = r;
  if (bend) src.playbackRate.exponentialRampToValueAtTime(r * bend, t0 + secs);
  env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(vol, t0 + attack);
  env.gain.setValueAtTime(vol, t0 + Math.max(attack, secs - 0.03 - (len ? 0.12 : 0))); env.gain.linearRampToValueAtTime(0, t0 + secs);
  let node = src;
  if (cut) node = node.connect(filt('lowpass', cut));
  if (low) node = node.connect(filt('highpass', low));
  node.connect(env);
  let place = null, side = null;
  if (at) {
    place = spot(at, { ref, bus, walls, wet, rolloff }); env.connect(place.in);
    if (path && place.pan.positionX) for (const c of ['x', 'y', 'z']) { // it moves there while it plays
      const P = place.pan[`position${c.toUpperCase()}`];
      P.setValueAtTime(at[c], t0); P.linearRampToValueAtTime(path[c], t0 + secs);
    }
  } else { side = gain(wet); env.connect(bus); env.connect(side).connect(send); }
  live++;
  src.onended = () => { live--; setTimeout(() => { env.disconnect(); place?.free(); side?.disconnect(); }, 60); };
  src.start(t0, s.shift + start, dur); src.stop(t0 + secs + 0.05);
  return { src, env, place, secs };
}
// never the same take twice running
const lastTake = {};
function pickTake(name, n) { let i = Math.floor(Math.random() * n); if (n > 1 && i === lastTake[name]) i = (i + 1) % n; return (lastTake[name] = i); }

// A loop with a start and an end. `offset` 0..1 is where in the recording it begins.
function loop(name, { vol = 1, rate = 1, cut = 0, bus = sfx, at = null, pan = 0, ref = 3, wet = 0.5, fade = 1.2, offset = Math.random() } = {}) {
  const s = bank[name], { loop: secs, pad } = SOUNDS[name], src = ctx.createBufferSource(), g = gain(0), tone = filt('lowpass', cut || 20000, 0.5);
  src.buffer = s.buf; src.loop = true; src.loopStart = pad; src.loopEnd = pad + secs; src.playbackRate.value = rate;
  src.connect(tone).connect(g);
  const L = { src, g, tone, name, vol, place: null };
  if (at) { L.place = spot(at, { ref, bus, wet, walls: 0 }); g.connect(L.place.in); } else {
    let last = g;
    if (pan && ctx.createStereoPanner) { last = ctx.createStereoPanner(); last.pan.value = pan; g.connect(last); }
    last.connect(bus); L.last = last;
  }
  ease(g.gain, vol, fade / 3);
  src.start(0, pad + offset * secs);
  L.set = (v, t = 0.3) => { if (Math.abs(v - L.vol) > 0.004) { L.vol = v; ease(g.gain, v, t); } };
  L.stop = (t = 0.6) => { ease(g.gain, 0, t / 3); src.stop(ctx.currentTime + t + 0.2); src.onended = () => { g.disconnect(); L.last?.disconnect(); L.place?.free(); }; };
  return L;
}
// A bed all round the listener: the same recording twice, from different moments and at slightly
// different speeds, one for each ear, so it is wide and never repeats
class Bed {
  constructor([name, vol, o = {}], bus) { Object.assign(this, { name, vol, bus, o, k: 1, gust: 1, next: 0, L: null }); }
  tick(now) {
    if (!bank[this.name]) return;
    if (!this.L) {
      const p = { vol: 0, cut: this.o.cut, bus: this.bus, wet: 0 }, r = this.o.rate || 1, u = Math.random();
      this.L = [loop(this.name, { ...p, rate: r, pan: -0.85, offset: u }), loop(this.name, { ...p, rate: r * 0.968, pan: 0.85, offset: (u + 0.45) % 1 })];
    }
    // gusts: the loudness wanders between two bounds
    if (this.o.gust && now > this.next) { this.gust = rand(...this.o.gust); this.next = now + (this.o.every || 3) * rand(0.6, 1.6); this.move = (this.o.every || 3) * 0.45; }
    const v = Math.max(0, this.vol * this.k * this.gust * 0.75);
    for (const l of this.L) l.set(v, this.move || 0.5);
  }
  tune({ vol, rate, cut }) {
    if (vol !== undefined) this.k = vol;
    if (this.L) this.L.forEach((l, i) => { if (rate) ease(l.src.playbackRate, rate * (i ? 0.968 : 1), 0.4); if (cut) ease(l.tone.frequency, cut, 0.4); });
  }
  stop(t) { this.L?.forEach((l) => l.stop(t)); this.L = null; this.dead = true; }
}

// ------------------------------------------------------------------ the scene being heard
let S = null;
const MAX_EMITTERS = 9; // the nearest ones are played
function tick() {
  if (!S || !ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  for (const b of S.out) b.tick(now);
  for (const b of S.room) b.tick(now);
  // steady sounds with a place: only those near enough to be heard
  const near = [];
  for (const e of S.emitters) {
    e.d = distance(e.at);
    e.want = e.d < (e.far || 40) * (e.L ? 1.1 : 1) && bank[e.name] ? (e.vol ?? 1) * (e.level ? e.level() : 1) : 0;
    if (e.want > 0.005) near.push(e);
  }
  near.sort((a, b) => b.want * (b.ref || 3) / Math.max(b.ref || 3, b.d) - a.want * (a.ref || 3) / Math.max(a.ref || 3, a.d));
  const on = new Set(near.slice(0, MAX_EMITTERS));
  for (const e of S.emitters) {
    if (!on.has(e)) { if (e.L) { e.L.stop(0.8); e.L = null; } continue; }
    const fade = Math.min(1, ((e.far || 40) * 1.1 - e.d) / ((e.far || 40) * 0.25)); // no edge where it starts
    if (!e.L) { e.L = loop(e.name, { at: e.at, vol: 0, rate: e.rate, cut: e.cut, ref: e.ref || 3, bus: e.out ? out : sfx, wet: e.wet ?? 0.6 }); e.wallT = 0; }
    e.L.set(e.want * Math.max(0, fade), 0.2);
    const P = e.L.place;
    placeAt(P.pan, e.at, 0.08);
    ease(P.rev.gain, P.wet * echoOf(e.d, P.ref) * through(e.out ? out : sfx), 0.2);
    if (now > e.wallT) { // a few times a second is enough for walls
      e.wallT = now + 0.35;
      const [wg, wc] = WALL[e.walls ?? (e.out && indoors() ? 0 : S.world?.walls?.(e.at) ?? 0)];
      ease(P.level.gain, wg, 0.12); ease(P.tone.frequency, Math.min(wc, airCut(e.d)), 0.12);
    }
  }
  // now and then: a horn, an owl, a creak
  for (const e of S.events) {
    if (e.next === undefined) e.next = now + rand(e.first ?? e.every[0] * 0.4, e.every[1]);
    if (now >= e.next) { if (!muted) e.run(); e.next = now + rand(...e.every); }
  }
}
// somewhere around the listener, for sounds from out of sight
const around = (near, far, up = 4) => { const a = Math.random() * Math.PI * 2, d = rand(near, far); return { x: ear.x + Math.cos(a) * d, y: ear.y + rand(0, up), z: ear.z + Math.sin(a) * d }; };

function setRoom(name) {
  const R = ROOMS[name];
  if (!S || S.at === name) return;
  S.at = name;
  // fade over to the other reverb
  const [a, b] = wets[0].on ? wets : [wets[1], wets[0]];
  if (b.name !== name) { b.c.buffer = (irs[name] ||= impulse(ctx, R)); b.name = name; }
  b.on = true; a.on = false;
  ease(b.into.gain, 1, 0.08); ease(b.g.gain, R.wet * 2.2, 0.12);
  ease(a.into.gain, 0, 0.08); ease(a.g.gain, 0, 0.35);
  ease(out.gain, R.leak[0], 0.3); ease(outTone.frequency, R.leak[1], 0.25);
  for (const o of S.room) o.stop(1.2);
  S.room = (R.beds || []).map((o) => new Bed(o, roomBus));
}
const irs = {};
const indoors = () => !!S?.at && ROOMS[S.at].leak[0] < 1;

// ------------------------------------------------------------------ chimes and music
const GLOCK = 787.7, TIMPANI = 89.6; // what the recorded notes sound at, in Hz
const glock = (freq, delay = 0, vol = 0.3, o = {}) => play('glock', { rate: freq / GLOCK, vol: vol * rand(0.85, 1.1), delay, vary: 0, wet: 0.7, ...o });
const drum = (freq, delay, vol = 0.5) => play('timpani', { rate: freq / TIMPANI, vol, delay, vary: 0 });
const box = jukebox(() => (ensure() ? [ctx, music] : null));

// how a surface sounds underfoot: [recording, loudness, speed] layers
const SURF = {
  deepsnow: [['snow', 1.1, 0.92]], marble: [['tile', 1, 0.96]], rock: [['stone', 0.8, 0.95], ['gravel', 0.3, 1]],
  asphalt: [['stone', 0.75, 0.92], ['snow', 0.45, 1.12]], // tarmac under a film of slush
};
const layers = (surf) => SURF[surf] || [[SOUNDS[`step_${surf}`] ? surf : 'stone', 1, 1]];
let liftL = null, ouchT = 0, croakT = 0;

export const audio = {
  unlock() { unlocked = true; ensure(); box.wake(); },
  // The page is out of sight (another app, a locked phone): not a sound until it is back
  rest(on) {
    if (!ctx) return;
    box.rest(on);
    if (on) { window.speechSynthesis?.cancel(); ctx.suspend(); } else ctx.resume();
  },
  toggleMute() { muted = !muted; if (muted) window.speechSynthesis?.cancel(); if (master) master.gain.value = muted ? 0 : MASTER; return muted; },
  get muted() { return muted; },
  play, // for the scenes' own sounds
  around,

  // -------------------------------------------------------------- places
  // Where the listener is and which way they look. `forward` need not be level.
  listen(p, forward) {
    Object.assign(ear, { x: p.x, y: p.y, z: p.z });
    if (!ctx) return;
    const l = ctx.listener;
    if (l.positionX) {
      const t = 0.03;
      ease(l.positionX, p.x, t); ease(l.positionY, p.y, t); ease(l.positionZ, p.z, t);
      ease(l.forwardX, forward.x, t); ease(l.forwardY, forward.y, t); ease(l.forwardZ, forward.z, t);
    } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0); }
    facing.x = forward.x; facing.z = forward.z;
    for (const v of talking) v.aim(0.05);
  },
  // Start a scene's soundscape, fading out the last one:
  //   key       whose it is; starting the same one again does nothing
  //   rooms     the ROOMS it has; the first one is where it starts
  //   out       beds of the open air: [[sound, loudness, {gust: [lo, hi], every, rate, cut}], ...]
  //   emitters  steady sounds with a place: {name, at, vol, ref, far, out, level()}; `at` may move
  //   events    {every: [least, most] seconds, run()}
  //   sounds    whatever else it plays
  //   world     {walls(p)}: how many walls (0 to 3) stand between p and the listener
  scene(spec) {
    if (!ensure() || S?.key === spec.key) return;
    const { key, rooms, world, emitters = [], events = [], sounds = [], fight = false } = spec;
    this.stopScene();
    const names = [...sounds, ...(fight ? FIGHT : []), ...roomSounds(rooms), ...(spec.out || []).map((b) => b[0]), ...emitters.map((e) => e.name)];
    keepOnly([...names, 'glock']); load(names);
    S = { key, world, room: [], out: (spec.out || []).map((b) => new Bed(b, out)), emitters, events, at: null };
    setRoom(rooms[0]);
    S.timer = setInterval(tick, 60);
  },
  stopScene() {
    if (!S) return;
    const o = S; S = null;
    clearInterval(o.timer);
    for (const b of [...o.out, ...o.room]) b.stop(1.2);
    for (const e of o.emitters) { e.L?.stop(0.8); e.L = null; }
    this.lift(false);
  },
  room(name) { if (ensure()) setRoom(name); },
  // retune one of the scene's beds as it goes on: loudness, speed and brightness
  bed(name, o) { S?.out.find((b) => b.name === name)?.tune(o); },

  // -------------------------------------------------------------- music
  // The playlist (see music.js) plays on from scene to scene: 'sleigh' in full, 'sneak' softly, 'talk' under speech
  jukebox: box,
  startMusic(kind = 'sleigh') { if (world) { world.gain.cancelScheduledValues(ctx.currentTime); ease(world.gain, 1, 0.3); } box.start(kind); },
  stopMusic() { box.stop(); },
  funeral() { box.march(); },

  // -------------------------------------------------------------- on foot
  // A step of Fergs (no `at`), or of somebody heavier over there
  footstep(surf, vol = 1, { at = null, rate = 1, ref = 2 } = {}) {
    for (const [s, v, r] of layers(surf)) play(`step_${s}`, { vol: v * vol * 0.44 * rand(0.8, 1.1), rate: r * rate, vary: 0.07, at, ref, far: 34, wet: 0.8 });
  },
  bearStep(surf, at, fast) {
    const vol = fast ? 1.5 : 0.95;
    this.footstep(surf, vol, { at, rate: 0.76 });
    play('thump', { at, vol: vol * 0.16, rate: 0.6, cut: 320, far: 24 }); // the weight of a bear
    if (Math.random() < 0.3) play('cloth', { at, vol: 0.14 * vol, rate: 0.85, far: 14 });
  },
  jump() { play('cloth', { vol: 0.22, rate: 1.25 }); if (Math.random() < 0.45) play('croak', { vol: 0.1, rate: 1.35, len: 0.2 }); },
  land(surf, vol = 1) { this.footstep(surf, 1.25 * vol, { rate: 0.92 }); play('thump', { vol: 0.2 * vol, rate: 0.85, cut: 600 }); },
  // something lands in the pool, or a stroke of a swimmer; power 0 to 1
  splash(at, power = 0.5) { play('splatter', { at, vol: 0.14 + power * 0.55, rate: 1.45 - power * 0.4, cut: 1800 + power * 3200, vary: 0.15, ref: 2.2, far: 40, wet: 1.6 }); },
  rustle(vol = 1) { play('rustle', { vol: 0.3 * vol, vary: 0.12 }); },

  // -------------------------------------------------------------- doors and lifts
  door(open, at) { if (open) play('door_open', { at, vol: 0.7, take: 0, ref: 1.6, vary: 0.08 }); else play('door_close', { at, vol: 0.75, take: 1, ref: 2, vary: 0.08 }); },
  liftDoor(open, at) { play(open ? 'lift_open' : 'lift_close', { at, vol: 0.55, ref: 2, far: 30, vary: 0.02 }); },
  // the motor and the rush of the shaft, from the car at `at` (it may move)
  lift(on, at) {
    if (on && S && !liftL) {
      liftL = [{ name: 'compressor', at, vol: 0.34, rate: 0.62, cut: 420, ref: 2.5, far: 26, walls: 0 }, { name: 'wind_hollow', at, vol: 0.16, rate: 0.8, cut: 900, ref: 2.5, far: 18, walls: 0 }];
      load(liftL.map((e) => e.name));
      S.emitters.push(...liftL);
      play('thump', { at, vol: 0.3, rate: 0.5, cut: 300 });
    } else if (!on && liftL) {
      const old = liftL; liftL = null;
      for (const e of old) { e.L?.stop(0.7); e.L = null; }
      if (S) { S.emitters = S.emitters.filter((e) => !old.includes(e)); play('thump', { at: at || old[0].at, vol: 0.25, rate: 0.55, cut: 300 }); }
    }
  },
  ding(at) { const o = { at, ref: 2.5, cut: 5200 }; glock(1318, 0, 0.3, o); glock(1046, 0.38, 0.3, o); },
  // mini golf: the putt, a knock against the kerb, the ball in the cup
  putt(power) { play('click', { vol: 0.35 + power * 0.4, rate: 0.8 }); play('clink', { vol: 0.1 + power * 0.12, rate: 1.5 }); },
  ballClick(power) { play('click', { vol: 0.1 + power * 0.5, rate: 1.7, vary: 0.06 }); play('clink', { vol: 0.02 + power * 0.06, rate: 2.2 }); },
  pocket() { [0, 0.07, 0.15].forEach((t, i) => play('click', { vol: 0.32 - i * 0.08, rate: 0.55, delay: t })); play('thump', { vol: 0.12, rate: 1.6, delay: 0.05 }); },
  knock(power) { play('click', { vol: 0.12 + power * 0.3, rate: 0.62, vary: 0.1 }); },
  holed(good) { [0, 0.09, 0.16].forEach((t, i) => play('click', { vol: 0.4 - i * 0.1, rate: 0.6, delay: t })); (good ? [784, 1046.5, 1318.5, 1568] : [784, 1046.5]).forEach((f, i) => glock(f, 0.25 + i * 0.1, 0.3)); },
  // basketball: the ball on the maple, on the iron and on the glass, through the net; the crowd and the buzzer
  dribble(at, power) { play('thump', { at, vol: 0.25 + power * 0.5, rate: 1.7, cut: 1500, ref: 4, far: 60, wet: 1.4, vary: 0.05 }); play('step_wood', { at, vol: 0.12 + power * 0.25, rate: 0.75, ref: 4, far: 60 }); },
  rim(at, power) { play('step_metal', { at, vol: 0.3 + power * 0.6, rate: 0.8, ref: 5, far: 60, vary: 0.06 }); play('clink', { at, vol: 0.06 + power * 0.12, rate: 0.55, ref: 5, far: 60 }); },
  backboard(at, power) { play('thump', { at, vol: 0.3 + power * 0.5, rate: 1.25, cut: 2400, ref: 5, far: 60 }); },
  swing() { play('cloth', { vol: 0.35, rate: 1.7 }); play('step_wood', { vol: 0.25, rate: 1.3, vary: 0.1 }); },
  swish(at) { play('cloth', { at, vol: 0.9, rate: 1.5, ref: 5, far: 60, wet: 1.2 }); },
  crowd(at, joy) { for (let i = 0; i < 7; i++) play('roar', { at: { x: at.x - 14 + i * 4, y: at.y + 2, z: at.z + (i % 2 ? 13 : -13) }, vol: 0.16 + joy * 0.14, rate: 1.35 + i * 0.09, cut: 2600, ref: 8, far: 80, vary: 0.1, delay: i * 0.035, walls: 0 }); [784, 988, 1175].forEach((f, i) => glock(f, 0.1 + i * 0.09, 0.22 * joy)); },
  buzzer() { play('horn', { vol: 0.35, rate: 0.7 }); },
  click() { play('click', { vol: 0.4 }); },

  // -------------------------------------------------------------- things to find
  coin() { play('coin', { vol: 0.42, vary: 0.04 }); glock(1568, 0.03, 0.12, { len: 0.7 }); },
  potion() { play('clink', { vol: 0.5 }); play('cloth', { vol: 0.16, delay: 0.12 }); },
  // the cork, a glug or three, and the empty bottle
  drink() { play('cork', { vol: 0.55 }); [0.34, 0.7, 1.04].forEach((t) => play('gulp', { vol: 0.5, delay: t })); play('clink', { vol: 0.25, delay: 1.6 }); },
  success() { play('jingle', { vol: 0.5 }); [523.3, 659.3, 784, 1046.5, 1568].forEach((f, i) => glock(f * (i < 4 ? 2 : 1), 0.05 + i * 0.14, 0.34)); play('jingle', { vol: 0.4, delay: 0.75, rate: 0.95 }); },

  // -------------------------------------------------------------- the fight
  // a bear has seen Fergs: it roars, and the drums go
  alarm(at) {
    play('roar', { at, vol: 1.5, ref: 7, far: 200, rate: 0.95, walls: 0 });
    drum(82, 0.02, 0.55); drum(82, 0.24, 0.35); drum(61.7, 0.44, 0.6);
  },
  jollyShot() { play('jollygun', { vol: 0.75, wet: 1.6 }); play('jingle', { vol: 0.12, rate: 1.4, len: 0.4, delay: 0.03 }); },
  noJolly() { play('click', { vol: 0.5, rate: 0.85 }); play('click', { vol: 0.3, rate: 0.7, delay: 0.09 }); },
  grinchShot(at) { play('grinchgun', { at, vol: 1.15, ref: 6, far: 140, wet: 1.5, vary: 0.07 }); },
  whiz(at) { play('whiz', { at, vol: 0.8, ref: 1.5, far: 12, wet: 0.2, vary: 0.15 }); },
  // a bolt meets a surface
  impact(surf, at) {
    for (const [s, v, r] of layers(surf)) play(`step_${s}`, { at, vol: v * 0.8, rate: r * 1.25, ref: 2.5, far: 40, vary: 0.15 });
    play('thump', { at, vol: 0.35, rate: 1.1, cut: surf === 'snow' ? 700 : 2600, ref: 2, far: 40 });
  },
  bearHit(at) { play('punch', { at, vol: 0.7, ref: 4 }); play('grunt', { at, vol: 0.85, rate: 0.82, ref: 4, delay: 0.05 }); },
  bearDown(at) { play('punch', { at, vol: 0.7, ref: 4 }); play('growl', { at, vol: 1, rate: 0.85, ref: 5, bend: 0.8 }); play('bodyfall', { at, vol: 1.1, rate: 0.8, ref: 5, delay: 0.55 }); [1047, 1319, 1568].forEach((f, i) => glock(f, 0.7 + i * 0.1, 0.16)); },
  hurt() {
    const now = performance.now();
    if (now - ouchT < 160) return; // several at once are one thud, and a frog needs its breath
    ouchT = now;
    play('punch', { vol: 0.75 });
    if (now - croakT > 600) { croakT = now; play('croak', { vol: 0.42, rate: 0.95, delay: 0.04 }); }
  },
  // Only Fergs' own end is heard, past the bus of the world, which is cut off until the music starts again
  dying() { if (ensure()) { world.gain.cancelScheduledValues(ctx.currentTime); ease(world.gain, 0, 0.08); } box.prepareMarch(); return { bus: music, wet: 0 }; },
  defeated() { const o = this.dying(); play('bodyfall', { vol: 0.6, rate: 1.15, delay: 0.25, ...o }); play('croak', { vol: 0.4, rate: 0.7, bend: 0.7, ...o }); },
  // falling in lava: a heavy splash, a yelp, and a long searing hiss
  vaporize() {
    const o = this.dying();
    play('splatter', { vol: 0.9, rate: 0.8, ...o }); play('blast', { vol: 0.4, rate: 1.3, cut: 500, ...o });
    play('croak', { vol: 0.6, rate: 1.25, bend: 0.5, delay: 0.05, ...o }); play('sear', { vol: 0.9, delay: 0.12, ...o }); play('splatter', { vol: 0.4, rate: 0.6, delay: 0.9, ...o });
  },

  // the sleigh's ground proximity warning: "whoop, whoop, PULL UP". Returns its length in seconds, 0 if it can't be heard
  pullUp() { return play('pull_up', { vol: 0.8, vary: 0, wet: 0.1 })?.secs || 0; },

  // the sleigh crashes: a blast that rolls away over the hills, wreckage coming down, the last jingle of the bells
  explode() {
    const o = this.dying();
    play('blast', { vol: 1.2, rate: 0.75, ...o }); play('splatter', { vol: 0.5, rate: 0.6, cut: 900, ...o }); play('croak', { vol: 0.5, rate: 1.3, bend: 0.6, ...o });
    play('rumble', { vol: 0.9, rate: 0.8, delay: 0.15, ...o }); play('bodyfall', { vol: 0.5, rate: 0.8, delay: 0.9, ...o }); play('jingle', { vol: 0.3, rate: 0.8, delay: 1.1, ...o });
  },

  // load the bears' recordings (once)
  loadVoices() {
    if (clipsAsked || !ensure()) return clipsAsked;
    return (clipsAsked = Promise.all(Object.entries(voiceFiles).map(([id, url]) =>
      fetch(url).then((r) => r.arrayBuffer()).then((d) => ctx.decodeAudioData(d)).then(async (b) => {
        if (!b.getChannelData(0).some((v) => Math.abs(v) > 0.01)) return;
        clips[id] = await voiceFx(id, b).catch((e) => { console.warn(`No effect on the voice ${id}:`, e); return b; });
      }).catch((e) => console.warn(`Bear voice ${id} could not be loaded:`, e)))));
  },
  // Say a line of the intro or of a resident: its recording, or else the browser's own speech. done() is true once it is over.
  speak(id, text, { pitch, rate }) {
    this.hush();
    const line = { over: false, done() { return this.over; }, stop() {} };
    if (ensure() && clips[id]) {
      const src = ctx.createBufferSource();
      src.buffer = clips[id]; src.connect(sfx); src.connect(send);
      src.onended = () => { line.over = true; };
      src.start();
      line.stop = () => src.stop();
    } else if (SPEECH && unlocked && !muted && window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(text), all = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
      u.voice = all.find((v) => v.localService && v.default) || all.find((v) => v.localService) || null; // spoken on this computer, if it can
      u.lang = 'en-US'; u.pitch = pitch; u.rate = rate;
      u.onend = u.onerror = () => { line.over = true; };
      speechSynthesis.speak(u);
      line.stop = () => speechSynthesis.cancel();
    } else line.over = line.silent = true;
    this.line = line;
    return line;
  },
  hush() { if (this.line && !this.line.over) this.line.stop(); this.line = null; },
  voiceLength(id) { return clips[id]?.duration || 0; }, // 0: not recorded yet
  // Play a recording from where `at()` is while it lasts: `gain` and `cutoff` say what distance and walls leave
  // of it. Over the radio it is squeezed and hissy.
  bearVoice(id, { gain: vol, at, cutoff, pitch, radio }) {
    if (!clips[id] || !ensure() || muted || voices >= 4) return;
    voices++;
    const t0 = ctx.currentTime + 0.02, src = ctx.createBufferSource();
    src.buffer = clips[id];
    src.playbackRate.value = 1 + (pitch - 1) * 0.35; // each bear a little different
    const place = spot(at(), { ref: 1, rolloff: 0, walls: 0, wet: 0.6 }), into = gain(vol * VOICE * (radio ? 0.7 : 1));
    // the head's own cues are faint in a deep voice, so the far ear also hears less of it
    const side = ctx.createStereoPanner?.(), v = { aim(t) { const p = at(); placeAt(place.pan, p, t); if (side) { if (t) ease(side.pan, rightOf(p) * 0.6, t); else side.pan.value = rightOf(p) * 0.6; } } };
    if (side) { place.pan.disconnect(); place.pan.connect(side).connect(sfx); }
    v.aim(0);
    talking.add(v);
    into.connect(filt('lowpass', cutoff)).connect(place.in);
    if (radio) {
      const sh = ctx.createWaveShaper(), n = Math.ceil(ctx.sampleRate * (src.buffer.duration / src.playbackRate.value + 0.2)), hiss = ctx.createBuffer(1, n, ctx.sampleRate), x = hiss.getChannelData(0);
      sh.curve = new Float32Array(256).map((_, i) => Math.tanh((i / 128 - 1) * 3.2));
      src.connect(filt('highpass', 480)).connect(filt('lowpass', 2700)).connect(sh).connect(into);
      for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * 0.03;
      const h = ctx.createBufferSource(); h.buffer = hiss; h.connect(filt('bandpass', 3000)).connect(into); h.start(t0);
    } else src.connect(into);
    src.start(t0 + (radio ? 0.15 : 0));
    src.onended = () => { voices--; talking.delete(v); setTimeout(() => { place.free(); side?.disconnect(); }, 300); };
  },
};
