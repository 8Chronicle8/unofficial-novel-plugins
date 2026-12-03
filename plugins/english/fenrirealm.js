Object.defineProperty(exports, "__esModule", { value: true });
var _fetchApi = require('@libs/fetch').fetchApi;
// Resilient wrapper: automatic retry with backoff on transient failures
// (network error or 5xx). No abort/timeout on purpose -- aborting a slow but
// working request (heavy pages behind Cloudflare) surfaced as "network request
// failed"; a plain retry is safer. Options are passed through unchanged.
function fetchApi(url, opts) {
  var attempt = 0, MAX = 3;
  function once() {
    attempt++;
    return _fetchApi(url, opts).then(function (r) {
      if (r && !r.ok && r.status >= 500 && attempt < MAX) return again();
      return r;
    }, function (e) {
      if (attempt < MAX) return again();
      throw e;
    });
  }
  function again() {
    return new Promise(function (res) { setTimeout(res, 500 * attempt); }).then(once);
  }
  return once();
}
var cheerio = require('cheerio');
var defaultCover = require('@libs/defaultCover').defaultCover;
var FilterTypes = require('@libs/filterInputs').FilterTypes;
var storage = require('@libs/storage').storage;

// fenrirealm.com is a SvelteKit front end over a JSON API:
//   browse  : GET api/new/v2/series?sort=popular|latest|updated&page=N&per_page=24
//             (&statuses[]=<status>, &genres[]=<numeric id>; genre slugs are ignored)
//   search  : same endpoint with &search=<term>
//   novel   : GET api/new/v2/series/<slug>,  chapters: .../series/<slug>/chapters
//   reader  : https://fenrirealm.com/series/<slug>/<chapter slug>
//             (the chapter slug already carries a volume, 'vol-1/1', or a part, '441-1')
//
// Chapter text is given only to the site's own reader page. For every chapter
// that page solves the site's check in the browser (Cap proof of work or an
// invisible Turnstile), sends the result with its token request, and decrypts
// the chapter it gets back. A plugin's HTTP requests cannot do that, and the
// plugin does not imitate a browser to try. It has the site's page do the
// reading, in a real WebView on the person's device, and takes the text the
// page displays. Which WebView depends on the app (see readingRoute):
//   - LNReader builds with fetchViaWebview: its hidden WebView loads the page;
//   - Nekori: the plugin returns a placeholder whose reader script
//     (public/static/src/en/fenrirealm/reader.js) loads the page in a frame of the
//     reader, which already runs at fenrirealm.com.
var SITE = 'https://fenrirealm.com/';
var API = SITE + 'api/new/v2/';
var PER_PAGE = 24;
var WEBVIEW_TIMEOUT_MS = 30000;

