// WuxiaWorld.Site (LNReader and Nekori) on stand-in pages, offline.
//
//   node wuxiaworldsite_test.js <wuxiaworldsite.js>
//
// The pages below are made by hand in the shapes the site served on
// 2026-12-03 (no text copied from it): data in the server-component stream,
// split over several script chunks, long strings sent as separate text rows.
// `check.sh --live` runs the plugin against the real site; this file holds
// what a live run cannot pin down: text rows with multi-byte characters,
// chapter paging and order, filter queries, old library paths, cleaning, and
// what each failure says.
const fs = require('fs');
const assert = require('assert');
const cheerio = require('cheerio');

const file = process.argv[2];
if (!file) { console.error('usage: node wuxiaworldsite_test.js <wuxiaworldsite.js>'); process.exit(2); }
const SITE = 'https://wuxiaworld.site/';
const LONG = 'The lanterns along the river had all been lit by the time the boat reached the old stone bridge. ';

function answer(url, status, body, headers) {
  const r = new Response(body, { status, headers: Object.assign({ 'Content-Type': 'text/html; charset=utf-8' }, headers || {}) });
  Object.defineProperty(r, 'url', { value: url });
  return r;
}
function load(route) {
  const requests = [], warnings = [];
  const fetchApi = async (url, init) => {
    url = String(url);
    requests.push(url);
    const hit = route(url);
    if (!hit) return answer(url, 404, '<html><title>404</title></html>');
    return answer(url, hit[0], hit[1], hit[2]);
  };
  const libs = {
    cheerio,
    '@libs/fetch': { fetchApi },
    '@libs/defaultCover': { defaultCover: 'DEFAULT-COVER' },
    '@libs/filterInputs': { FilterTypes: { Picker: 'Picker', CheckboxGroup: 'Checkbox', Switch: 'Switch',
      ExcludableCheckboxGroup: 'XCheckbox', TextInput: 'Text' } },
    '@libs/novelStatus': { NovelStatus: { Unknown: 'Unknown', Ongoing: 'Ongoing', Completed: 'Completed',
      Licensed: 'Licensed', PublishingFinished: 'Publishing Finished', Cancelled: 'Cancelled', OnHiatus: 'On Hiatus' } },
  };
  const exp = {};
  const console_ = Object.assign({}, console, { warn: m => warnings.push(m) });
  new Function('require', 'exports', 'module', 'console', fs.readFileSync(file, 'utf8'))(
    n => { if (n in libs) return libs[n]; throw new Error('unknown module ' + n); }, exp, { exports: exp }, console_);
  return { plugin: exp.default, requests, warnings };
}
async function fails(promise, pattern) {
  let err = null;
  try { await promise; } catch (e) { err = e; }
  assert(err, 'no error');
  assert.match(err.message, pattern);
  return err;
}

// A page whose stream is `rows` (one string), cut into chunks of 70 characters
// as the site's are cut at arbitrary places.
function page(rows, body) {
  let scripts = '';
  for (let i = 0; i < rows.length; i += 70) {
    scripts += '<script>self.__next_f.push([1,' + JSON.stringify(rows.slice(i, i + 70)) + '])</script>';
  }
  return '<!DOCTYPE html><html><head><title>WuxiaWorld.Site</title></head><body>' + (body || '') +
    '<script>(self.__next_f=self.__next_f||[]).push([0])</script>' + scripts + '</body></html>';
}
const bytes = s => Buffer.byteLength(s, 'utf8').toString(16);
const novel = (slug, title, n) => ({ id: 'id-' + slug, slug, title, author: 'A. Writer',
  coverImage: 'https://cdn.wuxiaworld.site/wp-content/uploads/2026/12/' + slug + '.jpg',
  status: 'ONGOING', chapterCount: n, genres: [{ id: 'g1', name: 'Action', slug: 'action' }] });
const LIST = [novel('river-lanterns', 'River Lanterns', 120), novel('stone-bridge', 'Stone Bridge', 3),
  Object.assign(novel('paper-moon', 'Paper Moon', 9), { coverImage: null })];

