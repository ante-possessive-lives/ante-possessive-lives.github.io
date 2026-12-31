#!/usr/bin/env node
/* Opens the site in a browser, hidden and silent, and uses it the way a reader would.

       node tools/checks/browser.mjs chromium|firefox|webkit [part of a check's name]

   Needs playwright and axe-core. The workflow installs them (.github/workflows/checks.yml); elsewhere point
   CHECKS_MODULES at a folder that has them, and CHECKS_BROWSER at a browser that is already installed.
   Only this site is asked for anything: the map's tiles are answered with an empty map, every other address with nothing. */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const [kind = 'chromium', only = ''] = process.argv.slice(2);
const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '../../site');
const need = createRequire(join(resolve(process.env.CHECKS_MODULES || '.'), 'x.js'));
const load = (...names) => { for (const name of names) try { return need(name); } catch { /* the next name */ } throw new Error(`${names[0]} is not installed`); };
const AXE = need.resolve('axe-core/axe.min.js');
const PAGES = ['index', 'theory', 'adam', 'juan-patricio', 'bibliography', 'credits'];
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true }, LAPTOP = { viewport: { width: 1280, height: 800 } };

/* ---------- a server that answers the way GitHub Pages does ---------- */
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', xml: 'application/xml', txt: 'text/plain' };
const server = createServer(async (ask, answer) => {
  let path = decodeURIComponent(ask.url.split('?')[0]); if (path.endsWith('/')) path += 'index.html';
  const file = join(SITE, path); if (file !== SITE && !file.startsWith(SITE + sep)) { answer.writeHead(403).end(); return; }
  for (const f of extname(file) ? [file] : [`${file}.html`]) try { const body = await readFile(f); answer.writeHead(200, { 'content-type': TYPES[extname(f).slice(1)] || 'application/octet-stream' }).end(body); return; } catch { /* not there */ }
  answer.writeHead(404, { 'content-type': TYPES.html }).end(await readFile(join(SITE, '404.html')));
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const HERE = `http://127.0.0.1:${server.address().port}`;

/* ---------- the browser ---------- */
const args = kind === 'chromium' ? ['--mute-audio', '--enable-unsafe-swiftshader'] : [];
const screen = !!process.env.CI && !!process.env.CHECKS_SCREEN; // on GitHub's machines only, on a pretend screen: Firefox draws no maps without one
const browser = await load('playwright', 'playwright-core')[kind].launch({ args, headless: !screen, ...(process.env.CHECKS_BROWSER && { executablePath: process.env.CHECKS_BROWSER }), ...(kind === 'firefox' && { firefoxUserPrefs: { 'media.volume_scale': '0.0', 'webgl.force-enabled': true } }) });
const TILES = 'https://tiles.openfreemap.org';
const outside = map => route => {
  const url = route.request().url();
  if (map && url === `${TILES}/planet`) return route.fulfill({ json: { tilejson: '3.0.0', tiles: [`${TILES}/empty/{z}/{x}/{y}.pbf`], minzoom: 0, maxzoom: 14, attribution: 'OpenFreeMap © OpenMapTiles Data from OpenStreetMap' }, headers: { 'access-control-allow-origin': '*' } });
  if (map && url.startsWith(TILES)) return route.fulfill({ status: 200, body: '', contentType: 'application/x-protobuf', headers: { 'access-control-allow-origin': '*' } });
  return route.abort();
};
/* A new visitor: an empty browser, and a note of anything that goes wrong on the page. */
const visitor = async (how = LAPTOP, { map = true } = {}) => {
  const context = await browser.newContext(how); context.setDefaultTimeout(20000); const wrong = [];
  await context.route(url => url.origin !== HERE && url.protocol.startsWith('http'), outside(map));
  const page = await context.newPage();
  page.on('pageerror', error => wrong.push(error.message));
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(HERE) && !page.lost) wrong.push(`${r.status()} ${r.url()}`); });
  page.go = async (path, settle = 'load') => { await page.goto(`${HERE}/${path}`, { waitUntil: settle }); if (how.javaScriptEnabled !== false) await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))); };
  page.until = (test, value) => page.waitForFunction(test, value, { polling: 50 });
  page.still = async () => { let last; for (let n = 0; n < 60; n += 1) { const y = await page.evaluate(() => Math.round(scrollY)); if (y === last) return y; last = y; await page.waitForTimeout(120); } return last; };
  return { page, context, wrong };
};

