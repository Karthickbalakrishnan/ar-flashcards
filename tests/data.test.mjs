// Checks content and files. Needs only Node: node tests/data.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(root, f.split(/[?#]/)[0]));
const box = { window: {} };
vm.createContext(box);
vm.runInContext(read('js/data.js'), box);
vm.runInContext(read('js/challenge-data.js'), box);
const D = box.window.ORGANOAR, A = box.window.ORGANOAR_AWARE;

test('10 organs with 71 parts', () => {
  assert.equal(D.LIST.length, 10);
  assert.equal(D.LIST.reduce((n, o) => n + o.hotspots.length, 0), 71);
});
test('each printed card opens the organ it always has', () => {
  assert.deepEqual(D.LIST.map((o) => o.targetIndex + ' ' + o.key).join(','),
    '0 HEART,1 KIDNEYS,2 LIVER,3 LUNGS,4 STOMACH,5 BRAIN,6 MOUTH,7 PANCREAS,8 BLADDER,9 EYE');
});
test('every organ is complete and its files exist', () => {
  for (const o of D.LIST) {
    assert.ok(exists(o.model), o.model); assert.ok(exists(o.thumb), o.thumb);
    assert.ok(D.SUBSTANCES.some((s) => s.id === o.primary), o.key + ' primary');
    for (const s of D.SUBSTANCES) assert.ok(o.mechanisms[s.id], o.key + ' ' + s.id);
    for (const p of ['early', 'mid', 'late']) assert.ok(o.phases[p].length, o.key + ' ' + p);
    assert.equal(new Set(o.hotspots.map((h) => h.id)).size, o.hotspots.length, o.key + ' has a repeated part id');
    for (const h of o.hotspots) {
      assert.ok(h.name && h.note, o.key + ' ' + h.id);
      assert.ok(h.pos.length === 3 && h.pos.every((n) => Math.abs(n) <= 0.6), o.key + ' ' + h.id + ' is outside the model');
    }
    for (const c of o.cards) assert.ok(c.q && c.a, o.key + ' card');
  }
});
test('challenge: one question per organ, all valid', () => {
  assert.equal(A.questions.length, 16);
  assert.deepEqual(A.questions.filter((q) => q.organ).map((q) => q.organ).sort().join(), D.LIST.map((o) => o.key).sort().join());
  for (const q of A.questions) {
    assert.ok(q.q && q.why, q.id);
    if (q.kind === 'myth') assert.equal(typeof q.answer, 'boolean', q.id); else assert.ok(q.options.length >= 2, q.id);
  }
});
test('every fact names a source', () => { for (const f of A.facts) assert.ok(f.src && f.url.startsWith('https://'), f.n); });
test('files named in the pages exist and share one ?v= number', () => {
  const versions = new Set();
  for (const page of ['index.html', 'cards.html']) {
    for (const m of read(page).matchAll(/(?:src|href)="(\.\/[^"]+)"/g)) assert.ok(m[1] === './#schools' || exists(m[1]), page + ': ' + m[1]);
    for (const m of read(page).matchAll(/\?v=(\d+)/g)) versions.add(m[1]);
  }
  for (const m of read('js/scanner.js').matchAll(/\?v=(\d+)/g)) versions.add(m[1]);
  assert.equal(versions.size, 1, 'found ' + [...versions]);
  for (const i of JSON.parse(read('manifest.webmanifest')).icons) assert.ok(exists(i.src), i.src);
  for (const f of ['stage.js', 'scanner.js']) for (const m of read('js/' + f).matchAll(/'(\.\/assets\/vendor\/[^']+)'/g)) assert.ok(exists(m[1]), m[1]);
});
