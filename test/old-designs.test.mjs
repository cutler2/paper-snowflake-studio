// Criterion 27: designs saved before a shape could have any size, by the page as it was then, are still exactly the same flakes.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fromData, toData } from '../src/design.js';

// Each design has the SHA-256 of the outline it gave then. Neither may ever be made again.
const SAVED = JSON.parse(await readFile(new URL('old-designs.json', import.meta.url), 'utf8'));
const inMillionths = (v) => Math.round(v * 1e6) / 1e6 || 0; // never -0
const fingerprint = ({ outline }) =>
  createHash('sha256').update(JSON.stringify(outline.map(({ p, edge }) => [...p.map(inMillionths), edge]))).digest('hex');

test('27: designs of versions 1, 2 and 3 give the flakes they always did, also once saved again', () => {
  const seen = { versions: new Set(), shapes: new Set() };
  for (const [i, { outline, design: data }] of SAVED.entries()) {
    const { ok, message, design } = fromData(data);
    assert.ok(ok, `design ${i + 1}: ${message}`);
    assert.equal(fingerprint(design), outline, `design ${i + 1}`);
    assert.equal(fingerprint(fromData(JSON.parse(JSON.stringify(toData(design)))).design), outline, `design ${i + 1}, saved again`);
    seen.versions.add(data.version);
    for (const { type, shape, height, edge } of data.cuts) if (type === 'shape') seen.shapes.add(`${shape} ${height} ${edge}`);
  }
  assert.deepEqual([SAVED.length, [...seen.versions].sort(), seen.shapes.size], [79, [1, 2, 3], 18]);
});