const draws = page => page.evaluate(() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } }); // no 3D drawing, no map: the pages fall back to words

/* ---------- keeping score ---------- */
let failed = 0; const list = [];
const check = (name, run) => { if (name.toLowerCase().includes(only.toLowerCase())) list.push([name, run]); };
const must = (truth, what) => { if (!truth) throw new Error(what); };
const same = (a, b, what) => must(a === b, `${what}: ${JSON.stringify(a)}, should be ${JSON.stringify(b)}`);

/* ---------- every page ---------- */
for (const name of [...PAGES, '404']) for (const [size, how] of [['phone', PHONE], ['tablet', { viewport: { width: 820, height: 1100 } }], ['laptop', LAPTOP], ['320px', { viewport: { width: 320, height: 640 } }]]) check(`${name} on a ${size}: whole, nothing missing, no sideways scroll`, async () => {
  const { page, context, wrong } = await visitor(how);
  await page.go(`${name}.html`);
  const seen = await page.evaluate(async () => {
    const wait = ms => new Promise(done => setTimeout(done, ms)); let wide = 0;
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * .8) { scrollTo({ top: y, behavior: 'instant' }); await wait(30); wide = Math.max(wide, document.documentElement.scrollWidth - document.documentElement.clientWidth); }
    const shown = [...document.images].filter(i => i.checkVisibility() && i.currentSrc | i.src !== '');
    await Promise.race([Promise.all(shown.map(i => i.complete || new Promise(done => { i.onload = i.onerror = done; }))), wait(4000)]);
    for (const i of shown.filter(i => !i.naturalWidth)) { i.scrollIntoView({ block: 'center', behavior: 'instant' }); for (let n = 0; n < 60 && !i.naturalWidth; n += 1) await wait(50); } // passed too quickly to be asked for
    return { wide, blank: shown.filter(i => !i.naturalWidth).map(i => i.src), titles: [...document.querySelectorAll('h1')].filter(h => h.checkVisibility()).length,
      blue: [...document.links].filter(a => a.checkVisibility() && getComputedStyle(a).color === 'rgb(0, 0, 238)').map(a => a.textContent.trim()) };
  });
  same(seen.wide, 0, 'pixels of sideways scroll'); same(seen.blank.join(), '', 'pictures that did not load'); same(seen.titles, 1, 'main headings on show'); same(seen.blue.join(', '), '', 'links in the browser’s own blue'); same(wrong.join('; '), '', 'errors');
  await context.close();
});

for (const name of [...PAGES, '404']) check(`${name} without scripts: whatever can be read with them can be read`, async () => {
  const text = async javaScriptEnabled => {
    const { page, context } = await visitor({ ...LAPTOP, javaScriptEnabled }); await page.go(`${name}.html`);
    const read = await page.locator('main').evaluate((main, opacityProperty) => [...main.querySelectorAll('h1, h2, h3, h4, p, li, figcaption, dt, dd')]
      .filter(e => !e.querySelector('p, li') && !e.closest('.d-stage, .reading-tools, .j-bar, .section-sources') && e.checkVisibility({ opacityProperty }))
      .map(e => { const copy = e.cloneNode(true); copy.querySelectorAll('button').forEach(x => x.remove()); return copy.textContent.replace(/\s+/g, ' ').trim(); }), !javaScriptEnabled);
    await context.close(); return read;
  };
  const [on, off] = [await text(true), new Set(await text(false))]; must(on.length > 2, `only ${on.length} pieces of text`);
  same(on.filter(t => t && !off.has(t)).map(t => t.slice(0, 50)).join(' | '), '', 'missing without scripts');
});

