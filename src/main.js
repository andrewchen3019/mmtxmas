import * as THREE from 'three';
import { loadAssets } from './models.js';
import { input, initInput } from './input.js';
import { touch, phone, initTouch, canFill, fillScreen } from './touch.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { Overworld, DESTINATIONS, loadWorld } from './overworld.js';
import { Level } from './level.js';
import { JOLLY, HEALTH } from './jolly.js';
import { Intro, loadIntro } from './intro.js';
import { Ending, loadEnding } from './ending.js';
import { loadPlush } from './plush.js';
import { RESIDENTS } from './residents.js';
import { LEVELS } from './levels/index.js';
import { SledRide } from './levels/sled/ride.js';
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
  ui.toast(`Graphics quality: ${l}`, 1400);
});
document.getElementById('app').appendChild(renderer.domElement);
initInput(renderer.domElement);
initTouch(renderer.domElement);

const PORTRAIT = `${import.meta.env.BASE_URL}death/funeral_portrait.png`; // of the death screen

// The games that can be played straight from the home screen: the place they are in, and how to begin
const GAMES = {
  basketball: { title: 'Basketball', about: 'One-on-one with Duke Bear in Cameron Indoor', wait: 'Walking over to Cameron Indoor…', level: 'uni', begin: (l) => { l.hoops.paid = true; l.hoops.start(l); } },
  golf: { title: 'Mini golf', about: 'Five snowy holes in the Sky Lobby', wait: 'Taking the elevator to the Sky Lobby…', level: 'city', begin: (l) => { l.golf.paid.fill(9); l.golf.start(l); } },
  pool: { title: 'Pool', about: 'Pot the colours, then the black', wait: 'Taking the elevator to the Sky Lobby…', level: 'city', begin: (l) => { const t = l.table; t.paid = 99; l.pos.set(t.x - 2, t.floor + 0.04, t.z); t.start(l); } },
  sled: { title: 'Sled ride', about: "Down the mountain from Pika's Castle" },
};
const painted = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

