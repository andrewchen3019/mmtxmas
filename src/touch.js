// Playing on a phone or tablet: a thumb stick, buttons, and dragging to look around.
// The stick fills `input.stick`, the buttons press the same keys a keyboard would, so the game itself needn't know.
import { input } from './input.js';

const urlT = new URLSearchParams(location.search).get('touch'); // ?touch=1 or 0, for testing
// a phone or tablet, as opposed to a computer that also has a touch screen; it has less memory to spare
export const phone = urlT ? urlT === '1' : matchMedia('(pointer: coarse)').matches;

const LOOK = 1.9;    // a thumb travels less far than a mouse
const REACH = 52;    // how far the stick goes, in CSS pixels
const DEAD = 0.14;

const ICON = {
  fire: '<circle cx="12" cy="12" r="6.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  up: '<path d="M5 15l7-7 7 7"/>', faster: '<path d="M5 12l7-7 7 7M5 19l7-7 7 7"/>', slower: '<path d="M5 5l7 7 7-7M5 12l7 7 7-7"/>',
  sneak: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><path d="M4 20L20 4"/>',
  eye: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/>',
  auto: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>', stop: '<path d="M6 6l12 12M18 6L6 18"/>', ball: '<circle cx="12" cy="12" r="8"/>',
  run: '<path d="M4 6l6 6-6 6M12 6l6 6-6 6"/>', post: '<path d="M20 4v16M4 12h11M10 7l5 5-5 5"/>', replay: '<path d="M4 5v5h5M4.6 10a8 8 0 1 1-.3 4.5"/>', swap: '<path d="M4 9h15l-4-4M20 15H5l4 4"/>',
};
// The buttons of each kind of play, biggest first: [key, word, icon, 'toggle' or 'aim' (dragging it looks around too)]
const PADS = {
  fly: [['KeyW', 'Faster', 'faster'], ['KeyS', 'Slower', 'slower'], ['KeyF', 'Autopilot', 'auto'], ['KeyV', 'View', 'eye']],
  foot: [['KeyF', 'Fire', 'fire', 'aim'], ['Space', 'Jump', 'up'], ['KeyC', 'Sneak', 'sneak', 'toggle']],
  explore: [['Space', 'Jump', 'up'], ['KeyC', 'Sneak', 'sneak', 'toggle']],
  sled: [['Space', 'Hop', 'up']],
  golf: [['Space', 'Putt', 'ball'], ['KeyE', 'Stop', 'stop']],
  pool: [['Space', 'Shoot', 'ball'], ['KeyE', 'Stop', 'stop']],
  hoops: [['Space', 'Shoot', 'ball'], ['KeyE', 'Move / steal', 'swap'], ['KeyR', 'Replay', 'replay'], ['KeyQ', 'Stop', 'stop'], ['KeyC', 'Post up', 'post', 'toggle'], ['ShiftLeft', 'Sprint', 'run', 'toggle']],
  'hoops-over': [['Space', 'Play again', 'ball'], ['KeyE', 'Difficulty', 'swap'], ['KeyR', 'Replay', 'replay'], ['KeyQ', 'Stop', 'stop']],
  'hoops-tape': [['KeyR', 'Skip', 'stop']],
};
const LOOKING = ['Drag on the right', 'Look around'];
const USE = ['Red button', 'Tap it to open a door, call an elevator or place the present'];
// what the menu says about the controls
export const HELP = {
  fly: [['Stick', 'Turn, climb and descend'], ['Faster, Slower', 'Speed'], ['Autopilot', 'Fly to the nearest place'], ['View', "Fergs' own eyes"], LOOKING],
  foot: [['Stick', 'Walk'], LOOKING, ['Fire', 'Fire the Jolly Blaster at the aiming mark; drag it to aim'], ['Jump', 'Jump'], ['Sneak', 'Sneak on or off; hide in bushes'], USE],
  explore: [['Stick', 'Walk'], LOOKING, ['Jump', 'Jump'], ['Sneak', 'Sneak on or off'], USE],
  sled: [['Stick', 'Steer; forward to go faster, back to brake'], ['Hop', 'Hop over a log']],
  golf: [['Stick', 'Aim, or drag on the right'], ['Putt', 'Hold for power, let go to putt']],
  pool: [['Stick', 'Aim; forward and back for spin'], ['Drag on the right', 'Aim finely'], ['Shoot', 'Hold for power, let go to shoot']],
  hoops: [['Stick', 'Move'], ['Shoot', 'Hold, and let go in the green. Tap for a pump fake. Close to the basket: dunk or layup. Without the ball: jump to block'],
    ['Move / steal', 'With the ball: crossover, spin or step-back. Without it: steal'], ['Sprint', 'Run faster until the bar under the score is empty'], ['Post up', 'Turn your back and push Duke Bear to the basket. Then Shoot for a hook or a dunk, Move to roll off him'], ['Replay', 'See the last big play again']],
};

