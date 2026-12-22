// What the bears say: chatter inside a squad and walkie-talkie traffic between squads, ported from
// Gogo Tower. Lines use {me} and {you} (call signs) and {place}.
import { audio } from './audio.js';
import { ui } from './ui.js';

export const CALLSIGNS = ['Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Grizzly', 'Kodiak', 'Teddy', 'Honey', 'Paddington', 'Tinsel', 'Mistletoe', 'Nutcracker', 'Gingerbread', 'Icicle', 'Snowball'];
const LINES = {
  search: ['Stay together. Check behind everything.', 'Eyes open. That frog could be anywhere.', 'Nothing here. Moving on.', 'Quiet night. Too quiet.', 'I hate the Christmas shift.', 'Keep your paws off the trigger until you see him.', 'Check the bushes. He is small.', 'Look sharp. Somebody is bringing presents.', 'Remember the drill. Nobody walks alone.'],
  contact: ['Contact! Frog spotted! Move up!', 'There he is! Open fire!', 'Frog! Right there!', 'Intruder! He has a present!', 'Got eyes on the frog!', 'He is here! Light him up!'],
  flank: ['Cover me! Moving to flank!', 'Go around! Cut him off!', 'Push left, I will hold here!', 'Keep him pinned!', 'Flank right! Now!', 'Pin him down, I am going around!'],
  hit: ['Oof! I am hit!', 'Ow! My stuffing!', 'He got me!', 'Agh! Just a scratch!', 'I am leaking fluff!', 'Ouch! That was jolly!'],
  down: ['Aah! Bear down!', 'Not the stuffing...', 'Medic! Medic...', 'I feel... so... jolly...', 'Bear down! Bear down!'],
  lost: ['Where did he go?', 'Lost visual. Fan out.', 'He went quiet. Search the area.', 'Lost him. Back to patrol, but stay alert.', 'He cannot have hopped far.'],
  underfire: ['Taking fire!', 'Shots from over there!', 'Where is that coming from?', 'Return fire!', 'We are pinned! Push up!'],
  noise: ['Gunfire! Over there!', 'Shots fired, check it out!', 'Did you hear that? Jolly gun!'],
  // in-person conversations: [first speaker, reply]
  chat: [
    ['Did you hear that?', 'Probably just the wind.'],
    ['Is it true he is a frog?', 'A mini one. Watch your feet.'],
    ['My paws are freezing.', 'Walk it off. No overtime for cold paws.'],
    ['Anybody bring honey?', 'Not since the gingerbread incident.'],
    ['What do we have against presents anyway?', 'Orders are orders.'],
    ['Think the frog will make it this far?', 'Not past us he will not.'],
    ['I miss the forest.', 'Focus, rookie.'],
    ['Smell that?', 'Pine needles. Suspicious.'],
    ['Nice hat.', 'You are wearing the same one.'],
    ['Shift change in ten.', 'Then stay alert for ten more.'],
  ],
  // radio traffic: [caller, reply]
  check: [
    ['{you}, this is {me}. Radio check, over.', '{me}, {you}. Loud and clear, over.'],
    ['{me} to {you}. Status report, over.', '{you} here. All quiet by the {place}, over.'],
    ['{you}, {me}. What is your position? Over.', '{me}, we are sweeping the {place}. Over.'],
    ['{you}, {me}. Anything on your end? Over.', 'Negative, {me}. Just snowmen. Over.'],
    ['{you}, {me}. Cocoa run after this sweep? Over.', 'Focus, {me}. Radio discipline. Out.'],
  ],
  callContact: ['{me} to all units! Contact by the {place}! Frog spotted, over!', '{me} here! Engaging the frog by the {place}! Need backup!'],
  ack: ['{me} copies! Moving to the {place}!', '{me} en route! Hold him there!', 'Copy that, {me} is coming!'],
  missing: ['{you}, respond! {you}, come in!', '{you} is not answering. Something is wrong, over.'],
  callLost: ['{me} to all units. Lost the intruder. Resume patrol, over.', 'Frog has gone dark. All units, sweep your sectors, over.'],
};
const fill = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

// a word is spoken as its vowels: one syllable each
function syllables(text) {
  const out = [];
  for (const raw of text.split(/\s+/)) {
    const word = raw.toLowerCase();
    if (!word) continue;
    const parts = word.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$)?/g) || [word];
    parts.forEach((g, i) => {
      const end = i === parts.length - 1;
      out.push({ vowel: (g.match(/[aeiouy]/) || ['a'])[0], hiss: /^[szfh]|sh|ch|th/.test(g), len: /^[tkpbdgc]/.test(g) ? 0.12 : 0.135, end, pause: end && /[.!?]$/.test(raw) ? 0.22 : end && /[,;:]$/.test(raw) ? 0.13 : 0, stress: raw.endsWith('!') });
    });
  }
  return out;
}

export class BearTalk {
  constructor(level) { this.level = level; this.recent = {}; this.reset(); }
  reset() { this.queue = []; this.radioT = 8 + Math.random() * 10; ui.setCaption(null); }

  // a line from a bank, never one of the last few
  pick(kind) {
    const L = LINES[kind], old = (this.recent[kind] ||= []), pool = L.filter((_, i) => !old.includes(i));
    const line = pool[Math.floor(Math.random() * pool.length)];
    old.push(L.indexOf(line));
    if (old.length > Math.min(4, L.length - 1)) old.shift();
    return line;
  }
  later(delay, run) { this.queue.push({ at: this.level.time + delay, run }); }
  update(dt) {
    const now = this.level.time, due = this.queue.filter((q) => q.at <= now);
    this.queue = this.queue.filter((q) => q.at > now);
    for (const q of due) q.run();
    this.radioT -= dt;
    if (this.radioT <= 0) { this.radioT = 16 + Math.random() * 14; this.radioCheck(); }
  }

