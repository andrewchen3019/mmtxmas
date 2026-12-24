// What the game does to the recordings of the intro and of the bear soldiers. The files in src/voices stay as they were recorded:
// each one is worked over once, when it is loaded.
import { LINES } from './bearLines.js';

const LOUD = 0.17; // how loud every line ends up (RMS of the parts where somebody speaks)

const FX = {
  // Gogo: a deeper, bigger voice. `deeper` is the pitch, 1 as recorded; he speaks no slower for it
  gogo: {
    deeper: 0.74,
    chain: (c) => [filter(c, 'highpass', 45), filter(c, 'lowshelf', 170, 3), filter(c, 'peaking', 2200, 7, 0.7), drive(c, 1.6)],
  },
  // Brown Bear: a presenter at a microphone. No deep lows or airy highs, a nasal edge, squeezed and a bit overdriven
  brownbear: {
    deeper: 1,
    chain: (c) => [
      filter(c, 'highpass', 330), filter(c, 'highpass', 330), filter(c, 'peaking', 1700, 7, 0.9),
      filter(c, 'lowpass', 3600), filter(c, 'lowpass', 3600), squeeze(c), drive(c, 2.6), filter(c, 'lowpass', 4200),
    ],
  },
};
// The bear soldiers: less boom and more bite. The highs carry the words, and tell the ear where they come from
const SOLDIER = {
  deeper: 1,
  chain: (c) => [filter(c, 'highpass', 130), filter(c, 'lowshelf', 300, -7), filter(c, 'peaking', 2600, 7, 0.7), filter(c, 'highshelf', 4500, 5), squeeze(c)],
};

function filter(c, type, freq, db = 0, q = 0.7) { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.gain.value = db; f.Q.value = q; return f; }
function drive(c, k) { const s = c.createWaveShaper(); s.curve = new Float32Array(1025).map((_, i) => Math.tanh((i / 512 - 1) * k) / Math.tanh(k)); s.oversample = '2x'; return s; }
function squeeze(c) { const s = c.createDynamicsCompressor(); s.threshold.value = -24; s.ratio.value = 6; s.attack.value = 0.004; s.release.value = 0.12; return s; }

// bring a line to a loudness, measured over 40 ms pieces and leaving out the pauses
function level(x, rate, to) {
  const n = Math.round(rate * 0.04), r = [];
  for (let i = 0; i + n <= x.length; i += n) { let e = 0; for (let j = i; j < i + n; j++) e += x[j] * x[j]; r.push(e / n); }
  const top = Math.max(...r), on = r.filter((e) => e > top * 0.02);
  if (!(top > 0)) return;
  let k = to / Math.sqrt(on.reduce((a, b) => a + b, 0) / on.length), peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  k = Math.min(k, 0.97 / peak);
  for (let i = 0; i < x.length; i++) x[i] *= k;
}

// Make a voice shorter without changing its pitch (WSOLA): overlap short pieces of it, each taken from
// where it fits on to the one before. Played slower by as much, it then has its old length and a deeper pitch.
function shorten(x, rate, k) {
  const hop = Math.round(rate * 0.02), n = hop * 2, reach = Math.round(rate * 0.011);
  const y = new Float32Array(Math.ceil(x.length * k) + n);
  let from = 0;
  for (let o = 0; o + n <= y.length; o += hop) {
    let at = Math.round(o / k);
    if (o) {
      const next = from + hop; // how the last piece would go on
      let best = -Infinity, pick = at;
      for (let s = Math.max(0, at - reach); s <= at + reach && s + n < x.length; s += 2) {
        let dot = 0, e = 1e-6;
        for (let j = 0; j < hop && next + j < x.length; j += 4) { dot += x[next + j] * x[s + j]; e += x[s + j] * x[s + j]; }
        const fit = dot / Math.sqrt(e);
        if (fit > best) { best = fit; pick = s; }
      }
      at = pick;
    }
    for (let j = 0; j < n && at + j < x.length; j++) y[o + j] += x[at + j] * (o || j >= hop ? 0.5 - 0.5 * Math.cos((Math.PI * j) / hop) : 1);
    from = at;
  }
  return y;
}

// The recording `id` as it is to be heard. Voices without an effect come back untouched.
export async function voiceFx(id, buffer) {
  const who = id.replace(/-\d+$/, ''), fx = FX[who] || (LINES[who] && SOLDIER), Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!fx || !Offline) return buffer;
  const rate = buffer.sampleRate, x = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) buffer.getChannelData(c).forEach((v, i) => { x[i] += v / buffer.numberOfChannels; });
  level(x, rate, LOUD);
  const y = fx.deeper === 1 ? x : shorten(x, rate, fx.deeper);
  const c = new Offline(1, buffer.length, rate), src = c.createBufferSource();
  src.buffer = c.createBuffer(1, y.length, rate);
  src.buffer.getChannelData(0).set(y);
  src.playbackRate.value = fx.deeper;
  fx.chain(c).reduce((a, b) => a.connect(b), src).connect(c.destination);
  src.start();
  const done = await c.startRendering();
  level(done.getChannelData(0), rate, LOUD);
  return done;
}
