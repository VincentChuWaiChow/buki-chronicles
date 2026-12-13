// Finds candidate reference objects at The Met for weapon types the collection does not yet show.
// For each type it searches The Met's Collection API, keeps Japanese objects whose title or name
// matches, and records whether each is Open Access (public domain, with an image we may reuse).
// Output: evidence/met-candidates.json. Re-run with `node scripts/met-candidates.mjs`.
// The API is public and needs no key (https://metmuseum.github.io/).
import { writeFileSync } from 'node:fs';

const API = 'https://collectionapi.metmuseum.org/public/collection/v1';
// v1/search was retired on 2026-10-01; v1.1/search is paginated with offset and limit.
const SEARCH = 'https://collectionapi.metmuseum.org/public/collection/v1.1/search';
const MAX_PER_TYPE = 40; // objects fetched per search; enough to find a few matches without hammering the API

// id → search query and a pattern the object's title or name must match (search alone is loose).
const TYPES = [
  { id: 'jomon-arrowhead', q: 'Jomon arrowhead', match: /arrowhead/i, period: /j[oō]mon/i },
  { id: 'yayoi-bronze-blade', q: 'Yayoi bronze', match: /sword|spear|halberd|dagger|blade/i, period: /yayoi/i },
  { id: 'kofun-sword', q: 'Kofun sword', match: /sword|blade|pommel/i, period: /kofun/i },
  { id: 'chokuto', q: 'straight sword Japan', match: /straight|chokut|ken\b|tsurugi/i },
  { id: 'tanto', q: 'tanto', match: /tant[oō]/i },
  { id: 'wakizashi', q: 'wakizashi', match: /wakizashi/i },
  { id: 'odachi', q: 'odachi nodachi', match: /[oō]dachi|nodachi|great sword/i },
  { id: 'nagamaki', q: 'nagamaki', match: /nagamaki/i },
  { id: 'yumi', q: 'Japanese bow yumi', match: /\bbow\b|yumi/i },
  { id: 'yanone', q: 'yanone arrowhead', match: /arrowhead|yanone/i },
  { id: 'ozutsu', q: 'Japanese cannon', match: /cannon|[oō]zutsu|mortar/i },
  { id: 'jitte', q: 'jitte', match: /jitte|jutte/i },
  { id: 'tessen', q: 'war fan tessen', match: /tessen|war fan|iron fan/i },
  { id: 'capture-polearms', q: 'sodegarami sasumata tsukubo', match: /sodegarami|sasumata|tsukub[oō]|capture/i },
  { id: 'kama-yari', q: 'jumonji yari', match: /j[uū]monji|kama|cross-?blade/i },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJSON(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    await sleep(500 * 2 ** attempt); // the API rate-limits bursts
  }
  return undefined; // still failing after backoff: the caller records it as unchecked
}

const out = { checked: new Date().toISOString(), source: { search: SEARCH, objects: `${API}/objects` }, types: {} };
for (const t of TYPES) {
  const search = await getJSON(`${SEARCH}?q=${encodeURIComponent(t.q)}&limit=${MAX_PER_TYPE}`);
  const ids = (search?.objectIDs ?? []).slice(0, MAX_PER_TYPE);
  const found = [];
  const unchecked = [];
  for (const id of ids) {
    const o = await getJSON(`${API}/objects/${id}`);
    await sleep(150);
    if (o === undefined) { unchecked.push(id); continue; }
    if (!o || !/japan/i.test(`${o.culture} ${o.country}`)) continue;
    if (!t.match.test(`${o.title} ${o.objectName}`)) continue;
    if (t.period && !t.period.test(`${o.period} ${o.objectDate} ${o.title}`)) continue;
    found.push({
      objectID: o.objectID, title: o.title, date: o.objectDate, period: o.period, department: o.department,
      dimensions: o.dimensions, isPublicDomain: o.isPublicDomain, hasImage: Boolean(o.primaryImage),
      url: o.objectURL,
    });
  }
  out.types[t.id] = {
    query: t.q, totalHits: search?.total ?? 0, searched: ids.length, matches: found.length,
    openAccessWithImage: found.filter((f) => f.isPublicDomain && f.hasImage).length, unchecked, objects: found,
  };
  console.log(`${t.id}: ${found.length} matches, ${out.types[t.id].openAccessWithImage} open access with image (of ${ids.length} searched${unchecked.length ? `, ${unchecked.length} unchecked` : ''})`);
}
writeFileSync(new URL('../evidence/met-candidates.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
