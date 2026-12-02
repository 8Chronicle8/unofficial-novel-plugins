// Fenrir Realm-P chapter reading, end to end in a real browser engine, against a
// local stand-in for fenrirealm.com.
//
//   node fenrir_reader_test.js <plugin.js> <reader.js>
//
// The stand-in serves what the plugin and the reader script rely on: the
// chapter list API, and reader pages whose reader box first says "Verifying
// access…" and fills with the chapter later, the way the site's own page does
// after its check and decryption. Each chapter slug is one behaviour:
//   normal     text appears after a delay, with decoys and invisible marks
//   never      the text never appears
//   check      the page waits for a click (a check only a person can pass)
//   escape     the page tries to navigate the top window and open a popup
//   offsite    the page redirects to another origin
//   ratelimit  the page says "Too Many Attempts"
//   story      the chapter's own text says "too many attempts"
// The plugin is loaded with Nekori's modules (placeholder route), with
// LNReader's fetchViaWebview (backed here by a real browser page), and with
// neither. The reader page is a minimal Nekori reader: window.nekori, a
// chapter element and the plugin's placeholder, served from the stand-in's
// origin as Nekori serves it from the chapter's address.
const fs = require('fs');
const http = require('http');
const path = require('path');
const assert = require('assert');
const cheerio = require('cheerio');
const { chromium } = require('playwright');

const [pluginFile, readerFile] = process.argv.slice(2);
if (!pluginFile || !readerFile) { console.error('usage: node fenrir_reader_test.js <plugin.js> <reader.js>'); process.exit(2); }
const READER_JS = fs.readFileSync(readerFile, 'utf8');
const SITE = 'https://fenrirealm.com/';
const UUID = { normal: '11111111-1111-4111-8111-111111111111', never: '22222222-2222-4222-8222-222222222222',
  check: '33333333-3333-4333-8333-333333333333', escape: '44444444-4444-4444-8444-444444444444',
  offsite: '55555555-5555-4555-8555-555555555555', ratelimit: '66666666-6666-4666-8666-666666666666',
  second: '77777777-7777-4777-8777-777777777777', locked: '88888888-8888-4888-8888-888888888888',
  story: '99999999-9999-4999-8999-999999999999' };
const REAL = ['Rain fell over the capital for the third day in a row, and nobody in the guild hall had dry boots.',
  'Theodore counted the coins twice before he trusted the number, then pushed them across the table.'];
const DECOY = 'DECOY copied from fenrirealm';

// The reader box as the site renders it once a chapter is decrypted: real
// paragraphs, an aria-hidden decoy copy, an attribution, a "Copy reference"
// line, invisible marks, inline handlers and site classes.
function filledBox(uuid) {
  return `<div role="region" id="reader-area-${uuid}" class="reader-area touch-manipulation" style="font-size:16px">` +
    `<h2 class="text-xl">Chapter 1 – The Guild</h2>` +
    `<p class="x" onclick="alert(1)">${REAL[0].replace('capital', 'cap\u200Bital')}</p>` +
    `<p aria-hidden="true">${DECOY}</p>` +
    `<p><em>${REAL[1]}</em> <a href="javascript:alert(1)">bad link</a> <a href="https://fenrirealm.com/x">ok link</a></p>` +
    `<div class="reader-attribution">Read at fenrirealm.com</div>` +
    `<span data-fr-attr="1">fr-attr watermark</span>` +
    `<small>Copy reference: chapter 1</small>` +
    `<button type="button">Report</button><svg><path d="M0 0"/></svg>` +
    `<p>\uFEFFThe end of the chapter, with a final paragraph long enough to read.</p></div>`;
}

