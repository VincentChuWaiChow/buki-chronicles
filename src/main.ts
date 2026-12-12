import './styles.css';
import {
  periods, periodById, artifactById, artifactsForPeriod, sources, assetByPath,
  type Artifact, type Period, type Param,
} from './data';
import type { ArtifactViewer } from './viewer';

const app = document.getElementById('app')!;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const base = import.meta.env.BASE_URL;
let viewer: ArtifactViewer | null = null;

// ---------- helpers ----------
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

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
    return `<section class="sources" aria-labelledby="sources-h"><h3 id="sources-h">Sources</h3><ol>${this.ids
      .map((id, i) => {
        const s = sources[id];
        return `<li id="ref-${i + 1}"><a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.title)}</a>. ${esc(s.publisher)}. <span class="muted">${esc(s.kind)}; accessed ${esc(s.accessed)}.</span></li>`;
      })
      .join('')}</ol></section>`;
  }
}

const nameBlock = (n: Period['name'], tag = 'h2', id = '') =>
  `<${tag} ${id ? `id="${id}"` : ''} class="name-block"><span class="ja" lang="ja">${esc(n.ja)}</span>` +
  `<span class="en">${esc(n.en)}</span></${tag}>`;

// ---------- intro ----------
function showIntro() {
  if (sessionStorage.getItem('buki-intro-seen')) return;
  const intro = document.createElement('div');
  intro.className = 'intro';
  intro.setAttribute('role', 'dialog');
  intro.setAttribute('aria-modal', 'true');
  intro.setAttribute('aria-labelledby', 'intro-title');
  intro.innerHTML = `
    <div class="intro-inner">
      <p class="intro-kanji" lang="ja" aria-hidden="true">武器</p>
      <h1 id="intro-title">Buki Chronicles</h1>
      <p class="tagline">Weapons of Japan. Centuries of Evolution.</p>
      <button type="button" class="btn primary" data-close>Enter the timeline</button>
    </div>
    <button type="button" class="btn ghost skip" data-close>Skip intro</button>`;
  document.body.append(intro);
  const prev = document.activeElement as HTMLElement | null;
  const close = () => {
    sessionStorage.setItem('buki-intro-seen', '1');
    clearTimeout(timer);
    intro.classList.add('leaving');
    setTimeout(() => intro.remove(), reducedMotion ? 0 : 600);
    (prev && prev !== document.body ? prev : document.querySelector<HTMLElement>('.timeline a[aria-current]'))?.focus();
  };
  intro.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  intro.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      // keep focus inside the dialog while it is open
      const f = [...intro.querySelectorAll<HTMLElement>('button')];
      const i = f.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  });
  const timer = setTimeout(close, 9000);
  intro.querySelector<HTMLElement>('.skip')!.focus();
}

// ---------- timeline ----------
function timeline(activeId: string): string {
  return `<nav class="timeline" aria-label="Historical periods"><ol>${periods
    .map((p) => `<li class="${p.status}"><a href="#/period/${p.id}" ${p.id === activeId ? 'aria-current="page"' : ''}>
        <span class="t-ja" lang="ja">${esc(p.name.ja.replace('時代', ''))}</span>
        <span class="t-en">${esc(p.name.en.replace(' period', ''))}</span>
        <span class="t-status">${p.status === 'open' ? 'Exhibition open' : 'In research'}</span></a></li>`)
    .join('')}</ol></nav>`;
}

function onTimelineKeys(e: KeyboardEvent) {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.timeline a')];
  const i = links.indexOf(document.activeElement as HTMLAnchorElement);
  if (i < 0) return;
  const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: links.length - 1 }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  links[Math.max(0, Math.min(links.length - 1, next))].focus();
}

