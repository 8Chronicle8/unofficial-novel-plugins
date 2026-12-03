// KDT Novels (Nekori).
//
// 1. The official plugin marks paid chapters with a 🔒 but cannot hide them
//    (14 of 29 chapters in a novel checked 2026-12-03). The build adds the
//    repository's "Hide locked chapters" setting; the chapters shown keep
//    their numbers.
// 2. Since 2026-12-03 the site's reader API refuses the plugin's requests
//    (HTTP 403, code reader_ticket_invalid: "A supported browser with
//    JavaScript is required."); the official plugin then fails every chapter
//    with "Reload this page and try again." The chapter page itself still
//    shows the text in a real WebView (div.text-content). So, as Fenrir Realm
//    (Nekori) does, the plugin hands Nekori a placeholder, and the reader script
//    public/static/src/en/kdtnovelsp/reader.js loads the site's own chapter
//    page in a frame of Nekori's reader and takes the text it shows. Nothing is
//    imitated: the site's page does its own work in a real WebView on the
//    person's device. Apps without Nekori's reader script get a message that
//    says why and what to do. While the API still answers, it is used.
module.exports = {
  id: 'kdtnovelsp',
  name: 'KDT Novels (Nekori)',
  version: '1.1.1',
  lang: 'English',
  official: 'plugins/english/kdtnovels.ts',
  edits: [
    ['a chapter the reader API refuses (no browser) is read from the site\'s own page in Nekori',
      "    async parseChapter(chapterPath) {\n",
      "    /**\n" +
      "     * The site's reader API wants a browser's ticket; its chapter page shows the\n" +
      "     * text in a real WebView. Nekori: a placeholder its reader script fills from\n" +
      "     * that page. Elsewhere: why the chapter cannot be read in the app.\n" +
      "     */\n" +
      "    readOnSitePage(chapterUrl) {\n" +
      "        let nekori;\n" +
      "        try {\n" +
      "            nekori = require('@nekori/pluginMetadata');\n" +
      "        }\n" +
      "        catch (e) {\n" +
      "            nekori = undefined;\n" +
      "        }\n" +
      "        if (!nekori) {\n" +
      "            throw new Error('KDT Novels now gives chapter text only to its own chapter page, which needs a ' +\n" +
      "                'full browser. Read the chapter in WebView (globe icon), or use Nekori, where this plugin ' +\n" +
      "                'reads that page for you.');\n" +
      "        }\n" +
      "        const esc = s => String(s).replace(/&/g, '&amp;').replace(/\"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');\n" +
      "        return '<div class=\"kdt-reader\" data-kdt-page=\"' + esc(chapterUrl) + '\">' +\n" +
      "            '<p class=\"kdt-reader-status\">Loading this chapter from KDT Novels\\' own page…</p>' +\n" +
      "            '<p class=\"kdt-reader-help\">KDT Novels gives chapter text only to its own chapter page, so this ' +\n" +
      "            'chapter is read from that page inside the reader. If this message stays: turn on \"Use plugin ' +\n" +
      "            'custom JavaScript\" in the reader settings, or open the chapter in WebView. A downloaded copy ' +\n" +
      "            'holds only this note and loads the text when opened online.</p>' +\n" +
      "            '<p><a href=\"' + esc(chapterUrl) + '\">Open this chapter on kdtnovels.net</a></p></div>';\n" +
      "    }\n" +
      "    async parseChapter(chapterPath) {\n"],
    ['a refused reader session (any HTTP 4xx: 403 "A supported browser with JavaScript is required." from a PC, "Reload this page and try again." in Nekori on a phone) goes to the site\'s own page',
      "        const cookie = await this.openReaderSession(chapterUrl);\n",
      "        let cookie;\n" +
      "        try {\n" +
      "            cookie = await this.openReaderSession(chapterUrl);\n" +
      "        }\n" +
      "        catch (e) {\n" +
      "            if (e && e.status >= 400 && e.status < 500)\n" +
      "                return this.readOnSitePage(chapterUrl);\n" +
      "            throw e;\n" +
      "        }\n"],
    ['a refused chapter request (reader_ticket_invalid) goes to the site\'s own page',
      "        if (!res.ok) {\n            this.readerSession = undefined; // a fresh session for the next try\n",
      "        if (!res.ok) {\n            this.readerSession = undefined; // a fresh session for the next try\n" +
      "            if (res.status === 403 || data.code === 'reader_ticket_invalid')\n" +
      "                return this.readOnSitePage(chapterUrl);\n"],
  ],
};
