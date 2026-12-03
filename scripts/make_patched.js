#!/usr/bin/env node
// Plugins that are an official LNReader plugin with a few stated changes, for
// a site whose official plugin broke on a small site change. One file per
// plugin in scripts/patches/<id>.js says which official plugin it starts from
// and lists its edits. Two steps, so that taking a newer official version is
// a rerun rather than a hand merge:
//
//   upstream  converts the official TypeScript to plain JavaScript (types
//             removed, nothing else) into scripts/upstream/<official id>.js.
//             Needs the typescript package and an lnreader-plugins checkout:
//               node scripts/make_patched.js upstream <id> --typescript <dir of
//                 the typescript package> --checkout <lnreader-plugins> --commit <sha>
//   build     applies the patch's edits to that file and writes
//             plugins/<lang>/<id>.js. Every edit must match exactly
//             once, or nothing is written and the edit is named.
//               node scripts/make_patched.js build [<id>...] [--check]
//             Without ids it builds every patch. --check writes nothing and
//             fails when a plugin in the repo is not what build would write
//             (check.sh runs this).
//
// A patch file exports:
//   { id, name, version, lang, official: '<path in lnreader-plugins>',
//     edits: [[why, find (string or RegExp), replacement], ...] }
// or, for a site the official repository builds from one of its templates
// (plugins/multisrc/<template>/template.ts plus the site's settings):
//   { id, name, version, lang,
//     multisrc: { template: 'plugins/multisrc/<t>/template.ts', className,
//                 site: '<site url>', options: { the template's options } },
//     edits: [...] }
// The edits that give the plugin its own id, name, version and icon are
// written by this script; a patch lists only its fixes.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PATCHES = path.join(__dirname, 'patches');

function die(message) { console.error('make_patched: ' + message); process.exit(1); }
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

const LANG_DIRS = { English: 'english' };
function loadPatch(id) {
  const file = path.join(PATCHES, id + '.js');
  if (!fs.existsSync(file)) die('no patch ' + path.relative(ROOT, file));
  const p = require(file);
  for (const k of ['id', 'name', 'version', 'lang', 'edits']) {
    if (p[k] === undefined) die(path.relative(ROOT, file) + ' has no ' + k);
  }
  if (p.id !== id) die(path.relative(ROOT, file) + ' says id ' + p.id);
  if (!LANG_DIRS[p.lang]) die(id + ': no plugin folder for language ' + p.lang);
  if (!p.official === !p.multisrc) die(id + ': give either official or multisrc');
  if (p.official) {
    if (!/^plugins\/[a-z]+\/[A-Za-z0-9._-]+\.ts$/.test(p.official)) die(id + ': official must be plugins/<lang>/<file>.ts, got ' + p.official);
  } else {
    const m = p.multisrc;
    if (!/^plugins\/multisrc\/[a-z0-9_-]+\/template\.ts$/.test(m.template || '')) die(id + ': multisrc.template must be plugins/multisrc/<t>/template.ts');
    if (!/^[A-Za-z]+$/.test(m.className || '') || !/^https:\/\//.test(m.site || '') || typeof m.options !== 'object') {
      die(id + ': multisrc needs className, site and options');
    }
  }
  return p;
}
const sourceOf = p => p.official || p.multisrc.template;
const upstreamFile = p => path.join(ROOT, 'scripts', 'upstream', p.official
  ? path.basename(p.official, '.ts') + '.js'
  : 'multisrc-' + path.basename(path.dirname(p.multisrc.template)) + '.js');
const pluginFile = p => path.join(ROOT, 'plugins', LANG_DIRS[p.lang], p.id + '.js');

