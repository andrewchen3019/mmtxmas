// A working lift: a cab that really travels up its shaft with Fergs inside, sliding cab and
// landing doors, a call button at every landing and a floor indicator.
import * as THREE from 'three';
import { audio } from '../audio.js';
import { glow, mat } from '../models.js';
import { surface } from '../materials.js';

/**
 * addElevator(B, { x, z, rot, w, d, stops: [{y, label}], shaft: material, interior: material })
 * rot: direction the doors face (0 = +z, PI/2 = +x, PI = -z, -PI/2 = -x).
 */
export function addElevator(B, o) {
  const w = o.w ?? 2.2, d = o.d ?? 2.2, H = 2.6, rot = o.rot ?? 0;
  const ca = Math.cos(rot), sa = Math.sin(rot);
  // local (lx, lz) -> world, door side is local +z
  const W = (lx, lz) => [o.x + lx * ca + lz * sa, o.z - lx * sa + lz * ca];
  const steel = o.interior || new THREE.MeshPhysicalMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.28, clearcoat: 0.3 });
  const doorM = new THREE.MeshPhysicalMaterial({ color: '#b8bcc2', metalness: 1, roughness: 0.18 });
  steel.userData.indoors = doorM.userData.indoors = true; // reflects a room, not the night sky
  const shaftM = o.shaft || surface('plaster', { color: '#b8b4ac' });

  // ---------------- cab
  const cab = new THREE.Group();
  const add = (geo, m, x, y, z, parent = cab) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; };
  add(new THREE.BoxGeometry(w, 0.12, d), surface('marble', { color: '#3a3a3a', scale: 1 }), 0, -0.06, 0);
  add(new THREE.BoxGeometry(w, 0.1, d), steel, 0, H + 0.05, 0);
  add(new THREE.BoxGeometry(w, H, 0.06), steel, 0, H / 2, -d / 2 + 0.03);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.06, H, d), steel, sx * (w / 2 - 0.03), H / 2, 0);
  // front returns either side of the door
  const dw = w * 0.62;
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry((w - dw) / 2, H, 0.08), steel, sx * (dw / 2 + (w - dw) / 4), H / 2, d / 2 - 0.04);
  add(new THREE.BoxGeometry(dw, H - 2.3, 0.08), steel, 0, 2.3 + (H - 2.3) / 2, d / 2 - 0.04);
  // handrail, ceiling light panel and a mirror on the back wall
  add(new THREE.BoxGeometry(w - 0.3, 0.04, 0.04), steel, 0, 0.95, -d / 2 + 0.1);
  add(new THREE.PlaneGeometry(w - 0.5, d - 0.5), glow('#fff4e0', 3), 0, H - 0.01, 0).rotation.x = Math.PI / 2;
  const mirror = add(new THREE.PlaneGeometry(w - 0.4, 1.3), new THREE.MeshPhysicalMaterial({ color: '#dde4ea', metalness: 1, roughness: 0.03 }), 0, 1.6, -d / 2 + 0.065);
  mirror.material.userData.indoors = true;
  mirror.castShadow = false;
  const lamp = new THREE.PointLight('#fff1d8', 6, 5, 1.5); lamp.position.set(0, H - 0.3, 0); cab.add(lamp);
  // floor indicator above the door, inside
  const ic = document.createElement('canvas'); ic.width = 128; ic.height = 64;
  const itex = new THREE.CanvasTexture(ic); itex.colorSpace = THREE.SRGBColorSpace;
  const ind = add(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshBasicMaterial({ map: itex, color: new THREE.Color(2, 2, 2) }), 0, 2.45, d / 2 - 0.09);
  ind.rotation.y = Math.PI; ind.castShadow = false;
  const setInd = (txt, up) => {
    const g = ic.getContext('2d'); g.fillStyle = '#080402'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#ff8a2a'; g.font = 'bold 40px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText((up === 1 ? '▲' : up === -1 ? '▼' : '') + txt, 64, 34); itex.needsUpdate = true;
  };
  // cab doors (two leaves sliding apart)
  const leaves = [-1, 1].map((sx) => add(new THREE.BoxGeometry(dw / 2, 2.3, 0.05), doorM, sx * dw / 4, 1.15, d / 2 - 0.02));
  cab.rotation.y = rot;
  B.scene.add(cab);
  B.animated.push(cab); // keep it out of the static merge

  // ---------------- colliders (moving with the cab)
  const boxes = [];
  const mk = (lx0, lz0, lx1, lz1, y0, y1, extra = {}) => {
    const [ax, az] = W(lx0, lz0), [bx, bz] = W(lx1, lz1);
    const c = {
      min: new THREE.Vector3(Math.min(ax, bx), y0, Math.min(az, bz)), max: new THREE.Vector3(Math.max(ax, bx), y1, Math.max(az, bz)),
      dyn: true, occlude: true, dx: 0, dy: 0, dz: 0, ly0: y0, ly1: y1, ...extra,
    };
    boxes.push(c); B.colliders.push(c);
    return c;
  };
  const floorC = mk(-w / 2, -d / 2, w / 2, d / 2, -0.4, 0, { occlude: false, surf: 'metal' });
  mk(-w / 2, -d / 2 - 0.1, w / 2, -d / 2 + 0.06, 0, H);
  mk(-w / 2 - 0.1, -d / 2, -w / 2 + 0.06, d / 2, 0, H);
  mk(w / 2 - 0.06, -d / 2, w / 2 + 0.1, d / 2, 0, H);
  mk(-w / 2, d / 2 - 0.08, -dw / 2, d / 2, 0, H);
  mk(dw / 2, d / 2 - 0.08, w / 2, d / 2, 0, H);
  mk(-w / 2, -d / 2, w / 2, d / 2, H, H + 0.3, { occlude: false });
  const doorC = mk(-dw / 2, d / 2 - 0.1, dw / 2, d / 2 + 0.05, 0, 2.3);

  // ---------------- shaft + landing doors
  const stops = o.stops;
  const yMin = Math.min(...stops.map((s) => s.y)) - 0.6, yMax = Math.max(...stops.map((s) => s.y)) + H + 0.6;
  const T = 0.25, gx = w / 2 + 0.12, gz = d / 2 + 0.12;
  const shaftBox = (lx, lz, sx, sz, y0, y1) => {
    const [cx, cz] = W(lx, lz);
    const swap = Math.abs(sa) > 0.5;
    B.box(cx, y0, cz, swap ? sz : sx, y1 - y0, swap ? sx : sz, shaftM);
  };
  if (o.shaft !== false) {
    shaftBox(0, -gz - T / 2, 2 * gx + 2 * T, T, yMin, yMax);
    for (const sx of [-1, 1]) shaftBox(sx * (gx + T / 2), 0, T, 2 * gz, yMin, yMax);
    // front wall: solid between landings, with door openings at each stop
    const sorted = [...stops].sort((a, b) => a.y - b.y);
    let y = yMin;
    for (const s of sorted) {
      if (s.y - y > 0.05) shaftBox(0, gz + T / 2, 2 * gx + 2 * T, T, y, s.y);
      for (const sx of [-1, 1]) shaftBox(sx * (dw / 2 + (gx + T - dw / 2) / 2), gz + T / 2, gx + T - dw / 2, T, s.y, s.y + 2.4);
      y = s.y + 2.4;
    }
    shaftBox(0, gz + T / 2, 2 * gx + 2 * T, T, y, yMax);
  }
  const landings = stops.map((s) => {
    const g = new THREE.Group();
    const lv = [-1, 1].map((sx) => add(new THREE.BoxGeometry(dw / 2, 2.4, 0.06), doorM, sx * dw / 4, 1.2, 0, g));
    // call button panel and floor label
    add(new THREE.BoxGeometry(0.16, 0.3, 0.03), steel, dw / 2 + 0.3, 1.1, 0.05, g);
    const btn = add(new THREE.CircleGeometry(0.035, 16), glow('#ffb040', 0.2), dw / 2 + 0.3, 1.12, 0.07, g);
    const [cx, cz] = W(0, gz + T + 0.02);
    g.position.set(cx, s.y, cz); g.rotation.y = rot;
    B.scene.add(g); B.animated.push(g);
    const [ax, az] = W(-dw / 2, gz + T - 0.05), [bx, bz] = W(dw / 2, gz + T + 0.08);
    const c = { min: new THREE.Vector3(Math.min(ax, bx), s.y, Math.min(az, bz)), max: new THREE.Vector3(Math.max(ax, bx), s.y + 2.4, Math.max(az, bz)), dyn: true, occlude: true };
    B.colliders.push(c);
    const [fx, fz] = W(0, gz + T + 1.0);
    return { ...s, leaves: lv, btn, c, open: 0, front: new THREE.Vector3(fx, s.y, fz) };
  });

  // ---------------- behaviour
  const L = { at: o.start ?? 0, y: stops[o.start ?? 0].y, from: 0, to: 0, t: 0, dur: 1, phase: 'open', open: 1, wait: 0, queued: null };
  const place = () => {
    cab.position.set(o.x, L.y, o.z);
    for (const c of boxes) {
      const ny0 = L.y + c.ly0, dy = ny0 - c.min.y;
      c.dy = dy; c.min.y = ny0; c.max.y = L.y + c.ly1;
    }
  };
  const sendTo = (i) => {
    if (i === L.at && L.phase !== 'moving') { L.phase = 'opening'; return; }
    L.queued = i;
    if (L.phase === 'open' || L.phase === 'opening') L.phase = 'closing';
  };
  const inside = (lvl) => {
    const [lx, lz] = [(lvl.pos.x - o.x) * ca - (lvl.pos.z - o.z) * sa, (lvl.pos.x - o.x) * sa + (lvl.pos.z - o.z) * ca];
    return Math.abs(lx) < w / 2 && Math.abs(lz) < d / 2 && Math.abs(lvl.pos.y - L.y) < 0.8;
  };
  const mover = {
    reset() { L.at = o.start ?? 0; L.y = stops[L.at].y; L.phase = 'open'; L.open = 1; L.queued = null; place(); setInd(stops[L.at].label, 0); },
    update(dt, lvl) {
      for (const c of boxes) c.dy = 0;
      if (L.phase === 'open' && L.queued !== null) L.phase = 'closing';
      if (L.phase === 'closing') {
        if (L.open === 1) audio.liftDoor(false, landings[L.at].front);
        L.open = Math.max(0, L.open - dt * 1.4);
        if (L.open === 0) {
          const target = L.queued; L.queued = null;
          if (target === null || target === L.at) { L.phase = 'opening'; } else {
            L.phase = 'moving'; L.from = L.y; L.to = stops[target].y; L.target = target; L.t = 0;
            L.dur = Math.max(3, Math.abs(L.to - L.from) / (o.speed ?? 4.5));
            audio.lift(true, cab.position);
          }
        }
      } else if (L.phase === 'moving') {
        L.t += dt;
        const u = Math.min(1, L.t / L.dur), e = u * u * (3 - 2 * u);
        L.y = L.from + (L.to - L.from) * e;
        place();
        // floor counter: which storey are we passing?
        const storey = o.storeyAt ? o.storeyAt(L.y) : null;
        setInd(storey ?? '', Math.sign(L.to - L.from));
        L.storey = storey;
        if (u >= 1) { L.at = L.target; L.phase = 'opening'; audio.lift(false); audio.ding(landings[L.at].front); setInd(stops[L.at].label, 0); }
      } else if (L.phase === 'opening') {
        if (L.open === 0) audio.liftDoor(true, landings[L.at].front);
        L.open = Math.min(1, L.open + dt * 1.4);
        if (L.open === 1) L.phase = 'open';
      }
      // doors
      const s = dw / 4 + 0.02;
      leaves.forEach((lf, i) => { lf.position.x = (i ? 1 : -1) * (dw / 4 + L.open * s * 1.9); });
      doorC.off = L.open > 0.85;
      landings.forEach((ld, i) => {
        const here = L.phase !== 'moving' && i === L.at;
        ld.open = here ? L.open : 0;
        ld.leaves.forEach((lf, k) => { lf.position.x = (k ? 1 : -1) * (dw / 4 + ld.open * s * 1.9); });
        ld.c.off = ld.open > 0.85;
        ld.btn.material.color.setScalar(L.queued === i || (L.phase === 'moving' && L.target === i) ? 6 : 0.4);
      });
      cab.position.y = L.y;
    },
  };
  B.movers.push(mover);
  B.interactables.push({
    prompt(lvl) {
      if (inside(lvl)) {
        if (L.phase === 'moving') return `${o.name || 'Elevator'} going ${L.to > L.from ? 'up' : 'down'} · ${L.storey ?? ''}`;
        const next = stops.length === 2 ? 1 - L.at : (L.at + 1) % stops.length;
        return `Press <kbd>E</kbd> to ride the elevator to <b>${stops[next].label}</b>`;
      }
      for (const [i, ld] of landings.entries()) {
        if (Math.abs(lvl.pos.y - ld.y) < 1 && lvl.pos.distanceTo(ld.front) < 1.8 && !(L.phase !== 'moving' && L.at === i && L.open > 0.5)) {
          return L.queued === i || (L.phase === 'moving' && L.target === i) ? 'The elevator is on its way…' : 'Press <kbd>E</kbd> to call the elevator';
        }
      }
      return null;
    },
    act(lvl) {
      if (inside(lvl)) {
        if (L.phase === 'moving') return;
        audio.click();
        sendTo(stops.length === 2 ? 1 - L.at : (L.at + 1) % stops.length);
        return;
      }
      for (const [i, ld] of landings.entries()) {
        if (Math.abs(lvl.pos.y - ld.y) < 1 && lvl.pos.distanceTo(ld.front) < 1.8) { audio.click(); sendTo(i); return; }
      }
    },
  });
  mover.reset();
  return mover;
}
