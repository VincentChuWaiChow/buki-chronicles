// Renders a transparent side-view still of each exhibit's schematic GLB from the project's own viewer.
// The stills are the turntable posters and fallbacks on exhibit cards.
// Usage: npm run build && node scripts/render-stills.mjs [artifact-id ...]   (needs ImageMagick for trimming)
// Output: public/<model.still> for each artifact, and model.stillSize in src/data/artifacts.json.
// Provenance is recorded in src/data/assets.json.
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4175;
const dataPath = new URL('../src/data/artifacts.json', import.meta.url);
const artifacts = JSON.parse(readFileSync(dataPath, 'utf8'));
const only = process.argv.slice(2);
const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });

try {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const a of artifacts.filter((x) => x.model.still && (!only.length || only.includes(x.id)))) {
    const out = new URL(`../public/${a.model.still}`, import.meta.url).pathname;
    const page = await browser.newPage({ viewport: { width: 1400, height: 1100 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    await page.addInitScript(() => sessionStorage.setItem('buki-intro-seen', '1'));
    await page.goto(`http://localhost:${PORT}/#/artifact/${a.id}`);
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
    await page.close();
    execFileSync('convert', [out, '-trim', '+repage', '-resize', '1600x>', '-strip', out]);
    const [width, height] = execFileSync('identify', ['-format', '%w %h', out]).toString().split(' ').map(Number);
    a.model.stillSize = { width, height };
    console.log(`${a.id}: ${a.model.still} ${width}x${height}`);
  }
  await browser.close();
  writeFileSync(dataPath, JSON.stringify(artifacts, null, 2) + '\n');
} finally {
  server.kill();
}