  // heard from `at`: quieter with distance and duller through walls. Returns how long it lasts.
  utter(text, name, at, pitch, radio = false) {
    const l = this.level, syl = syllables(text), dur = syl.reduce((n, s) => n + s.len + s.pause, 0.15) + (radio ? 0.35 : 0);
    const d = at.distanceTo(l.pos);
    if (d > (radio ? 20 : 34)) return 0;
    const walls = l.wallsBetween(at, l.pos.clone().setY(l.pos.y + 0.6), 3), gain = [1, 0.52, 0.32, 0.2][walls] / (1 + d * 0.12);
    if (gain < 0.05) return dur;
    ui.setCaption(`${radio ? '📻 ' : ''}${name}${walls ? ' (muffled)' : ''}: “${text}”`, dur + 1.2);
    // which ear: along the camera's right
    const pan = d < 0.5 ? 0 : ((at.x - l.pos.x) * -Math.cos(l.viewYaw()) + (at.z - l.pos.z) * Math.sin(l.viewYaw())) / d;
    audio.bearVoice(syl, { gain, pan: pan * 0.8, cutoff: [17000, 950, 560, 360][walls], pitch, radio, dur, exclaim: text.includes('!'), question: /\?\s*$/.test(text) });
    return dur;
  }
  name(b) { return `${b.g.callsign.toUpperCase()} ${b.rank + 1}`; }
  mouth(b) { return b.pos.clone().setY(b.pos.y + 1.5); }
  say(b, text, force = false) {
    if ((b.hp <= 0 && !force) || (!force && this.level.time < b.talkT)) return 0;
    const dur = this.utter(text, this.name(b), this.mouth(b), b.pitch);
    b.talkT = this.level.time + dur + 0.3;
    return dur;
  }
  line(b, kind, force = false) { return this.say(b, this.pick(kind), force); }
  // the caller talks out loud; the radios of the two nearest other squads repeat it
  radio(g, text, from = null) {
    const l = this.level, caller = from?.hp > 0 ? from : l.members(g)[0];
    if (!caller) return 0;
    const dur = this.utter(text, this.name(caller), this.mouth(caller), caller.pitch) || 1.5;
    caller.talkT = l.time + dur + 0.2;
    if (caller.pos.distanceTo(l.pos) > 14) {
      const near = l.squads.filter((o) => o !== g).map((o) => l.members(o)[0]).filter(Boolean).sort((a, b) => a.pos.distanceTo(l.pos) - b.pos.distanceTo(l.pos))[0];
      if (near) this.utter(text, g.callsign.toUpperCase(), this.mouth(near), caller.pitch, true);
    }
    return dur;
  }

  chatter(g) {
    const l = this.level, m = l.members(g);
    g.chatter = g.alert > 0 ? 5 + Math.random() * 4 : 13 + Math.random() * 12;
    const near = m.filter((b) => b.pos.distanceTo(l.pos) < 34);
    if (!near.length) return;
    if (g.alert > 0) { this.line(near[Math.floor(Math.random() * near.length)], Math.random() < 0.65 ? 'flank' : 'search'); return; }
    if (m.length < 2 || Math.random() > 0.65) { this.line(near[0], 'search'); return; }
    const [a, b] = this.pick('chat'), second = m.find((o) => o !== near[0]);
    const d = this.say(near[0], a);
    if (d) this.later(d + 0.35, () => this.say(second, b));
  }
  radioCheck() {
    const l = this.level, live = l.squads.filter((g) => l.members(g).length && g.alert <= 0);
    if (live.length < 2) return;
    const a = live[Math.floor(Math.random() * live.length)], rest = live.filter((g) => g !== a), b = rest[Math.floor(Math.random() * rest.length)];
    const [call, reply] = this.pick('check'), v = { me: a.callsign, you: b.callsign, place: l.placeName(l.members(b)[0].pos) };
    const d = this.radio(a, fill(call, v));
    this.later(d + 0.7, () => { if (l.members(b).length) this.radio(b, fill(reply, v)); });
  }
  // a squad has found Fergs: it calls for help, and the nearest other squad answers and comes
  contact(b) {
    const l = this.level, g = b.g, place = l.placeName(l.pos);
    this.line(b, 'contact', true);
    this.later(1.4, () => {
      if (b.hp <= 0) return;
      const d = this.radio(g, fill(this.pick('callContact'), { me: g.callsign, place }), b);
      l.helpersFor(g).forEach((h, k) => this.later(d + 0.5 + k * 1.6, () => {
        if (!l.members(h).length) return;
        this.radio(h, fill(this.pick('ack'), { me: h.callsign, place }));
        l.sendSquad(h, l.pos, 10, 5);
      }));
    });
  }
  lost(g) {
    const l = this.level, m = l.members(g);
    if (!m.length) return;
    this.line(m[0], 'lost');
    if (Math.random() < 0.5) this.later(2.5, () => { if (g.alert <= 0) this.radio(g, fill(this.pick('callLost'), { me: g.callsign })); });
  }
  squadGone(g) {
    const l = this.level;
    this.later(6 + Math.random() * 5, () => {
      const rest = l.squads.filter((o) => o !== g && l.members(o).length), c = rest[Math.floor(Math.random() * rest.length)];
      if (c) this.radio(c, fill(this.pick('missing'), { me: c.callsign, you: g.callsign }));
    });
  }
}
