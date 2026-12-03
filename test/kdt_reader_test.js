// KDT Novels (Nekori) chapter reading through the site's own page, end to end in
// a real browser engine, against a local stand-in for kdtnovels.net.
//
//   node kdt_reader_test.js <plugin.js> <reader.js>
//
// The stand-in's reader API refuses the plugin as the live site does since
// 2026-12-03 (HTTP 403, reader_ticket_invalid). Its chapter pages fill
// div.text-content later, the way the site's page does with its own script.
// Each chapter slug is one behaviour:
//   normal   text appears after a delay
//   second   another chapter, for the appended-chapter case
//   locked   the page says "This chapter is locked"
//   never    the text never appears
//   offsite  the page redirects to another origin
//   ads      a third-party script that writes into window.top; the page's own
//            late script fills the text
const fs = require('fs');
const http = require('http');
const assert = require('assert');
const cheerio = require('cheerio');
const { chromium } = require('playwright');

const [pluginFile, readerFile] = process.argv.slice(2);
if (!pluginFile || !readerFile) { console.error('usage: node kdt_reader_test.js <plugin.js> <reader.js>'); process.exit(2); }
const READER_JS = fs.readFileSync(readerFile, 'utf8');
const SITE = 'https://kdtnovels.net/';
const REAL = ['The Kingdom of Arkulumina is the oldest of the two great nations on the continent.',
  'In a certain training ground, the shout lashes out at a black-haired boy crawling on the ground.'];
let OTHER = null; // another origin: the ad network, and where "offsite" goes

function chapterBox() {
  return `<div class="text-content"><h1>Prologue</h1><p onclick="alert(1)">${REAL[0]}</p>` +
    `<p class="x"><em>${REAL[1]}</em> <a href="javascript:alert(1)">bad</a> <a href="https://kdtnovels.net/x">ok</a></p>` +
    `<p>﻿The end of the prologue, with a final paragraph long enough to read.</p></div>`;
}
function chapterPage(kind) {
  const fill = `document.querySelector('main').insertAdjacentHTML('beforeend', ${JSON.stringify(chapterBox())});`;
  const scripts = {
    normal: `setTimeout(function(){ ${fill} }, 600);`,
    second: `setTimeout(function(){ ${fill} }, 300);`,
    locked: `setTimeout(function(){ document.querySelector('main').insertAdjacentHTML('beforeend', '<p>Vol. 2 · This chapter is locked</p><p>Unlock Volume 2 for 200 coins.</p>'); }, 300);`,
    never: ``,
    offsite: `location.href = '${OTHER}/elsewhere';`,
    ads: `window.__fill = function(){ ${fill} };
      var a = document.createElement('script'); a.src = '${OTHER}/tag.js'; document.head.appendChild(a);
      var own = document.createElement('script'); own.src = '/site-app.js'; document.head.appendChild(own);`,
  };
  return `<!doctype html><html><head><title>${kind}</title></head><body><main><h2>The Magic King</h2></main>` +
    `<script>${scripts[kind]}</script></body></html>`;
}

function startServer() {
  const hits = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    hits.push(req.method + ' ' + url.pathname);
    const send = (code, type, body) => { res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' }); res.end(body); };
    if (url.pathname === '/api/reader/session/' && server.sessionAnswer) {
      return send(server.sessionAnswer.status, 'application/json', JSON.stringify(server.sessionAnswer.body));
    }
    if (url.pathname === '/api/reader/session/' || url.pathname.startsWith('/api/reader/chapter/')) {
      return send(403, 'application/json', JSON.stringify({ ok: false, code: 'reader_ticket_invalid', message: 'A supported browser with JavaScript is required.' }));
    }
    const m = url.pathname.match(/^\/novel-([a-z]+)\/$/);
    if (m) return send(200, 'text/html', chapterPage(m[1]));
    if (url.pathname === '/reader.js') return send(200, 'application/javascript', READER_JS);
    if (url.pathname === '/site-app.js') return send(200, 'application/javascript', 'setTimeout(function(){ window.__fill(); }, 300);');
    if (url.pathname === '/reader-doc') return send(200, 'text/html', server.readerDoc);
    send(404, 'text/plain', 'not found');
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ server, hits, origin: 'http://127.0.0.1:' + server.address().port })));
}
function startOtherServer() {
  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/tag.js')) {
      res.writeHead(200, { 'Content-Type': 'application/javascript' });
      return res.end(`var d = top.document.createElement('div'); d.id = 'escaped-ad'; top.document.body.appendChild(d);`);
    }
    res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<p>away</p>');
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ server, port: server.address().port })));
}

