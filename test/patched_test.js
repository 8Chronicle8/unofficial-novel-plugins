// The fixes in plugins made by scripts/make_patched.js, on stand-in pages, offline.
//
//   node patched_test.js <nightjarreadsp.js> <bloodcoretlp.js> <royalroadp.js> <boonnovelp.js>
//                        <kdtnovelsp.js> <dragonholicp.js> <novelightp.js>
//
// The pages below are made by hand in the shapes the sites served on
// 2026-12-03 (no text copied from them). Each check is one of the fixes
// listed in scripts/patches/; run against the official plugins
// (scripts/upstream/*.js) every one of them fails.
const fs = require('fs');
const assert = require('assert');
const cheerio = require('cheerio');

const [nightjarFile, bloodcoreFile, royalroadFile, boonFile, kdtFile, dragonholicFile, novelightFile] = process.argv.slice(2);
if (!novelightFile) { console.error('usage: node patched_test.js <nightjarreadsp.js> <bloodcoretlp.js> <royalroadp.js> <boonnovelp.js> <kdtnovelsp.js> <dragonholicp.js> <novelightp.js>'); process.exit(2); }
const LONG = 'The lanterns along the river had all been lit by the time the boat reached the old stone bridge.';

function load(file, pages, settings) {
  const warnings = [];
  const get = url => {
    url = String(url);
    if (!(url in pages)) throw new Error('no stand-in page for ' + url);
    return pages[url];
  };
  const libs = {
    cheerio,
    '@libs/fetch': {
      fetchApi: async url => { const r = new Response(get(url), { status: 200, headers: { 'Content-Type': 'text/html' } }); Object.defineProperty(r, 'url', { value: String(url) }); return r; },
      fetchText: async url => get(url),
    },
    '@libs/novelStatus': { NovelStatus: { Unknown: 'Unknown', Ongoing: 'Ongoing', Completed: 'Completed' } },
    '@libs/defaultCover': { defaultCover: 'DEFAULT-COVER' },
    '@libs/storage': { storage: { get: k => (settings || {})[k], set: () => {} } },
    '@libs/filterInputs': { FilterTypes: { Picker: 'Picker', CheckboxGroup: 'Checkbox', Switch: 'Switch',
      ExcludableCheckboxGroup: 'XCheckbox', TextInput: 'Text' } },
    '@libs/isAbsoluteUrl': { isUrlAbsolute: u => /^https?:\/\//.test(u) },
    htmlparser2: require('htmlparser2'),
    dayjs: require('dayjs'),
  };
  const exp = {};
  const console_ = Object.assign({}, console, { warn: m => warnings.push(m) });
  new Function('require', 'exports', 'module', 'console', fs.readFileSync(file, 'utf8'))(
    n => { if (n in libs) return libs[n]; throw new Error('unknown module ' + n); }, exp, { exports: exp }, console_);
  return { plugin: exp.default, warnings };
}
const text = html => cheerio.load(html).text().replace(/\s+/g, ' ').trim();

// A Next.js page whose stream holds `rows`, in two script chunks.
function flightPage(rows) {
  const half = Math.floor(rows.length / 2);
  return '<!DOCTYPE html><html><body>' +
    [rows.slice(0, half), rows.slice(half)].map(r => '<script>self.__next_f.push([1,' + JSON.stringify(r) + '])</script>').join('') +
    '</body></html>';
}

(async () => {
  // ------------------------------------------------------------ Nightjar Reads
  {
    const site = 'https://nightjarreads.com';
    const record = (body, locked) => '8:[null,["$","$L2d",null,{"novel":{"slug":"river-lanterns","title":"River Lanterns"},' +
      '"chapter":{"number":1,"title":"The Lantern","tier":"free"},"body":' + JSON.stringify(body) +
      ',"translatorNotes":null,"alreadyReported":false,"locked":' + locked + ',"comments":{"comments":[]}}]]\n';
    const body = [
      { kind: 'paragraph', lines: ['“Bang!”'] },
      { kind: 'paragraph', lines: [LONG, ' Second line of the same paragraph. '] },
      { kind: 'paragraph', lines: ['<b>not markup</b> & more'] },
      { kind: 'scene-break', lines: ['* * *'] },
      { kind: 'image' },
      { kind: 'paragraph', lines: ['   '] },
      { kind: 'paragraph', lines: ['Advance chapters at Nightjar Reads · nightjarreads.com'] },
    ];
    const pages = {
      [site + '/novel/river-lanterns/1']: flightPage('0:{"P":null}\n' + record(body, false) +
        '9:["$","aside",null,{"recommended":[{"slug":"other","locked":true}]}]\n'),
      [site + '/novel/river-lanterns/2']: flightPage('0:{"P":null}\n' + record(null, true)),
    };
    const t = load(nightjarFile, pages);
    const html = await t.plugin.parseChapter('/novel/river-lanterns/1');
    const $ = cheerio.load(html);
    assert.deepStrictEqual($('p').map((i, e) => $(e).html()).get(), [
      '“Bang!”',
      LONG + '<br>Second line of the same paragraph.',
      '&lt;b&gt;not markup&lt;/b&gt; &amp; more',
      '* * *',
    ], 'each paragraph block is a paragraph, its lines joined by line breaks, escaped; the advert and empty blocks are left out');
    assert(!/Advance chapters/.test(text(html)));
    assert(t.warnings.some(w => /block 3 has kind "scene-break", kept as a paragraph/.test(w)), 'another kind with lines is kept and logged');
    assert(t.warnings.some(w => /block 4 has kind "image" and no lines, left out/.test(w)), 'one without lines is logged as left out');
    assert.match(text(await t.plugin.parseChapter('/novel/river-lanterns/2')), /This chapter is locked on Nightjar Reads/,
      'a locked chapter still says so');
  }

  // --------------------------------------------------------------- BloodcoreTL
  {
    const site = 'https://bloodcoretl.com';
    const page = inner => `<!DOCTYPE html><html><body><main><h1>Chapter 1: The Lantern</h1>${inner}
      <button>Show Notes</button></main><script id="__NEXT_DATA__" type="application/json">{"props":{}}</script></body></html>`;
    const t = load(bloodcoreFile, {
      [site + '/chapter/chapter-1']: page(`<div class="reader-prose mx-auto"><p>${LONG}</p><p>${LONG}</p></div>`),
      [site + '/chapter/chapter-2']: page('<div class="reader-prose"> </div>'),
    });
    const html = await t.plugin.parseChapter('/chapter/chapter-1');
    assert.strictEqual(cheerio.load(html)('p').length, 2, 'the text comes from div.reader-prose');
    let err = null;
    try { await t.plugin.parseChapter('/chapter/chapter-2'); } catch (e) { err = e; }
    assert(err && /no chapter text at \/chapter\/chapter-2/.test(err.message), 'an empty block is still an error');
  }

  // ------------------------------------------- Royal Road and BoonNovel (Nekori)
  // Nekori's rule (js-runtime normalizePluginNovel, 0.1.3): a plugin with
  // parsePage is paged, and its parseNovel must give a whole totalPages >= 1
  // and chapters whose page, if any, is a whole number.
  const nekoriAccepts = (plugin, novel) => {
    if (typeof plugin.parsePage !== 'function') return true;
    return Number.isInteger(novel.totalPages) && novel.totalPages >= 1 &&
      novel.chapters.every(c => c.page == null || /^[1-9]\d*$/.test(c.page));
  };
  {
    const site = 'https://www.royalroad.com/';
    const chapters = [1, 2].map(n => ({ id: n, volumeId: 7, title: 'Chapter ' + n, date: '2026-01-0' + n + 'T00:00:00Z', order: n,
      url: '/fiction/99/river-lanterns/chapter/' + (100 + n) + '/chapter-' + n }));
    const page = `<!DOCTYPE html><html><body><h1>River Lanterns</h1><a href="/profile/5">A. Writer</a>
      <div class="description"><p>A ferryman.</p></div><script>window.chapters = ${JSON.stringify(chapters)};
      window.volumes = [{"id":7,"title":"Volume One"}];</script></body></html>`;
    const pages = { [site + 'fiction/99/river-lanterns']: page };
    let t = load(royalroadFile, pages);
    let novel = await t.plugin.parseNovel('fiction/99/river-lanterns');
    assert.deepStrictEqual(novel.chapters.map(c => c.path), ['fiction/99/chapter/101', 'fiction/99/chapter/102']);
    assert.strictEqual(novel.totalPages, 1, 'one page holding the whole list');
    assert(nekoriAccepts(t.plugin, novel), 'Nekori accepts the novel');
    assert.strictEqual((await t.plugin.parsePage('fiction/99/river-lanterns', '1')).chapters.length, 2, 'page 1 is the whole list');
    // With the volume view setting the pages are volume titles: no totalPages,
    // so LNReader still lists the volumes.
    t = load(royalroadFile, pages, { enableVol: true });
    novel = await t.plugin.parseNovel('fiction/99/river-lanterns');
    assert.deepStrictEqual(novel.chapters.map(c => c.page), ['Volume One', 'Volume One']);
    assert.strictEqual(novel.totalPages, undefined);
  }
  {
    const site = 'https://reader.boondollars.com';
    const t = load(boonFile, {
      [site + '/api/public/books/12']: JSON.stringify({ id: 12, title: 'River Lanterns', author: 'A. Writer', description: 'A ferryman.',
        status: 'ongoing', tags: ['Drama'] }),
      [site + '/api/public/books/12/chapters']: JSON.stringify({ chapters: [{ chapter: 2, title: '' }, { chapter: 1, title: 'The Lantern' }] }),
    });
    const novel = await t.plugin.parseNovel('/book/12');
    assert.deepStrictEqual(novel.chapters.map(c => c.name), ['Chapter 1: The Lantern', 'Chapter 2']);
    assert.strictEqual(novel.totalPages, 1);
    assert(nekoriAccepts(t.plugin, novel), 'Nekori accepts the novel');
  }

  // --------------------------------------- KDT Novels, Dragonholic: hide locked
  {
    const site = 'https://kdtnovels.net/';
    const groups = { groups: [{ label: 'Volume 1', chapters: [
      { slug: 'river-1', chapter_no: '1', subtitle: 'The Lantern', locked: false },
      { slug: 'river-2', chapter_no: '2', locked: true },
      { slug: 'river-3', chapter_no: '3' }] }] };
    const pages = { [site + 'series/river/']: flightPage('0:{"P":null}\n5:' + JSON.stringify(groups) + '\n')
      .replace('<body>', '<body><main><h1>River Lanterns</h1></main>') };
    let t = load(kdtFile, pages);
    assert.strictEqual(t.plugin.pluginSettings.hideLocked.type, 'Switch', 'the plugin offers the setting');
    let novel = await t.plugin.parseNovel('series/river/');
    assert.deepStrictEqual(novel.chapters.map(c => [c.name, c.chapterNumber]),
      [['Volume 1 · Ch. 1: The Lantern', 1], ['🔒 Volume 1 · Ch. 2', 2], ['Volume 1 · Ch. 3', 3]], 'off: every chapter, locked ones marked');
    t = load(kdtFile, pages, { hideLocked: true });
    novel = await t.plugin.parseNovel('series/river/');
    assert.deepStrictEqual(novel.chapters.map(c => [c.name, c.chapterNumber]),
      [['Volume 1 · Ch. 1: The Lantern', 1], ['Volume 1 · Ch. 3', 3]], 'on: locked chapters left out, numbers kept');
  }
  {
    const site = 'https://dragonholictranslations.com';
    const pages = {
      [site + '/series/river/']: '<!DOCTYPE html><html><body><h1>River Lanterns</h1><script>init({seriesId: 7})</script></body></html>',
      [site + '/api/chapters?series_id=7&load_all=1&sort_order=asc']: JSON.stringify({ data: { chapters: [
        { slug: 'c1', heading: 'Chapter 1', chapter_order: 1, is_premium: false },
        { slug: 'c2', heading: 'Chapter 2', chapter_order: 2, is_premium: true },
        { slug: 'c3', heading: 'Chapter 3', chapter_order: 3 }] } }),
    };
    let t = load(dragonholicFile, pages);
    assert.strictEqual(t.plugin.pluginSettings.hideLocked.type, 'Switch', 'the plugin offers the setting');
    let novel = await t.plugin.parseNovel('river');
    assert.deepStrictEqual(novel.chapters.map(c => [c.name, c.chapterNumber]),
      [['Chapter 1', 1], ['🔒 Chapter 2', 2], ['Chapter 3', 3]], 'off: every chapter, premium ones marked');
    t = load(dragonholicFile, pages, { hideLocked: true });
    novel = await t.plugin.parseNovel('river');
    assert.deepStrictEqual(novel.chapters.map(c => [c.name, c.chapterNumber]),
      [['Chapter 1', 1], ['Chapter 3', 3]], 'on: premium chapters left out');
  }

  // ------------------------------------------------- Novelight: one whole list
  {
    const site = 'https://novelight.net/';
    // The site's list is in pages, newest first: site page 1 holds the newest
    // chapters, its last page the oldest.
    const sitePage = numbers => JSON.stringify({ html: numbers.map(n =>
      `<a href="/book/chapter/${n}"><div class="title">Chapter ${n}</div><div class="date">0${n % 9 + 1}.01.2026</div>` +
      `${n === 5 ? '<div class="cost">10</div>' : ''}</a>`).join('') });
    const ajax = n => site + 'book/ajax/chapter-pagination?csrfmiddlewaretoken=tok&book_id=42&page=' + n;
    const pages = {
      [site + 'book/river']: '<!DOCTYPE html><html><body><h1>River Lanterns</h1><select id="select-pagination-chapter">' +
        '<option value="1">1</option><option value="2">2</option><option value="3">3</option></select>' +
        '<script>window.CSRF_TOKEN = "tok"; const OBJECT_BY_COMMENT = 42</script></body></html>',
      [ajax(1)]: sitePage([7, 6]), [ajax(2)]: sitePage([5, 4, 3]), [ajax(3)]: sitePage([2, 1]),
    };
    const t = load(novelightFile, pages);
    let novel = await t.plugin.parseNovel('book/river');
    assert.strictEqual(novel.totalPages, 1, 'one page');
    assert(nekoriAccepts(t.plugin, novel), 'Nekori accepts the novel');
    assert.deepStrictEqual(novel.chapters.map(c => c.name),
      ['Chapter 1', 'Chapter 2', 'Chapter 3', 'Chapter 4', '🔒 Chapter 5', 'Chapter 6', 'Chapter 7'], 'every page, oldest first, locked marked');
    assert(novel.chapters.every(c => c.page === undefined), 'no chapter names a page');
    assert.strictEqual((await t.plugin.parsePage('book/river', '1')).chapters.length, 7, 'parsePage gives the whole list');
    novel = await load(novelightFile, pages, { hideLocked: true }).plugin.parseNovel('book/river');
    assert.deepStrictEqual(novel.chapters.map(c => c.name).join(','), 'Chapter 1,Chapter 2,Chapter 3,Chapter 4,Chapter 6,Chapter 7', 'hide locked');
  }

  console.log('patched plugins offline: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