function listPage(novels, totalPages) {
  return page('0:{"P":null}\n5:["$","div",null,{"novels":' + JSON.stringify(novels) +
    ',"totalCount":' + novels.length + ',"totalPages":' + totalPages + ',"currentPage":1}]\n');
}
function latestPage() {
  const up = (n, chapter) => ({ novel: { id: 'id-' + n.slug, slug: n.slug, title: n.title, coverImage: n.coverImage, author: n.author },
    chapters: [{ id: 'c' + chapter, slug: 'chapter-' + chapter, chapterNumber: chapter, title: 'Chapter ' + chapter }] });
  const updates = [up(LIST[1], 3), up(LIST[0], 120), up(LIST[1], 2)];
  return page('7:["$","div",null,{"updates":' + JSON.stringify(updates) + ',"totalPages":2,"currentPage":1}]\n');
}
// Synopsis with characters of 2, 3 and 4 UTF-8 bytes, sent as a text row that
// is followed directly by the next row.
const SYNOPSIS = 'A ferryman — 渡し守 — finds a lantern 🏮 that will not go out.\nEvery night it shows him a different shore.';
function novelPage(badge, withSynopsis) {
  const rows = '0:{"P":null}\n' +
    (withSynopsis ? '47:T' + bytes(SYNOPSIS) + ',' + SYNOPSIS : '') +
    '48:["$","div",null,{"className":"py-8","children":["$","$L3e",null,{"description":"' +
      (withSynopsis === 'literal' ? '$$5 buys a lantern.' : withSynopsis ? '$47' : '$undefined') + '"}]}]\n' +
    '49:["$","aside",null,{"description":"A different novel in the sidebar."}]\n';
  const body = `<main><div class="grid"><div class="cover"><img src="/x.jpg"></div>
    <div class="info"><div class="title"><h1>River Lanterns</h1></div>
      <div class="badges"><span data-slot="badge">${badge}</span><span data-slot="badge">Web Novel</span></div>
      <a href="/novels-list?author=A.%20Writer">A. Writer</a>
      <a href="/novels-list?genre=action">Action</a><a href="/novels-list?genre=fantasy">Fantasy</a><a href="/novels-list?genre=action">Action</a>
    </div></div></main>
    <meta property="og:image" content="https://cdn.wuxiaworld.site/wp-content/uploads/2026/12/river-lanterns.jpg">
    <aside><span data-slot="badge">Completed</span></aside>`;
  return page(rows, body);
}
// 120 chapters, 50 a page; page 2 repeats one chapter from page 1 and sends
// its chapters out of order.
function chaptersPage(n, opts = {}) {
  const from = (n - 1) * 50 + 1, to = Math.min(n * 50, 120);
  const list = [];
  for (let c = from; c <= to; c++) {
    list.push({ id: 'c' + c, slug: 'chapter-' + c, chapterNumber: c, displayChapterNumber: null,
      title: c === 7 && opts.untitled ? '' : 'Chapter ' + c, createdAt: '$D2026-11-' + String(1 + (c % 28)).padStart(2, '0') + 'T10:00:00.000Z' });
  }
  if (n === 2) { list.reverse(); list.push(list[0]); list.push({ id: 'c50', slug: 'chapter-50', chapterNumber: 50, title: 'Chapter 50' }); }
  if (opts.noNumber && n === 3) delete list[0].chapterNumber;
  return page('3:["$","$L2",null,{"chapters":' + JSON.stringify(list) + ',"totalCount":120,"totalPages":3,"currentPage":' + n + '}]\n');
}
const CHAPTER = page('0:{"P":null}\n', `<h1>Chapter 2</h1><div class="content-rendered space-y-4">
  <p>${LONG}</p><p>${LONG}<script>track()</script></p><hr class="my-8"><p>${LONG}</p><iframe src="https://ads.example/"></iframe>
</div><div class="comments"><p>Great chapter!</p></div>`);

function route(opts = {}) {
  return url => {
    if (opts.challenge) return [403, '<html><head><title>Just a moment...</title></head></html>', { 'cf-mitigated': 'challenge' }];
    const u = new URL(url);
    const p = u.pathname, q = u.searchParams;
    if (p === '/novels-list') {
      if (opts.listLayout) return [200, page('0:{"P":null}\n')];
      return [200, listPage(q.get('search') === 'nothing' ? [] : LIST, 2)];
    }
    if (p === '/latest-updates') return [200, latestPage()];
    if (p === '/novel/river-lanterns') return [200, novelPage(opts.badge || 'Ongoing', opts.synopsis === undefined ? true : opts.synopsis)];
    if (p === '/novel/river-lanterns/chapters') return [200, chaptersPage(parseInt(q.get('page') || '1', 10), opts)];
    if (p === '/novel/river-lanterns/chapter-2') return [200, CHAPTER];
    if (p === '/novel/river-lanterns/empty') return [200, page('', '<div class="content-rendered"><p> </p></div>')];
    if (p === '/novel/river-lanterns/moved') return [200, page('', '<div class="article"><p>' + LONG + '</p></div>')];
    if (p === '/novel/river-lanterns/server') return [503, 'busy'];
    return null;
  };
}

