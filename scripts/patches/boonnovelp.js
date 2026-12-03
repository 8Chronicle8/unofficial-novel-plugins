// BoonNovel (LNReader and Nekori): for Nekori. The official plugin has parsePage (LNReader calls
// it to reopen a saved novel that has no stored chapters) but its parseNovel
// gives no totalPages. LNReader accepts that; Nekori treats any plugin with
// parsePage as paged and refuses a novel without a whole totalPages >= 1
// ("parseNovel returned invalid totalPages undefined for a paged plugin",
// seen 2026-12-03), so no BoonNovel novel opened in Nekori.
module.exports = {
  id: 'boonnovelp',
  name: 'BoonNovel (LNReader and Nekori)',
  version: '1.0.2',
  lang: 'English',
  official: 'plugins/english/boonnovel.ts',
  edits: [
    ['parseNovel gives totalPages 1: the whole list is one page, which is what parsePage returns',
      '            chapters: buildChapters(refs, bookId),\n        };',
      '            chapters: buildChapters(refs, bookId),\n            totalPages: 1,\n        };'],
  ],
};
