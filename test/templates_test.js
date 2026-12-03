// The Madara and LightNovelWP template plugins on stand-in pages, offline.
//
//   node templates_test.js <madara plugin.js> <lightnovelwp plugin.js>
//
// check.sh passes fixtures/madara-template-plugin.js (the Madara template's
// output for Noice Translations, kept as a fixture after that plugin left the
// repository on 2026-12-03 because its site stopped loading) and
// dobytranslations.js, both emitted by `scripts/lnrepo.py regen`. What this pins down: a
// site's refusal (rate limit, Cloudflare check, HTTP error) is raised with its
// reason instead of being read as an empty list; the Madara listing base is
// found and kept; the end of a list or of search results is an empty page;
// a chapter-list request a site does not support is logged and the other one
// tried, while a refusal is raised; a chapter without text is an error.
const fs = require('fs');
const assert = require('assert');
const cheerio = require('cheerio');

const [madaraFile, lnwpFile] = process.argv.slice(2);
if (!madaraFile || !lnwpFile) { console.error('usage: node templates_test.js <madara plugin.js> <lightnovelwp plugin.js>'); process.exit(2); }
const LONG = 'The lanterns along the river had all been lit by the time the boat reached the old stone bridge. ';

function answer(url, status, body, headers) {
  const r = new Response(body, { status, headers: Object.assign({ 'Content-Type': 'text/html; charset=utf-8' }, headers || {}) });
  Object.defineProperty(r, 'url', { value: url });
  return r;
}
function load(file, route) {
  const requests = [], warnings = [];
  const fetchApi = async (url, init) => {
    url = String(url);
    requests.push(((init && init.method) || 'GET') + ' ' + url);
    const hit = route(url, init || {});
    if (!hit) return answer(url, 404, '<html><title>Page not found</title></html>');
    return answer(url, hit[0], hit[1], hit[2]);
  };
  const libs = {
    cheerio,
    '@libs/fetch': { fetchApi },
    '@libs/defaultCover': { defaultCover: 'DEFAULT-COVER' },
    '@libs/storage': { storage: { get: () => undefined, set: () => {} } },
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
const RATE = [429, '<html><head><title>429 Too Many Requests</title></head><body><h1>429 Too Many Requests</h1></body></html>'];
const CHECK = [403, '<!DOCTYPE html><html><head><title>Just a moment...</title></head><body></body></html>', { 'cf-mitigated': 'challenge' }];

(async () => {
  // ------------------------------------------------------------------ Madara
  {
    const site = load(madaraFile, () => null).plugin.site;
    const host = site.replace(/^https?:\/\/|\/$/g, '');
    const card = (slug, title) => `<div class="page-item-detail"><div class="item-thumb"><a href="${site}manga/${slug}/"><img data-src="${site}c/${slug}.jpg"></a></div>
      <div class="item-summary"><div class="post-title"><h3 class="h5"><a href="${site}manga/${slug}/">${title}</a></h3></div></div></div>`;
    const listing = `<html><body><div class="page-listing-item">${card('river-lanterns', 'River Lanterns')}${card('stone-bridge', 'Stone Bridge')}</div></body></html>`;
    const novel = (holder) => `<html><body><div class="post-title"><h1>River Lanterns</h1></div>
      <div class="summary_image"><img src="${site}c/river.jpg"></div><div class="summary__content"><p>A ferryman.</p></div>
      <div class="author-content"><a href="#">A. Writer</a></div><div class="post-status"><div class="summary-content">OnGoing</div></div>
      <div id="manga-chapters-holder" data-id="${holder}"></div></body></html>`;
    const chapters = `<ul><li class="wp-manga-chapter"><a href="${site}manga/river-lanterns/chapter-2/">Chapter 2</a></li>
      <li class="wp-manga-chapter premium-block"><a href="${site}manga/river-lanterns/chapter-3/">Chapter 3</a></li>
      <li class="wp-manga-chapter"><a href="${site}manga/river-lanterns/chapter-1/">Chapter 1</a></li></ul>`;
    const route = (opts = {}) => (url, init) => {
      if (opts.all) return opts.all;
      const u = url.replace(site, '/');
      if (u.startsWith('/novel/')) return null; // this install lists under /manga/
      if (u === '/manga/?m_orderby=views' || u === '/manga/?m_orderby=latest') return opts.listing || [200, listing];
      if (u === '/manga/page/2/?m_orderby=views') return [200, listing];
      if (u.startsWith('/manga/page/')) return null; // past the last page
      if (u === '/manga/river-lanterns/') return [200, novel(77)];
      if (u === '/manga/river-lanterns/ajax/chapters/') return opts.ajax || [400, '0'];
      if (u === '/wp-admin/admin-ajax.php' && /manga=77/.test(init.body)) return opts.adminAjax || [200, chapters];
      if (u === '/manga/river-lanterns/chapter-1/') return [200, `<div class="reading-content"><p>${LONG}</p></div>`];
      if (u === '/manga/river-lanterns/chapter-2/') return [200, '<div class="reading-content"><p> </p></div>'];
      if (u === '/page/1/?s=river&post_type=wp-manga') return [200, `<div class="c-tabs-item__content">${card('river-lanterns', 'River Lanterns')}</div>`];
      return null;
    };

    // The listing base is found (/novel/ answers 404), then kept.
    let t = load(madaraFile, route());
    const pop = await t.plugin.popularNovels(1, { filters: {} });
    assert.deepStrictEqual(pop.map(n => n.path), ['manga/river-lanterns/', 'manga/stone-bridge/']);
    assert.deepStrictEqual(t.requests, ['GET ' + site + 'novel/?m_orderby=views', 'GET ' + site + 'manga/?m_orderby=views']);
    assert.strictEqual((await t.plugin.popularNovels(2, { filters: {} })).length, 2);
    assert.strictEqual(t.requests.pop(), 'GET ' + site + 'manga/page/2/?m_orderby=views');
    assert.deepStrictEqual(await t.plugin.popularNovels(3, { filters: {} }), [], 'a 404 past the last page ends the list');

    // Refusals say why, wherever they come.
    await fails(load(madaraFile, route({ all: RATE })).plugin.popularNovels(1, { filters: {} }), new RegExp(host.replace(/\./g, '\\.') + ' is limiting requests \\(HTTP 429\\)'));
    await fails(load(madaraFile, route({ listing: RATE })).plugin.popularNovels(1, { filters: {} }), /limiting requests \(HTTP 429\)/);
    await fails(load(madaraFile, route({ all: CHECK })).plugin.popularNovels(1, { filters: {} }), /asked for a Cloudflare check\. Open the site in WebView/);
    await fails(load(madaraFile, route({ listing: [503, 'busy'] })).plugin.popularNovels(1, { filters: {} }), /returned HTTP 503/);
    await fails(load(madaraFile, () => null).plugin.popularNovels(1, { filters: {} }), /lists no novels under \/novel\/, \/manga\//);
    await fails(load(madaraFile, route({ all: RATE })).plugin.searchNovels('river', 1), /HTTP 429/);

    // Chapters: ajax/chapters/ unsupported (HTTP 400) is logged, admin-ajax answers.
    t = load(madaraFile, route());
    const nov = await t.plugin.parseNovel('manga/river-lanterns/');
    assert.strictEqual(nov.name, 'River Lanterns');
    assert.deepStrictEqual(nov.chapters.map(c => c.name), ['Chapter 1', '🔒 Chapter 3', 'Chapter 2']);
    assert(t.warnings.some(w => /ajax\/chapters\/: .*HTTP 400/.test(w)), 'the unsupported request is logged');
    // ...but a refusal of either is the site's answer for the novel.
    await fails(load(madaraFile, route({ ajax: RATE })).plugin.parseNovel('manga/river-lanterns/'), /HTTP 429/);
    await fails(load(madaraFile, route({ adminAjax: [502, 'bad gateway'] })).plugin.parseNovel('manga/river-lanterns/'), /HTTP 502/);
    await fails(load(madaraFile, route()).plugin.parseNovel('manga/gone/'), /HTTP 404/);

    // Chapter text.
    assert.match(await load(madaraFile, route()).plugin.parseChapter('manga/river-lanterns/chapter-1/'), /lanterns along the river/);
    await fails(load(madaraFile, route()).plugin.parseChapter('manga/river-lanterns/chapter-2/'), /No chapter text at .*chapter-2/);

    // Search, and its end.
    assert.strictEqual((await load(madaraFile, route()).plugin.searchNovels('river', 1)).length, 1);
    assert.deepStrictEqual(await load(madaraFile, route()).plugin.searchNovels('river', 2), []);
  }

  // ------------------------------------------------------------ LightNovelWP
  {
    const site = load(lnwpFile, () => null).plugin.site;
    const card = (slug, title) => `<article class="bs"><div class="bsx"><a href="${site}series/${slug}/" title="${title}"><img src="${site}c/${slug}.jpg"></a></div></article>`;
    const route = (opts = {}) => url => {
      if (opts.all) return opts.all;
      const u = url.replace(site, '/');
      if (u.startsWith('/series/?page=1&order=popular')) return [200, `<div class="listupd">${card('river-lanterns', 'River Lanterns')}</div>`];
      if (u === '/series/river-lanterns/') {
        return [200, `<h1 class="entry-title">River Lanterns</h1><div class="eplister"><ul>
          <li><a href="${site}river-lanterns-chapter-2/"><div class="epl-title">Chapter 2</div></a></li>
          <li><a href="${site}river-lanterns-chapter-1/"><div class="epl-title">Chapter 1</div></a></li></ul></div>`];
      }
      if (u === '/river-lanterns-chapter-1/') return [200, `<div class="epcontent entry-content"><p>${LONG}</p><script>ads()</script></div>`];
      if (u === '/river-lanterns-chapter-2/') return [200, '<div class="epcontent entry-content"><script>ads()</script></div>'];
      if (u === '/page/1/?s=river') return [200, `<div class="listupd">${card('river-lanterns', 'River Lanterns')}</div>`];
      return null;
    };
    assert.strictEqual((await load(lnwpFile, route()).plugin.popularNovels(1, { filters: {} })).length, 1);
    await fails(load(lnwpFile, route({ all: RATE })).plugin.popularNovels(1, { filters: {} }), /is limiting requests \(HTTP 429\)/);
    await fails(load(lnwpFile, route({ all: CHECK })).plugin.parseNovel('series/river-lanterns/'), /Cloudflare check/);
    const nov = await load(lnwpFile, route()).plugin.parseNovel('series/river-lanterns/');
    assert.deepStrictEqual(nov.chapters.map(c => c.name), ['Chapter 1', 'Chapter 2']);
    await fails(load(lnwpFile, route()).plugin.parseNovel('series/gone/'), /HTTP 404/);
    const ch = await load(lnwpFile, route()).plugin.parseChapter('river-lanterns-chapter-1/');
    assert.match(ch, /lanterns along the river/);
    assert(!/ads\(\)/.test(ch));
    await fails(load(lnwpFile, route()).plugin.parseChapter('river-lanterns-chapter-2/'), /No chapter text/);
    assert.strictEqual((await load(lnwpFile, route()).plugin.searchNovels('river', 1)).length, 1);
    assert.deepStrictEqual(await load(lnwpFile, route()).plugin.searchNovels('river', 2), []);
  }

  console.log('templates offline: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
