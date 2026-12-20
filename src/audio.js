// Tiny WebAudio synth: sleigh bells, jingle melody, alert stings, success chime.
let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;

let unlocked = false;
function ensure() {
  if (!unlocked) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, { type = 'sine', vol = 0.3, attack = 0.01 } = {}) {
  if (!ensure() || muted) return;
  const t0 = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function bell(freq, start, vol = 0.15) {
  tone(freq, start, 0.9, { type: 'sine', vol });
  tone(freq * 2.76, start, 0.4, { type: 'sine', vol: vol * 0.35 });
  tone(freq * 5.4, start, 0.2, { type: 'sine', vol: vol * 0.15 });
}

const N = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392.0, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784 };
// An original little sleigh-ride tune
const melody = [
  ['E4', 1], ['G4', 1], ['C5', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['E4', 2],
  ['F4', 1], ['A4', 1], ['D5', 1], ['C5', 1], ['B4', 1], ['G4', 1], ['G4', 2],
  ['E4', 1], ['G4', 1], ['C5', 1], ['E5', 1], ['D5', 1], ['C5', 1], ['A4', 2],
  ['G4', 1], ['A4', 1], ['B4', 1], ['D5', 1], ['C5', 3], [null, 1],
];

export const audio = {
  unlock() { unlocked = true; ensure(); },
  toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.35; return muted; },
  get muted() { return muted; },
  jingle() {
    for (let i = 0; i < 6; i++) bell(1800 + Math.random() * 600, i * 0.05 + Math.random() * 0.03, 0.04);
  },
  startMusic(kind = 'sleigh') {
    this.stopMusic();
    if (!ensure()) return;
    const beat = kind === 'sneak' ? 0.42 : 0.28;
    const total = melody.reduce((s, [, d]) => s + d, 0) * beat;
    const play = () => {
      let t = 0.05;
      for (const [n, d] of melody) {
        if (n) {
          if (kind === 'sneak') tone(N[n] / 2, t, d * beat * 0.9, { type: 'triangle', vol: 0.05 });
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
  suspicious() { tone(660, 0, 0.18, { type: 'square', vol: 0.06 }); },
  alarm() {
    for (let i = 0; i < 3; i++) {
      tone(880, i * 0.22, 0.18, { type: 'sawtooth', vol: 0.08 });
      tone(660, i * 0.22 + 0.11, 0.1, { type: 'sawtooth', vol: 0.08 });
    }
  },
  arrested() {
    [392, 349, 311, 262].forEach((f, i) => tone(f, i * 0.22, 0.35, { type: 'square', vol: 0.07 }));
  },
  hurt() { tone(140, 0, 0.4, { type: 'sawtooth', vol: 0.12 }); tone(90, 0.05, 0.5, { type: 'square', vol: 0.08 }); },
  jump() { tone(420, 0, 0.12, { type: 'triangle', vol: 0.06 }); tone(640, 0.05, 0.1, { type: 'triangle', vol: 0.04 }); },
  success() {
    ['C5', 'E5', 'G5', 'C5', 'G5'].forEach((n, i) => bell(N[n] * (i === 3 ? 2 : 1), i * 0.13, 0.12));
  },
  click() { tone(900, 0, 0.08, { type: 'triangle', vol: 0.06 }); },
};
