// Dev helper: fallback checks and the 1200x630 link-preview image.
import { chromium } from 'playwright-core';
const base = process.argv[2] ?? 'http://localhost:5180/';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gl = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function probe(label, launchArgs, ctxOpts, url, shot) {
  const b = await chromium.launch({ channel: 'chrome', args: launchArgs });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, ...ctxOpts })).newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url);
  await wait(5000);
  const info = await p.evaluate(() => ({
    cls: document.documentElement.className,
    hash: location.hash,
    flashback: !document.getElementById('flashback').hidden,
    title: document.querySelector('.fb-title')?.textContent ?? null,
    classicVisible: getComputedStyle(document.getElementById('classic')).display !== 'none',
  }));
  console.log(label, JSON.stringify(info), errs.length ? 'ERRORS: ' + errs.join(' | ') : '');
  if (shot) await p.screenshot({ path: shot });
  await b.close();
}

await probe('no-webgl     ', ['--disable-webgl', '--disable-3d-apis'], {}, base, '.shots/11-nowebgl.png');
await probe('no-webgl+deep', ['--disable-webgl', '--disable-3d-apis'], {}, base + '#/memory/battery');
await probe('reduced      ', gl, { reducedMotion: 'reduce' }, base);
await probe('deep link    ', gl, {}, base + '#/memory/hydro', '.shots/12-deeplink.png');
await probe('bad id       ', gl, {}, base + '#/memory/nope');

// link-preview image
const b = await chromium.launch({ channel: 'chrome', args: gl });
const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
await p.goto(base);
await p.addStyleTag({ content: '.hud-readout,.hud-corner.tr,.hud-corner.bl,.enter,.hero-drag{display:none!important}' });
await wait(6000);
await p.screenshot({ path: 'public/og-image.png' });
await b.close();
console.log('og-image written');
