// KDT Novels (Nekori) 1.1.1: the official LNReader plugin "KDT Novels" 2.0.2
// (plugins/english/kdtnovels.ts at commit d4c7d51d1bd7a03cafb10bf90bfa6265789f6bb3) with these changes:
//   - a chapter the reader API refuses (no browser) is read from the site's own page in Nekori
//   - a refused reader session (any HTTP 4xx: 403 "A supported browser with JavaScript is required." from a PC, "Reload this page and try again." in Nekori on a phone) goes to the site's own page
//   - a refused chapter request (reader_ticket_invalid) goes to the site's own page
//   - the "Hide locked chapters" setting (scripts/private_common.js)
// Made by scripts/make_patched.js from scripts/patches/kdtnovelsp.js; edit those, not this file.
//
// MIT License
//
// Copyright (c) 2021 Rajarshee Chatterjee
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const cheerio_1 = require("cheerio");
const fetch_1 = require("@libs/fetch");
const filterInputs_1 = require("@libs/filterInputs");
const novelStatus_1 = require("@libs/novelStatus");
/**
 * The site's Cloudflare firewall answers 403 ("Sorry, you have been blocked")
 * when a request carries fetchApi's default `Accept-Language: *` together with
 * its `Sec-Fetch-Mode: cors`, so every request sends a browser's language.
 */
const LANGUAGE = { 'Accept-Language': 'en-US,en;q=0.9' };
/** How long to reuse a reader session (the site's cookie lasts 15 min). */
const READER_SESSION_MS = 10 * 60 * 1000;
/**
 * KDT Novels replaced its LightNovelWP WordPress theme with its own Next.js
 * site, so it no longer fits the lightnovelwp multisrc template.
 *
 * - Listing/search: `/search/?page=<n>&genre=<slug>&q=<term>`, 24 cards
 *                   (`a.group`) per page, most recently updated first.
 * - Novel page:     `/series/<slug>/`. The HTML only lists the chapters of
 *                   the expanded volume; every volume's chapters are in the
 *                   embedded React Server Components payload.
 * - Chapter text:   the chapter page (`/<chapter-slug>/`) no longer holds
 *                   it. Its script opens a reader session
 *                   (`POST /api/reader/session/`) and then loads
 *                   `/api/reader/chapter/<chapter-slug>/`, JSON with
 *                   `content_html` (null for locked chapters) or
 *                   `read_limit`. The plugin makes the same two calls.
 *
 * parseChapter flow (every request sends `Accept-Language: en-US,en;q=0.9`,
 * because the default `*` plus `Sec-Fetch-Mode: cors` gets a Cloudflare 403):
 *
 *   parseChapter(path)
 *     |
 *     v
 *   session cached < 10 min? --yes--------------------+
 *     | no                                            |
 *     v                                               |
 *   POST /api/reader/session/  -> `kdt_reader` cookie |
 *     |                                               |
 *     +-----------------------------------------------+
 *     v
 *   GET /api/reader/chapter/<slug>/  (+ cookie)
 *     |-- HTTP error ---> drop session, throw
 *     |-- read_limit ---> throw the limit message
 *     |-- no content_html (locked) -> throw
 *     v
 *   content_html -> strip scripts/handlers -> chapter HTML
 */
