// Dev helper: screenshots of every state, using the locally installed Chrome.
// usage: node scripts/shots.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://localhost:5179/';
const out = process.argv[3] ?? '.shots';
const only = process.argv[4];
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

async function page(w, h, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...opts });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text()); });
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  return p;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (name) => !only || only.split(',').includes(name);

if (run('desktop')) {
  const p = await page(1440, 900);
  await p.goto(base);
  await wait(3500);
  await p.screenshot({ path: `${out}/01-landing.png` });
  await p.click('#enter-btn');
  await wait(1100);
  await p.screenshot({ path: `${out}/02-dive.png` });
  await wait(4500);
  await p.screenshot({ path: `${out}/03-mind.png` });
  await p.evaluate(() => (location.hash = '#/memory/nms'));
  await wait(4500);
  await p.screenshot({ path: `${out}/04-fb-nms.png` });
  for (const id of (process.env.MEMS ?? 'battery').split(',')) {
    await p.evaluate((id) => (location.hash = '#/memory/' + id), id);
    await wait(4500);
    await p.screenshot({ path: `${out}/05-fb-${id}.png` });
  }
  await p.evaluate(() => (location.hash = '#/mind'));
  await wait(3000);
  await p.screenshot({ path: `${out}/06-back-in-mind.png` });
}
if (run('classic')) {
  const p = await page(1280, 900);
  await p.goto(base + '#/classic');
  await wait(1200);
  await p.screenshot({ path: `${out}/07-classic.png`, fullPage: true });
}
if (run('mobile')) {
  const p = await page(390, 844, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(base);
  await wait(3500);
  await p.screenshot({ path: `${out}/08-mobile-landing.png` });
  await p.evaluate(() => (location.hash = '#/mind'));
  await wait(5500);
  await p.screenshot({ path: `${out}/09-mobile-mind.png` });
  await p.evaluate(() => (location.hash = '#/memory/battery'));
  await wait(4500);
  await p.screenshot({ path: `${out}/10-mobile-fb.png` });
}
await browser.close();