// One rule is answered here: the mark's big A is a drawing of the project's sign, not part of its name.
for (const name of PAGES) check(`${name}: accessibility rules`, async () => {
  for (const how of [LAPTOP, PHONE]) {
    const { page, context } = await visitor({ ...how, reducedMotion: 'reduce' });
    await page.go(`${name}.html`); await page.addScriptTag({ path: AXE });
    const found = await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }).then(r => r.violations.filter(v => !(v.id === 'label-content-name-mismatch' && v.nodes.every(n => n.target.join() === '.mark'))).map(v => `${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')}`)));
    same(found.join('; '), '', `${how.viewport.width}px`);
    await context.close();
  }
});

for (const name of PAGES) check(`${name}: still for readers who ask for less motion`, async () => {
  const { page, context } = await visitor({ ...LAPTOP, reducedMotion: 'reduce' });
  await page.go(`${name}.html`);
  const moving = await page.evaluate(async () => { const seen = new Set(); for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * .8) { scrollTo({ top: y, behavior: 'instant' }); await new Promise(done => setTimeout(done, 60)); document.getAnimations().filter(a => a.playState === 'running' && (a.effect.getTiming().duration || 0) > 20).forEach(a => seen.add(`${a.effect.target?.className || a.effect.target?.tagName}`)); } return [...seen]; });
  same(moving.join(), '', 'still moving'); await context.close();
});

for (const name of PAGES) check(`${name}: prints as plain text`, async () => {
  const { page, context } = await visitor();
  await page.go(`${name}.html`); await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(200);
  const paper = await page.evaluate(() => { const on = s => [...document.querySelectorAll(s)].filter(e => e.checkVisibility()).length; return { stops: on('.j-stop h3'), all: document.querySelectorAll('.j-stop h3').length, tools: on('.h-search, .j-map, .j-bar, .reading-tools, .enlarge-image, .cite-open, dialog'), body: document.querySelector('main').innerText.length }; });
  same(paper.stops, paper.all, 'stops on paper'); same(paper.tools, 0, 'screen controls on paper'); must(paper.body > 400, 'the text is missing'); await context.close();
});

check('404: an address that leads nowhere, at any depth, still finds the way home', async () => {
  const { page, context } = await visitor(); page.lost = true;
  const answer = await page.goto(`${HERE}/no/such/page`); same(answer.status(), 404, 'answer');
  must(await page.evaluate(() => getComputedStyle(document.querySelector('.missing-header')).display !== 'inline' && [...document.styleSheets].length > 4), 'the styles are missing');
  await page.click('.missing-links a >> text=Home'); await page.waitForURL(`${HERE}/`); await context.close();
});

/* ---------- finding a way ---------- */
check('keyboard: the first press of Tab offers a way past the menu, and every stop on the way shows', async () => {
  for (const name of PAGES) {
    const { page, context } = await visitor(); await page.go(`${name}.html`); await page.keyboard.press('Tab');
    const first = await page.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect(); return { skip: a.matches('.skip-link'), seen: r.top >= 0 && r.width > 20, to: a.hash }; });
    if (kind === 'webkit' && !first.skip) { await context.close(); continue; } // Safari keeps Tab for fields unless its reader asks otherwise
    must(first.skip && first.seen, `${name}: the first stop is not a visible "Skip to content"`);
    const lost = [];
    for (let n = 0; n < 45; n += 1) {
      await page.keyboard.press('Tab');
      const look = () => page.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; const r = a.getBoundingClientRect(), s = getComputedStyle(a), b = getComputedStyle(a, '::before'), f = getComputedStyle(a, '::after'); const ring = x => (x.outlineStyle !== 'none' && parseFloat(x.outlineWidth) > 0) || x.boxShadow !== 'none'; return { who: `${a.tagName}.${a.className} ${(a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 24)}`, seen: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight, ring: ring(s) || ring(b) || ring(f) || [...a.children].some(c => ring(getComputedStyle(c))) || ring(getComputedStyle(a.parentElement)) }; });
      let at = await look(); if (at && !at.seen) { await page.still(); at = await look(); } // the page may glide there
      if (!at) break; if (!at.seen || !at.ring) lost.push(`${at.who}${at.seen ? ' (no ring)' : ' (off screen)'}`);
    }
    same([...new Set(lost)].join('; '), '', `${name}: stops nobody can see`); await context.close();
  }
});

