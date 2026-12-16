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
// Evidence screenshots: JPEG keeps the committed evidence small; animations are allowed to finish first.
const shot = async (pg, name, opts = {}) => {
  await pg.evaluate(() => Promise.race([Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 4000))]));
  await pg.screenshot({ path: new URL(`screenshots/${name}.jpg`, out).pathname, type: 'jpeg', quality: 80, ...opts });
};

const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'ignore', 'pipe'] });
let serverErr = '';
server.stderr.on('data', (d) => (serverErr += d));
const checks = [];
const check = (name, pass, detail = {}) => { checks.push({ name, pass: !!pass, ...detail }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}`, Object.keys(detail).length ? JSON.stringify(detail) : ''); };
const metrics = {};
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const artifactsData = JSON.parse(readFileSync(new URL('../src/data/artifacts.json', import.meta.url), 'utf8'));
const GL_NOISE = /GL Driver Message|GPU stall|WebGL-0x|swiftshader/i;

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(URL_)).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`preview server did not start. ${serverErr.split('\n').slice(0, 3).join(' ')}`);
}

async function axe(page, label) {
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }));
  const v = r.violations.map((x) => ({ id: x.id, impact: x.impact, help: x.help, targets: x.nodes.slice(0, 4).map((n) => n.target.join(' ')) }));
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

  await page.goto(URL_);
  await page.waitForSelector('.intro');
  check('intro shows with an immediately focused skip control', await page.evaluate(() => document.activeElement?.classList.contains('skip')));
  await page.waitForTimeout(2600);
  await page.screenshot({ path: new URL('screenshots/desktop-intro.jpg', out).pathname, type: 'jpeg', quality: 80 });
  const tSkip = Date.now();
  await page.keyboard.press('Enter');
  await page.waitForSelector('.intro', { state: 'detached' });
  check('intro is skippable with one keypress', true, { msToDismiss: Date.now() - tSkip });

  // Turntable preview: starts by itself, turns, and the pause control stops it (WCAG 2.2.2).
  // The home shows every exhibit as a card with its own turntable.
  const cards = page.locator('.collection .card');
  const first = cards.first();
  await first.locator('.turntable[data-mounted=ready]').waitFor({ timeout: 60000 });
  const cardCount = await cards.count();
  check('home shows every exhibit as a card with a turntable', cardCount === 5 && (await page.locator('.collection .card .turntable').count()) === cardCount, { cards: cardCount });
  const stageShot = () => first.locator('.turntable-stage').screenshot();
  const differs = async () => { const a = await stageShot(); await page.waitForTimeout(1200); return !a.equals(await stageShot()); };
  const toggle = first.locator('.turntable-toggle');
  const turning = (await toggle.getAttribute('aria-pressed')) === 'true' && (await differs());
  check('home turntable starts and turns', turning);
  await toggle.click();
  await page.waitForTimeout(300);
  const paused = (await toggle.getAttribute('aria-pressed')) === 'false' && !(await differs());
  check('turntable pause control stops the motion', paused);
  const homeRes = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => ({ name: r.name.split('/').pop(), kB: +(r.transferSize / 1024).toFixed(1) })));
  metrics.homeTransferKB = +homeRes.reduce((s, r) => s + r.kB, 0).toFixed(1);
  // Every card also shows a labelled picture: The Met's photograph where the exhibit has one, else the AI illustration.
  // Checked after the transfer metric: scrolling the cards mounts every turntable and loads every model.
  const cardPhotos = page.locator('.collection .card-photo');
  for (let i = 0; i < await cardPhotos.count(); i++) await cardPhotos.nth(i).scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.querySelectorAll('.collection .card-photo img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 30000 });
  const photoLabels = await cardPhotos.locator('figcaption').allTextContents();
  const museumCards = photoLabels.filter((t) => /^Museum photograph The Metropolitan Museum of Art.*not the one the model is measured from/.test(t)).length;
  const aiCards = photoLabels.filter((t) => /^AI-generated illustration/.test(t)).length;
  const withMuseum = artifactsData.filter((a) => a.museumPhoto).length;
  check('every home card shows a loaded, labelled picture: museum photograph where there is one, else AI illustration',
    (await cardPhotos.count()) === cardCount && museumCards === withMuseum && aiCards === cardCount - withMuseum, { museumCards, aiCards });
  await shot(page, 'desktop-home', { fullPage: true });
  await axe(page, 'home view');
  // Keyboard navigation of the timeline (focus starts on the open period after the intro)
  await page.focus('.timeline .open a');
  await page.keyboard.press('ArrowLeft');
  const focused = await page.evaluate(() => document.activeElement?.textContent?.replace(/\s+/g, ' ').trim());
  check('timeline arrow-key navigation moves focus', /Heian/.test(focused), { focused });
  await page.keyboard.press('Enter');
  await page.waitForSelector('.notice');
  check('planned period shows provisional notice', await page.isVisible('.badge'));
  await page.goto(`${URL_}#/period/kamakura`);
  await page.waitForSelector('.cards');
  await shot(page, 'desktop-period', { fullPage: true });
  await axe(page, 'Kamakura period view');

  // Exhibition: lazy load + model ready
  const tNav = Date.now();
  await page.click('.card');
  await page.waitForSelector('#viewer[data-state=ready]', { timeout: 60000 });
  metrics.exhibitReadyMs = Date.now() - tNav;
  check('new view starts at the top of the page', await page.evaluate(() => scrollY === 0));
  const res = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => ({ name: r.name.split('/').pop(), kB: +(r.transferSize / 1024).toFixed(1) })));
  metrics.transfer = res.filter((r) => /\.(js|css|glb|woff2?)$/.test(r.name));
  metrics.fontKB = +metrics.transfer.filter((r) => /woff/.test(r.name)).reduce((s, r) => s + r.kB, 0).toFixed(1);
  check('3D model loads (lazy three.js chunk + GLB)', metrics.transfer.some((r) => r.name.endsWith('.glb')) && metrics.transfer.some((r) => /^viewer-/.test(r.name)), { readyMs: metrics.exhibitReadyMs });

  // Frame rate while auto-rotating (render loop active)
  metrics.fpsSwiftShader = await page.evaluate(() => new Promise((resolve) => {
    let n = 0; const start = performance.now();
    const f = (t) => { n++; if (t - start < 3000) requestAnimationFrame(f); else resolve(+(n / ((t - start) / 1000)).toFixed(1)); };
    requestAnimationFrame(f);
  }));
  metrics.pixelRatioAfterAdaptation = await page.evaluate(() => document.getElementById('viewer').dataset.pixelRatio ?? 'unchanged');
  await shot(page, 'desktop-exhibit');

  // Annotation from the side panel focuses the model
  await page.click('[data-ann=hamon]');
  await page.waitForTimeout(1200);
  check('annotation button highlights its marker', await page.isVisible('.marker-pin.active .marker'));
  await shot(page, 'desktop-annotation');
  // Keyboard orbit
  await page.focus('#viewer');
  await page.keyboard.press('ArrowRight');
  check('viewer is keyboard-focusable', await page.evaluate(() => document.activeElement?.id === 'viewer'));
  await axe(page, 'exhibition view');
  // 360° turn: a live three.js render of the exhibit's own model, mounted only when the dialog opens.
  const turnIdle = (await page.evaluate(() => document.querySelectorAll('canvas').length)) === 1 && !(await page.getAttribute('#turn-dialog .turntable', 'data-mounted'));
  await page.click('[data-act=turn]');
  await page.locator('#turn-dialog[open] .turntable[data-mounted=ready]').waitFor({ timeout: 60000 });
  const turnShot = () => page.locator('#turn-dialog .turntable-stage').screenshot();
  const tA = await turnShot(); await page.waitForTimeout(1200); const tB = await turnShot();
  const turnSpins = (await page.getAttribute('#turn-dialog .turntable-toggle', 'aria-pressed')) === 'true' && !tA.equals(tB);
  const turnBox = await page.locator('#turn-dialog .turntable-stage').boundingBox();
  await page.click('#turn-dialog .turntable-toggle');
  await page.waitForTimeout(300);
  const tC = await turnShot(); await page.waitForTimeout(1200);
  const turnPauses = (await page.getAttribute('#turn-dialog .turntable-toggle', 'aria-pressed')) === 'false' && tC.equals(await turnShot());
  const turnDesc = await page.evaluate(() => document.getElementById('turn-dialog-desc')?.textContent.length ?? 0);
  await shot(page, 'desktop-turn-dialog');
  check('360° turn dialog: mounts on open, turns, pauses, 4:1, described',
    turnIdle && turnSpins && turnPauses && turnDesc > 80 && Math.abs(turnBox.width / turnBox.height - 4) < 0.05,
    { turnIdle, turnSpins, turnPauses, turnDesc, ratio: +(turnBox.width / turnBox.height).toFixed(3) });
  await axe(page, 'exhibition view with 360° turn dialog');
  await page.keyboard.press('Escape');

  // Every exhibition loads its model and shows its pictures, each labelled: The Met's photograph (linked to the
  // object record) where there is one, then the AI illustration.
  const addedOk = {};
  for (const a of artifactsData) {
    await page.goto(`${URL_}#/artifact/${a.id}`);
    await page.locator('#viewer[data-state=ready]').waitFor({ timeout: 60000 });
    const figs = page.locator('figure.photo');
    await figs.last().scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('figure.photo img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 30000 });
    const caps = await figs.locator('figcaption').allTextContents();
    const link = a.museumPhoto ? await figs.first().locator('figcaption a').getAttribute('href') : null;
    addedOk[a.id] = caps.length === (a.museumPhoto ? 2 : 1)
      && (!a.museumPhoto || (/^Museum photograph/.test(caps[0]) && link === a.museumPhoto.museum.url))
      && /^AI-generated illustration/.test(caps.at(-1));
  }
  check('every exhibition loads its model and shows its labelled pictures (museum photograph first where there is one)', Object.values(addedOk).every(Boolean), addedOk);
  await shot(page, 'desktop-exhibit-hinawaju', { fullPage: true });
  await axe(page, 'matchlock exhibition view (with museum photograph and AI illustration)');
  // D21: the photoreal turn is an extra clip, labelled AI-generated, that repeats; the yari has none (both drafts rejected).
  await page.goto(`${URL_}#/artifact/katana-muromachi`);
  await page.locator('#viewer[data-state=ready]').waitFor({ timeout: 60000 });
  await page.click('[data-act=clip][data-clip=cgi-turn]');
  const cg = page.locator('#clip-cgi-turn[open]');
  await cg.waitFor();
  const cgBadge = await cg.locator('.badge').textContent();
  const cgVideo = await cg.locator('video').evaluate(async (v) => {
    const playable = v.canPlayType('video/mp4; codecs="avc1.640028"') !== '';
    let advanced = null;
    if (playable && v.src) { v.muted = true; await v.play().catch(() => {}); const t0 = v.currentTime; await new Promise((r) => setTimeout(r, 1200)); advanced = v.currentTime > t0; }
    return { loop: v.loop, src: v.getAttribute('src') ?? '', playable, advanced };
  });
  const cgDesc = (await cg.locator('details p').textContent()).length;
  await axe(page, 'photoreal turn dialog');
  await page.keyboard.press('Escape');
  await page.goto(`${URL_}#/artifact/yari-edo`);
  await page.locator('#viewer[data-state=ready]').waitFor({ timeout: 60000 });
  const yariClips = await page.locator('[data-act=clip][data-clip=cgi-turn]').count();
  check('photoreal turn: labelled AI-generated, repeats, described; plays where the browser decodes H.264; none on the yari',
    /^AI-generated/.test(cgBadge) && cgVideo.loop && /katana-muromachi-cgi-turn\.mp4$/.test(cgVideo.src) && cgDesc > 200 && (!cgVideo.playable || cgVideo.advanced) && yariClips === 0,
    { badge: cgBadge, ...cgVideo, descriptionChars: cgDesc, yariClips });
  for (const id of ['muromachi', 'edo']) {
    await page.goto(`${URL_}#/period/${id}`);
    await page.locator('.turntable').first().scrollIntoViewIfNeeded(); // turntables mount near the viewport
    await page.locator('.turntable[data-mounted=ready]').first().waitFor({ timeout: 60000 });
    await axe(page, `${id} period view`);
  }

  // Disposal: leave and re-enter repeatedly. Locators are used here, not waitForSelector: an ElementHandle
  // pins its element (and the whole detached view) for the life of the CDP session, which reads as a leak.
  // Five warm-up cycles first, so one-time costs (three.js, shader compilation, caches) are not counted.
  const glWarnings = [];
  page.on('console', (m) => /Too many active WebGL contexts/.test(m.text()) && glWarnings.push(m.text()));
  const visit = async () => {
    await page.goto(`${URL_}#/period/kamakura`);
    await page.locator('.turntable').scrollIntoViewIfNeeded();
    await page.locator('.turntable[data-mounted=ready]').waitFor({ timeout: 60000 });
    await page.goto(`${URL_}#/artifact/tachi-kamakura`);
    await page.locator('#viewer[data-state=ready]').waitFor({ timeout: 60000 });
  };
  for (let i = 0; i < 5; i++) await visit();
  const heapBefore = await heapMB();
  for (let i = 0; i < 10; i++) await visit();
  const canvases = await page.evaluate(() => document.querySelectorAll('canvas').length);
  const heapAfter = await heapMB();
  await page.goto(`${URL_}#/period/kamakura`);
  await page.locator('.turntable').scrollIntoViewIfNeeded();
  await page.locator('.turntable[data-mounted=ready]').waitFor({ timeout: 60000 });
  const canvasesAfterLeave = await page.evaluate(() => document.querySelectorAll('canvas').length);
  metrics.heapMB = { afterWarmup: heapBefore, after10MoreCycles: heapAfter };
  check('viewers dispose on navigation (exhibit: 1 canvas; period: only its turntable)', canvases === 1 && canvasesAfterLeave === 1, { canvases, canvasesAfterLeave });
  check('JS heap settles across 10 period/exhibit cycles (< 1.5 MB growth)', heapAfter - heapBefore < 1.5, metrics.heapMB);
  check('WebGL contexts are released (no "too many contexts" warning)', glWarnings.length === 0, { warnings: glWarnings.length });

  check('no console errors (desktop)', errors.length === 0, { errors });
  await browser.close();

  // ---------- Reduced motion ----------
  const b2 = await chromium.launch({ args: GL_ARGS });
  const rm = await (await b2.newContext({ reducedMotion: 'reduce' })).newPage();
  await rm.addInitScript(() => sessionStorage.setItem('buki-intro-seen', '1'));
  await rm.goto(`${URL_}#/artifact/tachi-kamakura`);
  await rm.waitForSelector('#viewer[data-state=ready]', { timeout: 60000 });
  check('reduced motion: auto-rotate off by default', (await rm.getAttribute('[data-act=rotate]', 'aria-pressed')) === 'false');
  // 360° dialog under reduced motion: opened, closed and reopened before Rotate, the toggle must still
  // start and pause it (a duplicate click handler would flip it twice per click).
  await rm.click('[data-act=turn]'); await rm.keyboard.press('Escape'); // opened twice: a duplicate handler would cancel the toggle out
  await rm.click('[data-act=turn]');
  await rm.click('#turn-dialog .turntable-toggle');
  await rm.locator('#turn-dialog .turntable[data-mounted=ready]').waitFor({ timeout: 60000 });
  const rmShot = () => rm.locator('#turn-dialog .turntable-stage').screenshot();
  const rmA = await rmShot(); await rm.waitForTimeout(1200);
  const rmTurns = (await rm.getAttribute('#turn-dialog .turntable-toggle', 'aria-pressed')) === 'true' && !rmA.equals(await rmShot());
  await rm.click('#turn-dialog .turntable-toggle');
  await rm.waitForTimeout(300);
  const rmB = await rmShot(); await rm.waitForTimeout(1200);
  const rmPauses = (await rm.getAttribute('#turn-dialog .turntable-toggle', 'aria-pressed')) === 'false' && rmB.equals(await rmShot());
  check('reduced motion: reopened 360° dialog starts on Rotate and pauses on a second press', rmTurns && rmPauses, { rmTurns, rmPauses });
  // Home under reduced motion: the turntable neither loads nor turns until the visitor asks.
  const rh = await (await b2.newContext({ reducedMotion: 'reduce' })).newPage();
  await rh.addInitScript(() => sessionStorage.setItem('buki-intro-seen', '1'));
  await rh.goto(URL_);
  await rh.waitForSelector('.turntable-toggle:not([hidden])');
  await rh.waitForTimeout(1500);
  const idle = await rh.evaluate(() => !document.querySelector('.turntable[data-mounted]') && !performance.getEntriesByType('resource').some((r) => /viewer-|\.glb$/.test(r.name)));
  await rh.click('.turntable-toggle');
  await rh.waitForSelector('.turntable[data-mounted=ready]', { timeout: 60000 });
  const onDemand = (await rh.getAttribute('.turntable-toggle', 'aria-pressed')) === 'true';
  check('reduced motion: turntable loads nothing until Rotate is pressed, then turns', idle && onDemand, { idle, onDemand });
  await b2.close();

  // ---------- No WebGL: full educational content remains ----------
  const b3 = await chromium.launch({ args: ['--disable-webgl', '--disable-3d-apis'] });
  const nw = await b3.newPage();
  const nwErrors = trackErrors(nw);
  await nw.addInitScript(() => sessionStorage.setItem('buki-intro-seen', '1'));
  await nw.goto(`${URL_}#/artifact/tachi-kamakura`);
  await nw.waitForSelector('#viewer[data-state=fallback]', { timeout: 20000 });
  const annCount = await nw.locator('.ann').count();
  await nw.click('.ann >> nth=7');
  const lastVisible = await nw.isVisible('.ann-text >> nth=7');
  check('no WebGL: text fallback shown and all annotations still readable', annCount === 8 && lastVisible, { annotations: annCount, lastTextOpens: lastVisible });
  await shot(nw, 'no-webgl');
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
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check('mobile: model ready and no horizontal page overflow', !overflow);
  await shot(mp, 'mobile-exhibit', { fullPage: true, scale: 'css' });
  await axe(mp, 'mobile exhibition view');
  await mp.goto(URL_);
  // Card turntables mount lazily (200px margin); on a phone the first one sits below the fold, so scroll to it as a reader would.
  await mp.locator('.collection .card .turntable').first().scrollIntoViewIfNeeded();
  await mp.locator('.turntable[data-mounted=ready]').first().waitFor({ timeout: 60000 });
  const homeOverflow = await mp.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check('mobile home: turntable ready and no horizontal page overflow', !homeOverflow);
  await shot(mp, 'mobile-home', { fullPage: true, scale: 'css' });
  await axe(mp, 'mobile home view');
  // Smallest common phone width: no exhibit may scroll sideways, and no annotation or toolbar label may be clipped.
  const sctx = await b4.newContext({ ...devices['iPhone SE'], viewport: { width: 320, height: 568 } });
  const sp = await sctx.newPage();
  await sp.addInitScript(() => sessionStorage.setItem('buki-intro-seen', '1'));
  const narrow = {};
  for (const a of artifactsData) {
    await sp.goto(`${URL_}#/artifact/${a.id}`);
    await sp.waitForSelector('#viewer[data-state=ready]', { timeout: 60000 });
    narrow[a.id] = await sp.evaluate(() => ({
      overflowPx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      clippedLabels: [...document.querySelectorAll('.ann > span, .toolbar .tool span')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
    }));
  }
  check('320px: no exhibition scrolls sideways or clips an annotation or toolbar label', Object.values(narrow).every((r) => r.overflowPx <= 1 && !r.clippedLabels.length), narrow);
  await sctx.close();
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