function readerPage(kind, uuid) {
  const verifying = `<div role="region" id="reader-area-${uuid}" class="reader-area"><div class="flex">Verifying access…</div></div>`;
  const box = kind === 'story'
    ? filledBox(uuid).replace('<p>\uFEFFThe end', '<p>They made too many attempts to cross the river before dawn.</p><p>\uFEFFThe end')
    : filledBox(uuid);
  const fill = `document.getElementById('reader-area-${uuid}').outerHTML = ${JSON.stringify(box)};`;
  const scripts = {
    normal: `setTimeout(function(){ ${fill} }, 600);`,
    never: ``,
    check: `var b=document.createElement('button');b.id='human';b.textContent='I am human';b.onclick=function(){ ${fill} };document.body.appendChild(b);`,
    escape: `try{ window.top.location.href='/escaped'; }catch(e){} try{ window.open('/popup'); }catch(e){} setTimeout(function(){ ${fill} }, 400);`,
    offsite: `location.href = 'http://localhost:' + location.port + '/elsewhere';`,
    ratelimit: `document.body.insertAdjacentHTML('beforeend','<p>Too Many Attempts.</p>');`,
    second: `setTimeout(function(){ ${fill} }, 300);`,
    story: `setTimeout(function(){ ${fill} }, 300);`,
  };
  // Every page carries the phrase "Too Many Attempts" inside a script, as the
  // site's bundle does; only text the page shows may count as a rate limit.
  return `<!doctype html><html><head><title>${kind}</title></head>` +
    `<body><main>${verifying}</main><script>window.__hint='Too Many Attempts';</script>` +
    `<script>${scripts[kind]}</script></body></html>`;
}

function chapterList() {
  return Object.keys(UUID).map((slug, i) => ({
    uuid: UUID[slug], slug, number: i + 1, name: 'Chapter ' + (i + 1), title: slug,
    locked: slug === 'locked' ? { price: 5, unlocked_at: null } : { price: 0 }, bought: { bought_at: null },
  }));
}

function startServer() {
  const hits = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    hits.push({ path: url.pathname, at: Date.now() });
    // UTF-8 declared as the site declares it; without it the browser reads the bytes as windows-1252.
    const send = (code, type, body, headers) => { res.writeHead(code, Object.assign({ 'Content-Type': type + '; charset=utf-8' }, headers)); res.end(body); };
    if (url.pathname === '/api/new/v2/series/test-novel/chapters') return send(200, 'application/json', JSON.stringify(chapterList()));
    const m = url.pathname.match(/^\/series\/test-novel\/([a-z]+)$/);
    if (m && UUID[m[1]]) return send(200, 'text/html', readerPage(m[1], UUID[m[1]]));
    if (url.pathname === '/reader.js') return send(200, 'application/javascript', READER_JS);
    if (url.pathname === '/reader-doc') return send(200, 'text/html', server.readerDoc);
    if (url.pathname === '/escaped' || url.pathname === '/popup' || url.pathname === '/elsewhere') return send(200, 'text/html', '<p>away</p>');
    send(404, 'text/plain', 'not found');
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ server, hits, origin: 'http://127.0.0.1:' + server.address().port })));
}

function loadPlugin(origin, mods) {
  const store = {};
  const rewrite = u => String(u).replace(SITE, origin + '/');
  const fetchLib = { fetchApi: (u, o) => fetch(rewrite(u), o) };
  if (mods.fetchViaWebview) fetchLib.fetchViaWebview = mods.fetchViaWebview;
  const libs = {
    '@libs/fetch': fetchLib,
    '@libs/defaultCover': { defaultCover: 'cover' },
    '@libs/filterInputs': { FilterTypes: { Picker: 'Picker', CheckboxGroup: 'Checkbox' } },
    '@libs/storage': { storage: { get: k => store[k], set: (k, v) => { store[k] = v; } } },
    cheerio,
  };
  if (mods.nekori) libs['@nekori/pluginMetadata'] = { ContentType: {}, ContentWarning: {} };
  const exp = {};
  new Function('require', 'exports', 'module', fs.readFileSync(pluginFile, 'utf8'))(
    n => { if (n in libs) return libs[n]; throw new Error('unknown module ' + n); }, exp, { exports: exp });
  return exp.default;
}

function textOf(html) { return cheerio.load(html).root().text().replace(/\s+/g, ' ').trim(); }
function tagsOf(html) { const $ = cheerio.load(html); return $('body *').map((_, e) => e.tagName).get().join(','); }

