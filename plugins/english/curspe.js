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

// curspe.com is WordPress (theme JormunTL). Its REST API requires a login, so
// everything is read from the pages a visitor gets:
//   browse  : /novels/?orderby=&status=&language=&genres=a,b&min_chapters=&pg=N
//             (24 per page; past the end the page says "No series match")
//   search  : /?s=<term>&post_type=webnovel  (every match on one page)
//   novel   : /novels/<slug>/  -- the whole chapter list is in the HTML as
//             <a class="wn-chapter-item" data-locked="0|1">
//   chapter : /novels/<slug>/<chapter>/  -- text in .chapter-content; a premium
//             chapter shows .locked-chapter-overlay instead
var SITE = 'https://curspe.com/';

function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function absolute(u) {
  if (!u) return null;
  if (/^https?:/i.test(u)) return u;
  if (/^\/\//.test(u)) return 'https:' + u;
  return SITE + String(u).replace(/^\/+/, '');
}
// Library paths are 'novels/<slug>' and 'novels/<slug>/<chapter>' (unchanged
// since the first version: saved novels are keyed by them).
function pathOf(url) {
  var m = String(url || '').match(/^https?:\/\/(?:www\.)?curspe\.com\/(novels\/[^?#]+?)\/?(?:[?#].*)?$/i);
  return m ? m[1].replace(/\/+$/, '') : null;
}
function slugOf(path) {
  var parts = String(path).replace(/^\/+|\/+$/g, '').split('/');
  if (parts[0] !== 'novels' || !parts[1]) throw new Error('Not a Curspe novel path: ' + path);
  return parts[1];
}
async function page(url) {
  var r = await fetchApi(url, { headers: { 'Accept': 'text/html' } });
  if (!r.ok) {
    var e = new Error('Curspe returned HTTP ' + r.status + ' for ' + url.replace(SITE, '/'));
    e.status = r.status;
    throw e;
  }
  return cheerio.load(await r.text());
}
var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// "Mar 7, 2026" -> "2026-03-07". Parsed by hand: Date.parse would read it as
// local midnight and a UTC conversion can move it to the previous day.
function isoDate(text) {
  var m = clean(text).match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})$/);
  var month = m && MONTHS[m[1].toLowerCase()];
  if (!month) return null;
  return m[3] + '-' + (month < 10 ? '0' : '') + month + '-' + (m[2].length < 2 ? '0' : '') + m[2];
}

var GENRES = [['action', 'Action'], ['adult', 'Adult'], ['adventure', 'Adventure'], ['arts', 'Arts'],
  ['comedy', 'Comedy'], ['cultivation', 'Cultivation'], ['drama', 'Drama'], ['ecchi', 'Ecchi'],
  ['fantasy', 'Fantasy'], ['game', 'Game'], ['gender-bender', 'Gender Bender'], ['harem', 'Harem'],
  ['historical', 'Historical'], ['horror', 'Horror'], ['josei', 'Josei'], ['martial', 'Martial'],
  ['martial-arts', 'Martial Arts'], ['mature', 'Mature'], ['mecha', 'Mecha'], ['modern-day', 'Modern Day'],
  ['mystery', 'Mystery'], ['psychological', 'Psychological'], ['reincarnation', 'Reincarnation'],
  ['romance', 'Romance'], ['school-life', 'School Life'], ['sci-fi', 'Sci-Fi'], ['seinen', 'Seinen'],
  ['shoujo', 'Shoujo'], ['shoujo-ai', 'Shoujo Ai'], ['shounen', 'Shounen'], ['slice-of-life', 'Slice of Life'],
  ['smut', 'Smut'], ['sports', 'Sports'], ['supernatural', 'Supernatural'], ['system', 'System'],
  ['tragedy', 'Tragedy'], ['transmigration', 'Transmigration'], ['virtual-reality', 'Virtual Reality'],
  ['wuxia', 'Wuxia'], ['xianxia', 'Xianxia'], ['xuanhuan', 'Xuanhuan'], ['yuri', 'Yuri']];

var Plugin = /** @class */ (function () {
  function Plugin() {
    this.id = 'curspe';
    this.name = 'Curspe (LNReader and Nekori)';
    this.site = SITE;
    this.version = '1.1.2';
    this.icon = 'src/en/curspe/icon.png';
    // Every option below is one the site's own browse page offers (read from
    // /novels/ on 2026-12-02); several genres must ALL match.
    this.filters = {
      sort: {
        type: FilterTypes.Picker, label: 'Sort', value: 'views',
        options: [{ label: 'Most viewed', value: 'views' }, { label: 'Newest', value: 'date' },
          { label: 'Trending', value: 'trending' }, { label: 'Most favourited', value: 'favorites' },
          { label: 'Top rated', value: 'rating' }, { label: 'Most chapters', value: 'chapters' },
          { label: 'Title A-Z', value: 'title' }],
      },
      status: {
        type: FilterTypes.Picker, label: 'Status', value: '',
        options: [{ label: 'All', value: '' }, { label: 'Translating', value: 'translating' },
          { label: 'Completed', value: 'completed' }, { label: 'On hold', value: 'onhold' },
          { label: 'Hiatus', value: 'hiatus' }, { label: 'Dropped', value: 'dropped' },
          { label: 'Licensed', value: 'licensed' }],
      },
      language: {
        type: FilterTypes.Picker, label: 'Original language', value: '',
        options: [{ label: 'All', value: '' }, { label: 'Chinese', value: 'chinese' },
          { label: 'Japanese', value: 'japanese' }, { label: 'Korean', value: 'korean' }],
      },
      minChapters: {
        type: FilterTypes.Picker, label: 'Minimum chapters', value: '',
        options: [{ label: 'Any length', value: '' }, { label: '10+', value: '10' }, { label: '25+', value: '25' },
          { label: '50+', value: '50' }, { label: '100+', value: '100' }, { label: '200+', value: '200' },
          { label: '500+', value: '500' }],
      },
      genres: {
        type: FilterTypes.CheckboxGroup, label: 'Genres (all of)', value: [],
        options: GENRES.map(function (g) { return { label: g[1], value: g[0] }; }),
      },
    };
  }

  Plugin.prototype.popularNovels = async function (pageNo, options) {
    var opts = options || {}, f = opts.filters || {};
    var value = function (k) { return f[k] && f[k].value; };
    var q = ['orderby=' + encodeURIComponent(opts.showLatestNovels ? 'date' : (value('sort') || 'views'))];
    if (value('status')) q.push('status=' + encodeURIComponent(value('status')));
    if (value('language')) q.push('language=' + encodeURIComponent(value('language')));
    if (value('minChapters')) q.push('min_chapters=' + encodeURIComponent(value('minChapters')));
    var genres = value('genres') || [];
    if (genres.length) q.push('genres=' + genres.map(encodeURIComponent).join(','));
    if (pageNo > 1) q.push('pg=' + pageNo);
    var $ = await page(SITE + 'novels/?' + q.join('&'));
    var cards = $('article.jarc-card');
    if (!cards.length) {
      if (/No series match/i.test($('body').text())) return [];
      throw new Error('Curspe\'s browse page has no novel cards and no "no results" notice: its layout changed.');
    }
    var out = [];
    cards.each(function () {
      var link = $(this).find('a.jarc-name').first();
      var path = pathOf(link.attr('href'));
      if (!path) return;
      out.push({
        name: clean(link.text()),
        path: path,
        cover: absolute($(this).find('a.jarc-cover img').first().attr('src')) || defaultCover,
      });
    });
    if (!out.length) throw new Error('Curspe\'s browse page listed ' + cards.length + ' cards but none had a novel link.');
    return out;
  };

  Plugin.prototype.searchNovels = async function (searchTerm, pageNo) {
    // The site returns every match on its first results page; later pages are 404.
    if (pageNo > 1) return [];
    var $ = await page(SITE + '?s=' + encodeURIComponent(searchTerm) + '&post_type=webnovel');
    var out = [], seen = {};
    $('article').each(function () {
      var link = $(this).find('h3 a, h2 a').first();
      var path = pathOf(link.attr('href'));
      if (!path || path.split('/').length !== 2 || seen[path]) return;
      seen[path] = 1;
      out.push({
        name: clean(link.text()),
        path: path,
        cover: absolute($(this).find('img').first().attr('src')) || defaultCover,
      });
    });
    if (!out.length && !/No Results Found/i.test($('body').text())) {
      throw new Error('Curspe\'s search page has no results and no "No Results Found" notice: its layout changed.');
    }
    return out;
  };

  Plugin.prototype.parseNovel = async function (novelPath) {
    var slug = slugOf(novelPath);
    var path = 'novels/' + slug;
    var $ = await page(SITE + path + '/');
    var name = clean($('h1.wn-title').first().text());
    if (!name) throw new Error('Curspe\'s page for "' + slug + '" has no novel title: the novel was removed or the layout changed.');
    var meta = {};
    $('.wn-meta-row').each(function () {
      meta[clean($(this).find('.wn-meta-label').text()).toLowerCase()] = clean($(this).find('.wn-meta-value').text());
    });
    var summary = $('.wn-synopsis').first().find('p').map(function () { return clean($(this).text()); }).get()
      .filter(Boolean).join('\n\n') || clean($('.wn-synopsis').first().text());

    var chapters = [], seen = {};
    $('a.wn-chapter-item').each(function () {
      var a = $(this);
      var cpath = pathOf(a.attr('href'));
      if (!cpath || cpath.split('/').length < 3 || seen[cpath]) return;
      seen[cpath] = 1;
      var title = clean(a.find('.wn-chapter-title').first().text()) || clean(a.attr('data-title'));
      var num = (title.match(/chapter\s*([0-9]+(?:\.[0-9]+)?)/i) || [])[1];
      chapters.push({
        name: (a.attr('data-locked') === '1' ? '🔒 ' : '') + title,
        path: cpath,
        releaseTime: isoDate(a.find('.wn-chapter-meta span').first().text()),
        chapterNumber: num ? parseFloat(num) : undefined,
      });
    });
    if (!chapters.length && $('a.wn-chapter-item').length) {
      throw new Error('Curspe listed ' + $('a.wn-chapter-item').length + ' chapters for "' + slug + '" but none had a chapter link.');
    }
    return {
      name: name,
      path: path,
      cover: absolute($('.wn-cover img').first().attr('src')) || defaultCover,
      summary: summary,
      author: meta.author || undefined,
      status: clean($('.wn-status-pill').first().text()) || undefined,
      genres: $('.wn-genre-list a.wn-genre').map(function () { return clean($(this).text()); }).get().join(',') || undefined,
      chapters: chapters,
    };
  };

  Plugin.prototype.parseChapter = async function (chapterPath) {
    var $ = await page(SITE + String(chapterPath).replace(/^\/+|\/+$/g, '') + '/');
    if ($('.locked-chapter-overlay').length) {
      throw new Error('This is a premium chapter on Curspe. Unlock it on curspe.com (sign in through WebView), then reload it here.');
    }
    var el = $('.chapter-content').first();
    if (!el.length) throw new Error('Curspe\'s chapter page has no chapter text block: the chapter was removed or the layout changed.');
    el.find('script, style, noscript, ins, iframe, button, nav, form, .adsbygoogle, [class*="ad-slot"]').remove();
    var html = (el.html() || '').trim();
    if (clean(el.text()).length < 20) throw new Error('Curspe returned this chapter without any text.');
    return html;
  };

  Plugin.prototype.resolveUrl = function (path) {
    return SITE + String(path).replace(/^\/+|\/+$/g, '') + '/';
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
