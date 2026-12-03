#!/usr/bin/env node
// Nekori: Novel Updates is the official LNReader plugin "Novel Updates" with a few
// stated changes. This script makes it in two steps, so that taking a newer
// official version is a rerun rather than a hand merge:
//
//   upstream  the official TypeScript, converted to plain JavaScript (types
//             removed, nothing else), kept as scripts/upstream/novelupdates.js;
//             its stylesheet copied to public/static/src/en/novelupdatesp/reader.css.
//             Needs the typescript package and an lnreader-plugins checkout:
//               node scripts/make_novelupdates.js upstream --typescript <dir of
//                 the typescript package> --checkout <lnreader-plugins> --commit <sha>
//   build     applies EDITS below to scripts/upstream/novelupdates.js and writes
//             plugins/english/novelupdatesp.js. Every edit must
//             match exactly once, or nothing is written and the edit is named.
//               node scripts/make_novelupdates.js build [--check]
//             --check writes nothing and fails when the plugin in the repo is
//             not what build would write (check.sh runs this).
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const UPSTREAM_JS = path.join(ROOT, 'scripts', 'upstream', 'novelupdates.js');
const PLUGIN_JS = path.join(ROOT, 'plugins', 'english', 'novelupdatesp.js');
const PLUGIN_CSS = path.join(ROOT, 'public', 'static', 'src', 'en', 'novelupdatesp', 'reader.css');
const VERSION = '1.0.2';

function die(message) { console.error('make_novelupdates: ' + message); process.exit(1); }
function arg(name, required) {
  const i = process.argv.indexOf('--' + name);
  const v = i === -1 ? undefined : process.argv[i + 1];
  if (required && (!v || v.startsWith('--'))) die('--' + name + ' is required');
  return v;
}
function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.part', text);
  fs.renameSync(file + '.part', file);
  console.log('wrote ' + path.relative(ROOT, file) + ' (' + Buffer.byteLength(text) + ' bytes)');
}

const MIT = `MIT License

Copyright (c) 2021 Rajarshee Chatterjee

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
const commented = (text, lead) => text.split('\n').map(l => (lead + l).trimEnd()).join('\n');

// ------------------------------------------------------------------ upstream
function upstream() {
  const ts = require(path.resolve(arg('typescript', true)));
  const checkout = path.resolve(arg('checkout', true));
  const commit = arg('commit', true);
  if (!/^[0-9a-f]{7,40}$/.test(commit)) die('--commit must be a commit hash, got ' + commit);
  const tsFile = path.join(checkout, 'plugins', 'english', 'novelupdates.ts');
  const cssFile = path.join(checkout, 'public', 'static', 'src', 'en', 'novelupdates', 'customCSS.css');
  const src = fs.readFileSync(tsFile, 'utf8');
  const version = (src.match(/^\s*version = '([^']+)';/m) || [])[1];
  if (!version) die('no version line in ' + tsFile);
  const out = ts.transpileModule(src, {
    compilerOptions: {
      // ES2019: async functions stay, ?. and ?? become plain checks (the
      // apps' Hermes handles both, but no plugin here relies on it).
      target: ts.ScriptTarget.ES2019, module: ts.ModuleKind.CommonJS, esModuleInterop: false,
      useDefineForClassFields: false, removeComments: false, newLine: ts.NewLineKind.LineFeed,
    },
    reportDiagnostics: true,
  });
  if (out.diagnostics && out.diagnostics.length) die(out.diagnostics.map(d => d.messageText).join('\n'));
  const head = `// The official LNReader plugin "Novel Updates" ${version}, converted from
// TypeScript to JavaScript by scripts/make_novelupdates.js (types removed,
// nothing else). Source: https://github.com/lnreader/lnreader-plugins
// plugins/english/novelupdates.ts at commit ${commit}.
// Do not edit: rerun the upstream step instead.
//
${commented(MIT, '// ')}
// upstream-version: ${version}
`;
  writeAtomic(UPSTREAM_JS, head + out.outputText);
  const css = fs.readFileSync(cssFile, 'utf8');
  writeAtomic(PLUGIN_CSS, `/* The official LNReader plugin "Novel Updates" ${version} stylesheet, unchanged.
 * Source: https://github.com/lnreader/lnreader-plugins
 * public/static/src/en/novelupdates/customCSS.css at commit ${commit}.
 *
${commented(MIT, ' * ')}
 */