class KDTNovels {
    constructor() {
        this.id = 'kdtnovelsp';
        this.name = 'KDT Novels (Nekori)';
        this.version = '1.1.1';
        this.icon = 'src/en/kdtnovelsp/icon.png';
        this.site = 'https://kdtnovels.net/';
        this.resolveUrl = (path) => this.site + path;
        this.filters = {
            genre: {
                label: 'Genre',
                value: '',
                options: [
                    { label: 'All', value: '' },
                    { label: 'Action', value: 'action' },
                    { label: 'Adult', value: 'adult' },
                    { label: 'Adventure', value: 'adventure' },
                    { label: 'Battle Royale', value: 'battle-royale' },
                    { label: 'Childhood Friends', value: 'childhood-friends' },
                    { label: 'Cohabitation', value: 'cohabitation' },
                    { label: 'Comedy', value: 'comedy' },
                    { label: 'Drama', value: 'drama' },
                    { label: 'Ecchi', value: 'ecchi' },
                    { label: 'Fantasy', value: 'fantasy' },
                    { label: 'Gender Bender', value: 'gender-bender' },
                    { label: 'Genderswap', value: 'genderswap' },
                    { label: 'Gore', value: 'gore' },
                    { label: 'Harem', value: 'harem' },
                    { label: 'Horror', value: 'horror' },
                    { label: 'Idol', value: 'idol' },
                    { label: 'Isekai', value: 'isekai' },
                    { label: 'Isekai reincarnation', value: 'isekai-reincarnation' },
                    { label: 'Magic', value: 'magic' },
                    { label: 'Martial Arts', value: 'martial-arts' },
                    { label: 'Mature', value: 'mature' },
                    { label: 'Mecha', value: 'mecha' },
                    { label: 'Monster Girls', value: 'monster-girls' },
                    { label: 'Monsters', value: 'monsters' },
                    { label: 'Mystery', value: 'mystery' },
                    { label: 'Parallel world', value: 'parallel-world' },
                    { label: 'Psychological', value: 'psychological' },
                    { label: 'Psychological drama', value: 'psychological-drama' },
                    { label: 'Reincarnation', value: 'reincarnation' },
                    { label: 'Romance', value: 'romance' },
                    { label: 'Romance school', value: 'romance-school' },
                    { label: 'Romantic Comedy', value: 'romantic-comedy' },
                    { label: 'School', value: 'school' },
                    { label: 'School Life', value: 'school-life' },
                    { label: 'Sci-fi', value: 'sci-fi' },
                    { label: 'Seinen', value: 'seinen' },
                    { label: 'Sexual Violence', value: 'sexual-violence' },
                    { label: 'Shonen', value: 'shonen' },
                    { label: 'Shota', value: 'shota' },
                    { label: 'Shoujo Ai', value: 'shoujo-ai' },
                    { label: 'Shounen', value: 'shounen' },
                    { label: 'Slice of Life', value: 'slice-of-life' },
                    { label: 'Smut', value: 'smut' },
                    { label: 'Supernatural', value: 'supernatural' },
                    { label: 'Survival', value: 'survival' },
                    { label: 'Time Travel', value: 'time-travel' },
                    { label: 'Tragedy', value: 'tragedy' },
                    { label: 'Villainess Otome Game', value: 'villainess-otome-game' },
                    { label: 'Yamikawa', value: 'yamikawa' },
                    { label: 'Youth', value: 'youth' },
                    { label: 'Yuri', value: 'yuri' },
                ],
                type: filterInputs_1.FilterTypes.Picker,
            },
        };
    }
    async fetchHtml(url) {
        const res = await (0, fetch_1.fetchApi)(url, { headers: LANGUAGE });
        // Throw (carrying the HTTP status) so a runner-side block is reported
        // INCONCLUSIVE per docs/testing.md instead of an empty-result FAIL.
        if (!res.ok) {
            throw Object.assign(new Error('Request failed: ' + res.status), {
                status: res.status,
            });
        }
        return res.text();
    }
    async fetchPage(url) {
        return (0, cheerio_1.load)(await this.fetchHtml(url));
    }
    absolute(url) {
        if (!url)
            return undefined;
        return url.startsWith('/') ? this.site + url.slice(1) : url;
    }
    parseCards($) {
        const novels = [];
        $('a.group[href^="/series/"]').each((_, el) => {
            const card = $(el);
            const title = card.find('h3');
            novels.push({
                name: title.attr('title') || title.text().trim(),
                path: card.attr('href').slice(1),
                cover: this.absolute(card.find('img').attr('src')),
            });
        });
        return novels;
    }
    async popularNovels(pageNo, { showLatestNovels, filters, }) {
        let url = this.site + 'search/?page=' + pageNo;
        if (!showLatestNovels && filters.genre.value) {
            url += '&genre=' + filters.genre.value;
        }
        return this.parseCards(await this.fetchPage(url));
    }
    /**
     * Reads the volume groups from the Next.js flight payload, which the page
     * streams as `self.__next_f.push([1, "<chunk>"])` script calls.
     */
    parseChapterGroups(html) {
        const pushRegex = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
        let flight = '';
        let match;
        while ((match = pushRegex.exec(html))) {
            flight += JSON.parse(match[1]);
        }
        for (const line of flight.split('\n')) {
            if (!line.includes('"groups":['))
                continue;
            let row;
            try {
                row = JSON.parse(line.slice(line.indexOf(':') + 1));
            }
            catch {
                continue; // a text row, not a JSON one
            }
            const found = findGroups(row);
            if (found)
                return found;
        }
        return undefined;
    }
    async parseNovel(novelPath) {
        var _a;
        const html = await this.fetchHtml(this.site + novelPath);
        const $ = (0, cheerio_1.load)(html);
        const title = $('main h1').first();
        const novel = {
            path: novelPath,
            name: title.text().trim() || 'Untitled',
            cover: this.absolute($('meta[property="og:image"]').attr('content')),
            genres: $('main a[href^="/search/?genre="]')
                .map((_, el) => $(el).text().trim())
                .get()
                .join(', '),
        };
        const summary = $('main .reader-content').first();
        const paragraphs = summary
            .find('p')
            .map((_, el) => $(el).text().trim())
            .get()
            .filter(Boolean);
        novel.summary = paragraphs.length
            ? paragraphs.join('\n\n')
            : summary.text().trim();
        // "<author> · Art: <artist>", right below the title; empty when the site
        // has no credits for the series.
        // The view counter that follows is a `.flex` paragraph.
        const credits = title
            .parent()
            .next('p:not(.flex)')
            .text()
            .split(' · Art: ');
        if (credits[0].trim())
            novel.author = credits[0].trim();
        if ((_a = credits[1]) === null || _a === void 0 ? void 0 : _a.trim())
            novel.artist = credits[1].trim();
        // Only finished or paused series carry a badge next to the title; the
        // site's series index lists the rest as ongoing.
        const badge = title.siblings('span').first().text().trim().toLowerCase();
        switch (badge) {
            case '':
                novel.status = novelStatus_1.NovelStatus.Ongoing;
                break;
            case 'completed':
                novel.status = novelStatus_1.NovelStatus.Completed;
                break;
            case 'hiatus':
                novel.status = novelStatus_1.NovelStatus.OnHiatus;
                break;
            default:
                novel.status = novelStatus_1.NovelStatus.Unknown;
        }
        const groups = this.parseChapterGroups(html);
        if (!groups)
            throw new Error('Could not find the chapter list.');
        const chapters = [];
        for (const group of groups) {
            for (const chapter of group.chapters) {
                let name = group.label + ' · Ch. ' + chapter.chapter_no;
                if (chapter.subtitle)
                    name += ': ' + chapter.subtitle;
                chapters.push({
                    name: chapter.locked ? '🔒 ' + name : name,
                    path: chapter.slug + '/',
                    chapterNumber: chapters.length + 1,
                });
            }
        }
        novel.chapters = chapters;
        return novel;
    }
    /** Headers the site's own script sends from the chapter page. */
    readerHeaders(chapterUrl) {
        return {
            ...LANGUAGE,
            'Referer': chapterUrl,
            'Sec-Fetch-Site': 'same-origin',
            'Sec-Fetch-Mode': 'cors',
            'Sec-Fetch-Dest': 'empty',
        };
    }
    /**
     * Opens a reader session, or reuses the current one, the way the chapter
     * page's script does before it loads a chapter.
     *
     * @returns the session cookie to send, or '' where the app's cookie jar
     * already sends it.
     */
    async openReaderSession(chapterUrl) {
        var _a;
        const now = Date.now();
        if (this.readerSession && now < this.readerSession.renewAt) {
            return this.readerSession.cookie;
        }
        const res = await (0, fetch_1.fetchApi)(this.site + 'api/reader/session/', {
            method: 'POST',
            headers: {
                ...this.readerHeaders(chapterUrl),
                'Origin': this.site.slice(0, -1),
                'x-kdt-reader-bootstrap': '1',
            },
        });
        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw Object.assign(new Error(data.message || 'Request failed: ' + res.status), { status: res.status });
        }
        // Android's cookie jar keeps the cookie on its own; the live check's
        // fetch has no jar, so the cookie is also sent by hand.
        const cookie = ((_a = /kdt_reader=[^;]+/.exec(res.headers.get('set-cookie') || '')) === null || _a === void 0 ? void 0 : _a[0]) || '';
        this.readerSession = { cookie, renewAt: now + READER_SESSION_MS };
        return cookie;
    }
    /**
     * The site's reader API wants a browser's ticket; its chapter page shows the
     * text in a real WebView. Nekori: a placeholder its reader script fills from
     * that page. Elsewhere: why the chapter cannot be read in the app.
     */
    readOnSitePage(chapterUrl) {
        let nekori;
        try {
            nekori = require('@nekori/pluginMetadata');
        }
        catch (e) {
            nekori = undefined;
        }
        if (!nekori) {
            throw new Error('KDT Novels now gives chapter text only to its own chapter page, which needs a ' +
                'full browser. Read the chapter in WebView (globe icon), or use Nekori, where this plugin ' +
                'reads that page for you.');
        }
        const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return '<div class="kdt-reader" data-kdt-page="' + esc(chapterUrl) + '">' +
            '<p class="kdt-reader-status">Loading this chapter from KDT Novels\' own page…</p>' +
            '<p class="kdt-reader-help">KDT Novels gives chapter text only to its own chapter page, so this ' +
            'chapter is read from that page inside the reader. If this message stays: turn on "Use plugin ' +
            'custom JavaScript" in the reader settings, or open the chapter in WebView. A downloaded copy ' +
            'holds only this note and loads the text when opened online.</p>' +
            '<p><a href="' + esc(chapterUrl) + '">Open this chapter on kdtnovels.net</a></p></div>';
    }
    async parseChapter(chapterPath) {
        const slug = chapterPath.replace(/^\/+|\/+$/g, '');
        const chapterUrl = this.site + slug + '/';
        let cookie;
        try {
            cookie = await this.openReaderSession(chapterUrl);
        }
        catch (e) {
            if (e && e.status >= 400 && e.status < 500)
                return this.readOnSitePage(chapterUrl);
            throw e;
        }
        const headers = {
            ...this.readerHeaders(chapterUrl),
            Accept: 'application/json',
        };
        const res = await (0, fetch_1.fetchApi)(this.site + 'api/reader/chapter/' + encodeURIComponent(slug) + '/', { headers: cookie ? { ...headers, Cookie: cookie } : headers });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            this.readerSession = undefined; // a fresh session for the next try
            if (res.status === 403 || data.code === 'reader_ticket_invalid')
                return this.readOnSitePage(chapterUrl);
            throw Object.assign(new Error(data.message || 'The chapter could not be loaded. Please try again.'), { status: res.status });
        }
        if (data.read_limit) {
            throw new Error(data.read_limit_message ||
                'KDT Novels limits how many chapters you can read. Sign in on the site to read more.');
        }
        if (typeof data.content_html !== 'string') {
            // The site sends no text for locked (🔒) chapters.
            throw new Error('Chapter content is unavailable. If the chapter is locked, unlock it on KDT Novels to read it.');
        }
        const $ = (0, cheerio_1.load)(data.content_html, null, false);
        const content = $.root();
        content.find('script, style, noscript').remove();
        // The app renders this HTML as is, so drop event handlers and URLs that
        // would run script.
        content.find('*').each((_, el) => {
            const node = $(el);
            for (const name of Object.keys(el.attribs)) {
                if (/^on/i.test(name)) {
                    node.removeAttr(name);
                }
                else if (name === 'href' || name === 'src') {
                    const value = el.attribs[name]
                        .split('')
                        .filter(c => c.charCodeAt(0) > 32)
                        .join('')
                        .toLowerCase();
                    if (/^(javascript|vbscript):/.test(value) ||
                        (value.startsWith('data:') && !value.startsWith('data:image/'))) {
                        node.removeAttr(name);
                    }
                }
            }
        });
        return content.html() || '';
    }
    async searchNovels(searchTerm, pageNo) {
        const $ = await this.fetchPage(this.site +
            'search/?q=' +
            encodeURIComponent(searchTerm.trim()) +
            '&page=' +
            pageNo);
        return this.parseCards($);
    }
}
/** Finds the first `groups` array of chapter groups in a flight row. */
function findGroups(node) {
    if (!node || typeof node !== 'object')
        return undefined;
    const record = node;
    const groups = record.groups;
    if (Array.isArray(groups) &&
        groups.every(group => Array.isArray(group === null || group === void 0 ? void 0 : group.chapters))) {
        return groups;
    }
    for (const key in record) {
        const found = findGroups(record[key]);
        if (found)
            return found;
    }
    return undefined;
}
exports.default = new KDTNovels();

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
