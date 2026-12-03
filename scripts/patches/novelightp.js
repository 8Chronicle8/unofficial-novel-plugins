// Novelight (LNReader and Nekori): the official plugin gives each novel's chapters in pages
// of about 50 (8 to 33 pages in the popular novels, 2026-12-03), so a reader
// pages through them one at a time, and it downloads the novel page again for
// every page. This one fetches every page while the novel opens, four at a
// time, reusing the novel page, and gives one whole list (totalPages 1, as
// Nekori needs from a plugin that has parsePage). Locked chapters can be
// hidden with the repository's setting (read when the list is made).
module.exports = {
  id: 'novelightp',
  name: 'Novelight (LNReader and Nekori)',
  version: '1.0.0',
  lang: 'English',
  official: 'plugins/english/novelight.ts',
  edits: [
    ['the whole chapter list is one page',
      "            totalPages: loadedCheerio('#select-pagination-chapter > option').length,",
      "            totalPages: 1,"],
    ['parseNovel fetches every page of the list, four at a time, from the novel page it already has',
      "            novel.status = novelStatus_1.NovelStatus.Completed;\n        return novel;\n    }",
      "            novel.status = novelStatus_1.NovelStatus.Completed;\n" +
      "        const pageCount = Math.max(1, loadedCheerio('#select-pagination-chapter > option').length);\n" +
      "        const pages = [];\n" +
      "        for (let start = 1; start <= pageCount; start += 4) {\n" +
      "            const batch = [];\n" +
      "            for (let page = start; page < start + 4 && page <= pageCount; page++)\n" +
      "                batch.push(this.chapterPage(novelPath, body, String(page)));\n" +
      "            pages.push(...(await Promise.all(batch)));\n" +
      "        }\n" +
      "        novel.chapters = [].concat(...pages.map(page => page.chapters));\n" +
      "        return novel;\n    }"],
    ['parsePage (LNReader calls it to reopen a saved novel with no stored chapters) gives the whole list',
      "    async parsePage(novelPath, page) {\n        var _a, _b, _c, _d, _e, _f;\n" +
      "        const rawBody = await (0, fetch_1.fetchApi)(this.site + novelPath).then(r => r.text());",
      "    async parsePage(novelPath) {\n        return { chapters: (await this.parseNovel(novelPath)).chapters };\n    }\n" +
      "    async chapterPage(novelPath, rawBody, page) {\n        var _a, _b, _c, _d, _e, _f;"],
    ['a chapter belongs to no page',
      "                page: page,\n", ""],
    ['the official per-page hiding (read once, at start-up) gives way to the setting read when the list is made',
      "            if (this.hideLocked && isLocked)\n                return;\n", ""],
  ],
};
