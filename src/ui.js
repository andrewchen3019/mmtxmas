// DOM helpers for the HUD and full-screen overlays.
import { JOLLY, HEALTH } from './jolly.js';

const $ = (id) => document.getElementById(id);

export const ui = {
  showHUD(on) { $('hud').classList.toggle('hidden', !on); },
  setTopLeft(html) { $('hud-top-left').innerHTML = html; },
  setTopRight(html) { $('hud-top-right').innerHTML = html; },
  setBottom(html) { $('hud-bottom').innerHTML = html; },
  setPrompt(html) {
    const p = $('prompt');
    if (!html) { p.classList.add('hidden'); return; }
    if (p.innerHTML !== html) p.innerHTML = html;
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
    const key = g ? [g.health, g.jolly, g.coins, g.potions, sleigh].join() : '';
    if (key === this._stats) return;
    this._stats = key;
    $('stats').classList.toggle('hidden', !g);
    if (!g) return;
    $('health').classList.toggle('hidden', sleigh);
    $('health-num').textContent = `❤️ Health ${g.health}`;
    $('health-bar').style.width = `${(g.health / HEALTH.max) * 100}%`;
    $('potions').textContent = `🧪 ${g.potions}`;
    $('jolly-num').textContent = `🎄 Jollyness ${g.jolly}`;
    $('jolly-bar').style.width = `${(g.jolly / JOLLY.max) * 100}%`;
    $('coins').textContent = `🪙 ${g.coins}`;
    $('stats').classList.toggle('low', !sleigh && g.health < 30);
    $('jolly').classList.toggle('empty', g.jolly < JOLLY.shot * 5);
  },
  // a quick green flash: hit by a Grinch gun
  grinched() {
    const g = $('grinch-flash');
    g.style.animation = 'none'; void g.offsetWidth; g.style.animation = 'grinched 0.55s ease-out';
  },
  // aiming mark: null hides it, true when locked on to a bear
  setCrosshair(on) { const c = $('crosshair'); c.classList.toggle('hidden', on === null); c.classList.toggle('lock', !!on); },
  // what a bear is saying; null clears it
  setCaption(text, secs = 0) {
    const c = $('caption');
    clearTimeout(this._capTimer);
    c.classList.toggle('on', !!text);
    if (!text) return;
    c.textContent = text;
    this._capTimer = setTimeout(() => c.classList.remove('on'), secs * 1000);
  },
  setAlert(level) { $('alert-vignette').style.opacity = String(level); },
  toast(html, ms = 2000) {
    const t = $('toast');
    t.innerHTML = html;
    t.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
  },
  // Show a modal card. buttons: [{label, secondary, onClick}]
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
      el.addEventListener('click', (e) => { e.stopPropagation(); b.onClick(); });
      box.appendChild(el);
    }
    const first = box.querySelector('button');
    if (first) setTimeout(() => first.focus(), 30);
  },
  // The home screen; null takes it away
  home(onStart) {
    $('home').classList.toggle('hidden', !onStart);
    $('home-start').onclick = onStart;
    if (onStart) $('home-start').focus({ preventScroll: true });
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
  infoBox({ kicker = '', title = '', facts = [], body = '', buttons = [] }) {
    const b = $('infobox');
    b.innerHTML = `<div class="kicker">${kicker}</div><h2>${title}</h2>
      <div class="facts">${facts.map((f) => `<span>${f}</span>`).join('')}</div><div class="body">${body}</div><div class="buttons"></div>`;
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
