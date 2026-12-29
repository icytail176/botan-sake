import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const manual = JSON.parse(await readFile('data/manual.json', 'utf8'));
const zh = JSON.parse(await readFile('data/zh-CN.json', 'utf8'));

test('Chinese copy covers the first ten products without replacing names or evidence', () => {
  for (let n = 1; n <= 10; n++) {
    const id = 'v01-' + String(n).padStart(3, '0');
    assert(zh.products[id]?.description?.text, id);
  }
  for (const [id, copy] of Object.entries(zh.products)) {
    const original = manual.products[id];
    assert(original, 'Unknown product for translation: ' + id);
    assert.deepEqual(Object.keys(copy).sort(), ['background','description','tastingNotes','versionNotes'].filter(k => k !== 'description' || original.description));
    for (const key of ['description', 'tastingNotes', 'background']) {
      const entries = [original[key] ?? []].flat();
      const translated = [copy[key] ?? []].flat();
      assert.equal(translated.length, entries.length, id + '/' + key);
      entries.forEach((entry, i) => {
        const cn = translated[i];
        assert(cn.text?.trim() && cn.text !== entry.text, id + '/' + key);
        assert.equal(Boolean(cn.note?.trim()), Boolean(entry.note));
        assert.equal(Boolean(cn.attribution?.trim()), Boolean(entry.attribution));
        if (cn.attribution) assert.doesNotMatch(cn.attribution, /\s{2,}/);
        assert(Object.keys(cn).every(k => ['text','note','attribution'].includes(k)));
      });
    }
    const notes = original.specificationSources.filter(s => s.versionNote);
    assert.deepEqual(Object.keys(copy.versionNotes).sort(), notes.map(s => s.id).sort());
    for (const source of notes) assert(copy.versionNotes[source.id]?.trim(), id + '/' + source.id);
  }
});

test('Chinese specification labels and caveats cover existing rows and retain numeric values', () => {
  const numbers = text => text.match(/\d+(?:\.\d+)?%?/g) ?? [];
  for (const [source, value] of Object.entries(zh.values)) {
    assert.deepEqual(numbers(value), numbers(source), source);
  }
  for (const id of Object.keys(zh.products)) {
    for (const row of Object.values(manual.products[id].specifications ?? {}).filter(Boolean)) {
      assert(zh.labels[row.label]?.trim(), id + '/' + row.label);
      if (row.note) assert(zh.notes[row.note]?.trim(), id + '/' + row.note);
    }
  }
});
