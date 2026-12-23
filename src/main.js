import * as THREE from 'three';
import { loadAssets } from './models.js';
import { input, initInput } from './input.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { Overworld, DESTINATIONS, loadWorld } from './overworld.js';
import { Level } from './level.js';
import { JOLLY, HEALTH } from './jolly.js';
import { Intro, loadIntro } from './intro.js';
import { loadPlush } from './plush.js';
import { RESIDENTS } from './residents.js';
import { LEVELS } from './levels/index.js';
import { preloadTextures } from './materials.js';
import { quality, AutoQuality } from './render.js';

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const autoQ = new AutoQuality();
quality.listeners.add((l) => {
  renderer.setSize(innerWidth, innerHeight);
  ui.toast(`🎨 Graphics quality: ${l}`, 1400);
});
document.getElementById('app').appendChild(renderer.domElement);
initInput(renderer.domElement);

const PORTRAIT = `${import.meta.env.BASE_URL}death/funeral_portrait.png`; // of the death screen

const game = {
  mode: null,       // active Overworld or Level
  overworld: null,
  delivered: new Set(),
  health: HEALTH.max, // full again in every scene
  potions: 0,        // health potions Fergs carries, from scene to scene
  jolly: JOLLY.start, // the Jolly Blaster's ammunition, carried between the sleigh and the scenes
  coins: 0,
  bearsBeaten: 0,
  deaths: 0,
  startTime: 0,
  paused: true,

  // Brown Bear's briefing, then up into the sky. Without the intro's files the game simply starts.
  async startAdventure() {
    if (this.entering) return;
    this.entering = true;
    audio.unlock();
    audio.stopMusic();
    await ui.fade(true, 400);
    ui.hideOverlay();
    ui.showHUD(false);
    try {
      await Promise.all([loadIntro(), Promise.race([audio.loadVoices(), new Promise((r) => setTimeout(r, 3000))])]);
      this.mode = new Intro(renderer, () => this.endIntro());
      ui.introMuted(audio.muted);
      this.paused = false;
      ui.fade(false, 700);
    } catch (e) {
      console.error('The intro could not be shown:', e);
      this.toSleigh();
      ui.fade(false, 700);
    }
    this.entering = false;
  },
  async endIntro() {
    await ui.fade(true, 400);
    this.toSleigh();
    ui.fade(false, 900);
  },
  toSleigh() {
    if (this.mode !== this.overworld) this.mode.exit();
    this.mode = this.overworld;
    this.overworld.enter(this.delivered);
    this.paused = false;
    this.startTime = performance.now();
  },

  // Fade out, build the scene, then play a short establishing shot with an info card
  async enterLevel(id, explore = false) {
    if (this.entering) return;
    this.entering = true;
    const def = LEVELS[id];
    new Image().src = PORTRAIT; // at hand, just in case
    this.paused = true;
    this.exploring = explore;
    audio.stopMusic();
    await Promise.all([ui.fade(true, 450), loadPlush([def.resident]).catch((e) => console.error('Nobody waits by the tree:', e))]);
    this.overworld.exit();
    const lvl = new Level(renderer, this, def, { explore });
    this.mode = lvl;
    ui.setPrompt(null);
    ui.showHUD(false);
    if (explore) {
      // test mode: straight in, no establishing shot or briefing
      lvl.update(0.016);
      this.startLevel(lvl);
      this.entering = false;
      ui.fade(false, 600);
      return;
    }
    lvl.startIntro();
    lvl.update(0.016);
    const n = DESTINATIONS.findIndex((d) => d.level === id) + 1;
    const info = def.info || {};
    const guards = lvl.bears.length ? `🐻 ${lvl.bears.length} bear guards` : '🐻 No guards';
    ui.cinema(true);
    ui.infoBox({
      kicker: info.kicker || `Delivery ${n} of ${DESTINATIONS.length}`,
      title: def.title,
      facts: [...(info.facts || []), guards],
      body: def.briefing + `<div class="keys"><kbd>W A S D</kbd> move · <kbd>Shift</kbd> sneak · <kbd>Space</kbd> jump · <kbd>E</kbd> place the present · mouse to look (click to lock)<br>
        <b>Click</b> or <kbd>F</kbd> to fire the Jolly Blaster. Each shot costs ${JOLLY.shot} jollyness, a 🪙 Jolly coin gives ${JOLLY.coin}.<br>
        ❤️ Each hit from a bear's Grinch gun takes ${HEALTH.grinch} health. 🧪 Potions are stored, and used by themselves below ${HEALTH.drinkBelow} health (+${HEALTH.potion}).<br>
        🔔 Your <b>Jingle sense</b> rings faster near the tree. 👂 Guards see all round, hear your gun and call each other for help. Hide in bushes, or use walls.</div>`,
      buttons: [
        { label: 'Start sneaking ▶', onClick: () => this.startLevel(lvl) },
        { label: 'Back to the sleigh', secondary: true, onClick: () => this.backToOverworld() },
      ],
    });
    this.paused = false;
    this.entering = false;
    audio.startMusic('sneak');
    ui.fade(false, 900);
  },

  startLevel(lvl) {
    ui.hideInfoBox();
    ui.cinema(false);
    lvl.endIntro();
    lvl.enter();
    this.paused = false;
    lockPointer();
  },

  // Explore (test) mode: walk any building on your own, no guards and no present to deliver
  exploreMenu() {
    this.paused = true;
    const icon = { city: '🏙️', uni: '🎓', volcano: '🌋', mountain: '🏰' };
    ui.overlay('🔍 Explore the buildings', `<p>Test mode: walk around any place on your own. There are no guards, and no present to deliver.</p>
      <p>Inside: <kbd>1</kbd>–<kbd>9</kbd> jump to a place, <kbd>T</kbd> go to the Christmas tree, <kbd>F</kbd> fly through walls, <kbd>Q</kbd> leave.</p>`, [
      ...DESTINATIONS.map((d) => ({ label: `${icon[d.level] || '📍'} ${d.title}`, onClick: () => { ui.hideOverlay(); this.enterLevel(d.level, true); } })),
      { label: 'Back', secondary: true, onClick: () => { ui.hideOverlay(); this.exploring = false; this.paused = false; } },
    ]);
  },

  backToOverworld(fromLevel = null) {
    if (this.mode && this.mode !== this.overworld) this.mode.exit();
    ui.hideOverlay();
    ui.hideInfoBox();
    ui.cinema(false);
    ui.setAlert(0);
    this.mode = this.overworld;
    this.overworld.enter(this.delivered, fromLevel);
    this.paused = false;
  },

  confirmLeave() {
    const lvl = this.mode;
    this.paused = true;
    if (document.pointerLockElement) document.exitPointerLock();
    if (this.exploring) {
      ui.overlay('Leave this place?', '<p>Go back to the Explore menu?</p>', [
        { label: 'Keep exploring', onClick: () => { ui.hideOverlay(); this.paused = false; } },
        { label: 'Explore somewhere else', secondary: true, onClick: () => { this.backToOverworld(); this.exploreMenu(); } },
        { label: 'Back to the sleigh', secondary: true, onClick: () => { this.exploring = false; this.backToOverworld(); } },
      ]);
      return;
    }
    ui.overlay('Leave this place?', '<p>Fly back to the sleigh? You can come back any time: the tree stays where it is.</p>', [
      { label: 'Keep sneaking', onClick: () => { ui.hideOverlay(); this.paused = false; } },
      { label: 'Back to the sleigh', secondary: true, onClick: () => this.backToOverworld() },
    ]);
  },

  collectCoin() {
    this.coins++;
    this.jolly = Math.min(JOLLY.max, this.jolly + JOLLY.coin);
    audio.coin();
  },

  // Fergs touched lava, ran out of health or crashed the sleigh: the only way on is to start the scene (or flight) again
  died(m, cause) {
    const flying = m === this.overworld;
    this.deaths++;
    this.paused = true;
    const why = cause === 'lava' ? 'Mini Fergs touched the lava and was vaporized.'
      : cause === 'crash' ? `The Mew Mew sleigh crashed and exploded, with Mini Fergs on board.</p>
        <p>Tip: watch out for mountains, and climb with <kbd>Space</kbd> when you see the ⚠️ warning.`
      : `The bears' Grinch guns drained all of Mini Fergs' health.</p>
        <p>Tip: collect 🧪 health potions, take cover behind walls, and shoot back before you are surrounded.`;
    audio.funeral();
    ui.overlay('YOU DIED', `<img id="portrait" src="${PORTRAIT}" alt="In loving memory of Mini Fergs"><p>${why}</p>`, [
      { label: flying ? 'Restart the flight' : 'Restart the scene', onClick: () => {
        ui.hideOverlay(); ui.setAlert(0); m.restart(); this.paused = false;
        if (!flying) { audio.startMusic('sneak'); lockPointer(); }
      } },
    ], 'died');
  },

  levelComplete(id) {
    this.delivered.add(id);
    this.paused = true;
    const all = this.delivered.size === DESTINATIONS.length;
    const left = DESTINATIONS.filter((d) => !this.delivered.has(d.level)).map((d) => d.title);
    ui.overlay('🎄 Present delivered! 🎁', `<p>${LEVELS[id].success}</p>
      <p>${all ? '<b>That was the last present!</b>' : `Still to visit: <b>${left.join(', ')}</b>`}</p>`, [
      { label: all ? 'See the ending ✨' : 'Back to the sleigh 🛷', onClick: () => (all ? this.ending() : this.backToOverworld(id)) },
    ]);
  },

  ending() {
    if (this.mode && this.mode !== this.overworld) this.mode.exit();
    this.mode = this.overworld;
    this.overworld.enter(this.delivered);
    this.paused = false;
    const mins = Math.round((performance.now() - this.startTime) / 60000);
    audio.success();
    ui.overlay('🎅 Merry Christmas, Animal Land! 🎄', `
      <p>Every present has been delivered! Mew Mew Tower, Duke University, Big Lion's Volcano and
      Pika's Castle will all wake up to a surprise under their Christmas trees.</p>
      <p>The bear security guards never figured out who did it… 🐻🎅</p>
      <p>Mini Fergs flies the Mew Mew sleigh home across the starry sky.</p>
      <p style="margin-top:14px">⏱️ Time: <b>${mins} min</b> &nbsp; 🪙 Jolly coins: <b>${this.coins}</b> &nbsp; 🐻 Bears defeated: <b>${this.bearsBeaten}</b> &nbsp; 💀 Deaths: <b>${this.deaths}</b></p>`, [
      { label: 'Keep flying around 🛷', onClick: () => ui.hideOverlay() },
      { label: 'Play again', secondary: true, onClick: () => location.reload() },
    ]);
  },
};

