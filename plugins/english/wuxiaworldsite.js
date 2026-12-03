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
var NovelStatus = require('@libs/novelStatus').NovelStatus;

// wuxiaworld.site was rebuilt as a Next.js app (seen 2026-12-03; the official
// plugin still reads the old WordPress/Madara pages and gets HTTP 404). Its
// pages carry their data in the React Server Components stream
// (self.__next_f.push([1,"..."]) script chunks), read here as JSON:
//   lists    : /novels-list?sortBy=&sortOrder=&status=&genre=&type=&origin=&search=&page=
//              -> "novels":[{slug,title,coverImage,...}], 20 per page,
//              "totalPages"; list filters take comma-separated values
//   latest   : /latest-updates?page= -> "updates":[{novel:{slug,title,coverImage}}],
//              24 per page, newest chapter first
//   novel    : /novel/<slug> -> h1 title, status badge, author and genre links,
//              full synopsis as the first "description" in the stream
//   chapters : /novel/<slug>/chapters?page= -> "chapters":[{slug,chapterNumber,
//              title,createdAt}], 50 per page by chapter number, "totalPages"
//              (no larger page size is accepted)
//   chapter  : /novel/<slug>/<chapter slug> -> div.content-rendered (paragraphs
//              and <hr>, no scripts or ads inside)
// Covers are on cdn.wuxiaworld.site (some 1.5 MB); the site's own image
// resizer (/_next/image, w=384) serves the same picture at about 50 KB.
// Library paths: 'novel/<slug>' and 'novel/<slug>/<chapter slug>'; a trailing
// slash (the old Madara paths of version 1.x) is accepted.
var SITE = 'https://wuxiaworld.site/';
var CHAPTER_PAGE_SIZE = 50;
var PARALLEL = 4;

