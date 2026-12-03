// The fixes in plugins made by tools/make_patched.js, on stand-in pages, offline.
//
//   node patched_test.js <nightjarreadsp.js> <bloodcoretlp.js>
//
// The pages below are made by hand in the shapes the sites served on
// 2026-12-03 (no text copied from them). Each check is one of the fixes
// listed in tools/patches/; run against the official plugins
// (tools/upstream/*.js) every one of them fails.
const fs = require('fs');
const assert = require('assert');
const cheerio = require('cheerio');

const [nightjarFile, bloodcoreFile] = process.argv.slice(2);
if (!nightjarFile || !bloodcoreFile) { console.error('usage: node patched_test.js <nightjarreadsp.js> <bloodcoretlp.js>'); process.exit(2); }
const LONG = 'The lanterns along the river had all been lit by the time the boat reached the old stone bridge.';

function load(file, pages) {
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

  console.log('patched plugins offline: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