const game = {
  mode: null,       // active Overworld or Level
  overworld: null,
  delivered: new Set(),
  finished: false,   // the ending has been seen: every place is open to explore, without bears
  health: HEALTH.max, // full again in every scene
  potions: 0,        // health potions Fergs carries, from scene to scene
  jolly: JOLLY.start, // the Jolly Blaster's ammunition, carried between the sleigh and the scenes
  mini: null,        // a minigame started from the home screen: { lvl }, and what Fergs had before it
  sledDue: false,    // the present is under Pika's tree, but Fergs still has to get down the mountain
  paused: true,

  // The home screen: Fergs on his sleigh in the night sky, the title and the start button
  home() {
    this.mode = this.overworld;
    this.overworld.enterHome();
    this.overworld.update(0.016);
    this.paused = false;
    ui.showHUD(false);
    ui.hideOverlay();
    ui.home(() => this.startAdventure(), () => this.minigames());
  },
  minigames() {
    if (this.entering) return;
    ui.overlay('Minigames', `<div class="help">${Object.values(GAMES).map((g) => `<b>${g.title}</b><span>${g.about}</span>`).join('')}</div>`, [
      ...Object.entries(GAMES).map(([id, g]) => ({ label: g.title, onClick: () => this.playMinigame(id) })),
      { label: 'Back', secondary: true, onClick: () => { ui.hideOverlay(); document.getElementById('home-games').focus({ preventScroll: true }); } },
    ], 'menu');
  },
  // Straight into a minigame. Whatever is won or lost there does not count in the adventure
  async playMinigame(id) {
    if (this.entering) return;
    const g = GAMES[id];
    audio.unlock();
    if (phone) fillScreen();
    this.mini = { lvl: null, health: this.health, potions: this.potions, jolly: this.jolly };
    if (id === 'sled') { ui.hideOverlay(); await this.rideDown(); return; }
    this.entering = this.paused = true;
    ui.overlay(g.title, `<p>${g.wait}</p>`);
    try {
      const def = LEVELS[g.level];
      await Promise.all([painted(), loadPlush([def.resident]).catch((e) => console.error('Somebody is missing:', e))]);
      const lvl = new Level(renderer, this, def);
      ui.home(null);
      this.overworld.exit();
      this.mode = lvl;
      lvl.endIntro();
      lvl.enter();
      ui.hideOverlay();
      g.begin(lvl);
      this.mini.lvl = lvl;
      lvl.update(0.016);
    } catch (e) {
      console.error('The minigame could not start:', e);
      this.entering = false;
      this.leaveMinigame();
      return;
    }
    this.paused = this.entering = false;
  },
  leaveMinigame() {
    const { health, potions, jolly } = this.mini;
    Object.assign(this, { health, potions, jolly, mini: null });
    if (this.mode !== this.overworld) this.mode.exit();
    ui.hideInfoBox(); ui.cinema(false); ui.setAlert(0);
    this.home();
  },
  // the way out of a scene, as a button
  get wayOut() {
    return this.mini ? { label: 'Back to the home screen', secondary: true, onClick: () => this.leaveMinigame() } : { label: 'Back to the sleigh', secondary: true, onClick: () => this.backToOverworld() };
  },

  // Brown Bear's briefing, then up into the sky. Without the intro's files the game simply starts.
  async startAdventure() {
    if (this.entering) return;
    this.entering = true;
    audio.unlock();
    audio.stopMusic();
    if (phone) fillScreen();
    await ui.fade(true, 400);
    ui.home(null);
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
  },

  // Fade out, build the scene, then play a short establishing shot with an info card
  async enterLevel(id) {
    if (this.entering) return;
    if (this.sledDue && LEVELS[id].sled) return this.rideDown();
    this.entering = true;
    const def = LEVELS[id];
    new Image().src = PORTRAIT; // at hand, just in case
    this.paused = true;
    audio.stopMusic();
    await Promise.all([ui.fade(true, 450), loadPlush([def.resident]).catch((e) => console.error('Nobody waits by the tree:', e))]);
    this.overworld.exit();
    const lvl = new Level(renderer, this, def);
    this.mode = lvl;
    ui.setPrompt(null);
    ui.showHUD(false);
    lvl.startIntro();
    lvl.update(0.016);
    ui.cinema(true);
    ui.infoBox({
      title: def.title,
      body: this.finished ? '' : def.briefing,
      buttons: [
        { label: this.finished ? 'Explore' : 'Start sneaking', onClick: () => this.startLevel(lvl) },
        { label: 'Back to the sleigh', secondary: true, onClick: () => this.backToOverworld() },
      ],
    });
    this.paused = false;
    this.entering = false;
    audio.startMusic('sneak');
    ui.fade(false, 900);
  },

  // Down the mountain on Pika's sled: the end of that scene, and after the ending as often as Fergs likes
  async rideDown() {
    if (this.entering) return;
    this.entering = this.paused = true;
    if (document.pointerLockElement) document.exitPointerLock();
    audio.stopMusic();
    await ui.fade(true, 450);
    ui.home(null); ui.hideOverlay(); ui.setLand(null); ui.showHUD(false);
    this.mode.exit();
    const ride = this.mode = new SledRide(renderer, this);
    ride.update(0.016);
    ui.cinema(true);
    ui.infoBox({
      title: 'Down the mountain!',
      body: `${this.finished || this.mini ? '' : 'The present is under the tree! Now ride Pika\'s sled down to the Mew Mew sleigh.<br>'}${touch.on ? 'Steer with the stick: forward to go faster, back to brake. Hop over logs with <b>Hop</b>.' : 'Steer with <kbd>A</kbd> <kbd>D</kbd>, lean forward with <kbd>W</kbd>, brake with <kbd>S</kbd> and hop over logs with <kbd>Space</kbd>.'}`,
      buttons: [{ label: 'Ride!', onClick: () => { ui.hideInfoBox(); ui.cinema(false); document.activeElement?.blur(); ride.go(); } }],
    });
    this.paused = this.entering = false;
    ui.fade(false, 900);
  },
  // at the foot of the mountain; `id`: the place whose present is now delivered
  rideDone(id, body) {
    this.sledDue = false;
    if (id && !this.mini) { this.levelComplete(id, body); return; }
    this.paused = true;
    ui.overlay('What a ride!', body, [
      { label: 'Ride again', onClick: () => this.rideDown() },
      this.wayOut,
    ]);
  },

  startLevel(lvl) {
    ui.hideInfoBox();
    ui.cinema(false);
    lvl.endIntro();
    lvl.enter();
    this.paused = false;
    lockPointer();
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

  // On a touch screen: everything that has a key of its own on a keyboard
  menu() {
    if (this.paused || this.entering || ui.overlayOpen || !touch.kind) return;
    const help = touch.help, m = this.mode, box = audio.jukebox;
    const games = ['golf', 'pool', 'hoops'].includes(touch.kind.split('-')[0]);
    this.paused = true;
    const show = () => ui.overlay('Paused', `<div class="help">${help.map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('')}</div>`, [
      { label: 'Resume', onClick: () => { ui.hideOverlay(); this.paused = false; } },
      ...(m === this.overworld || (games && !this.mini) ? [] : [this.wayOut]),
      { label: audio.muted ? 'Sound: off' : 'Sound: on', secondary: true, onClick: () => { audio.toggleMute(); show(); } },
      ...(box.songs.length ? [
        { label: box.on ? 'Music: on' : 'Music: off', secondary: true, onClick: () => { box.toggle(); show(); } },
        { label: 'Next song', secondary: true, onClick: () => { box.skip(1); ui.toast(box.song.title, 1200); show(); } },
      ] : []),
      { label: `Graphics: ${quality.level}`, secondary: true, onClick: () => { quality.cycle(); show(); } },
      ...(canFill() ? [{ label: document.fullscreenElement ? 'Leave full screen' : 'Full screen', secondary: true, onClick: async () => { await fillScreen(!document.fullscreenElement); show(); } }] : []),
    ], 'menu');
    show();
  },

  confirmLeave() {
    const lvl = this.mode;
    this.paused = true;
    if (document.pointerLockElement) document.exitPointerLock();
    ui.overlay('Leave this place?', this.mini ? '' : '<p>Fly back to the sleigh?</p>', [
      { label: this.mode.sledding ? 'Keep riding' : this.finished ? 'Keep exploring' : 'Keep sneaking', onClick: () => { ui.hideOverlay(); this.paused = false; } },
      this.wayOut,
    ]);
  },

  collectCoin() {
    this.jolly += JOLLY.coin;
    audio.coin();
  },

  // Fergs touched lava, ran out of health or crashed the sleigh: the only way on is to start the scene (or flight) again
  died(m, cause) {
    const flying = m === this.overworld;
    this.paused = true;
    const why = cause === 'lava' ? 'Mini Fergs touched the lava and was vaporized.'
      : cause === 'sled' ? 'Mini Fergs crashed the sled once too often.'
      : cause === 'crash' ? 'The Mew Mew sleigh crashed and exploded, with Mini Fergs on board.'
      : "The bears' Grinch guns drained all of Mini Fergs' health.";
    audio.funeral();
    ui.overlay('YOU DIED', `<img id="portrait" src="${PORTRAIT}" alt="In loving memory of Mini Fergs"><p>${why}</p>`, [
      { label: flying ? 'Restart the flight' : m.sledding ? 'Restart the ride' : 'Restart the scene', onClick: () => {
        ui.hideOverlay(); ui.setAlert(0); m.restart(); this.paused = false;
        if (m.sledding) audio.startMusic('sleigh'); else if (!flying) { audio.startMusic('sneak'); lockPointer(); }
      } },
    ], 'died');
  },

  // the present is under the tree; from Pika's Castle Fergs still has to get down
  presentPlaced(id) {
    if (!LEVELS[id].sled) { this.levelComplete(id); return; }
    this.sledDue = true;
    this.rideDown();
  },
  levelComplete(id, body = '') {
    this.delivered.add(id);
    this.paused = true;
    const all = this.delivered.size === DESTINATIONS.length;
    ui.overlay('Present delivered!', body, [
      { label: all ? 'See the ending' : 'Back to the sleigh', onClick: () => (all ? this.ending() : this.backToOverworld(id)) },
    ]);
  },

  // Everybody celebrates round the Christmas tree
  async ending() {
    if (this.entering) return;
    this.entering = this.finished = true;
    await ui.fade(true, 500);
    ui.hideOverlay();
    try {
      await loadEnding();
      this.mode.exit();
      this.mode = new Ending(renderer);
    } catch (e) {
      console.error('The ending could not be shown:', e);
      if (this.mode !== this.overworld) this.backToOverworld();
    }
    ui.showHUD(false);
    ui.ending({ onAgain: () => location.reload(), onFly: () => { ui.ending(null); this.backToOverworld(); } });
    this.paused = false;
    this.entering = false;
    ui.fade(false, 1200);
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
  const play = new URLSearchParams(location.search).get('play'); // for testing
  game.home();
  if (GAMES[play]) game.playMinigame(play);
}

// Lock the mouse for looking around in the stealth scenes (only from a real click; may be refused)
function lockPointer() {
  if (touch.on) return;
  try {
    const p = renderer.domElement.requestPointerLock();
    p?.catch?.(() => {});
  } catch { /* drag to look still works */ }
}
renderer.domElement.addEventListener('click', () => {
  if (game.mode && game.mode !== game.overworld && !game.mode.cutscene && !game.mode.sledding && !game.paused && !document.pointerLockElement) lockPointer();
});

window.addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  for (const m of [game.overworld, game.mode]) if (m) { m.camera.aspect = innerWidth / innerHeight; m.camera.updateProjectionMatrix(); m.pipeline?.resize(); }
});

