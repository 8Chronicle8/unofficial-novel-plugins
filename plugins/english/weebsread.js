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

// www.weebsread.com is a Blogger blog. Its labels carry the structure (read
// 2026-12-02): "novel" marks a novel's page, "chapter" a chapter, every novel
// has a label of its own shared by its page and chapters, and "featured",
// "completed" and "dropped" mark novels. So lists come from Blogger's JSON
// feeds, which answer at most 150 entries per request (paged by start-index):
//   novels    : /feeds/posts/summary/-/novel
//   one novel : /feeds/posts/default/<post id> (title, cover, author, genres,
//               status and synopsis are in the post's HTML)
//   chapters  : /feeds/posts/summary/-/chapter/<novel label>
//   chapter   : the post page; its text is in #chapterContent, lines split by
//               <br> (the feed's copy needs the post id, the page only the path)
// Library paths are the post's own path, e.g. 2026/10/<slug>.html.
var SITE = 'https://www.weebsread.com/';
var PER_REQUEST = 150;
var MAX_PAGES = 40; // 6000 entries: far above any novel here (largest 226 on 2026-12-02)
var STRUCTURE = { novel: 1, chapter: 1, featured: 1, completed: 1, dropped: 1 };

function clean(s) { return String(s || '').replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').trim(); }
function titleKey(s) {
  return clean(s).toLowerCase().replace(/[\u2018\u2019\u02bc]/g, '\'').replace(/[^a-z0-9]+/g, '');
}
function pathOf(url) {
  var m = String(url || '').match(/^https?:\/\/(?:www\.)?weebsread\.com\/([^?#]+?)\/?(?:[?#].*)?$/i);
  return m ? m[1] : null;
}
function entryPath(e) {
  var link = (e.link || []).filter(function (l) { return l.rel === 'alternate'; })[0];
  return link ? pathOf(link.href) : null;
}
function labelsOf(e) { return (e.category || []).map(function (c) { return c.term; }); }
// Feed thumbnails are 72px crops (".../s72-c/x.jpg" or "...=s72-c"); ask
// Blogger's image server for a 400px version of the same image.
function cover(e) {
  var t = e['media$thumbnail'] && e['media$thumbnail'].url;
  if (!t) return defaultCover;
  return t.replace(/\/s\d+(-c)?\//, '/s400/').replace(/=s\d+(-c)?$/, '=s400');
}
function toNovel(e) {
  return { name: clean(e.title.$t), path: entryPath(e), cover: cover(e) };
}

async function json(url) {
  var r = await fetchApi(url, { headers: { 'Accept': 'application/json' } });
  if (!r.ok) {
    var e = new Error('WeebsRead returned HTTP ' + r.status + ' for ' + url.replace(SITE, '/'));
    e.status = r.status;
    throw e;
  }
  return r.json();
}
// Every entry of a feed, newest first, following Blogger's 150-entry pages.
async function allEntries(base) {
  var out = [];
  for (var i = 0; i < MAX_PAGES; i++) {
    var d = await json(base + (base.indexOf('?') === -1 ? '?' : '&') + 'alt=json&orderby=published' +
      '&max-results=' + PER_REQUEST + '&start-index=' + (1 + out.length));
    var got = (d.feed && d.feed.entry) || [];
    out = out.concat(got);
    var total = parseInt(d.feed && d.feed['openSearch$totalResults'] && d.feed['openSearch$totalResults'].$t, 10);
    if (!got.length || !(out.length < total)) return out;
  }
  throw new Error('WeebsRead\'s feed ' + base.replace(SITE, '/') + ' has more than ' + MAX_PAGES * PER_REQUEST + ' entries.');
}
async function novelEntries() {
  var entries = await allEntries(SITE + 'feeds/posts/summary/-/novel');
  if (!entries.length) throw new Error('WeebsRead\'s feed lists no novels (label "novel"): the blog changed how it labels them.');
  return entries;
}

var Plugin = /** @class */ (function () {
  function Plugin() {
    this.id = 'weebsread';
    this.name = 'WeebsRead (LNReader and Nekori)';
    this.site = SITE;
    this.version = '1.0.2';
    this.icon = 'src/en/weebsread/icon.png';
    // The blog's own labels for novels (read from its feed on 2026-12-02).
    this.filters = {
      label: {
        type: FilterTypes.Picker, label: 'Show', value: '',
        options: [{ label: 'All novels', value: '' }, { label: 'Featured', value: 'featured' },
          { label: 'Translation completed', value: 'completed' }, { label: 'Translation dropped', value: 'dropped' }],
      },
    };
  }

  Plugin.prototype.popularNovels = async function (pageNo, options) {
    if (pageNo > 1) return [];
    var opts = options || {}, f = opts.filters || {};
    var label = f.label && f.label.value;
    var entries = await novelEntries();
    if (label) entries = entries.filter(function (e) { return labelsOf(e).indexOf(label) !== -1; });
    if (opts.showLatestNovels) {
      // Novels in the order of their newest chapter among the latest 150.
      var recent = await json(SITE + 'feeds/posts/summary/-/chapter?alt=json&orderby=published&max-results=' + PER_REQUEST);
      var rank = {};
      ((recent.feed && recent.feed.entry) || []).forEach(function (c, i) {
        labelsOf(c).forEach(function (l) { if (!STRUCTURE[l] && rank[l] === undefined) rank[l] = i; });
      });
      var at = function (e) {
        var r = labelsOf(e).map(function (l) { return rank[l]; }).filter(function (x) { return x !== undefined; });
        return r.length ? Math.min.apply(null, r) : Infinity;
      };
      entries = entries.map(function (e, i) { return { e: e, r: at(e), i: i }; })
        .sort(function (a, b) { return a.r - b.r || a.i - b.i; }).map(function (x) { return x.e; });
    }
    return entries.map(toNovel).filter(function (n) { return n.path; });
  };

  Plugin.prototype.searchNovels = async function (searchTerm, pageNo) {
    if (pageNo > 1) return [];
    var want = titleKey(searchTerm);
    return (await novelEntries()).map(toNovel).filter(function (n) {
      return n.path && (!want || titleKey(n.name).indexOf(want) !== -1);
    });
  };

  Plugin.prototype.parseNovel = async function (novelPath) {
    var path = String(novelPath).replace(/^\/+|\/+$/g, '');
    var entry = (await novelEntries()).filter(function (e) { return entryPath(e) === path; })[0];
    if (!entry) throw new Error('WeebsRead no longer lists a novel at ' + path + ' (no post labelled "novel" there).');
    var labels = labelsOf(entry);
    var own = labels.filter(function (l) { return !STRUCTURE[l]; });
    if (own.length !== 1) {
      throw new Error('WeebsRead\'s novel "' + clean(entry.title.$t) + '" has ' + own.length + ' labels of its own (' +
        own.join(', ') + '); its chapters are found by exactly one.');
    }
    var postId = (String(entry.id.$t).match(/post-(\d+)$/) || [])[1];
    if (!postId) throw new Error('WeebsRead\'s feed gave no post id for ' + path + '.');
    var full = (await json(SITE + 'feeds/posts/default/' + postId + '?alt=json')).entry;
    var $ = cheerio.load((full && full.content && full.content.$t) || '');

    var status = null;
    $('span').each(function () {
      if (!status && clean($(this).text()) === 'Status:') status = clean($(this).next('span').text());
    });
    var synopsis = $('#synopsis p').map(function () { return clean($(this).text()); }).get().filter(Boolean);
    if (!synopsis.length) synopsis = $('.screen-reader-only p').map(function () { return clean($(this).text()); }).get().filter(Boolean);
    if (labels.indexOf('dropped') !== -1) synopsis.push('WeebsRead marks this translation as dropped.');
    else if (labels.indexOf('completed') !== -1) synopsis.push('WeebsRead marks this translation as completed.');
    var by = $('p').filter(function () { return /^By\b/.test(clean($(this).text())); }).first().find('span').first();

    var name = clean(entry.title.$t);
    var prefix = new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[-\u2013\u2014:]\\s*', 'i');
    var chapterEntries = await allEntries(SITE + 'feeds/posts/summary/-/chapter/' + encodeURIComponent(own[0]));
    var seen = {};
    var posted = chapterEntries.map(function (c) {
      var title = clean(c.title.$t);
      var num = (title.match(/chapter\s*([0-9]+(?:\.[0-9]+)?)/i) || [])[1];
      return {
        name: title.replace(prefix, '') || title,
        path: entryPath(c),
        releaseTime: c.published && c.published.$t,
        chapterNumber: num ? parseFloat(num) : undefined,
      };
    }).filter(function (c) {
      if (!c.path || seen[c.path]) return false;
      seen[c.path] = 1;
      return true;
    }).sort(function (a, b) {
      return String(a.releaseTime).localeCompare(String(b.releaseTime));
    });
    // Reading order is by chapter number: batch uploads post chapters out of
    // order (seen 2026-12-02: 11-20 before 1-10). A chapter without a number
    // (prologue, side story) stays after the numbered chapter posted before it.
    var last = 0;
    var chapters = posted.map(function (c, i) {
      if (c.chapterNumber !== undefined) last = c.chapterNumber;
      return { c: c, key: c.chapterNumber !== undefined ? c.chapterNumber : last, numbered: c.chapterNumber !== undefined ? 0 : 1, i: i };
    }).sort(function (a, b) {
      return a.key - b.key || a.numbered - b.numbered || a.i - b.i;
    }).map(function (x) { return x.c; });
    return {
      name: name,
      path: path,
      cover: $('img[alt="Novel Cover"]').first().attr('src') || cover(entry),
      summary: synopsis.join('\n\n'),
      author: clean(by.text()) || undefined,
      status: status || undefined,
      genres: $('.genre-tag').map(function () { return clean($(this).text()); }).get().join(',') || undefined,
      chapters: chapters,
    };
  };

  Plugin.prototype.parseChapter = async function (chapterPath) {
    var url = SITE + String(chapterPath).replace(/^\/+/, '');
    var r = await fetchApi(url, { headers: { 'Accept': 'text/html' } });
    if (!r.ok) throw Object.assign(new Error('WeebsRead returned HTTP ' + r.status + ' for this chapter.'), { status: r.status });
    var $ = cheerio.load(await r.text());
    var el = $('#chapterContent').first();
    if (!el.length) throw new Error('WeebsRead\'s chapter page has no #chapterContent block: the post was removed or the layout changed.');
    el.find('script, style, noscript, ins, iframe, button, form').remove();
    var html;
    if (el.find('p').length) {
      html = el.html();
    } else {
      // Lines separated by <br>, with zero-width spaces on the blank ones.
      html = String(el.html() || '').split(/<br\s*\/?>/i).map(function (line) {
        return line.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').replace(/&nbsp;/g, ' ').trim();
      }).filter(function (line) { return clean(cheerio.load(line).text()); })
        .map(function (line) { return '<p>' + line + '</p>'; }).join('\n');
    }
    if (clean(el.text()).length < 20) throw new Error('WeebsRead returned this chapter without any text.');
    return html;
  };

  Plugin.prototype.resolveUrl = function (path) {
    return SITE + String(path).replace(/^\/+/, '');
  };

  return Plugin;
}());
exports.default = new Plugin();