` + css);
}

// --------------------------------------------------------------------- build
// The code added in front of the official plugin. It replaces the official
// require('@libs/fetch') so that every request the plugin makes goes through
// it, the translator sites' included.
const GUARD = `// ---------------------------------------------- Nekori: Novel Updates additions
// LNReader hands the plugin Cloudflare's check page (HTTP 403, handled by
// assertNotBlocked below). Nekori does not: when Cloudflare challenges a
// request, Nekori deletes its Cloudflare pass for the site (the cf_clearance
// cookie), tries the check in a hidden WebView, and when that fails the plugin
// gets only "Network request failed", the same as for a dropped connection.
// So in Nekori the plugin looks at Nekori's cookies for Novel Updates before
// the request and again after a failure (cookie names only; values are never
// read out), and says what they show.
const realFetchApi = require("@libs/fetch").fetchApi;
const NU_HOST = /(^|\\.)novelupdates\\.com$/i;
const nekoriCookies = (() => {
    // Nekori only. LNReader's require returns nothing for a module it lacks.
    try {
        const m = require('@nekori/cookie');
        return m && typeof m.get === 'function' ? m : null;
    }
    catch (e) {
        return null;
    }
})();
function hostOf(url) {
    const m = /^https?:\\/\\/([^/:?#]+)/i.exec(String(url));
    return m ? m[1].toLowerCase() : String(url);
}
async function cookieState(url) {
    try {
        const names = Object.keys((await nekoriCookies.get('https://' + hostOf(url) + '/')) || {});
        return { pass: names.includes('cf_clearance'), signedIn: names.some(n => n.startsWith('wordpress_logged_in')) };
    }
    catch (e) {
        console.warn('[novelupdatesp] could not read Nekori\\'s cookies: ' + ((e && e.message) || e));
        return null;
    }
}
function novelUpdatesBlocked(detail) {
    return 'Novel Updates stopped the app at its Cloudflare check (' + detail + '). The app cannot pass that ' +
        'check by itself; you can, in WebView: open this novel (or Novel Updates\\' browse screen) in WebView ' +
        'with the globe icon, wait until the Novel Updates page itself shows, and tick the box if one appears. ' +
        'Signing in to Novel Updates there may also help. Then go back and refresh.';
}
function checkPage(url, title) {
    return hostOf(url) + ' showed a check page ("' + title + '") instead of the chapter. Open this chapter in ' +
        'WebView with the globe icon, pass the check there, then go back and reload the chapter.';
}
function noAnswerInNekori(url, detail, d) {
    const chapter = /\\/extnu\\//.test(String(url));
    const open = chapter ? 'this chapter' : 'this novel (or Novel Updates\\' browse screen)';
    const back = chapter ? 'reload the chapter' : 'refresh';
    const yn = v => (v ? 'yes' : 'no');
    let text = 'Novel Updates did not answer the app (' + detail + ', after ' + d.seconds + ' s). Nekori reports ' +
        'a Cloudflare check it could not pass in the background this way, and a dropped connection too. ';
    if (!d.before) {
        text += 'Open ' + open + ' in WebView with the globe icon, pass the check if one appears, then go back and ' +
            back + '.';
    }
    else if (!d.before.pass) {
        text += 'Nekori held no Cloudflare pass for Novel Updates before this request. Open ' + open + ' in WebView ' +
            'with the globe icon; if Cloudflare\\'s check appears there, pass it, then go back and ' + back + '. If ' +
            'the page opens with no check, Nekori gets no pass that way.';
    }
    else if (d.after && !d.after.pass) {
        text += 'Nekori held a Cloudflare pass for Novel Updates before this request and removed it after, which ' +
            'it does when Cloudflare challenges a request even with the pass: Cloudflare did not accept the pass ' +
            'from Nekori\\'s request.';
    }
    else {
        text += 'Nekori\\'s Cloudflare pass for Novel Updates was still there after the failure, so this was most ' +
            'likely the connection: check that Novel Updates opens in WebView (globe icon), then ' + back + '.';
    }
    if (d.before) {
        text += ' [Nekori cookies for Novel Updates: Cloudflare pass ' + yn(d.before.pass) +
            (d.after ? ' before, ' + yn(d.after.pass) + ' after' : '') + '; signed in ' + yn(d.before.signedIn) + '.]';
    }
    return text;
}
function unreachable(url, err, d) {
    const detail = (err && err.message) || String(err);
    const host = hostOf(url);
    const seen = d.before ? ' (cf_clearance ' + d.before.pass + (d.after ? '->' + d.after.pass : '') +
        ', signed in ' + d.before.signedIn + ')' : '';
    console.warn('[novelupdatesp] request to ' + host + ' ended without an answer after ' + d.seconds + ' s: ' +
        detail + seen);
    const message = d.nekori && NU_HOST.test(host)
        ? noAnswerInNekori(url, detail, d)
        : 'Could not reach ' + host + ' (' + detail + '). If the site opens in WebView (globe icon), pass any ' +
            'check it shows there and reload; if it does not open there either, the site is down or your ' +
            'connection is.';
    return Object.assign(new Error(message), { cause: err });
}
// No retry: in Nekori each failed attempt has already waited up to 30 seconds
// for the hidden check, and a retry cannot pass a check that wants a person.
const fetch_1 = {
    fetchApi: async (url, init) => {
        const nekori = !!nekoriCookies;
        const watch = nekori && NU_HOST.test(hostOf(url));
        const before = watch ? await cookieState(url) : null;
        const started = Date.now();
        try {
            return await realFetchApi(url, init);
        }
        catch (err) {
            const after = before ? await cookieState(url) : null;
            const seconds = Math.round((Date.now() - started) / 1000);
            throw unreachable(url, err, { nekori, before, after, seconds });
        }
    },
};
// ------------------------------------------ the official plugin, as edited
`;

// [what, find, replace]: each find must occur exactly once in the upstream code.
const EDITS = [
  ['route every request through the additions',
    'const fetch_1 = require("@libs/fetch");\n', GUARD],
  ['own id, so it installs next to the official plugin',
    "this.id = 'novelupdates';", "this.id = 'novelupdatesp';"],
  ['own name', "this.name = 'Novel Updates';", "this.name = 'Nekori: Novel Updates';"],
  ['own version', /this\.version = '[^']+';/, `this.version = '${VERSION}';`],
  ['icon in this repository', "this.icon = 'src/en/novelupdates/icon.png';", "this.icon = 'src/en/novelupdatesp/icon.png';"],
  ['stylesheet in this repository', "this.customCSS = 'src/en/novelupdates/customCSS.css';",
    "this.customCSS = 'src/en/novelupdatesp/reader.css';"],
  ['a Cloudflare page says what to do, step by step',
    `return Object.assign(new Error('Cloudflare protection detected ' +
            label +
            ' (HTTP ' +
            status +
            '). Please try opening the plugin in WebView first to solve the challenge, or sign in to your Novel Updates account there, then retry.'), { status });`,
    "return Object.assign(new Error(novelUpdatesBlocked('HTTP ' + status + ' ' + label)), { status });"],
  ['a refused chapter list says what to do',
    "new Error('Novel Updates refused the chapter list request. Please try opening the plugin in WebView first to solve the Cloudflare challenge, or sign in to your Novel Updates account there, then retry.')",
    "new Error(novelUpdatesBlocked('the chapter list request was refused'))"],
  ['a check page instead of a chapter names the site',
    "throw new Error('Captcha detected, please open in webview.');",
    'throw new Error(checkPage(url, title));'],
];

function build() {
  const up = fs.readFileSync(UPSTREAM_JS, 'utf8');
  const version = (up.match(/^\/\/ upstream-version: (.+)$/m) || [])[1];
  const commit = (up.match(/at commit ([0-9a-f]+)\./) || [])[1];
  if (!version || !commit) die(UPSTREAM_JS + ' lacks its upstream-version/commit lines: rerun the upstream step');
  const headEnd = up.indexOf('"use strict";');
  if (headEnd === -1) die(UPSTREAM_JS + ' has no "use strict" line');
  let code = up.slice(headEnd);
  for (const [what, find, replace] of EDITS) {
    const hits = typeof find === 'string' ? code.split(find).length - 1 : (code.match(new RegExp(find.source, 'g')) || []).length;
    if (hits !== 1) die(`edit "${what}" matches ${hits} times in upstream ${version}; the official plugin changed there`);
    code = code.replace(find, () => replace);
  }
  const head = `// Nekori: Novel Updates ${VERSION}: Novel Updates for Nekori.
//
// This is the official LNReader plugin "Novel Updates" ${version}
// (https://github.com/lnreader/lnreader-plugins, plugins/english/novelupdates.ts
// at commit ${commit}) with the changes listed below, made by
// scripts/make_novelupdates.js; edit that script, not this file.
//
// Changes from the official plugin:
${EDITS.map(e => '//   - ' + e[0]).join('\n')}
//
// The official plugin's licence:
//
${commented(MIT, '// ')}
`;
  const out = head + code;
  if (process.argv.includes('--check')) {
    const have = fs.existsSync(PLUGIN_JS) ? fs.readFileSync(PLUGIN_JS, 'utf8') : null;
    if (have !== out) die(path.relative(ROOT, PLUGIN_JS) + ' is not what the build step writes: run node scripts/make_novelupdates.js build');
    console.log('novelupdatesp: plugin matches upstream ' + version + ' plus ' + EDITS.length + ' edits');
    return;
  }
  writeAtomic(PLUGIN_JS, out);
}

const step = process.argv[2];
if (step === 'upstream') upstream();
else if (step === 'build') build();
else die('usage: make_novelupdates.js upstream --typescript <dir> --checkout <lnreader-plugins> --commit <sha> | build [--check]');
