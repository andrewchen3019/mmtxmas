// DOM helpers for the HUD and full-screen overlays.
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
  // the jollyness meter; null hides it
  setJolly(v, max, coins) {
    const key = v === null ? '' : `${v}/${max}/${coins}`;
    if (key === this._jolly) return;
    this._jolly = key;
    $('jolly').classList.toggle('hidden', v === null);
    if (v === null) return;
    const face = v > max * 0.6 ? '😄' : v > max * 0.3 ? '🙂' : v > max * 0.12 ? '😟' : '😱';
    $('jolly-num').textContent = `${face} Jollyness ${v}`;
    $('jolly-coins').textContent = `🪙 ${coins}`;
    $('jolly-bar').style.width = `${(v / max) * 100}%`;
    $('jolly').classList.toggle('low', v <= max * 0.15);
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
  // Cinematic letterbox bars for establishing shots
  cinema(on) { $('cine').classList.toggle('on', on); },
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
