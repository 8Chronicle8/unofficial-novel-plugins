// Royal Road (LNReader and Nekori): for Nekori. The official plugin has parsePage (LNReader calls
// it to reopen a saved novel that has no stored chapters) but its parseNovel
// gives no totalPages. LNReader accepts that; Nekori treats any plugin with
// parsePage as paged and refuses a novel without a whole totalPages >= 1
// ("parseNovel returned invalid totalPages undefined for a paged plugin",
// seen 2026-12-03), so no Royal Road novel opened in Nekori.
module.exports = {
  id: 'royalroadp',
  name: 'Royal Road (LNReader and Nekori)',
  version: '1.0.2',
  lang: 'English',
  official: 'plugins/english/royalroad.ts',
  edits: [
    ['parseNovel gives totalPages 1 (the whole list is one page, which is what parsePage("1") ' +
      'returns), unless the "volume view" setting gives chapters volume titles as pages: LNReader ' +
      'then lists pages by those titles, and Nekori refuses a page that is not a number either way',
      "                novel.chapters = parseChapters(scriptContentParts.join(''));",
      "                novel.chapters = parseChapters(scriptContentParts.join(''));\n" +
      "                if (!novel.chapters.some(chapter => chapter.page)) {\n" +
      "                    novel.totalPages = 1;\n" +
      "                }"],
  ],
};
