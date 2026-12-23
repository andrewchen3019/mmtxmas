// WebAudio sound: synthesised sleigh bells and tunes, plus a procedural sound-effects engine
// (no samples to download). Footsteps are built from what makes the real sound: a low body
// thump, plus many tiny filtered-noise "grains" for crunching snow and gravel, or ringing
// resonances for wood and metal. Ambiences are long filtered-noise beds with slowly
// wandering gusts, and random one-shot events (distant cars, lava plops, raindrops).
let ctx = null;
let master = null, musicBus = null, sfxBus = null, ambBus = null, wetSend = null, reverb = null;
let muted = false;
let musicTimer = null;
const MASTER = 0.5;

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
const SPEECH = true; // false: lines of the intro without a recording are only shown as subtitles
let unlocked = false;
const buffers = {};
function ensure() {
  if (!unlocked) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;
    // gentle glue compression so loud events don't clip
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.2;
    master.connect(comp).connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.9; ambBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    reverb = ctx.createConvolver();
    reverb.buffer = impulse(1.8, 2.6);
    wetSend = ctx.createGain(); wetSend.gain.value = 0;
    sfxBus.connect(wetSend).connect(reverb).connect(master);
    buffers.white = noiseBuffer('white');
    buffers.pink = noiseBuffer('pink');
    buffers.brown = noiseBuffer('brown');
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(kind, secs = 4) {
  const n = ctx.sampleRate * secs;
  const b = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else if (kind === 'pink') {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  }
  return b;
}
// a room's reverb tail: decaying stereo noise
function impulse(secs, decay) {
  const n = ctx.sampleRate * secs;
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
  }
  return b;
}

// ------------------------------------------------------------------ building blocks
function tone(freq, start, dur, { type = 'sine', vol = 0.3, attack = 0.01, bus = musicBus, glide = null } = {}) {
  if (!ensure() || muted) return;
  const t0 = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g).connect(bus);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

// a burst of filtered noise. filter: [type, freq, Q]
function burst(start, dur, vol, filter, { kind = 'white', attack = 0.002, bus = sfxBus, sweep = null, filter2 = null } = {}) {
  const t0 = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = buffers[kind];
  const f = ctx.createBiquadFilter();
  f.type = filter[0]; f.frequency.setValueAtTime(filter[1], t0); f.Q.value = filter[2] ?? 0.7;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
  let node = src.connect(f);
  if (filter2) { const f2 = ctx.createBiquadFilter(); f2.type = filter2[0]; f2.frequency.value = filter2[1]; f2.Q.value = filter2[2] ?? 0.7; node = node.connect(f2); }
  node.connect(g).connect(bus);
  src.start(t0, Math.random() * 3);
  src.stop(t0 + dur + 0.05);
}

// many tiny crackles: the sound of crystals or stones breaking and rubbing under a foot
function grains(start, n, spread, fLo, fHi, vol, { q = 2.5, len = [0.004, 0.014], bus = sfxBus } = {}) {
  for (let i = 0; i < n; i++) {
    const t = start + Math.pow(Math.random(), 1.6) * spread;
    const f = fLo * Math.pow(fHi / fLo, Math.random());
    burst(t, len[0] + Math.random() * (len[1] - len[0]), vol * (0.4 + Math.random() * 0.6), ['bandpass', f, q], { bus });
  }
}

// a struck resonant body (planks, metal), excited by a click
function ring(start, freqs, decay, vol, q = 25) {
  for (const f of freqs) burst(start, decay * (0.6 + Math.random() * 0.5), vol, ['bandpass', f * (0.97 + Math.random() * 0.06), q], { attack: 0.001 });
}

function bell(freq, start, vol = 0.15) {
  tone(freq, start, 0.9, { type: 'sine', vol });
  tone(freq * 2.76, start, 0.4, { type: 'sine', vol: vol * 0.35 });
  tone(freq * 5.4, start, 0.2, { type: 'sine', vol: vol * 0.15 });
}