export const touch = {
  on: phone,
  kind: null,
  help: null,
  // Text written for a keyboard, in words that suit the buttons
  words(html) {
    if (!this.on) return html;
    return html.replace(/with <kbd>E<\/kbd>/g, 'by tapping the red button that appears')
      .replace(/<kbd>Space<\/kbd>/g, html.includes('logs') ? '<b>Hop</b>' : '<b>Jump</b>');
  },
  // What is being played now: a key of PADS, or null when there is nothing to control
  play(kind) {
    if (!this.on) kind = null;
    if (kind !== this.kind) {
      this.kind = kind;
      const base = kind?.split('-')[0] || ''; // 'hoops-over' is still basketball
      if (kind) this.help = HELP[base];
      letGo();
      document.body.dataset.play = base;
      root.classList.toggle('hidden', !kind);
      pad.replaceChildren(...(PADS[kind] || []).map(button));
    }
    for (const b of pad.children) if (b.dataset.toggle) b.classList.toggle('held', input.keys.has(b.dataset.key));
  },
};

const root = document.getElementById('touch'), pad = document.getElementById('pad'), base = document.getElementById('stick'), knob = base.firstElementChild;
const held = new Map(); // finger -> what it does: { move(e), end() }

function letGo() {
  for (const f of held.values()) f.end();
  held.clear();
  for (const b of pad.children) input.keys.delete(b.dataset.key);
}

const press = (key) => { if (!input.keys.has(key)) input.pressed.add(key); input.keys.add(key); };
const looker = (e) => {
  let x = e.clientX, y = e.clientY;
  return (n) => { input.mouseDX += (n.clientX - x) * LOOK; input.mouseDY += (n.clientY - y) * LOOK; x = n.clientX; y = n.clientY; };
};

function button([key, word, icon, how], i) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = `b${i + 1}`; b.dataset.key = key;
  if (how === 'toggle') b.dataset.toggle = '1';
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[icon]}</svg><span>${word}</span>`;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (how === 'toggle') { if (input.keys.has(key)) input.keys.delete(key); else press(key); return; }
    press(key); b.classList.add('held');
    try { b.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
    held.set(e.pointerId, { move: how === 'aim' ? looker(e) : () => {}, end() { input.keys.delete(key); b.classList.remove('held'); } });
  });
  return b;
}

// The stick appears where the thumb comes down
function stick(e) {
  const x0 = e.clientX, y0 = e.clientY, r = root.getBoundingClientRect();
  base.style.left = `${x0 - r.left}px`; base.style.top = `${y0 - r.top}px`; base.style.bottom = 'auto'; base.classList.add('held');
  return {
    stick: true,
    move(n) {
      let x = (n.clientX - x0) / REACH, y = (n.clientY - y0) / REACH;
      const l = Math.hypot(x, y), k = l > 1 ? 1 / l : 1;
      x *= k; y *= k;
      knob.style.transform = `translate(${x * REACH}px, ${y * REACH}px)`;
      const ease = (v) => (Math.abs(v) < DEAD ? 0 : (Math.sign(v) * (Math.abs(v) - DEAD)) / (1 - DEAD));
      input.stick.x = ease(x); input.stick.y = -ease(y);
    },
    end() { input.stick.x = input.stick.y = 0; knob.style.transform = ''; base.style.cssText = ''; base.classList.remove('held'); },
  };
}

export function initTouch(canvas, { onSwitch = () => {} } = {}) {
  const set = (on) => { if (touch.on === on) return; touch.on = on; document.body.classList.toggle('touch', on); onSwitch(on); };
  document.body.classList.toggle('touch', touch.on);
  // a laptop can have both: whatever was used last counts
  window.addEventListener('pointerdown', (e) => { if (urlT) return; if (e.pointerType === 'touch') set(true); else if (e.pointerType === 'mouse') set(false); }, true);

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !touch.kind) return;
    const left = e.clientX < innerWidth * 0.45 && ![...held.values()].some((f) => f.stick);
    held.set(e.pointerId, left ? stick(e) : { move: looker(e), end() {} });
  });
  window.addEventListener('pointermove', (e) => held.get(e.pointerId)?.move(e));
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => { held.get(e.pointerId)?.end(); held.delete(e.pointerId); });
  window.addEventListener('blur', letGo);
  // no made-up mouse events, scrolling, zooming or long-press menus
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('contextmenu', (e) => { if (touch.on) e.preventDefault(); });
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

// Hide the browser's bars and turn the picture sideways, where the browser allows it (not on an iPhone)
export const canFill = () => !!document.documentElement.requestFullscreen;
export async function fillScreen(on = true) {
  try {
    if (!on) { await document.exitFullscreen(); return; }
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch { /* it stays as it is */ }
}