// ------------------------------------------------------------------ boot
async function boot() {
  ui.overlay("Mini Fergs' Christmas Adventure", '<p>Loading Animal Land…</p><div class="bar"><div id="loadbar"></div></div>');
  const prog = [0, 0, 0];
  const bar = () => { const b = document.getElementById('loadbar'); if (b) b.style.width = `${(prog[0] * 0.3 + prog[1] * 0.45 + prog[2] * 0.25) * 100}%`; };
  await Promise.all([
    loadAssets((p) => { prog[0] = p; bar(); }),
    preloadTextures((p) => { prog[1] = p; bar(); }),
    loadWorld((p) => { prog[2] = p; bar(); }),
  ]);
  // in the background; startAdventure and enterLevel deal with a failure
  loadIntro().catch(() => {}).then(() => loadPlush(Object.keys(RESIDENTS))).catch(() => {});
  game.overworld = new Overworld(renderer, game);
  game.mode = game.overworld;
  game.overworld.enter(game.delivered);
  game.paused = true;
  game.overworld.update(0.016);
  ui.overlay("Mini Fergs' Christmas Adventure", `
    <p>It's Christmas Eve in <b>Animal Land</b>, and Mini Fergs the frog has a sleigh full of presents!</p>
    <p>Fly the Mew Mew sleigh high above the snowy countryside, mind the mountains (a crash is deadly!), and swoop down close to a glowing red beacon until the <b>LAND</b> button appears.
    At each place, sneak past the <b>bear security guards</b>, reach the <b>Christmas tree</b>, where the one who lives there is waiting, and leave a present under it.</p>
    <p>🪙 Collect <b>Jolly coins</b> in the sky and on foot to raise your <b>jollyness</b>, which your Jolly Blaster
    uses as ammunition. The bears' Grinch guns drain your ❤️ <b>health</b>: pick up 🧪 potions, because at 0 you have to restart the scene!</p>
    <p>🏙️ Mew Mew Tower &nbsp; 🎓 Duke University &nbsp; 🌋 Big Lion's Volcano &nbsp; 🏰 Pika's Castle</p>
    <div class="controls">
      <kbd>W / S</kbd><span>Throttle up / down</span>
      <kbd>A / D</kbd><span>Bank left / right to turn</span>
      <kbd>Space / C</kbd><span>Climb / descend</span>
      <kbd>Drag</kbd><span>Look around 360° (scroll to zoom)</span>
      <kbd>V</kbd><span>Look through Fergs' own eyes</span>
      <kbd>F</kbd><span>Autopilot to the nearest delivery</span>
      <kbd>P</kbd><span>Music on / off (<kbd>N</kbd> next song, <kbd>B</kbd> previous song)</span>
      <kbd>M</kbd><span>Mute / unmute all sound</span>
      <kbd>G</kbd><span>Change graphics quality (high / medium / low)</span>
      <kbd>X</kbd><span>Explore the buildings on your own (test mode)</span>
    </div>`, [
    { label: '🛷 Start the adventure!', onClick: () => game.startAdventure() },
    { label: '🔍 Explore the buildings (test mode)', secondary: true, onClick: () => { audio.unlock(); game.startTime = performance.now(); ui.hideOverlay(); game.exploreMenu(); } },
  ]);
}

