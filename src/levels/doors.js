// Doors that Fergs opens and closes with E. They start shut and open inwards. Bears never go through one, open or
// shut: its doorway is a `gate`, solid to them alone while it stands open (see `collide` in level.js).
import * as THREE from 'three';
import { audio } from '../audio.js';
import { onObject } from '../materials.js';
import { touches } from '../collide.js';

// `leaves`: each hung at `at` [x, z], reaching `w` along its own +x: turned to `shut` when closed and by `swing`
// more when open; `route`: the ground beyond is part of the scene for coins and potions; `build(group, i)` makes its meshes. All leaves of a door move together.
export function addDoor(B, { leaves, y, h, name, glass = false, route = false, build }) {
  const block = (q, a, occlude) => { B.oblock(q.at[0] + Math.cos(a) * q.w / 2, q.at[1] - Math.sin(a) * q.w / 2, q.w, 0.08, a, y - 0.05, y + h, occlude, 'wood'); return B.colliders.at(-1); };
  const parts = leaves.map((q, i) => {
    const g = new THREE.Group(); build(g, i);
    g.traverse((o) => { if (o.isMesh && !Array.isArray(o.material)) o.material = onObject(o.material); });
    g.position.set(q.at[0], y, q.at[1]); g.rotation.y = q.shut;
    const closed = block(q, q.shut, !glass), ajar = block(q, q.shut + q.swing, false);
    ajar.off = ajar.ajar = true;
    const c = Math.cos(q.shut) * q.w, s = -Math.sin(q.shut) * q.w;
    closed.gate = { x0: q.at[0], z0: q.at[1], x1: q.at[0] + c, z1: q.at[1] + s, y0: y - 0.5, y1: y + h, route }; (B._gates ||= []).push(closed);
    B.scene.add(g); B.animated.push(g);
    return { ...q, g, closed, ajar };
  });
  const mean = (f) => parts.reduce((s, q) => s + f(q), 0) / parts.length;
  const D = { cx: mean((q) => q.at[0] + Math.cos(q.shut) * q.w / 2), cz: mean((q) => q.at[1] - Math.sin(q.shut) * q.w / 2), y, name, open: false, k: 0, groups: parts.map((q) => q.g) };
  D.toggle = (l) => { D.open = !D.open; D.by = l; for (const q of parts) { q.closed.off = D.open; q.ajar.off = true; } audio.door(D.open, { x: D.cx, y: y + 1, z: D.cz }); };
  parts[0].g.userData.update = (t, dt) => {
    const to = D.open ? 1 : 0;
    // an open leaf turns solid once it has stopped and Fergs is out of its way, so it never shoves him
    if (D.k === to) { if (D.open) for (const q of parts) if (q.ajar.off && !(D.by && touches(q.ajar, D.by.pos.x, D.by.pos.z, 0.31))) q.ajar.off = false; return; }
    D.k += Math.sign(to - D.k) * Math.min(Math.abs(to - D.k), dt * 2.6);
    for (const q of parts) q.g.rotation.y = q.shut + q.swing * D.k * D.k * (3 - 2 * D.k);
  };
  if (!B._doors) { // one prompt for all of them: the nearest door, preferring the one Fergs is facing
    B._doors = [];
    const pick = (l) => {
      let best = null, bd = 1.5;
      for (const d of B._doors) {
        if (Math.abs(l.pos.y - d.y) > 0.8) continue;
        const dx = d.cx - l.pos.x, dz = d.cz - l.pos.z, r = Math.hypot(dx, dz); if (r > 1.35) continue;
        const s = r - 0.35 * (dx * Math.sin(l.yaw) + dz * Math.cos(l.yaw)) / (r || 1);
        if (s < bd) { bd = s; best = d; }
      }
      return best;
    };
    B.interactables.push({ prompt(l) { const d = pick(l); return d && `Press <kbd>E</kbd> to ${d.open ? 'close' : 'open'} ${d.name}`; }, act(l) { pick(l)?.toggle(l); } });
  }
  B._doors.push(D);
  return D;
}
