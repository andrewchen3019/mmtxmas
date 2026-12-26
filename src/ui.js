// DOM helpers for the HUD and full-screen overlays.
import { JOLLY, HEALTH } from './jolly.js';
import { input } from './input.js';
import { touch } from './touch.js';

const $ = (id) => document.getElementById(id);

// keys that work on the sleigh and on foot
export const COMMON_CONTROLS = [['P', 'Music on / off'], ['N B', 'Next / previous song'], ['M', 'Mute'], ['G', 'Graphics quality'], ['H', 'Show / hide the controls']];
const ICONS = {
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
};
// A panel that is an icon and a word until it is opened
const setOpen = (id, open) => { $(id).classList.toggle('open', open); $(id).querySelector('button').setAttribute('aria-expanded', open); };
const fold = (id) => {
  setOpen(id, !$(id).classList.contains('open'));
  // on a small screen two open panels may not both fit: the other one closes
  const a = $(id).getBoundingClientRect();
  for (const o of FOLDS) { const b = $(o).getBoundingClientRect(); if (o !== id && a.width && b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) setOpen(o, false); }
};
const FOLDS = ['hud-place', 'hud-info', 'hud-controls'];
for (const id of FOLDS) {
  const b = $(id).querySelector('button');
  b.onclick = () => fold(id);
  b.onmousedown = (e) => e.preventDefault(); // keep the focus, or Space would press it again
}
// with the mouse locked the panels can't be clicked: they show their keys
document.addEventListener('pointerlockchange', () => $('hud').classList.toggle('locked', !!document.pointerLockElement));

$('prompt').addEventListener('pointerdown', (e) => { if (e.currentTarget.classList.contains('use')) { e.preventDefault(); input.pressed.add('KeyE'); } });

