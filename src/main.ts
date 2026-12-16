import './styles.css';
import {
  periods, periodById, artifactById, artifactsForPeriod, artifacts, sources, assetByPath,
  type Artifact, type Clip, type Period, type Param, type Photo, type MuseumPhoto,
} from './data';
import type { ArtifactViewer } from './viewer';

const app = document.getElementById('app')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const base = import.meta.env.BASE_URL;
let viewer: ArtifactViewer | null = null;
let turntables: ArtifactViewer[] = [];
const turntableOf = new WeakMap<HTMLElement, ArtifactViewer>();
let turntableWatch: IntersectionObserver | null = null;
// Turntables start by themselves only when the visitor has not asked for less motion or less data.
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const autoTurn = !reducedMotion && !saveData;

// ---------- helpers ----------
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const short = (p: Period) => p.name.en.replace(/ period$/, '');
const kanji = (p: Period) => p.name.ja.replace(/時代$/, '');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pad = (n: number) => String(n).padStart(2, '0');

/** Collects the sources cited in one view and numbers them in order of first use. */
class Citations {
  private ids: string[] = [];
  cite(list: string[] = []): string {
    const refs = list.filter((id) => sources[id]).map((id) => {
      if (!this.ids.includes(id)) this.ids.push(id);
      const n = this.ids.indexOf(id) + 1;
      return `<a href="#ref-${n}" class="cite" aria-label="Source ${n}">${n}</a>`;
    });
    return refs.length ? `<sup>${refs.join(',')}</sup>` : '';
  }
  render(): string {
    if (!this.ids.length) return '';
    return `<section class="sources" aria-labelledby="sources-h"><h2 id="sources-h">Sources</h2><ol>${this.ids
      .map((id, i) => {
        const s = sources[id];
        return `<li id="ref-${i + 1}"><a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.title)}</a>. ${esc(s.publisher)}. <span class="muted">${esc(s.kind)}; accessed ${esc(s.accessed)}.</span></li>`;
      })
      .join('')}</ol></section>`;
  }
}

