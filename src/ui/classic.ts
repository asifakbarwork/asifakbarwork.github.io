// Behaviour for the classic view: entrance on scroll, the section the reader is in,
// smooth section links that leave the router alone, and images in the lightbox.
import { lightbox } from './lightbox';

export function setupClassic() {
  const root = document.getElementById('classic');
  if (!root) return;

  // entrance on scroll
  const reveals = root.querySelectorAll<HTMLElement>('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.06 },
    );
    reveals.forEach((el) => io.observe(el));

    // which section is on screen
    const links = new Map<string, HTMLElement>();
    root.querySelectorAll<HTMLElement>('.c-nav [data-sec]').forEach((a) => links.set(a.dataset.sec!, a));
    const spy = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const id = e.target.id.replace(/^c-/, '');
          const key = id === 'drive' ? 'skills' : id;
          links.forEach((a, k) => a.classList.toggle('on', k === key));
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    root.querySelectorAll('section[id]').forEach((s) => spy.observe(s));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;

    // section links scroll without touching the hash (the hash drives the 3D router)
    const sec = t.closest<HTMLAnchorElement>('a[data-sec]');
    if (sec) {
      const el = document.getElementById(`c-${sec.dataset.sec}`);
      if (el) {
        e.preventDefault();
        const reduce = document.documentElement.classList.contains('reduced-motion');
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
      return;
    }

    // images open in the viewer; without JS the link opens the image itself
    const shot = t.closest<HTMLAnchorElement>('a[data-lb]');
    if (shot) {
      e.preventDefault();
      const group = [...root.querySelectorAll<HTMLAnchorElement>(`a[data-lb="${shot.dataset.lb}"]`)];
      // the NMS sub-cards repeat a screen that is also in their own group; keep each image once
      const seen = new Set<string>();
      const items = group
        .filter((a) => !seen.has(a.getAttribute('href')!) && seen.add(a.getAttribute('href')!))
        .map((a) => ({ src: a.getAttribute('href')!, caption: a.dataset.caption ?? '', kind: a.dataset.kind }));
      const index = Math.max(0, items.findIndex((x) => x.src === shot.getAttribute('href')));
      lightbox().open(items, index, shot);
    }
  });
}
