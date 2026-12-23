// When the bears talk: chatter inside a squad and walkie-talkie traffic between squads, as in Gogo
// Tower. The lines are in bearLines.js and their recordings in src/voices.
import { audio } from './audio.js';
import { ui } from './ui.js';
import { LINES } from './bearLines.js';

export const CALLSIGNS = ['Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Grizzly', 'Kodiak', 'Teddy', 'Honey', 'Paddington', 'Tinsel', 'Mistletoe', 'Nutcracker', 'Gingerbread', 'Icicle', 'Snowball'];
export class BearTalk {
  constructor(level) { this.level = level; this.recent = {}; this.reset(); }
  reset() { this.queue = []; this.radioT = 8 + Math.random() * 10; ui.setCaption(null); }

  // a line from a group (or a [line, reply] pair), never one of the last few
  pick(kind) {
    const L = LINES[kind], old = (this.recent[kind] ||= []), pool = L.filter((_, i) => !old.includes(i));
    const line = pool[Math.floor(Math.random() * pool.length)], i = L.indexOf(line), id = `${kind}-${i + 1}`;
    old.push(i);
    if (old.length > Math.min(4, L.length - 1)) old.shift();
    return Array.isArray(line) ? line.map((text, j) => ({ text, id: id + 'ab'[j] })) : { text: line, id };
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
  utter({ text, id }, name, at, pitch, radio = false) {
    // a line without a recording yet lasts about as long as it takes to say
    const l = this.level, dur = (audio.voiceLength(id) || 0.5 + text.split(' ').length * 0.3) + (radio ? 0.35 : 0);
    const d = at.distanceTo(l.pos);
    if (d > (radio ? 20 : 34)) return 0;
    const walls = l.wallsBetween(at, l.pos.clone().setY(l.pos.y + 0.6), 3), gain = [1, 0.52, 0.32, 0.2][walls] / (1 + d * 0.12);
    if (gain < 0.05) return dur;
    ui.setCaption(`${radio ? '📻 ' : ''}${name}${walls ? ' (muffled)' : ''}: “${text}”`, dur + 1.2);
    // which ear: along the camera's right
    const pan = d < 0.5 ? 0 : ((at.x - l.pos.x) * -Math.cos(l.viewYaw()) + (at.z - l.pos.z) * Math.sin(l.viewYaw())) / d;
    audio.bearVoice(id, { gain, pan: pan * 0.8, cutoff: [17000, 950, 560, 360][walls], pitch, radio });
    return dur;
  }
  name(b) { return `${b.g.callsign.toUpperCase()} ${b.rank + 1}`; }
  mouth(b) { return b.pos.clone().setY(b.pos.y + 1.5); }
  say(b, line, force = false) {
    if ((b.hp <= 0 && !force) || (!force && this.level.time < b.talkT)) return 0;
    const dur = this.utter(line, this.name(b), this.mouth(b), b.pitch);
    b.talkT = this.level.time + dur + 0.3;
    return dur;
  }
  line(b, kind, force = false) { return this.say(b, this.pick(kind), force); }
  // the caller talks out loud; the radios of the two nearest other squads repeat it
  radio(g, line, from = null) {
    const l = this.level, caller = from?.hp > 0 ? from : l.members(g)[0];
    if (!caller) return 0;
    const dur = this.utter(line, this.name(caller), this.mouth(caller), caller.pitch) || 1.5;
    caller.talkT = l.time + dur + 0.2;
    if (caller.pos.distanceTo(l.pos) > 14) {
      const near = l.squads.filter((o) => o !== g).map((o) => l.members(o)[0]).filter(Boolean).sort((a, b) => a.pos.distanceTo(l.pos) - b.pos.distanceTo(l.pos))[0];
      if (near) this.utter(line, g.callsign.toUpperCase(), this.mouth(near), caller.pitch, true);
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
    const [call, reply] = this.pick('radio');
    const d = this.radio(a, call);
    this.later(d + 0.7, () => { if (l.members(b).length) this.radio(b, reply); });
  }
  // a squad has found Fergs: it calls for help, and the nearest other squad answers and comes
  contact(b) {
    const l = this.level, g = b.g;
    this.line(b, 'contact', true);
    this.later(1.4, () => {
      if (b.hp <= 0) return;
      const d = this.radio(g, this.pick('backup'), b);
      l.helpersFor(g).forEach((h, k) => this.later(d + 0.5 + k * 1.6, () => {
        if (!l.members(h).length) return;
        this.radio(h, this.pick('coming'));
        l.sendSquad(h, l.pos, 10, 5);
      }));
    });
  }
  lost(g) {
    const l = this.level, m = l.members(g);
    if (!m.length) return;
    this.line(m[0], 'lost');
    if (Math.random() < 0.5) this.later(2.5, () => { if (g.alert <= 0) this.radio(g, this.pick('standdown')); });
  }
  squadGone(g) {
    const l = this.level;
    this.later(6 + Math.random() * 5, () => {
      const rest = l.squads.filter((o) => o !== g && l.members(o).length), c = rest[Math.floor(Math.random() * rest.length)];
      if (c) this.radio(c, this.pick('missing'));
    });
  }
}
