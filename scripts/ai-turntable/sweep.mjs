import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2]; const step = Number(process.argv[3] ?? 3);
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto('http://127.0.0.1:8765/scripts/ai-turntable/render.html');
await p.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
for (let d = 0; d < 360; d += step) {
  const url = await p.evaluate(d => window.shot(d), d);
  fs.writeFileSync(`${out}/y${String(d).padStart(3,'0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
