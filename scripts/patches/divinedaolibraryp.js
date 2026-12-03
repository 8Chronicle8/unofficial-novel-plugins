// Divine Dao Library (LNReader and Nekori): divinedaolibrary.com moved to the Fictioneer WordPress
// theme (seen 2026-12-03): novels are now stories under /story/<slug>/ and
// chapters Fictioneer chapters. The official plugin ("Divine Dao Library",
// id DDL.com) still reads the old /novels page and WordPress pages and finds
// no novels. The official repository's Fictioneer template reads the new site
// unchanged; this is that template with the site's settings.
module.exports = {
  id: 'divinedaolibraryp',
  name: 'Divine Dao Library (LNReader and Nekori)',
  version: '1.0.2',
  lang: 'English',
  multisrc: {
    template: 'plugins/multisrc/fictioneer/template.ts',
    className: 'FictioneerPlugin',
    site: 'https://www.divinedaolibrary.com/',
    options: { browsePage: 'stories' },
  },
  edits: [],
};
