// When the bears talk: to their own squad, and over the radio when they call for backup.
// The lines are in bearLines.js and their recordings in src/voices.
import { audio } from './audio.js';
import { ui } from './ui.js';
import { LINES } from './bearLines.js';

// how far a voice carries: what 0, 1, 2 or 3 walls leave of its loudness and of its highs. The words stay clear
const WALLS = [[1, 20000], [0.75, 3200], [0.55, 2000], [0.4, 1300]];
export const CALLSIGNS = ['Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Grizzly', 'Kodiak', 'Teddy', 'Honey', 'Paddington', 'Tinsel', 'Mistletoe', 'Nutcracker', 'Gingerbread', 'Icicle', 'Snowball'];
// seconds before any bear says the same kind of thing again
const AGAIN = { patrol: 45, search: 12, down: 0 }, AGAIN_ELSE = 9;
export class BearTalk {
  constructor(level) { this.level = level; this.recent = {}; this.reset(); }
  reset() { this.queue = []; this.said = {}; ui.setCaption(null); }

  // a line from a group, not the same one twice running if there are others
  pick(kind) {
    const L = LINES[kind], pool = L.length > 1 ? L.filter((_, i) => i !== this.recent[kind]) : L;
    const text = pool[Math.floor(Math.random() * pool.length)], i = L.indexOf(text);
    this.recent[kind] = i;
    return { text, id: `${kind}-${i + 1}` };
  }
  later(delay, run) { this.queue.push({ at: this.level.time + delay, run }); }
  update() {
    const now = this.level.time, due = this.queue.filter((q) => q.at <= now);
    this.queue = this.queue.filter((q) => q.at > now);
    for (const q of due) q.run();
  }

  // heard from the mouth of bear `b`: quieter with distance and duller through walls. Returns how long it lasts.
  utter({ text, id }, name, b, pitch, radio = false) {
    const at = this.mouth(b);
    // a line without a recording yet lasts about as long as it takes to say
    const l = this.level, dur = (audio.voiceLength(id) || 0.5 + text.split(' ').length * 0.3) + (radio ? 0.35 : 0);
    const d = at.distanceTo(l.pos);
    if (d > (radio ? 20 : 34)) return 0;
    const walls = l.wallsBetween(at, l.pos.clone().setY(l.pos.y + 0.6), 3), [through, cutoff] = WALLS[walls];
    const gain = through / (1 + Math.max(0, d - 3) * 0.1);
    ui.setCaption(`${radio ? '(radio) ' : ''}${name}${walls ? ' (muffled)' : ''}: “${text}”`, dur + 1.2);
    audio.bearVoice(id, { gain, at: () => this.mouth(b), cutoff, pitch, radio });
    return dur;
  }
  name(b) { return `${b.g.callsign.toUpperCase()} ${b.rank + 1}`; }
  mouth(b) { return b.pos.clone().setY(b.pos.y + 1.5); }
  say(b, line, force = false) {
    if ((b.hp <= 0 && !force) || (!force && this.level.time < b.talkT)) return 0;
    const dur = this.utter(line, this.name(b), b, b.pitch);
    b.talkT = this.level.time + dur + 0.3;
    return dur;
  }
  // one bear speaks for all: the others don't repeat it
  line(b, kind, force = false) {
    const now = this.level.time, key = kind === 'underfire' ? 'noise' : kind; // both are about the same shot
    if (now < this.said[key]) return 0;
    const dur = this.say(b, this.pick(kind), force);
    if (dur) this.said[key] = now + (AGAIN[kind] ?? AGAIN_ELSE);
    return dur;
  }
  // the caller talks out loud; the radios of the two nearest other squads repeat it
  radio(g, line, from = null) {
    const l = this.level, caller = from?.hp > 0 ? from : l.members(g)[0];
    if (!caller) return 0;
    const dur = this.utter(line, this.name(caller), caller, caller.pitch) || 1.5;
    caller.talkT = l.time + dur + 0.2;
    if (caller.pos.distanceTo(l.pos) > 14) {
      const near = l.squads.filter((o) => o !== g).map((o) => l.members(o)[0]).filter(Boolean).sort((a, b) => a.pos.distanceTo(l.pos) - b.pos.distanceTo(l.pos))[0];
      if (near) this.utter(line, g.callsign.toUpperCase(), near, caller.pitch, true);
    }
    return dur;
  }

  chatter(g) {
    const l = this.level, near = l.members(g).filter((b) => b.pos.distanceTo(l.pos) < 34);
    g.chatter = g.alert > 0 ? 9 + Math.random() * 5 : 25 + Math.random() * 20;
    if (!near.length) return;
    const eye = near.find((b) => b.seen);
    if (eye) this.line(eye, 'attack');
    else if (l.anyChasing) return; // another squad has him in sight
    else if (g.alert > 0) this.line(near[0], 'search');
    else if (!l.anySearching) this.line(near[0], 'patrol');
  }
  // a squad has found Fergs: it calls for help, and the nearest other squad answers and comes
  contact(b) {
    const l = this.level, g = b.g;
    this.line(b, 'contact', true);
    this.later(1.4, () => {
      const helpers = b.hp > 0 ? l.helpersFor(g) : [];
      if (!helpers.length) return; // nobody left to call
      // help always comes, but only one squad at a time is heard calling for it
      const quiet = l.time < this.said.backup, d = quiet ? 0 : this.radio(g, this.pick('backup'), b);
      if (!quiet) this.said.backup = l.time + AGAIN_ELSE;
      helpers.forEach((h, k) => this.later(d + 0.5 + k * 1.6, () => {
        if (!l.members(h).length) return;
        if (!quiet) this.radio(h, this.pick('coming'));
        l.sendSquad(h, l.pos, 10, 5);
      }));
    });
  }
  lost(g) {
    const m = this.level.members(g);
    if (m.length && !this.level.anyChasing) this.line(m[0], 'lost');
  }
}
