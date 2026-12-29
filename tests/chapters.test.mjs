import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseText } from '../scripts/archive.mjs';
import { cleanInfo } from '../scripts/clean-info.mjs';

test('only explicit Chap markers become public chapters and cleanup preserves them', () => {
  const source = '第1巻/info.txt';
  const input = '001. A\nChap6\nChapter: 2,6\nchap３\n備考: メモ\n出典: 第9話 p.18\n002. B\n出典: 第3話 p.19';
  const manual = {products:{}, appearances:{}};
  const clean = cleanInfo(input,source,1,manual);
  assert.equal(cleanInfo(clean,source,1,manual),clean);
  for (const text of [input,clean]) {
    const issues = [];
    const records = parseText(text,source,issues);
    assert.deepEqual(issues,[]);
    assert.deepEqual(records.get(1).chapters,[2,3,6]);
    assert.equal(records.get(1).notes,'メモ');
    assert.equal(records.get(1).source,'第9話 p.18');
    assert.deepEqual(records.get(2).chapters,[]);
    assert.equal(records.get(2).notes,null);
  }
});

test('invalid chapter numbers are flagged instead of leaking as public notes', () => {
  for (const marker of ['Chap','Chap0','Chap 1.2','Chap2-4','Chap: x','Chap 3,','Chap9007199254740992']) {
    const issues = [];
    const item = parseText('001. A\n'+marker,'info.txt',issues).get(1);
    assert.equal(issues[0]?.code,'invalid-chapter',marker);
    assert.equal(issues[0].severity,'error');
    assert.deepEqual(item.chapters,[]);
    assert.equal(item.notes,null);
  }
});

test('volume one chapter index follows the supplied ten entries after import', async () => {
  const text = await readFile('第1巻/info.txt','utf8');
  const entries = parseText(text, '第1巻/info.txt');
  const catalog = JSON.parse(await readFile('data/catalog.json','utf8'));
  for(const [index,n] of [2,3,3,4,6,6,6,6,7,8].entries()){
    const a = catalog.appearances.find(a=>a.volume===1 && a.number===index+1);
    assert.deepEqual(entries.get(index+1).chapters,[n]);
    assert.deepEqual(a.chapters,[n]);
    assert.equal(a.status,'confirmed');
    assert.equal(a.notes,null);
  }
});
