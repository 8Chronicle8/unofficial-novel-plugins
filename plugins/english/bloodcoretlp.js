// BloodcoreTL (LNReader and Nekori) 1.0.2: the official LNReader plugin "BloodcoreTL" 1.0.1
// (plugins/english/bloodcoretl.ts at commit d4c7d51d1bd7a03cafb10bf90bfa6265789f6bb3) with these changes:
//   - chapter text from div.reader-prose, the block the site renders it in now
//   - the description of the chapter page names that block
// Made by scripts/make_patched.js from scripts/patches/bloodcoretlp.js; edit those, not this file.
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
/** Every chapter lives at `/chapter/<slug>`. */
const CHAPTER_PATH = /^\/chapter\/[^/?#]+$/;
/**
 * BloodcoreTL (bloodcoretl.com) is a one-novel fan translation site built with
 * Next.js. It publishes a single series, "Infinite Bloodcore":
 *
 * - The home page is the novel page. It server-renders the title, author,
 *   synopsis and the full chapter list, split into "Book 1", "Book 2", ...
 *   sections, each chapter linking to `/chapter/<slug>`.
 * - A chapter page server-renders the translated text in a `div.reader-prose`
 *   below the chapter heading, followed by an optional "Show Notes" button.
 * - There is no browse listing beyond that novel and no site search, so the
 *   catalogue is the home page and search filters it by name.
 */
class BloodcoreTLPlugin {
    constructor() {
        this.id = 'bloodcoretlp';
        this.name = 'BloodcoreTL (LNReader and Nekori)';
        this.icon = 'src/en/bloodcoretlp/icon.png';
        this.site = 'https://bloodcoretl.com';
        this.version = '1.0.2';
        this.filters = undefined;
        this.resolveUrl = (path) => this.site + this.toPath(path);
    }
    async popularNovels(pageNo) {
        // The site hosts exactly one novel, so there is no second page.
        if (pageNo > 1) {
            return [];
        }
        return [await this.fetchNovelItem()];
    }
    async parseNovel(novelPath) {
        const path = this.toPath(novelPath);
        const $ = await this.loadPage(path);
        const chapters = this.novelChapters($);
        if (chapters.length === 0) {
            throw new Error(`BloodcoreTL: no chapters listed at ${path}`);
        }
        const novel = {
            path,
            name: this.novelName($),
            cover: this.novelCover($),
            chapters,
        };
        const author = this.novelAuthor($);
        if (author) {
            novel.author = author;
        }
        const summary = this.novelSummary($);
        if (summary) {
            novel.summary = summary;
        }
        return novel;
    }
    async parseChapter(chapterPath) {
        const path = this.toPath(chapterPath);
        const $ = await this.loadPage(path);
        const content = $('div.reader-prose').first();
        if (content.length === 0 || content.text().trim() === '') {
            throw new Error(`BloodcoreTL: no chapter text at ${path}`);
        }
        return content.html() || '';
    }
    async searchNovels(searchTerm, pageNo) {
        if (pageNo > 1) {
            return [];
        }
        const term = searchTerm.trim().toLowerCase();
        const novel = await this.fetchNovelItem();
        return novel.name.toLowerCase().indexOf(term) !== -1 ? [novel] : [];
    }
    async fetchNovelItem() {
        const $ = await this.loadPage('/');
        return {
            name: this.novelName($),
            path: '/',
            cover: this.novelCover($),
        };
    }
    novelName($) {
        return this.normalizeText($('h1').first().text());
    }
    /** The cover is served through `/_next/image?url=<encoded original>`. */
    novelCover($) {
        const src = $('img[alt="Cover Image"]').first().attr('src') || '';
        const original = src.match(/[?&]url=([^&]+)/);
        if (original) {
            return this.site + decodeURIComponent(original[1]);
        }
        return src ? this.site + this.toPath(src) : undefined;
    }
    /** Value of the "Author:" line next to the cover. */
    novelAuthor($) {
        let author = '';
        $('p').each((_, el) => {
            const label = this.normalizeText($(el).children('span').first().text());
            if (/^author:?$/i.test(label)) {
                author = this.normalizeText($(el).clone().children('span').remove().end().text());
                return false;
            }
        });
        return author;
    }
    /** Synopsis paragraphs under the "Synopsis" heading. */
    novelSummary($) {
        const heading = $('h3')
            .filter((_, el) => /^synopsis$/i.test(this.normalizeText($(el).text())))
            .first();
        const lines = [];
        heading
            .parent()
            .find('p')
            .each((_, el) => {
            const text = this.normalizeText($(el).text());
            if (text) {
                lines.push(text);
            }
        });
        return lines.join('\n');
    }
    /**
     * Chapter links in page order, labelled with the "Book N" heading they sit
     * under. The "Start Reading" button repeats the first link, so only anchors
     * wrapping the chapter title are used.
     */
    novelChapters($) {
        const chapters = [];
        const seen = {};
        let book = '';
        $('p.bg-gray-600, a[href^="/chapter/"]').each((_, el) => {
            const element = $(el);
            if (el.tagName === 'p') {
                book = this.normalizeText(element.text());
                return;
            }
            const path = this.toPath(element.attr('href') || '');
            const label = this.normalizeText(element.find('p').first().text());
            if (!CHAPTER_PATH.test(path) || !label || seen[path]) {
                return;
            }
            seen[path] = true;
            chapters.push({
                name: book ? `${book} - ${label}` : label,
                path,
                chapterNumber: chapters.length + 1,
            });
        });
        return chapters;
    }
    async loadPage(path) {
        const url = this.site + path;
        const res = await (0, fetch_1.fetchApi)(url);
        if (!res.ok) {
            // Carry the status so tooling can tell a refused/blocked request
            // (403/503) apart from a genuine parsing failure.
            throw Object.assign(new Error(`HTTP ${res.status} while fetching ${url}`), {
                status: res.status,
            });
        }
        return (0, cheerio_1.load)(await res.text());
    }
    /** Normalize a URL or href to a site-relative path without query or hash. */
    toPath(href) {
        const raw = href
            .trim()
            .replace(/^https?:\/\/(www\.)?bloodcoretl\.com/i, '');
        const path = raw.split(/[?#]/)[0];
        return path.charAt(0) === '/' ? path : '/' + path;
    }
    normalizeText(text) {
        return text.replace(/\s+/g, ' ').trim();
    }
}
exports.default = new BloodcoreTLPlugin();