// Stroke icons for the viewer toolbar (decorative; every button also has a text label).
const ICON = {
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  rotate: '<ellipse cx="12" cy="12" rx="9" ry="4"/><path d="M17 6.5l2 1.6-2.4 1"/>',
  fullscreen: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
};
const icon = (k: keyof typeof ICON) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON[k]}</svg>`;

// ---------- intro ----------
function showIntro() {
  if (sessionStorage.getItem('buki-intro-seen')) return;
  const intro = document.createElement('div');
  intro.className = 'intro';
  intro.setAttribute('role', 'dialog');
  intro.setAttribute('aria-modal', 'true');
  intro.setAttribute('aria-labelledby', 'intro-title');
  intro.innerHTML = `
    <svg class="ink-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <filter id="ink"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter>
    </svg>
    <div class="intro-inner">
      <div class="intro-mark">
        <p class="intro-kanji" lang="ja" aria-hidden="true">武器</p>
        <span class="seal intro-seal" lang="ja" aria-hidden="true">武器</span>
      </div>
      <h1 id="intro-title" class="intro-title">Buki Chronicles</h1>
      <p class="intro-tagline">Weapons of Japan. Centuries of Evolution.</p>
      <svg class="brush" viewBox="0 0 600 18" aria-hidden="true" focusable="false"><path d="M3 10C90 6 240 5 597 7c-150 4-380 7-590 6z"/></svg>
    </div>
    <button type="button" class="skip" data-close>Skip intro</button>`;
  document.body.append(intro);
  const prev = document.activeElement as HTMLElement | null;
  const close = () => {
    sessionStorage.setItem('buki-intro-seen', '1');
    clearTimeout(timer);
    intro.classList.add('leaving');
    setTimeout(() => intro.remove(), reducedMotion ? 0 : 600);
    const fallback = document.querySelector<HTMLElement>('.timeline a[aria-current], .timeline .open a');
    (prev && prev !== document.body ? prev : fallback)?.focus();
  };
  intro.querySelector('[data-close]')!.addEventListener('click', close);
  intro.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') e.preventDefault(); // the skip button is the dialog's only control
  });
  const timer = setTimeout(close, 9000);
  intro.querySelector<HTMLElement>('.skip')!.focus();
}

// ---------- timeline (one component: full rail on the home page, compact strip elsewhere) ----------
function timeline(activeId: string | null, compact = false): string {
  return `<nav class="timeline${compact ? ' compact' : ''}" aria-label="Historical periods"><ol>${periods
    .map((p) => {
      const status = p.status === 'open' ? 'Open' : 'In research';
      return `<li class="${p.status}"><a href="#/period/${p.id}"${p.id === activeId ? ' aria-current="page"' : ''}${compact ? ` title="${esc(short(p))}: ${status}"` : ''}>
        <span class="t-en">${esc(short(p))}</span><span class="t-node" aria-hidden="true"></span>
        <span class="t-ja" lang="ja">${esc(kanji(p))}</span><span class="t-status">${status}</span></a></li>`;
    })
    .join('')}</ol></nav>`;
}

function onTimelineKeys(e: KeyboardEvent) {
  const links = [...(e.target as HTMLElement).closest('.timeline')!.querySelectorAll<HTMLAnchorElement>('a')];
  const i = links.indexOf(document.activeElement as HTMLAnchorElement);
  if (i < 0) return;
  const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: links.length - 1 }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  links[Math.max(0, Math.min(links.length - 1, next))].focus();
}

const still = (a: Artifact, cls: string) =>
  a.model.still ? `<img class="${cls}" src="${base}${esc(a.model.still)}" alt="" width="${a.model.stillSize?.width ?? 1600}" height="${a.model.stillSize?.height ?? 116}" loading="lazy" decoding="async" />` : '';

/**
 * A slowly turning preview of the artifact's model. The still is the poster and the fallback; the live
 * render replaces it once loaded. The motion lasts more than 5 s, so a pause control is required (WCAG 2.2.2).
 */
const turntable = (a: Artifact, secondsPerTurn?: number) => `<div class="turntable" data-artifact="${a.id}"${secondsPerTurn ? ` data-turn="${secondsPerTurn}"` : ''}>
    <div class="turntable-view">
      ${still(a, 'still')}
      <div class="turntable-stage" aria-hidden="true"></div>
    </div>
    <button type="button" class="tool turntable-toggle" aria-pressed="false" hidden>${icon('rotate')}<span>Rotate<span class="sr-only"> the ${esc(a.name.en.toLowerCase())}</span></span></button>
  </div>`;

function initTurntables() {
  const boxes = [...document.querySelectorAll<HTMLElement>('.turntable')];
  if (!boxes.length) return;
  boxes.forEach(bindToggle);
  if (!autoTurn) return; // the visitor starts it with the Rotate button
  turntableWatch = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      turntableWatch?.unobserve(e.target);
      void mountTurntable(e.target as HTMLElement).then((v) => {
        if (!v) return;
        v.setSpinning(true);
        e.target.querySelector('.turntable-toggle')?.setAttribute('aria-pressed', 'true');
      });
    }
  }, { rootMargin: '200px' });
  boxes.forEach((b) => turntableWatch!.observe(b));
}

/** The Rotate button starts the turntable (loading it first if needed) or pauses it. Bound once per box. */
function bindToggle(box: HTMLElement) {
  if (box.dataset.bound) return; // a second handler would flip the state back on the same click
  box.dataset.bound = 'true';
  const btn = box.querySelector<HTMLButtonElement>('.turntable-toggle')!;
  btn.hidden = false;
  btn.addEventListener('click', async () => {
    const v = turntableOf.get(box) ?? (await mountTurntable(box));
    if (!v) return;
    v.setSpinning(!v.spinning);
    btn.setAttribute('aria-pressed', String(v.spinning));
  });
}

async function mountTurntable(box: HTMLElement): Promise<ArtifactViewer | null> {
  if (box.dataset.mounted) return null;
  box.dataset.mounted = 'loading';
  const a = artifactById(box.dataset.artifact!)!;
  const { ArtifactViewer, webglSupported } = await import('./viewer');
  const btn = box.querySelector<HTMLButtonElement>('.turntable-toggle')!;
  if (!webglSupported() || !box.isConnected) { btn.hidden = true; return null; } // the still stays
  const v = new ArtifactViewer(box.querySelector<HTMLElement>('.turntable-stage')!, { src: base + a.model.src, annotations: [], reducedMotion, turntable: true, secondsPerTurn: Number(box.dataset.turn) || undefined });
  turntables.push(v);
  try {
    await v.load();
  } catch (err) {
    console.error(err);
    btn.hidden = true;
    return null;
  }
  if (!turntables.includes(v)) return null; // navigated away while loading
  box.dataset.mounted = 'ready';
  turntableOf.set(box, v);
  return v;
}

/** The exhibit's picture on its card, small and labelled: the museum photograph where there is one, else the AI illustration. */
function cardPhoto(p: Photo | MuseumPhoto): string {
  const [badge, rest] = photoLabel(p);
  return `<figure class="card-photo"><img src="${esc(p.srcSmall)}" width="${Math.round(p.width / 2)}" height="${Math.round(p.height / 2)}" alt="${esc(p.alt)}" loading="lazy" decoding="async"><figcaption><span class="${badgeClass(p)}">${esc(badge)}</span> ${esc(rest)}${isMuseum(p) ? ' A comparable object, not the one the model is measured from.' : ''}</figcaption></figure>`;
}

/** One exhibit card: the name opens the exhibition; the turntable previews its model. */
const card = (a: Artifact, withPeriod: boolean) => `<li class="card">
    <a class="card-link" href="#/artifact/${a.id}"><span class="card-name"><span class="ja" lang="ja">${esc(a.name.ja)}</span><span class="en">${esc(cap(a.name.romaji))}, ${esc(a.name.en.toLowerCase())}</span>${withPeriod ? `<span class="card-period">${esc(periodById(a.periodId)!.name.en)}</span>` : ''}<span class="cta">Open exhibition</span></span></a>
    <div class="card-figure">${a.museumPhoto ?? a.photo ? cardPhoto((a.museumPhoto ?? a.photo)!) : ''}${turntable(a)}<span class="card-prov">${esc(assetByPath(a.model.still ?? '')?.label ?? a.model.label)}</span></div></li>`;

// ---------- home ----------
function homeView(): string {
  const open = periods.filter((p) => p.status === 'open').length;
  const byAge = artifacts.slice().sort((a, b) => periodById(a.periodId)!.sortYear - periodById(b.periodId)!.sortYear);
  return `<article class="home" aria-labelledby="home-h">
    <h1 id="home-h" class="display">Weapons of Japan</h1>
    <p class="sub">An educational digital museum of Japanese arms, period by period. ${open} of ${periods.length} periods ${open === 1 ? 'is' : 'are'} open; the dates of the others stay provisional until checked against sources.</p>
    ${timeline(null)}
    <section class="collection" aria-labelledby="collection-h">
      <h2 id="collection-h">The collection <span class="count">${artifacts.length} exhibits</span></h2>
      <ul class="cards">${byAge.map((a) => card(a, true)).join('')}</ul>
    </section>
  </article>`;
}

// ---------- period view ----------
function periodView(p: Period): string {
  const c = new Citations();
  const items = artifactsForPeriod(p.id);
  const open = p.status === 'open';
  return `<article class="period" aria-labelledby="period-h">
    <p class="period-kanji" lang="ja" aria-hidden="true">${esc(p.name.ja)}</p>
    <div class="period-main">
      <h1 id="period-h" class="display">${esc(short(p))}<span class="sr-only"> period, <span lang="ja">${esc(p.name.ja)}</span></span></h1>
      <p class="dates">${esc(p.dates)}${p.datesVerified ? '' : ' <span class="badge">Provisional</span>'}${c.cite(p.sources)}</p>
      ${p.dateNote ? `<p class="date-note"><strong>On the dates:</strong> ${esc(p.dateNote)}</p>` : ''}
      ${open
        ? (p.introduction ?? []).map((t) => `<p>${esc(t)}${c.cite(p.introductionSources)}</p>`).join('')
        : `<p class="notice">This exhibition is in preparation. The dates shown are provisional and have not yet been checked against primary sources.</p>`}
    </div>
    ${open && p.developments?.length
      ? `<aside class="developments" aria-labelledby="dev-h"><h2 id="dev-h">Developments in arms</h2><ul>${p.developments
          .map((d) => `<li>${esc(d.text)}${c.cite(d.sources)}</li>`).join('')}</ul></aside>`
      : ''}
    ${items.length
      ? `<section class="exhibits" aria-labelledby="ex-h"><h2 id="ex-h" class="sr-only">In this exhibition</h2><ul class="cards">${items
          .map((a) => card(a, false)).join('')}</ul></section>`
      : ''}
    ${c.render()}
  </article>`;
}

// ---------- artifact exhibition ----------
// Measured labels follow the museum record's own wording (they live in the data); notes carry the caveats.
// The unit is the key's suffix: lengthCm, calibreMm, weightG.
const UNIT = /(Cm|Mm|G)$/;
const UNIT_TEXT: Record<string, string> = { Cm: ' cm', Mm: ' mm', G: ' g' };
const paramRows = (rec: Record<string, Param>, c: Citations) =>
  Object.entries(rec)
    .map(([k, p]) => {
      const unit = k.match(UNIT)?.[1];
      const label = p.label ?? k.replace(UNIT, '').replace(/([A-Z])/g, ' $1').toLowerCase();
      return `<tr><th scope="row">${esc(label)}</th><td>${p.value.toLocaleString('en')}${unit ? UNIT_TEXT[unit] : ''}</td><td>${esc(p.note)}${p.source ? c.cite([p.source]) : ''}</td></tr>`;
    })
    .join('');

function artifactView(a: Artifact): string {
  const c = new Citations();
  const period = periodById(a.periodId)!;
  const modelAsset = assetByPath(a.model.src);
  return `<article class="exhibit" aria-labelledby="artifact-h">
    <div class="exhibit-grid">
      <section class="stage" aria-label="3D model">
        <div class="viewer" id="viewer" tabindex="0" role="group" aria-roledescription="3D viewer" aria-label="${esc(a.model.alt)} Drag or use the arrow keys to rotate; plus and minus to zoom.">
          <p class="viewer-status" aria-live="polite">Loading the 3D model…</p>
        </div>
        <div class="stage-bar">
          <div class="toolbar" role="toolbar" aria-label="Viewer controls">
            <button type="button" class="tool" data-act="reset">${icon('reset')}<span>Reset view</span></button>
            <button type="button" class="tool" data-act="rotate" aria-pressed="${!reducedMotion}">${icon('rotate')}<span>Auto-rotate</span></button>
            <button type="button" class="tool" data-act="fullscreen">${icon('fullscreen')}<span>Fullscreen</span></button>
            <button type="button" class="tool accent" data-act="turn">${icon('rotate')}<span>360° turn</span></button>
            ${a.clips.map((c) => `<button type="button" class="tool accent" data-act="clip" data-clip="${esc(c.id)}">${icon('play')}<span>${esc(c.button)}</span></button>`).join('')}
          </div>
          <span class="badge warn">${esc(a.model.kind === 'schematic-reconstruction' ? 'Schematic reconstruction' : a.model.kind)}</span>
        </div>
        <p class="provenance">${esc(modelAsset?.label ?? a.model.label)} ${esc(a.model.description)}</p>
      </section>
      <section class="info">
        <p class="crumbs"><a href="#/period/${period.id}">${esc(short(period))} period</a></p>
        <header class="artifact-head">
          <p class="artifact-kanji" lang="ja" aria-hidden="true">${esc(a.name.ja)}</p>
          <div>
            <h1 id="artifact-h" class="artifact-title">${esc(cap(a.name.romaji))}<span class="sr-only"> (<span lang="ja">${esc(a.name.ja)}</span>)</span> <em>${esc(a.name.en)}</em></h1>
            <p class="meta">Pronounced <em>${esc(a.name.pronunciation ?? '')}</em></p>
            <p class="meta">${esc(a.dating)}</p>
          </div>
        </header>
        <p class="lead">${esc(a.summary.text)}${c.cite(a.summary.sources)}</p>
        ${a.museumPhoto ? photoFigure(a.museumPhoto) : ''}
        ${a.photo ? photoFigure(a.photo) : ''}
        <h2 class="label" id="feat-h">${esc(a.featuresHeading)}</h2>
        <ol class="annotations" aria-labelledby="feat-h">${a.annotations
          .map((n, i) => `<li><button type="button" class="ann${i === 0 ? ' active' : ''}" data-ann="${n.id}" aria-expanded="${i === 0}" aria-controls="ann-${n.id}">
              <span class="ann-n" aria-hidden="true">${pad(i + 1)}</span><span class="ann-ja" lang="ja">${esc(n.term.ja)}</span><span class="ann-ro">${esc(n.term.romaji)}</span><span class="ann-en">${esc(n.term.en)}</span></button>
              <p class="ann-text" id="ann-${n.id}"${i === 0 ? '' : ' hidden'}>${esc(n.text)}${c.cite(n.sources)}</p></li>`)
          .join('')}</ol>
        <h2 class="label" id="measure-h">Measurements</h2>
        <table class="measure" aria-labelledby="measure-h"><caption>Published by the museum for the reference object</caption><tbody>${paramRows(a.model.parameters.measured, c)}</tbody></table>
        ${a.sections.map((s) => `<h2 class="label">${esc(s.heading)}</h2><p>${esc(s.text)}${c.cite(s.sources)}</p>`).join('')}
        <details class="params"><summary>Assumed reconstruction parameters (not published; to be verified)</summary>
          <table><tbody>${paramRows(a.model.parameters.assumed, c)}</tbody></table>
        </details>
        ${c.render()}
      </section>
    </div>
    ${turnDialog(a, modelAsset?.label ?? a.model.label)}
    ${a.clips.map(clipDialog).join('')}
  </article>`;
}

const isMuseum = (p: Photo | MuseumPhoto): p is MuseumPhoto => 'museum' in p;
/** Only AI pictures carry the warning colour; a museum photograph is evidence, with its own caveat in the caption. */
const badgeClass = (p: Photo | MuseumPhoto) => (isMuseum(p) ? 'badge' : 'badge warn');

/** The register's label, e.g. "AI-generated illustration. Not a photograph…": its first sentence is the badge. */
function photoLabel(p: Photo | MuseumPhoto): [string, string] {
  const [badge, ...rest] = (assetByPath(p.src)?.label ?? 'AI-generated illustration.').split('. ');
  return [badge.replace(/\.$/, ''), rest.join('. ')];
}

/**
 * A labelled picture: a museum photograph, with its object record linked, or an AI illustration. The label comes
 * from the provenance register, so the page and the register cannot disagree; the caption says how the picture
 * relates to the exhibit.
 */
function photoFigure(p: Photo | MuseumPhoto): string {
  const [badge, rest] = photoLabel(p);
  const m = isMuseum(p) ? p.museum : null;
  const record = m
    ? ` <a href="${esc(m.url)}" rel="noopener">The Met, ${esc(m.title)}</a>, ${esc(m.date)}, accession ${esc(m.accession)}, ${esc(m.credit)}.`
    : '';
  return `<figure class="photo">
    <a href="${esc(p.src)}" aria-label="Open the ${m ? 'photograph' : 'illustration'} at full size"><img src="${esc(p.srcSmall)}" srcset="${esc(p.srcSmall)} ${Math.round(p.width / 2)}w, ${esc(p.src)} ${p.width}w" sizes="(max-width: 60rem) 100vw, 45vw" width="${p.width}" height="${p.height}" alt="${esc(p.alt)}" loading="lazy" decoding="async"></a>
    <figcaption><span class="${badgeClass(p)}">${esc(badge)}</span> ${esc(rest)}${record} ${esc(p.description)}</figcaption>
  </figure>`;
}

/** Seconds per revolution in the 360° dialog: slow enough to read the object, short enough to see it all. */
const TURN_DIALOG_S = 12;

/**
 * A live render of the exhibit's own model, turning about its vertical axis. Unlike an AI clip it
 * shows nothing the model does not contain and loops without a seam. Rendered only while the dialog is open.
 */
function turnDialog(a: Artifact, label: string): string {
  return `<dialog class="clip" id="turn-dialog" aria-labelledby="turn-dialog-h" aria-describedby="turn-dialog-desc">
    <h2 id="turn-dialog-h">360° turn of the 3D model</h2>
    <p><span class="badge warn">${esc(label)}</span></p>
    ${turntable(a, TURN_DIALOG_S)}
    <p id="turn-dialog-desc">A live render of the schematic model shown above, turning about its vertical axis: one full turn every ${TURN_DIALOG_S} seconds, repeating without a break. It shows only what the model contains. ${esc(a.model.alt.replace(/^Interactive 3D model of/, 'The model is'))}</p>
    <form method="dialog"><button class="tool">Close</button></form>
  </dialog>`;
}

function clipDialog(c: Clip): string {
  const asset = assetByPath(c.src);
  const id = `clip-${c.id}`;
  return `<dialog class="clip" id="${id}" aria-labelledby="${id}-h">
    <h2 id="${id}-h">${esc(c.label)}</h2>
    <p><span class="badge warn">${esc(asset?.label ?? 'AI-generated')}</span></p>
    <video controls playsinline${c.loop ? ' loop' : ''} preload="none" width="${c.width}" height="${c.height}" poster="${base}${esc(c.poster)}" data-src="${base}${esc(c.src)}" aria-describedby="${id}-desc"></video>
    <details open><summary>Text description of the video (it has no audio)</summary><p id="${id}-desc">${esc(c.description)}</p></details>
    <form method="dialog"><button class="tool">Close</button></form>
  </dialog>`;
}

async function mountViewer(a: Artifact) {
  const el = document.getElementById('viewer')!;
  const status = el.querySelector<HTMLElement>('.viewer-status')!;
  const { ArtifactViewer, webglSupported } = await import('./viewer'); // three.js loads only for exhibitions
  if (!webglSupported()) {
    el.dataset.state = 'fallback';
    status.textContent = `3D view unavailable: this browser or device does not provide WebGL 2. ${a.model.alt} All information on this page is available without it.`;
    document.querySelectorAll<HTMLButtonElement>('.toolbar [data-act]:not([data-act=clip])').forEach((b) => (b.disabled = true));
    return;
  }
  const v = new ArtifactViewer(el, {
    src: base + a.model.src,
    reducedMotion,
    annotations: a.annotations.map((n) => ({ id: n.id, anchor: n.anchor, label: `${n.term.romaji} (${n.term.en})`, callout: `${n.term.ja}  ${n.term.romaji}` })),
    onProgress: (f) => (status.textContent = `Loading the 3D model… ${Math.round(f * 100)}%`),
    onSelect: (id) => highlight(id, true),
  });
  viewer = v;
  try {
    await v.load();
    if (viewer !== v) return;
    status.textContent = 'The 3D model is ready.';
    status.classList.add('done');
    el.dataset.state = 'ready';
  } catch (err) {
    console.error(err);
    el.dataset.state = 'error';
    status.textContent = 'The 3D model could not be loaded. The written information is unaffected.';
  }
}

/** Opens one annotation's text (disclosure pattern) and marks it active. */
function highlight(id: string, reveal = false) {
  for (const b of document.querySelectorAll<HTMLButtonElement>('.ann')) {
    const on = b.dataset.ann === id;
    b.classList.toggle('active', on);
    b.setAttribute('aria-expanded', String(on));
    document.getElementById(`ann-${b.dataset.ann}`)!.hidden = !on;
    if (on && reveal) b.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
  }
}

function wireExhibit(a: Artifact) {
  document.querySelector('.toolbar')!.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'reset') viewer?.reset();
    if (act === 'rotate' && viewer) {
      viewer.setAutoRotate(!viewer.autoRotate);
      btn.setAttribute('aria-pressed', String(viewer.autoRotate));
    }
    if (act === 'fullscreen') {
      const stage = document.querySelector<HTMLElement>('.stage')!;
      if (document.fullscreenElement) document.exitFullscreen();
      else stage.requestFullscreen?.().then(() => document.getElementById('viewer')?.focus());
    }
    if (act === 'turn') {
      const dlg = document.getElementById('turn-dialog') as HTMLDialogElement;
      const box = dlg.querySelector<HTMLElement>('.turntable')!;
      dlg.showModal();
      bindToggle(box);
      if (!box.dataset.mounted) {
        if (autoTurn) void mountTurntable(box).then((v) => {
          if (!v) return;
          v.setSpinning(true);
          box.querySelector('.turntable-toggle')!.setAttribute('aria-pressed', 'true');
        });
      }
    }
    if (act === 'clip') {
      const dlg = document.getElementById(`clip-${btn.dataset.clip}`) as HTMLDialogElement;
      const video = dlg.querySelector('video')!;
      if (!video.src) video.src = video.dataset.src!; // fetched only on demand
      dlg.showModal();
      dlg.addEventListener('close', () => video.pause(), { once: true });
    }
  });
  document.querySelector('.annotations')!.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.ann');
    if (!btn) return;
    highlight(btn.dataset.ann!);
    viewer?.focus(btn.dataset.ann!);
  });
  void mountViewer(a);
}

// ---------- router ----------
function route() {
  viewer?.dispose();
  viewer = null;
  turntableWatch?.disconnect();
  turntableWatch = null;
  turntables.forEach((t) => t.dispose());
  turntables = [];
  const [, kind, id] = location.hash.replace(/^#\/?/, '#').split(/[#/]/);
  const artifact = kind === 'artifact' ? artifactById(id) : undefined;
  const period = artifact ? periodById(artifact.periodId) : kind === 'period' ? periodById(id) : undefined;
  if ((kind === 'artifact' && !artifact) || (kind === 'period' && !period)) { location.hash = '#/'; return; }

  const view = artifact ? artifactView(artifact) : period ? periodView(period) : homeView();
  app.innerHTML = `${period ? timeline(period.id, true) : ''}<div class="view" id="view" tabindex="-1">${view}</div>`;
  document.title = artifact
    ? `${cap(artifact.name.romaji)} · ${period!.name.en} · Buki Chronicles`
    : period ? `${period.name.en} · Buki Chronicles` : 'Buki Chronicles · Weapons of Japan';
  if (artifact) wireExhibit(artifact);
  else initTurntables();
  // Hash navigation keeps the old scroll position; a new view starts at the top, then takes focus.
  scrollTo(0, 0);
  if (kind) document.getElementById('view')!.focus({ preventScroll: true });
}

document.addEventListener('keydown', (e) => (e.target as HTMLElement).closest?.('.timeline') && onTimelineKeys(e));
// Citation links point at in-page footnotes; keep them out of the hash router.
document.addEventListener('click', (e) => {
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.cite');
  if (!link) return;
  e.preventDefault();
  const target = document.getElementById(link.getAttribute('href')!.slice(1));
  if (!target) return;
  target.tabIndex = -1;
  target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
  target.focus({ preventScroll: true });
});
addEventListener('hashchange', route);
route();
showIntro();
