import { byId, memories, regions, type Memory, type Metric } from '../data/memories';
import { chart } from './charts';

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

  constructor(private el: HTMLElement, private inner: HTMLElement) {
    inner.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const step = t.closest<HTMLElement>('[data-step]');
      if (step) return this.setChapter(Number(step.dataset.step));
      if (t.closest('[data-next]')) return this.next();
      if (t.closest('[data-prev]')) return this.prev();
      const jump = t.closest<HTMLElement>('[data-jump]');
      if (jump) return this.onJump?.(jump.dataset.jump!);
      if (t.closest('[data-wake]')) return this.onWake?.();
    });
  }

  get isOpen() {
    return !!this.current;
  }

  open(m: Memory) {
    this.current = m;
    const n = memories.indexOf(m) + 1;
    const region = regions.find((r) => r.id === m.region)!;
    const meta = [m.role, m.org].filter(Boolean).map((s) => esc(s!)).join(' · ');
    const related = (m.related ?? []).map((id) => byId.get(id)).filter(Boolean) as Memory[];
    const gallery = m.gallery?.length
      ? `<div class="fb-gallery">${m.gallery
          .map((g) =>
            g.src
              ? `<figure class="fb-photo"><img src="${g.src}" alt="${esc(g.caption)}" loading="lazy"/><figcaption>${esc(g.caption)}</figcaption></figure>`
              : `<figure class="fb-photo empty"><span>${esc(g.caption)}</span><figcaption>to be added</figcaption></figure>`,
          )
          .join('')}</div>`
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
          <figure class="fb-figure">${chart(m.chart)}<figcaption>${esc(m.chartCaption)}</figcaption></figure>
          ${
            m.metrics.length
              ? `<div class="fb-metrics">${m.metrics
                  .map((x, i) => `<div class="fb-metric"><b data-metric="${i}">${fmt(0, x)}</b><span>${esc(x.label)}</span></div>`)
                  .join('')}</div>`
              : ''
          }
          ${gallery}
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

    this.el.hidden = false;
    this.el.scrollTop = 0;
    requestAnimationFrame(() => this.el.classList.add('on'));
    this.setChapter(0);
    this.countUp(m);
    this.el.focus({ preventScroll: true });
  }

  close(): Promise<void> {
    this.current = null;
    cancelAnimationFrame(this.raf);
    this.el.classList.remove('on');
    return new Promise((res) =>
      setTimeout(() => {
        if (!this.current) {
          this.el.hidden = true;
          this.inner.innerHTML = '';
        }
        res();
      }, 450),
    );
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
