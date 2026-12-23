// Draws floorplans/pikas-castle-*.{svg,png} from the scene's own colliders, so they always match the game.
//   npx vite --port 5199 --strictPort      (in one terminal)
//   node tools/gen_castle_plans.cjs        (needs Playwright with Chromium)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = path.join(__dirname, '..', 'floorplans'), URL = process.env.URL || 'http://localhost:5199/?quality=low';
// survey pixels -> castle metres (see src/levels/balintore/kit.js)
const M = 0.0423, X = (p) => (p - 1050) * M, Z = (p) => (p - 610) * M;
// `cut` is the height of the slice above the forecourt, `floor` the level furniture stands on
const SHEETS = [
  { file: 'main-floor', title: 'Principal floor', cut: 3.4, floor: 2.1, s: 34, view: [[690, 312], [1380, 975]], note: 'Go in at the front door and up the steps. The round stair in the great tower climbs to the bedroom floor.',
    rooms: [['Entrance hall', 833, 800], ['Great Hall', 960, 690], ['Drawing room', 1262, 780], ['Dining room', 1178, 420], ['Library', 880, 470], ['Serving room', 990, 415], ['Corridor', 935, 526], ['Round stair', 1098, 855], ['Back stair', 768, 562], ['Passage', 795, 650], ['South bay', 1318, 603], ['Oriel', 1178, 350], ['Front door', 834, 905]] },
  { file: 'bedroom-floor', title: 'Principal bedroom floor', cut: 7.9, floor: 6.7, s: 34, view: [[690, 312], [1380, 975]], note: 'The gallery looks down into the Great Hall through four gothic screens.',
    rooms: [['Great Hall (open below)', 1000, 660], ['Gallery', 1167, 690], ['Gallery', 1010, 526], ['Red bedroom', 1250, 790], ['Green bathroom', 1240, 625], ['Blue bedroom', 1262, 510], ['Round stair', 1098, 830], ['Landing', 834, 560]] },
  { file: 'grounds', title: 'Castle and grounds', cut: 1.0, floor: 0, s: 17, view: [[330, 230], [1560, 1260]], note: 'North is to the left, as on the survey. The ground on the south and east sides lies 1.5 m lower.',
    rooms: [['Castle', 1000, 600], ['Kitchen court', 640, 720], ['Kitchen offices (closed)', 590, 480], ['Gate tower', 518, 905], ['Forecourt', 860, 1010], ['Steps down', 1195, 1000], ['South lawn', 1450, 700], ['East side', 1000, 300], ['Trail', 950, 1200]] },
];

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage({ viewport: { width: 300, height: 200 } });
  await pg.goto(URL); await pg.waitForFunction(() => window.__game && window.__game.overworld);
  const { cols, trees } = await pg.evaluate(async () => {
    const g = window.__game; g.mode = null; await g.enterLevel('mountain', true); const L = g.mode; g.mode = null;
    const ox = 8, oy = 40, oz = -32;
    return { cols: L.colliders.filter((c) => !c.tree && !c.resident).map((c) => ({ a: [c.min.x - ox, c.min.y - oy, c.min.z - oz, c.max.x - ox, c.max.y - oy, c.max.z - oz], occ: !!c.occlude, obb: c.obb && { ...c.obb, cx: c.obb.cx - ox, cz: c.obb.cz - oz }, cyl: c.cyl && { x: c.cyl.x - ox, z: c.cyl.z - oz, r: c.cyl.r } })), trees: [L.B.treeSpot].map((t) => [t.x - ox, t.y - oy, t.z - oz]) };
  });
  for (const sh of SHEETS) {
    const [[px0, pz0], [px1, pz1]] = sh.view, x0 = X(px0), z0 = Z(pz0), W = (X(px1) - x0) * sh.s, H = (Z(pz1) - z0) * sh.s, u = (x) => ((x - x0) * sh.s).toFixed(1), v = (z) => ((z - z0) * sh.s).toFixed(1);
    const shape = (c, st) => c.cyl ? `<circle cx="${u(c.cyl.x)}" cy="${v(c.cyl.z)}" r="${(c.cyl.r * sh.s).toFixed(1)}" ${st}/>`
      : c.obb ? `<rect x="${(-c.obb.hx * sh.s).toFixed(1)}" y="${(-c.obb.hz * sh.s).toFixed(1)}" width="${(c.obb.hx * 2 * sh.s).toFixed(1)}" height="${(c.obb.hz * 2 * sh.s).toFixed(1)}" transform="translate(${u(c.obb.cx)} ${v(c.obb.cz)}) rotate(${(-c.obb.a * 180 / Math.PI).toFixed(1)})" ${st}/>`
        : `<rect x="${u(c.a[0])}" y="${v(c.a[2])}" width="${((c.a[3] - c.a[0]) * sh.s).toFixed(1)}" height="${((c.a[5] - c.a[2]) * sh.s).toFixed(1)}" ${st}/>`;
    const furn = [], walls = [];
    for (const c of cols) {
      if (c.a[1] < sh.cut && c.a[4] > sh.cut && c.occ) walls.push(shape(c, 'fill="#3d3a36"'));
      else if (c.a[4] > sh.floor + 0.08 && c.a[4] < sh.floor + 2.5 && c.a[1] < sh.cut && c.a[1] > sh.floor - 1.2) furn.push(shape(c, 'fill="#ead9bd" stroke="#8a6a44" stroke-width="0.8"'));
    }
    const star = (x, z) => { const P = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5 : 11; P.push((+u(x) + Math.cos(a) * r).toFixed(1) + ',' + (+v(z) + Math.sin(a) * r).toFixed(1)); } return `<polygon points="${P.join(' ')}" fill="#2c7a34" stroke="#fff" stroke-width="1"/>`; };
    const T = (t, x, y, n, w = 400, an = 'middle') => `<text x="${x}" y="${y}" text-anchor="${an}" font-family="Helvetica, Arial, sans-serif" font-size="${n}" font-weight="${w}" fill="#1e2430" stroke="#fff" stroke-width="3" paint-order="stroke">${t}</text>`;
    const by = H + 34;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(0)}" height="${(H + 110).toFixed(0)}" viewBox="0 -50 ${W.toFixed(0)} ${(H + 110).toFixed(0)}">
