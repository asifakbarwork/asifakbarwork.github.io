import { byId, memories, regions, type Memory, type Metric } from '../data/memories';
import { chart } from './charts';
import { lightbox, thumb } from './lightbox';
import { rng } from '../scene/noise';

/**
 * The backdrop of a memory: a glowing timeline that runs across the screen and branches,
 * with light travelling along every thread. Seeded per memory, so each recall branches
 * its own way.
 */
function threads(seed: number): string {
  const r = rng(seed);
  const W = 1600;
  const pathOf = (pts: [number, number][]) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L');
  const thread = (pts: [number, number][], cls: string, d: number, t: number) => {
    const dd = pathOf(pts);
    return `<g class="${cls}"><path class="glow" d="${dd}"/><path class="core" pathLength="1" d="${dd}" style="--d:${d.toFixed(2)}s"/>
      <path class="spark" pathLength="1" d="${dd}" style="--d:${(d + 1.5 + r() * 2).toFixed(2)}s;--t:${t.toFixed(1)}s"/></g>`;
  };
  let out = '';
  // two trunks: a bright one low across the frame and a fainter one high
  const trunks = [
    { base: 690 + r() * 60, amp: 34, d: 0.2 },
    { base: 170 + r() * 50, amp: 22, d: 0.9 },
  ];
  trunks.forEach((tr, ti) => {
    const ph = r() * 6.28;
    const ph2 = r() * 6.28;
    const y = (x: number) => tr.base + tr.amp * Math.sin(x / 430 + ph) + tr.amp * 0.4 * Math.sin(x / 160 + ph2);
    const pts: [number, number][] = [];
    for (let x = -80; x <= W + 80; x += 24) pts.push([x, y(x)]);
    out += thread(pts, ti === 0 ? 'trunk' : 'trunk branch', tr.d, 9 + r() * 4);
    // branches split away from the trunk and curve off the screen
    const n = ti === 0 ? 6 : 3;
    for (let b = 0; b < n; b++) {
      const x0 = 120 + (b + r() * 0.8) * ((W - 240) / n);
      const y0 = y(x0);
      const dir = (ti === 0 ? (r() < 0.65 ? -1 : 1) : 1) * (0.6 + r() * 0.8);
      const len = 380 + r() * 700;
      const bp: [number, number][] = [];
      for (let k = 0; k <= 30; k++) {
        const u = k / 30;
        const x = x0 + len * u;
        // leaves the trunk tangentially, then bends away
        bp.push([x, y(x) + dir * 260 * u * u * (1 + 0.3 * Math.sin(u * 3 + b))]);
      }
      const d = tr.d + 0.8 + b * 0.25;
      out += thread(bp, 'branch', d, 6 + r() * 5);
      out += `<circle class="knot" cx="${x0.toFixed(1)}" cy="${y0.toFixed(1)}" r="2.6" style="--d:${(d + 0.2).toFixed(2)}s"/>`;
      // now and then a branch splits again
      if (r() < 0.45) {
        const s0 = bp[12];
        const sub: [number, number][] = [];
        const sd = -Math.sign(dir) * (0.5 + r() * 0.6);
        for (let k = 0; k <= 20; k++) {
          const u = k / 20;
          sub.push([s0[0] + 420 * u, s0[1] + sd * 180 * u * u]);
        }
        out += thread(sub, 'branch', d + 0.6, 5 + r() * 4);
      }
    }
  });
  return `<svg class="fb-threads" viewBox="0 0 ${W} 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g class="drift">${out}</g></svg>`;
}

