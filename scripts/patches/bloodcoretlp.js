// Nekori: BloodcoreTL: bloodcoretl.com renders a chapter's text in div.reader-prose
// since late 2026 (seen 2026-12-03); div.hyphens-auto, which the official
// plugin reads, is gone, so every chapter failed with "no chapter text".
module.exports = {
  id: 'bloodcoretlp',
  name: 'Nekori: BloodcoreTL',
  version: '1.0.1',
  lang: 'English',
  official: 'plugins/english/bloodcoretl.ts',
  edits: [
    ['chapter text from div.reader-prose, the block the site renders it in now',
      "const content = $('div.hyphens-auto').first();",
      "const content = $('div.reader-prose').first();"],
    ['the description of the chapter page names that block',
      ' * - A chapter page server-renders the translated text in a `div.hyphens-auto`',
      ' * - A chapter page server-renders the translated text in a `div.reader-prose`'],
  ],
};