async function main() {
  const { server, hits, origin } = await startServer();
  const browser = await chromium.launch();
  const results = [];
  const test = async (name, fn) => {
    const t0 = Date.now();
    try { await fn(); results.push(['PASS', name]); console.log('PASS', name, `(${Date.now() - t0} ms)`); }
    catch (e) { results.push(['FAIL', name]); console.log('FAIL', name, '-', e.message); }
  };
  const ctx = await browser.newContext();

  // Placeholders come from the plugin itself, with the site rewritten to the stand-in.
  const nekoriPlugin = loadPlugin(origin, { nekori: true });
  const placeholder = async slug => (await nekoriPlugin.parseChapter('series/test-novel/' + slug)).split(SITE).join(origin + '/');

  async function openReader(slugs, opts) {
    opts = opts || {};
    const boxes = [];
    for (const s of slugs) boxes.push(`<div class="nekori-chapter" data-nekori-chapter-id="${s.id}">${await placeholder(s.slug)}</div>`);
    server.readerDoc = `<!doctype html><html><head><meta name="viewport" content="width=400"></head><body>` +
      `<div class="nekori-reader">${boxes.join('')}</div>` +
      `<script>window.__fenrirReaderTuning={timeoutMs:${opts.timeoutMs || 5000},revealMs:${opts.revealMs || 1500}};` +
      (opts.lnreader ? '' : `window.nekori={config:{chapter:{id:'${slugs[0].id}',progress:${opts.progress || 0}}},layout:null};`) +
      `</script><script src="/reader.js"></script></body></html>`;
    const page = await ctx.newPage();
    await page.setViewportSize({ width: 400, height: 700 });
    await page.goto(origin + '/reader-doc');
    return page;
  }
  const state = (page, i) => page.evaluate(i => document.querySelectorAll('.fenrir-reader')[i].getAttribute('data-fenrir-state'), i || 0);
  const waitState = (page, want, i, ms) => page.waitForFunction(([i, want]) => {
    const b = document.querySelectorAll('.fenrir-reader')[i];
    return b && want.includes(b.getAttribute('data-fenrir-state'));
  }, [i || 0, want], { timeout: ms || 10000 });

  await test('plugin: a locked chapter is refused before any page is loaded', async () => {
    await assert.rejects(nekoriPlugin.parseChapter('series/test-novel/locked'), /locked \(5 runes\)/);
  });
  await test('plugin: a chapter missing from the list is an error', async () => {
    await assert.rejects(nekoriPlugin.parseChapter('series/test-novel/nosuch'), /no longer in the novel's chapter list/);
  });
  await test('plugin: in Nekori the placeholder names the reader page and the chapter uuid', async () => {
    const html = await nekoriPlugin.parseChapter('series/test-novel/normal');
    const $ = cheerio.load(html);
    assert.strictEqual($('.fenrir-reader').attr('data-fenrir-page'), SITE + 'series/test-novel/normal');
    assert.strictEqual($('.fenrir-reader').attr('data-fenrir-uuid'), UUID.normal);
  });
  await test('plugin: without fetchViaWebview or Nekori, reading is refused with the reason', async () => {
    await assert.rejects(loadPlugin(origin, {}).parseChapter('series/test-novel/normal'), /gives chapter text only to its own reader page/);
  });

  // LNReader's hidden WebView, played by a real browser page.
  const hiddenWebView = async (url, o) => {
    const p = await ctx.newPage();
    try {
      await p.goto(url.split(SITE).join(origin + '/'));
      await p.waitForSelector(o.waitForSelector, { timeout: o.timeoutMs });
      await p.waitForTimeout(o.settleMs);
      return { ok: true, html: await p.content() };
    } catch (e) { return { ok: false, html: '' }; } finally { await p.close(); }
  };
  let viaHidden = null;
  await test('plugin: with fetchViaWebview the chapter is read from the rendered page', async () => {
    viaHidden = await loadPlugin(origin, { fetchViaWebview: hiddenWebView }).parseChapter('series/test-novel/normal');
    const t = textOf(viaHidden);
    REAL.forEach(r => assert(t.includes(r), 'missing: ' + r + ' IN ' + t));
    assert(!t.includes(DECOY) && !t.includes('fr-attr') && !t.includes('Copy reference') && !t.includes('Read at fenrirealm'), 'hidden text kept: ' + t);
    assert(!/[\u200B-\u200F\uFEFF]/.test(viaHidden), 'invisible marks kept');
    assert(!/onclick|javascript:|class=|style=/.test(viaHidden), 'attributes kept: ' + viaHidden);
  });
  await test('plugin: with fetchViaWebview a page that never shows text is an error', async () => {
    await assert.rejects(loadPlugin(origin, { fetchViaWebview: (u, o) => hiddenWebView(u, Object.assign({}, o, { timeoutMs: 1500 })) })
      .parseChapter('series/test-novel/never'), /did not show this chapter/);
  });

  await test('reader: the placeholder becomes the chapter text, cleaned', async () => {
    const page = await openReader([{ id: '7', slug: 'normal' }]);
    await waitState(page, ['done', 'failed']);
    assert.strictEqual(await state(page), 'done');
    const html = await page.evaluate(() => document.querySelector('.fenrir-reader').innerHTML);
    const t = textOf(html);
    REAL.forEach(r => assert(t.includes(r), 'missing: ' + r + ' IN ' + t));
    assert(!t.includes(DECOY) && !t.includes('fr-attr') && !t.includes('Copy reference') && !t.includes('Loading this chapter'), 'unwanted text: ' + t);
    assert(!/[\u200B-\u200F\uFEFF]/.test(html), 'invisible marks kept');
    assert.strictEqual(await page.evaluate(() => document.querySelectorAll('iframe').length), 0, 'frame left behind');
    // Rule 7: the plugin's cheerio copy and the reader script's DOM copy agree.
    assert.strictEqual(textOf(html), textOf(viaHidden), 'reader script and plugin disagree on the text');
    assert.strictEqual(tagsOf(html), tagsOf(viaHidden), 'reader script and plugin disagree on the structure');
    await page.close();
  });
  await test('reader: an appended chapter loads after the first, one page at a time', async () => {
    const page = await openReader([{ id: '7', slug: 'normal' }]);
    await waitState(page, ['done', 'failed']);
    const extra = await placeholder('second');
    await page.evaluate(h => document.querySelector('.nekori-reader').insertAdjacentHTML('beforeend',
      '<div class="nekori-chapter" data-nekori-chapter-id="8">' + h + '</div>'), extra);
    await waitState(page, ['done', 'failed'], 1);
    assert.strictEqual(await state(page, 1), 'done');
    await page.close();
  });
  await test('reader: two placeholders at once are loaded one after the other', async () => {
    const before = hits.length;
    const page = await openReader([{ id: '7', slug: 'normal' }, { id: '8', slug: 'second' }]);
    await waitState(page, ['done', 'failed'], 1);
    const mine = hits.slice(before).filter(h => /^\/series\//.test(h.path));
    assert.deepStrictEqual(mine.map(h => h.path), ['/series/test-novel/normal', '/series/test-novel/second']);
    // "normal" shows its text after 600 ms and must hold still for 500 ms more.
    assert(mine[1].at - mine[0].at >= 1000, 'second page requested ' + (mine[1].at - mine[0].at) + ' ms after the first');
    assert.strictEqual(await state(page, 0), 'done');
    await page.close();
  });
  await test('reader: a page that never shows text is revealed, then fails with Try again', async () => {
    const page = await openReader([{ id: '7', slug: 'never' }], { timeoutMs: 3000, revealMs: 1000 });
    await page.waitForFunction(() => { const f = document.querySelector('iframe'); return f && f.style.opacity === '1'; }, null, { timeout: 5000 });
    await waitState(page, ['failed', 'done']);
    assert.strictEqual(await state(page), 'failed');
    const status = await page.evaluate(() => document.querySelector('.fenrir-reader-status').textContent);
    assert(/did not show the chapter within 3 seconds/.test(status) && /Verifying access/.test(status), status);
    assert.strictEqual(await page.evaluate(() => document.querySelectorAll('iframe').length), 0);
    assert.strictEqual(await page.evaluate(() => !!document.querySelector('.fenrir-reader-retry')), true);
    // A failed chapter stays taller than the screen, so it never looks read.
    const tall = await page.evaluate(() => document.querySelector('.fenrir-reader').getBoundingClientRect().height >= window.innerHeight);
    assert(tall, 'failed placeholder shrank below the screen height');
    await page.close();
  });
  await test('reader: a check the person passes in the revealed page lets the chapter load', async () => {
    const page = await openReader([{ id: '7', slug: 'check' }], { timeoutMs: 8000, revealMs: 800 });
    await page.waitForFunction(() => { const f = document.querySelector('iframe'); return f && f.style.opacity === '1'; }, null, { timeout: 5000 });
    const frame = page.frames().find(f => f.url().endsWith('/series/test-novel/check'));
    await frame.click('#human');
    await waitState(page, ['done', 'failed']);
    assert.strictEqual(await state(page), 'done');
    await page.close();
  });
  await test('reader: the site page cannot navigate the reader or open popups', async () => {
    const page = await openReader([{ id: '7', slug: 'escape' }]);
    await waitState(page, ['done', 'failed']);
    assert.strictEqual(page.url(), origin + '/reader-doc');
    assert.strictEqual(hits.filter(h => h.path === '/escaped' || h.path === '/popup').length, 0, 'the page navigated the reader or opened a popup');
    assert.strictEqual(await state(page), 'done');
    await page.close();
  });
  await test('reader: a page that moves to another site fails with the reason', async () => {
    const page = await openReader([{ id: '7', slug: 'offsite' }]);
    await waitState(page, ['done', 'failed']);
    assert.strictEqual(await state(page), 'failed');
    assert(/moved to another site/.test(await page.evaluate(() => document.querySelector('.fenrir-reader-status').textContent)));
    await page.close();
  });
  await test('reader: a rate-limited page fails with the reason, not on script text', async () => {
    const page = await openReader([{ id: '7', slug: 'ratelimit' }]);
    await waitState(page, ['done', 'failed']);
    assert(/rate limiting/.test(await page.evaluate(() => document.querySelector('.fenrir-reader-status').textContent)));
    const normal = await openReader([{ id: '7', slug: 'normal' }]);
    await waitState(normal, ['done', 'failed']);
    assert.strictEqual(await state(normal), 'done', 'the phrase inside a <script> was taken for a rate limit');
    await page.close(); await normal.close();
  });
  await test('reader: a story that says "too many attempts" still loads', async () => {
    const page = await openReader([{ id: '7', slug: 'story' }]);
    await waitState(page, ['done', 'failed']);
    assert.strictEqual(await state(page), 'done', await page.evaluate(() => document.querySelector('.fenrir-reader').textContent.slice(0, 200)));
    assert(/too many attempts to cross the river/.test(await page.evaluate(() => document.querySelector('.fenrir-reader').textContent)));
    await page.close();
  });
  await test('reader: Try again starts a new load', async () => {
    const page = await openReader([{ id: '7', slug: 'ratelimit' }]);
    await waitState(page, ['failed']);
    const before = hits.filter(h => h.path === '/series/test-novel/ratelimit').length;
    await page.click('.fenrir-reader-retry');
    await waitState(page, ['failed']);
    assert.strictEqual(hits.filter(h => h.path === '/series/test-novel/ratelimit').length, before + 1);
    await page.close();
  });
  await test('reader: the saved position is applied again once the text is in', async () => {
    const page = await openReader([{ id: '7', slug: 'normal' }], { progress: 60 });
    await page.evaluate(() => { document.querySelector('.nekori-chapter').style.minHeight = '3000px'; });
    await waitState(page, ['done', 'failed']);
    // Nekori's vertical seek: 60% of the document's scroll range.
    const [y, want] = await page.evaluate(() => [window.scrollY, (document.documentElement.scrollHeight - window.innerHeight) * 0.6]);
    assert(want > 1000 && Math.abs(y - want) <= 2, 'scrolled to ' + y + ', expected ' + want);
    await page.close();
  });
  await test('reader: does nothing outside Nekori (no window.nekori)', async () => {
    const page = await openReader([{ id: '7', slug: 'normal' }], { lnreader: true });
    await page.waitForTimeout(1500);
    assert.strictEqual(await state(page), null);
    assert.strictEqual(await page.evaluate(() => document.querySelectorAll('iframe').length), 0);
    await page.close();
  });
  await test('reader: a placeholder for another origin is refused, not framed', async () => {
    const page = await openReader([{ id: '7', slug: 'normal' }]);
    await page.close();
    const html = (await nekoriPlugin.parseChapter('series/test-novel/normal'));   // still https://fenrirealm.com
    server.readerDoc = `<!doctype html><body><div class="nekori-chapter" data-nekori-chapter-id="7">${html}</div>` +
      `<script>window.nekori={config:{chapter:{id:'7',progress:0}},layout:null};</script><script src="/reader.js"></script></body>`;
    const p2 = await ctx.newPage();
    await p2.goto(origin + '/reader-doc');
    await waitState(p2, ['failed', 'done']);
    assert(/not from https:\/\/fenrirealm.com/.test(await p2.evaluate(() => document.querySelector('.fenrir-reader-status').textContent)));
    assert.strictEqual(await p2.evaluate(() => document.querySelectorAll('iframe').length), 0);
    await p2.close();
  });

  await browser.close();
  server.close();
  const failed = results.filter(r => r[0] === 'FAIL').length;
  // Rule 6: the suite must have run its cases.
  assert(results.length >= 19, 'only ' + results.length + ' cases ran');
  console.log(`${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch(e => { console.error('FAIL harness:', e); process.exit(1); });