for (const [size, how] of [['laptop', LAPTOP], ['phone', PHONE]]) check(`contents on a ${size}: every link in a page’s own list lands with the section’s first words in view, clear of the bars`, async () => {
  const off = [];
  for (const name of ['theory', 'adam', 'juan-patricio', 'bibliography', 'credits']) {
    const { page, context } = await visitor(how); await page.go(`${name}.html`);
    const links = await page.evaluate(() => [...new Set([...document.querySelectorAll('.nav-group li a[href^="#"]')].map(a => a.getAttribute('href')))]);
    for (const href of links) {
      await page.evaluate(h => { document.querySelector(`.nav-group li a[href="${h}"]`).click(); }, href); await page.waitForTimeout(150); await page.still();
      const look = () => page.evaluate(h => {
        const el = document.getElementById(h.slice(1)), first = [el, ...el.querySelectorAll('h1, h2, h3, h4, p')].find(e => /^(H\d|P)$/.test(e.tagName) && e.checkVisibility());
        const bar = Math.max(0, ...[...document.querySelectorAll('.site-masthead, .reading-tools')].map(b => b.getBoundingClientRect()).filter(r => r.top <= 80).map(r => r.bottom));
        return { top: Math.round(first.getBoundingClientRect().top), bar: Math.round(bar), end: scrollY + innerHeight >= document.documentElement.scrollHeight - 4 };
      }, href);
      const missed = at => at.top < at.bar - 1 || (at.top > how.viewport.height * .6 && !at.end); let at = await look(); for (let n = 0; n < 12 && missed(at); n += 1) { await page.waitForTimeout(250); at = await look(); } // a slow machine starts the glide late
      if (missed(at)) off.push(`${name}${href}: first words at ${at.top}px, bars end at ${at.bar}px`);
    }
    await context.close();
  }
  same(off.join('; '), '', 'missed');
});

check('search: a word finds its place on another page', async () => {
  const { page, context, wrong } = await visitor(); await page.go('credits.html');
  await page.keyboard.press('/'); must(await page.evaluate(() => document.activeElement.id === 'h-q'), '"/" does not reach the search');
  await page.keyboard.type('tahmek'); await page.waitForSelector('#h-results li a');
  await page.keyboard.press('ArrowDown'); must(await page.evaluate(() => !!document.activeElement.closest('#h-results')), 'the arrow does not reach the results');
  await page.keyboard.press('Escape'); must(await page.isHidden('#h-results'), 'Escape leaves the results open');
  await page.fill('#h-q', 'zzzz'); await page.until(() => /No matches/.test(document.querySelector('#h-results').innerText));
  await page.fill('#h-q', 'ante-commons'); await page.waitForSelector('#h-results li a'); await page.keyboard.press('Enter'); await page.waitForURL(url => !url.pathname.includes('credits'));
  same(wrong.join('; '), '', 'errors'); await context.close();
});

