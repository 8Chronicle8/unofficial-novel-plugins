// Divine Dao Library (LNReader and Nekori) 1.0.2: the official LNReader template "fictioneer template"
// (plugins/multisrc/fictioneer/template.ts at commit d4c7d51d1bd7a03cafb10bf90bfa6265789f6bb3) with these changes:
//   - made for https://www.divinedaolibrary.com/ with the settings {"browsePage":"stories"}
// Made by scripts/make_patched.js from scripts/patches/divinedaolibraryp.js; edit those, not this file.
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
exports.FictioneerPlugin = void 0;
const cheerio_1 = require("cheerio");
const fetch_1 = require("@libs/fetch");
const novelStatus_1 = require("@libs/novelStatus");
const defaultSelectors = {
    browseCard: '#featured-list > li > div > div, #list-of-stories > li > div > div',
    searchCard: '#search-result-list > li > div > div',
    cardTitle: 'h3 > a',
    cardCover: 'a.cell-img:has(img)',
    novelTitle: 'h1.story__identity-title, h1.story__title',
    novelAuthor: 'div.story__identity-meta, .story__author, .chapter__author',
    novelCover: 'figure.story__thumbnail > a',
    novelSummary: 'section.story__summary',
};
class FictioneerPlugin {
    constructor(metadata) {
        var _a, _b;
        this.filters = undefined;
        this.resolveUrl = (path) => {
            const [pathname, query] = path.split('?');
            const cleanPath = pathname ? pathname.replace(/^\/+|\/+$/g, '') + '/' : '';
            return (this.site.replace(/\/+$/, '') +
                '/' +
                cleanPath +
                (query ? '?' + query : ''));
        };
        this.id = 'divinedaolibraryp';
        this.name = 'Divine Dao Library (LNReader and Nekori)';
        this.icon = 'src/en/divinedaolibraryp/icon.png';
        this.site = metadata.sourceSite;
        const versionIncrements = ((_a = metadata.options) === null || _a === void 0 ? void 0 : _a.versionIncrements) || 0;
        this.version = '1.0.2';
        this.options = metadata.options;
        this.selectors = { ...defaultSelectors, ...(_b = metadata.options) === null || _b === void 0 ? void 0 : _b.selectors };
    }
    toPath(url) {
        const path = url.startsWith(this.site)
            ? url.slice(this.site.length)
            : new URL(url, this.site).pathname;
        const clean = path.replace(/^\/+|\/+$/g, '');
        return this.options.trimTrailingSlash ? clean : clean + '/';
    }
    parseNovels(loadedCheerio, selector) {
        return loadedCheerio(selector)
            .map((i, el) => {
            const element = loadedCheerio(el);
            const title = element.find(this.selectors.cardTitle);
            const novelName = title.text().trim();
            const cover = element.find(this.selectors.cardCover);
            const novelCover = cover.attr('data-src') || cover.attr('src') || cover.attr('href');
            const novelUrl = title.attr('href');
            if (!novelUrl)
                return;
            return {
                name: novelName,
                cover: novelCover,
                path: this.toPath(novelUrl),
            };
        })
            .toArray();
    }
    async popularNovels(pageNo, { showLatestNovels }) {
        if (showLatestNovels) {
            // Latest updates come from a search results page, so use searchCard.
            const req = await (0, fetch_1.fetchApi)(this.resolveUrl(`${pageNo === 1 ? '' : 'page/' + pageNo + '/'}?s=&post_type=fcn_story&orderby=modified&order=desc`));
            const body = await req.text();
            const loadedCheerio = (0, cheerio_1.load)(body);
            return this.parseNovels(loadedCheerio, this.selectors.searchCard);
        }
        const req = await (0, fetch_1.fetchApi)(this.resolveUrl(`${this.options.browsePage}/${pageNo === 1 ? '' : 'page/' + pageNo + '/'}`));
        const body = await req.text();
        const loadedCheerio = (0, cheerio_1.load)(body);
        return this.parseNovels(loadedCheerio, this.selectors.browseCard);
    }
    async parseNovel(novelPath) {
        var _a;
        const req = await (0, fetch_1.fetchApi)(this.resolveUrl(novelPath));
        const body = await req.text();
        const loadedCheerio = (0, cheerio_1.load)(body);
        const novel = {
            path: novelPath,
            name: loadedCheerio(this.selectors.novelTitle).first().text().trim(),
        };
        const author = loadedCheerio(this.selectors.novelAuthor)
            .first()
            .text()
            .trim();
        if ((_a = this.options.selectors) === null || _a === void 0 ? void 0 : _a.novelAuthor) {
            novel.author = author;
        }
        else if (author) {
            novel.author = author
                .split('|')[0]
                .replace(/author:\s*/i, '')
                .replace(/by\s+/i, '')
                .trim();
        }
        const cover = loadedCheerio(this.selectors.novelCover);
        novel.cover =
            cover.attr('data-src') || cover.attr('src') || cover.attr('href');
        novel.genres = loadedCheerio('div.tag-group > a, section.tag-group > a')
            .map((i, el) => loadedCheerio(el).text().trim())
            .toArray()
            .join(',');
        const summary = loadedCheerio(this.selectors.novelSummary);
        summary.find('.related-stories-block, section.small-card-block').remove();
        summary.find('p').after('\n\n');
        summary.find('br').after('\n');
        novel.summary = summary
            .text()
            .trim()
            .replace(/\n{3,}/g, '\n\n');
        novel.chapters = loadedCheerio('li.chapter-group__list-item._publish')
            .filter((i, el) => !el.attribs['class'].includes('_password'))
            .filter((i, el) => !(loadedCheerio(el).find('i').first().attr('class') || '').includes('fa-lock'))
            .map((i, el) => {
            const link = loadedCheerio(el).find('a').first();
            const chapterName = link.text().trim();
            const chapterUrl = link.attr('href');
            if (!chapterUrl)
                return;
            const chapter = {
                name: chapterName,
                path: this.toPath(chapterUrl),
            };
            // Chapter number regex supporting acronyms (e.g. "GRMFBS CH315", "Chapter 1")
            const chapterNumber = chapterName.match(/(?:^|\b)(?:cap[íi]tulo|chapter|ch\.?|ep\.?|episode)\s*(\d+(?:\.\d+)?)/i);
            if (chapterNumber)
                chapter.chapterNumber = Number(chapterNumber[1]);
            // Release time extraction from Fictioneer <time> tag
            const timeEl = loadedCheerio(el)
                .find('time.chapter-group__list-item-date, time')
                .first();
            const rawTime = timeEl.attr('datetime');
            if (rawTime) {
                const timestamp = Number(rawTime);
                if (!isNaN(timestamp) && timestamp > 0) {
                    const dateMs = timestamp < 1e11 ? timestamp * 1000 : timestamp;
                    chapter.releaseTime = new Date(dateMs).toISOString();
                }
                else {
                    const parsed = new Date(rawTime);
                    if (!isNaN(parsed.getTime())) {
                        chapter.releaseTime = parsed.toISOString();
                    }
                }
            }
            return chapter;
        })
            .toArray();
        // The status class ("_" + lowercase Fictioneer status) is
        // language-independent; the English text is a fallback.
        const statusElement = loadedCheerio('span.story__status');
        const status = statusElement.text().trim().toLowerCase();
        if (statusElement.hasClass('_ongoing') || status === 'ongoing')
            novel.status = novelStatus_1.NovelStatus.Ongoing;
        else if (statusElement.hasClass('_completed') ||
            statusElement.hasClass('_oneshot') ||
            status === 'completed' ||
            status === 'complete')
            novel.status = novelStatus_1.NovelStatus.Completed;
        else if (statusElement.hasClass('_canceled') ||
            status === 'canceled' ||
            status === 'cancelled')
            novel.status = novelStatus_1.NovelStatus.Cancelled;
        else if (statusElement.hasClass('_hiatus') || status === 'hiatus')
            novel.status = novelStatus_1.NovelStatus.OnHiatus;
        return novel;
    }
    async parseChapter(chapterPath) {
        const req = await (0, fetch_1.fetchApi)(this.resolveUrl(chapterPath));
        const body = await req.text();
        const loadedCheerio = (0, cheerio_1.load)(body);
        // chapterTransformJs HERE
        const chapterSection = loadedCheerio('section#chapter-content, .chapter__content');
        chapterSection
            .find('script, style, iframe, .chapter__actions, .chapter__support, .chapter__footer, .chapter-index, .fictioneer-comments, .comment-section')
            .remove();
        return chapterSection.find('> div').html() || chapterSection.html() || '';
    }
    async searchNovels(searchTerm, pageNo) {
        const req = await (0, fetch_1.fetchApi)(this.resolveUrl(`${pageNo === 1 ? '' : 'page/' + pageNo + '/'}?s=${encodeURIComponent(searchTerm)}&post_type=fcn_story`));
        const body = await req.text();
        const loadedCheerio = (0, cheerio_1.load)(body);
        return this.parseNovels(loadedCheerio, this.selectors.searchCard);
    }
}
exports.FictioneerPlugin = FictioneerPlugin;
const plugin = new FictioneerPlugin({"id":"divinedaolibraryp","sourceSite":"https://www.divinedaolibrary.com/","sourceName":"Divine Dao Library (LNReader and Nekori)","options":{"browsePage":"stories"}});
exports.default = plugin;
