// Checks the museum photographs the exhibits show, and the reference objects their models are measured from,
// against The Met's Collection API. A photograph may be reused only if The Met marks the object public domain
// (Open Access, CC0) and serves the image we cropped. Output: evidence/met-photos.json, which tests/data.test.mjs
// reads. Re-run with `node scripts/met-photos.mjs`.
import { readFileSync, writeFileSync } from 'node:fs';
import { API, getJSON, sleep } from './met-api.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'));
const artifacts = read('artifacts.json');
const sources = read('sources.json');
const metId = (url) => Number(url.match(/metmuseum\.org\/art\/collection\/search\/(\d+)/)?.[1]) || null;

const out = { checked: new Date().toISOString(), source: `${API}/objects`, objects: {} };
const pick = (o) => ({
  objectID: o.objectID, title: o.title, date: o.objectDate, accession: o.accessionNumber, credit: o.creditLine,
  isPublicDomain: o.isPublicDomain, primaryImage: o.primaryImage, url: o.objectURL,
});
for (const a of artifacts) {
  const reference = [...new Set(Object.values(a.model.parameters.measured).map((p) => metId(sources[p.source]?.url ?? '')))].filter(Boolean);
  const photo = a.museumPhoto?.museum.objectId;
  for (const [role, id] of [...reference.map((id) => ['reference', id]), ...(photo ? [['photo', photo]] : [])]) {
    const o = await getJSON(`${API}/objects/${id}`);
    await sleep(150);
    if (!o) throw new Error(`Met object ${id} could not be read`);
    out.objects[id] = { ...pick(o), exhibit: a.id, role };
    console.log(`${a.id} ${role} ${id}: public domain ${o.isPublicDomain}, image ${o.primaryImage ? 'yes' : 'no'}`);
  }
}
writeFileSync(new URL('../evidence/met-photos.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