/* ---------- keeping a place ---------- */
check('saved reading: a chapter is kept, listed and removed', async () => {
  const { page, context, wrong } = await visitor(); await page.go('');
  await page.locator('[data-bookmark-path="theory.html"]').click(); await page.reload();
  same(await page.locator('[data-bookmark-path="theory.html"]').getAttribute('aria-pressed'), 'true', 'kept after a reload');
  await page.locator('.bookmark-open').click(); must((await page.locator('.saved-list').innerText()).includes('Theory'), 'not in the list');
  await page.locator('.bookmark-remove').click(); same(await page.locator('.saved-list li').count(), 0, 'left in the list');
  await page.keyboard.press('Escape'); must(await page.isHidden('.saved-sections'), 'Escape leaves the list open'); same(wrong.join('; '), '', 'errors'); await context.close();
});

for (const [size, how] of [['laptop', LAPTOP], ['phone', PHONE]]) check(`save my place, on a ${size}: Home offers the way back to the same lines`, async () => {
  const { page, context, wrong } = await visitor(how); await page.go('theory.html');
  const line = await page.evaluate(() => { const p = [...document.querySelectorAll('main p')].filter(x => x.checkVisibility() && x.innerText.length > 200); const it = p[Math.floor(p.length * .6)]; it.scrollIntoView({ block: 'center', behavior: 'instant' }); return it.innerText.slice(0, 60); });
  await page.still(); await page.evaluate(() => [...document.querySelectorAll('.save-place')].at(0).click());
  await page.go(''); await page.click('.resume-notice a'); await page.waitForURL(/theory/); await page.waitForTimeout(700); await page.still();
  const top = await page.evaluate(t => Math.round([...document.querySelectorAll('main p')].find(p => p.innerText.startsWith(t)).getBoundingClientRect().top), line);
  must(top > -200 && top < how.viewport.height, `the paragraph is at ${top}px`); same(wrong.join('; '), '', 'errors'); await context.close();
});

check('text size: chosen once, kept on the next page', async () => {
  const { page, context } = await visitor(); await page.go('theory.html'); const size = () => page.evaluate(() => parseFloat(getComputedStyle([...document.querySelectorAll('main p')].find(p => p.checkVisibility() && p.innerText.length > 200)).fontSize));
  const before = await size(); await page.click('.reading-settings > summary'); await page.click('[data-text-size="larger"]'); must(await size() > before, 'the text did not grow');
  await page.keyboard.press('Escape'); must(!(await page.evaluate(() => document.querySelector('.reading-settings').open)), 'Escape leaves the panel open');
  await page.go('adam.html'); same(await page.evaluate(() => document.documentElement.dataset.readingSize), 'larger', 'on the next page'); await context.close();
});

/* ---------- pictures, citations, key terms ---------- */
for (const [how, close] of [['Escape', p => p.keyboard.press('Escape')], ['Close', p => p.click('.viewer-close')], ['Back', p => p.goBack()]]) check(`enlarged picture closed with ${how}: the reader is where they were`, async () => {
  const { page, context, wrong } = await visitor(); await page.go('juan-patricio.html');
  const pick = () => page.evaluate(() => { const all = [...document.querySelectorAll('.enlarge-image')].filter(b => b.checkVisibility()); window.it = all[Math.floor(all.length * .7)]; window.it.scrollIntoView({ block: 'center', behavior: 'instant' }); });
  await pick(); await page.waitForTimeout(500); await pick(); await page.still(); const top = () => page.evaluate(() => Math.round(window.it.getBoundingClientRect().top)); const was = await top();
  await page.evaluate(() => { window.it.focus({ preventScroll: true }); window.it.click(); }); await page.waitForSelector('.image-viewer[open] img'); await page.waitForTimeout(200); await close(page);
  await page.waitForSelector('.image-viewer[open]', { state: 'detached' }); await page.waitForTimeout(400); await page.still();
  must(Math.abs(await top() - was) <= 2, `the button moved from ${was}px to ${await top()}px`); must(await page.evaluate(() => document.activeElement === window.it), 'the focus is lost');
  must((await page.evaluate(() => location.pathname)).includes('juan-patricio'), 'left the page'); same(wrong.join('; '), '', 'errors'); await context.close();
});

