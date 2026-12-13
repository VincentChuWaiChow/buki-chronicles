// Keeps docs/research/collection-gaps.md honest: its "in the collection" list must match the data,
// and every Met object it marks Open Access must be Open Access, with an image, in the saved evidence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const doc = file('docs/research/collection-gaps.md');
const artifacts = JSON.parse(file('src/data/artifacts.json'));
const evidence = JSON.parse(file('evidence/met-candidates.json'));

test('the gap note lists exactly the types in the collection', () => {
  const line = doc.match(/^In the collection: (.+)\.$/m);
  assert.ok(line, 'missing the "In the collection:" line');
  const listed = line[1].split(',').map((s) => s.trim()).sort();
  assert.deepEqual(listed, artifacts.map((a) => a.name.romaji).sort());
});

test('every Met object the gap note marks OA is Open Access with an image in the evidence', () => {
  const byId = new Map(Object.values(evidence.types).flatMap((t) => t.objects).map((o) => [o.objectID, o]));
  const claimed = [...doc.matchAll(/Met (\d+) OA/g)].map((m) => Number(m[1]));
  assert.ok(claimed.length > 0, 'expected at least one OA claim');
  for (const id of claimed) {
    const o = byId.get(id);
    assert.ok(o, `Met ${id} is not in evidence/met-candidates.json`);
    assert.ok(o.isPublicDomain && o.hasImage, `Met ${id} is not Open Access with an image`);
  }
});

test('every Met object the gap note cites is in the evidence', () => {
  const photos = JSON.parse(file('evidence/met-photos.json'));
  const byId = new Set([
    ...Object.values(evidence.types).flatMap((t) => t.objects).map((o) => o.objectID),
    ...Object.values(photos.objects).map((o) => o.objectID),
  ]);
  for (const m of doc.matchAll(/Met (\d{4,6})\b/g)) assert.ok(byId.has(Number(m[1])), `Met ${m[1]} is cited but not in the evidence`);
});