function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
function trimPath(p) { return String(p || '').replace(/^https?:\/\/(?:www\.)?wuxiaworld\.site\//i, '').replace(/^\/+|\/+$/g, ''); }
function cover(url) {
  if (!url) return defaultCover;
  return SITE + '_next/image?url=' + encodeURIComponent(url) + '&w=384&q=75';
}

async function get(url) {
  var r = await fetchApi(url, { headers: { Accept: 'text/html' } });
  var body = await r.text();
  if (/<title>\s*Just a moment/i.test(body) || r.headers.get('cf-mitigated') === 'challenge') {
    throw new Error('WuxiaWorld.Site asked for a Cloudflare check. Open the site in WebView (globe icon), ' +
      'pass the check there, then retry.');
  }
  if (r.status === 404) {
    var nf = new Error('WuxiaWorld.Site has no page at ' + url.replace(SITE, '/') + ' (HTTP 404): it was removed or moved.');
    nf.status = 404;
    throw nf;
  }
  if (!r.ok) {
    var e = new Error('WuxiaWorld.Site returned HTTP ' + r.status + ' for ' + url.replace(SITE, '/'));
    e.status = r.status;
    throw e;
  }
  return body;
}

// The page's server-component stream, as one string.
function flight(html) {
  var out = '', re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g, m;
  while ((m = re.exec(html))) out += JSON.parse(m[1]);
  return out;
}
// The JSON value after the first "key": in the stream (an array, object,
// string or number), or undefined.
function valueOf(stream, key) {
  var tag = '"' + key + '":', i = stream.indexOf(tag);
  if (i < 0) return undefined;
  i += tag.length;
  var open = stream[i];
  if (open !== '[' && open !== '{') {
    var m = stream.slice(i).match(/^("(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?|true|false|null)/);
    return m ? JSON.parse(m[1]) : undefined;
  }
  var close = open === '[' ? ']' : '}', depth = 0, inString = false;
  for (var j = i; j < stream.length; j++) {
    var c = stream[j];
    if (inString) {
      if (c === '\\') j++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) return JSON.parse(stream.slice(i, j + 1));
  }
  return undefined;
}

// A string value of the stream. Strings starting with "$" are encoded: "$$..."
// is a literal "$...", "$undefined" a missing value, and "$<id>" a long
// string sent as its own text row ("\n<id>:T<UTF-8 byte length in hex>,<text>").
// Any other "$" reference is not text: undefined.
function text(stream, v) {
  if (typeof v !== 'string' || v[0] !== '$') return v;
  if (v[1] === '$') return v.slice(1);
  var m = v.match(/^\$([0-9a-f]+)$/);
  if (!m) return undefined;
  var row = '\n' + m[1] + ':T', i = stream.indexOf(row);
  if (i < 0) return undefined;
  var head = stream.slice(i + row.length).match(/^([0-9a-f]+),/);
  if (!head) return undefined;
  var bytes = parseInt(head[1], 16), j = i + row.length + head[0].length, k = j;
  while (bytes > 0 && k < stream.length) {
    var c = stream.charCodeAt(k);
    bytes -= c < 0x80 ? 1 : c < 0x800 ? 2 : (c >= 0xd800 && c < 0xdc00) ? 4 : 3;
    k += (c >= 0xd800 && c < 0xdc00) ? 2 : 1;
  }
  return stream.slice(j, k);
}

function listed(n) { return { name: clean(n.title), path: 'novel/' + n.slug, cover: cover(n.coverImage) }; }

var STATUS = {
  ONGOING: NovelStatus.Ongoing, COMPLETED: NovelStatus.Completed,
  HIATUS: NovelStatus.OnHiatus, CANCELLED: NovelStatus.Cancelled,
};
// Read from the novels-list page's genre list on 2026-12-03 (slug, name).
var GENRES = [['action', 'Action'], ['adult', 'Adult'], ['adventure', 'Adventure'], ['comedy', 'Comedy'],
  ['drama-genre', 'Drama'], ['ecchi', 'Ecchi'], ['fantasy', 'Fantasy'], ['gender-bender', 'Gender Bender'],
  ['harems-novel', 'Harem'], ['historical', 'Historical'], ['horror', 'Horror'], ['isekai', 'Isekai'],
  ['josei', 'Josei'], ['lgbt', 'LGBT+'], ['magical-realism', 'Magical Realism'], ['manhwa', 'Manhwa'],
  ['martial-arts-genre', 'Martial Arts'], ['mature', 'Mature'], ['mecha', 'Mecha'], ['mystery', 'Mystery'],
  ['psychological', 'Psychological'], ['reincarnation', 'Reincarnation'], ['romance', 'Romance'],
  ['school-life', 'School Life'], ['sci-fi', 'Sci-fi'], ['seinen', 'Seinen'], ['shoujo-genre', 'Shoujo'],
  ['shoujo-ai', 'Shoujo Ai'], ['shounen', 'Shounen'], ['shounen-ai', 'Shounen Ai'],
  ['slice-of-life', 'Slice of Life'], ['smut', 'Smut'], ['sports', 'Sports'], ['supernatural', 'Supernatural'],
  ['teen', 'Teen'], ['thriller', 'Thriller'], ['tragedy', 'Tragedy'], ['video-games', 'Video Games'],
  ['webcomics', 'Webcomics'], ['wuxia', 'Wuxia'], ['xianxia', 'Xianxia'], ['xuanhuan', 'Xuanhuan'],
  ['yaoi', 'Yaoi'], ['yuri', 'Yuri']];
// The site's status badge as the app's status; a badge the site adds later is
// shown as the site words it, and logged.
function status(badge, slug) {
  if (!badge) return undefined;
  var known = STATUS[badge.toUpperCase()];
  if (!known) console.warn('[wuxiaworldsite] ' + slug + ': unknown status badge "' + badge + '"');
  return known || badge;
}
function options(pairs) { return pairs.map(function (p) { return { label: p[1], value: p[0] }; }); }

var Plugin = /** @class */ (function () {
  function Plugin() {
    this.id = 'wuxiaworldsite';
    this.name = 'WuxiaWorld.Site (LNReader and Nekori)';
    this.site = SITE;
    this.version = '2.0.2';
    this.icon = 'src/en/wuxiaworldsite/icon.png';
    // The options the site's own novels-list page offers (its scripts, read
    // 2026-12-03); every chosen value of one group may match.
    this.filters = {
      sort: {
        type: FilterTypes.Picker, label: 'Sort', value: 'rating-desc',
        options: options([['rating-desc', 'Highest rated'], ['chapterCount-desc', 'Most chapters'],
          ['createdAt-desc', 'Newest first'], ['createdAt-asc', 'Oldest first'],
          ['title-asc', 'Title A-Z'], ['title-desc', 'Title Z-A']]),
      },
      status: {
        type: FilterTypes.CheckboxGroup, label: 'Status', value: [],
        options: options([['ONGOING', 'Ongoing'], ['COMPLETED', 'Completed'], ['HIATUS', 'Hiatus'],
          ['CANCELLED', 'Cancelled']]),
      },
      type: {
        type: FilterTypes.CheckboxGroup, label: 'Type', value: [],
        options: options([['WEB_NOVEL', 'Web novel'], ['LIGHT_NOVEL', 'Light novel']]),
      },
      origin: {
        type: FilterTypes.CheckboxGroup, label: 'Original language', value: [],
        options: options([['CHINESE', 'Chinese'], ['KOREAN', 'Korean'], ['JAPANESE', 'Japanese'],
          ['ENGLISH', 'English'], ['OTHER', 'Other']]),
      },
      genre: { type: FilterTypes.CheckboxGroup, label: 'Genres', value: [], options: options(GENRES) },
    };
  }

  Plugin.prototype.novelsList = async function (query, pageNo) {
    if (pageNo > 1) query.push('page=' + pageNo);
    var stream = flight(await get(SITE + 'novels-list' + (query.length ? '?' + query.join('&') : '')));
    var novels = valueOf(stream, 'novels');
    if (!Array.isArray(novels)) throw new Error('WuxiaWorld.Site\'s novel list has no "novels" data: its layout changed.');
    var total = valueOf(stream, 'totalPages');
    if (typeof total === 'number' && pageNo > total) return [];
    return novels.map(listed);
  };

  Plugin.prototype.popularNovels = async function (pageNo, opts) {
    var o = opts || {}, f = o.filters || {};
    if (o.showLatestNovels) {
      var stream = flight(await get(SITE + 'latest-updates' + (pageNo > 1 ? '?page=' + pageNo : '')));
      var updates = valueOf(stream, 'updates');
      if (!Array.isArray(updates)) throw new Error('WuxiaWorld.Site\'s latest updates have no "updates" data: its layout changed.');
      var total = valueOf(stream, 'totalPages');
      if (typeof total === 'number' && pageNo > total) return [];
      var seen = {};
      return updates.map(function (u) { return u.novel; }).filter(function (n) {
        if (!n || !n.slug || seen[n.slug]) return false;
        return (seen[n.slug] = true);
      }).map(listed);
    }
    var value = function (k) { return f[k] && f[k].value; };
    var sort = String(value('sort') || 'rating-desc').split('-');
    var query = ['sortBy=' + encodeURIComponent(sort[0]), 'sortOrder=' + encodeURIComponent(sort[1] || 'desc')];
    ['status', 'type', 'origin', 'genre'].forEach(function (k) {
      var v = value(k) || [];
      if (v.length) query.push(k + '=' + v.map(encodeURIComponent).join(','));
    });
    return this.novelsList(query, pageNo);
  };

  Plugin.prototype.searchNovels = async function (searchTerm, pageNo) {
    return this.novelsList(['search=' + encodeURIComponent(clean(searchTerm))], pageNo);
  };

  Plugin.prototype.parseNovel = async function (novelPath) {
    var path = trimPath(novelPath);
    var m = path.match(/^novel\/([^/?#]+)$/);
    if (!m) throw new Error('Not a WuxiaWorld.Site novel path: ' + novelPath);
    var slug = m[1];
    var html = await get(SITE + path);
    var $ = cheerio.load(html), stream = flight(html);
    var name = clean($('h1').first().text());
    if (!name) throw new Error('WuxiaWorld.Site\'s page for "' + slug + '" has no title: its layout changed.');
    var description = text(stream, valueOf(stream, 'description'));
    if (typeof description !== 'string') console.warn('[wuxiaworldsite] ' + slug + ': no synopsis in the page data');
    var badge = clean($('h1').first().closest('div').parent().find('[data-slot="badge"]').first().text());
    var authors = [], genres = [];
    $('a[href*="/novels-list?author="]').each(function () { var t = clean($(this).text()); if (t && authors.indexOf(t) < 0) authors.push(t); });
    $('a[href*="/novels-list?genre="]').each(function () { var t = clean($(this).text()); if (t && genres.indexOf(t) < 0) genres.push(t); });

    var first = flight(await get(SITE + path + '/chapters'));
    var pages = valueOf(first, 'totalPages') || 1;
    var lists = [valueOf(first, 'chapters')];
    var todo = [];
    for (var p = 2; p <= pages; p++) todo.push(p);
    while (todo.length) {
      var batch = todo.splice(0, PARALLEL);
      var got = await Promise.all(batch.map(function (n) {
        return get(SITE + path + '/chapters?page=' + n).then(function (h) { return valueOf(flight(h), 'chapters'); });
      }));
      lists = lists.concat(got);
    }
    var chapters = [], seen = {};
    lists.forEach(function (list, i) {
      if (!Array.isArray(list)) throw new Error('WuxiaWorld.Site\'s chapter list page ' + (i + 1) + ' for "' + name + '" has no "chapters" data: its layout changed.');
      list.forEach(function (c) {
        if (!c || !c.slug || seen[c.slug]) return;
        seen[c.slug] = true;
        if (typeof c.chapterNumber !== 'number') {
          throw new Error('WuxiaWorld.Site\'s chapter "' + c.slug + '" of "' + name + '" has no chapter number: its layout changed.');
        }
        // A chapter without a title is shown by its number, as the site's own list does.
        if (!clean(c.title)) console.warn('[wuxiaworldsite] ' + name + ': chapter ' + c.slug + ' has no title');
        chapters.push({
          name: clean(c.title) || 'Chapter ' + c.chapterNumber,
          path: path + '/' + c.slug,
          releaseTime: typeof c.createdAt === 'string' ? c.createdAt.replace(/^\$D/, '') : undefined,
          chapterNumber: c.chapterNumber,
        });
      });
    });
    chapters.sort(function (a, b) { return a.chapterNumber - b.chapterNumber; });
    if (chapters.length < (pages - 1) * CHAPTER_PAGE_SIZE) {
      console.warn('[wuxiaworldsite] ' + name + ': ' + chapters.length + ' chapters from ' + pages + ' pages');
    }
    return {
      name: name,
      path: path,
      cover: cover($('meta[property="og:image"]').attr('content')),
      summary: typeof description === 'string' ? description.trim() : '',
      author: authors.join(', ') || undefined,
      genres: genres.join(', ') || undefined,
      status: status(badge, slug),
      chapters: chapters,
    };
  };

  Plugin.prototype.parseChapter = async function (chapterPath) {
    var path = trimPath(chapterPath);
    if (!/^novel\/[^/?#]+\/[^/?#]+$/.test(path)) throw new Error('Not a WuxiaWorld.Site chapter path: ' + chapterPath);
    var $ = cheerio.load(await get(SITE + path));
    var el = $('div.content-rendered').first();
    if (!el.length) throw new Error('WuxiaWorld.Site\'s chapter page has no text block (div.content-rendered): its layout changed.');
    el.find('script, style, noscript, ins, iframe, button, form').remove();
    if (clean(el.text()).length < 20) throw new Error('WuxiaWorld.Site returned this chapter without any text.');
    return el.html();
  };

  Plugin.prototype.resolveUrl = function (path) {
    return SITE + trimPath(path);
  };

  return Plugin;
}());
exports.default = new Plugin();
