// Pure string rendering (no DOM), so the same markup can be baked into index.html at
// build time for search engines and visitors without JavaScript or WebGL.
import { memories, profile, type Memory } from '../data/memories';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function contactLinks(cls = ''): string {
  const items = [
    `<a class="${cls}" href="mailto:${profile.email}">${esc(profile.email)}</a>`,
    profile.github && `<a class="${cls}" href="${profile.github}" target="_blank" rel="noopener">GitHub</a>`,
    profile.linkedin && `<a class="${cls}" href="${profile.linkedin}" target="_blank" rel="noopener">LinkedIn</a>`,
    profile.resumePdf && `<a class="${cls}" href="${profile.resumePdf}" download>Résumé (PDF)</a>`,
  ].filter(Boolean);
  return items.join('');
}

function article(m: Memory, children: Memory[] = []): string {
  const meta = [m.role, m.org].filter(Boolean).map((s) => esc(s!)).join(' · ');
  const bullets = [...m.did, ...m.outcome].map((b) => `<li>${esc(b)}</li>`).join('');
  const sub = children.length
    ? `<div class="c-sub-grid">${children
        .map(
          (c) => `<div class="c-subcard"><h4>${esc(c.title)}</h4><p>${esc(c.summary)}</p>
          <ul>${c.did.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
          <a class="c-recall" href="#/memory/${c.id}">Recall in 3D →</a></div>`,
        )
        .join('')}</div>`
    : '';
  return `<article class="c-item" id="c-${m.id}">
    <div class="c-item-head">
      <h3>${esc(m.title)}</h3>
      <span class="c-dates">${esc(m.dates)}</span>
    </div>
    ${meta ? `<p class="c-meta">${meta}</p>` : ''}
    ${m.award ? `<p class="c-award">★ ${esc(m.award)}</p>` : ''}
    <ul class="c-bullets">${bullets}</ul>
    ${sub}
    <p class="c-tech">${m.tech.map((t) => `<span>${esc(t)}</span>`).join('')}</p>
    <a class="c-recall" href="#/memory/${m.id}">Recall this memory in 3D →</a>
  </article>`;
}

export function renderClassic(): string {
  const of = (region: string) => memories.filter((m) => m.region === region && !m.parent);
  const childrenOf = (id: string) => memories.filter((m) => m.parent === id);
  const section = (title: string, region: string) =>
    `<section class="c-section"><h2><span>${title}</span></h2>${of(region)
      .map((m) => article(m, childrenOf(m.id)))
      .join('')}</section>`;

  return `
  <header class="c-header">
    <p class="c-kicker">Portfolio · classic view</p>
    <h1>${esc(profile.name)}</h1>
    <p class="c-headline">${esc(profile.headline)}</p>
    <p class="c-subline">${esc(profile.subline)}</p>
    <nav class="c-contact" aria-label="Contact">${contactLinks()}</nav>
    <a class="c-enter" href="#/" data-enter-3d>Enter the 3D mind <span aria-hidden="true">→</span></a>
  </header>
  <section class="c-section"><h2><span>About</span></h2>
    ${profile.summary.map((p) => `<p class="c-lede">${esc(p)}</p>`).join('')}
  </section>
  ${section('Experience', 'experience')}
  ${section('Projects', 'projects')}
  ${section('Education', 'learning')}
  <section class="c-section"><h2><span>Skills</span></h2>
    <dl class="c-skills">${profile.skills
      .map((g) => `<div><dt>${esc(g.group)}</dt><dd>${g.items.map(esc).join(' · ')}</dd></div>`)
      .join('')}</dl>
  </section>
  ${section('Beyond work', 'drive')}
  <footer class="c-footer">
    <p>${esc(profile.name)} · ${esc(profile.location)}</p>
    <nav aria-label="Contact">${contactLinks()}</nav>
  </footer>`;
}