const timecode = (ms: number) => {
  const f = Math.floor((ms / 1000) * 24) % 24;
  const sec = Math.floor(ms / 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(sec / 3600))}:${p(Math.floor(sec / 60) % 60)}:${p(sec % 60)}:${p(f)}`;
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmt = (v: number, m: Metric) =>
  (m.prefix ?? '') + v.toLocaleString('en-US', { minimumFractionDigits: m.decimals ?? 0, maximumFractionDigits: m.decimals ?? 0 }) + (m.suffix ?? '');

const STEPS = ['The question', 'What I did', 'What came out'];

export class Flashback {
  current: Memory | null = null;
  chapter = 0;
  onJump?: (id: string) => void;
  onWake?: () => void;
  private raf = 0;
  private tc = 0;
  private backdrop: HTMLElement;

  constructor(private el: HTMLElement, private inner: HTMLElement) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'fb-backdrop';
    el.insertBefore(this.backdrop, inner);
    inner.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const step = t.closest<HTMLElement>('[data-step]');
      if (step) return this.setChapter(Number(step.dataset.step));
      if (t.closest('[data-next]')) return this.next();
      if (t.closest('[data-prev]')) return this.prev();
      const jump = t.closest<HTMLElement>('[data-jump]');
      if (jump) return this.onJump?.(jump.dataset.jump!);
      if (t.closest('[data-wake]')) return this.onWake?.();
      const shot = t.closest<HTMLElement>('[data-shot]');
      if (shot && this.current) {
        const items = (this.current.gallery ?? []).filter((g) => g.src).map((g) => ({ src: g.src!, caption: g.caption, kind: g.kind }));
        lightbox().open(items, Number(shot.dataset.shot), shot);
      }
    });
  }

  get isOpen() {
    return !!this.current;
  }

  /**
   * Shows a memory. `origin` is where on screen the iris opens from (the neuron), in
   * CSS pixels; the centre of the screen by default.
   */
  open(m: Memory, origin?: { x: number; y: number }) {
    this.current = m;
    this.setOrigin(origin);
    const n = memories.indexOf(m) + 1;
    const region = regions.find((r) => r.id === m.region)!;
    const meta = [m.role, m.org].filter(Boolean).map((s) => esc(s!)).join(' · ');
    const related = (m.related ?? []).map((id) => byId.get(id)).filter(Boolean) as Memory[];
    const shots = m.gallery ?? [];
    let k = 0;
    const screens = shots.some((g) => g.kind === 'screen');
    const gallery = shots.length
      ? `<div class="fb-gallery${screens ? ' screens' : ''}" data-n="${shots.length}">${shots
          .map((g) =>
            g.src
              ? `<button type="button" class="fb-photo ${g.kind ?? 'photo'}" data-shot="${k++}" aria-label="Open image: ${esc(g.caption)}">
                  ${g.kind === 'screen' ? '<span class="fb-chrome" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}
                  <img src="${thumb(g.src)}" alt="" decoding="async"/>
                  <span class="fb-cap">${esc(g.caption)}</span>
                </button>`
              : `<figure class="fb-photo empty"><span>${esc(g.caption)}</span><figcaption>to be added</figcaption></figure>`,
          )
          .join('')}</div>${m.galleryNote ? `<p class="fb-gnote">${esc(m.galleryNote)}</p>` : ''}`
      : '';

    this.inner.innerHTML = `
      <header class="fb-top">
        <div class="fb-stamp"><span class="rec" aria-hidden="true"></span>Recalling engram ${String(n).padStart(2, '0')}/${memories.length} · ${esc(region.cortex)}</div>
        <div class="fb-date">${esc(m.dates)}</div>
      </header>
      <div class="fb-grid">
        <div class="fb-story">
          ${meta ? `<p class="fb-org">${meta}</p>` : ''}
          <h2 class="fb-title">${esc(m.title)}</h2>
          ${m.award ? `<p class="fb-award"><span aria-hidden="true">★</span> ${esc(m.award)}</p>` : ''}
          ${m.ongoing ? `<p class="fb-forming"><i></i>This memory is still forming</p>` : ''}
          <p class="fb-summary">${esc(m.summary)}</p>
          <ol class="fb-steps">${STEPS.map(
            (s, i) => `<li><button type="button" data-step="${i}"><span>0${i + 1}</span>${s}</button></li>`,
          ).join('')}</ol>
          <div class="fb-chapters">
            <div class="fb-ch" data-ch="0"><p class="fb-q">${esc(m.question)}</p></div>
            <div class="fb-ch" data-ch="1"><ul>${m.did.map((d, i) => `<li style="--i:${i}">${esc(d)}</li>`).join('')}</ul></div>
            <div class="fb-ch" data-ch="2"><ul>${m.outcome.map((d, i) => `<li style="--i:${i}">${esc(d)}</li>`).join('')}</ul></div>
          </div>
          <div class="fb-chnav">
            <button type="button" class="fb-btn ghost" data-prev aria-label="Previous chapter">←</button>
            <span class="fb-progress" aria-hidden="true"><i></i></span>
            <button type="button" class="fb-btn" data-next>Next <span aria-hidden="true">→</span></button>
          </div>
        </div>
        <div class="fb-visual">
          ${gallery ? `<div class="fb-media">${gallery}</div>` : ''}
          <figure class="fb-figure">${chart(m.chart)}<figcaption>${esc(m.chartCaption)}</figcaption></figure>
          ${
            m.metrics.length
              ? `<div class="fb-metrics">${m.metrics
                  .map((x, i) => `<div class="fb-metric"><b data-metric="${i}">${fmt(0, x)}</b><span>${esc(x.label)}</span></div>`)
                  .join('')}</div>`
              : ''
          }
        </div>
      </div>
      <footer class="fb-bottom">
        <div class="fb-tech">${m.tech.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
        ${m.links?.length ? `<div class="fb-links">${m.links.map((l) => `<a href="${l.href}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</div>` : ''}
        ${
          related.length
            ? `<div class="fb-related"><span>Connected memories</span>${related
                .map((r) => `<button type="button" data-jump="${r.id}">${esc(r.label)}</button>`)
                .join('')}</div>`
            : ''
        }
        <button type="button" class="fb-wake" data-wake>Wake up <kbd>Esc</kbd></button>
      </footer>`;

    const idx = memories.indexOf(m);
    this.backdrop.innerHTML = threads(1000 + idx * 7919);
    const top = this.el.querySelector<HTMLElement>('.letterbox.top');
    const bottom = this.el.querySelector<HTMLElement>('.letterbox.bottom');
    if (top) {
      top.innerHTML = `<span class="lb-rec">Rec <b class="lb-tc">00:00:00:00</b></span><span class="lb-ticks"></span><span class="lb-file">Memory archive · branch <b>${String(n).padStart(2, '0')}</b>/${memories.length}</span>`;
    }
    if (bottom) {
      bottom.innerHTML = `<span>${esc(region.cortex)} · ${esc(region.label)}</span><span class="lb-ticks"></span><span class="lb-keys">← → chapters · Esc wake</span>`;
    }
    clearInterval(this.tc);
    const t0 = performance.now();
    const tcEl = top?.querySelector<HTMLElement>('.lb-tc');
    this.tc = window.setInterval(() => tcEl && (tcEl.textContent = timecode(performance.now() - t0)), 1000 / 24);

    this.el.hidden = false;
    this.el.scrollTop = 0;
    this.el.classList.remove('on');
    void this.el.offsetWidth; // start the iris from closed
    this.el.classList.add('on');
    this.setChapter(0);
    this.countUp(m);
    this.el.focus({ preventScroll: true });
  }

  /** Closes the memory; the iris shrinks back to `origin` (the neuron) if given. */
  close(origin?: { x: number; y: number }): Promise<void> {
    this.current = null;
    cancelAnimationFrame(this.raf);
    clearInterval(this.tc);
    if (origin) this.setOrigin(origin);
    this.el.classList.remove('on');
    return new Promise((res) =>
      setTimeout(() => {
        if (!this.current) {
          this.el.hidden = true;
          this.inner.innerHTML = '';
          this.backdrop.innerHTML = '';
        }
        res();
      }, 750),
    );
  }

  private setOrigin(o?: { x: number; y: number }) {
    this.el.style.setProperty('--fx', o ? `${o.x.toFixed(0)}px` : '50%');
    this.el.style.setProperty('--fy', o ? `${o.y.toFixed(0)}px` : '50%');
  }

  setChapter(i: number) {
    this.chapter = Math.max(0, Math.min(STEPS.length - 1, i));
    this.inner.querySelectorAll<HTMLElement>('.fb-ch').forEach((c) => c.classList.toggle('on', Number(c.dataset.ch) === this.chapter));
    this.inner.querySelectorAll<HTMLElement>('[data-step]').forEach((b) => {
      const on = Number(b.dataset.step) === this.chapter;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'step' : 'false');
    });
    const bar = this.inner.querySelector<HTMLElement>('.fb-progress i');
    if (bar) bar.style.transform = `scaleX(${(this.chapter + 1) / STEPS.length})`;
    const next = this.inner.querySelector<HTMLElement>('[data-next]');
    if (next) next.innerHTML = this.chapter === STEPS.length - 1 ? 'Wake up <span aria-hidden="true">↺</span>' : 'Next <span aria-hidden="true">→</span>';
    const prev = this.inner.querySelector<HTMLButtonElement>('[data-prev]');
    if (prev) prev.disabled = this.chapter === 0;
  }

  next() {
    if (this.chapter === STEPS.length - 1) return this.onWake?.();
    this.setChapter(this.chapter + 1);
  }

  prev() {
    this.setChapter(this.chapter - 1);
  }

  private countUp(m: Memory) {
    const els = this.inner.querySelectorAll<HTMLElement>('[data-metric]');
    if (!els.length) return;
    const start = performance.now() + 500;
    const dur = 1600;
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / dur));
      const e = 1 - Math.pow(1 - k, 4);
      els.forEach((el) => {
        const x = m.metrics[Number(el.dataset.metric)];
        el.textContent = fmt(x.value * e, x);
      });
      if (k < 1) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }
}
