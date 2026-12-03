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

// novelscroll.com is WordPress (GeneratePress) on WordPress.com hosting.
//   catalogue : /genre/all/ -- every novel on one page, div.manga-item cards
//               linking to /manga/<slug>/ (no paging, no genre pages)
//   latest    : the homepage's "Latest Releases" (.ns-lr .ns-li)
//   novel     : /manga/<slug>/ redirects to the novel's page; .ns-hd holds
//               title, status and cover, .ns-sum the synopsis, .auto-toc every
//               chapter in reading order with its date; .nsp-toc points at
//               Patreon for premium chapters, which are not listed
//   chapter   : the post's div.entry-content (text blocks; ads, navigation and
//               recommendations sit in divs around them)
// The site makes every client that names itself a browser pass a JavaScript
// check ("Checking your browser..."), and serves its pages to other clients.
// So this plugin says what it is in its User-Agent instead of using the app's
// browser one (checked 2026-12-02: browser user agents get HTTP 403, this one
// the pages). It solves no check.
// Library paths: 'manga/<slug>' for a novel in the catalogue; the novel page's
// own slug for one that is not (seen 2026-12-02: the newest novel was on the
// homepage but not in the catalogue, and /manga/<its slug>/ was 404); the
// post's own path for a chapter.
var SITE = 'https://novelscroll.com/';
var VERSION = '1.0.2';
var HEADERS = {
  'User-Agent': 'NovelScroll-plugin/' + VERSION + ' (unofficial novel plugin for LNReader and Nekori; ' +
    '+https://github.com/8Chronicle8/unofficial-novel-plugins)',
  'Accept': 'text/html',
};

