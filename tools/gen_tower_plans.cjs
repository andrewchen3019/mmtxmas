// Draws floorplans/mew-mew-tower-*.{svg,png} from the scene itself, so they always match the game.
//   npx vite --port 5199 --strictPort      (in one terminal)
//   node tools/gen_tower_plans.cjs         (needs Playwright with Chromium)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = path.join(__dirname, '..', 'floorplans'), URL = process.env.URL || 'http://localhost:5199/?quality=low';
const S = 22, PAD = 2, TW = 30.2, TD = 41.15; // pixels per metre, margin
const FLOORS = [
  { file: 'lobby', title: 'Lobby', n: 0, note: 'The front door is on Howl Street, on the west side. Ride the low-rise lift to floor 20.',
    rooms: [['Lobby', 7, 30], ['Lift hall', 12.7, 27], ['Howl Street', 0.3, 22, 1], ['Front door', 0.7, 35.6, 1], ['Structure', 5, 6.5]] },
  { file: 'floor-20', title: 'Floor 20 · Sky Lounge', n: 20, note: 'A fire door splits the lift hall: walk around the core, past the pool or the gym, to the penthouse lift.',
    rooms: [['Pool', 5.4, 23.4], ['Lounge and bar', 14, 35.6], ['Gym', 19.6, 29.6], ['Library', 9.6, 3], ['Games', 5.6, 10.6], ['Golf', 16.8, 15], ['Fire door', 12.7, 26.9]] },
  { file: 'floor-49', title: 'Floor 49 · Penthouses', n: 49, note: 'Four penthouses off one hall. The Christmas tree is in the bedroom of 4904, where Mew Mew is waiting.',
    rooms: [['PH 4901', 8.6, 1.3], ['PH 4902', 9.6, 15.2], ['Bedroom', 4.4, 29.6], ['PH 4903', 22, 18.6], ['Bedroom', 21.6, 22.6], ['PH 4904', 11.4, 37.4], ['Bedroom', 25.6, 29.4], ['Hall', 12.7, 13]] },
];
const KINDS = { modular: ['Sofa', '#c9d8ef', '#4a6ea5'], coffee: ['Table', '#e7cfa8', '#8a6234'], dining: ['Dining', '#e7cfa8', '#8a6234'], island: ['Island', '#d9d9d9', '#555555'], cabinetsU: ['Kitchen', '#d9d9d9', '#555555'],
  bed: ['Bed', '#e3d0ee', '#7a4a9c'], tub: ['Bath', '#d3ecf4', '#3b7f98'], vanityU: ['Basins', '#d3ecf4', '#3b7f98'], fire: ['Fire', '#f2b49c', '#a03a1c'], cedarCourt: ['Cedar court', '#c4e8c2', '#2c7a34'],
  floatingStair: ['Stair', '#dcdfe5', '#444444'], bookcaseU: ['Books', '#dcc3a2', '#6b4a28'], plant: ['Plant', '#c4e8c2', '#2c7a34'] };

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 300, height: 200 } });
  await pg.goto(URL); await pg.waitForFunction(() => window.__game && window.__game.overworld);
  const data = await pg.evaluate(async ({ names, floors }) => {
    window.requestAnimationFrame = () => 0;
    const { Kit } = await import('/src/levels/vancouver/kit.js'), { yOf } = await import('/src/levels/vhouse.js');
    const rec = [], lvl = window.__game; let deep = 0, T = null;
    const box = (c) => ({ u0: c.min.x - T[0], u1: c.max.x - T[0], v0: T[1] - c.max.z, v1: T[1] - c.min.z, y0: c.min.y, y1: c.max.y });
    for (const [name, kind] of [...names.map((n) => [n, n]), ['glazing', 'glass'], ['floor', 'floor']]) {
      const f = Kit.prototype[name];
      Kit.prototype[name] = function (...a) {
        T = [this.TX, this.TZ]; const from = this.B.colliders.length; deep++; const r = f.apply(this, a); deep--;
        if (deep) return r;
        if (kind === 'floor') rec.push({ kind, y: this.y, u0: a[1], v0: a[2], u1: a[3], v1: a[4] });
        else { const cs = this.B.colliders.slice(from); cs.forEach((c) => { c.plan = kind; }); if (cs.length) { const q = cs.map(box); rec.push({ kind, y: this.y, u0: Math.min(...q.map((c) => c.u0)), u1: Math.max(...q.map((c) => c.u1)), v0: Math.min(...q.map((c) => c.v0)), v1: Math.max(...q.map((c) => c.v1)), parts: q }); } }
        return r;
      };
    }
    await lvl.enterLevel('city', true); lvl.paused = true; const m = lvl.mode;
    return floors.map((n) => {
      const y = n ? yOf(n) : 0, on = (c) => c.y0 < y + 1.2 && c.y1 > y + 1.0 && c.u0 < 30.4 && c.u1 > -0.4 && c.v0 < 41.4 && c.v1 > -0.4;
      return { y, rec: rec.filter((r) => Math.abs(r.y - y) < 0.01), walls: m.colliders.filter((c) => !c.plan && !c.tree && !c.resident && !c.dyn && !c.cyl && !c.obb && c.occlude).map(box).filter((c) => on(c) && c.u1 - c.u0 < 40),
        trees: n === 49 ? [m.B.treeSpot].map((t) => [t.x - T[0], T[1] - t.z]) : [] };
    });
  }, { names: Object.keys(KINDS), floors: FLOORS.map((f) => f.n) });

  const W = (TW + 2 * PAD) * S, H = (TD + 2 * PAD) * S, X = (u) => +((u + PAD) * S).toFixed(1), Y = (v) => +((TD - v + PAD) * S).toFixed(1);
  const R = (r, a) => `<rect x="${X(r.u0)}" y="${Y(r.v1)}" width="${((r.u1 - r.u0) * S).toFixed(1)}" height="${((r.v1 - r.v0) * S).toFixed(1)}" ${a}/>`;
  const txt = (t, u, v, a) => `<text x="${X(u)}" y="${Y(v) + 4}" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="3" ${a}>${t}</text>`;
  const layer = (id, name, s) => `<g id="layer-${id}" inkscape:groupmode="layer" inkscape:label="${name}">\n${s.join('\n')}\n</g>`;
  const star = (x, y, r) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; return `${(x + Math.cos(a) * q).toFixed(1)},${(y + Math.sin(a) * q).toFixed(1)}`; }).join(' ');
  for (const [i, f] of FLOORS.entries()) {
    const d = data[i], pick = (k) => d.rec.filter((r) => r.kind === k), grid = [];
    for (let g = 0; g <= W; g += S) grid.push(`<path d="M${g} 0V${H}" stroke="#eef1f4"/>`);
    for (let g = 0; g <= H; g += S) grid.push(`<path d="M0 ${g}H${W}" stroke="#eef1f4"/>`);
    const furn = d.rec.filter((r) => KINDS[r.kind]), lifts = [[15.37, 31.6, 'Low-rise lift', [0, 20]], [15.37, 22.2, 'Penthouse lift', [20, 49]]].filter((l) => l[3].includes(f.n));
    const pool = f.n === 20 ? [R({ u0: 3.6, u1: 7.2, v0: 14.6, v1: 32.2 }, 'fill="#8fd6e8" stroke="#2a7f98"')] : [];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${W}" height="${H + 130}" viewBox="0 -40 ${W} ${H + 130}" font-family="Helvetica, Arial, sans-serif">
<rect y="-40" width="${W}" height="${H + 130}" fill="#fff"/><text x="16" y="-14" font-size="20" font-weight="700" fill="#222">Mew Mew Tower — ${f.title}</text>
${[layer('grid', 'Grid', grid), layer('floor', 'Floor', pick('floor').map((r) => R(r, 'fill="#f6eee1"')).concat(pool)),
    layer('furniture', 'Furniture', furn.map((r) => `<g inkscape:label="${KINDS[r.kind][0]}">${r.parts.map((p) => R(p, `rx="2" fill="${KINDS[r.kind][1]}" stroke="${KINDS[r.kind][2]}"`)).join('')}</g>`)),
    layer('walls', 'Walls', d.walls.map((r) => R(r, 'fill="#3d4450"'))),
    layer('glass', 'Glass', pick('glass').flatMap((r) => r.parts.filter((p) => p.y0 < d.y + 1).map((p) => { const e = 0.06; return R({ u0: p.u0 - e, u1: p.u1 + e, v0: p.v0 - e, v1: p.v1 + e }, 'fill="#9fd3f0"'); }))),
    layer('lifts', 'Lifts', lifts.map(([u, v, t]) => R({ u0: u - 1.2, u1: u + 1.2, v0: v - 1.2, v1: v + 1.2 }, 'fill="#dfe2e8" stroke="#333"') + txt(t, u, v, 'font-size="11" font-weight="700" fill="#222"'))),
    layer('labels', 'Labels', furn.filter((r) => r.kind !== 'plant').map((r) => txt(KINDS[r.kind][0], (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2, `font-size="10" font-weight="700" fill="${KINDS[r.kind][2]}"`)).concat(f.rooms.map(([t, u, v, up]) => { const s = txt(t, u, v, 'font-size="17" font-style="italic" font-family="Georgia, serif" fill="#8d744c"'); return up ? `<g transform="rotate(-90 ${X(u)} ${Y(v)})">${s}</g>` : s; }))),
    layer('trees', 'Christmas tree', d.trees.map(([u, v], k) => `<polygon id="tree" points="${star(X(u), Y(v), 9)}" fill="#2fa84f" stroke="#0d5a24"/>`))].join('\n')}
<rect width="${W}" height="${H}" fill="none" stroke="#999"/>
<g transform="translate(16,${H + 26})" font-size="12"><rect width="${5 * S}" height="6" fill="#333"/><text y="22">5 m</text><rect x="140" y="-4" width="22" height="12" fill="#3d4450"/><text x="168" y="6">Wall / solid</text><rect x="260" y="-4" width="22" height="12" fill="#9fd3f0"/><text x="288" y="6">Glass</text>${d.trees.length ? `<polygon points="${star(360, 2, 8)}" fill="#2fa84f"/><text x="374" y="6">Christmas tree</text>` : ''}<text y="46" fill="#555">${f.note}</text></g>
</svg>\n`;
    const out = path.join(OUT, `mew-mew-tower-${f.file}`); fs.writeFileSync(out + '.svg', svg);
    const p2 = await b.newPage({ viewport: { width: Math.ceil(W), height: Math.ceil(H + 130) }, deviceScaleFactor: 2 });
    await p2.setContent(`<body style="margin:0">${svg}</body>`); await p2.screenshot({ path: out + '.png' }); await p2.close();
    console.log('wrote', out);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
