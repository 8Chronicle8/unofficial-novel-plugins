// Royal Road (LNReader and Nekori) 1.0.2: the official LNReader plugin "Royal Road" 2.3.4
// (plugins/english/royalroad.ts at commit d4c7d51d1bd7a03cafb10bf90bfa6265789f6bb3) with these changes:
//   - parseNovel gives totalPages 1 (the whole list is one page, which is what parsePage("1") returns), unless the "volume view" setting gives chapters volume titles as pages: LNReader then lists pages by those titles, and Nekori refuses a page that is not a number either way
// Made by scripts/make_patched.js from scripts/patches/royalroadp.js; edit those, not this file.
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
const htmlparser2_1 = require("htmlparser2");
const fetch_1 = require("@libs/fetch");
const filterInputs_1 = require("@libs/filterInputs");
const novelStatus_1 = require("@libs/novelStatus");
const isAbsoluteUrl_1 = require("@libs/isAbsoluteUrl");
const storage_1 = require("@libs/storage");
class RoyalRoad {
    constructor() {
        this.id = 'royalroadp';
        this.name = 'Royal Road (LNReader and Nekori)';
        this.version = '1.0.2';
        this.icon = 'src/en/royalroadp/icon.png';
        this.site = 'https://www.royalroad.com/';
        this.enableVol = storage_1.storage.get('enableVol');
        this.pluginSettings = {
            enableVol: {
                value: '',
                label: 'Enable Pagination / Volume view (not recommended)',
                type: 'Switch',
            },
        };
        this.filters = {
            'keyword': {
                'type': filterInputs_1.FilterTypes.TextInput,
                'label': 'Keyword (title or description)',
                'value': '',
            },
            'author': {
                'type': filterInputs_1.FilterTypes.TextInput,
                'label': 'Author',
                'value': '',
            },
            'genres': {
                'type': filterInputs_1.FilterTypes.ExcludableCheckboxGroup,
                'label': 'Genres',
                'value': {
                    'include': [],
                    'exclude': [],
                },
                'options': [
                    {
                        'label': 'Action',
                        'value': 'action',
                    },
                    {
                        'label': 'Adventure',
                        'value': 'adventure',
                    },
                    {
                        'label': 'Comedy',
                        'value': 'comedy',
                    },
                    {
                        'label': 'Contemporary',
                        'value': 'contemporary',
                    },
                    {
                        'label': 'Drama',
                        'value': 'drama',
                    },
                    {
                        'label': 'Fantasy',
                        'value': 'fantasy',
                    },
                    {
                        'label': 'Historical',
                        'value': 'historical',
                    },
                    {
                        'label': 'Horror',
                        'value': 'horror',
                    },
                    {
                        'label': 'Mystery',
                        'value': 'mystery',
                    },
                    {
                        'label': 'Psychological',
                        'value': 'psychological',
                    },
                    {
                        'label': 'Romance',
                        'value': 'romance',
                    },
                    {
                        'label': 'Satire',
                        'value': 'satire',
                    },
                    {
                        'label': 'Sci-fi',
                        'value': 'sci_fi',
                    },
                    {
                        'label': 'Short Story',
                        'value': 'one_shot',
                    },
                    {
                        'label': 'Tragedy',
                        'value': 'tragedy',
                    },
                ],
            },
            'tags': {
                'type': filterInputs_1.FilterTypes.ExcludableCheckboxGroup,
                'label': 'Tags',
                'value': {
                    'include': [],
                    'exclude': [],
                },
                'options': [
                    {
                        'label': 'Anti-Hero Lead',
                        'value': 'anti-hero_lead',
                    },
                    {
                        'label': 'Artificial Intelligence',
                        'value': 'artificial_intelligence',
                    },
                    {
                        'label': 'Attractive Lead',
                        'value': 'attractive_lead',
                    },
                    {
                        'label': 'Cyberpunk',
                        'value': 'cyberpunk',
                    },
                    {
                        'label': 'Dungeon',
                        'value': 'dungeon',
                    },
                    {
                        'label': 'Dystopia',
                        'value': 'dystopia',
                    },
                    {
                        'label': 'Female Lead',
                        'value': 'female_lead',
                    },
                    {
                        'label': 'First Contact',
                        'value': 'first_contact',
                    },
                    {
                        'label': 'GameLit',
                        'value': 'gamelit',
                    },
                    {
                        'label': 'Gender Bender',
                        'value': 'gender_bender',
                    },
                    {
                        'label': 'Genetically Engineered',
                        'value': 'genetically_engineered ',
                    },
                    {
                        'label': 'Grimdark',
                        'value': 'grimdark',
                    },
                    {
                        'label': 'Hard Sci-fi',
                        'value': 'hard_sci-fi',
                    },
                    {
                        'label': 'Harem',
                        'value': 'harem',
                    },
                    {
                        'label': 'High Fantasy',
                        'value': 'high_fantasy',
                    },
                    {
                        'label': 'LitRPG',
                        'value': 'litrpg',
                    },
                    {
                        'label': 'Low Fantasy',
                        'value': 'low_fantasy',
                    },
                    {
                        'label': 'Magic',
                        'value': 'magic',
                    },
                    {
                        'label': 'Male Lead',
                        'value': 'male_lead',
                    },
                    {
                        'label': 'Martial Arts',
                        'value': 'martial_arts',
                    },
                    {
                        'label': 'Multiple Lead Characters',
                        'value': 'multiple_lead',
                    },
                    {
                        'label': 'Mythos',
                        'value': 'mythos',
                    },
                    {
                        'label': 'Non-Human Lead',
                        'value': 'non-human_lead',
                    },
                    {
                        'label': 'Portal Fantasy / Isekai',
                        'value': 'summoned_hero',
                    },
                    {
                        'label': 'Post Apocalyptic',
                        'value': 'post_apocalyptic',
                    },
                    {
                        'label': 'Progression',
                        'value': 'progression',
                    },
                    {
                        'label': 'Reader Interactive',
                        'value': 'reader_interactive',
                    },
                    {
                        'label': 'Reincarnation',
                        'value': 'reincarnation',
                    },
                    {
                        'label': 'Ruling Class',
                        'value': 'ruling_class',
                    },
                    {
                        'label': 'School Life',
                        'value': 'school_life',
                    },
                    {
                        'label': 'Secret Identity',
                        'value': 'secret_identity',
                    },
                    {
                        'label': 'Slice of Life',
                        'value': 'slice_of_life',
                    },
                    {
                        'label': 'Soft Sci-fi',
                        'value': 'soft_sci-fi',
                    },
                    {
                        'label': 'Space Opera',
                        'value': 'space_opera',
                    },
                    {
                        'label': 'Sports',
                        'value': 'sports',
                    },
                    {
                        'label': 'Steampunk',
                        'value': 'steampunk',
                    },
                    {
                        'label': 'Strategy',
                        'value': 'strategy',
                    },
                    {
                        'label': 'Strong Lead',
                        'value': 'strong_lead',
                    },
                    {
                        'label': 'Super Heroes',
                        'value': 'super_heroes',
                    },
                    {
                        'label': 'Supernatural',
                        'value': 'supernatural',
                    },
                    {
                        'label': 'Technologically Engineered',
                        'value': 'technologically_engineered',
                    },
                    {
                        'label': 'Time Loop',
                        'value': 'loop',
                    },
                    {
                        'label': 'Time Travel',
                        'value': 'time_travel',
                    },
                    {
                        'label': 'Urban Fantasy',
                        'value': 'urban_fantasy',
                    },
                    {
                        'label': 'Villainous Lead',
                        'value': 'villainous_lead',
                    },
                    {
                        'label': 'Virtual Reality',
                        'value': 'virtual_reality',
                    },
                    {
                        'label': 'War and Military',
                        'value': 'war_and_military',
                    },
                    {
                        'label': 'Wuxia',
                        'value': 'wuxia',
                    },
                    {
                        'label': 'Xianxia',
                        'value': 'xianxia',
                    },
                ],
            },
            'content_warnings': {
                'type': filterInputs_1.FilterTypes.ExcludableCheckboxGroup,
                'label': 'Content Warnings',
                'value': {
                    'include': [],
                    'exclude': [],
                },
                'options': [
                    {
                        'label': 'Profanity',
                        'value': 'profanity',
                    },
                    {
                        'label': 'Sexual Content',
                        'value': 'sexuality',
                    },
                    {
                        'label': 'Graphic Violence',
                        'value': 'graphic_violence',
                    },
                    {
                        'label': 'Sensitive Content',
                        'value': 'sensitive',
                    },
                    {
                        'label': 'AI-Assisted Content',
                        'value': 'ai_assisted',
                    },
                    {
                        'label': 'AI-Generated Content',
                        'value': 'ai_generated',
                    },
                ],
            },
            'minPages': {
                'type': filterInputs_1.FilterTypes.TextInput,
                'label': 'Min Pages',
                'value': '0',
            },
            'maxPages': {
                'type': filterInputs_1.FilterTypes.TextInput,
                'label': 'Max Pages',
                'value': '20000',
            },
            'minRating': {
                'type': filterInputs_1.FilterTypes.TextInput,
                'label': 'Min Rating (0.0 - 5.0)',
                'value': '0.0',
            },
            'maxRating': {
                'type': filterInputs_1.FilterTypes.TextInput,
                'label': 'Max Rating (0.0 - 5.0)',
                'value': '5.0',
            },
            'status': {
                'type': filterInputs_1.FilterTypes.Picker,
                'label': 'Status',
                'value': 'ALL',
                'options': [
                    {
                        'label': 'All',
                        'value': 'ALL',
                    },
                    {
                        'label': 'Completed',
                        'value': 'COMPLETED',
                    },
                    {
                        'label': 'Dropped',
                        'value': 'DROPPED',
                    },
                    {
                        'label': 'Ongoing',
                        'value': 'ONGOING',
                    },
                    {
                        'label': 'Hiatus',
                        'value': 'HIATUS',
                    },
                    {
                        'label': 'Stub',
                        'value': 'STUB',
                    },
                ],
            },
            'orderBy': {
                'type': filterInputs_1.FilterTypes.Picker,
                'label': 'Order by',
                'value': 'relevance',
                'options': [
                    {
                        'label': 'Relevance',
                        'value': 'relevance',
                    },
                    {
                        'label': 'Popularity',
                        'value': 'popularity',
                    },
                    {
                        'label': 'Average Rating',
                        'value': 'rating',
                    },
                    {
                        'label': 'Last Update',
                        'value': 'last_update',
                    },
                    {
                        'label': 'Release Date',
                        'value': 'release_date',
                    },
                    {
                        'label': 'Followers',
                        'value': 'followers',
                    },
                    {
                        'label': 'Number of Pages',
                        'value': 'length',
                    },
                    {
                        'label': 'Views',
                        'value': 'views',
                    },
                    {
                        'label': 'Title',
                        'value': 'title',
                    },
                    {
                        'label': 'Author',
                        'value': 'author',
                    },
                ],
            },
            'dir': {
                'type': filterInputs_1.FilterTypes.Picker,
                'label': 'Direction',
                'value': 'desc',
                'options': [
                    {
                        'label': 'Ascending',
                        'value': 'asc',
                    },
                    {
                        'label': 'Descending',
                        'value': 'desc',
                    },
                ],
            },
            'type': {
                'type': filterInputs_1.FilterTypes.Picker,
                'label': 'Type',
                'value': 'ALL',
                'options': [
                    {
                        'label': 'All',
                        'value': 'ALL',
                    },
                    {
                        'label': 'Fan Fiction',
                        'value': 'fanfiction',
                    },
                    {
                        'label': 'Original',
                        'value': 'original',
                    },
                ],
            },
        };
    }
    // Royal Road puts an Anubis proof-of-work check in front of its pages. Until
    // the client has the Anubis cookie, every page is the check page (HTTP 200).
    // Pass the check the same way a browser does. The app keeps the cookie for
    // later requests, until the IP address changes or the cookie expires.
    async fetchHtml(url) {
        // Let a check that is in progress finish, so this request uses its cookie.
        if (anubisCheck)
            await anubisCheck.catch(() => '');
        const html = await fetchPageHtml(url);
        const challenge = readAnubisChallenge(html);
        if (!challenge)
            return html;
        let page;
        if (anubisCheck) {
            await anubisCheck;
            page = await fetchPageHtml(url);
        }
        else {
            anubisCheck = passAnubisChallenge(html, challenge, url);
            try {
                page = await anubisCheck;
            }
            finally {
                anubisCheck = undefined;
            }
        }
        if (readAnubisChallenge(page))
            throw new Error(BOT_CHECK_ERROR);
        return page;
    }
    parseNovels(html) {
        const baseUrl = this.site;
        const novels = [];
        let tempNovel = {};
        let state = ParsingState.Idle;
        const parser = new htmlparser2_1.Parser({
            onopentag(name, attribs) {
                var _a;
                if ((_a = attribs['class']) === null || _a === void 0 ? void 0 : _a.includes('fiction-list-item')) {
                    state = ParsingState.Novel;
                }
                if (state !== ParsingState.Novel)
                    return;
                switch (name) {
                    case 'a':
                        if (attribs['href']) {
                            tempNovel.path = attribs['href'].split('/').slice(1, 3).join('/');
                        }
                        break;
                    case 'img':
                        if (attribs['src']) {
                            tempNovel.name = attribs['alt'] || '';
                            tempNovel.cover = !(0, isAbsoluteUrl_1.isUrlAbsolute)(attribs['src'])
                                ? baseUrl + attribs['src'].slice(1)
                                : attribs['src'];
                        }
                        break;
                }
            },
            onclosetag(name) {
                if (name === 'figure') {
                    if (tempNovel.path && tempNovel.name) {
                        novels.push(tempNovel);
                        tempNovel = {};
                    }
                    state = ParsingState.Idle;
                }
            },
        });
        parser.write(html);
        parser.end();
        return novels;
    }
    async popularNovels(page, { filters, showLatestNovels, }) {
        const params = new URLSearchParams({
            page: page.toString(),
        });
        if (showLatestNovels) {
            params.append('orderBy', 'last_update');
        }
        if (!filters)
            filters = this.filters || {};
        for (const key in filters) {
            if (filters[key].value === '')
                continue;
            if (key === 'genres' || key === 'tags' || key === 'content_warnings') {
                if (filters[key].value.include) {
                    for (const include of filters[key].value.include) {
                        params.append('tagsAdd', include);
                    }
                }
                if (filters[key].value.exclude) {
                    for (const exclude of filters[key].value.exclude) {
                        params.append('tagsRemove', exclude);
                    }
                }
            }
            else {
                params.append(key, String(filters[key].value));
            }
        }
        const link = `${this.site}fictions/search?${params.toString()}`;
        const body = await this.fetchHtml(link);
        return this.parseNovels(body);
    }
    async parseNovel(novelPath) {
        const html = await this.fetchHtml(this.site + novelPath);
        const novel = {
            path: novelPath,
        };
        const baseUrl = this.site;
        const parseChapters = (scriptContent) => this.parseChapters(scriptContent);
        let state = ParsingState.Idle;
        let statusText = '';
        let statusSpanCounter = 0;
        const nameParts = [];
        const summaryParts = [];
        const scriptContentParts = [];
        const genreArray = [];
        const parser = new htmlparser2_1.Parser({
            onopentag(name, attribs) {
                var _a, _b, _c, _d;
                switch (name) {
                    case 'h1':
                        state = ParsingState.InTitle;
                        break;
                    case 'a':
                        if (((_a = attribs['href']) === null || _a === void 0 ? void 0 : _a.startsWith('/profile/')) && !novel.author) {
                            state = ParsingState.InAuthor;
                        }
                        else if (state === ParsingState.InTags) {
                            state = ParsingState.InTagLink;
                        }
                        break;
                    case 'div':
                        if (attribs['class'] === 'description') {
                            state = ParsingState.InDescription;
                        }
                        break;
                    case 'hr':
                        if (state === ParsingState.InDescription) {
                            summaryParts.push('\n\n---\n\n');
                        }
                        break;
                    case 'br':
                        if (state === ParsingState.InDescription) {
                            summaryParts.push('\n\n');
                        }
                        break;
                    case 'span':
                        if ((_b = attribs['class']) === null || _b === void 0 ? void 0 : _b.includes('tags')) {
                            state = ParsingState.InTags;
                        }
                        else if ((_c = attribs['class']) === null || _c === void 0 ? void 0 : _c.includes('label-sm')) {
                            statusSpanCounter++;
                            if (statusSpanCounter === 2) {
                                state = ParsingState.InStatusSpan;
                                statusText = '';
                            }
                        }
                        break;
                    case 'img':
                        if ((_d = attribs['class']) === null || _d === void 0 ? void 0 : _d.includes('thumbnail')) {
                            novel.cover = attribs['src'];
                            if (novel.cover && !(0, isAbsoluteUrl_1.isUrlAbsolute)(novel.cover)) {
                                novel.cover = baseUrl + novel.cover.slice(1);
                            }
                        }
                        break;
                    case 'script':
                        state = ParsingState.InScript;
                        break;
                }
            },
            ontext(text) {
                const trimmedText = text.trim();
                if (!trimmedText && state !== ParsingState.InScript)
                    return;
                switch (state) {
                    case ParsingState.InTitle:
                        nameParts.push(text);
                        break;
                    case ParsingState.InAuthor:
                        novel.author = trimmedText;
                        break;
                    case ParsingState.InDescription:
                        summaryParts.push(text);
                        break;
                    case ParsingState.InStatusSpan:
                        statusText = trimmedText;
                        break;
                    case ParsingState.InTagLink:
                        genreArray.push(trimmedText);
                        break;
                    case ParsingState.InScript:
                        scriptContentParts.push(text);
                        break;
                }
            },
            onclosetag(name) {
                switch (name) {
                    case 'h1':
                        if (state === ParsingState.InTitle) {
                            novel.name = nameParts.join('').trim();
                            state = ParsingState.Idle;
                        }
                        break;
                    case 'a':
                        if (state === ParsingState.InTagLink) {
                            state = ParsingState.InTags;
                        }
                        else if (state === ParsingState.InAuthor) {
                            state = ParsingState.Idle;
                        }
                        break;
                    case 'p':
                        if (state === ParsingState.InDescription) {
                            summaryParts.push('\n\n');
                        }
                        break;
                    case 'div':
                        if (state === ParsingState.InDescription) {
                            novel.summary = summaryParts
                                .join('')
                                .replace(/&nbsp;/g, ' ')
                                .replace(/\n{3,}/g, '\n\n')
                                .trim();
                            summaryParts.length = 0;
                            state = ParsingState.Idle;
                        }
                        break;
                    case 'span':
                        if (state === ParsingState.InTags) {
                            novel.genres = genreArray.join(', ');
                            state = ParsingState.Idle;
                        }
                        else if (state === ParsingState.InStatusSpan) {
                            state = ParsingState.Idle;
                        }
                        break;
                    case 'script':
                        if (state === ParsingState.InScript) {
                            state = ParsingState.Idle;
                        }
                        break;
                }
            },
            onend() {
                switch (statusText) {
                    case 'ONGOING':
                        novel.status = novelStatus_1.NovelStatus.Ongoing;
                        break;
                    case 'HIATUS':
                        novel.status = novelStatus_1.NovelStatus.OnHiatus;
                        break;
                    case 'COMPLETED':
                        novel.status = novelStatus_1.NovelStatus.Completed;
                        break;
                    default:
                        novel.status = novelStatus_1.NovelStatus.Unknown;
                }
                novel.chapters = parseChapters(scriptContentParts.join(''));
                if (!novel.chapters.some(chapter => chapter.page)) {
                    novel.totalPages = 1;
                }
            },
        });
        parser.write(html);
        parser.end();
        return novel;
    }
    parseChapters(scriptContent) {
        const chapterMatch = scriptContent.match(/window\.chapters\s*=\s*(\[.*?\]);/);
        const volumeMatch = scriptContent.match(/window\.volumes\s*=\s*(\[.*?\]);/);
        const chapterJson = (chapterMatch === null || chapterMatch === void 0 ? void 0 : chapterMatch[1])
            ? JSON.parse(chapterMatch[1])
            : [];
        const volumeJson = (volumeMatch === null || volumeMatch === void 0 ? void 0 : volumeMatch[1]) && this.enableVol ? JSON.parse(volumeMatch[1]) : [];
        return chapterJson.map((chapter) => {
            const matchingVolume = volumeJson.find((volume) => volume.id === chapter.volumeId);
            return {
                name: chapter.title,
                path: (() => {
                    const parts = chapter.url.split('/');
                    return `${parts[1]}/${parts[2]}/${parts[4]}/${parts[5]}`;
                })(),
                releaseTime: chapter.date,
                chapterNumber: chapter === null || chapter === void 0 ? void 0 : chapter.order,
                page: matchingVolume === null || matchingVolume === void 0 ? void 0 : matchingVolume.title,
            };
        });
    }
    // LNReader asks for a page when it has no stored chapters for it, e.g. a novel
    // that was saved without its chapter list. Every chapter is on the fiction page.
    async parsePage(novelPath, page) {
        const chapters = this.parseChapters(await this.fetchHtml(this.site + novelPath));
        // Page "1" is asked for when the app has no stored pages at all, so give it
        // the whole list; any other page is a volume title.
        return {
            chapters: page === '1'
                ? chapters
                : chapters.filter(chapter => chapter.page === page),
        };
    }
    async parseChapter(chapterPath) {
        var _a;
        const html = await this.fetchHtml(this.site + chapterPath);
        let state = ParsingState.Idle;
        let stateDepth = 0;
        let depth = 0;
        const chapterHtmlParts = [];
        const notesHtmlParts = [];
        const beforeNotesParts = [];
        const afterNotesParts = [];
        let isBeforeChapter = true;
        const match = html.match(/<style>\n\s+.(.+?){[^{]+?display: none;/);
        const hiddenClass = (_a = match === null || match === void 0 ? void 0 : match[1]) === null || _a === void 0 ? void 0 : _a.trim();
        let stateBeforeHidden = null;
        const escapeRegex = /[&<>"']/g;
        const escapeMap = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;',
        };
        const escapeHtml = (text) => escapeRegex.test(text)
            ? ((escapeRegex.lastIndex = 0),
                text.replace(escapeRegex, char => escapeMap[char]))
            : text;
        const parser = new htmlparser2_1.Parser({
            onopentag(name, attribs) {
                depth++;
                const classes = attribs['class'] || '';
                if (state !== ParsingState.InHidden &&
                    hiddenClass &&
                    classes.includes(hiddenClass)) {
                    stateBeforeHidden = { state: state, depth: stateDepth };
                    state = ParsingState.InHidden;
                    stateDepth = depth;
                    return;
                }
                switch (state) {
                    case ParsingState.Idle:
                        if (classes.includes('chapter-content')) {
                            state = ParsingState.InChapter;
                            stateDepth = depth;
                            isBeforeChapter = false;
                        }
                        else if (classes.includes('author-note-portlet')) {
                            state = ParsingState.InNote;
                            stateDepth = depth;
                        }
                        break;
                    case ParsingState.InHidden:
                        return;
                }
                if (state === ParsingState.InChapter || state === ParsingState.InNote) {
                    let tag = `<${name}`;
                    for (const attr in attribs) {
                        const value = attribs[attr].replace(/"/g, '&quot;');
                        tag += ` ${attr}="${value}"`;
                    }
                    tag += '>';
                    if (state === ParsingState.InChapter) {
                        chapterHtmlParts.push(tag);
                    }
                    else {
                        notesHtmlParts.push(tag);
                    }
                }
            },
            ontext(text) {
                switch (state) {
                    case ParsingState.InChapter:
                        chapterHtmlParts.push(escapeHtml(text));
                        break;
                    case ParsingState.InNote:
                        notesHtmlParts.push(escapeHtml(text));
                        break;
                }
            },
            onclosetag(name) {
                if (depth === stateDepth) {
                    switch (state) {
                        case ParsingState.InHidden:
                            if (!stateBeforeHidden) {
                                state = ParsingState.Idle; // Attempt recovery
                                stateDepth = 0;
                            }
                            else {
                                state = stateBeforeHidden.state;
                                stateDepth = stateBeforeHidden.depth;
                                stateBeforeHidden = null;
                            }
                            depth--;
                            return;
                        case ParsingState.InChapter:
                            chapterHtmlParts.push(`</div>`);
                            state = ParsingState.Idle;
                            stateDepth = 0;
                            depth--;
                            return;
                        case ParsingState.InNote:
                            {
                                const noteClass = `author-note-${isBeforeChapter ? 'before' : 'after'}`;
                                const notesHtml = notesHtmlParts.join('').trim();
                                const fullNote = `<div class="${noteClass}">${notesHtml}</div>`;
                                if (isBeforeChapter) {
                                    beforeNotesParts.push(fullNote);
                                }
                                else {
                                    afterNotesParts.push(fullNote);
                                }
                                notesHtmlParts.length = 0;
                                state = ParsingState.Idle;
                                stateDepth = 0;
                                depth--;
                            }
                            return;
                    }
                }
                else if (state === ParsingState.InChapter ||
                    state === ParsingState.InNote) {
                    if (!parser['isVoidElement'](name)) {
                        const closingTag = `</${name}>`;
                        if (state === ParsingState.InChapter) {
                            chapterHtmlParts.push(closingTag);
                        }
                        else {
                            notesHtmlParts.push(closingTag);
                        }
                    }
                }
                depth--;
            },
        });
        parser.write(html);
        parser.end();
        return [
            beforeNotesParts.length > 0 ? beforeNotesParts.join('') : null,
            chapterHtmlParts.length > 0 ? chapterHtmlParts.join('').trim() : null,
            afterNotesParts.length > 0 ? afterNotesParts.join('') : null,
        ]
            .filter(Boolean)
            .join('\n<hr class="notes-separator">\n');
    }
    async searchNovels(searchTerm, page) {
        const params = new URLSearchParams({
            page: page.toString(),
            title: searchTerm,
            globalFilters: 'true',
        });
        const searchUrl = `${this.site}fictions/search?${params.toString()}`;
        const body = await this.fetchHtml(searchUrl);
        return this.parseNovels(body);
    }
}
exports.default = new RoyalRoad();
var ParsingState;
(function (ParsingState) {
    ParsingState[ParsingState["Idle"] = 0] = "Idle";
    ParsingState[ParsingState["InTitle"] = 1] = "InTitle";
    ParsingState[ParsingState["InAuthor"] = 2] = "InAuthor";
    ParsingState[ParsingState["InDescription"] = 3] = "InDescription";
    ParsingState[ParsingState["InTags"] = 4] = "InTags";
    ParsingState[ParsingState["InTagLink"] = 5] = "InTagLink";
    ParsingState[ParsingState["InStatusSpan"] = 6] = "InStatusSpan";
    ParsingState[ParsingState["InScript"] = 7] = "InScript";
    ParsingState[ParsingState["InNote"] = 8] = "InNote";
    ParsingState[ParsingState["InChapter"] = 9] = "InChapter";
    ParsingState[ParsingState["InHidden"] = 10] = "InHidden";
    ParsingState[ParsingState["Novel"] = 11] = "Novel";
})(ParsingState || (ParsingState = {}));
const BOT_CHECK_ERROR = "Royal Road's bot check could not be passed. Open a novel from Royal Road in WebView, wait for it to load, then try again.";
// Difficulty 4 needs about 65,000 hashes: a few seconds on a phone. Each step
// up is 16 times more work, so stop and ask for WebView instead.
const MAX_ANUBIS_DIFFICULTY = 4;
let anubisCheck;
async function fetchPageHtml(url, passingChallenge = false) {
    const response = await (0, fetch_1.fetchApi)(url);
    const cloudflareChallenge = response.headers.get('cf-mitigated') === 'challenge';
    if (cloudflareChallenge || !response.ok) {
        throw Object.assign(new Error(cloudflareChallenge || passingChallenge
            ? BOT_CHECK_ERROR
            : `Royal Road request failed (HTTP ${response.status}). Try again later.`), { response });
    }
    return response.text();
}
function readAnubisChallenge(html) {
    const json = readJsonScript(html, 'anubis_challenge');
    return json ? JSON.parse(json) : undefined;
}
function readJsonScript(html, id) {
    const match = html.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'));
    return match === null || match === void 0 ? void 0 : match[1];
}
// Solve the check and send the answer. Anubis then sets its cookie and
// redirects to `url`, so the result is the page that was asked for.
async function passAnubisChallenge(html, { rules, challenge }, url) {
    var _a;
    if ((rules.algorithm !== 'fast' && rules.algorithm !== 'slow') ||
        typeof rules.difficulty !== 'number' ||
        rules.difficulty < 0 ||
        rules.difficulty % 1 !== 0 ||
        rules.difficulty > MAX_ANUBIS_DIFFICULTY) {
        throw new Error(BOT_CHECK_ERROR);
    }
    const basePrefix = JSON.parse(readJsonScript(html, 'anubis_base_prefix') || '""');
    const start = Date.now();
    const { nonce, hash } = await solveProofOfWork(challenge.randomData, rules.difficulty);
    const params = new URLSearchParams({
        id: challenge.id,
        response: hash,
        nonce: String(nonce),
        redir: url,
        elapsedTime: String(Date.now() - start),
    });
    const origin = (_a = url.match(/^https?:\/\/[^/]+/)) === null || _a === void 0 ? void 0 : _a[0];
    return fetchPageHtml(`${origin}${basePrefix}/.within.website/x/cmd/anubis/api/pass-challenge?${params.toString()}`, true);
}
// Find the nonce for which sha256(data + nonce), in hex, starts with
// `difficulty` zeros. The app has no SHA-256 for plugins, so it is done here.
async function solveProofOfWork(data, difficulty) {
    const search = nonceSearch(data, difficulty);
    for (let from = 0;; from += 4096) {
        const found = search(from, from + 4096);
        if (found)
            return found;
        // Let the app do other work between batches of hashes.
        await new Promise(resolve => setTimeout(resolve, 0));
    }
}
// Return a function that tries the nonces from `from` to `to` (exclusive).
// The full 64-byte blocks of `data` are hashed only once; each nonce then
// hashes only the last block or two. The search loop is synchronous, because
// a loop inside an async function is slow after the ES5 build.
function nonceSearch(data, difficulty) {
    const schedule = new Array(64);
    const prefixState = SHA256_INIT.slice();
    const fullBlocks = data.length >> 6;
    const words = new Array(32);
    for (let block = 0; block < fullBlocks; block++) {
        writeAscii(words, data.slice(block * 64, block * 64 + 64), 16);
        sha256Block(prefixState, words, 0, schedule);
    }
    const tail = data.slice(fullBlocks * 64);
    const state = new Array(8);
    const zeroBits = 32 - 4 * difficulty;
    return (from, to) => {
        for (let nonce = from; nonce < to; nonce++) {
            const rest = tail + nonce;
            const blocks = rest.length + 9 > 64 ? 2 : 1;
            writeAscii(words, rest, blocks * 16);
            words[rest.length >> 2] |= 0x80 << (24 - (rest.length & 3) * 8);
            words[blocks * 16 - 1] = (fullBlocks * 64 + rest.length) * 8;
            for (let i = 0; i < 8; i++)
                state[i] = prefixState[i];
            for (let block = 0; block < blocks; block++) {
                sha256Block(state, words, block * 16, schedule);
            }
            if (difficulty === 0 || state[0] >>> zeroBits === 0) {
                return { nonce, hash: toHex(state) };
            }
        }
        return undefined;
    };
}
// Write `text` as big-endian 32-bit words and zero the rest of `count` words.
function writeAscii(words, text, count) {
    for (let i = 0; i < count; i++)
        words[i] = 0;
    for (let i = 0; i < text.length; i++) {
        words[i >> 2] |= text.charCodeAt(i) << (24 - (i & 3) * 8);
    }
}
function toHex(state) {
    let hex = '';
    for (let i = 0; i < 8; i++) {
        hex += ('0000000' + (state[i] >>> 0).toString(16)).slice(-8);
    }
    return hex;
}
// SHA-256 compression of the 16 words at `offset` into `state`.
function sha256Block(state, words, offset, w) {
    let a = state[0];
    let b = state[1];
    let c = state[2];
    let d = state[3];
    let e = state[4];
    let f = state[5];
    let g = state[6];
    let h = state[7];
    for (let i = 0; i < 64; i++) {
        if (i < 16) {
            w[i] = words[offset + i] | 0;
        }
        else {
            const x = w[i - 15];
            const y = w[i - 2];
            w[i] =
                ((((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) +
                    w[i - 7] +
                    (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)) +
                    w[i - 16]) |
                    0;
        }
        const t1 = (h +
            (((e >>> 6) | (e << 26)) ^
                ((e >>> 11) | (e << 21)) ^
                ((e >>> 25) | (e << 7))) +
            ((e & f) ^ (~e & g)) +
            SHA256_K[i] +
            w[i]) |
            0;
        const t2 = ((((a >>> 2) | (a << 30)) ^
            ((a >>> 13) | (a << 19)) ^
            ((a >>> 22) | (a << 10))) +
            ((a & b) ^ (a & c) ^ (b & c))) |
            0;
        h = g;
        g = f;
        f = e;
        e = (d + t1) | 0;
        d = c;
        c = b;
        b = a;
        a = (t1 + t2) | 0;
    }
    state[0] = (state[0] + a) | 0;
    state[1] = (state[1] + b) | 0;
    state[2] = (state[2] + c) | 0;
    state[3] = (state[3] + d) | 0;
    state[4] = (state[4] + e) | 0;
    state[5] = (state[5] + f) | 0;
    state[6] = (state[6] + g) | 0;
    state[7] = (state[7] + h) | 0;
}
const SHA256_INIT = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
];
const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