function loadPlugin(origin, nekori) {
  const store = {};
  const rewrite = u => String(u).replace(SITE, origin + '/');
  const libs = {
    '@libs/fetch': { fetchApi: (u, o) => fetch(rewrite(u), o) },
    '@libs/filterInputs': { FilterTypes: { Picker: 'Picker', CheckboxGroup: 'Checkbox' } },
    '@libs/novelStatus': { NovelStatus: { Ongoing: 'Ongoing', Completed: 'Completed', Unknown: 'Unknown' } },
    '@libs/storage': { storage: { get: k => store[k], set: (k, v) => { store[k] = v; } } },
    cheerio,
  };
  if (nekori) libs['@nekori/pluginMetadata'] = { ContentType: {}, ContentWarning: {} };
  const exp = {};
  new Function('require', 'exports', 'module', fs.readFileSync(pluginFile, 'utf8'))(
    n => { if (n in libs) return libs[n]; return undefined; }, exp, { exports: exp });
  return exp.default;
}
function textOf(html) { return cheerio.load(html).root().text().replace(/\s+/g, ' ').trim(); }

async function main() {
  const other = await startOtherServer();
  OTHER = 'http://localhost:' + other.port;
  const { server, hits, origin } = await startServer();
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const results = [];
  const test = async (name, fn) => {
    try { await fn(); results.push('PASS'); console.log('PASS', name); }
    catch (e) { results.push('FAIL'); console.log('FAIL', name, '-', e.message); }
  };
  const nekoriPlugin = loadPlugin(origin, true);
  const placeholder = async slug => (await nekoriPlugin.parseChapter('novel-' + slug + '/')).split(SITE).join(origin + '/');

  async function openReader(slugs, opts) {
    opts = opts || {};
    const boxes = [];
    for (const s of slugs) boxes.push(`<div class="nekori-chapter" data-nekori-chapter-id="${s.id}">${await placeholder(s.slug)}</div>`);
    server.readerDoc = `<!doctype html><html><body><div class="nekori-reader">${boxes.join('')}</div>` +
      `<script>window.__kdtReaderTuning={timeoutMs:${opts.timeoutMs || 4000},revealMs:${opts.revealMs || 1500},personMs:${opts.personMs || 3000}};` +
      `window.nekori={config:{chapter:{id:'${slugs[0].id}',progress:0}},layout:null};</script>` +
      `<script src="/reader.js"></script></body></html>`;
    const page = await ctx.newPage();
    await page.goto(origin + '/reader-doc');
    return page;
  }
  const state = (page, i) => page.evaluate(i => document.querySelectorAll('.kdt-reader')[i].getAttribute('data-kdt-state'), i || 0);
  const waitState = (page, want, i, ms) => page.waitForFunction(([i, want]) => {
    const b = document.querySelectorAll('.kdt-reader')[i];
    return b && want.includes(b.getAttribute('data-kdt-state'));
  }, [i || 0, want], { timeout: ms || 10000 });
  const boxText = (page, i) => page.evaluate(i => document.querySelectorAll('.kdt-reader')[i].innerText, i || 0);

  await test('plugin: in Nekori a refused reader API gives a placeholder naming the chapter page', async () => {
    const html = await nekoriPlugin.parseChapter('novel-normal/');
    assert.strictEqual(cheerio.load(html)('.kdt-reader').attr('data-kdt-page'), SITE + 'novel-normal/');
    assert(hits.includes('POST /api/reader/session/'), 'the reader API was not tried first');
  });
  await test('plugin: a session refused as on the phone (HTTP 400, "Reload this page and try again.") also gives the placeholder', async () => {
    server.sessionAnswer = { status: 400, body: { ok: false, message: 'Reload this page and try again.' } };
    try {
      const html = await loadPlugin(origin, true).parseChapter('novel-normal/');
      assert.strictEqual(cheerio.load(html)('.kdt-reader').attr('data-kdt-page'), SITE + 'novel-normal/');
    } finally { server.sessionAnswer = null; }
  });
  await test('plugin: a session that fails on the server (HTTP 500) is still an error, not a placeholder', async () => {
    server.sessionAnswer = { status: 500, body: { message: 'Internal error' } };
    try { await assert.rejects(loadPlugin(origin, true).parseChapter('novel-normal/'), /Internal error/); }
    finally { server.sessionAnswer = null; }
  });
  await test('plugin: without Nekori a refused reader API says why and what to do', async () => {
    await assert.rejects(loadPlugin(origin, false).parseChapter('novel-normal/'), /only to its own chapter page.*WebView.*Nekori/s);
  });
  await test('reader: the placeholder becomes the chapter text, cleaned', async () => {
    const page = await openReader([{ id: '7', slug: 'normal' }]);
    await waitState(page, ['done', 'failed']);
    assert.strictEqual(await state(page), 'done');
    const html = await page.evaluate(() => document.querySelector('.kdt-reader').innerHTML);
    const t = textOf(html);
    REAL.forEach(r => assert(t.includes(r), 'missing: ' + r));
    assert(!t.includes('Loading this chapter') && !t.includes('The Magic King'), 'unwanted text: ' + t);
    assert(!/onclick|javascript:|class=|﻿/.test(html), 'not cleaned: ' + html);
    assert(/href="https:\/\/kdtnovels.net\/x"/.test(html), 'a plain link was dropped');
    assert.strictEqual(await page.evaluate(() => document.querySelectorAll('iframe').length), 0, 'frame left behind');
    await page.close();
  });
  await test('reader: an appended chapter loads after the first', async () => {
    const page = await openReader([{ id: '7', slug: 'normal' }]);
    await waitState(page, ['done', 'failed']);
    const extra = await placeholder('second');
    await page.evaluate(h => document.querySelector('.nekori-reader').insertAdjacentHTML('beforeend',
      '<div class="nekori-chapter" data-nekori-chapter-id="8">' + h + '</div>'), extra);
    await waitState(page, ['done', 'failed'], 1);
    assert.strictEqual(await state(page, 1), 'done');
    await page.close();
  });
  await test('reader: a locked chapter is reported as locked, with Try again', async () => {
    const page = await openReader([{ id: '7', slug: 'locked' }]);
    await waitState(page, ['done', 'failed']);
    assert.strictEqual(await state(page), 'failed');
    const t = await boxText(page);
    assert(/locked on KDT Novels/.test(t) && /Try again/.test(t), t);
    await page.close();
  });
  await test('reader: a page that never shows text is shown to the person, then fails with Try again', async () => {
    const page = await openReader([{ id: '7', slug: 'never' }]);
    await page.waitForFunction(() => /has not shown the text yet/.test(document.querySelector('.kdt-reader').innerText), null, { timeout: 5000 });
    assert.strictEqual(await page.evaluate(() => document.querySelector('iframe').style.opacity), '1', 'page not shown');
    await waitState(page, ['done', 'failed'], 0, 12000);
    assert.strictEqual(await state(page), 'failed');
    assert(/did not show the chapter/.test(await boxText(page)));
    await page.close();
  });
  await test('reader: a page that moves to another site fails with the reason', async () => {
    const page = await openReader([{ id: '7', slug: 'offsite' }]);
    await waitState(page, ['done', 'failed']);
    assert.strictEqual(await state(page), 'failed');
    assert(/moved to another site/.test(await boxText(page)));
    await page.close();
  });
  await test('reader: another site\'s script is kept out; the page\'s own script still fills the text', async () => {
    const page = await openReader([{ id: '7', slug: 'ads' }]);
    await waitState(page, ['done', 'failed']);
    assert.strictEqual(await state(page), 'done');
    assert.strictEqual(await page.evaluate(() => !!document.getElementById('escaped-ad')), false, 'the third-party script ran');
    await page.close();
  });

  await browser.close(); server.close(); other.server.close();
  const failed = results.filter(r => r === 'FAIL').length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
