// Novelight (LNReader and Nekori) 1.0.0: the official LNReader plugin "Novelight" 1.1.6
// (plugins/english/novelight.ts at commit d4c7d51d1bd7a03cafb10bf90bfa6265789f6bb3) with these changes:
//   - the whole chapter list is one page
//   - parseNovel fetches every page of the list, four at a time, from the novel page it already has
//   - parsePage (LNReader calls it to reopen a saved novel with no stored chapters) gives the whole list
//   - a chapter belongs to no page
//   - the official per-page hiding (read once, at start-up) gives way to the setting read when the list is made
//   - the "Hide locked chapters" setting (scripts/private_common.js)
// Made by scripts/make_patched.js from scripts/patches/novelightp.js; edit those, not this file.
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
const novelStatus_1 = require("@libs/novelStatus");
const filterInputs_1 = require("@libs/filterInputs");
const dayjs_1 = require("dayjs");
const storage_1 = require("@libs/storage");
class Novelight {
    constructor() {
        this.id = 'novelightp';
        this.name = 'Novelight (LNReader and Nekori)';
        this.version = '1.0.0';
        this.icon = 'src/en/novelightp/icon.png';
        this.site = 'https://novelight.net/';
        this.hideLocked = storage_1.storage.get('hideLocked');
        this.pluginSettings = {
            hideLocked: {
                value: '',
                label: 'Hide locked chapters',
                type: 'Switch',
            },
        };
        this.filters = {
            sort: {
                label: 'Sort Results By',
                value: 'popularity',
                options: [
                    { label: 'Title (A>Z)', value: 'title' },
                    { label: 'Publication Date', value: '-time_created' },
                    { label: 'Update Date (Newest)', value: '-time_updated' },
                    { label: 'Year Release', value: '-year_of_release' },
                    { label: 'Popularity', value: 'popularity' },
                ],
                type: filterInputs_1.FilterTypes.Picker,
            },
            translation: {
                label: 'Translation Status',
                value: [],
                options: [
                    { label: 'Ongoing', value: 'ongoing' },
                    { label: 'Completed', value: 'completed' },
                    { label: 'Paused', value: 'paused' },
                    { label: 'Dropped', value: 'dropped' },
                    { label: 'None', value: 'none' },
                ],
                type: filterInputs_1.FilterTypes.CheckboxGroup,
            },
            status: {
                label: 'Status',
                value: [],
                options: [
                    { label: 'Releasing', value: 'releasing' },
                    { label: 'Completed', value: 'completed' },
                    { label: 'Cancelled', value: 'cancelled' },
                    { label: 'Not yet released', value: 'not+yet+released' },
                ],
                type: filterInputs_1.FilterTypes.CheckboxGroup,
            },
            novel_type: {
                label: 'Type',
                value: [],
                options: [
                    { label: 'Fan Fiction', value: '4' },
                    { label: 'Light Novel', value: '1' },
                    { label: 'Published Novel', value: '2' },
                    { label: 'Web Novel', value: '3' },
                ],
                type: filterInputs_1.FilterTypes.CheckboxGroup,
            },
            genres: {
                label: 'Genres',
                value: [],
                options: [
                    { label: 'Thriller', value: '1' },
                    { label: 'Supernatural', value: '2' },
                    { label: 'Sports', value: '3' },
                    { label: 'Slice of Life', value: '4' },
                    { label: 'Sci-Fi', value: '5' },
                    { label: 'Romance', value: '6' },
                    { label: 'Psychological', value: '7' },
                    { label: 'Mystery', value: '8' },
                    { label: 'Mecha', value: '9' },
                    { label: 'Horror', value: '10' },
                    { label: 'Fantasy', value: '11' },
                    { label: 'Ecchi', value: '12' },
                    { label: 'Drama', value: '13' },
                    { label: 'Comedy', value: '14' },
                    { label: 'Adventure', value: '15' },
                    { label: 'Action', value: '16' },
                    { label: 'Adult', value: '17' },
                    { label: 'Isekai', value: '18' },
                    { label: 'Wuxia', value: '19' },
                    { label: 'Shounen', value: '20' },
                    { label: 'Yuri', value: '21' },
                    { label: 'Shoujo', value: '22' },
                    { label: 'Shoujo Ai', value: '23' },
                    { label: 'Harem', value: '24' },
                    { label: 'Seinen', value: '25' },
                    { label: 'Tragedy', value: '26' },
                    { label: 'Mature', value: '27' },
                    { label: 'Martial Arts', value: '28' },
                    { label: 'Gender Bender', value: '29' },
                    { label: 'School Life', value: '30' },
                    { label: 'Xuanhuan', value: '31' },
                    { label: 'Yaoi', value: '32' },
                    { label: 'Historical', value: '33' },
                ],
                type: filterInputs_1.FilterTypes.CheckboxGroup,
            },
            country: {
                label: 'Country',
                value: [],
                options: [
                    { label: 'China', value: '1' },
                    { label: 'Japan', value: '2' },
                    { label: 'Korea', value: '3' },
                    { label: 'Other', value: '6' },
                ],
                type: filterInputs_1.FilterTypes.CheckboxGroup,
            },
        };
    }
    async popularNovels(pageNo, { showLatestNovels, filters, }) {
        let url = `${this.site}catalog/`;
        if (showLatestNovels) {
            url += `?ordering=-time_updated&page=${pageNo}`;
        }
        else if (filters) {
            const params = new URLSearchParams();
            for (const country of filters.country.value) {
                params.append('country', country);
            }
            for (const genre of filters.genres.value) {
                params.append('genre', genre);
            }
            for (const translation of filters.translation.value) {
                params.append('translation', translation);
            }
            for (const status of filters.status.value) {
                params.append('status', status);
            }
            for (const novel_type of filters.novel_type.value) {
                params.append('type', novel_type);
            }
            params.append('ordering', filters.sort.value);
            params.append('page', pageNo.toString());
            url += `?${params.toString()}`;
        }
        else {
            url += `?&ordering=popularity&page=${pageNo}`;
        }
        const body = await (0, fetch_1.fetchApi)(url).then(r => r.text());
        const loadedCheerio = (0, cheerio_1.load)(body);
        const novels = [];
        loadedCheerio('a.item').each((idx, ele) => {
            const novelName = loadedCheerio(ele).find('div.title').text().trim();
            const novelUrl = ele.attribs.href;
            const bareNovelCover = loadedCheerio(ele).find('img').attr('src');
            const novelCover = bareNovelCover
                ? this.site + bareNovelCover
                : undefined;
            if (!novelUrl)
                return;
            const novel = {
                name: novelName,
                cover: novelCover,
                path: novelUrl.replace('/', ''),
            };
            novels.push(novel);
        });
        return novels;
    }
    async parseNovel(novelPath) {
        const body = await (0, fetch_1.fetchApi)(this.site + novelPath).then(r => r.text());
        const loadedCheerio = (0, cheerio_1.load)(body);
        const novel = {
            path: novelPath,
            name: loadedCheerio('h1').text() || 'Untitled',
            cover: this.site + loadedCheerio('.poster > img').attr('src'),
            summary: loadedCheerio('section.text-info.section > p').text(),
            totalPages: 1,
            chapters: [],
        };
        const info = loadedCheerio('div.mini-info > .item').toArray();
        let status = '';
        let translation = '';
        for (const child of info) {
            const type = loadedCheerio(child).find('.sub-header').text().trim();
            if (type === 'Status') {
                status = loadedCheerio(child)
                    .find('div.info')
                    .text()
                    .trim()
                    .toLowerCase();
            }
            if (type === 'Translation') {
                translation = loadedCheerio(child)
                    .find('div.info')
                    .text()
                    .trim()
                    .toLowerCase();
            }
            if (type === 'Author') {
                novel.author = loadedCheerio(child).find('div.info').text().trim();
            }
            if (type === 'Genres') {
                novel.genres = loadedCheerio(child)
                    .find('div.info > a')
                    .map((i, el) => loadedCheerio(el).text())
                    .toArray()
                    .join(', ');
            }
        }
        if (status === 'cancelled')
            novel.status = novelStatus_1.NovelStatus.Cancelled;
        else if (status === 'releasing' || translation === 'ongoing')
            novel.status = novelStatus_1.NovelStatus.Ongoing;
        else if (status === 'completed' && translation === 'completed')
            novel.status = novelStatus_1.NovelStatus.Completed;
        const pageCount = Math.max(1, loadedCheerio('#select-pagination-chapter > option').length);
        const pages = [];
        for (let start = 1; start <= pageCount; start += 4) {
            const batch = [];
            for (let page = start; page < start + 4 && page <= pageCount; page++)
                batch.push(this.chapterPage(novelPath, body, String(page)));
            pages.push(...(await Promise.all(batch)));
        }
        novel.chapters = [].concat(...pages.map(page => page.chapters));
        return novel;
    }
    async parsePage(novelPath) {
        return { chapters: (await this.parseNovel(novelPath)).chapters };
    }
    async chapterPage(novelPath, rawBody, page) {
        var _a, _b, _c, _d, _e, _f;
        const csrftoken = (_a = rawBody === null || rawBody === void 0 ? void 0 : rawBody.match(/window\.CSRF_TOKEN = "([^"]+)"/)) === null || _a === void 0 ? void 0 : _a[1];
        const bookId = (_b = rawBody === null || rawBody === void 0 ? void 0 : rawBody.match(/const OBJECT_BY_COMMENT = ([0-9]+)/)) === null || _b === void 0 ? void 0 : _b[1];
        const totalPages = parseInt((_f = (_e = (_d = (_c = rawBody === null || rawBody === void 0 ? void 0 : rawBody.match(/<option value="([0-9]+)"/g)) === null || _c === void 0 ? void 0 : _c.at(-1)) === null || _d === void 0 ? void 0 : _d.match(/([0-9]+)/)) === null || _e === void 0 ? void 0 : _e[1]) !== null && _f !== void 0 ? _f : '1');
        const r = await (0, fetch_1.fetchApi)(`${this.site}book/ajax/chapter-pagination?csrfmiddlewaretoken=${csrftoken}&book_id=${bookId}&page=${totalPages - parseInt(page) + 1}`, {
            headers: {
                'Host': this.site.replace('https://', '').replace('/', ''),
                'Referer': this.site + novelPath,
                'X-Requested-With': 'XMLHttpRequest',
            },
        });
        let chaptersRaw;
        try {
            chaptersRaw = await r.json();
            chaptersRaw = chaptersRaw.html;
        }
        catch (error) {
            console.error('Error Parsing Response');
            console.error(error);
            throw new Error(error);
        }
        const chapter = [];
        (0, cheerio_1.load)('<html>' + chaptersRaw + '</html>')('a').each((idx, ele) => {
            const title = (0, cheerio_1.load)(ele)('.title').text().trim();
            const isLocked = !!(0, cheerio_1.load)(ele)('.cost').text().trim();
            let date;
            try {
                date = (0, dayjs_1.default)((0, cheerio_1.load)(ele)('.date').text().trim(), 'DD.MM.YYYY').toISOString();
            }
            catch (error) {
                // linter happy
            }
            const chapterName = isLocked ? '🔒 ' + title : title;
            let chapterUrl = ele.attribs.href;
            if (chapterUrl.charAt(0) == '/') {
                chapterUrl = chapterUrl.substring(1);
            }
            chapter.push({
                name: chapterName,
                path: chapterUrl,
                releaseTime: date,
            });
        });
        const chapters = chapter.reverse();
        return { chapters };
    }
    async parseChapter(chapterPath) {
        var _a, _b;
        if (chapterPath.charAt(0) == '/') {
            chapterPath = chapterPath.substring(1);
        }
        const rawBody = await (0, fetch_1.fetchApi)(this.site + chapterPath).then(r => {
            const res = r.text();
            return res;
        });
        const csrftoken = (_a = rawBody === null || rawBody === void 0 ? void 0 : rawBody.match(/window\.CSRF_TOKEN = "([^"]+)"/)) === null || _a === void 0 ? void 0 : _a[1];
        const chapterId = (_b = rawBody === null || rawBody === void 0 ? void 0 : rawBody.match(/const CHAPTER_ID = "([0-9]+)/)) === null || _b === void 0 ? void 0 : _b[1];
        let className;
        const body = await (0, fetch_1.fetchApi)(this.site + 'book/ajax/read-chapter/' + chapterId, {
            method: 'GET',
            headers: {
                Cookie: 'csrftoken=' + csrftoken,
                Referer: this.site + chapterPath,
                'X-Requested-With': 'XMLHttpRequest',
            },
        }).then(async (r) => {
            const res = await r.json();
            className = res.class;
            return res.content;
        });
        const $ = (0, cheerio_1.load)(body);
        $('script').remove();
        $(`.${className} > *:not(br)`).after('<br>');
        const chapterText = $('.' + className).html() || '';
        return chapterText.replace(/class="advertisment"/g, 'style="display:none;"');
    }
    async searchNovels(searchTerm) {
        const url = `${this.site}catalog/?search=${encodeURIComponent(searchTerm)}`;
        const body = await (0, fetch_1.fetchApi)(url).then(r => r.text());
        const loadedCheerio = (0, cheerio_1.load)(body);
        const novels = [];
        loadedCheerio('a.item').each((idx, ele) => {
            const novelName = loadedCheerio(ele).find('div.title').text().trim();
            const novelUrl = ele.attribs.href;
            const bareNovelCover = loadedCheerio(ele).find('img').attr('src');
            const novelCover = bareNovelCover
                ? this.site + bareNovelCover
                : undefined;
            if (!novelUrl)
                return;
            const novel = {
                name: novelName,
                cover: novelCover,
                path: novelUrl.replace('/', ''),
            };
            novels.push(novel);
        });
        return novels;
    }
}
exports.default = new Novelight();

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