// ------------------------------------------------------------------ upstream
function upstream(id) {
  const p = loadPatch(id);
  const ts = require(path.resolve(arg('typescript', true)));
  const checkout = path.resolve(arg('checkout', true));
  const commit = arg('commit', true);
  if (!/^[0-9a-f]{7,40}$/.test(commit)) die('--commit must be a commit hash, got ' + commit);
  const src = fs.readFileSync(path.join(checkout, sourceOf(p)), 'utf8');
  // A template has no name or version of its own: each generated plugin
  // takes them from its settings.
  const version = p.official ? (src.match(/^\s*version = (['"])([^'"]+)\1;/m) || [])[2] : 'template';
  const name = p.official ? (src.match(/^\s*name = (['"])([^'"]+)\1;/m) || [])[2]
    : path.basename(path.dirname(p.multisrc.template)) + ' template';
  if (!version || !name) die('no name/version line in ' + sourceOf(p));
  const out = ts.transpileModule(src, {
    compilerOptions: {
      // ES2019: async functions stay, ?. and ?? become plain checks.
      target: ts.ScriptTarget.ES2019, module: ts.ModuleKind.CommonJS, esModuleInterop: false,
      useDefineForClassFields: false, removeComments: false, newLine: ts.NewLineKind.LineFeed,
    },
    reportDiagnostics: true,
  });
  if (out.diagnostics && out.diagnostics.length) die(out.diagnostics.map(d => d.messageText).join('\n'));
  const head = `// The official LNReader plugin "${name}" ${version}, converted from
// TypeScript to JavaScript by scripts/make_patched.js (types removed, nothing
// else). Source: https://github.com/lnreader/lnreader-plugins
// ${sourceOf(p)} at commit ${commit}.
// Do not edit: rerun the upstream step instead.
//
${commented(MIT, '// ')}
// upstream-version: ${version}
// upstream-name: ${name}
`;
  writeAtomic(upstreamFile(p), head + out.outputText);
}

// --------------------------------------------------------------------- build
function render(p) {
  const up = fs.readFileSync(upstreamFile(p), 'utf8');
  const version = (up.match(/^\/\/ upstream-version: (.+)$/m) || [])[1];
  const officialName = (up.match(/^\/\/ upstream-name: (.+)$/m) || [])[1];
  const commit = (up.match(/at commit ([0-9a-f]+)\./) || [])[1];
  if (!version || !officialName || !commit) die(path.relative(ROOT, upstreamFile(p)) + ' lacks its upstream lines: rerun the upstream step');
  const headEnd = up.indexOf('"use strict";');
  if (headEnd === -1) die(path.relative(ROOT, upstreamFile(p)) + ' has no "use strict" line');
  let own;
  if (p.official) {
    const officialId = (up.match(/this\.id = (['"])([^'"]+)\1;/) || [])[2];
    if (!officialId) die(p.id + ': no id line in the official plugin');
    if (officialId === p.id) die(p.id + ': the id must differ from the official plugin\'s');
    own = [
      ['own id, so it installs next to the official plugin', /this\.id = (['"])[^'"]+\1;/, `this.id = '${p.id}';`],
      ['own name', /this\.name = (['"])[^'"]+\1;/, `this.name = '${p.name}';`],
      ['own version', /this\.version = (['"])[^'"]+\1;/, `this.version = '${p.version}';`],
      ['icon in this repository', /this\.icon = (['"])[^'"]+\1;/, `this.icon = 'src/en/${p.id}/icon.png';`],
    ];
  } else {
    // The template sets these from its settings; a plugin here states them
    // (the manifest checks read the id and version from the code).
    own = [
      ['own id', /this\.id = [A-Za-z_$][\w$]*\.id;/, `this.id = '${p.id}';`],
      ['own name', /this\.name = [A-Za-z_$][\w$]*\.sourceName;/, `this.name = '${p.name}';`],
      ['own version', /this\.version = `[^`]+`;/, `this.version = '${p.version}';`],
      ['icon in this repository', /this\.icon = `[^`]+`;/, `this.icon = 'src/en/${p.id}/icon.png';`],
    ];
  }
  const edits = own.concat(p.edits);
  let code = up.slice(headEnd);
  for (const [what, find, replace] of edits) {
    const hits = typeof find === 'string' ? code.split(find).length - 1 : (code.match(new RegExp(find.source, 'g')) || []).length;
    if (hits !== 1) die(`${p.id}: edit "${what}" matches ${hits} times in the official ${version}; the official plugin changed there`);
    code = code.replace(find, () => replace);
  }
  if (p.multisrc) {
    // As the official generator does: the template, then one instance made
    // with the site's settings (id and name are this plugin's own).
    const settings = { id: p.id, sourceSite: p.multisrc.site, sourceName: p.name, options: p.multisrc.options };
    code = code.replace(/\s*$/, '\n') + `const plugin = new ${p.multisrc.className}(${JSON.stringify(settings)});\nexports.default = plugin;\n`;
  }
  // A plugin that marks locked chapters (🔒) gets the repository's shared
  // "Hide locked chapters" block, as every plugin here does
  // (scripts/private_common.py check holds them to it).
  const locks = /🔒|\\uD83D\\uDD12/i.test(code);
  const notes = (p.multisrc ? ['made for ' + p.multisrc.site + ' with the settings ' + JSON.stringify(p.multisrc.options)] : [])
    .concat(p.edits.map(e => e[0]))
    .concat(locks ? ['the "Hide locked chapters" setting (scripts/private_common.js)'] : []);
  return `// ${p.name} ${p.version}: the official LNReader ${p.official ? 'plugin' : 'template'} "${officialName}"${p.official ? ' ' + version : ''}
// (${sourceOf(p)} at commit ${commit}) with these changes:
${notes.map(w => '//   - ' + w).join('\n')}
// Made by scripts/make_patched.js from scripts/patches/${p.id}.js; edit those, not this file.
//
${commented(MIT, '// ')}
${code}${locks ? '\n' + fs.readFileSync(path.join(__dirname, 'private_common.js'), 'utf8') : ''}`;
}
function build(ids, check) {
  let stale = 0;
  for (const id of ids) {
    const p = loadPatch(id);
    const text = render(p);
    const file = pluginFile(p);
    if (check) {
      const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
      if (now !== text) { console.error(path.relative(ROOT, file) + ' is not what build writes'); stale++; }
      else console.log(path.relative(ROOT, file) + ' is current');
    } else {
      writeAtomic(file, text);
    }
  }
  if (stale) die(stale + ' plugin(s) differ from their patch: run node scripts/make_patched.js build');
}

const [cmd, ...rest] = process.argv.slice(2);
const ids = rest.filter((a, i) => !a.startsWith('--') && !(i > 0 && rest[i - 1].startsWith('--') && rest[i - 1] !== '--check'));
if (cmd === 'upstream') {
  if (ids.length !== 1) die('upstream takes one patch id');
  upstream(ids[0]);
} else if (cmd === 'build') {
  const all = fs.readdirSync(PATCHES).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort();
  for (const id of ids) if (!all.includes(id)) die('no patch ' + id);
  build(ids.length ? ids : all, rest.includes('--check'));
} else {
  die('usage: make_patched.js upstream <id> --typescript <dir> --checkout <dir> --commit <sha> | build [<id>...] [--check]');
}
