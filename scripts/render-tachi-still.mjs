// Renders a transparent side-view still of the schematic GLB from the project's own viewer, for exhibit cards.
// Usage: npm run build && node scripts/render-tachi-still.mjs   (needs ImageMagick `convert` for trimming)
// Output: public/media/tachi-kamakura-schematic-still.png. Provenance is recorded in src/data/assets.json.
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4175;
const out = new URL('../public/media/tachi-kamakura-schematic-still.png', import.meta.url).pathname;
const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });

try {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1100 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await page.addInitScript(() => sessionStorage.setItem('buki-intro-seen', '1'));
  await page.goto(`http://localhost:${PORT}/#/artifact/tachi-kamakura`);
  await page.addStyleTag({
    content: `*{background:transparent!important;border-color:transparent!important}
      .site-header,.site-footer,.timeline,.rail,.info,.toolbar,.provenance,.crumbs,.marker,.viewer-status{display:none!important}
      .exhibit-grid{display:block!important}.stage{position:static!important}.viewer{height:1000px!important}`,
  });
  await page.waitForSelector('#viewer[data-state=ready]', { timeout: 60000 });
  await page.focus('#viewer');
  for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowDown']) await page.keyboard.press(k); // near side-on view
  await page.waitForTimeout(500);
  await page.locator('#viewer').screenshot({ path: out, omitBackground: true });
  await browser.close();
  execFileSync('convert', [out, '-trim', '+repage', '-resize', '1600x>', '-strip', out]);
  console.log('wrote', out, execFileSync('identify', [out]).toString().trim());
} finally {
  server.kill();
}
