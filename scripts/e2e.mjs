// End-to-end evidence run: builds nothing, serves dist/ with `vite preview`, drives Chromium with Playwright,
// and writes evidence/e2e-report.json plus screenshots. Exit code 1 if any check fails.
// Requires a prior `npm run build` and a Playwright install that can launch Chromium.
//
// Caveat recorded in the report: headless Chromium renders WebGL with SwiftShader (CPU). Frame rates here are a
// floor on a software rasteriser, NOT representative of real desktop or mobile GPUs.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const PORT = 4174;
const URL_ = `http://localhost:${PORT}/`;
const out = new URL('../evidence/', import.meta.url);
mkdirSync(new URL('screenshots/', out), { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const checks = [];
const check = (name, pass, detail = {}) => { checks.push({ name, pass: !!pass, ...detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`, Object.keys(detail).length ? JSON.stringify(detail) : ''); };
const metrics = {};
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const GL_NOISE = /GL Driver Message|GPU stall|WebGL-0x|swiftshader/i;

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(URL_)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('preview server did not start');
}

async function axe(page, label) {
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
  const v = r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help }));
  check(`axe WCAG 2.x A/AA: ${label}`, v.length === 0, { violations: v, passes: r.passes.length, incomplete: r.incomplete.length });
}

function trackErrors(page) {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && !GL_NOISE.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const GL_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

try {
  await waitForServer();

  // ---------- Desktop ----------
  const browser = await chromium.launch({ args: GL_ARGS });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = trackErrors(page);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const heapMB = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics: m } = await cdp.send('Performance.getMetrics');
    return +(m.find((x) => x.name === 'JSHeapUsedSize').value / 1048576).toFixed(1);
  };

  const t0 = Date.now();
  await page.goto(URL_);
  await page.waitForSelector('.intro');
  check('intro shows with an immediately focused skip control', await page.evaluate(() => document.activeElement?.classList.contains('skip')));
  await page.screenshot({ path: new URL('screenshots/desktop-intro.png', out).pathname });
  await page.keyboard.press('Enter');
  await page.waitForSelector('.intro', { state: 'detached' });
  check('intro is skippable with one keypress', true, { msFromLoad: Date.now() - t0 });

  // Keyboard navigation of the timeline
  await page.focus('.timeline a[aria-current]');
  await page.keyboard.press('ArrowLeft');
  const focused = await page.evaluate(() => document.activeElement?.textContent?.replace(/\s+/g, ' ').trim());
  check('timeline arrow-key navigation moves focus', /Heian/.test(focused), { focused });
  await page.keyboard.press('Enter');
  await page.waitForSelector('.notice');
  check('planned period shows provisional notice', await page.isVisible('.badge'));
  await page.goto(`${URL_}#/period/kamakura`);
  await page.waitForSelector('.cards');
  await page.screenshot({ path: new URL('screenshots/desktop-period.png', out).pathname, fullPage: true });
  await axe(page, 'Kamakura period view');

  // Exhibition: lazy load + model ready
  const heapBefore = await heapMB();
  const tNav = Date.now();
  await page.click('.card');
  await page.waitForSelector('#viewer[data-state=ready]', { timeout: 60000 });
  metrics.exhibitReadyMs = Date.now() - tNav;
  const res = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => ({ name: r.name.split('/').pop(), kB: +(r.transferSize / 1024).toFixed(1) })));
  metrics.transfer = res.filter((r) => /\.(js|css|glb)$/.test(r.name));
  check('3D model loads (lazy three.js chunk + GLB)', metrics.transfer.some((r) => r.name.endsWith('.glb')) && metrics.transfer.some((r) => /^viewer-/.test(r.name)), { readyMs: metrics.exhibitReadyMs });

  // Frame rate while auto-rotating (render loop active)
  metrics.fpsSwiftShader = await page.evaluate(() => new Promise((resolve) => {
    let n = 0; const start = performance.now();
    const f = (t) => { n++; if (t - start < 3000) requestAnimationFrame(f); else resolve(+(n / ((t - start) / 1000)).toFixed(1)); };
    requestAnimationFrame(f);
  }));
  metrics.pixelRatioAfterAdaptation = await page.evaluate(() => document.getElementById('viewer').dataset.pixelRatio ?? 'unchanged');
  await page.screenshot({ path: new URL('screenshots/desktop-exhibit.png', out).pathname });

  // Annotation from the side panel focuses the model
  await page.click('[data-ann=hamon]');
  await page.waitForTimeout(1200);
  check('annotation button highlights its marker', await page.isVisible('.marker.active'));
  await page.screenshot({ path: new URL('screenshots/desktop-annotation.png', out).pathname });
  // Keyboard orbit
  await page.focus('#viewer');
  await page.keyboard.press('ArrowRight');
  check('viewer is keyboard-focusable', await page.evaluate(() => document.activeElement?.id === 'viewer'));
  await axe(page, 'exhibition view');

  // Disposal: leave and re-enter repeatedly; canvases must not accumulate and heap must settle
  for (let i = 0; i < 5; i++) {
    await page.goto(`${URL_}#/period/kamakura`);
    await page.waitForSelector('.cards');
    await page.goto(`${URL_}#/artifact/tachi-kamakura`);
    await page.waitForSelector('#viewer[data-state=ready]', { timeout: 60000 });
  }
  const canvases = await page.evaluate(() => document.querySelectorAll('canvas').length);
  await page.goto(`${URL_}#/period/kamakura`);
  await page.waitForSelector('.cards');
  const canvasesAfterLeave = await page.evaluate(() => document.querySelectorAll('canvas').length);
  const heapAfter = await heapMB();
  metrics.heapMB = { periodViewBefore: heapBefore, periodViewAfter5Cycles: heapAfter };
  check('viewer disposes on navigation (one canvas while open, none after leaving)', canvases === 1 && canvasesAfterLeave === 0, { canvases, canvasesAfterLeave });
  check('JS heap does not grow across 5 open/close cycles (< 5 MB)', heapAfter - heapBefore < 5, metrics.heapMB);

  check('no console errors (desktop)', errors.length === 0, { errors });
  await browser.close();

  // ---------- Reduced motion ----------
  const b2 = await chromium.launch({ args: GL_ARGS });
  const rm = await (await b2.newContext({ reducedMotion: 'reduce' })).newPage();
  await rm.addInitScript(() => sessionStorage.setItem('buki-intro-seen', '1'));
  await rm.goto(`${URL_}#/artifact/tachi-kamakura`);
  await rm.waitForSelector('#viewer[data-state=ready]', { timeout: 60000 });
  check('reduced motion: auto-rotate off by default', (await rm.getAttribute('[data-act=rotate]', 'aria-pressed')) === 'false');
  await b2.close();

  // ---------- No WebGL: full educational content remains ----------
  const b3 = await chromium.launch({ args: ['--disable-webgl', '--disable-3d-apis'] });
  const nw = await b3.newPage();
  const nwErrors = trackErrors(nw);
  await nw.addInitScript(() => sessionStorage.setItem('buki-intro-seen', '1'));
  await nw.goto(`${URL_}#/artifact/tachi-kamakura`);
  await nw.waitForSelector('#viewer[data-state=fallback]', { timeout: 20000 });
  const annCount = await nw.locator('.annotations li').count();
  check('no WebGL: text fallback shown and all annotations still readable', annCount === 8, { annotations: annCount });
  await nw.screenshot({ path: new URL('screenshots/no-webgl.png', out).pathname });
  check('no console errors (no WebGL)', nwErrors.length === 0, { errors: nwErrors });
  await b3.close();

  // ---------- Mobile ----------
  const b4 = await chromium.launch({ args: GL_ARGS });
  const mctx = await b4.newContext({ ...devices['iPhone 13'] });
  const mp = await mctx.newPage();
  const mErrors = trackErrors(mp);
  await mp.addInitScript(() => sessionStorage.setItem('buki-intro-seen', '1'));
  await mp.goto(`${URL_}#/artifact/tachi-kamakura`);
  await mp.waitForSelector('#viewer[data-state=ready]', { timeout: 60000 });
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  check('mobile: model ready and no horizontal page overflow', !overflow);
  await mp.screenshot({ path: new URL('screenshots/mobile-exhibit.png', out).pathname });
  check('no console errors (mobile)', mErrors.length === 0, { errors: mErrors });
  await b4.close();
} catch (e) {
  check('e2e run completed', false, { error: String(e) });
} finally {
  server.kill();
}

const report = {
  date: new Date().toISOString(),
  environment: 'headless Chromium (Playwright) with SwiftShader software WebGL; not representative of real GPU performance',
  metrics,
  checks,
  passed: checks.filter((c) => c.pass).length,
  failed: checks.filter((c) => !c.pass).length,
};
writeFileSync(new URL('e2e-report.json', out), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${report.passed} passed, ${report.failed} failed. Metrics:`, JSON.stringify(metrics));
process.exit(report.failed ? 1 : 0);
