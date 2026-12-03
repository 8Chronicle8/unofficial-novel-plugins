// Indra Translations (LNReader and Nekori) 1.0.0: the official LNReader plugin "Indra Translations" 1.3.1
// (plugins/english/indraTranslations.ts at commit d4c7d51d1bd7a03cafb10bf90bfa6265789f6bb3) with these changes:
//   - the "Hide locked chapters" setting (scripts/private_common.js)
// Made by scripts/make_patched.js from scripts/patches/indratranslationsp.js; edit those, not this file.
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
class IndraTranslations {
    constructor() {
        this.id = 'indratranslationsp';
        this.name = 'Indra Translations (LNReader and Nekori)';
        this.site = 'https://indratranslations.com';
        this.version = '1.0.0';
        this.icon = 'src/en/indratranslationsp/icon.png';
        // Browser-like headers (important for Cloudflare-y sites)
        this.headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
            Referer: this.site,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
        };
        this.filters = {
            orderby: {
                label: 'Sort',
                value: 'new',
                options: [
                    { label: 'Newest', value: 'new' },
                    { label: 'Recently Updated', value: 'update' },
                    { label: 'Most Viewed', value: 'views' },
                    { label: 'Highest Rated', value: 'rating' },
                    { label: 'Most Chapters', value: 'chapters' },
                    { label: 'Most Nominated', value: 'nominate' },
                ],
                type: filterInputs_1.FilterTypes.Picker,
            },
            genre: {
                label: 'Genre',
                value: '',
                options: [
                    { label: 'All', value: '' },
                    { label: 'Action', value: '51' },
                    { label: 'Adventure', value: '52' },
                    { label: 'Fantasy', value: '10' },
                    { label: 'Harem', value: '53' },
                    { label: 'Horror', value: '16' },
                    { label: 'Mature', value: '33' },
                    { label: 'Martial Arts', value: '63' },
                    { label: 'Mystery', value: '35' },
                    { label: 'Psychological', value: '54' },
                    { label: 'Romance', value: '74' },
                    { label: 'School Life', value: '29' },
                    { label: 'Sci-fi', value: '36' },
                    { label: 'Shounen', value: '70' },
                    { label: 'Slice of Life', value: '30' },
                    { label: 'Supernatural', value: '55' },
                ],
                type: filterInputs_1.FilterTypes.Picker,
            },
            status: {
                label: 'Status',
                value: '',
                options: [
                    { label: 'All', value: '' },
                    { label: 'Completed', value: 'completed' },
                    { label: 'Dropped', value: 'dropped' },
                    { label: 'Ongoing', value: 'ongoing' },
                ],
                type: filterInputs_1.FilterTypes.Picker,
            },
            type: {
                label: 'Type',
                value: '',
                options: [
                    { label: 'All', value: '' },
                    { label: 'Short Story', value: 'short' },
                    { label: 'Long Story', value: 'long' },
                ],
                type: filterInputs_1.FilterTypes.Picker,
            },
        };
    }
    async fetchHtml(url) {
        const res = await (0, fetch_1.fetchApi)(url, { headers: this.headers });
        return await res.text();
    }
    absolute(url) {
        if (!url)
            return undefined;
        const u = String(url).trim();
        if (!u)
            return undefined;
        if (u.startsWith('http'))
            return u;
        if (u.startsWith('//'))
            return 'https:' + u;
        if (u.startsWith('/'))
            return this.site + u;
        return this.site + '/' + u;
    }
    relative(url) {
        return url.replace(/^https?:\/\/(www\.)?indratranslations\.com(?=[/?#]|$)/, '');
    }
    clean(text) {
        return String(text !== null && text !== void 0 ? text : '')
            .replace(/\s+/g, ' ')
            .trim();
    }
    chapterNum(name) {
        const m = String(name).match(/(\d+(\.\d+)?)/);
        return m ? Number(m[1]) : 0;
    }
    /**
     * The series listing renders each novel as a clickable div
     * (`onclick="location.href='…'"`) rather than an anchor.
     */
    parseNovelCards($) {
        const novels = [];
        $('.series-grid .series-card').each((_, el) => {
            var _a;
            const card = $(el);
            const href = ((_a = (card.attr('onclick') || '').match(/location\.href\s*=\s*'([^']+)'/)) === null || _a === void 0 ? void 0 : _a[1]) || card.find('a[href]').first().attr('href');
            if (!href)
                return;
            const name = this.clean(card.find('.series-card-title').attr('title')) ||
                this.clean(card.find('.series-card-title').text()) ||
                this.clean(card.find('img').attr('alt'));
            if (!name)
                return;
            const img = card.find('.series-card-cover img');
            const cover = this.absolute(img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src'));
            novels.push({
                name,
                path: this.relative(href),
                cover,
            });
        });
        return novels;
    }
    seriesUrl(pageNo, params) {
        const query = Object.keys(params)
            .filter(key => params[key])
            .map(key => `${key}=${encodeURIComponent(params[key])}`)
            .join('&');
        const base = pageNo > 1
            ? `${this.site}/series/page/${pageNo}/`
            : `${this.site}/series/`;
        return query ? `${base}?${query}` : base;
    }
    async popularNovels(pageNo, { showLatestNovels, filters, }) {
        const url = this.seriesUrl(pageNo, {
            orderby: showLatestNovels ? 'update' : filters.orderby.value,
            genre: filters.genre.value,
            status: filters.status.value,
            type: filters.type.value,
        });
        const $ = (0, cheerio_1.load)(await this.fetchHtml(url));
        return this.parseNovelCards($);
    }
    async searchNovels(searchTerm, pageNo) {
        const url = this.seriesUrl(pageNo, { keyword: searchTerm });
        const $ = (0, cheerio_1.load)(await this.fetchHtml(url));
        return this.parseNovelCards($);
    }
    async parseNovel(novelPath) {
        // Novels used to live under /series/<slug>/; that URL now redirects to
        // the first chapter, so map old library entries to /<slug>/.
        const sitePath = this.relative(novelPath).replace(/^\/series\/([^/?#]+)\/?(?:[?#].*)?$/, '/$1/');
        const url = sitePath.startsWith('http') ? sitePath : this.site + sitePath;
        const html = await this.fetchHtml(url);
        const $ = (0, cheerio_1.load)(html);
        const name = this.clean($('h1.story-main-title').text()) ||
            this.clean($('h1').first().text()) ||
            'Untitled';
        const img = $('.story-cover-card img').first();
        const cover = this.absolute(img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src'));
        const summary = $('#story-synopsis p')
            .map((_, el) => this.clean($(el).text()))
            .get()
            .filter(Boolean)
            .join('\n\n');
        const genres = $('.story-meta-list a[href*="/series-genre/"]')
            .map((_, el) => this.clean($(el).text()))
            .get()
            .join(', ');
        const statusText = this.clean($('.story-meta-list a[href*="/trang-thai/"]').first().text()).toLowerCase();
        let status = novelStatus_1.NovelStatus.Unknown;
        if (statusText.includes('complete'))
            status = novelStatus_1.NovelStatus.Completed;
        else if (statusText.includes('ongoing'))
            status = novelStatus_1.NovelStatus.Ongoing;
        else if (statusText.includes('drop'))
            status = novelStatus_1.NovelStatus.Cancelled;
        else if (statusText.includes('hiatus'))
            status = novelStatus_1.NovelStatus.OnHiatus;
        return {
            name,
            path: novelPath.endsWith('/') || /[?#]/.test(novelPath)
                ? novelPath
                : novelPath + '/',
            cover,
            summary: summary || this.clean($('#story-synopsis').text()) || undefined,
            genres: genres || undefined,
            status,
            chapters: this.parseChapterList($, html),
        };
    }
    /**
     * The page only renders the newest 100 chapters; the complete list
     * (oldest first) is embedded as the `TD_Story_Chapters` JSON array.
     */
    parseChapterList($, html) {
        var _a;
        const json = (_a = html.match(/TD_Story_Chapters\s*=\s*(\[.*\]);/)) === null || _a === void 0 ? void 0 : _a[1];
        if (json) {
            try {
                const list = JSON.parse(json);
                return list
                    .filter(chap => chap.link)
                    .map(chap => {
                    const title = this.clean(chap.title);
                    return {
                        name: (Number(chap.vip) === 1 ? '🔒 ' : '') + title,
                        path: this.relative(String(chap.link)),
                        releaseTime: chap.date || undefined,
                        chapterNumber: Number(chap.num) || this.chapterNum(title),
                    };
                });
            }
            catch {
                // fall back to the rendered list below
            }
        }
        const chapters = [];
        $('#chapter-list-container .chapter-item-wrapper a[href]').each((_, el) => {
            const name = this.clean($(el).find('.text-truncate').first().text());
            chapters.push({
                name: ($(el).find('.chap-price-badge').length ? '🔒 ' : '') + name,
                path: this.relative($(el).attr('href') || ''),
                chapterNumber: this.chapterNum(name),
            });
        });
        return chapters.reverse();
    }
    async parseChapter(chapterPath) {
        var _a;
        const url = chapterPath.startsWith('http')
            ? chapterPath
            : this.site + chapterPath;
        const $ = (0, cheerio_1.load)(await this.fetchHtml(url));
        const content = $('#chapter-content-text').first().length
            ? $('#chapter-content-text').first()
            : $('.chapter-content').first();
        if (!content.length) {
            return `\nUnable to load chapter content.\n\n`;
        }
        // Anti-scraping decoys that the site only hides with CSS.
        content
            .find('script, style, ins, iframe, noscript, .td-copy-honeypot, .td-ad-container, ' +
            '.td-s-noise, .td-s-para-noise, .td-hidden-watermark, .td-canary-trap')
            .remove();
        // Paragraphs are shuffled in the markup and put back in place with the
        // CSS `order` property; restore their reading order from `data-order`.
        const flow = content.find('.td-reading-flow').first();
        if (flow.length) {
            const paragraphs = flow
                .children()
                .toArray()
                .map((el, index) => ({
                el,
                index,
                order: parseFloat($(el).attr('data-order') || '') || 0,
            }))
                .sort((a, b) => a.order - b.order || a.index - b.index);
            return paragraphs
                .map(({ el }) => {
                $(el).removeAttr('style').removeAttr('data-order');
                return $.html(el);
            })
                .join('\n');
        }
        return (_a = content.html()) !== null && _a !== void 0 ? _a : '';
    }
}
exports.default = new IndraTranslations();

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