check('cite: a citation for the project, a page and the stop on screen', async () => {
  for (const [name, button, words] of [['', '.colophon-tools .cite-open', 'Ante-Possessive Lives'], ['theory.html', '.cite-open', 'Theory'], ['adam.html', '.j-bar .cite-open', 'Adam']]) {
    const { page, context, wrong } = await visitor(); await page.go(name); const it = page.locator(name === 'adam.html' && !(await draws(page)) ? '.cite-open:visible' : button).first();
    if (name === 'adam.html' && await draws(page)) { await page.locator('.j-enter').click(); await page.still(); } await it.scrollIntoViewIfNeeded(); await page.still(); await it.focus(); await page.keyboard.press('Enter'); await page.waitForSelector('.cite-dialog[open]');
    const text = await page.locator('.cite-body').innerText(); must(text.includes(words) && text.includes('ante-possessive-lives.github.io') && !/undefined|NaN|\[object/.test(text), `${name || 'home'}: ${text.slice(0, 160)}`);
    await page.keyboard.press('Escape'); await page.waitForSelector('.cite-dialog[open]', { state: 'detached' }); same(wrong.join('; '), '', 'errors'); await context.close();
  }
});

check('key terms: a definition opens from the keyboard and closes with Escape', async () => {
  const { page, context } = await visitor(); await page.go('theory.html'); const term = page.locator('.vocab-term').first(); await term.scrollIntoViewIfNeeded(); await term.focus();
  await term.locator('.vocab-tooltip').waitFor({ state: 'visible', timeout: 4000 }); await page.keyboard.press('Escape'); same(await term.getAttribute('aria-expanded'), 'false', 'still open'); await context.close();
});

check('comparing the two Yucatán maps: the arrow keys move the line', async () => {
  const { page, context } = await visitor(); await page.go('juan-patricio.html'); const range = page.locator('.comparison-range'); await range.scrollIntoViewIfNeeded(); await range.focus();
  const at = () => page.evaluate(() => parseFloat(document.querySelector('.comparison-divider').style.left)); const was = await at(); for (let n = 0; n < 5; n += 1) await page.keyboard.press('ArrowRight'); must(await at() > was, 'the line did not move'); await context.close();
});

/* ---------- the story maps ---------- */
for (const [name, total] of [['adam', 22], ['juan-patricio', 14]]) for (const [size, how] of [['laptop', LAPTOP], ['phone', PHONE]]) check(`story map, ${name} on a ${size}: Next, Previous, the list of stops, and the way past`, async () => {
  const { page, context, wrong } = await visitor(how); await page.go(`${name}.html`);
  same(await page.locator('.j-stop').count(), total, 'stops'); if (!(await draws(page))) { must(await page.locator('.j-stop h3').last().isVisible(), 'no map here, and the stops do not show'); await context.close(); return; }
  await page.waitForSelector('.journey.is-live'); await page.evaluate(() => document.querySelector('.journey').scrollIntoView({ block: 'start', behavior: 'instant' })); await page.waitForSelector('.j-map.is-ready');
  must(await page.evaluate(() => document.querySelector('.journey').offsetHeight < innerHeight && !document.querySelector('.j-stop h3').checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true })), 'the story does not start folded');
  await page.click('.j-enter'); await page.still(); must(await page.evaluate(() => { const r = document.querySelector('.j-stop .j-card').getBoundingClientRect(); return r.top < innerHeight * .75 && r.bottom > 80; }), '"Follow the story" does not open the first stop');
  const count = () => page.evaluate(() => parseInt(document.querySelector('.j-count').textContent.replace(/^\D+/, ''), 10)); const to = n => page.until(want => parseInt(document.querySelector('.j-count').textContent.replace(/^\D+/, ''), 10) === want, n);
  const first = await count(); await page.click('.j-next'); await to(first + 1); await page.still(); await page.click('.j-next'); await to(first + 2); await page.still(); await page.click('.j-prev'); await to(first + 1); await page.still();
  await page.click('.j-open'); const at = await page.evaluate(() => [...document.querySelectorAll('.j-list button')].indexOf(document.activeElement)); same(at, first, 'the list opens at the stop on screen');
  await page.keyboard.press('Escape'); must(await page.isHidden('.j-list'), 'Escape leaves the list open'); await page.click('.j-open'); await page.locator('.j-list button').nth(total - 1).click(); await to(total); await page.still();
  must(await page.evaluate(() => { const r = [...document.querySelectorAll('.j-stop .j-card')].at(-1).getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), 'the last stop is not on screen');
  await page.evaluate(() => document.querySelector('.j-skip').click()); await page.waitForTimeout(200); must(await page.evaluate(() => document.querySelector('.journey').getBoundingClientRect().bottom < 200), '"Skip the map" does not leave it'); must(await page.evaluate(() => document.querySelector('.journey').offsetHeight < innerHeight), 'skipping leaves the story unfolded');
  same(wrong.join('; '), '', 'errors'); await context.close();
});

