// Takes the intro's pictures of the four places from the real scenes: public/snapshots/*.jpg.
// Start `npm run dev`, then run `node tools/gen_snapshots.mjs [url] [place ...]`. Needs Playwright.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url = 'http://localhost:5173/', ...only] = process.argv.slice(2);
const dir = new URL('../public/snapshots/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true });
// where the camera stands, what it looks at, field of view
const VIEWS = {
  city: [[62, 46, 78], [0, 74, -52], 62],
  uni: [[8, 21, 212], [0, 29, 20], 40],
  volcano: [[-52, 38, 26], [2, 22, -13], 46],
  mountain: [[30, 62, 62], [2, 44, -32], 50],
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(Object.entries(VIEWS).filter(([id]) => !only.length || only.includes(id)).map(async ([id, [from, look, fov]]) => {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log(id, e.message));
  await page.goto(`${url}?quality=high`);
  await page.waitForFunction(() => window.__game?.overworld, null, { timeout: 180000 });
  await page.waitForSelector('#home:not(.hidden)');
  await page.evaluate((id) => { document.querySelector('#home').classList.add('hidden'); return window.__game.enterLevel(id); }, id);
  const jpg = await page.evaluate(({ from, look, fov }) => {
    const g = window.__game, l = g.mode, c = l.camera;
    g.paused = true;
    l.fergs.visible = false;
    for (const o of l.B.animated) o.userData.update?.(60, 1 / 60); // smoke has had time to rise
    const sky = l.sky.material.uniforms;
    sky.groundColor.value.copy(sky.horizon.value); // no dark band under the horizon
    c.clearViewOffset(); c.fov = fov; c.updateProjectionMatrix();
    c.position.set(...from); c.lookAt(...look);
    l.pipeline.setExposure((l.cfg.exposure ?? 1) * 1.6); // brighter than in play: it is seen small
    l.pipeline.render(0.016);
    return l.renderer.domElement.toDataURL('image/jpeg', 0.86);
  }, { from, look, fov });
  (await import('node:fs')).writeFileSync(`${dir}${id}.jpg`, Buffer.from(jpg.split(',')[1], 'base64'));
  console.log('saved', id);
  await page.close();
}));
await browser.close();
