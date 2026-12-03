// NovelScroll (LNReader and Nekori) and WeebsRead (LNReader and Nekori) on stand-in pages, offline.
//
//   node sites_test.js <novelscroll.js> <weebsread.js>
//
// The pages below are made by hand in the shapes the sites served on
// 2026-12-02 (no text copied from them). fetchApi is a stand-in that records
// every request with its headers. `check.sh --live` runs both against the real
// sites; this file holds the parts a live run cannot pin down: which user
// agent is sent, cover rewriting, title matching, paging, cleaning, and what
// each failure says.
const fs = require('fs');
const assert = require('assert');
const cheerio = require('cheerio');

const [scrollFile, weebsFile] = process.argv.slice(2);
if (!scrollFile || !weebsFile) { console.error('usage: node sites_test.js <novelscroll.js> <weebsread.js>'); process.exit(2); }
const LONG = 'The lanterns along the river had all been lit by the time the boat reached the old stone bridge. ';

function answer(url, status, body, type) {
  const r = new Response(body, { status, headers: { 'Content-Type': type || 'text/html; charset=utf-8' } });
  Object.defineProperty(r, 'url', { value: url });
  return r;
}
function load(file, route) {
  const requests = [], warnings = [];
  const fetchApi = async (url, init) => {
    url = String(url);
    requests.push({ url, headers: (init && init.headers) || {} });
    const hit = route(url);
    if (!hit) return answer(url, 404, 'not found');
    return answer(url, hit[0], hit[1], hit[2]);
  };
  const libs = {
    cheerio,
    '@libs/fetch': { fetchApi },
    '@libs/defaultCover': { defaultCover: 'DEFAULT-COVER' },
    '@libs/filterInputs': { FilterTypes: { Picker: 'Picker', CheckboxGroup: 'Checkbox', Switch: 'Switch',
      ExcludableCheckboxGroup: 'XCheckbox', TextInput: 'Text' } },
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

// ------------------------------------------------------------------ NovelScroll
const NS = 'https://novelscroll.com/';
const UP = NS + 'wp-content/uploads/2026/07/';
const nsPages = {
  catalogue: `<html><body><div class="ns-grid">
    <div class="manga-item"><a href="${NS}manga/river-lanterns/"><img src="https://i0.wp.com/novelscroll.com/wp-content/uploads/2026/07/a.jpg?fit=225%2C300&amp;ssl=1"></a>
      <h3 class="manga-title"><a href="${NS}manga/river-lanterns/">River Lanterns</a></h3></div>
    <div class="manga-item"><a href="${NS}manga/the-heirs-garden/"><img src="${UP}b.jpg"></a>
      <h3 class="manga-title"><a href="${NS}manga/the-heirs-garden/">The Heir\u2019s Garden</a></h3></div>
    <div class="manga-item"><a href="${NS}manga/stone-bridge/"><img src="${UP}c.jpg"></a>
      <h3 class="manga-title"><a href="${NS}manga/stone-bridge/">Stone Bridge</a></h3></div>
  </div></body></html>`,
  home: `<html><body><div class="entry-content"><h2>Latest Releases</h2><div class="ns-lr">
    <div class="ns-li"><a class="ns-th" href="${NS}stone-bridge-sb/" style="background-image:url(${UP}c.jpg)"></a>
      <div class="ns-lb"><a class="ns-lt" href="${NS}stone-bridge-sb/">Stone Bridge (SB)</a><a class="ns-ch" href="${NS}stone-bridge-chapter-9/">Chapter 9</a></div></div>
    <div class="ns-li"><a class="ns-th" href="${NS}a-new-tale/" style="background-image:url(${UP}new.jpg)"></a>
      <div class="ns-lb"><a class="ns-lt" href="${NS}a-new-tale/">A New Tale</a></div></div>
    <div class="ns-li"><a class="ns-th" href="${NS}the-heirs-garden-hg/"></a>
      <div class="ns-lb"><a class="ns-lt" href="${NS}the-heirs-garden-hg/">The Heir's Garden</a></div></div>
    <div class="ns-li"><a class="ns-th" href="${NS}stone-bridge-sb/"></a>
      <div class="ns-lb"><a class="ns-lt" href="${NS}stone-bridge-sb/">Stone Bridge (SB)</a></div></div>
  </div></div></body></html>`,
  novel: (premium, toc) => `<html><body><article><div class="inside-article"><div class="entry-content">
    <div class="nsl-bar"><a href="${NS}my-library/">My Library</a></div>
    <div class="ns-hd"><div class="ns-hd-top"><span class="ns-bd">Ongoing</span><h2 class="ns-hd-t">River Lanterns</h2></div>
      <div class="ns-hd-body"><div class="ns-cv" style="background-image:url(${UP}\u6cb3\u706f.jpg)"></div>
      <div class="ns-info"><div class="ns-btns"><a class="ns-btn" href="${NS}2026/07/01/river-lanterns-chapter-1/">Read First</a></div></div></div></div>
    <h3>Synopsis</h3>
    <div class="ns-sum"><input type="checkbox" class="ns-cb"><div class="ns-sb"><div class="grid"><div class="col">
      <p class="wp-block-paragraph">A ferryman finds a lantern that will not go out.</p>
      <p class="wp-block-paragraph"></p>
      <p class="wp-block-paragraph">Every night it shows him a different shore.</p>
      <p class="wp-block-paragraph"><a href="${NS}?p=11">Chapter 1: The Lantern</a><br><a href="${NS}2026/07/02/river-lanterns-chapter-2/">Chapter 2</a></p>
      <p>Chapter 3 onwards <a href="${NS}manga/river-lanterns/">Click here.</a></p>
      <script>window.getAdSnippetCallback = function () {};</script>
    </div></div></div><label>Show more</label></div>
    <h3>Latest Chapters</h3><div class="ns-latest"><a href="${NS}river-lanterns-chapter-3/">Chapter 3<span>02-12-2026</span></a></div>
    <h3>Chapter List</h3>
    ${toc ? `<div class="auto-toc"><a href="${NS}2026/07/01/river-lanterns-chapter-1/">Chapter 1 Part 1<span>01-07-2026</span></a><a href="${NS}2026/07/02/river-lanterns-chapter-2/">Chapter 1 Part 2<span>02-07-2026</span></a><a href="${NS}2026/07/02/river-lanterns-chapter-2/">Chapter 1 Part 2<span>02-07-2026</span></a><a href="${NS}river-lanterns-chapter-3/">Chapter 2<span>02-12-2026</span></a></div>` : ''}
    ${premium ? '<div class="nsp-toc nsp-ssr"><h3>Premium Chapters</h3><a class="nsp-btn" href="https://www.patreon.com/c/someone">Next \u00b7 Premium Chapter \u2192</a></div>' : ''}
  </div></div></article></body></html>`,
  chapter: `<html><body><h1>River Lanterns Chapter 2</h1><article><div class="inside-article"><div class="entry-content">
    <style>.ns-patreon{color:red}</style>
    <div class="ns-patreon">Want to read ahead? Advanced chapters are on Patreon!</div>
    <p>${LONG}</p>
    <div class="ns-ad"><div class="wordads-tag"><script>ads()</script></div></div>
    <p>${LONG}<script>track()</script></p>
    <figure><img src="${UP}map.png"></figure>
    <hr>
    <p>${LONG}</p>
    <div class="nsl-bar"><a href="${NS}my-library/">My Library</a></div>
    <span id="wordads-inline-marker" style="display:none"></span>
    <div><a href="${NS}river-lanterns-chapter-1/">\u2190 Previous</a><a href="${NS}river-lanterns/">Chapter List</a></div>
    <div class="auto-recs"><a href="${NS}other/">Other Novel</a></div>
    <div class="jp-relatedposts">Related</div>
  </div></div></article></body></html>`,
  check: '<!DOCTYPE html><title>Checking your browser...</title><noscript><p>Javascript required</p></noscript><script src="/__challenge/probes.js"></script>',
};
function nsRoute(opts = {}) {
  return url => {
    if (opts.check) return [403, nsPages.check];
    if (url === NS + 'genre/all/') return [200, nsPages.catalogue];
    if (url === NS) return [200, nsPages.home];
    if (url === NS + 'manga/river-lanterns/' || url === NS + 'a-new-tale/') {
      return [200, nsPages.novel(opts.premium !== false, opts.toc !== false)];
    }
    if (url === NS + 'river-lanterns-chapter-3/') return [200, nsPages.chapter];
    return null;
  };
}

// --------------------------------------------------------------------- WeebsRead
const WR = 'https://www.weebsread.com/';
const IMG = 'https://blogger.googleusercontent.com/img/b/AAA/';
function entry(o) {
  return {
    id: { $t: 'tag:blogger.com,1999:blog-1.post-' + o.id },
    title: { $t: o.title },
    published: { $t: o.published || '2026-01-01T00:00:00.000+08:00' },
    category: o.labels.map(term => ({ term })),
    link: [{ rel: 'replies', href: WR + 'x' }, { rel: 'alternate', href: WR + o.path + '?m=1' }],
    'media$thumbnail': o.thumb === undefined ? { url: IMG + 's72-c/' + o.id + '.jpg' } : o.thumb,
    content: o.content === undefined ? undefined : { $t: o.content },
  };
}
const novels = [
  entry({ id: 101, title: 'Lantern Keeper', path: '2026/10/lantern-keeper.html', labels: ['featured', 'novel', 'Lantern_Keeper'] }),
  entry({ id: 102, title: 'Silent Harbor?', path: '2026/09/silent-harbor.html', labels: ['novel', 'Silent_Harbor', 'dropped'] }),
  entry({ id: 103, title: 'Paper Moon', path: '2026/08/paper-moon.html', labels: ['completed', 'Paper_Moon', 'novel'],
    thumb: { url: 'https://lh3.googleusercontent.com/blogger_img_proxy/XYZ=s72-c' } }),
  entry({ id: 104, title: 'Two Labels', path: '2026/07/two-labels.html', labels: ['novel', 'Two_A', 'Two_B'] }),
];
const harborPost = `<div class="screen-reader-only"><p>Hidden copy.</p></div>
  <section><img alt="Novel Cover" src="${IMG}s1184/harbor.jpg" />
  <h1 class="text-3xl">Silent Harbor?&nbsp;</h1>
  <p class="text-lg">By <span class="text-blue-400">Rain Writer&nbsp;</span></p>
  <span id="chapterCount">Loading...</span>
  <div><span class="genre-tag">Mystery</span> <span class="genre-tag">Drama</span></div>
  <div class="flex"><span class="text-gray-400">Status:</span> <span class="text-green-400">Completed</span></div>
  <div class="tab-content active" id="synopsis"><div class="prose"><p>A harbor where no ship makes a sound.</p><p>One sailor listens anyway.</p></div></div>
  <div class="tab-content hidden" id="chapters"></div></section>`;
// 160 chapters of Silent Harbor (two feed pages), newest first as Blogger sends them,
// plus a repeated entry, a "Prologue" and a "Side Story" without a number, and
// posting times that are not reading order (seen live 2026-12-02: a batch upload
// posted chapters 11-20 before 1-10, and 3-4 after 5-6 at the same minute).
function harborChapters() {
  const at = n => {
    // chapters 1-10 posted after 11-20; 3 and 4 at the same minute as 5 and 6
    const slot = n <= 10 ? n + 20 : n <= 20 ? n - 10 : n;
    const minute = (n === 3 || n === 4) ? 25 : slot;
    return new Date(Date.UTC(2026, 0, 1) + minute * 3600 * 1000).toISOString().replace('Z', '+00:00');
  };
  const out = [];
  for (let n = 160; n >= 1; n--) {
    out.push(entry({ id: 1000 + n, title: 'Silent Harbor? - Chapter ' + n, path: `2026/02/silent-harbor_${n}.html`,
      labels: ['chapter', 'Silent_Harbor'], published: at(n) }));
  }
  out.push(entry({ id: 999, title: 'Silent Harbor? \u2013 Prologue', path: '2026/01/silent-harbor-prologue.html',
    labels: ['chapter', 'Silent_Harbor'], published: '2025-12-31T00:00:00.000+00:00' }));
  out.unshift(entry({ id: 998, title: 'Silent Harbor? - Side Story', path: '2026/03/silent-harbor-side.html',
    labels: ['chapter', 'Silent_Harbor'], published: new Date(Date.UTC(2026, 0, 1) + 90.5 * 3600 * 1000).toISOString().replace('Z', '+00:00') }));
  out.splice(5, 0, out[5]);
  return out;
}
function feed(entries, total, startIndex, max) {
  const page = entries.slice(startIndex - 1, startIndex - 1 + max);
  return JSON.stringify({ feed: { 'openSearch$totalResults': { $t: String(total) }, entry: page.length ? page : undefined } });
}
function wrRoute(opts = {}) {
  const chapters = harborChapters();
  return url => {
    const u = new URL(url);
    const start = parseInt(u.searchParams.get('start-index') || '1', 10);
    const max = parseInt(u.searchParams.get('max-results') || '25', 10);
    if (u.pathname === '/feeds/posts/summary/-/novel') return [200, feed(novels, novels.length, start, max), 'application/json'];
    if (u.pathname === '/feeds/posts/summary/-/chapter') {
      const recent = [
        entry({ id: 1, title: 'Paper Moon - Chapter 9', path: '2026/12/pm9.html', labels: ['chapter', 'Paper_Moon'] }),
        entry({ id: 2, title: 'Silent Harbor? - Chapter 160', path: '2026/12/sh.html', labels: ['chapter', 'Silent_Harbor'] }),
        entry({ id: 3, title: 'Paper Moon - Chapter 8', path: '2026/12/pm8.html', labels: ['chapter', 'Paper_Moon'] }),
      ];
      return [200, feed(recent, recent.length, start, max), 'application/json'];
    }
    if (u.pathname === '/feeds/posts/default/102') {
      return [200, JSON.stringify({ entry: Object.assign({}, novels[1], { content: { $t: harborPost } }) }), 'application/json'];
    }
    if (u.pathname === '/feeds/posts/summary/-/chapter/Silent_Harbor') {
      if (opts.chaptersDown) return [503, 'unavailable'];
      return [200, feed(chapters, chapters.length, start, max), 'application/json'];
    }
    if (u.pathname === '/2026/02/silent-harbor_1.html') {
      if (opts.noContent) return [200, '<html><body><div class="post-outer">gone</div></body></html>'];
      return [200, `<html><body><h1>Silent Harbor? - Chapter 1</h1><div class="container"><div id="chapterContent" class="chapter-text">
        Chapter 1: Fog<br/> \u200b<br/> \u200bTranslation by: Someone<br/> \u200b<br/> ${LONG}<br/>&nbsp;<br/><b>${LONG}</b><br/>
        <script>counter()</script>\u200b\u200b<br/>${LONG}</div></div></body></html>`];
    }
    return null;
  };
}

async function main() {
  const results = [];
  const test = async (name, fn) => {
    try { await fn(); results.push(true); console.log('PASS', name); }
    catch (e) { results.push(false); console.log('FAIL', name, '-', e.message); }
  };

  // ------------------------------------------------------------ NovelScroll
  await test('NovelScroll: every request names the plugin, never a browser', async () => {
    const t = load(scrollFile, nsRoute());
    await t.plugin.popularNovels(1, { showLatestNovels: true, filters: {} });
    await t.plugin.parseNovel('manga/river-lanterns');
    await t.plugin.parseChapter('river-lanterns-chapter-3');
    assert(t.requests.length >= 4, 'requests: ' + t.requests.length);
    for (const r of t.requests) {
      const ua = r.headers['User-Agent'];
      assert.strictEqual(ua, 'NovelScroll-plugin/' + t.plugin.version +
        ' (unofficial novel plugin for LNReader and Nekori; +https://github.com/8Chronicle8/unofficial-novel-plugins)', r.url);
      assert(!/Mozilla|Chrome|Safari/.test(ua), 'browser-like user agent for ' + r.url);
    }
  });
  await test('NovelScroll: browse lists the catalogue, covers through the image CDN', async () => {
    const t = load(scrollFile, nsRoute());
    const list = await t.plugin.popularNovels(1, { showLatestNovels: false, filters: {} });
    assert.deepStrictEqual(list.map(n => n.path), ['manga/river-lanterns', 'manga/the-heirs-garden', 'manga/stone-bridge']);
    assert.strictEqual(list[0].cover, 'https://i0.wp.com/novelscroll.com/wp-content/uploads/2026/07/a.jpg?fit=225%2C300&ssl=1');
    assert.strictEqual(list[1].cover, 'https://i0.wp.com/novelscroll.com/wp-content/uploads/2026/07/b.jpg?ssl=1');
    assert.deepStrictEqual(await t.plugin.popularNovels(2, { filters: {} }), []);
  });
  await test('NovelScroll: latest follows the homepage, one path per novel', async () => {
    const t = load(scrollFile, nsRoute());
    const list = await t.plugin.popularNovels(1, { showLatestNovels: true, filters: {} });
    assert.deepStrictEqual(list.map(n => [n.name, n.path]), [
      ['Stone Bridge', 'manga/stone-bridge'],            // "(SB)" dropped for matching
      ['A New Tale', 'a-new-tale'],                      // not in the catalogue: its page
      ['The Heir\u2019s Garden', 'manga/the-heirs-garden'], // straight vs curly apostrophe
    ]);
    assert.strictEqual(list[1].cover, 'https://i0.wp.com/novelscroll.com/wp-content/uploads/2026/07/new.jpg?ssl=1');
    assert(t.warnings.some(w => /not in the catalogue, listed by their page: A New Tale$/.test(w)), t.warnings.join(' | '));
  });
  await test('NovelScroll: search matches catalogue titles; one request; no second page', async () => {
    const t = load(scrollFile, nsRoute());
    assert.deepStrictEqual((await t.plugin.searchNovels('heir\'s', 1)).map(n => n.path), ['manga/the-heirs-garden']);
    assert.deepStrictEqual((await t.plugin.searchNovels('LANTERN', 1)).map(n => n.path), ['manga/river-lanterns']);
    assert.deepStrictEqual(await t.plugin.searchNovels('nothing like this', 1), []);
    assert.deepStrictEqual(await t.plugin.searchNovels('lantern', 2), []);
    assert.strictEqual(t.requests.length, 3);
  });
  await test('NovelScroll: a novel has its details, a clean synopsis and every chapter once, in order', async () => {
    const t = load(scrollFile, nsRoute());
    const n = await t.plugin.parseNovel('manga/river-lanterns');
    assert.strictEqual(n.name, 'River Lanterns');
    assert.strictEqual(n.path, 'manga/river-lanterns');
    assert.strictEqual(n.status, 'Ongoing');
    assert.strictEqual(n.cover, 'https://i0.wp.com/novelscroll.com/wp-content/uploads/2026/07/%E6%B2%B3%E7%81%AF.jpg?ssl=1');
    assert.strictEqual(n.summary, 'A ferryman finds a lantern that will not go out.\n\nEvery night it shows him a different shore.\n\n' +
      'Premium (advance) chapters are on the translator\'s Patreon and are not listed here.');
    assert.deepStrictEqual(n.chapters, [
      { name: 'Chapter 1 Part 1', path: '2026/07/01/river-lanterns-chapter-1', releaseTime: '2026-07-01', chapterNumber: 1 },
      { name: 'Chapter 1 Part 2', path: '2026/07/02/river-lanterns-chapter-2', releaseTime: '2026-07-02', chapterNumber: 2 },
      { name: 'Chapter 2', path: 'river-lanterns-chapter-3', releaseTime: '2026-12-02', chapterNumber: 3 },
    ]);
    const noPremium = await load(scrollFile, nsRoute({ premium: false })).plugin.parseNovel('manga/river-lanterns');
    assert(!/Patreon/.test(noPremium.summary), noPremium.summary);
  });
  await test('NovelScroll: a novel outside the catalogue opens by its page; other paths are refused', async () => {
    const t = load(scrollFile, nsRoute());
    assert.strictEqual((await t.plugin.parseNovel('a-new-tale')).chapters.length, 3);
    assert.strictEqual(t.requests[0].url, NS + 'a-new-tale/');
    await fails(t.plugin.parseNovel('2026/07/01/river-lanterns-chapter-1'), /Not a NovelScroll novel path/);
  });
  await test('NovelScroll: a chapter keeps its text blocks only', async () => {
    const t = load(scrollFile, nsRoute());
    const html = await t.plugin.parseChapter('river-lanterns-chapter-3');
    const $ = cheerio.load(html);
    assert.strictEqual($('p').length, 3);
    assert.strictEqual($('hr').length, 1);
    assert.strictEqual($('figure img').attr('src'), 'https://i0.wp.com/novelscroll.com/wp-content/uploads/2026/07/map.png?ssl=1');
    for (const junk of ['Patreon', 'ads()', 'track()', 'My Library', 'Previous', 'Chapter List', 'Other Novel', 'Related', '.ns-patreon']) {
      assert(!html.includes(junk), 'kept: ' + junk);
    }
  });
  await test('NovelScroll: its browser check page is named, not shown as a bare HTTP error', async () => {
    const t = load(scrollFile, nsRoute({ check: true }));
    const e = await fails(t.plugin.popularNovels(1, { filters: {} }), /answered this plugin with its "Checking your browser\.\.\." page, which only a browser can pass/);
    assert.strictEqual(e.status, 403);
    await fails(t.plugin.parseChapter('river-lanterns-chapter-3'), /Checking your browser/);
  });
  await test('NovelScroll: missing pages and changed layouts say so', async () => {
    const t = load(scrollFile, nsRoute());
    const e = await fails(t.plugin.parseNovel('manga/gone'), /NovelScroll returned HTTP 404 for \/manga\/gone\//);
    assert.strictEqual(e.status, 404);
    await fails(load(scrollFile, nsRoute({ toc: false })).plugin.parseNovel('manga/river-lanterns'), /has no chapter list \(\.auto-toc\)/);
    await fails(load(scrollFile, u => [200, '<html><body>nothing</body></html>']).plugin.popularNovels(1, { filters: {} }), /has no novel cards/);
  });

  // ------------------------------------------------------------- WeebsRead
  await test('WeebsRead: browse lists the novels with 400px covers; the label filter works', async () => {
    const t = load(weebsFile, wrRoute());
    const list = await t.plugin.popularNovels(1, { showLatestNovels: false, filters: { label: { value: '' } } });
    assert.deepStrictEqual(list.map(n => n.path), ['2026/10/lantern-keeper.html', '2026/09/silent-harbor.html', '2026/08/paper-moon.html', '2026/07/two-labels.html']);
    assert.strictEqual(list[0].cover, IMG + 's400/101.jpg');
    assert.strictEqual(list[2].cover, 'https://lh3.googleusercontent.com/blogger_img_proxy/XYZ=s400');
    const dropped = await t.plugin.popularNovels(1, { filters: { label: { value: 'dropped' } } });
    assert.deepStrictEqual(dropped.map(n => n.name), ['Silent Harbor?']);
    assert.deepStrictEqual(await t.plugin.popularNovels(2, { filters: {} }), []);
  });
  await test('WeebsRead: latest orders novels by their newest chapter', async () => {
    const t = load(weebsFile, wrRoute());
    const list = await t.plugin.popularNovels(1, { showLatestNovels: true, filters: {} });
    assert.deepStrictEqual(list.map(n => n.name), ['Paper Moon', 'Silent Harbor?', 'Lantern Keeper', 'Two Labels']);
  });
  await test('WeebsRead: search matches titles', async () => {
    const t = load(weebsFile, wrRoute());
    assert.deepStrictEqual((await t.plugin.searchNovels('silent harbor', 1)).map(n => n.name), ['Silent Harbor?']);
    assert.deepStrictEqual(await t.plugin.searchNovels('zzz', 1), []);
  });
  await test('WeebsRead: a novel has its details and every chapter, across feed pages, in reading order', async () => {
    const t = load(weebsFile, wrRoute());
    const n = await t.plugin.parseNovel('2026/09/silent-harbor.html');
    assert.strictEqual(n.name, 'Silent Harbor?');
    assert.strictEqual(n.author, 'Rain Writer');
    assert.strictEqual(n.status, 'Completed');
    assert.strictEqual(n.genres, 'Mystery,Drama');
    assert.strictEqual(n.cover, IMG + 's1184/harbor.jpg');
    assert.strictEqual(n.summary, 'A harbor where no ship makes a sound.\n\nOne sailor listens anyway.\n\nWeebsRead marks this translation as dropped.');
    assert.strictEqual(n.chapters.length, 162, 'chapters: ' + n.chapters.length);
    assert.deepStrictEqual(n.chapters[0], { name: 'Prologue', path: '2026/01/silent-harbor-prologue.html',
      releaseTime: '2025-12-31T00:00:00.000+00:00', chapterNumber: undefined });
    const names = n.chapters.map(c => c.name);
    const expected = ['Prologue'];
    for (let i = 1; i <= 160; i++) { expected.push('Chapter ' + i); if (i === 90) expected.push('Side Story'); }
    assert.deepStrictEqual(names, expected);
    assert.strictEqual(n.chapters[1].chapterNumber, 1);
    assert.strictEqual(n.chapters[161].chapterNumber, 160);
    assert.strictEqual(n.chapters[1].releaseTime, '2026-01-01T21:00:00.000+00:00');
    const chapterFeed = t.requests.filter(r => r.url.includes('/-/chapter/Silent_Harbor'));
    assert.deepStrictEqual(chapterFeed.map(r => new URL(r.url).searchParams.get('start-index')), ['1', '151']);
    assert(chapterFeed.every(r => /max-results=150/.test(r.url) && /orderby=published/.test(r.url)), chapterFeed[0].url);
  });
  await test('WeebsRead: a chapter becomes paragraphs, blank and zero-width lines dropped', async () => {
    const t = load(weebsFile, wrRoute());
    const html = await t.plugin.parseChapter('2026/02/silent-harbor_1.html');
    const $ = cheerio.load(html);
    assert.deepStrictEqual($('p').map((i, p) => $(p).text().trim().slice(0, 20)).get(),
      ['Chapter 1: Fog', 'Translation by: Some', LONG.slice(0, 20), LONG.slice(0, 20), LONG.slice(0, 20)]);
    assert.strictEqual($('p b').length, 1);
    assert(!/\u200b|counter\(\)/.test(html), 'kept a zero-width space or a script');
    assert.strictEqual(t.requests[0].url, WR + '2026/02/silent-harbor_1.html');
  });
  await test('WeebsRead: failures say what is missing', async () => {
    await fails(load(weebsFile, wrRoute()).plugin.parseNovel('2020/01/nope.html'), /no longer lists a novel at 2020\/01\/nope\.html/);
    await fails(load(weebsFile, wrRoute()).plugin.parseNovel('2026/07/two-labels.html'), /has 2 labels of its own \(Two_A, Two_B\)/);
    const e = await fails(load(weebsFile, wrRoute({ chaptersDown: true })).plugin.parseNovel('2026/09/silent-harbor.html'), /WeebsRead returned HTTP 503 for \/feeds\/posts\/summary\/-\/chapter\/Silent_Harbor/);
    assert.strictEqual(e.status, 503);
    await fails(load(weebsFile, wrRoute({ noContent: true })).plugin.parseChapter('2026/02/silent-harbor_1.html'), /has no #chapterContent block/);
    await fails(load(weebsFile, u => [200, '{"feed":{"openSearch$totalResults":{"$t":"0"}}}', 'application/json']).plugin.popularNovels(1, { filters: {} }), /lists no novels/);
  });

  const failed = results.filter(r => !r).length;
  assert(results.length >= 15, 'only ' + results.length + ' cases ran');
  console.log(`${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.error('FAIL harness:', e); process.exit(1); });