<rect y="-50" width="100%" height="100%" fill="#fff"/><svg y="0" width="${W.toFixed(0)}" height="${H.toFixed(0)}"><rect width="100%" height="100%" fill="#f7f7f5"/>
<g>${furn.join('\n')}</g>\n<g>${walls.join('\n')}</g>\n<g>${trees.filter((t) => sh.file === 'grounds' ? t[1] < 1 : Math.abs(t[1] - sh.floor) < 0.5).map((t) => star(t[0], t[2])).join('')}</g>
<g>${sh.rooms.map(([t, x, z]) => T(t, u(X(x)), v(Z(z)), 14, 600)).join('\n')}</g></svg>
${T('Pika’s Castle · ' + sh.title, 14, -18, 22, 700, 'start')}
<path d="M14 ${by}h${5 * sh.s}M14 ${by - 5}v10M${14 + 5 * sh.s} ${by - 5}v10" stroke="#1e2430" stroke-width="2"/>${T('5 m', 14 + 5 * sh.s + 8, by + 5, 14, 400, 'start')}
${T('' + (sh.floor === 6.7 ? '★ Christmas tree, with Pika. ' : '') + sh.note, 14 + 5 * sh.s + 50, by + 5, 13, 400, 'start')}\n</svg>\n`;
    const f = path.join(OUT, 'pikas-castle-' + sh.file); fs.writeFileSync(f + '.svg', svg);
    await pg.goto('about:blank'); await pg.setViewportSize({ width: Math.round(W), height: Math.round(H + 110) }); await pg.setContent(`<body style="margin:0">${svg}</body>`); await pg.screenshot({ path: f + '.png' }); console.log(f);
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