// ------------------------------------------------------------------ footsteps
const STEP = {
  snow(v) { // compacting powder: a soft squeak-thump and a dense crunch of breaking crystals
    burst(0, 0.09, 0.5 * v, ['lowpass', 380, 0.8], { kind: 'pink' });
    grains(0.005, 26, 0.13, 900, 6000, 0.11 * v, { q: 3 });
    if (Math.random() < 0.35) burst(0.03, 0.07, 0.06 * v, ['bandpass', 2400 + Math.random() * 800, 9]);
  },
  stone(v) { // hard heel tap on stone/concrete
    burst(0, 0.02, 0.35 * v, ['highpass', 2200, 0.7]);
    burst(0, 0.07, 0.5 * v, ['lowpass', 260, 0.9], { kind: 'pink' });
    grains(0.004, 4, 0.03, 2500, 7000, 0.05 * v);
  },
  tile(v) { // polished terrazzo / marble: a crisper click
    burst(0, 0.018, 0.45 * v, ['bandpass', 3200, 1.4]);
    burst(0, 0.06, 0.4 * v, ['lowpass', 300, 0.9], { kind: 'pink' });
  },
  wood(v) { // hollow boards: a thump that rings at the boards' low resonance, sometimes a creak
    burst(0, 0.05, 0.5 * v, ['lowpass', 500, 0.8], { kind: 'pink' });
    ring(0, [140 + Math.random() * 40, 310 + Math.random() * 60], 0.16, 0.5 * v, 9);
    burst(0, 0.015, 0.15 * v, ['highpass', 2500, 0.7]);
    if (Math.random() < 0.12) tone(95 + Math.random() * 50, 0.04, 0.22, { type: 'sawtooth', vol: 0.02 * v, bus: sfxBus, glide: 130 + Math.random() * 60 });
  },
  carpet(v) { burst(0, 0.08, 0.32 * v, ['lowpass', 520, 0.7], { kind: 'pink' }); grains(0.01, 4, 0.05, 1500, 3000, 0.02 * v); },
  metal(v) { // steel plate / lift floor
    burst(0, 0.03, 0.25 * v, ['lowpass', 400, 0.7], { kind: 'pink' });
    ring(0, [520, 1270, 2210, 3480], 0.32, 0.22 * v, 40);
  },
  gravel(v) { // volcanic cinders: coarse, loud grains
    burst(0, 0.08, 0.45 * v, ['lowpass', 320, 0.8], { kind: 'pink' });
    grains(0.0, 30, 0.17, 600, 4200, 0.13 * v, { q: 1.8, len: [0.006, 0.02] });
  },
  grass(v) { // wet, half-frozen lawn
    burst(0, 0.1, 0.35 * v, ['lowpass', 900, 0.7], { kind: 'pink' });
    grains(0.01, 10, 0.1, 1500, 5000, 0.05 * v, { q: 1.2, len: [0.01, 0.03] });
    if (Math.random() < 0.3) burst(0.02, 0.06, 0.05 * v, ['bandpass', 700, 6]);
  },
  leaves(v) { grains(0, 24, 0.25, 2500, 9000, 0.06 * v, { q: 1, len: [0.01, 0.04] }); burst(0, 0.06, 0.2 * v, ['lowpass', 400]); },
  ice(v) { burst(0, 0.015, 0.4 * v, ['bandpass', 4200, 2]); burst(0, 0.05, 0.3 * v, ['lowpass', 300], { kind: 'pink' }); ring(0.002, [2900, 4700], 0.12, 0.05 * v, 30); },
  rock(v) { burst(0, 0.05, 0.45 * v, ['lowpass', 300, 0.8], { kind: 'pink' }); grains(0, 8, 0.06, 1500, 6000, 0.08 * v, { q: 2 }); },
};
STEP.deepsnow = STEP.snow; STEP.asphalt = STEP.stone; STEP.marble = STEP.tile;

// ------------------------------------------------------------------ ambiences
let amb = null;
function loopNoise(kind, out, gain = 1) {
  const s = ctx.createBufferSource();
  s.buffer = buffers[kind]; s.loop = true;
  const g = ctx.createGain(); g.gain.value = gain;
  s.connect(g).connect(out);
  s.start(0, Math.random() * 3.5);
  return { s, g };
}
function filt(type, f, q = 0.7) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
// a gain that slowly wanders between lo and hi (gusts, swells)
function wander(param, lo, hi, every = 1.5) {
  return { param, lo, hi, every, next: 0 };
}