// These work everywhere, in the intro and on the overlays too
function soundKeys() {
  if (input.justPressed('KeyM')) { ui.toast(audio.toggleMute() ? 'Muted' : 'Sound on', 1000); ui.introMuted(audio.muted); }
  const box = audio.jukebox;
  if (!box.songs.length || !box.started || box.mourning) return;
  if (input.justPressed('KeyP')) { box.toggle(); ui.toast(box.on ? box.song.title : 'Music off', 1200); }
  const n = input.justPressed('KeyN') - input.justPressed('KeyB');
  if (n) { box.skip(n); ui.toast(box.song.title, 1200); }
}
ui.player(audio.jukebox);
ui.onMenu(() => game.menu());

// What a touch screen has to show buttons for
function playing() {
  const m = game.mode;
  if (!m || game.paused || game.entering || ui.overlayOpen) return null;
  if (m === game.overworld) return m.atHome || m.crash ? null : 'fly';
  if (m.sledding) return m.state === 'ride' ? 'sled' : null;
  return { play: m.exploring ? 'explore' : 'foot', golf: 'golf', pool: 'pool', hoops: m.hoops?.pad }[m.state] || null;
}
document.addEventListener('visibilitychange', () => audio.rest(document.hidden));

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const m = game.mode;
  if (m) {
    if (m.camera.aspect !== innerWidth / innerHeight) { m.camera.aspect = innerWidth / innerHeight; m.camera.updateProjectionMatrix(); }
    touch.play(playing());
    if (!game.paused && !ui.overlayOpen) {
      m.update(dt); autoQ.tick(dt);
      if (game.mini?.lvl === m && m.state === 'play') game.leaveMinigame(); // he stopped playing
    }
    if (input.justPressed('KeyG')) quality.cycle();
    soundKeys();
    if (input.justPressed('KeyI')) ui.toggleInfo();
    if (input.justPressed('KeyH')) ui.toggleControls();
    if (m.pipeline) m.pipeline.render(dt);
    else renderer.render(m.scene, m.camera);
  }
  input.endFrame();
}
frame();
boot();

// handy for debugging / testing
window.__game = game;