(async () => {
  let t = load(route());
  const p = t.plugin;
  assert.strictEqual(p.id, 'wuxiaworldsite');

  // Lists: data from the stream, covers through the site's resizer, filters in the query.
  const popular = await p.popularNovels(1, { filters: {
    sort: { value: 'chapterCount-desc' }, status: { value: ['COMPLETED', 'HIATUS'] }, type: { value: [] },
    origin: { value: ['CHINESE'] }, genre: { value: ['xianxia', 'martial-arts-genre'] } } });
  assert.deepStrictEqual(popular.map(n => n.path), ['novel/river-lanterns', 'novel/stone-bridge', 'novel/paper-moon']);
  assert.strictEqual(popular[0].cover, SITE + '_next/image?url=' +
    encodeURIComponent('https://cdn.wuxiaworld.site/wp-content/uploads/2026/12/river-lanterns.jpg') + '&w=384&q=75');
  assert.strictEqual(popular[2].cover, 'DEFAULT-COVER');
  assert.strictEqual(t.requests.pop(), SITE + 'novels-list?sortBy=chapterCount&sortOrder=desc&status=COMPLETED,HIATUS&origin=CHINESE&genre=xianxia,martial-arts-genre');
  await p.popularNovels(2, {});
  assert.strictEqual(t.requests.pop(), SITE + 'novels-list?sortBy=rating&sortOrder=desc&page=2');
  assert.deepStrictEqual(await p.popularNovels(3, {}), [], 'a page past totalPages is empty');

  // Latest: one entry per novel, in the order of its newest chapter.
  const latest = await p.popularNovels(1, { showLatestNovels: true, filters: {} });
  assert.deepStrictEqual(latest.map(n => n.name), ['Stone Bridge', 'River Lanterns']);
  assert.strictEqual(t.requests.pop(), SITE + 'latest-updates');

  // Search.
  assert.strictEqual((await p.searchNovels('  river   lanterns ', 1)).length, 3);
  assert.strictEqual(t.requests.pop(), SITE + 'novels-list?search=river%20lanterns');
  assert.deepStrictEqual(await p.searchNovels('nothing', 1), []);

  // Novel: synopsis from its text row (multi-byte characters counted in bytes),
  // header badge, author and genres once each, every chapter page, in order.
  t = load(route({ untitled: true }));
  const nov = await t.plugin.parseNovel('novel/river-lanterns');
  assert.strictEqual(nov.name, 'River Lanterns');
  assert.strictEqual(nov.summary, SYNOPSIS);
  assert.strictEqual(nov.status, 'Ongoing');
  assert.strictEqual(nov.author, 'A. Writer');
  assert.strictEqual(nov.genres, 'Action, Fantasy');
  assert.strictEqual(nov.chapters.length, 120);
  assert.deepStrictEqual(nov.chapters.map(c => c.chapterNumber), Array.from({ length: 120 }, (_, i) => i + 1));
  assert.deepStrictEqual(nov.chapters[0], { name: 'Chapter 1', path: 'novel/river-lanterns/chapter-1',
    releaseTime: '2026-11-02T10:00:00.000Z', chapterNumber: 1 });
  assert.strictEqual(nov.chapters[6].name, 'Chapter 7', 'an untitled chapter is named by its number');
  assert(t.warnings.some(w => /chapter-7 has no title/.test(w)), 'and that is logged');
  assert.deepStrictEqual(t.requests.slice(1).sort(), [SITE + 'novel/river-lanterns/chapters',
    SITE + 'novel/river-lanterns/chapters?page=2', SITE + 'novel/river-lanterns/chapters?page=3'].sort());

  // Old library paths (1.x, when it was WuxiaWorld.site-P) keep working.
  assert.strictEqual((await t.plugin.parseNovel('/novel/river-lanterns/')).path, 'novel/river-lanterns');
  assert.strictEqual(t.plugin.resolveUrl('novel/river-lanterns/chapter-2/'), SITE + 'novel/river-lanterns/chapter-2');

  // A badge the site adds later is shown as worded, and logged; a missing synopsis is logged.
  t = load(route({ badge: 'Rewriting', synopsis: false }));
  const odd = await t.plugin.parseNovel('novel/river-lanterns');
  assert.strictEqual(odd.status, 'Rewriting');
  assert.strictEqual(odd.summary, '');
  assert(t.warnings.some(w => /unknown status badge "Rewriting"/.test(w)));
  assert(t.warnings.some(w => /no synopsis/.test(w)));
  assert.strictEqual((await load(route({ synopsis: 'literal' })).plugin.parseNovel('novel/river-lanterns')).summary,
    '$5 buys a lantern.', 'a "$$" string is a literal "$"');

  // Chapter: the text block only, without scripts and frames.
  const html = await p.parseChapter('novel/river-lanterns/chapter-2/');
  const $ = cheerio.load(html);
  assert.strictEqual($('p').length, 3);
  assert.strictEqual($('hr').length, 1);
  assert.strictEqual($('script, iframe').length, 0);
  assert(!/Great chapter/.test(html));

  // Failures say why.
  await fails(load(route({ noNumber: true })).plugin.parseNovel('novel/river-lanterns'), /chapter-101" of "River Lanterns" has no chapter number/);
  await fails(load(route({ listLayout: true })).plugin.popularNovels(1, {}), /no "novels" data: its layout changed/);
  await fails(load(route({ challenge: true })).plugin.popularNovels(1, {}), /Cloudflare check.*WebView/);
  await fails(p.parseNovel('novel/gone'), /no page at \/novel\/gone \(HTTP 404\)/);
  await fails(p.parseNovel('series/river-lanterns'), /Not a WuxiaWorld.Site novel path/);
  await fails(p.parseChapter('novel/river-lanterns'), /Not a WuxiaWorld.Site chapter path/);
  await fails(p.parseChapter('novel/river-lanterns/empty'), /without any text/);
  await fails(p.parseChapter('novel/river-lanterns/moved'), /no text block \(div.content-rendered\): its layout changed/);
  await fails(p.parseChapter('novel/river-lanterns/server'), /HTTP 503/);

  console.log('wuxiaworldsite offline: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
