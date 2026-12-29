import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const home=process.env.BOTAN_TEST_URL ?? 'http://127.0.0.1:4321/botan-sake/';
const target=new URL(home);
assert.equal(target.pathname,'/botan-sake/','Browser checks require the project base path');
assert(['http:','https:'].includes(target.protocol));
const online=!['127.0.0.1','localhost'].includes(target.hostname);
const screenshots=`reports/screenshots/${online?'online':'local'}`;
const canonicalHome='https://icytail176.github.io/botan-sake/';
const results=[];
const photoFolder = 'src/assets/product-photos';
const editedPhotos = new Set(await readdir(photoFolder));
const verifiedFiles = new Set();

async function checkName(element, name) {
  assert.equal(await element.innerText(), name);
  const layout = await element.evaluate(el => {
    const phrases = Array.from(el.querySelectorAll('.name-phrase'), part => {
      const range = document.createRange();
      range.selectNodeContents(part);
      const lines = Array.from(range.getClientRects());
      const fits = lines.reduce((sum, line) => sum + line.width, 0) <= el.clientWidth;
      return { text: part.textContent, splitDespiteSpace: fits && lines.length > 1 };
    });
    return { phrases, overflow: el.scrollWidth > el.clientWidth };
  });
  assert(!layout.overflow, `Name overflow: ${name}`);
  assert.deepEqual(layout.phrases.map(p => p.text), name.split(/\s+/u).filter(s => s.includes('・')));
  assert(!layout.phrases.some(p => p.splitDespiteSpace), `Unnecessary phrase break: ${name}`);
}

async function checkNotes(page, specifications) {
  const notes = specifications.map(([, spec]) => spec.note).filter(Boolean);
  const rendered = await page.locator('.product-specifications .specification-note').allInnerTexts();
  assert.deepEqual(rendered.sort(), [...new Set(notes)].sort(), 'Each distinct note appears once per product');
  for (const [key, spec] of specifications) {
    const row = page.locator(`[data-specification="${key}"]`);
    const id = await row.locator('td').getAttribute('aria-describedby');
    const marker = await row.locator('th').getAttribute('data-note-mark');
    const inline = row.locator('.specification-note');
    if (spec.note && notes.filter(n => n === spec.note).length > 1) {
      assert(id && marker, `Missing shared note marker: ${key}`);
      const note = page.locator(`.specification-note[id="${id}"]`);
      assert.equal(await note.innerText(), spec.note);
      assert.equal(await note.getAttribute('data-note-mark'), marker);
      assert.equal(await inline.count(), 0);
    } else {
      assert.equal(id, null);
      assert.equal(marker, null);
      assert.deepEqual(await inline.allInnerTexts(), spec.note ? [spec.note] : []);
    }
  }
}

async function checkProductPhoto(page, product, thumbnail) {
  const photo = page.locator('.detail-photo .product-square a');
  const src = await photo.locator('img').getAttribute('src');
  const asset = product.images[0];
  const file = `${asset.hash}.webp`;
  assert.equal(await photo.getAttribute('href'), src);
  assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'),
    new URL(thumbnail, canonicalHome).href);
  if (!editedPhotos.has(file)) {
    assert.equal(src, `/botan-sake/${asset.path}`);
    assert.equal(thumbnail, `/botan-sake/${product.thumbnail.path}`);
    return;
  }

  // Compare the file that opens in the viewer to the exact local white-background copy.
  for (const url of [src, thumbnail]) assert(url.startsWith(target.pathname));
  if (!verifiedFiles.has(src)) {
    const response = await page.request.get(new URL(src, home).href);
    assert.equal(response.status(), 200);
    assert((await response.body()).equals(await readFile(`${photoFolder}/${file}`)), product.id);
    verifiedFiles.add(src);
  }

  await photo.click();
  const image = page.locator('#lightbox-image');
  await image.evaluate(i => i.decode());
  assert.equal(new URL(await image.getAttribute('src')).pathname, src);
  assert(await image.evaluate(i => {
    const view = i.parentElement;
    return i.width <= view.clientWidth && i.height <= view.clientHeight &&
      view.scrollWidth === view.clientWidth && view.scrollHeight === view.clientHeight;
  }), 'Product preview should start with the full photo visible');
  await image.click();
  assert.equal(await page.locator('#lightbox-size').getAttribute('aria-pressed'), 'true');
  assert(await image.evaluate(i => {
    const view = i.parentElement;
    return i.naturalWidth === i.width && i.naturalHeight === i.height &&
      Math.abs(view.scrollWidth - view.clientWidth - 2 * view.scrollLeft) <= 2 &&
      Math.abs(view.scrollHeight - view.clientHeight - 2 * view.scrollTop) <= 2;
  }), 'Original size should centre the product');
  await page.locator('#lightbox-close').focus();
  await page.keyboard.press('Tab');
  assert(await page.locator('.lightbox-scroll').evaluate(e => e === document.activeElement));
  await page.keyboard.press('Tab');
  assert(await page.locator('#lightbox-size').evaluate(e => e === document.activeElement));
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#lightbox-size').getAttribute('aria-pressed'), 'false');
  await page.keyboard.press('Escape');
  assert(await photo.evaluate(a => a === document.activeElement));
}

