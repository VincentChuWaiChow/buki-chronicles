// Data-integrity tests: every claim is sourced, every asset has provenance, every annotation anchor exists in its model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const periods = read('src/data/periods.json');
const artifacts = read('src/data/artifacts.json');
const sources = read('src/data/sources.json');
const assets = read('src/data/assets.json');
const pub = (p) => new URL(`../public/${p}`, import.meta.url);

/** Reads the JSON chunk of a GLB (glTF 2.0 binary container). */
function glbJson(path) {
  const buf = readFileSync(path);
  assert.equal(buf.readUInt32LE(0), 0x46546c67, `${path} is not a GLB`);
  const len = buf.readUInt32LE(12);
  assert.equal(buf.readUInt32LE(16), 0x4e4f534a, 'first chunk must be JSON');
  return JSON.parse(buf.subarray(20, 20 + len).toString('utf8'));
}

const allSourceRefs = [
  ...periods.flatMap((p) => [...p.sources, ...(p.introductionSources ?? []), ...(p.developments ?? []).flatMap((d) => d.sources)]),
  ...artifacts.flatMap((a) => [
    ...a.summary.sources,
    ...a.sections.flatMap((s) => s.sources),
    ...a.annotations.flatMap((n) => n.sources),
    ...Object.values(a.model.parameters.measured).map((m) => m.source),
  ]),
];

