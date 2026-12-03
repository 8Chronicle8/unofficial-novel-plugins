// Dragonholic (LNReader and Nekori) 1.0.0: the official LNReader plugin "Dragonholic" 3.0.1
// (plugins/english/dragonholic.ts at commit d4c7d51d1bd7a03cafb10bf90bfa6265789f6bb3) with these changes:
//   - the "Hide locked chapters" setting (scripts/private_common.js)
// Made by scripts/make_patched.js from scripts/patches/dragonholicp.js; edit those, not this file.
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
const fetch_1 = require("@libs/fetch");
const cheerio_1 = require("cheerio");
const novelStatus_1 = require("@libs/novelStatus");
class Dragonholic {
    constructor() {
        this.id = 'dragonholicp';
        this.name = 'Dragonholic (LNReader and Nekori)';
        this.icon = 'src/en/dragonholicp/icon.png';
        this.site = 'https://dragonholictranslations.com';
        this.version = '1.0.0';
        this.resolveUrl = (path) => this.site + '/series/' + this.normalizePath(path) + '/';
    }
    decodeEntities(text) {
        return text
            .replace(/&#(\d+);/g, (_, code) => {
            try {
                return String.fromCharCode(parseInt(code, 10));
            }
            catch {
                return _;
            }
        })
            .replace(/&#x([0-9a-fA-F]+);/g, (_, code) => {
            try {
                return String.fromCharCode(parseInt(code, 16));
            }
            catch {
                return _;
            }
        })
            .replace(/&(amp|lt|gt|quot|apos|nbsp|#039);/g, (_, entity) => {
            switch (entity) {
                case 'amp':
                    return '&';
                case 'lt':
                    return '<';
                case 'gt':
                    return '>';
                case 'quot':
                    return '"';
                case 'apos':
                    return "'";
                case 'nbsp':
                    return ' ';
                case '#039':
                    return "'";
                default:
                    return _;
            }
        });
    }
    // Throw (carrying the HTTP status) on a refused response so a block is
    // reported instead of being parsed into a false empty result.
    async fetchSite(url, init) {
        const res = await (0, fetch_1.fetchApi)(url, init);
        if (!res.ok) {
            throw Object.assign(new Error('Request failed: ' + res.status), {
                status: res.status,
            });
        }
        return res;
    }
    normalizePath(path) {
        return path
            .replace(/\/{2,}/g, '/')
            .replace(/^\/+|\/+$/g, '')
            .replace(/^novel\//, '');
    }
    async popularNovels(pageNo) {
        const url = pageNo > 1 ? this.site + '/?updates_page=' + pageNo : this.site;
        const res = await this.fetchSite(url);
        const body = await res.text();
        const loadedCheerio = (0, cheerio_1.load)(body);
        const novels = [];
        const seen = new Set();
        loadedCheerio('[data-latest-updates-content] a[href*="/series/"]').each((_, element) => {
            const href = loadedCheerio(element).attr('href') || '';
            const match = href.match(/\/series\/([^/]+)\/?/);
            if (!match)
                return;
            const slug = match[1];
            if (seen.has(slug))
                return;
            seen.add(slug);
            const card = loadedCheerio(element).closest('div[class*="rounded"]');
            const name = card.find('h3 a').first().text().trim() ||
                loadedCheerio(element).first().text().trim();
            const cover = card.find('img').first().attr('src') ||
                loadedCheerio(element).find('img').first().attr('src');
            if (name) {
                novels.push({ name, path: slug, cover });
            }
        });
        return novels;
    }
    async parseNovel(path) {
        var _a, _b;
        const novelPath = this.normalizePath(path);
        const res = await this.fetchSite(this.resolveUrl(novelPath));
        const body = await res.text();
        const loadedCheerio = (0, cheerio_1.load)(body);
        const novel = {
            path: novelPath,
            name: '',
        };
        novel.name = loadedCheerio('h1').first().text().trim();
        const cover = loadedCheerio('[x-data="coverModal()"] img').first().attr('src') ||
            loadedCheerio('h1').parent().parent().find('img').first().attr('src');
        novel.cover = cover;
        novel.author =
            loadedCheerio('a[href*="/author/"]').first().text().trim() || undefined;
        const genres = [];
        loadedCheerio('a[href*="/genre/"]').each((_, element) => {
            const genre = loadedCheerio(element).text().trim();
            if (genre)
                genres.push(genre);
        });
        if (genres.length) {
            novel.genres = genres.join(',');
        }
        const statusText = loadedCheerio('div[class*="rounded-full"]')
            .toArray()
            .map(element => loadedCheerio(element).text().trim().toLowerCase())
            .find(text => /ongoing|completed|hiatus|cancelled|dropped/.test(text));
        if (statusText) {
            if (statusText.includes('ongoing'))
                novel.status = novelStatus_1.NovelStatus.Ongoing;
            else if (statusText.includes('completed'))
                novel.status = novelStatus_1.NovelStatus.Completed;
            else if (statusText.includes('hiatus'))
                novel.status = novelStatus_1.NovelStatus.OnHiatus;
            else
                novel.status = novelStatus_1.NovelStatus.Unknown;
        }
        const summary = loadedCheerio('[x-ref="synopsis"] p')
            .toArray()
            .map(element => loadedCheerio(element).text().trim())
            .filter(text => text && !/^synopsis:?$/i.test(text))
            .join('\n');
        if (summary) {
            novel.summary = summary;
        }
        const seriesId = (_a = body.match(/seriesId:\s*(\d+)/)) === null || _a === void 0 ? void 0 : _a[1];
        const chapters = [];
        if (seriesId) {
            const chaptersRes = await this.fetchSite(this.site +
                '/api/chapters?series_id=' +
                seriesId +
                '&load_all=1&sort_order=asc', {
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
            const data = (await chaptersRes.json());
            const list = ((_b = data === null || data === void 0 ? void 0 : data.data) === null || _b === void 0 ? void 0 : _b.chapters) || (data === null || data === void 0 ? void 0 : data.chapters) || [];
            list.forEach(item => {
                if (!item.slug)
                    return;
                const order = Number(item.chapter_order);
                const title = this.decodeEntities([item.heading || item.name, item.subtitle]
                    .filter(part => part && part.trim())
                    .join(' - ') || item.slug);
                chapters.push({
                    name: item.is_premium ? '🔒 ' + title : title,
                    path: novelPath + '/' + item.slug,
                    releaseTime: item.created_at || undefined,
                    chapterNumber: order > 0 ? order : chapters.length + 1,
                });
            });
        }
        novel.chapters = chapters;
        return novel;
    }
    async parseChapter(chapterPath) {
        const res = await this.fetchSite(this.resolveUrl(chapterPath));
        const body = await res.text();
        const loadedCheerio = (0, cheerio_1.load)(body);
        const content = loadedCheerio('.chapter-content');
        content
            .find('script, style, ins, .ad-container, [data-lumina-ad-code]')
            .remove();
        let chapterText = '';
        content.find('p').each((_, element) => {
            const paragraph = loadedCheerio(element);
            if (paragraph.text().trim() || paragraph.find('img').length) {
                chapterText += '<p>' + (paragraph.html() || '').trim() + '</p>';
            }
        });
        return chapterText;
    }
    async searchNovels(searchTerm) {
        const res = await this.fetchSite(this.site + '/api/search?q=' + encodeURIComponent(searchTerm), {
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
            },
        });
        const data = (await res.json());
        const novels = [];
        ((data === null || data === void 0 ? void 0 : data.results) || []).forEach(item => {
            const match = (item.url || '').match(/\/series\/([^/]+)\/?/);
            if (item.title && match) {
                novels.push({
                    name: this.decodeEntities(item.title),
                    path: match[1],
                    cover: item.thumbnail,
                });
            }
        });
        return novels;
    }
}
exports.default = new Dragonholic();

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