check('story map: a link to one stop opens there, and without its data the stops are plain text', async () => {
  let { page, context } = await visitor(); await page.go('adam.html#adam-stop-9'); await page.waitForTimeout(1800); await page.still();
  const card = await page.evaluate(() => { const r = document.querySelector('#adam-stop-9 .j-card').getBoundingClientRect(); return r.top < innerHeight * .75 && r.bottom > 80; }); must(card, 'stop 9 is not on screen'); await context.close();
  ({ page, context } = await visitor()); await page.go('adam.html'); if (await draws(page)) { await page.evaluate(() => { location.hash = '#adam-stop-9'; }); await page.waitForTimeout(1200); await page.still(); must(await page.evaluate(() => { const r = document.querySelector('#adam-stop-9 .j-card').getBoundingClientRect(); return r.top < innerHeight * .75 && r.bottom > 80; }), 'a link followed on the page does not open stop 9'); } await context.close();
  ({ page, context } = await visitor(LAPTOP)); await page.route('**/maplibre-gl.mjs*', r => r.abort()); await page.go('adam.html'); await page.evaluate(() => document.querySelector('.journey').scrollIntoView({ behavior: 'instant' }));
  await page.waitForSelector('.journey:not(.is-live)'); must(await page.evaluate(() => [...document.querySelectorAll('.j-stop h3')].every(h => h.checkVisibility())), 'stops are hidden'); await context.close();
});

check('from page to page: the fade is not dropped on the way', async () => {
  const { page, context, wrong } = await visitor(PHONE); await page.addInitScript(() => addEventListener('pagereveal', event => { window.faded = !!event.viewTransition; }));
  await page.go(''); if (await page.evaluate(() => 'CSSViewTransitionRule' in window && 'onpagereveal' in window)) for (const to of ['theory', 'bibliography', 'credits']) {
    await page.evaluate(to => [...document.querySelectorAll('a[href]')].find(a => new RegExp(`/${to}(\\.html)?$`).test(a.href)).click(), to); await page.waitForURL(new RegExp(to)); await page.until(() => window.faded !== undefined); must(await page.evaluate(() => window.faded), `no fade into ${to}`); // a light page can be loaded before it is first drawn
  }
  same(wrong.join('; '), '', 'errors'); await context.close();
});

