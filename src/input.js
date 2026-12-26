// Keyboard + mouse state shared by all game modes.
export const input = {
  keys: new Set(),
  pressed: new Set(), // keys pressed since last frame
  mouseDX: 0,
  mouseDY: 0,
  dragging: false,
  firing: false, // left button held while the mouse is locked
  wheel: 0,
  clicks: [], // {x, y} in normalized device coords
  pointerLocked: false,
  stick: { x: 0, y: 0 }, // the thumb stick (touch.js): right and up are 1

  down(code) { return this.keys.has(code); },
  // the way the player steers, from -1 to 1: to the right, and ahead
  get right() { return this.stick.x || (this.down('KeyD') || this.down('ArrowRight')) - (this.down('KeyA') || this.down('ArrowLeft')); },
  get ahead() { return this.stick.y || (this.down('KeyW') || this.down('ArrowUp')) - (this.down('KeyS') || this.down('ArrowDown')); },
  justPressed(code) { return this.pressed.has(code); },
  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.clicks.length = 0;
  },
};

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (e.target.type === 'range') return; // the arrows move the slider
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!input.keys.has(e.code)) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());

  let downAt = null;
  canvas.addEventListener('mousedown', (e) => {
    input.dragging = true;
    if (e.button === 0) input.firing = input.pointerLocked; // the press that locks the mouse isn't a shot
    downAt = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('mouseup', (e) => {
    input.dragging = false;
    input.firing = false;
    if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6 && e.target === canvas) {
      input.clicks.push({
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: -(e.clientY / window.innerHeight) * 2 + 1,
      });
    }
    downAt = null;
  });
  window.addEventListener('mousemove', (e) => {
    if (input.pointerLocked || input.dragging) {
      input.mouseDX += e.movementX;
      input.mouseDY += e.movementY;
    }
  });
  canvas.addEventListener('wheel', (e) => { input.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  document.addEventListener('pointerlockchange', () => {
    input.pointerLocked = document.pointerLockElement === canvas;
    if (!input.pointerLocked) input.firing = false;
  });
}
