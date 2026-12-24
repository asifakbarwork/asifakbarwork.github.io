// Pure string rendering (no DOM), so the same markup can be baked into index.html at
// build time for search engines and visitors without JavaScript or WebGL.
import { memories, profile, regions, type Memory, type Metric, type RegionId } from '../data/memories';
import { chart } from './charts';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (m: Metric) =>
  (m.prefix ?? '') +
  m.value.toLocaleString('en-US', { minimumFractionDigits: m.decimals ?? 0, maximumFractionDigits: m.decimals ?? 0 }) +
  (m.suffix ?? '');
const thumb = (src: string) => src.replace(/\.webp$/, '-sm.webp');
const byId = (id: string) => memories.find((m) => m.id === id)!;

const icon = {
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5h18v11H3z M3.5 7l8.5 6.5L20.5 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  in: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 9.5v9M5.5 5.6v.1M10 18.5v-9M10 13.2c0-2.3 1.4-3.9 3.4-3.9s3.1 1.3 3.1 3.9v5.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  gh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 19c-4 1.3-4-2-5.5-2.5M14.5 21v-3.2c0-1 .1-1.5-.5-2 2.6-.3 5.2-1.2 5.2-5.6a4.4 4.4 0 0 0-1.2-3 4 4 0 0 0-.1-3s-1-.3-3.2 1.2a11 11 0 0 0-5.6 0C6.9 3.9 5.9 4.2 5.9 4.2a4 4 0 0 0-.1 3 4.4 4.4 0 0 0-1.2 3c0 4.4 2.6 5.3 5.2 5.6-.6.5-.6 1.2-.5 2V21" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7l4 4v13H7z M14 3.5v4h4 M9.5 13h6 M9.5 16.5h6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
};

/** Contact links as plain anchors (also used by the contact sheet in the 3D view). */
export function contactLinks(cls = ''): string {
  const items = [
    `<a class="${cls}" href="mailto:${profile.email}">${esc(profile.email)}</a>`,
    profile.linkedin && `<a class="${cls}" href="${profile.linkedin}" target="_blank" rel="noopener">LinkedIn</a>`,
    profile.github && `<a class="${cls}" href="${profile.github}" target="_blank" rel="noopener">GitHub</a>`,
    profile.resumePdf && `<a class="${cls}" href="${profile.resumePdf}" download>Résumé (PDF)</a>`,
  ].filter(Boolean);
  return items.join('');
}

function contactButtons(primaryMail = false): string {
  return [
    `<a class="c-btn${primaryMail ? ' solid' : ''}" href="mailto:${profile.email}">${icon.mail}<span>Email</span></a>`,
    profile.linkedin && `<a class="c-btn" href="${profile.linkedin}" target="_blank" rel="noopener">${icon.in}<span>LinkedIn</span></a>`,
    profile.github && `<a class="c-btn" href="${profile.github}" target="_blank" rel="noopener">${icon.gh}<span>GitHub</span></a>`,
    profile.resumePdf && `<a class="c-btn" href="${profile.resumePdf}" download>${icon.pdf}<span>Résumé</span></a>`,
  ]
    .filter(Boolean)
    .join('');
}