// ----------------------------------------------------------------- helpers
function clean(s) { return (s || '').replace(/\s+/g, ' ').trim(); }
function stripTags(s) { return clean(String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')); }
function listOf(res) {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  return [];
}
function coverOf(n) {
  if (n && typeof n.cover === 'string' && n.cover) {
    return /^https?:/i.test(n.cover) ? n.cover : SITE + n.cover.replace(/^\/+/, '');
  }
  return defaultCover;
}
function mapNovel(n) { return { name: clean(n.title) || n.slug, path: 'series/' + n.slug, cover: coverOf(n) }; }
// Library entries store 'series/<slug>' and 'series/<slug>/<chapter>'; paths in
// the official plugin's shape ('<slug>', '<slug>/<chapter>~~<uuid>') are accepted too.
function splitPath(path) {
  var p = String(path).split('~~')[0].replace(/^\/+|\/+$/g, '').replace(/^series\//, '');
  var parts = p.split('/');
  return { slug: parts[0], chapter: parts.slice(1).join('/') };
}
// Locked = has a price and is not yet released for free (scheduled unlocks
// carry a future unlocked_at).
function isLocked(c) {
  var l = (c && c.locked) || {};
  if (!l.price) return false;
  if (c.bought && c.bought.bought_at) return false;
  if (!l.unlocked_at) return true;
  var at = Date.parse(l.unlocked_at);
  return isNaN(at) ? true : at > Date.now();
}
function chapterName(c) {
  var num = c.number != null ? c.number : c.slug;
  var head = clean(c.name) || ('Chapter ' + num);
  var title = clean(c.title);
  if (title && head.toLowerCase().indexOf(title.toLowerCase()) === -1) head += ': ' + title;
  if (c.part) head += ' (Part ' + c.part + ')';
  return (isLocked(c) ? '🔒 ' : '') + head;
}
function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
async function json(path) {
  var r = await fetchApi(API + path, { headers: { 'Accept': 'application/json' } });
  if (r.status === 429) throw new Error('Fenrir Realm is rate limiting requests (too many). Wait a minute, then try again.');
  if (!r.ok) throw new Error('Fenrir Realm returned HTTP ' + r.status + ' for ' + path);
  return r.json();
}

// The chapter list as last read, per novel: what the reader page needs (the
// chapter's uuid) and whether the chapter is locked, without a second request
// per chapter. Refreshed when a chapter is missing from it or looks locked.
function rememberChapters(slug, list) {
  var byChapter = {};
  list.forEach(function (c) {
    if (c && c.slug != null && c.uuid) {
      byChapter[String(c.slug)] = { uuid: c.uuid, locked: c.locked || null, bought: c.bought || null };
    }
  });
  storage.set('chapters:' + slug, byChapter, Date.now() + 7 * 24 * 3600 * 1000);
  return byChapter;
}
async function chapterInfo(slug, chapterSlug) {
  var known = storage.get('chapters:' + slug);
  var c = known && known[String(chapterSlug)];
  if (!c || isLocked(c)) {
    known = rememberChapters(slug, listOf(await json('series/' + encodeURIComponent(slug) + '/chapters')));
    c = known[String(chapterSlug)];
  }
  return c || null;
}

// ------------------------------------------------------- reader page text
// What a reader sees in the site's reader box, without what the site hides
// from readers: decoy copies (aria-hidden), attributions, invisible marks.
// test/fenrir_reader_test.js holds this and the reader script's copy of the
// same rules (public/static/src/en/fenrirealm/reader.js) to the same fixtures.
var DROP = '[aria-hidden="true"], .reader-attribution, [data-fr-attr], style, script, noscript, template, ' +
  'button, svg, form, input, select, textarea, iframe';
var KEEP_ATTRS = { a: ['href'], img: ['src', 'alt'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'] };
var INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;
function readerText(pageHtml, uuid) {
  var $ = cheerio.load(pageHtml);
  var area = $('[id="reader-area-' + uuid + '"]').first();
  if (!area.length) return { error: 'the page has no reader box for this chapter' };
  // The site's unlock prompts are for the person, never chapter text.
  var unlock = area.find('[data-testid^="unlock-"]').first();
  if (unlock.length) {
    var said = clean(unlock.text()).slice(0, 160);
    return { error: (unlock.attr('data-testid') === 'unlock-visible-challenge'
      ? 'it asks you to confirm you\'re human' : 'it could not confirm your access') + ' ("' + said + '")' };
  }
  area.find(DROP).remove();
  area.find('p, div, span, small').each(function () {
    var t = $(this).text().trim();
    if (t.indexOf('Copy reference:') === 0 || t.indexOf('Bookmark:') === 0) $(this).remove();
  });
  area.find('*').each(function () {
    var el = this, keep = KEEP_ATTRS[el.tagName] || [];
    Object.keys(el.attribs || {}).forEach(function (name) {
      var v = el.attribs[name];
      if (keep.indexOf(name) === -1 || ((name === 'href' || name === 'src') && !/^https?:/i.test(v))) {
        $(el).removeAttr(name);
      }
    });
  });
  area.find('*').addBack().contents().each(function () {
    if (this.type === 'text') this.data = this.data.replace(INVISIBLE, '');
  });
  var text = clean(area.text().replace(INVISIBLE, ''));
  if (text.length < 20) return { error: 'the reader box holds no chapter text (' + JSON.stringify(text.slice(0, 60)) + ')' };
  return { html: (area.html() || '').trim() };
}

// Which WebView can read the chapter, by what the app provides:
//   'hidden-webview'  LNReader's @libs/fetch has fetchViaWebview
//   'nekori-reader'   Nekori (its @nekori modules exist): reader script + frame
//   'none'            neither: reading in the app is not possible
function readingRoute() {
  if (typeof require('@libs/fetch').fetchViaWebview === 'function') return 'hidden-webview';
  var nekori;
  // LNReader and Nekori answer an unknown module with undefined; a stricter
  // host may throw. Either way the module's absence is the answer.
  try { nekori = require('@nekori/pluginMetadata'); } catch (e) { nekori = undefined; }
  return nekori ? 'nekori-reader' : 'none';
}

async function readInHiddenWebView(pageUrl, uuid) {
  var res = await require('@libs/fetch').fetchViaWebview(pageUrl, {
    // A paragraph of the chapter: not a decoy, not one of the site's unlock prompts.
    waitForSelector: '[id="reader-area-' + uuid + '"] p:not([aria-hidden="true"]):not([data-testid^="unlock-"] p)',
    timeoutMs: WEBVIEW_TIMEOUT_MS,
    settleMs: 500,
  });
  if (!res || !res.ok || !res.html) {
    throw new Error('Fenrir Realm\'s reader page did not show this chapter within ' + (WEBVIEW_TIMEOUT_MS / 1000) +
      ' seconds in the app\'s hidden WebView. Open the chapter in WebView (globe icon); if the page asks for a ' +
      'check or a sign-in, complete it there, then reload.');
  }
  var got = readerText(res.html, uuid);
  if (got.error) throw new Error('Fenrir Realm\'s reader page loaded, but ' + got.error + '. Open the chapter in WebView to see what the page shows.');
  return got.html;
}

// The placeholder Nekori's reader turns into the chapter. Its text is what a
// reader sees when the reader script cannot run, so it says why and what to do.
function readerPlaceholder(pageUrl, uuid) {
  return '<div class="fenrir-reader" data-fenrir-page="' + escapeHtml(pageUrl) + '" data-fenrir-uuid="' + escapeHtml(uuid) + '">' +
    '<p class="fenrir-reader-status">Loading this chapter from Fenrir Realm\'s reader page…</p>' +
    '<p class="fenrir-reader-help">Fenrir Realm gives chapter text only to its own reader page, so this chapter ' +
    'is read from that page inside the reader. If this message stays: turn on "Use plugin custom JavaScript" in ' +
    'the reader settings, or open the chapter in WebView. A downloaded copy of a Fenrir chapter holds only this ' +
    'note and loads the text when opened online.</p>' +
    '<p><a href="' + escapeHtml(pageUrl) + '">Open this chapter on fenrirealm.com</a></p>' +
    '</div>';
}

var GENRES = ['Action', 'Adult', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Gender Bender', 'Harem',
  'Historical', 'Horror', 'Josei', 'Martial Arts', 'Mature', 'Mecha', 'Mystery', 'Psychological', 'Romance',
  'School Life', 'Sci-fi', 'Seinen', 'Shoujo', 'Shoujo Ai', 'Shounen', 'Shounen Ai', 'Slice of Life', 'Smut',
  'Sports', 'Supernatural', 'Tragedy', 'Wuxia', 'Xianxia', 'Xuanhuan', 'Yaoi', 'Yuri'];

var Plugin = /** @class */ (function () {
  function Plugin() {
    this.id = 'fenrirealm';
    this.name = 'Fenrir Realm (Nekori)';
    this.site = SITE;
    this.version = '1.2.3';
    this.icon = 'src/en/fenrirealm/icon.png';
    // Genre ids are the site's numeric ids (genres[]=<id>); slugs are ignored.
    this.filters = {
      sort: {
        type: FilterTypes.Picker, label: 'Sort', value: 'popular',
        options: [{ label: 'Popular', value: 'popular' }, { label: 'Latest', value: 'latest' },
          { label: 'Updated', value: 'updated' }],
      },
      status: {
        type: FilterTypes.Picker, label: 'Status', value: '',
        options: [{ label: 'All', value: '' }, { label: 'Ongoing', value: 'on-going' },
          { label: 'Completed', value: 'completed' }, { label: 'Hiatus', value: 'hiatus' },
          { label: 'On Hold', value: 'on-hold' }, { label: 'Dropped', value: 'dropped' }],
      },
      genres: {
        type: FilterTypes.CheckboxGroup, label: 'Genres', value: [],
        options: GENRES.map(function (g, i) { return { label: g, value: String(i + 1) }; }),
      },
    };
  }

  Plugin.prototype.popularNovels = async function (page, options) {
    var opts = options || {}, f = opts.filters || {};
    var sort = opts.showLatestNovels ? 'latest' : ((f.sort && f.sort.value) || 'popular');
    var q = 'series?sort=' + sort + '&page=' + page + '&per_page=' + PER_PAGE;
    if (f.status && f.status.value) q += '&statuses[]=' + encodeURIComponent(f.status.value);
    ((f.genres && f.genres.value) || []).forEach(function (g) { q += '&genres[]=' + encodeURIComponent(g); });
    return listOf(await json(q)).filter(function (n) { return n && n.slug; }).map(mapNovel);
  };

  Plugin.prototype.searchNovels = async function (searchTerm, page) {
    var q = 'series?search=' + encodeURIComponent(searchTerm) + '&page=' + page + '&per_page=' + PER_PAGE;
    return listOf(await json(q)).filter(function (n) { return n && n.slug; }).map(mapNovel);
  };

  Plugin.prototype.parseNovel = async function (novelPath) {
    var slug = splitPath(novelPath).slug;
    var res = await json('series/' + encodeURIComponent(slug));
    var s = (res && res.data) || res || {};
    var list = listOf(await json('series/' + encodeURIComponent(slug) + '/chapters'));
    rememberChapters(slug, list);
    var chapters = list
      .filter(function (c) { return c && c.slug != null; })
      .map(function (c) {
        return {
          name: chapterName(c),
          path: 'series/' + slug + '/' + c.slug,
          releaseTime: c.created_at || null,
          chapterNumber: typeof c.number === 'number' ? c.number : undefined,
        };
      });
    chapters.sort(function (a, b) { return (a.chapterNumber || 0) - (b.chapterNumber || 0); });
    return {
      name: clean(s.title) || slug,
      path: 'series/' + slug,
      cover: coverOf(s),
      summary: stripTags(s.description),
      author: (s.user && (s.user.name || s.user.username)) || undefined,
      status: s.status || undefined,
      genres: (s.genres || []).map(function (g) { return g.name || g.slug; }).filter(Boolean).join(',') || undefined,
      chapters: chapters,
    };
  };

  Plugin.prototype.parseChapter = async function (chapterPath) {
    var p = splitPath(chapterPath);
    if (!p.slug || !p.chapter) throw new Error('Not a Fenrir Realm chapter path: ' + chapterPath);
    var c = await chapterInfo(p.slug, p.chapter);
    if (!c) throw new Error('This chapter is no longer in the novel\'s chapter list on Fenrir Realm.');
    if (isLocked(c)) {
      var price = (c.locked || {}).price;
      throw new Error('This chapter is locked' + (price ? ' (' + price + ' runes)' : '') +
        '. Unlock it on fenrirealm.com to read it here.');
    }
    if (!/^[0-9a-f-]{8,64}$/i.test(String(c.uuid))) throw new Error('Fenrir Realm listed this chapter with an unexpected id: ' + c.uuid);
    var pageUrl = SITE + 'series/' + p.slug + '/' + p.chapter;
    var route = readingRoute();
    if (route === 'hidden-webview') return readInHiddenWebView(pageUrl, c.uuid);
    if (route === 'nekori-reader') return readerPlaceholder(pageUrl, c.uuid);
    throw new Error('Fenrir Realm gives chapter text only to its own reader page, and this app has no way to ' +
      'load that page for a plugin. Read the chapter in WebView (globe icon), or use Nekori or an LNReader ' +
      'version that provides fetchViaWebview.');
  };

  Plugin.prototype.resolveUrl = function (path, isNovel) {
    var p = splitPath(path);
    return SITE + 'series/' + p.slug + (isNovel || !p.chapter ? '' : '/' + p.chapter);
  };

  return Plugin;
}());
exports.default = new Plugin();

// <private-common>
// Shared by every plugin in this repository that can list a locked chapter.
// Edit scripts/private_common.js and run `python3 scripts/private_common.py sync`;
// never edit a copy inside a plugin -- `check` fails the tests if one drifts.
//
// A locked (paid) chapter is listed with a leading 🔒, the LNReader convention.
// "Hide locked chapters" drops those from the chapter list. The setting is read
// on every call, so switching it takes effect without restarting the app.
(function (plugin) {
  var storage = require('@libs/storage').storage;
  var LOCKED = /^🔒/;
  plugin.pluginSettings = Object.assign({}, plugin.pluginSettings, {
    hideLocked: { value: '', label: 'Hide locked chapters', type: 'Switch' },
  });
  var parseNovel = plugin.parseNovel;
  plugin.parseNovel = function () {
    return Promise.resolve(parseNovel.apply(plugin, arguments)).then(function (novel) {
      if (storage.get('hideLocked') && novel && Array.isArray(novel.chapters)) {
        novel.chapters = novel.chapters.filter(function (c) { return !LOCKED.test(c.name); });
      }
      return novel;
    });
  };
})(exports.default);
// </private-common>
