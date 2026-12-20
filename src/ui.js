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
  setAlert(level) { $('alert-vignette').style.opacity = String(level); },
  toast(html, ms = 2000) {
    const t = $('toast');
    t.innerHTML = html;
    t.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
  },
  // Show a modal card. buttons: [{label, secondary, onClick}]
  overlay(title, bodyHtml, buttons = []) {
    $('overlay').classList.remove('hidden');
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
  hideOverlay() { $('overlay').classList.add('hidden'); },
  get overlayOpen() { return !$('overlay').classList.contains('hidden'); },
};