test('ids are unique', () => {
  for (const list of [periods, artifacts]) {
    const ids = list.map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('every cited source exists and every source is cited', () => {
  for (const id of allSourceRefs) assert.ok(sources[id], `unknown source: ${id}`);
  for (const id of Object.keys(sources)) assert.ok(allSourceRefs.includes(id), `unused source: ${id}`);
  for (const [id, s] of Object.entries(sources)) {
    assert.match(s.url, /^https:\/\//, `${id} needs an https URL`);
    assert.match(s.accessed, /^\d{4}-\d{2}-\d{2}$/, `${id} needs an access date`);
  }
});

test('open periods carry sourced content; planned periods are flagged provisional', () => {
  for (const p of periods) {
    assert.ok(p.sources.length, `${p.id} has no date source`);
    if (p.status === 'open') {
      assert.ok(p.introduction?.length && p.introductionSources?.length, `${p.id} needs a sourced introduction`);
      assert.ok(p.developments.every((d) => d.sources.length), `${p.id} has an unsourced development`);
    } else {
      assert.equal(p.datesVerified, false, `${p.id} is planned but claims verified dates`);
    }
  }
});

test('every artifact claim is sourced and belongs to an open period', () => {
  for (const a of artifacts) {
    const period = periods.find((p) => p.id === a.periodId);
    assert.equal(period?.status, 'open', `${a.id} must belong to an open period`);
    assert.ok(a.summary.sources.length);
    for (const s of a.sections) assert.ok(s.sources.length, `${a.id}/${s.heading} unsourced`);
    for (const n of a.annotations) assert.ok(n.sources.length, `${a.id}/${n.id} unsourced`);
    for (const k of ['ja', 'romaji', 'en', 'pronunciation']) assert.ok(a.name[k], `${a.id} missing name.${k}`);
  }
});

test('every referenced media file exists and has a provenance record with a label', () => {
  for (const a of artifacts) {
    const paths = [a.model.src, a.model.still, ...a.clips.flatMap((c) => [c.src, c.poster]), a.photo?.src, a.photo?.srcSmall, a.museumPhoto?.src, a.museumPhoto?.srcSmall].filter(Boolean);
    for (const p of paths) {
      assert.ok(existsSync(pub(p)), `missing file public/${p}`);
      const rec = assets.find((x) => x.path === p);
      assert.ok(rec, `no provenance record for ${p}`);
      assert.ok(rec.label && rec.rights && rec.origin, `incomplete provenance for ${p}`);
    }
    assert.ok(a.model.label && a.model.alt, `${a.id} model needs a label and alt text`);
  }
  for (const rec of assets) assert.ok(existsSync(pub(rec.path)), `provenance record without file: ${rec.path}`);
});

test('every clip is H.264 at the size its record declares', () => {
  // Higgsfield's 1080p finals arrive as HEVC, which Firefox and many Chrome builds cannot play (D21).
  for (const a of artifacts) for (const c of a.clips) {
    const buf = readFileSync(pub(c.src));
    // The avc1 sample entry (ISO/IEC 14496-12/15): 'avc1', 78 bytes of visual sample entry, then the avcC box,
    // so 'avc1' sits 86 bytes before 'avcC'. (The first 'avc1' in a file is usually a brand in ftyp, not this.)
    const at = buf.indexOf('avcC') - 86;
    assert.ok(at > 0 && buf.toString('latin1', at, at + 4) === 'avc1', `${c.src}: must be H.264 (no avc1 sample entry found)`);
    assert.ok(buf.indexOf('hvc1') < 0 && buf.indexOf('hev1') < 0, `${c.src}: HEVC is not playable in every browser; re-encode to H.264`);
    // Width and height follow 24 bytes of reserved and pre-defined fields.
    assert.deepEqual([buf.readUInt16BE(at + 28), buf.readUInt16BE(at + 30)], [c.width, c.height], `${c.src}: width/height must match the file`);
  }
});

test('AI-generated media is labelled as such', () => {
  for (const rec of assets.filter((r) => r.generation)) {
    assert.match(rec.label, /AI-generated/i, `${rec.path} must be labelled AI-generated`);
  }
  for (const c of artifacts.flatMap((a) => a.clips)) {
    assert.ok(assets.find((r) => r.path === c.src)?.generation, `${c.id}: clips are AI extras and need a generation record`);
    assert.match(c.label, /AI-generated/i, `${c.id}: the dialog title must say AI-generated`);
    assert.ok(c.description.length > 80, `${c.id}: needs a text description`);
  }
  // A looping 360° turn (D21) must be an AI edit of our own model render that passed the acceptance gate.
  for (const a of artifacts) for (const c of a.clips.filter((c) => c.loop)) {
    const g = assets.find((r) => r.path === c.src).generation;
    assert.equal(g.mode, 'video_edit', `${a.id}/${c.id}: a turn clip must restyle our own render, not generate a new shape`);
    assert.match(g.referenceMedia, new RegExp(`models/${a.id}-schematic\\.glb`), `${a.id}/${c.id}: the reference must be this exhibit's model render`);
    const s = g.acceptance;
    assert.ok(s && s.minIoU >= 0.5 && s.framesBelow05 === 0 && s.seamIoU >= 0.85, `${a.id}/${c.id}: acceptance scores missing or failing`);
    assert.match(c.description, /departs from the evidence/, `${a.id}/${c.id}: the description must list where the clip departs from the evidence`);
  }
  for (const a of artifacts.filter((x) => x.photo)) {
    for (const p of [a.photo.src, a.photo.srcSmall]) assert.ok(assets.find((r) => r.path === p)?.generation, `${p}: photos are AI illustrations and need a generation record`);
    assert.ok(a.photo.alt.length > 40 && a.photo.description.length > 80, `${a.id}: photo needs alt text and a statement of where it departs from the evidence`);
  }
});

// evidence/met-photos.json is written by scripts/met-photos.mjs from The Met's Collection API.
test('museum photographs are Open Access, credited, and only stand in where the reference object has none', () => {
  const evidence = read('evidence/met-photos.json');
  for (const a of artifacts) {
    const refs = Object.values(evidence.objects).filter((o) => o.exhibit === a.id && o.role === 'reference');
    assert.ok(refs.length, `${a.id}: its reference object is missing from evidence/met-photos.json`);
    // Captions say The Met publishes no open-access photograph of the reference object; if it ever does, show that one.
    const refWithPhoto = refs.find((o) => o.isPublicDomain && o.primaryImage);
    assert.equal(refWithPhoto, undefined, `${a.id}: Met ${refWithPhoto?.objectID} is the reference object and is Open Access; show it`);
    if (!a.museumPhoto) continue;
    const m = a.museumPhoto.museum;
    assert.match(a.museumPhoto.description, /not the one the model is measured from/, `${a.id}: say the photograph shows another object`);
    const o = evidence.objects[m.objectId];
    assert.ok(o?.role === 'photo' && o.isPublicDomain && o.primaryImage, `Met ${m.objectId} must be Open Access with an image`);
    assert.equal(m.accession, o.accession, `${a.id}: accession must match The Met`);
    assert.equal(m.credit, o.credit, `${a.id}: credit line must match The Met`);
    assert.equal(m.url, o.url, `${a.id}: object URL must match The Met`);
    for (const p of [a.museumPhoto.src, a.museumPhoto.srcSmall]) {
      const rec = assets.find((r) => r.path === p);
      assert.ok(rec?.museum && !rec.generation, `${p}: a museum photograph needs a museum record and no generation record`);
      assert.match(rec.label, /^Museum photograph\./, `${p}: label must start "Museum photograph."`);
      assert.match(rec.rights, /CC0/, `${p}: rights must name CC0`);
    }
    assert.equal(assets.find((r) => r.path === a.museumPhoto.src).museum.image, o.primaryImage, `${a.id}: cut from a different image than The Met's primary image`);
    assert.ok(a.museumPhoto.alt.length > 40, `${a.id}: museum photograph needs alt text`);
  }
});

// src/data.ts casts the JSON to Artifact[] without a compile-time check (exhibits differ in their parameter keys),
// so the shape the UI relies on is checked here instead.
test('artifacts have the shape the UI relies on', () => {
  const forms = new Set(['curved-blade', 'spear-head', 'matchlock']);
  for (const a of artifacts) {
    assert.ok(a.featuresHeading, `${a.id} needs featuresHeading`);
    assert.ok(forms.has(a.model.form), `${a.id}: unknown model.form ${a.model.form}`);
    assert.ok(Array.isArray(a.clips) && Array.isArray(a.annotations) && a.annotations.length, `${a.id}: clips and annotations must be arrays`);
    for (const [k, m] of Object.entries(a.model.parameters.measured)) {
      assert.ok(m.label && m.source && Number.isFinite(m.value), `${a.id}: measured ${k} needs a label, a source and a number`);
    }
    for (const [k, m] of Object.entries(a.model.parameters.assumed)) assert.ok(Number.isFinite(m.value) && m.note, `${a.id}: assumed ${k} needs a number and a note`);
    for (const p of [a.photo, a.museumPhoto].filter(Boolean)) assert.ok(p.width > 0 && p.height > 0, `${a.id}: photo needs its pixel size`);
  }
});

test('every annotation anchor exists in the GLB', () => {
  for (const a of artifacts) {
    const nodes = new Set((glbJson(pub(a.model.src)).nodes ?? []).map((n) => n.name));
    for (const n of a.annotations) assert.ok(nodes.has(n.anchor), `${a.model.src} lacks node ${n.anchor}`);
  }
});

test('models stay within the per-asset size budget (1 MiB)', () => {
  for (const a of artifacts) assert.ok(readFileSync(pub(a.model.src)).length < 1024 * 1024, `${a.model.src} too large`);
});

test('the subset serif font covers every character the content uses, within its size budget', () => {
  const root = new URL('../', import.meta.url);
  const covered = new Set(readFileSync(new URL('src/fonts/shippori-mincho-400-chars.txt', root), 'utf8').trim());
  const files = ['index.html', 'src/main.ts', ...['periods', 'artifacts', 'sources', 'assets'].map((f) => `src/data/${f}.json`)];
  const text = files.map((f) => readFileSync(new URL(f, root), 'utf8')).join('');
  const missing = [...new Set(text)].filter((c) => c.codePointAt(0) > 0x7e && !/\s/.test(c) && !covered.has(c));
  assert.deepEqual(missing, [], `run scripts/subset-font.py: the font lacks ${missing.join('')}`);
  assert.ok(readFileSync(new URL('src/fonts/shippori-mincho-400-subset.woff2', root)).length < 60 * 1024, 'subset font over 60 KiB');
});