const AMB = {
  // a howling mountain blizzard: roaring pink-noise gusts, a whistling high band, deep rumble
  blizzard(A) {
    const roar = filt('bandpass', 500, 0.6); const rg = ctx.createGain(); roar.connect(rg).connect(A.layer('main'));
    loopNoise('pink', roar, 1.5);
    const whistle = filt('bandpass', 1300, 12); const wg = ctx.createGain(); whistle.connect(wg).connect(A.layer('main'));
    loopNoise('white', whistle, 0.35);
    const low = filt('lowpass', 120); loopNoise('brown', low, 0.6); low.connect(A.layer('main'));
    A.wanders.push(wander(rg.gain, 0.15, 0.9, 1.2), wander(roar.frequency, 300, 900, 2), wander(wg.gain, 0.0, 0.25, 1.7), wander(whistle.frequency, 800, 1900, 2.5));
  },
  wind(A) {
    const roar = filt('bandpass', 400, 0.5); const rg = ctx.createGain(); roar.connect(rg).connect(A.layer('main'));
    loopNoise('pink', roar, 0.8);
    A.wanders.push(wander(rg.gain, 0.05, 0.35, 2.5), wander(roar.frequency, 250, 650, 3));
  },
  // a big city at night: traffic rumble, tyres on slush passing by, far-off horns and sirens
  city(A) {
    const out = A.layer('main');
    const rumble = filt('lowpass', 220); loopNoise('brown', rumble, 0.9); rumble.connect(out);
    const hiss = filt('bandpass', 1200, 0.5); const hg = ctx.createGain(); hiss.connect(hg).connect(out); loopNoise('pink', hiss, 0.12);
    A.wanders.push(wander(hg.gain, 0.3, 1.0, 3));
    this.wind(A);
    A.events.push({ every: [3, 8], fn: () => { // a car hissing past on wet slush
      const d = 2 + Math.random() * 2, v = 0.12 + Math.random() * 0.15, lo = 300 + Math.random() * 300;
      const t0 = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = buffers.pink;
      const f = filt('bandpass', lo, 0.8), g = ctx.createGain();
      f.frequency.setValueAtTime(lo, t0); f.frequency.linearRampToValueAtTime(lo * 2.2, t0 + d * 0.5); f.frequency.linearRampToValueAtTime(lo * 0.8, t0 + d);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + d * 0.5); g.gain.linearRampToValueAtTime(0, t0 + d);
      s.connect(f).connect(g).connect(out); s.start(t0, Math.random() * 3); s.stop(t0 + d + 0.1);
    } });
    A.events.push({ every: [14, 30], fn: () => { // distant horn
      const f = 330 + Math.random() * 120;
      for (const k of [1, 1.26]) { const o = ctx.createOscillator(), g = ctx.createGain(), lp = filt('lowpass', 900); o.type = 'sawtooth'; o.frequency.value = f * k; const t0 = ctx.currentTime, d = 0.25 + Math.random() * 0.4; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.012, t0 + 0.03); g.gain.setValueAtTime(0.012, t0 + d); g.gain.linearRampToValueAtTime(0, t0 + d + 0.05); o.connect(lp).connect(g).connect(out); o.start(t0); o.stop(t0 + d + 0.1); }
    } });
    A.events.push({ every: [35, 70], fn: () => { // far-off siren, wailing
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = filt('lowpass', 1500); o.type = 'triangle';
      const t0 = ctx.currentTime, d = 6;
      for (let t = 0; t < d; t += 1.5) { o.frequency.setValueAtTime(650, t0 + t); o.frequency.linearRampToValueAtTime(1050, t0 + t + 0.75); o.frequency.linearRampToValueAtTime(650, t0 + t + 1.5); }
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.01, t0 + 2); g.gain.linearRampToValueAtTime(0, t0 + d);
      o.connect(lp).connect(g).connect(out); o.start(t0); o.stop(t0 + d);
    } });
  },
  // freezing rain on stone and lawns: a hiss, drips and the odd gutter splash
  rain(A) {
    const out = A.layer('main');
    const h = filt('highpass', 900); const lp = filt('lowpass', 7000); loopNoise('white', h, 0.18); h.connect(lp).connect(out);
    const pat = filt('bandpass', 3000, 0.8); loopNoise('pink', pat, 0.15); pat.connect(out);
    this.wind(A);
    A.events.push({ every: [0.03, 0.12], fn: () => { if (!muted) { const f = 1800 + Math.random() * 3500; burst(0, 0.012, 0.03 + Math.random() * 0.05, ['bandpass', f, 4], { bus: out }); } } });
    A.events.push({ every: [1, 3], fn: () => { burst(0, 0.12, 0.04, ['bandpass', 600 + Math.random() * 400, 3], { bus: out, sweep: 1400 }); } });
  },
  // a live volcano: ground rumble, glooping bubbles, crackling crust, hissing vents, fountain roar
  lava(A) {
    const out = A.layer('main');
    const rumble = filt('lowpass', 70); const rg = ctx.createGain(); loopNoise('brown', rumble, 1.6); rumble.connect(rg).connect(out);
    A.wanders.push(wander(rg.gain, 0.4, 1.2, 2));
    const hiss = filt('highpass', 3500); const hg = ctx.createGain(); loopNoise('white', hiss, 0.03); hiss.connect(hg).connect(out);
    A.wanders.push(wander(hg.gain, 0.2, 1.0, 1.4));
    const fount = filt('bandpass', 380, 0.7); loopNoise('pink', fount, 1.2); const fl = filt('lowpass', 1400); fount.connect(fl).connect(A.layer('fountain'));
    A.layers.get('fountain').gain.value = 0;
    A.events.push({ every: [0.08, 0.35], fn: () => { // a bubble bursting: a pitch-rising plop
      const near = A.layers.get('near')?.gain.value ?? 0.5;
      if (Math.random() > 0.3 + near * 0.7) return;
      const f = 70 + Math.random() * 120, v = (0.05 + Math.random() * 0.08) * (0.4 + near);
      tone(f, 0, 0.12 + Math.random() * 0.1, { type: 'sine', vol: v, attack: 0.004, bus: out, glide: f * (2 + Math.random()) });
      burst(0.03, 0.05, v * 0.6, ['bandpass', 400 + Math.random() * 600, 2], { bus: out });
    } });
    A.events.push({ every: [0.05, 0.25], fn: () => { grains(0, 1 + Math.floor(Math.random() * 3), 0.05, 1500, 8000, 0.05, { bus: out, q: 1.5 }); } });
    A.layer('near'); A.layers.get('near').gain.value = 0.5;
  },
  indoor(A) {
    const out = A.layer('main');
    const hum = ctx.createOscillator(); hum.frequency.value = 60; const hg = ctx.createGain(); hg.gain.value = 0.006; hum.connect(hg).connect(out); hum.start(); A.oscs.push(hum);
    const air = filt('lowpass', 400); loopNoise('pink', air, 0.15); air.connect(out);
  },
  fire(A) { // crackling hearth (layer 'fire', set by distance)
    const out = A.layer('fire'); A.layers.get('fire').gain.value = 0;
    const roar = filt('lowpass', 500); loopNoise('brown', roar, 0.5); roar.connect(out);
    A.events.push({ every: [0.04, 0.3], fn: () => { burst(0, 0.006 + Math.random() * 0.02, 0.15 + Math.random() * 0.3, ['highpass', 1200 + Math.random() * 3000, 0.8], { bus: out }); } });
  },
};

