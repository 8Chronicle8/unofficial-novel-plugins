// Novel Updates-P against the official plugin it is made from, offline.
//
//   node novelupdates_test.js <novelupdatesp.js> <upstream novelupdates.js>
//
// novelupdates.com answers every script with a Cloudflare check, so nothing
// here goes to the network: fetchApi is a stand-in that serves pages in the
// shapes the official plugin reads, and can fail the way each app fails:
//   nu-down  a novelupdates.com request ends with no answer (Nekori, when its
//            hidden WebView cannot pass the check: "Network request failed")
//   nu-403   novelupdates.com answers with its check page (LNReader)
// With working pages both plugins must return the same results; when
// requests fail, Novel Updates-P must say what happened and what to do.
const fs = require('fs');
const assert = require('assert');
const cheerio = require('cheerio');

const [forkFile, upstreamFile] = process.argv.slice(2);
if (!forkFile || !upstreamFile) { console.error('usage: node novelupdates_test.js <novelupdatesp.js> <upstream.js>'); process.exit(2); }
const NU = 'https://www.novelupdates.com/';
const LONG = 'The rain had not stopped for three days, and the inn was full of travellers who had nowhere else to go. ';

const pages = {
  list: `<html><body>
    <div class="search_main_box_nu"><img src="https://cdn.novelupdates.com/img/a.jpg">
      <div class="search_title"><a href="${NU}series/test-novel/">Test Novel</a></div></div>
    <div class="search_main_box_nu"><img src="https://cdn.novelupdates.com/img/b.jpg">
      <div class="search_title"><a href="${NU}series/second-novel/">Second Novel</a></div></div>
  </body></html>`,
  series: `<html><body class="postid-4242">
    <div class="seriestitlenu">Test Novel</div>
    <div class="wpb_wrapper"><img src="https://cdn.novelupdates.com/img/a.jpg"></div>
    <div id="showauthors"><a id="authtag">Author One</a><a id="authtag">Author Two</a></div>
    <div id="seriesgenre"><a>Action</a><a>Fantasy</a></div>
    <div id="editstatus">12 Chapters (Ongoing)</div>
    <div id="showtype">Web Novel</div>
    <div id="editdescription"><p>A test description.</p></div>
    <div class="seriesother"><span class="uvotes">(4.2 / 5.0, 100 votes)</span></div>
    <input id="mypostid" value="4242">
  </body></html>`,
  chapters: `<ol>
    <li class="sp_li_chp"><a href="${NU}nu_goto_chapter.php" data-id="1003"></a><a href="//www.novelupdates.com/extnu/1003/"><span>c3</span></a></li>
    <li class="sp_li_chp"><a href="${NU}nu_goto_chapter.php" data-id="1002"></a><a href="//www.novelupdates.com/extnu/1002/"><span>c2</span></a></li>
    <li class="sp_li_chp"><a href="${NU}nu_goto_chapter.php" data-id="1001"></a><a href="//www.novelupdates.com/extnu/1001/"><span>c1</span></a></li>
  </ol>`,
  wordpress: `<html><head><meta name="generator" content="WordPress 6.5"><title>Chapter 1 – Some TL</title></head><body>
    <h1 class="entry-title">Chapter 1</h1>
    <div class="entry-content"><p>${LONG}</p><p>${LONG}</p><div class="sharedaddy">share</div></div>
  </body></html>`,
  challenge: '<html><head><title>Just a moment...</title></head><body><script>window._cf_chl_opt={cType:"managed"};</script></body></html>',
};

// extnu ids and where Novel Updates forwards them.
const FORWARD = {
  1001: 'https://sometl.com/novel/test-novel/chapter-1/',
  1002: 'https://akutranslations.com/novel/test-novel/chapter-2',
  1003: 'https://lockedtl.com/c/3/',
};

function makeFetch(mode, log) {
  return async (url, init) => {
    url = String(url);
    log.push((init && init.method) || 'GET', url);
    const isNU = url.startsWith(NU);
    if (isNU && mode === 'nu-down') throw new TypeError('Network request failed');
    if (isNU && mode === 'nu-403') return answer(url, 403, pages.challenge);
    let final = url;
    const ext = url.match(/\/extnu\/(\d+)\/$/);
    if (ext) final = FORWARD[ext[1]];
    if (final.startsWith('https://akutranslations.com/api/')) {
      if (mode === 'tl-down') throw new TypeError('Network request failed');
      return answer(final, 200, JSON.stringify({ content: LONG + '\n\n' + LONG }));
    }
    if (url === NU + 'wp-admin/admin-ajax.php') {
      const body = init && init.body;
      assert(body && typeof body.get === 'function' && body.get('mypostid') === '4242', 'chapter list asked for the wrong novel');
      return answer(url, 200, mode === 'list-zero' ? '0' : pages.chapters);
    }
    if (/series-ranking|series-finder/.test(url)) return answer(url, 200, pages.list);
    if (url === NU + 'series/test-novel/') return answer(url, 200, pages.series);
    if (final === FORWARD[1001]) return answer(final, 200, pages.wordpress);
    if (final === FORWARD[1002]) return answer(final, 200, '<html><body><div id="app">aku</div></body></html>');
    if (final === FORWARD[1003]) return answer(final, 200, pages.challenge);
    return answer(final, 404, 'not found');
  };
}
function answer(url, status, body) {
  const r = new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  Object.defineProperty(r, 'url', { value: url });
  return r;
}