// ---------- period view ----------
function periodView(p: Period): string {
  const c = new Citations();
  const items = artifactsForPeriod(p.id);
  const body =
    p.status === 'open'
      ? `${(p.introduction ?? []).map((t) => `<p>${esc(t)}${c.cite(p.introductionSources)}</p>`).join('')}
         ${p.developments?.length ? `<h3>Developments in arms</h3><ul class="developments">${p.developments.map((d) => `<li>${esc(d.text)}${c.cite(d.sources)}</li>`).join('')}</ul>` : ''}
         <h3>In this exhibition</h3>
         <ul class="cards">${items.map((a) => `<li><a class="card" href="#/artifact/${a.id}">
            <span class="ja" lang="ja">${esc(a.name.ja)}</span><span class="en">${esc(a.name.romaji)}: ${esc(a.name.en)}</span>
            <span class="muted">${esc(a.dating)}</span><span class="cta">Open exhibition →</span></a></li>`).join('')}</ul>`
      : `<p class="notice">This exhibition is in preparation. The dates shown are provisional and have not yet been checked against primary sources.</p>`;
  return `<article class="period" aria-labelledby="period-h">
    ${nameBlock(p.name, 'h2', 'period-h')}
    <p class="dates">${esc(p.dates)}${p.datesVerified ? '' : ' <span class="badge">provisional</span>'}${c.cite(p.sources)}</p>
    ${p.dateNote ? `<p class="date-note"><strong>On the dates:</strong> ${esc(p.dateNote)}</p>` : ''}
    ${body}
    ${c.render()}
  </article>`;
}

// ---------- artifact exhibition ----------
const paramRows = (rec: Record<string, Param>, c: Citations) =>
  Object.entries(rec)
    .map(([k, p]) => `<tr><th scope="row">${esc(k.replace(/Cm$/, '').replace(/([A-Z])/g, ' $1').toLowerCase())}</th><td>${p.value}${k.endsWith('Cm') ? ' cm' : ''}</td><td>${esc(p.note)}${p.source ? c.cite([p.source]) : ''}</td></tr>`)
    .join('');

function artifactView(a: Artifact): string {
  const c = new Citations();
  const period = periodById(a.periodId)!;
  const modelAsset = assetByPath(a.model.src);
  return `<article class="exhibit" aria-labelledby="artifact-h">
    <p class="crumbs"><a href="#/period/${period.id}">← ${esc(period.name.en)}</a></p>
    <div class="exhibit-grid">
      <section class="stage" aria-label="3D model">
        <div class="viewer" id="viewer" tabindex="0" role="img" aria-label="${esc(a.model.alt)} Drag or use the arrow keys to rotate; plus and minus to zoom.">
          <p class="viewer-status" aria-live="polite">Loading the 3D model…</p>
        </div>
        <div class="toolbar" role="toolbar" aria-label="Viewer controls">
          <button type="button" class="btn" data-act="reset">Reset view</button>
          <button type="button" class="btn" data-act="rotate" aria-pressed="${!reducedMotion}">Auto-rotate</button>
          <button type="button" class="btn" data-act="fullscreen">Fullscreen</button>
          ${a.cinematic ? `<button type="button" class="btn primary" data-act="cinematic">Watch the cinematic</button>` : ''}
        </div>
        <p class="provenance"><span class="badge warn">${esc(modelAsset?.label ?? a.model.label)}</span> ${esc(a.model.description)}</p>
      </section>
      <section class="info">
        ${nameBlock({ ...a.name, en: `${a.name.romaji}: ${a.name.en}` }, 'h2', 'artifact-h')}
        <p class="pron">Pronounced <em>${esc(a.name.pronunciation ?? '')}</em> · ${esc(period.name.en)} (${esc(period.dates)})</p>
        <p class="lead">${esc(a.summary.text)}${c.cite(a.summary.sources)}</p>
        <h3>Features of the blade</h3>
        <ol class="annotations">${a.annotations
          .map((n) => `<li><button type="button" class="ann" data-ann="${n.id}" aria-describedby="ann-${n.id}">
              <span lang="ja">${esc(n.term.ja)}</span> <strong>${esc(n.term.romaji)}</strong> <span class="muted">(${esc(n.term.en)})</span></button>
              <p id="ann-${n.id}">${esc(n.text)}${c.cite(n.sources)}</p></li>`)
          .join('')}</ol>
        ${a.sections.map((s) => `<h3>${esc(s.heading)}</h3><p>${esc(s.text)}${c.cite(s.sources)}</p>`).join('')}
        <details class="params"><summary>Reconstruction parameters: measured and assumed</summary>
          <table><caption>Measured (published by the museum)</caption><tbody>${paramRows(a.model.parameters.measured, c)}</tbody></table>
          <table><caption>Assumed (not published; to be verified)</caption><tbody>${paramRows(a.model.parameters.assumed, c)}</tbody></table>
        </details>
        ${c.render()}
      </section>
    </div>
    ${a.cinematic ? cinematicDialog(a) : ''}
  </article>`;
}

