// Writes the pictures that hang in the gilt frames of Pika's Castle, public/paintings/*.jpg, as the game first
// painted them, their list in
// public/paintings/README.md and a sheet that shows which is which, floorplans/pikas-castle-paintings.jpg.
// Start `npm run dev`, then run `node tools/gen_paintings.mjs [url] [--force]`. Needs Playwright.
// Pictures that are already there are kept (they may be somebody's own); --force paints them all again.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), force = args.includes('--force'), url = args.find((a) => a !== '--force') || 'http://localhost:5173/';
const root = new URL('../', import.meta.url).pathname, dir = root + 'public/paintings/';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 64, height: 48 } });
page.on('pageerror', (e) => console.log(e.message));
await page.goto(`${url}?quality=low`);
await page.waitForFunction(() => window.__game?.overworld, null, { timeout: 180000 });
await page.waitForSelector('#overlay-buttons button');
await page.evaluate(() => { document.querySelector('#overlay').classList.add('hidden'); return window.__game.enterLevel('mountain', true); });
const list = await page.evaluate(async () => {
  window.__game.paused = true;
  const PAINTINGS = window.__game.mode.def._castle.paintings, { oil } = await import('/src/levels/balintore/art.js');
  return PAINTINGS.map(({ id, w, h, s }) => {
    const k = 1024 / Math.max(w, h), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(oil(s, 3), 0, 0, c.width, c.height);
    return { id, w, h, px: [c.width, c.height], jpg: c.toDataURL('image/jpeg', 0.88).split(',')[1] };
  });
});
if (!list.length) throw new Error('no paintings found');
let wrote = 0;
for (const p of list) { const f = `${dir}${p.id}.jpg`; if (force || !existsSync(f)) { writeFileSync(f, Buffer.from(p.jpg, 'base64')); wrote++; } }
const cells = list.map((p) => `<figure><div><img src="data:image/jpeg;base64,${readFileSync(`${dir}${p.id}.jpg`).toString('base64')}" style="aspect-ratio:${p.w}/${p.h};${p.w > p.h ? 'width:200px' : 'height:200px'}"></div><b>${p.id}</b><br>${p.w} × ${p.h} m</figure>`).join('');
const sheet = await browser.newPage({ viewport: { width: 1560, height: 900 } });
await sheet.setContent(`<style>body{margin:24px;font:13px Helvetica,Arial,sans-serif;background:#f3efe6;color:#1e2430}main{display:grid;grid-template-columns:repeat(7,1fr);gap:18px 8px}figure{margin:0;text-align:center}figure div{height:206px;display:flex;align-items:center;justify-content:center;margin-bottom:6px}img{object-fit:cover;border:3px solid #a57c34}</style><h1>The paintings in Pika's Castle</h1><main>${cells}</main>`);
await sheet.screenshot({ path: root + 'floorplans/pikas-castle-paintings.jpg', type: 'jpeg', quality: 85, fullPage: true });
writeFileSync(dir + 'README.md', `# The paintings in Pika's Castle

Each \`.jpg\` here hangs in one gilt frame in the castle. To hang your own picture, replace the file and keep its name.
See \`floorplans/pikas-castle-paintings.jpg\` for what each one looked like to begin with.

- Any size and shape works: the picture is trimmed equally on both sides to fill its frame. Use the proportions below to
  avoid any trimming. Nothing is gained above 1024 px on the long side.
- The name must stay the same, including \`.jpg\`.
- If a file is missing, the game paints its original scene there instead.
- \`node tools/gen_paintings.mjs\` (with \`npm run dev\` running) paints the originals of any missing files again.

| File | Frame (m) | Best size (px) |
| --- | --- | --- |
${list.map((p) => `| \`${p.id}.jpg\` | ${p.w} × ${p.h} | ${p.px.join(' × ')} |`).join('\n')}
`);
console.log(`${list.length} paintings, ${wrote} written`);
await browser.close();
