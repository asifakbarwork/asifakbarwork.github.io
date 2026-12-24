// A full-screen image viewer on a native <dialog>: it traps focus, closes on Esc, and
// returns focus to the thumbnail that opened it. Shared by the flashback and classic view.

export interface Shot {
  src: string;
  caption: string;
  kind?: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export class Lightbox {
  private dlg: HTMLDialogElement;
  private img: HTMLImageElement;
  private cap: HTMLElement;
  private count: HTMLElement;
  private items: Shot[] = [];
  private i = 0;
  private from: HTMLElement | null = null;

  constructor() {
    const d = document.createElement('dialog');
    d.className = 'lightbox';
    d.setAttribute('aria-label', 'Image viewer');
    d.innerHTML = `
      <button type="button" class="lb-btn lb-close" aria-label="Close">×</button>
      <button type="button" class="lb-btn lb-prev" aria-label="Previous image">←</button>
      <figure class="lb-fig">
        <img alt="" />
        <figcaption><span class="lb-count"></span><span class="lb-cap"></span></figcaption>
      </figure>
      <button type="button" class="lb-btn lb-next" aria-label="Next image">→</button>`;
    document.body.appendChild(d);
    this.dlg = d;
    this.img = d.querySelector('img')!;
    this.cap = d.querySelector('.lb-cap')!;
    this.count = d.querySelector('.lb-count')!;
    d.querySelector('.lb-close')!.addEventListener('click', () => this.close());
    d.querySelector('.lb-prev')!.addEventListener('click', () => this.show(this.i - 1));
    d.querySelector('.lb-next')!.addEventListener('click', () => this.show(this.i + 1));
    // a click on the backdrop (outside the figure and buttons) closes
    d.addEventListener('click', (e) => {
      if (e.target === d || (e.target as HTMLElement).classList.contains('lb-fig')) this.close();
    });
    d.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') this.show(this.i + 1);
      else if (e.key === 'ArrowLeft') this.show(this.i - 1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    d.addEventListener('close', () => {
      document.documentElement.classList.remove('lb-open');
      this.from?.focus({ preventScroll: true });
    });
  }

  get isOpen() {
    return this.dlg.open;
  }

  open(items: Shot[], index: number, from?: HTMLElement) {
    this.items = items;
    this.from = from ?? null;
    const multi = items.length > 1;
    this.dlg.querySelectorAll<HTMLElement>('.lb-prev, .lb-next').forEach((b) => (b.hidden = !multi));
    this.show(index);
    document.documentElement.classList.add('lb-open');
    if (!this.dlg.open) this.dlg.showModal();
    this.dlg.querySelector<HTMLElement>('.lb-close')!.focus();
  }

  close() {
    if (this.dlg.open) this.dlg.close();
  }

  private show(i: number) {
    const n = this.items.length;
    this.i = (i + n) % n;
    const s = this.items[this.i];
    this.dlg.dataset.kind = s.kind ?? 'photo';
    this.img.classList.remove('in');
    this.img.onload = () => this.img.classList.add('in');
    this.img.src = s.src;
    this.img.alt = s.caption;
    if (this.img.complete) this.img.classList.add('in');
    this.cap.innerHTML = esc(s.caption);
    this.count.textContent = n > 1 ? `${String(this.i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}` : '';
  }
}

let shared: Lightbox | null = null;
/** The page's one lightbox, created on first use. */
export const lightbox = () => (shared ??= new Lightbox());

/** Thumbnail path for a full-size WebP: `a/b.webp` → `a/b-sm.webp`. */
export const thumb = (src: string) => src.replace(/\.webp$/, '-sm.webp');