/** Gallery thumbnails; each opens the full image (in the lightbox when JS runs). */
function media(m: Memory, opts: { only?: number; cls?: string } = {}): string {
  const shots = (m.gallery ?? []).filter((g) => g.src).slice(0, opts.only ?? 99);
  if (!shots.length) return '';
  const screens = shots.some((g) => g.kind === 'screen');
  return `<div class="c-media${screens ? ' screens' : ''} ${opts.cls ?? ''}" data-n="${shots.length}">${shots
    .map(
      (g) => `<a class="c-shot ${g.kind ?? 'photo'}" href="${g.src}" data-lb="${m.id}" data-kind="${g.kind ?? 'photo'}" data-caption="${esc(g.caption)}">
        ${g.kind === 'screen' ? '<span class="c-chrome" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}
        <img src="${thumb(g.src!)}" alt="${esc(g.caption)}" loading="lazy" decoding="async" />
        <span class="c-cap">${esc(g.caption)}</span>
      </a>`,
    )
    .join('')}</div>${m.galleryNote && !opts.only ? `<p class="c-note">${esc(m.galleryNote)}</p>` : ''}`;
}

const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');
/** The memory's diagram, drawn in its region's colour. */
function figure(m: Memory): string {
  const c = regions.find((g) => g.id === m.region)!.colour;
  return `<figure class="c-figure" style="--fb-hot:${c};--fb-hot2:${c};--fb-hot-rgb:${rgbOf(c)}">${chart(m.chart)}<figcaption>${esc(m.chartCaption)}</figcaption></figure>`;
}
const links = (m: Memory) =>
  m.links?.length
    ? `<p class="c-links">${m.links.map((l) => `<a href="${l.href}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</p>`
    : '';
const hasMedia = (m: Memory) => !!m.gallery?.some((g) => g.src);

const chips = (items: string[]) => `<p class="c-chips">${items.map((t) => `<span>${esc(t)}</span>`).join('')}</p>`;
const recall = (m: Memory, text = 'Recall in 3D') =>
  `<a class="c-recall" href="#/memory/${m.id}">${text}${icon.arrow}</a>`;
const meta = (m: Memory) => [m.role, m.org].filter(Boolean).map((s) => esc(s!)).join(' · ');
const bullets = (m: Memory) => `<ul class="c-bullets">${[...m.did, ...m.outcome].map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`;
const metricRow = (m: Memory) =>
  m.metrics.length
    ? `<dl class="c-metrics">${m.metrics.map((x) => `<div><dt>${esc(x.label)}</dt><dd>${esc(fmt(x))}</dd></div>`).join('')}</dl>`
    : '';

function sectionHead(region: RegionId | null, title: string, id: string, count?: number, kicker?: string) {
  const r = region ? regions.find((g) => g.id === region)! : null;
  return `<header class="c-shead reveal">
    <p class="c-kicker">${esc(kicker ?? r?.cortex ?? '')}${count ? `<span class="c-count">${String(count).padStart(2, '0')} ${count === 1 ? 'memory' : 'memories'}</span>` : ''}</p>
    <h2 id="${id}-title">${esc(title)}</h2>
  </header>`;
}

// ── experience: a timeline; NMS carries its sub-systems as cards ──
function timelineEntry(m: Memory): string {
  const kids = memories.filter((c) => c.parent === m.id);
  const sub = kids.length
    ? `<div class="c-subgrid">${kids
        .map(
          (c) => `<article class="c-subcard" id="c-${c.id}">
            ${media(c, { only: 1, cls: 'mini' })}
            <h4>${esc(c.title)}</h4>
            <p>${esc(c.summary)}</p>
            <ul>${c.did.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
            ${recall(c)}
          </article>`,
        )
        .join('')}</div>`
    : '';
  return `<article class="c-entry reveal" id="c-${m.id}">
    <div class="c-when"><span>${esc(m.dates)}</span></div>
    <div class="c-node" aria-hidden="true"></div>
    <div class="c-body">
      ${meta(m) ? `<p class="c-meta">${meta(m)}</p>` : ''}
      <h3>${esc(m.title)}</h3>
      <p class="c-summary">${esc(m.summary)}</p>
      ${m.hub ? media(m) : ''}
      ${bullets(m)}
      ${metricRow(m)}
      ${m.hub ? '' : media(m)}
      ${sub}
      ${chips(m.tech)}
      ${recall(m, 'Recall this memory in 3D')}
    </div>
  </article>`;
}

// ── projects: feature cards with their photos ──
function projectCard(m: Memory): string {
  return `<article class="c-project reveal has-media" id="c-${m.id}">
    <div class="c-ptext">
      <p class="c-meta">${meta(m)}<span class="c-dates">${esc(m.dates)}</span></p>
      <h3>${esc(m.title)}</h3>
      ${m.award ? `<p class="c-award"><span aria-hidden="true">★</span>${esc(m.award)}</p>` : ''}
      ${m.ongoing ? '<p class="c-ongoing"><i></i>Ongoing</p>' : ''}
      <p class="c-summary">${esc(m.summary)}</p>
      ${bullets(m)}
      ${metricRow(m)}
      ${chips(m.tech)}
      ${links(m)}
      ${recall(m, 'Recall this memory in 3D')}
    </div>
    <div class="c-pmedia">${hasMedia(m) ? media(m) : figure(m)}</div>
  </article>`;
}

// ── education and the rest: compact cards ──
function card(m: Memory): string {
  return `<article class="c-card reveal" id="c-${m.id}">
    <p class="c-meta">${meta(m) || '&nbsp;'}</p>
    <div class="c-card-head"><h3>${esc(m.title)}</h3><span class="c-dates">${esc(m.dates)}</span></div>
    ${metricRow(m)}
    ${bullets(m)}
    ${hasMedia(m) ? media(m) : m.region === 'learning' ? figure(m) : ''}
    ${chips(m.tech)}
    ${links(m)}
    ${recall(m)}
  </article>`;
}

export function renderClassic(): string {
  const top = (region: RegionId) => memories.filter((m) => m.region === region && !m.parent);
  const count = (region: RegionId) => memories.filter((m) => m.region === region).length;
  const colour = (region: RegionId) => regions.find((g) => g.id === region)!.colour;
  const nms = byId('nms');
  const gate = byId('gate');
  const battery = byId('battery');
  const hydro = byId('hydro');
  const amu = byId('amu');

  const stats = [
    { v: fmt(nms.metrics[0]), l: 'Go files authored in NMS', c: colour('experience'), href: 'nms' },
    { v: fmt(hydro.metrics[0]), l: 'Hydro plant: PLC & SCADA', c: colour('experience'), href: 'hydro' },
    { v: fmt(battery.metrics[2]), l: 'Rank in EE at Project Expo 2.0', c: colour('projects'), href: 'battery' },
    { v: `AIR ${fmt(gate.metrics[0])}`, l: `GATE 2026 EE · ${fmt(gate.metrics[2])}`, c: colour('learning'), href: 'gate' },
  ];
  const nav = [
    ['about', 'About'],
    ['experience', 'Experience'],
    ['projects', 'Projects'],
    ['education', 'Education'],
    ['skills', 'Skills'],
    ['contact', 'Contact'],
  ];
  const intro = profile.summary[0].split('. ')[0] + '.';

  return `
  <div class="c-bg" aria-hidden="true"></div>
  <header class="c-bar">
    <a class="c-brand" href="#c-top" data-sec="top"><span class="c-mark">A<i>·</i>A</span><span class="c-brand-name">${esc(profile.name)}</span></a>
    <nav class="c-nav" aria-label="Sections">${nav.map(([id, t]) => `<a href="#c-${id}" data-sec="${id}">${t}</a>`).join('')}</nav>
    <a class="c-btn small ghost" href="#/" data-enter-3d><span>Enter 3D</span>${icon.arrow}</a>
  </header>

  <section class="c-hero" id="c-top">
    <div class="c-hero-text">
      <p class="c-kicker"><span class="c-live" aria-hidden="true"></span>Portfolio · ${esc(profile.location)}</p>
      <h1>${esc(profile.name)}</h1>
      <p class="c-headline">${esc(profile.headline)}</p>
      <p class="c-intro">${esc(intro)} ${esc(profile.subline.split(' · ')[0])}.</p>
      <div class="c-cta">
        <a class="c-btn solid" href="#/" data-enter-3d><span>Enter the 3D mind</span>${icon.arrow}</a>
        ${contactButtons()}
      </div>
    </div>
    <figure class="c-hero-brain" aria-hidden="true">
      <img src="/brain.webp" alt="" width="820" height="820" />
      <span class="c-ro r1">SUBJECT <b>A. AKBAR</b></span>
      <span class="c-ro r2">FIELD <b>EE / AMU</b></span>
      <span class="c-ro r3">MEMORIES <b>${String(memories.length).padStart(2, '0')}</b></span>
    </figure>
  </section>

  <section class="c-stats reveal" aria-label="Highlights">
    ${stats.map((s) => `<a class="c-stat" href="#c-${s.href}" data-sec="${s.href}" style="--c:${s.c}"><b>${esc(s.v)}</b><span>${esc(s.l)}</span></a>`).join('')}
  </section>

  <section class="c-section" id="c-about" aria-labelledby="c-about-title">
    ${sectionHead(null, 'About', 'c-about', undefined, 'Summary')}
    <div class="c-about reveal">
      <div class="c-about-text">
        <p class="c-lede">${esc(profile.summary[0])}</p>
        ${profile.summary.slice(1).map((p) => `<p>${esc(p)}</p>`).join('')}
      </div>
      <dl class="c-facts">
        <div><dt>Now</dt><dd>${esc(nms.org!)}</dd></div>
        <div><dt>Role</dt><dd>${esc(profile.headline)}</dd></div>
        <div><dt>Education</dt><dd>B.Tech EE, AMU · CGPA ${esc(fmt(amu.metrics[0]))}</dd></div>
        <div><dt>Based in</dt><dd>${esc(profile.location)}</dd></div>
      </dl>
    </div>
  </section>

  <section class="c-section" id="c-experience" style="--c:${colour('experience')}" aria-labelledby="c-experience-title">
    ${sectionHead('experience', 'Experience', 'c-experience', count('experience'))}
    <div class="c-timeline">${top('experience').map(timelineEntry).join('')}</div>
  </section>

  <section class="c-section" id="c-projects" style="--c:${colour('projects')}" aria-labelledby="c-projects-title">
    ${sectionHead('projects', 'Projects', 'c-projects', count('projects'))}
    ${top('projects').map(projectCard).join('')}
  </section>

  <section class="c-section" id="c-education" style="--c:${colour('learning')}" aria-labelledby="c-education-title">
    ${sectionHead('learning', 'Education', 'c-education', count('learning'))}
    <div class="c-cards">${top('learning').map(card).join('')}</div>
  </section>

  <section class="c-section" id="c-skills" aria-labelledby="c-skills-title">
    ${sectionHead(null, 'Skills', 'c-skills', undefined, 'Toolkit')}
    <div class="c-skills">${profile.skills
      .map((g) => `<div class="c-skill reveal"><h3>${esc(g.group)}</h3>${chips(g.items)}</div>`)
      .join('')}</div>
  </section>

  <section class="c-section" id="c-drive" style="--c:${colour('drive')}" aria-labelledby="c-drive-title">
    ${sectionHead('drive', 'Beyond work', 'c-drive', count('drive'))}
    <div class="c-cards two">${top('drive').map(card).join('')}</div>
  </section>

  <section class="c-contact reveal" id="c-contact" aria-labelledby="c-contact-title">
    <p class="c-kicker">Open a channel</p>
    <h2 id="c-contact-title">Let's talk.</h2>
    <a class="c-mail" href="mailto:${profile.email}">${esc(profile.email)}</a>
    <div class="c-cta center">${contactButtons()}</div>
  </section>

  <footer class="c-footer">
    <p>${esc(profile.name)} · ${esc(profile.location)}</p>
    <p>Drawn in code with Three.js: a procedural brain, no stock assets. <a href="#/" data-enter-3d>Step inside</a>.</p>
  </footer>`;
}