/* ---------- Home ---------- */
for (const [size, how] of [['laptop', LAPTOP], ['phone', PHONE]]) check(`Home on a ${size}: a name opens a life, the stops turn, Compare shows both, Escape goes back`, async () => {
  const { page, context, wrong } = await visitor(how); await page.go(''); const view = v => page.until(want => document.querySelector('.d-stage').dataset.view === want, v); const n = () => page.evaluate(() => document.querySelector('.d-pane select').selectedIndex);
  const names = await page.evaluate(() => [...document.querySelectorAll('.d-who, .d-who-plain')].filter(b => b.checkVisibility()).map(b => b.className.match(/is-(adam|jp)/)?.[1] || b.textContent)); must(names.length >= 2, `names on show: ${names}`);
  if (await draws(page)) await page.waitForSelector('.d-pane.is-ready', { state: 'attached' }); await page.waitForTimeout(700); await page.locator('.d-who.is-jp:visible, .d-who-plain:visible >> nth=-1').first().click(); await view('jp'); same(await n(), 0, 'first stop');
  await page.locator('.d-pane .d-next').first().click(); await page.until(() => document.querySelector('.d-pane select').selectedIndex === 1); must((await page.evaluate(() => location.hash)).startsWith('#jp=2'), 'the address does not follow');
  if (size === 'laptop') { await page.keyboard.press('ArrowRight'); await page.until(() => document.querySelector('.d-pane select').selectedIndex === 2); }
  await page.locator('.d-views button[data-view="two"]').click(); await view('two'); same(await page.evaluate(() => [...document.querySelectorAll('.d-pane')].filter(p => p.checkVisibility()).length), 2, 'lives on show');
  if (size === 'phone') must(!await page.evaluate(() => matchMedia('(pointer: coarse)').matches && document.activeElement.matches('select')), 'the list of stops has the focus, so Safari on iPhone opens it');
  await page.keyboard.press('Escape'); await view('open'); await page.goBack(); await view('two'); same(wrong.join('; '), '', 'errors'); await context.close();
});

check('Home: without the map the two names are there as words and open the stories', async () => {
  const { page, context } = await visitor(PHONE); await page.route('**/maplibre-gl.mjs*', r => r.abort()); await page.go(''); await page.waitForSelector('.d-who-plain:visible'); same(await page.locator('.d-who-plain:visible').count(), 2, 'names');
  await page.locator('.d-who-plain:visible').first().click(); await page.until(() => document.querySelector('.d-stage').dataset.view === 'adam' && document.querySelector('.d-card').innerText.length > 40); await context.close();
});

check('Home: a link to a pair of stops opens that pair', async () => {
  const { page, context } = await visitor(); await page.go('#adam=9&jp=4'); same(await page.evaluate(() => [document.querySelector('.d-stage').dataset.view, ...[...document.querySelectorAll('.d-pane select')].map(s => s.selectedIndex + 1)].join()), 'two,9,4', 'the pair'); await context.close();
});

/* ---------- run, a few at a time ---------- */
const lanes = screen ? 1 : Number(process.env.CHECKS_LANES || 3); // on the pretend screen windows lie on top of each other, and Firefox stops drawing a page that is covered
const total = list.length; const began = Date.now();
{ const { page, context } = await visitor(); await page.go('404.html'); console.log(`${kind} ${browser.version()}, ${await draws(page) ? 'with' : 'WITHOUT'} maps`); await context.close(); }
await Promise.all(Array.from({ length: lanes }, async () => {
  while (list.length) {
    const [name, run] = list.shift(); const from = Date.now();
    let error = null;
    for (let go = 0; go < 2; go += 1) { // a slow machine gets one more try, and no check may hang
      let late; try { await Promise.race([run(), new Promise((_, no) => { late = setTimeout(() => no(new Error('took more than two minutes')), 120000); })]); error = null; break; } catch (e) { error = e; if (go === 0) console.log(`  again: ${name} (${e.message.split('\n')[0].slice(0, 160)})`); } finally { clearTimeout(late); }
    }
    if (error) { failed += 1; console.log(`FAIL  ${name}\n      ${error.message.split('\n').slice(0, 3).join('\n      ')}`); } else console.log(`pass  ${name} (${((Date.now() - from) / 1000).toFixed(1)} s)`);
  }
}));
console.log(`${kind}: ${total - failed} of ${total} pass, ${Math.round((Date.now() - began) / 1000)} s`);
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
