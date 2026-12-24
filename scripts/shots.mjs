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
  await p.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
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
if (run('recall')) {
  // frames through a recall: arc flight, the rush into the soma, the iris, settled
  const p = await page(1440, 900);
  await p.goto(base + '#/mind', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await wait(5000);
  await p.screenshot({ path: `${out}/11-mind.png` });
  await p.evaluate(() => (location.hash = '#/memory/battery'));
  for (const [ms, name] of [[900, 'a-arc'], [1100, 'b-rush'], [350, 'c-iris'], [700, 'd-open'], [2500, 'e-settled']]) {
    await wait(ms);
    await p.screenshot({ path: `${out}/12-recall-${name}.png` });
  }
  await p.click('.fb-photo[data-shot="0"]');
  await wait(900);
  await p.screenshot({ path: `${out}/13-lightbox.png` });
  await p.keyboard.press('Escape');
  await wait(400);
  await p.screenshot({ path: `${out}/14-lightbox-closed.png` });
  await p.keyboard.press('Escape');
  await wait(3500);
  await p.screenshot({ path: `${out}/15-woke.png` });
}
if (run('drag')) {
  const p = await page(1440, 900);
  await p.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await wait(3000);
  await p.mouse.move(720, 400);
  await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(720 + i * 22, 400 + i * 9);
  await p.mouse.up();
  await wait(250);
  await p.screenshot({ path: `${out}/16-drag.png` });
  console.log('hash after drag:', await p.evaluate(() => location.hash));
}
if (run('classic')) {
  const p = await page(1280, 900);
  await p.goto(base + '#/classic');
  await wait(1200);
  // scroll through once so the entrance animations run
  const h = await p.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 500) {
    await p.evaluate((y) => window.scrollTo(0, y), y);
    await wait(120);
  }
  await wait(1000);
  await p.evaluate(() => window.scrollTo(0, 0));
  await wait(300);
  for (const id of ['c-top', 'c-experience', 'c-projects', 'c-kidney', 'c-education', 'c-skills', 'c-drive', 'c-contact']) {
    await p.evaluate((id) => document.getElementById(id).scrollIntoView({ block: 'start' }), id);
    await wait(1300);
    await p.screenshot({ path: `${out}/07-classic-${id}.png` });
  }
}
if (run('mobile')) {
  const p = await page(390, 844, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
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