async function loadImages(page,selector){
 // Scroll as a reader would: longer NV specifications put lazy scenes beyond
 // the initial loading threshold. decode() alone does not start a lazy image.
 for(const img of await page.locator(selector).all()){
  await img.scrollIntoViewIfNeeded();await img.evaluate(i=>i.decode());
 }
 await page.evaluate(()=>scrollTo(0,0));
}
const catalog=JSON.parse(await readFile('data/catalog.json','utf8'));
const products=[...catalog.products].sort((a,b)=>{const x=catalog.appearances.find(p=>p.productId===a.id),y=catalog.appearances.find(p=>p.productId===b.id);return x.volume-y.volume || x.number-y.number;});
const zh = JSON.parse(await readFile('data/zh-CN.json','utf8'));

async function checkChinese(page, width) {
  const root = home + 'zh/';
  const jaLink = page.locator('.language-switch a[hreflang="ja"]');
  const zhLink = page.locator('.language-switch a[hreflang="zh-Hans"]');
  const fits = async () => assert(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('.site-header, .specification-table, .product-reading')].every(el =>
      el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)
  ), 'Chinese layout overflow ' + page.url() + ' at ' + width);
  await zhLink.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(root);
  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-Hans');
  assert.match(await page.locator('.intro .eyebrow').innerText(), /牡丹的酒记/);
  assert.match(await page.locator('.brand').innerText(), /ぼたんの酒手帖/);
  assert.equal(await zhLink.getAttribute('aria-current'), 'page');
  await fits();
  await loadImages(page, '.sake-card img');
  assert.deepEqual(await page.locator('.sake-card h3').allInnerTexts(), products.map(p => p.name));
  await page.screenshot({path: `${screenshots}/zh-home-${width}.png`, fullPage:true});
  await page.locator('.intro-link').click();
  await page.getByRole('button', {name:'葡萄酒', exact:true}).click();
  await page.locator('#search').fill('ナチュレ');
  await page.locator('#volume').selectOption('1');
  assert.equal(await page.locator('.sake-card:visible').count(), 1);
  assert.match(await page.locator('#result-count').innerText(), /找到 1 款/);
  const filters = new URL(page.url());
  assert.equal(filters.hash, '#catalog');
  await jaLink.click();
  await page.waitForURL(home + filters.search + filters.hash);
  assert.equal(await page.locator('#search').inputValue(), 'ナチュレ');
  assert.equal(await page.locator('#volume').inputValue(), '1');
  assert.equal(await page.locator('[data-filter][aria-pressed=true]').innerText(), 'ワイン');
  await zhLink.click();
  await page.waitForURL(filters.href);
  await page.locator('.sake-card:visible a').click();
  await page.waitForURL(root + 'sake/v01-004/');
  await page.locator('.specification-citations a').first().click();
  await page.waitForURL(/#reference-1$/);
  await jaLink.click();
  await page.waitForURL(home + 'sake/v01-004/#reference-1');
  await zhLink.click();
  await page.waitForURL(root + 'sake/v01-004/#reference-1');
  await page.locator('.breadcrumb a').click();
  await page.waitForURL(root + '#catalog');
  await page.locator('#search').fill('nothing-found-here');
  assert.match(await page.locator('#empty-state').innerText(), /没有找到/);
  await page.locator('#reset-filters').click();
  assert.equal(await page.locator('.sake-card:visible').count(), products.length);

  for (const p of products) {
    const path = 'sake/' + p.id + '/';
    await page.goto(root + path);
    await loadImages(page, 'img[src]');
    await fits();
    await checkName(page.locator('h1'), p.name);
    assert.equal(await jaLink.getAttribute('href'), '/botan-sake/' + path);
    const appearances = catalog.appearances.filter(a=>a.productId===p.id);
    assert.deepEqual(await page.locator('.chapter-link').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),
      appearances.flatMap(a=>a.chapters.map(n=>`/botan-sake/zh/?volume=${a.volume}&chapter=${n}#catalog`)));
    assert.equal(await page.locator('.appearance-volumes').innerText(),
      '出自：' + [...new Set(appearances.map(a => a.volume))].map(v => `第${v}卷`).join('、'));
    assert.deepEqual(await page.locator('.scene-gallery img').evaluateAll(list=>list.map(el=>el.getAttribute('src'))),
      appearances.flatMap(a=>a.scenes.map(s=>'/botan-sake/'+s.path)));
    if (p.url) assert.equal(await page.locator('.external-link').getAttribute('href'), p.url);
    assert.deepEqual(await page.locator('.specification-sources a').evaluateAll(list=>list.map(el=>el.getAttribute('href'))),
      p.specificationSources.map(s=>s.url));
    const translation = zh.products[p.id];
    if (!translation) {
      assert.match(await page.locator('main').innerText(), /日文原文/);
      continue;
    }
    const rows = Object.entries(p.specifications).filter(([,v])=>v);
    await checkNotes(page, rows.map(([k,s])=>[k, {...s, note:s.note && zh.notes[s.note]}]));
    for(const [key,spec] of rows) {
      const row = page.locator('[data-specification="' + key + '"]');
      assert.equal(await row.locator('th').textContent(), zh.labels[spec.label]);
      assert.equal(await row.locator('.specification-value').textContent(), zh.values[spec.value] ?? spec.value);
    }
    const prose = [translation.description, ...translation.tastingNotes, ...translation.background].filter(Boolean);
    const original = [p.description, ...p.tastingNotes, ...p.background].filter(Boolean);
    const text = await page.locator('main').innerText();
    for(const [i,entry] of prose.entries()) {
      const el = page.locator('[data-sourced-text]').nth(i);
      assert((await el.textContent()).startsWith(entry.text));
      if (entry.note) assert(text.includes(entry.note));
      if (entry.attribution) assert(text.includes(entry.attribution));
      assert.deepEqual(await el.locator('a').evaluateAll(list=>list.map(a=>a.hash)),
        original[i].sourceIds.map(id=>'#reference-'+(p.specificationSources.findIndex(s=>s.id===id)+1)));
    }
    for(const note of Object.values(translation.versionNotes)) assert(text.includes(note));
    if(['v01-004','v01-006'].includes(p.id)) {
      await page.screenshot({path: `${screenshots}/zh-${p.id}-${width}.png`,fullPage:true});
    }
  }

  await page.goto(root + 'sake/v01-005/');
  await page.getByRole('link',{name:/下一款/}).click();
  await page.waitForURL(root + 'sake/v01-006/');
  await page.locator('.scene-gallery a').first().click();
  await page.getByRole('button',{name:'查看原图'}).click();
  assert.equal(await page.locator('#lightbox-size').innerText(),'适应屏幕');
  await page.keyboard.press('Escape');
  await page.getByRole('link',{name:/上一款/}).click();
  await page.waitForURL(root + 'sake/v01-005/');
  await page.locator('.site-header nav a').click();
  await page.waitForURL(root + 'about/');
  await fits();
  assert.equal(await page.locator('h1').innerText(),'关于本站');
  await jaLink.click();
  await page.waitForURL(home + 'about/');
  await page.goto(home + '404.html');
  await zhLink.click();
  await page.waitForURL(root + '404/');
  await fits();
  await page.locator('.brand').click();
  await page.waitForURL(root);
}