// Lock the mouse for looking around in the stealth scenes (only from a real click; may be refused)
function lockPointer() {
  try {
    const p = renderer.domElement.requestPointerLock();
    p?.catch?.(() => {});
  } catch { /* drag to look still works */ }
}
renderer.domElement.addEventListener('click', () => {
  if (game.mode && game.mode !== game.overworld && !game.mode.cutscene && !game.paused && !document.pointerLockElement) lockPointer();
});

window.addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  for (const m of [game.overworld, game.mode]) if (m) { m.camera.aspect = innerWidth / innerHeight; m.camera.updateProjectionMatrix(); m.pipeline?.resize(); }
});

// These work everywhere, in the intro and on the overlays too
function soundKeys() {
  if (input.justPressed('KeyM')) { ui.toast(audio.toggleMute() ? '🔇 Muted' : '🔊 Sound on', 1000); ui.introMuted(audio.muted); }
  const box = audio.jukebox;
  if (!box.songs.length || !box.started || box.mourning) return;
  if (input.justPressed('KeyP')) { box.toggle(); ui.toast(box.on ? `🎵 ${box.song.title}` : '🎵 Music off', 1200); }
  const n = input.justPressed('KeyN') - input.justPressed('KeyB');
  if (n) { box.skip(n); ui.toast(`🎵 ${box.song.title}`, 1200); }
}
ui.player(audio.jukebox);

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const m = game.mode;
  if (m) {
    if (m.camera.aspect !== innerWidth / innerHeight) { m.camera.aspect = innerWidth / innerHeight; m.camera.updateProjectionMatrix(); }
    if (!game.paused && !ui.overlayOpen) { m.update(dt); autoQ.tick(dt); }
    if (input.justPressed('KeyG')) quality.cycle();
    soundKeys();
    if (m === game.overworld && !m.crash && !game.paused && !ui.overlayOpen && input.justPressed('KeyX')) game.exploreMenu();
    if (m.pipeline) m.pipeline.render(dt);
    else renderer.render(m.scene, m.camera);
  }
  input.endFrame();
}
frame();
boot();

// handy for debugging / testing
window.__game = game;