const N = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392.0, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784 };
// An original little sleigh-ride tune
const melody = [
  ['E4', 1], ['G4', 1], ['C5', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['E4', 2],
  ['F4', 1], ['A4', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['G4', 1], ['G4', 2],
  ['E4', 1], ['G4', 1], ['C5', 1], ['E5', 1], ['D5', 1], ['C5', 1], ['A4', 2],
  ['G4', 1], ['A4', 1], ['B4', 1], ['D5', 1], ['C5', 3], [null, 1],
];

let liftNodes = null;

export const audio = {
  unlock() { unlocked = true; ensure(); },
  toggleMute() { muted = !muted; if (muted) window.speechSynthesis?.cancel(); if (master) master.gain.value = muted ? 0 : MASTER; return muted; },
  get muted() { return muted; },
  jingle() {
    for (let i = 0; i < 6; i++) bell(1800 + Math.random() * 600, i * 0.05 + Math.random() * 0.03, 0.03);
  },
  startMusic(kind = 'sleigh') {
    this.stopMusic();
    if (!ensure()) return;
    if (kind === 'lair') { // Gogo's lair: a slow, growling bass
      const growl = () => [98, 92.5, 87.3, 92.5].forEach((f, i) => { tone(f, 0.05 + i * 1.1, 1.3, { type: 'sawtooth', vol: 0.05, attack: 0.08 }); tone(f * 1.5, 0.05 + i * 1.1, 1.2, { type: 'triangle', vol: 0.05, attack: 0.1 }); });
      growl();
      musicTimer = setInterval(growl, 4400);
      return;
    }
    const beat = kind === 'sneak' ? 0.42 : 0.28;
    const total = melody.reduce((s, [, d]) => s + d, 0) * beat;
    const play = () => {
      let t = 0.05;
      for (const [n, d] of melody) {
        if (n) {
          if (kind === 'sneak') tone(N[n] / 2, t, d * beat * 0.9, { type: 'triangle', vol: 0.035 });
          else bell(N[n], t, 0.07);
        }
        t += d * beat;
      }
      if (kind === 'sleigh') for (let b = 0; b < total / beat; b += 2) this._shake(b * beat);
    };
    play();
    musicTimer = setInterval(play, total * 1000);
  },
  _shake(t) {
    for (let i = 0; i < 3; i++) tone(2500 + Math.random() * 1500, t + i * 0.03, 0.12, { type: 'triangle', vol: 0.015 });
  },
  stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; },

  // -------------------------------------------------------------- effects
  footstep(surf, vol = 1) {
    if (!ensure() || muted) return;
    (STEP[surf] || STEP.stone)(Math.min(1.5, vol));
  },
  // how much of the reverb (stone halls, stairwells) to mix in, 0..1
  setReverb(v) {
    if (!ensure()) return;
    wetSend.gain.setTargetAtTime(v * 0.6, ctx.currentTime, 0.3);
  },
  ambience(kinds) {
    if (!ensure()) return;
    const list = Array.isArray(kinds) ? kinds : [kinds];
    const key = list.join('+');
    if (amb && amb.key === key) return;
    this.stopAmbience();
    const out = ctx.createGain(); out.gain.value = 0; out.connect(ambBus);
    out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2);
    const A = {
      key, out, wanders: [], events: [], oscs: [], layers: new Map(),
      layer(name) {
        if (!this.layers.has(name)) { const g = ctx.createGain(); g.connect(out); this.layers.set(name, g); }
        return this.layers.get(name);
      },
    };
    for (const k of list) AMB[k]?.call(AMB, A);
    amb = A;
    const tick = () => {
      if (amb !== A) return;
      const now = ctx.currentTime;
      for (const w of A.wanders) {
        if (now >= w.next) {
          const dur = w.every * (0.5 + Math.random());
          w.param.linearRampToValueAtTime(w.lo + Math.random() * (w.hi - w.lo), now + dur);
          w.next = now + dur;
        }
      }
      for (const e of A.events) {
        if (!e.next) e.next = now + e.every[0] + Math.random() * (e.every[1] - e.every[0]);
        if (now >= e.next) { if (!muted) e.fn(); e.next = now + e.every[0] + Math.random() * (e.every[1] - e.every[0]); }
      }
    };
    A.timer = setInterval(tick, 30);
  },
  stopAmbience() {
    if (!amb) return;
    const A = amb; amb = null;
    clearInterval(A.timer);
    const now = ctx.currentTime;
    A.out.gain.cancelScheduledValues(now);
    A.out.gain.setValueAtTime(A.out.gain.value, now);
    A.out.gain.linearRampToValueAtTime(0, now + 0.6);
    setTimeout(() => { A.out.disconnect(); A.oscs.forEach((o) => o.stop()); }, 800);
  },
  // loudness of a named part of the current ambience (e.g. 'fountain', 'fire', 'main')
  setLayer(name, v) {
    if (!amb || !ctx) return;
    const g = amb.layers.get(name);
    if (g) g.gain.setTargetAtTime(v, ctx.currentTime, 0.15);
  },
  // a lava fountain spurting: a deep whoomp and a splatter of falling gobbets
  lavaBurst(vol = 1) {
    if (!ensure() || muted || vol < 0.02) return;
    burst(0, 0.6, 0.5 * vol, ['lowpass', 160, 1], { kind: 'brown', attack: 0.03 });
    burst(0, 0.9, 0.25 * vol, ['bandpass', 500, 0.8], { kind: 'pink', attack: 0.05, sweep: 250 });
    for (let i = 0; i < 8; i++) burst(0.6 + Math.random() * 1.2, 0.08, 0.06 * vol, ['bandpass', 300 + Math.random() * 500, 2], { kind: 'pink' });
  },
  lift(on) {
    if (!ensure()) return;
    if (on && !liftNodes) {
      const s = ctx.createBufferSource(); s.buffer = buffers.brown; s.loop = true;
      const f = filt('lowpass', 160), g = ctx.createGain();
      const o = ctx.createOscillator(); o.frequency.value = 110; const og = ctx.createGain(); og.gain.value = 0.01;
      g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(muted ? 0 : 0.5, ctx.currentTime + 1);
      s.connect(f).connect(g).connect(sfxBus); o.connect(og).connect(g);
      s.start(); o.start();
      liftNodes = { s, o, g };
    } else if (!on && liftNodes) {
      const L = liftNodes; liftNodes = null;
      L.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      setTimeout(() => { L.s.stop(); L.o.stop(); }, 700);
    }
  },
  ding() { tone(1318, 0, 1.2, { vol: 0.12, bus: sfxBus }); tone(1046, 0.35, 1.4, { vol: 0.12, bus: sfxBus }); },
  door() { if (!ensure() || muted) return; burst(0, 0.5, 0.15, ['lowpass', 300], { kind: 'brown', attack: 0.05 }); ring(0.45, [180, 420], 0.2, 0.2, 8); },

  suspicious() { tone(660, 0, 0.18, { type: 'square', vol: 0.06 }); },
  alarm() {
    for (let i = 0; i < 3; i++) {
      tone(880, i * 0.22, 0.18, { type: 'sawtooth', vol: 0.08 });
      tone(660, i * 0.22 + 0.11, 0.1, { type: 'sawtooth', vol: 0.08 });
    }
  },
  coin() { bell(1568, 0, 0.07); bell(2093, 0.07, 0.08); },
  jollyShot() {
    if (!ensure() || muted) return;
    tone(520, 0, 0.16, { type: 'triangle', vol: 0.12, glide: 1500, bus: sfxBus });
    burst(0, 0.07, 0.16, ['bandpass', 2600, 1.2]);
    tone(2637, 0.03, 0.25, { vol: 0.03, bus: sfxBus });
  },
  noJolly() { tone(180, 0, 0.12, { type: 'square', vol: 0.05, bus: sfxBus }); },
  grinchShot(vol = 1) {
    if (!ensure() || muted || vol < 0.03) return;
    tone(420, 0, 0.22, { type: 'sawtooth', vol: 0.09 * vol, glide: 110, bus: sfxBus });
    burst(0, 0.16, 0.2 * vol, ['bandpass', 700, 1.5], { kind: 'pink', sweep: 250 });
  },
  // load the bears' recordings (once)
  loadVoices() {
    if (clipsAsked || !ensure()) return clipsAsked;
    return (clipsAsked = Promise.all(Object.entries(voiceFiles).map(([id, url]) =>
      fetch(url).then((r) => r.arrayBuffer()).then((d) => ctx.decodeAudioData(d)).then((b) => {
        if (b.getChannelData(0).some((v) => Math.abs(v) > 0.01)) clips[id] = b;
      }).catch((e) => console.warn(`Bear voice ${id} could not be loaded:`, e)))));
  },
  // Say a line of the intro: its recording, or else the browser's own speech. done() is true once it is over.
  speak(id, text, { pitch, rate }) {
    this.hush();
    const line = { over: false, done() { return this.over; }, stop() {} };
    if (ensure() && clips[id]) {
      const src = ctx.createBufferSource();
      src.buffer = clips[id]; src.connect(sfxBus);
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
    } else line.over = true;
    this.line = line;
    return line;
  },
  hush() { if (this.line && !this.line.over) this.line.stop(); this.line = null; },
  voiceLength(id) { return clips[id]?.duration || 0; }, // 0: not recorded yet
  // Play a recording: `gain` and `cutoff` for distance and walls, `pan` for direction. Over the radio
  // it is squeezed and hissy.
  bearVoice(id, { gain, pan, cutoff, pitch, radio }) {
    if (!clips[id] || !ensure() || muted || voices >= 4) return;
    voices++;
    const t0 = ctx.currentTime + 0.02, src = ctx.createBufferSource();
    src.buffer = clips[id];
    src.playbackRate.value = 1 + (pitch - 1) * 0.35; // each bear a little different
    const out = ctx.createGain(), side = ctx.createStereoPanner();
    out.gain.value = gain * (radio ? 0.7 : 1); side.pan.value = pan;
    out.connect(filt('lowpass', cutoff)).connect(side).connect(sfxBus);
    if (radio) {
      const sh = ctx.createWaveShaper();
      sh.curve = new Float32Array(256).map((_, i) => Math.tanh((i / 128 - 1) * 3.2));
      src.connect(filt('highpass', 480)).connect(filt('lowpass', 2700)).connect(sh).connect(out);
      const h = ctx.createBufferSource(), hg = ctx.createGain();
      h.buffer = buffers.white; h.loop = true; hg.gain.value = 0.03;
      h.connect(filt('bandpass', 3000)).connect(hg).connect(out);
      h.start(t0); h.stop(t0 + src.buffer.duration / src.playbackRate.value + 0.2);
    } else src.connect(out);
    src.start(t0 + (radio ? 0.15 : 0));
    src.onended = () => { voices--; setTimeout(() => side.disconnect(), 200); };
  },
  bearHit() { tone(240, 0, 0.14, { type: 'triangle', vol: 0.12, glide: 150, bus: sfxBus }); bell(1319, 0.02, 0.04); },
  bearDown() { tone(260, 0, 0.6, { type: 'triangle', vol: 0.12, glide: 70, bus: sfxBus }); [1047, 1319, 1568].forEach((f, i) => bell(f, 0.25 + i * 0.09, 0.08)); },
  // a glug or three and a warm glow
  drink() {
    [0, 0.13, 0.26].forEach((t, i) => tone(230 + i * 60, t, 0.1, { type: 'sine', vol: 0.16, glide: 420 + i * 90, bus: sfxBus }));
    [784, 988, 1319].forEach((f, i) => bell(f, 0.4 + i * 0.08, 0.06));
  },
  potion() { bell(988, 0, 0.07); bell(1319, 0.08, 0.07); bell(1760, 0.16, 0.05); },
  defeated() {
    [392, 349, 311, 262].forEach((f, i) => tone(f, i * 0.22, 0.35, { type: 'square', vol: 0.07 }));
  },
  hurt() { tone(140, 0, 0.4, { type: 'sawtooth', vol: 0.12 }); tone(90, 0.05, 0.5, { type: 'square', vol: 0.08 }); },
  // falling in lava: a splash of flame, a long searing hiss with crackles, a last yelp and a puff
  vaporize() {
    if (!ensure() || muted) return;
    burst(0, 0.7, 0.6, ['lowpass', 260, 1], { kind: 'brown', attack: 0.02 });
    burst(0, 2.3, 0.22, ['highpass', 2600], { attack: 0.08, sweep: 5200 });
    burst(0.05, 2.2, 0.3, ['bandpass', 420, 0.7], { kind: 'pink', attack: 0.2 });
    tone(620, 0.05, 0.7, { type: 'triangle', vol: 0.12, glide: 170, bus: sfxBus });
    grains(0.1, 40, 2, 900, 4200, 0.18);
    burst(1.95, 0.9, 0.5, ['lowpass', 700, 0.8], { kind: 'pink', attack: 0.04, sweep: 120 });
    [196, 156, 131].forEach((f, i) => tone(f, 3 + i * 0.28, 1.1, { type: 'triangle', vol: 0.1 }));
  },
  // a frog's little hop: a soft push-off and a "hup"
  jump() {
    if (!ensure() || muted) return;
    burst(0, 0.05, 0.2, ['lowpass', 400], { kind: 'pink' });
    tone(300, 0, 0.12, { type: 'triangle', vol: 0.05, glide: 520 });
  },
  success() {
    ['C5', 'E5', 'G5', 'C5', 'G5'].forEach((n, i) => bell(N[n] * (i === 3 ? 2 : 1), i * 0.13, 0.12));
  },
  click() { tone(900, 0, 0.08, { type: 'triangle', vol: 0.06 }); },
};
