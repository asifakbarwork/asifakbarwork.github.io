import { memories, regions } from '../data/memories';
import { contactLinks } from './classicHtml';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Landing readouts: rotation, tilt, a live "signal" trace and the scan plane. */
export class Readouts {
  private rot = $('ro-rot');
  private tilt = $('ro-tilt');
  private signal = $('ro-signal');
  private scan = $('ro-scan');
  private spark = $<HTMLCanvasElement>('ro-spark');
  private ctx = this.spark.getContext('2d')!;
  private trace: number[] = new Array(60).fill(0.5);
  private frame = 0;

  constructor() {
    $('ro-count').textContent = String(memories.length).padStart(2, '0');
    $('mind-count').textContent = String(memories.length);
  }

  update(t: number, rotDeg: number, tiltDeg: number, scanY: number) {
    if (this.frame++ % 3) return;
    const v = 0.5 + 0.32 * Math.sin(t * 1.05) * Math.sin(t * 0.37) + (Math.random() - 0.5) * 0.22 + (Math.random() < 0.04 ? 0.35 : 0);
    this.trace.push(Math.min(1, Math.max(0, v)));
    this.trace.shift();
    this.rot.textContent = rotDeg.toFixed(1).padStart(5, '0') + '°';
    this.tilt.textContent = (tiltDeg >= 0 ? '+' : '−') + Math.abs(tiltDeg).toFixed(1).padStart(4, '0') + '°';
    this.signal.textContent = v.toFixed(3);
    this.scan.textContent = scanY > -1.5 ? `AXIAL ${String(Math.round((scanY + 1) * 20)).padStart(2, '0')}` : 'IDLE';
    const { ctx } = this;
    const w = this.spark.width;
    const h = this.spark.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(127,231,255,0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    this.trace.forEach((y, i) => {
      const x = (i / (this.trace.length - 1)) * w;
      const yy = h - 2 - y * (h - 4);
      if (i) ctx.lineTo(x, yy);
      else ctx.moveTo(x, yy);
    });
    ctx.stroke();
  }
}

/** The memory index: every memory by region, for quick access and keyboard users. */
export function buildIndex(onHover: (i: number) => void, onPick: (id: string) => void) {
  const body = $('index-body');
  body.innerHTML = regions
    .map((r) => {
      const items = memories
        .map((m, i) => ({ m, i }))
        .filter(({ m }) => m.region === r.id)
        .map(
          ({ m, i }) =>
            `<li class="${m.parent ? 'sub' : ''}"><button type="button" data-i="${i}" data-id="${m.id}"><i></i><span>${m.label}</span><em>${
              m.year === '—' ? '' : m.year
            }</em></button></li>`,
        )
        .join('');
      return `<div class="ix-region" style="--c:${r.colour}"><p class="ix-head"><span>${r.cortex}</span>${r.label}</p><ul>${items}</ul></div>`;
    })
    .join('');
  body.addEventListener('pointerover', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (b) onHover(Number(b.dataset.i));
  });
  body.addEventListener('pointerleave', () => onHover(-1));
  body.addEventListener('focusin', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (b) onHover(Number(b.dataset.i));
  });
  body.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
    if (b) onPick(b.dataset.id!);
  });

  const toggle = $('index-toggle');
  const aside = $('region-index');
  if (matchMedia('(max-width: 760px)').matches) {
    aside.classList.add('collapsed');
    toggle.setAttribute('aria-expanded', 'false');
  }
  toggle.addEventListener('click', () => {
    const c = aside.classList.toggle('collapsed');
    toggle.setAttribute('aria-expanded', String(!c));
  });
}

export function highlightIndex(i: number) {
  document.querySelectorAll<HTMLElement>('#index-body [data-i]').forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === i));
}

export function setupContact() {
  const dlg = $<HTMLDialogElement>('contact');
  $('contact-links').innerHTML = contactLinks('contact-link');
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('[data-open-contact]');
    if (!a) return;
    e.preventDefault();
    dlg.showModal();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
}