function cinematicDialog(a: Artifact): string {
  const cin = a.cinematic!;
  const asset = assetByPath(cin.src);
  return `<dialog class="cinematic" aria-labelledby="cin-h">
    <h2 id="cin-h">${esc(cin.label)}</h2>
    <p><span class="badge warn">${esc(asset?.label ?? 'AI-generated')}</span></p>
    <video controls playsinline preload="none" poster="${base}${esc(cin.poster)}" data-src="${base}${esc(cin.src)}" aria-describedby="cin-desc"></video>
    <details open><summary>Text description of the video (it has no audio)</summary><p id="cin-desc">${esc(cin.description)}</p></details>
    <form method="dialog"><button class="btn">Close</button></form>
  </dialog>`;
}

async function mountViewer(a: Artifact) {
  const el = document.getElementById('viewer')!;
  const status = el.querySelector<HTMLElement>('.viewer-status')!;
  const { ArtifactViewer, webglSupported } = await import('./viewer'); // three.js loads only for exhibitions
  if (!webglSupported()) {
    el.dataset.state = 'fallback';
    status.textContent = `3D view unavailable: this browser or device does not provide WebGL 2. ${a.model.alt} All information on this page is available without it.`;
    document.querySelectorAll<HTMLButtonElement>('.toolbar [data-act]:not([data-act=cinematic])').forEach((b) => (b.disabled = true));
    return;
  }
  const v = new ArtifactViewer(el, {
    src: base + a.model.src,
    reducedMotion,
    annotations: a.annotations.map((n) => ({ id: n.id, anchor: n.anchor, label: `${n.term.romaji} (${n.term.en})` })),
    onProgress: (f) => (status.textContent = `Loading the 3D model… ${Math.round(f * 100)}%`),
    onSelect: (id) => highlight(id),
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

function highlight(id: string) {
  document.querySelectorAll('.ann').forEach((b) => b.classList.toggle('active', (b as HTMLElement).dataset.ann === id));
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
    if (act === 'cinematic') {
      const dlg = document.querySelector<HTMLDialogElement>('dialog.cinematic')!;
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
  const [, kind, id] = location.hash.replace(/^#\/?/, '#').split(/[#/]/);
  const artifact = kind === 'artifact' ? artifactById(id) : undefined;
  const period = artifact ? periodById(artifact.periodId) : periodById(kind === 'period' ? id : 'kamakura');
  if (!period) { location.hash = '#/'; return; }

  app.innerHTML = `${timeline(period.id)}<div class="view" id="view" tabindex="-1">${artifact ? artifactView(artifact) : periodView(period)}</div>`;
  document.title = artifact ? `${artifact.name.romaji} · ${period.name.en} · Buki Chronicles` : `${period.name.en} · Buki Chronicles`;
  if (artifact) wireExhibit(artifact);
  if (kind) document.getElementById('view')!.focus({ preventScroll: true }); // move focus to new content after navigation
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
