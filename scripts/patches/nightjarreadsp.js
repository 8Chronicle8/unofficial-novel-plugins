// Nightjar Reads (LNReader and Nekori): nightjarreads.com sends a chapter's body as a list of
// blocks since late 2026 (seen 2026-12-03):
//   "body":[{"kind":"paragraph","lines":["..."]},...],"translatorNotes":...
// The official plugin reads it as a list of strings, finds none, and shows
// "Could not load this chapter" for every chapter.
module.exports = {
  id: 'nightjarreadsp',
  name: 'Nightjar Reads (LNReader and Nekori)',
  version: '1.0.2',
  lang: 'English',
  official: 'plugins/english/nightjarreads.ts',
  edits: [
    ['the chapter body is read as the list of blocks the site sends',
      '/** The chapter body: a JSON string array followed by translatorNotes. */\n' +
      'const BODY_RE = /"body":\\[\\"([\\s\\S]*?)\\"\\],\\"translatorNotes\\"/;',
      '/** The chapter body: a JSON array of {kind, lines} blocks followed by translatorNotes. */\n' +
      'const BODY_RE = /"body":(\\[\\{[\\s\\S]*?\\}\\]),"translatorNotes"/;'],
    ['each paragraph block becomes a paragraph, its lines split by line breaks; ' +
      'a block of another kind is kept if it has lines, and logged',
      `    let parsedBody;
    try {
        parsedBody = JSON.parse('["' + m[1] + '"]');
    }
    catch {
        return null;
    }
    if (!Array.isArray(parsedBody))
        return null;`,
      `    let parsedBody;
    try {
        parsedBody = JSON.parse(m[1]);
    }
    catch (e) {
        console.warn('[nightjarreadsp] chapter body is not JSON: ' + e.message);
        return null;
    }
    if (!Array.isArray(parsedBody))
        return null;
    parsedBody = parsedBody.map((block, i) => {
        const lines = block && Array.isArray(block.lines)
            ? block.lines.filter((l) => typeof l === "string") : null;
        if (!block || block.kind !== "paragraph") {
            console.warn('[nightjarreadsp] body block ' + i + ' has kind ' +
                JSON.stringify(block && block.kind) + (lines ? ', kept as a paragraph' : ' and no lines, left out'));
        }
        return lines ? lines.map((l) => l.trim()).filter((l) => l.length > 0).join("\\n") : null;
    });`],
    ['a chapter is locked by its own "locked" flag (the first after its body), not by a ' +
      '"locked":true of a later record within the next 400 characters',
      '    return /"locked":true/.test(flight.slice(from, from + 400));',
      '    const own = /"locked":(true|false)/.exec(flight.slice(from, from + 400));\n' +
      '    return own !== null && own[1] === "true";'],
    ['line breaks inside a paragraph are kept',
      '    return paras.map((p) => "<p>" + escapeHtml(p) + "</p>").join("\\n");',
      '    return paras.map((p) => "<p>" + escapeHtml(p).replace(/\\n/g, "<br>") + "</p>").join("\\n");'],
  ],
};