function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
// Title key for matching the homepage's entries to the catalogue's. The
// homepage may add the short form in brackets: "... BL Novel (MHIPBLN)".
function titleKey(s) {
  return clean(s).replace(/\s*\([A-Z0-9]{2,12}\)$/, '').toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, '\'').replace(/[^a-z0-9]+/g, '');
}
var NOVEL_PATH = /^(?:manga\/)?[^/?#]+$/;
// The site's uploads answer the app's image loader (a browser user agent) with
// the check page; the same files through the site's Jetpack image CDN load.
function cdn(u) {
  if (!u) return null;
  var m = String(u).match(/^https?:\/\/(?:www\.)?novelscroll\.com\/(wp-content\/uploads\/[^?#]+)/i);
  if (!m) return u;
  var rest = m[1];
  try { rest = decodeURI(rest); } catch (e) { /* keep as given */ }
  return 'https://i0.wp.com/novelscroll.com/' + encodeURI(rest) + '?ssl=1';
}
function pathOf(url) {
  var m = String(url || '').match(/^https?:\/\/(?:www\.)?novelscroll\.com\/([^#]+?)\/?(?:#.*)?$/i);
  return m ? m[1] : null;
}
function urlOf(path) {
  var p = String(path).replace(/^\/+|\/+$/g, '');
  return SITE + p + (/[?]/.test(p) ? '' : '/');
}
// "02-12-2026" -> "2026-12-02"
function isoDate(text) {
  var m = clean(text).match(/^(\d{2})-(\d{2})-(\d{4})$/);
  return m ? m[3] + '-' + m[2] + '-' + m[1] : null;
}
async function page(url) {
  var r = await fetchApi(url, { headers: HEADERS });
  var body = await r.text();
  if (/<title>\s*Checking your browser/i.test(body)) {
    var e = new Error('NovelScroll answered this plugin with its "Checking your browser..." page, which only a ' +
      'browser can pass. Read NovelScroll in WebView (globe icon) for now.');
    e.status = r.status;
    throw e;
  }
  if (!r.ok) {
    var err = new Error('NovelScroll returned HTTP ' + r.status + ' for ' + url.replace(SITE, '/'));
    err.status = r.status;
    throw err;
  }
  return cheerio.load(body);
}

async function catalogue() {
  var $ = await page(SITE + 'genre/all/');
  var cards = $('div.manga-item');
  if (!cards.length) throw new Error('NovelScroll\'s catalogue (/genre/all/) has no novel cards: its layout changed.');
  var out = [], seen = {};
  cards.each(function () {
    var link = $(this).find('h3.manga-title a').first();
    var path = pathOf(link.attr('href'));
    if (!path || !/^manga\/[^/]+$/.test(path) || seen[path]) return;
    seen[path] = 1;
    out.push({
      name: clean(link.text()),
      path: path,
      cover: cdn($(this).find('img').first().attr('src')) || defaultCover,
    });
  });
  if (!out.length) throw new Error('NovelScroll\'s catalogue listed ' + cards.length + ' cards but none linked to a novel.');
  return out;
}

var Plugin = /** @class */ (function () {
  function Plugin() {
    this.id = 'novelscroll';
    this.name = 'NovelScroll (LNReader and Nekori)';
    this.site = SITE;
    this.version = '1.0.2'; // the same as VERSION (the manifest checks read this literal)
    this.icon = 'src/en/novelscroll/icon.png';
  }

  Plugin.prototype.popularNovels = async function (pageNo, options) {
    if (pageNo > 1) return [];
    var all = await catalogue();
    if (!(options && options.showLatestNovels)) return all;
    // Latest: the homepage's "Latest Releases", in its order. Those link to the
    // novel's own page, whose slug can differ from the catalogue's, so they are
    // matched to catalogue entries by title to keep one path per novel; a novel
    // the catalogue lacks keeps its page's path.
    var $ = await page(SITE);
    var items = $('.ns-lr .ns-li');
    if (!items.length) throw new Error('NovelScroll\'s homepage has no "Latest Releases" list: its layout changed.');
    var byTitle = {};
    all.forEach(function (n) { byTitle[titleKey(n.name)] = n; });
    var out = [], seen = {}, own = [];
    items.each(function () {
      var link = $(this).find('a.ns-lt').first();
      var title = clean(link.text());
      var novel = byTitle[titleKey(title)];
      if (!novel) {
        var path = pathOf(link.attr('href'));
        if (!path || !NOVEL_PATH.test(path)) return;
        var thumb = ($(this).find('.ns-th').first().attr('style') || '').match(/url\((['"]?)([^'")]+)\1\)/);
        novel = { name: title, path: path, cover: cdn(thumb && thumb[2]) || defaultCover };
        own.push(title);
      }
      if (seen[novel.path]) return;
      seen[novel.path] = 1;
      out.push(novel);
    });
    if (own.length) console.warn('[novelscroll] latest releases not in the catalogue, listed by their page: ' + own.join(' | '));
    if (!out.length) throw new Error('NovelScroll\'s ' + items.length + ' latest releases had no novel links: its layout changed.');
    return out;
  };

  Plugin.prototype.searchNovels = async function (searchTerm, pageNo) {
    // The site's own search lists chapter posts; the catalogue is one page, so
    // novels are matched by title there.
    if (pageNo > 1) return [];
    var want = titleKey(searchTerm);
    var all = await catalogue();
    return want ? all.filter(function (n) { return titleKey(n.name).indexOf(want) !== -1; }) : all;
  };

  Plugin.prototype.parseNovel = async function (novelPath) {
    var path = String(novelPath).replace(/^\/+|\/+$/g, '');
    if (!NOVEL_PATH.test(path)) throw new Error('Not a NovelScroll novel path: ' + novelPath);
    var $ = await page(urlOf(path));
    var name = clean($('.ns-hd .ns-hd-t').first().text());
    if (!name) throw new Error('NovelScroll\'s page for "' + path + '" has no novel title: the novel was removed or the layout changed.');
    var cover = ($('.ns-hd .ns-cv').first().attr('style') || '').match(/url\((['"]?)([^'")]+)\1\)/);

    // The synopsis block also holds an old hand-made chapter list (paragraphs
    // of links) and an ad script: keep the paragraphs without links.
    var summary = $('.ns-sum .ns-sb p').filter(function () { return !$(this).find('a').length; })
      .map(function () { return clean($(this).text()); }).get().filter(Boolean);
    if ($('.nsp-toc').length) {
      summary.push('Premium (advance) chapters are on the translator\'s Patreon and are not listed here.');
    }

    var toc = $('.auto-toc');
    if (!toc.length) throw new Error('NovelScroll\'s page for "' + name + '" has no chapter list (.auto-toc): its layout changed.');
    var chapters = [], seen = {};
    toc.find('a[href]').each(function () {
      var a = $(this);
      var cpath = pathOf(a.attr('href'));
      if (!cpath || seen[cpath]) return;
      seen[cpath] = 1;
      var date = clean(a.find('span').first().text());
      var title = clean(a.clone().children('span').remove().end().text());
      chapters.push({
        name: title,
        path: cpath,
        releaseTime: isoDate(date),
        chapterNumber: chapters.length + 1,
      });
    });
    return {
      name: name,
      path: path,
      cover: cdn(cover && cover[2]) || defaultCover,
      summary: summary.join('\n\n'),
      status: clean($('.ns-hd .ns-bd').first().text()) || undefined,
      chapters: chapters,
    };
  };

  Plugin.prototype.parseChapter = async function (chapterPath) {
    var $ = await page(urlOf(chapterPath));
    var el = $('article div.inside-article div.entry-content').first();
    if (!el.length) throw new Error('NovelScroll\'s chapter page has no text block: the chapter was removed or the layout changed.');
    var blocks = el.children('p, h1, h2, h3, h4, h5, h6, blockquote, hr, ul, ol, figure, table, pre');
    blocks.find('script, style, noscript, ins, iframe, button, form').remove();
    blocks.find('img').each(function () {
      var src = $(this).attr('src');
      $(this).attr('src', cdn(src) || src);
    });
    var html = blocks.map(function () { return $.html(this); }).get().join('\n');
    if (clean(blocks.text()).length < 20) throw new Error('NovelScroll returned this chapter without any text.');
    return html;
  };

  Plugin.prototype.resolveUrl = function (path) {
    return urlOf(path);
  };

  return Plugin;
}());
exports.default = new Plugin();