async function checkChapters(page, width) {
  const root = home + 'zh/';
  const chapter = n => page.locator(`[data-chapter="${n}"]`);
  const names = () => page.locator('.sake-card:visible h3').allInnerTexts();
  const expected = n => products.filter(p => catalog.appearances.some(a =>
    a.productId === p.id && a.chapters.includes(n))).map(p => p.name);
  const chapters = [...new Set(catalog.appearances.flatMap(a=>a.chapters))].sort((a,b)=>a-b);
  assert.deepEqual(await page.locator('[data-chapter]').allTextContents(), chapters.map(String));
  for (const n of chapters) {
    await chapter(n).click();
    assert.equal(await chapter(n).getAttribute('aria-pressed'), 'true');
    assert.equal(new URL(page.url()).searchParams.get('chapter'), String(n));
    assert.deepEqual(await names(), expected(n));
  }
  if (await chapter(6).getAttribute('aria-pressed') === 'true') await chapter(6).click();
  await chapter(6).focus();
  await page.keyboard.press('Enter');
  assert.deepEqual(await names(), expected(6));
  assert(await page.locator('.chapter-index').evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.locator('#catalog').evaluate(el => el.scrollIntoView({behavior:'instant'}));
  await page.screenshot({ path: `${screenshots}/zh-chapter-6-${width}.png` });
  await page.getByRole('button',{name:'烧酒',exact:true}).click();
  await page.locator('#volume').selectOption('1');
  await page.locator('#search').fill('孤独');
  assert.deepEqual(await names(),['百年の孤独']);
  await page.locator('.language-switch [hreflang=ja]').click();
  await page.waitForURL(url=>url.pathname===target.pathname && url.searchParams.get('chapter')==='6');
  assert.equal(await page.locator('#volume').inputValue(),'1');
  assert.deepEqual(await names(),['百年の孤独']);
  await page.reload();
  assert.deepEqual(await names(),['百年の孤独']);
  await page.locator('.sake-card:visible a').click();
  await page.waitForURL(home+'sake/v01-006/');
  await page.goBack();
  assert.deepEqual(await names(),['百年の孤独']);
  await chapter(6).click();
  assert.equal(new URL(page.url()).searchParams.has('chapter'), false);
  assert.equal(await page.locator('#search').inputValue(),'孤独');
  await chapter(2).click();
  assert(await page.locator('#empty-state').isVisible());
  await page.locator('#reset-filters').click();
  assert.equal(new URL(page.url()).search,'');
  assert.equal(await page.locator('[data-chapter][aria-pressed=true]').count(),0);
  assert.equal((await names()).length,products.length);
  for (const [base, label] of [[home,'第6話'],[root,'第6话']]) {
    await page.goto(base+'sake/v01-006/');
    const link=page.locator('.chapter-link').first();
    assert((await link.innerText()).startsWith(label));
    await link.click();
    await page.waitForURL(base+'?volume=1&chapter=6#catalog');
    assert.deepEqual(await names(),expected(6));
    assert.equal(await chapter(6).getAttribute('aria-pressed'),'true');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.goto(root+'?chapter=unknown#catalog');
  assert.equal((await names()).length,products.length);
}

await mkdir(screenshots,{recursive:true});
try {
 for(const width of [320,375,390,768,1440]) {
  const context=await browser.newContext({ viewport:{width,height:1000}, colorScheme:'dark' });
  const page=await context.newPage();const errors=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failed.push(`${r.status()} ${r.url()}`);});
  await page.goto(home,{waitUntil:'networkidle'});
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),canonicalHome);
  assert.match(await page.title(),/ぼたんの酒手帖/);
  assert.equal(await page.locator('html').getAttribute('lang'),'ja');
  await page.keyboard.press('Tab');assert.equal(await page.locator('.skip-link').evaluate(a=>a===document.activeElement),true);await page.locator('.intro .eyebrow').click();
  await loadImages(page,'.sake-card img');
  assert(!/\bv\d{2}-\d{3}\b|\b00[1-9]\b|\b010\b/.test(await page.locator('.sake-grid').innerText()));
  for (const [i, product] of products.entries()) {
    await checkName(page.locator('.sake-card h3').nth(i), product.name);
  }
  const thumbnails = new Map(await page.locator('.card-link').evaluateAll(links =>
    links.map(link => [new URL(link.href).pathname, link.querySelector('img')?.getAttribute('src')])));
  assert.equal(thumbnails.size, products.length);
  for (const p of products.filter(p => editedPhotos.has(`${p.images[0]?.hash}.webp`))) {
    const image = page.locator(`.card-link[href="/botan-sake/sake/${p.id}/"] img`);
    assert(await image.evaluate(img => {
      const canvas = document.createElement('canvas');
      const w = canvas.width = img.naturalWidth, h = canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const white = (x, y, width, height) =>
        ctx.getImageData(x, y, width, height).data.every(v => v >= 248);
      const side = Math.floor(w / 5);
      return w === h && white(0, 0, w, 2) && white(0, h - 2, w, 2) &&
        white(0, 0, side, h) && white(w - side, 0, side, h) && !white(side, 0, w - side * 2, h);
    }), `Thumbnail has a border, tinted background, or missing product: ${p.id}`);
  }
  const info=await page.evaluate(()=>({ viewport:innerWidth, page:document.documentElement.scrollWidth, columns:getComputedStyle(document.querySelector('.sake-grid')).gridTemplateColumns.split(' ').length, colorScheme:getComputedStyle(document.documentElement).colorScheme, square:[...document.querySelectorAll('.product-square')].every(e=>Math.abs(e.getBoundingClientRect().width-e.getBoundingClientRect().height)<1), images:[...document.images].filter(i=>i.hasAttribute('src')).every(i=>i.complete&&i.naturalWidth>0), contain:[...document.querySelectorAll('.product-square img')].every(e=>getComputedStyle(e).objectFit==='contain'), white:[...document.querySelectorAll('.product-square')].every(e=>getComputedStyle(e).backgroundColor==='rgb(255, 255, 255)') }));
  assert(info.page<=width,`Home overflow ${width}: ${info.page}`);assert.equal(info.columns,width<700?2:width<=1050?3:4);assert(info.square&&info.contain&&info.images&&info.white);assert.equal(info.colorScheme,'light');
  assert.equal(await page.locator('.uncertain-tag').count(),catalog.products.filter(p=>catalog.appearances.some(a=>a.productId===p.id&&a.status!=='confirmed')).length);
  assert.equal(await page.locator('#result-count').textContent(),`全 ${products.length} 銘柄を表示`);
  assert.equal(await page.locator('.site-header nav a').count(),1);
  assert.equal(await page.locator('.site-header nav').innerText(),'この手帖について');
  assert.equal(await page.locator('.brand').getAttribute('href'),'/botan-sake/');
  await page.locator('.brand').focus();
  assert.equal(await page.locator('.brand').evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
  const selectStyles=await page.locator('select').evaluateAll(es=>es.map(e=>({appearance:getComputedStyle(e).appearance,position:getComputedStyle(e).backgroundPosition,size:getComputedStyle(e).backgroundSize,padding:parseFloat(getComputedStyle(e).paddingRight),width:e.clientWidth,right:e.getBoundingClientRect().right})));
  for(const style of selectStyles){assert.equal(style.appearance,'none');assert(style.position.includes('18px')&&style.position.includes('50%'));assert.equal(style.size,'12px 8px');assert(style.padding>=44);assert(style.right<=width);}
  await page.locator('#volume').focus();
  assert(await page.locator('#volume').evaluate(e=>e===document.activeElement && e instanceof HTMLSelectElement && !e.disabled));
  await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
  assert(await page.locator('#volume').evaluate(e=>e===document.activeElement),'Select keyboard focus remains reachable');
  // macOS Chrome's native popup does not commit arrow-key choices through this
  // automation environment, even on an unstyled standalone select. Record the
  // limitation; do not turn selectOption into evidence of keyboard selection.
  await page.locator('#volume').selectOption('all');
  await page.locator('.intro .eyebrow').click();
  await page.screenshot({path:`${screenshots}/home-${width}.png`,fullPage:true});
  await page.locator('#search').fill('ブリュット・ナチュレ NV');assert.equal(await page.locator('.sake-card:visible').count(),1);
  await page.locator('#volume').selectOption('1');
  await page.locator('#reset-filters').click();
  assert.equal(await page.locator('.sake-card:visible').count(),products.length);
  assert.equal(await page.locator('#search').inputValue(),'');
  assert.equal(await page.locator('#volume').inputValue(),'all');
  assert.equal(new URL(page.url()).search,'');
  assert(await page.locator('#reset-filters').isHidden());
  await page.getByRole('button',{name:'ワイン',exact:true}).click();
  assert.equal(await page.locator('.sake-card:visible').count(),products.filter(p=>p.category==='ワイン').length);
  assert(await page.locator('.sake-card:visible').filter({hasText:'カヴァ ヴィーニャ・アデライダ'}).isVisible());
  await page.getByRole('button',{name:'すべて',exact:true}).click();
  await page.locator('#search').fill('ちちぶ');assert.equal(await page.locator('.sake-card:visible').count(),0); // kanji readings are not invented
  await page.locator('#search').fill('秩父');assert.equal(await page.locator('.sake-card:visible').count(),3);assert.equal(await page.locator('#result-count').textContent(),`${products.length} 銘柄中 3 銘柄を表示`);
  await page.locator('#search').fill('ﾊﾟﾝｸipa');assert.equal(await page.locator('.sake-card:visible').count(),1);
  await page.locator('#search').fill('');await page.getByRole('button',{name:'ビール',exact:true}).click();assert.equal(await page.locator('.sake-card:visible').count(),3);
  await page.locator('#volume').selectOption('1');assert.equal(await page.locator('.sake-card:visible').count(),3);
  await page.locator('.sake-card:visible a').first().click();await page.waitForURL(/sake\/v01-002/);
  await page.locator('.scene-gallery a').first().click();assert(await page.locator('#image-dialog').isVisible());await page.locator('#lightbox-image').evaluate(i=>i.decode());
  const lightbox=await page.locator('#lightbox-image').evaluate(i=>({width:i.naturalWidth,height:i.naturalHeight,renderedWidth:i.width,renderedHeight:i.height}));assert(Math.abs(lightbox.renderedWidth/lightbox.renderedHeight-lightbox.width/lightbox.height)<.01);
  await page.getByRole('button',{name:'原寸で見る',exact:true}).click();assert.equal(await page.locator('#lightbox-size').getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'画像プレビューを閉じる'}).click();assert(!(await page.locator('#image-dialog').isVisible()));
  await page.locator('.scene-gallery a').first().focus();await page.keyboard.press('Enter');
  for(let n=0;n<4;n++){await page.keyboard.press('Tab');assert(await page.locator('#image-dialog').evaluate(d=>d.contains(document.activeElement)),'Focus escaped modal');}
  await page.keyboard.press('Escape');assert(!(await page.locator('#image-dialog').isVisible()));
  assert(await page.locator('.scene-gallery a').first().evaluate(a=>a===document.activeElement));
  await page.locator('.scene-gallery a').first().click();await page.mouse.click(2,2);assert(!(await page.locator('#image-dialog').isVisible()),'Backdrop did not close');
  assert(await page.locator('.scene-gallery a').first().evaluate(a=>a===document.activeElement));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.goBack();assert.equal(await page.locator('.sake-card:visible').count(),3);assert.equal(await page.locator('[data-filter="ビール"]').getAttribute('aria-pressed'),'true');
  await page.locator('#search').fill('zzzz-nonexistent');assert(await page.locator('#empty-state').isVisible());await page.getByRole('button',{name:'絞り込みをリセット'}).click();assert.equal(await page.locator('.sake-card:visible').count(),products.length);
  await page.goto(`${home}sake/v01-001/`,{waitUntil:'networkidle'});
  await loadImages(page,'.detail-photo img,.scene-gallery img');
  await page.screenshot({path:`${screenshots}/detail-${width}.png`,fullPage:true});
  await page.locator('.scene-gallery a').click();await page.screenshot({path:`${screenshots}/lightbox-${width}.png`});
  await page.getByRole('button',{name:'原寸で見る',exact:true}).click();
  const scrollable=await page.locator('.lightbox-scroll').evaluate(e=>({scroll:e.scrollHeight,client:e.clientHeight}));
  assert(scrollable.scroll>scrollable.client,'Portrait image can scroll at its original size');
  await page.locator('.lightbox-scroll').evaluate(e=>e.scrollTo(0,e.scrollHeight));
  assert(await page.locator('.lightbox-scroll').evaluate(e=>e.scrollTop>0));await page.getByRole('button',{name:'画像プレビューを閉じる'}).click();
  await page.locator('.back-to-catalog').click();await page.waitForURL(/#catalog$/);assert.equal(await page.locator('.sake-card:visible').count(),products.length);
  // Every static detail route, including the longest name, fits and loads its images.
  for(const [index,product] of products.entries()) {
   await page.goto(`${home}sake/${product.id}/`,{waitUntil:'networkidle'});
   await loadImages(page,'img[src]');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Detail overflow ${width}/${product.id}`);
   assert(await page.evaluate(()=>[...document.images].filter(i=>i.hasAttribute('src')).every(i=>i.complete&&i.naturalWidth>0)));
   await checkName(page.locator('h1'), product.name);
   if(product.id==='v01-004')assert(!(await page.locator('main').innerText()).includes('レセルバ'),'Obsolete Reserva name on NV detail');
   assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),`${canonicalHome}sake/${product.id}/`);
   if(product.url)assert.equal(await page.locator('.external-link').getAttribute('href'),product.url);
   assert(!/rogergoulart\.ne\.jp|image-host|wsrv\.nl/.test(await page.content()));
   const appearances=catalog.appearances.filter(a=>a.productId===product.id),actual=[];
   for(const image of await page.locator('.scene-gallery img').all())actual.push(await image.getAttribute('src'));
   assert.deepEqual(actual,appearances.flatMap(a=>a.scenes.map(s=>`/botan-sake/${s.path}`)));
   await checkProductPhoto(page, product, thumbnails.get(new URL(page.url()).pathname));
   assert.equal(await page.locator('.breadcrumb a').getAttribute('href'), '/botan-sake/#catalog');
   if(appearances.every(a=>a.status==='confirmed'))assert(!/照合未確認|識別未確定|銘柄は要確認|確認済み|不确定|同定が未確定/.test(await page.locator('main').innerText()),`Stale status ${product.id}`);
   if(!product.category)assert.equal(await page.locator('.detail-category').count(),0);
   const visibleText=await page.locator('main').innerText();
   assert(!/\bv\d{2}-\d{3}\b|\b00[1-9]\b|\b010\b|資料番号|話数|ページは未登録|\bChap\d+|页码|出典/.test(visibleText),`Internal/source metadata visible ${product.id}`);
   assert.deepEqual(await page.locator('.chapter-link').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),
     appearances.flatMap(a=>a.chapters.map(n=>`/botan-sake/?volume=${a.volume}&chapter=${n}#catalog`)));
   assert.equal(await page.locator('.appearance-volumes').innerText(),`登場巻：${[...new Set(appearances.map(a=>a.volume))].map(v=>`第${v}巻`).join('、')}`);
   const modules={description:product.description?[product.description]:[],tastingNotes:product.tastingNotes,background:product.background};
   for(const [field,entries]of Object.entries(modules)){
    const module=page.locator(`[data-module="${field}"]`);assert.equal(await module.count(),entries.length?1:0);
    if(!entries.length)continue;
    assert(await module.evaluate(e=>e.scrollWidth<=e.clientWidth && e.getBoundingClientRect().right<=innerWidth));
    const paragraphs=module.locator('[data-sourced-text]');assert.equal(await paragraphs.count(),entries.length);
    for(const [i,entry]of entries.entries()){
     const paragraph=paragraphs.nth(i);assert((await paragraph.innerText()).startsWith(entry.text));
     if(entry.attribution)assert((await module.innerText()).includes(entry.attribution));
     if(entry.note)assert((await module.innerText()).includes(entry.note));
     for(const id of entry.sourceIds){const n=product.specificationSources.findIndex(s=>s.id===id)+1;assert.equal(await paragraph.locator(`a[href="#reference-${n}"]`).count(),1);}
    }
   }
   const specifications=Object.entries(product.specifications).filter(([,s])=>s!==null);
   await checkNotes(page, specifications);
   assert.equal(await page.locator('.specification-table tr').count(),specifications.length);
   assert.equal(await page.locator('.product-specifications').count(),specifications.length?1:0);
   if(!specifications.length)assert.equal(await page.locator('.product-detail').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),1,'Missing-spec page must collapse to a single column');
   for(const [key,spec] of specifications){
    const row=page.locator(`[data-specification="${key}"]`);
    assert.equal(await row.locator('th').innerText(),spec.label);assert.equal(await row.locator('.specification-value').innerText(),spec.value);
    assert(await row.evaluate(e=>e.getBoundingClientRect().right<=innerWidth && e.scrollWidth<=e.clientWidth),'Specification row overflow');
    for(const id of spec.sourceIds){const n=product.specificationSources.findIndex(s=>s.id===id)+1;assert.equal(await page.locator(`#reference-${n} a`).getAttribute('href'),product.specificationSources[n-1].url);await row.locator(`a[href="#reference-${n}"]`).click();assert(await page.locator(`#reference-${n}`).isVisible());}
   }
   for(const a of await page.locator('[data-lightbox]').all())assert(!/v\d{2}-\d{3}|資料番号|\b00[1-9]\b/.test((await a.getAttribute('data-caption')??'')+(await a.getAttribute('aria-label')??'')));
   if(width===375 && product.id==='v01-003'){await page.locator('.scene-gallery a').first().click();assert(!/v\d{2}-\d{3}|\b00[1-9]\b|資料番号/.test(await page.locator('#image-dialog-title').innerText()));await page.keyboard.press('Escape');}
   await page.evaluate(()=>scrollTo(0,0));

   const nav=page.locator('.detail-pagination');const navLinks=await nav.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href')));
   for (const neighbor of [products[index-1], products[index+1]].filter(Boolean)) {
     await checkName(nav.locator(`a[href="/botan-sake/sake/${neighbor.id}/"] > span`), neighbor.name);
   }
   assert.deepEqual(navLinks,[...(products[index-1]?[`/botan-sake/sake/${products[index-1].id}/`]:[]),'/botan-sake/#catalog',...(products[index+1]?[`/botan-sake/sake/${products[index+1].id}/`]:[])]);
   for(const image of await page.locator('.scene-gallery img').all()){assert(await image.evaluate(i=>Math.abs(i.getBoundingClientRect().width/i.getBoundingClientRect().height-i.naturalWidth/i.naturalHeight)<.01));}
   await page.screenshot({path:`${screenshots}/${product.id}-${width}.png`,fullPage:true});
   await page.locator('.brand').click();await page.waitForURL(home);
  }
  await page.goto(`${home}sake/v01-005/`);await page.getByRole('link',{name:/次のお酒/}).click();await page.waitForURL(/sake\/v01-006/);await page.getByRole('link',{name:/前のお酒/}).click();await page.waitForURL(/sake\/v01-005/);

  await page.locator('.breadcrumb a').click();
  await page.waitForURL(`${home}#catalog`);
  await page.goto(`${home}about/`);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),`${canonicalHome}about/`);
  assert.equal(await page.getByRole('link',{name:'GitHub Issues',exact:true}).getAttribute('href'),'https://github.com/icytail176/botan-sake/issues');
  await page.locator('.brand').click();await page.waitForURL(home);
  const sitemap=await context.request.get(`${home}sitemap.xml`);assert.equal(sitemap.status(),200);
  const locations=[...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  const paths=['','about/',...catalog.products.map(p=>`sake/${p.id}/`)];
  assert.deepEqual(locations,['','zh/'].flatMap(prefix=>paths.map(path=>canonicalHome+prefix+path)));
  // A request for a missing route must serve the custom 404, not the homepage.
  const missing=await context.request.get(`${home}acceptance-missing-page/`);assert.equal(missing.status(),404);
  assert((await missing.text()).includes('このページは見つかりませんでした。'));
  await page.goto(`${home}404.html`,{waitUntil:'networkidle'});
  assert.equal(await page.locator('meta[name=robots]').getAttribute('content'),'noindex');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('.brand').click();await page.waitForURL(home);await page.goto(`${home}404.html`);
  await page.getByRole('link',{name:'酒図鑑へもどる →',exact:true}).click();await page.waitForURL(home);
  await checkChinese(page, width);
  await checkChapters(page, width);
  assert.equal(errors.length,0,errors.join('\n'));assert.equal(failed.length,0,failed.join('\n'));
  results.push({width,...info,chineseDetails:products.length,languageSwitch:true,localizedLinks:true,search:true,category:true,volume:true,activeReset:true,editedPhotoMargins:true,productZoom:true,previewMetadata:true,emptyReset:true,historyRestore:true,lightboxClose:true,escape:true,focusRestored:true,naturalAspectRatio:true,longImageScrollable:scrollable.scroll>scrollable.client,detailRoutes:products.length,backdropClose:true,keyboardTrap:true,keyboardOpen:true,previousNext:true,matchingAllSourceImages:true,confirmedStateUI:true,hiddenInternalIDs:true,chapterNavigation:true,sourcedSpecifications:true,groupedNames:true,sharedSpecificationNotes:true,noEmptySpecificationRows:true,responsiveTables:true,productLinks:true,canonical:true,sitemap:true,aboutFeedback:true,custom404:true,sourcedProse:true,noEmptyReadingModules:true,simplifiedHeader:true,brandReturnsHome:true,keyboardFocus:true,keyboardSelect:'native popup commit not verified: macOS automation limitation',selectStyles,errors,failed});
  console.log(`PASS ${width}px: ${info.columns} columns, no overflow, all interactions and 10 routes`);
  await context.close();
 }
 await writeFile(`reports/${online?'online':'browser'}-validation.json`,JSON.stringify({browser:'Chrome / Playwright',scope:online?'online':'local',baseURL:home,checkedAt:new Date().toISOString(),darkEnvironment:true,results},null,2)+'\n');
} finally {await browser.close();}