export const ui = {
  showHUD(on) { $('hud').classList.toggle('hidden', !on); },
  setTopLeft(html) { $('hud-top-left').innerHTML = html; },
  // The location on foot, in place of the list of deliveries: its name, and more when it is open; null hides it
  setPlace(def) {
    if (this._place === def) return;
    this._place = def;
    $('hud-place').classList.toggle('hidden', !def);
    $('hud-info').classList.toggle('hidden', !!def);
    $('hud-top-left').classList.toggle('hidden', !!def);
    if (!def) return;
    $('place-word').textContent = def.title;
    $('place-body').innerHTML = touch.words(`<p><b>${def.briefing}</b></p>${def.details}`);
  },
  // Christmas Tree Sense: a word and how warm it is, from 0 to 1; null hides it
  setSense(word, heat = 0) {
    $('sense').classList.toggle('hidden', !word);
    if (!word) return;
    $('sense-word').textContent = word;
    $('sense-bar').style.width = `${Math.round(heat * 100)}%`;
  },
  // The panel on the right on the sleigh: its word, its icon and what it shows when it is open
  setInfo(word, icon, html) {
    if (this._info !== word) { this._info = word; $('info-word').textContent = word; $('info-icon').innerHTML = ICONS[icon]; }
    $('info-body').innerHTML = html;
  },
  setControls(list) {
    if (this._controls === list) return;
    this._controls = list;
    $('controls-body').innerHTML = list.map(([keys, what]) => `<span>${keys.split(' ').map((k) => (k === '/' ? '/' : `<kbd>${k}</kbd>`)).join(' ')}</span><span>${what}</span>`).join('');
  },
  onMenu(fn) { $('menu').onclick = fn; },
  toggleInfo() { fold(this._place ? 'hud-place' : 'hud-info'); },
  toggleControls() { fold('hud-controls'); },
  // `hint`: a friendly tip instead of something urgent
  setPrompt(html, hint = false) {
    const p = $('prompt');
    if (!html) { p.classList.add('hidden'); return; }
    // on a touch screen 'Press E to…' is a button itself
    const use = touch.on && html.match(/^Press <kbd>E<\/kbd> to (.)(.*)$/s);
    if (use) html = use[1].toUpperCase() + use[2];
    p.classList.toggle('use', !!use);
    if (this._prompt !== html) { this._prompt = html; p.innerHTML = html; }
    p.classList.toggle('hint', hint);
    p.classList.remove('hidden');
  },
  // The big button to land with; null takes it away
  setLand(place, onClick) {
    const b = $('land');
    b.classList.toggle('hidden', !place);
    if (!place) return;
    const text = `LAND AT ${place.toUpperCase()}`;
    if (b.textContent !== text) b.textContent = text;
    b.onclick = onClick;
  },
  // health, jollyness and what Fergs carries; null hides it. On the sleigh there are no guns to hurt him: no health
  setStats(g, sleigh = false) {
    const key = g ? [g.health, g.jolly, g.potions, sleigh].join() : '';
    if (key === this._stats) return;
    this._stats = key;
    $('stats').classList.toggle('hidden', !g);
    $('stats').classList.toggle('small', sleigh);
    if (!g) return;
    $('health').classList.toggle('hidden', sleigh);
    $('health-num').textContent = `Health ${g.health}`;
    $('health-bar').style.width = `${(g.health / HEALTH.max) * 100}%`;
    $('potions').textContent = `Potions ${g.potions}`;
    $('jolly-num').textContent = g.jolly;
    $('stats').classList.toggle('low', !sleigh && g.health < 30);
    $('jolly').classList.toggle('empty', g.jolly < JOLLY.bearHits);
  },
  // a quick green flash: hit by a Grinch gun
  grinched() {
    const g = $('grinch-flash');
    g.style.animation = 'none'; void g.offsetWidth; g.style.animation = 'grinched 0.55s ease-out';
  },
  // aiming mark: null hides it, true when locked on to a bear
  setCrosshair(on) { const c = $('crosshair'); c.classList.toggle('hidden', on === null); c.classList.toggle('lock', !!on); },
  setAlert(level) { $('alert-vignette').style.opacity = String(level); },
  toast(html, ms = 2000) {
    const t = $('toast');
    t.innerHTML = html;
    t.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
  },
  // Show a modal card. buttons: [{label, secondary, first (has the focus), onClick}]
  // `look`: optional class for a different style ('died')
  overlay(title, bodyHtml, buttons = [], look = '') {
    $('overlay').className = look;
    $('overlay-title').innerHTML = title;
    $('overlay-body').innerHTML = bodyHtml;
    const box = $('overlay-buttons');
    box.innerHTML = '';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.textContent = b.label;
      if (b.secondary) el.classList.add('secondary');
      if (b.first) el.dataset.first = '1';
      el.addEventListener('click', (e) => { e.stopPropagation(); b.onClick(); });
      box.appendChild(el);
    }
    const first = box.querySelector('[data-first]') || box.querySelector('button');
    if (first) setTimeout(() => first.focus(), 30);
  },
  // The home screen; null takes it away
  home(onStart, onGames) {
    $('home').classList.toggle('hidden', !onStart);
    $('home-start').onclick = onStart;
    $('home-games').onclick = onGames;
    if (onStart) $('home-start').focus({ preventScroll: true });
  },
  // The title and buttons over the ending; null takes them away
  ending(o) {
    $('ending').classList.toggle('hidden', !o);
    if (!o) return;
    $('ending-again').onclick = o.onAgain;
    $('ending-fly').onclick = o.onFly;
  },
  // Cinematic letterbox bars for establishing shots
  cinema(on) { $('cine').classList.toggle('on', on); },
  // The intro's skip button; null takes it away
  intro(onSkip) { $('intro').classList.toggle('hidden', !onSkip); $('intro-skip').onclick = onSkip; },
  introMuted(on) { $('intro-muted').classList.toggle('hidden', !on); },
  // The intro's subtitles; null clears them
  speech(name, text = '', who = '') {
    const s = $('speech');
    s.classList.toggle('on', !!name);
    if (!name) return;
    s.dataset.who = who;
    $('speech-name').textContent = name;
    $('speech-text').textContent = text;
  },
  // The music player in the corner; `box` is audio.jukebox. It steps aside for the funeral march
  player(box) {
    const p = $('player'), press = { 'player-prev': () => box.skip(-1), 'player-toggle': () => box.toggle(), 'player-next': () => box.skip(1) };
    for (const [id, fn] of Object.entries(press)) {
      $(id).onclick = fn;
      $(id).onmousedown = (e) => e.preventDefault(); // keep the focus, or Space would press it again
    }
    box.onChange = () => {
      p.classList.toggle('hidden', !box.songs.length || !box.started || box.mourning);
      p.classList.toggle('off', !box.on);
      $('player-title').textContent = box.song?.title || '';
      $('player-toggle').title = box.on ? 'Music off (P)' : 'Music on (P)';
    };
  },
  // Fade the whole screen to black (on) or back (off); resolves when done
  fade(on, ms = 500) {
    const f = $('fade');
    f.style.transitionDuration = `${ms}ms`;
    f.classList.toggle('on', on);
    return new Promise((r) => setTimeout(r, ms + 40));
  },
  // Lower-third info card shown during an establishing shot
  infoBox({ title, body, buttons = [] }) {
    const b = $('infobox');
    b.innerHTML = `<h2>${title}</h2><div class="body">${touch.words(body)}</div><div class="buttons"></div>`;
    const box = b.querySelector('.buttons');
    for (const bt of buttons) {
      const el = document.createElement('button');
      el.textContent = bt.label;
      if (bt.secondary) el.classList.add('secondary');
      el.addEventListener('click', (e) => { e.stopPropagation(); bt.onClick(); });
      box.appendChild(el);
    }
    b.classList.remove('hidden');
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    const first = box.querySelector('button');
    if (first) setTimeout(() => first.focus(), 30);
  },
  hideInfoBox() { $('infobox').classList.add('hidden'); },
  hideOverlay() { $('overlay').classList.add('hidden'); },
  get overlayOpen() { return !$('overlay').classList.contains('hidden'); },
};