function load(file, mode) {
  const log = [];
  const warnings = [];
  const libs = {
    cheerio,
    '@libs/fetch': { fetchApi: makeFetch(mode, log) },
    '@libs/filterInputs': { FilterTypes: { Picker: 'Picker', CheckboxGroup: 'Checkbox', Switch: 'Switch',
      ExcludableCheckboxGroup: 'XCheckbox', TextInput: 'Text' } },
  };
  const exp = {};
  const console_ = Object.assign({}, console, { warn: m => warnings.push(m) });
  new Function('require', 'exports', 'module', 'console', fs.readFileSync(file, 'utf8'))(
    n => { if (n in libs) return libs[n]; throw new Error('unknown module ' + n); }, exp, { exports: exp }, console_);
  return { plugin: exp.default, log, warnings };
}
function defaults(plugin) {
  const f = {};
  for (const [k, v] of Object.entries(plugin.filters)) f[k] = { type: v.type, value: v.value };
  return f;
}
const calls = {
  popular: p => p.popularNovels(1, { showLatestNovels: false, filters: defaults(p) }),
  latest: p => p.popularNovels(1, { showLatestNovels: true, filters: defaults(p) }),
  search: p => p.searchNovels('test novel', 1),
  novel: p => p.parseNovel('series/test-novel/'),
  chapterWordPress: p => p.parseChapter('extnu/1001/'),
  chapterApi: p => p.parseChapter('extnu/1002/'),
};

async function main() {
  const results = [];
  const test = async (name, fn) => {
    try { await fn(); results.push(true); console.log('PASS', name); }
    catch (e) { results.push(false); console.log('FAIL', name, '-', e.message); }
  };

  await test('identity: own id, name and version; the official ones are not reused', async () => {
    const { plugin } = load(forkFile, 'ok');
    assert.strictEqual(plugin.id, 'novelupdatesp');
    assert.strictEqual(plugin.name, 'Novel Updates-P');
    assert.match(plugin.version, /^\d+\.\d+\.\d+$/);
    assert.strictEqual(plugin.site, NU);
    assert.strictEqual(load(upstreamFile, 'ok').plugin.id, 'novelupdates');
  });

  for (const [name, call] of Object.entries(calls)) {
    await test(`parity: ${name} returns what the official plugin returns`, async () => {
      const fork = load(forkFile, 'ok'), up = load(upstreamFile, 'ok');
      const a = await call(fork.plugin), b = await call(up.plugin);
      assert.deepStrictEqual(a, b);
      assert.deepStrictEqual(fork.log, up.log, 'different requests');
      if (Array.isArray(a)) assert(a.length > 0, 'nothing returned');
      if (a && a.chapters) assert.strictEqual(a.chapters.length, 3, 'chapters: ' + JSON.stringify(a.chapters));
      if (typeof a === 'string') assert(a.includes('The rain had not stopped'), 'no chapter text: ' + a.slice(0, 200));
    });
  }

  const blocked = async (mode, call, pattern, extra) => {
    const fork = load(forkFile, mode);
    let err = null;
    try { await call(fork.plugin); } catch (e) { err = e; }
    assert(err, 'no error');
    assert.match(err.message, pattern);
    if (extra) extra(err, fork);
    return err;
  };
  const steps = /globe icon/;

  await test('Nekori: a novel refresh that ends without an answer names the Cloudflare check and the steps', async () => {
    await blocked('nu-down', calls.novel, /Novel Updates stopped the app at its Cloudflare check \(Network request failed\)/, (e, fork) => {
      assert.match(e.message, steps);
      assert.match(e.message, /Signing in to Novel Updates/);
      assert(e.cause instanceof TypeError, 'original error not kept as cause');
      assert(fork.warnings.some(w => /www\.novelupdates\.com ended without an answer/.test(w)), 'not logged');
    });
    // The official plugin passes the bare failure on: this is what the person saw.
    let up = null;
    try { await calls.novel(load(upstreamFile, 'nu-down').plugin); } catch (e) { up = e; }
    assert.strictEqual(up && up.message, 'Network request failed');
  });
  await test('Nekori: browse and search that end without an answer say the same', async () => {
    await blocked('nu-down', calls.popular, /Cloudflare check \(Network request failed\)/);
    await blocked('nu-down', calls.search, /Cloudflare check \(Network request failed\)/);
  });
  await test('Nekori: a chapter that ends without an answer points at the chapter in WebView', async () => {
    await blocked('nu-down', calls.chapterWordPress,
      /Novel Updates, or the translator site it sends this chapter to, stopped the app at a check \(Network request failed\)/,
      e => assert.match(e.message, /Open this chapter in WebView/));
  });
  await test('LNReader: a check page from Novel Updates gives the same steps, with the HTTP status', async () => {
    await blocked('nu-403', calls.novel, /Cloudflare check \(HTTP 403 on this novel\)/, e => {
      assert.strictEqual(e.status, 403);
      assert.match(e.message, steps);
    });
    await blocked('nu-403', calls.popular, /Cloudflare check \(HTTP 403 on the novel list\)/);
  });
  await test('a refused chapter list says what to do', async () => {
    await blocked('list-zero', calls.novel, /Cloudflare check \(the chapter list request was refused\)/);
  });
  await test('a translator site showing a check page is named', async () => {
    await blocked('ok', p => p.parseChapter('extnu/1003/'), /^lockedtl\.com showed a check page \("just a moment\.\.\."\)/);
  });
  await test('a translator site that does not answer is named, not blamed on Novel Updates', async () => {
    await blocked('tl-down', calls.chapterApi, /Could not reach akutranslations\.com \(Network request failed\)/, e =>
      assert(!/Cloudflare check/.test(e.message), e.message));
  });

  const failed = results.filter(r => !r).length;
  assert(results.length >= 13, 'only ' + results.length + ' cases ran');
  console.log(`${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
main().catch(e => { console.error('FAIL harness:', e); process.exit(1); });
