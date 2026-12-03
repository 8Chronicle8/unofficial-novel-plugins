# Changes

## 2026-12-03 — Renamed to unofficial-novel-plugins; names say which apps; KDT Novels reads through its own page; Noice Translations and Novel Updates removed

- **Owner's request.** The repository is now `8Chronicle8/unofficial-novel-plugins`
  (was `reader-repos`), for LNReader as well as Nekori; the README and
  DEVELOPMENT.md say plainly that these are personally made plugins, not
  affiliated with the Nekori or LNReader projects. New manifest URL:
  `https://raw.githubusercontent.com/8Chronicle8/unofficial-novel-plugins/main/.dist/plugins.min.json`.
- **Names** are now `<site> (LNReader and Nekori)` or `<site> (Nekori)`, after
  what was seen: each plugin opened in LNReader 2.1.4 (browse, novel, chapter;
  the test emulator, Novellunar on the owner's phone) and in Nekori 0.1.3 on
  the owner's phone. 21 work in both; Fenrir Realm and KDT Novels in Nekori
  only (in LNReader each says why). Ids are unchanged; every published plugin's
  version went up so the apps pick up the new name. `make_icons.py` takes the
  initials from the part before the bracket (icons unchanged). NovelScroll's
  User-Agent is now `NovelScroll-plugin/<version>` with the new link.
- **KDT Novels 1.1.1 (Nekori):** the site's reader API began refusing
  non-browser clients (403 `reader_ticket_invalid` from a PC, "Reload this page
  and try again." in Nekori; the official plugin fails every chapter). The
  plugin now hands Nekori a placeholder, and a reader script loads the site's
  own chapter page in a frame of the reader and takes its text, as Fenrir
  Realm's does; a locked chapter says it is locked. Read on the owner's phone
  (12,990 characters). New `test/kdt_reader_test.js` (10 cases; the
  third-party-script case fails without the script gate).
- **Removed** (owner's instruction; in git history): Noice Translations (the
  site does not load, on mobile data too; its Madara-template output stays as
  `test/fixtures/madara-template-plugin.js` for the template test) and Novel
  Updates (Nekori never gets a Cloudflare pass; in LNReader novels did not open
  even after the owner passed the check). The README lists them, with
  SleepyTranslations and LibRead, as sites that do not work.
- Checks: 35 pass (1 skipped: live runs).

## 2026-12-03 — Nekori: Novelight: the whole chapter list at once

- **Owner's request.** The official plugin gives each novel's chapters in
  pages of about 50 (8 to 33 pages in the popular novels), so the reader
  pages through them one at a time, and it downloads the novel page again for
  every page. This one fetches every page while the novel opens, four at a
  time, from the novel page it already has, and gives one list, oldest first
  (totalPages 1, which Nekori needs from a plugin with parsePage).
- Checked live: 393 to 1639 chapters per novel, no repeats, in order; a
  393-chapter novel opens in 2.7 s. Offline test with a three-page stand-in
  (fails on the official plugin).
- Checks: 38 pass.

## 2026-12-03 — Nekori: Indra Translations, Nekori: We Tried TLS: hide locked chapters

- Two more official plugins that mark locked chapters (🔒) but cannot hide
  them. Checked live over 8 popular novels each: Indra Translations has 9 to
  25 locked chapters in 6 of them, We Tried TLS 2 to 50 in 5; with the setting
  on, every locked chapter is gone and the rest stay.
- Not made: Wuxia World (marks locked chapters, but none of its 8 most
  popular novels has one, so the setting could not be shown to do anything);
  Cherry Mist Cafe, Kay's Translations, NovelCool and Novelonomicon (they
  already leave locked chapters out).
- Checks: 37 pass.

## 2026-12-03 — Nekori: KDT Novels, Nekori: Dragonholic: hide locked chapters

- **Owner's request:** a `Nekori:` version of a working official plugin where
  it adds something (hide locked chapters, all the site's filters, faster
  loading, clearer errors). Of the 110 official plugins that work in Nekori,
  these two list paid chapters (🔒) but cannot hide them: KDT Novels (14 of 29
  in a novel checked), Dragonholic (15 of 25).
- Both are the official plugin with the repository's "Hide locked chapters"
  setting. `make_patched.js` now adds the shared block to any built plugin
  that marks 🔒 chapters, so their patches have no edits.
- Checked live: with the setting on, KDT Novels lists 15 of 29 chapters and
  Dragonholic 10 of 25, none locked. KDT's chapter text fails from this
  machine for the official plugin too ("Reload this page and try again"); it
  reads on the owner's phone.
- Checks: 35 pass (the offline test covers both, off and on).

## 2026-12-03 — A repository for Nekori only, in the lnreader-plugins layout

- **Owner's decision:** this repository hosts only plugins for Nekori: fixed or
  improved versions of official LNReader plugins, and plugins for sites the
  official repository does not have.
- **Renamed** every plugin from `<site>-P` to `Nekori: <site>`; ids are
  unchanged, so installed plugins and saved novels stay attached. Every
  version is raised one step (the name and icon path changed in each file),
  so Nekori offers the update. NovelScroll's User-Agent is now
  `Nekori-NovelScroll/<version>`.
- **New layout**, as in lnreader-plugins: plugin code in `plugins/english/`,
  icons in `public/static/src/en/<id>/icon.png` (each plugin's `icon` names
  that path, as the official plugins do), reader files beside them,
  `plugins/sources.json` and `plugins/filters/`, the manifest in `.dist/`, the
  tools in `scripts/`. **The manifest URL changed** to
  `https://raw.githubusercontent.com/8Chronicle8/reader-repos/main/.dist/plugins.min.json`;
  remove the old repository in Nekori and add this one.
- **Removed:** the Anikku extensions (`anikku/`) and the mirror tool
  (`mirrors/`), with the `mirror-lnreader`, `mirror-anikku` and `mirror-mihon`
  branches: the owner keeps local copies of the official repositories. The
  build no longer empties a "legacy" plugin folder, which would now have been
  `plugins/`.
- **Checks:** 33 pass (the four mirror checks are gone with the mirrors).

## 2026-12-03 — Royal Road-P, BoonNovel-P: official plugins that open in Nekori

- **Found** testing the official plugins in Nekori on a phone: no Royal Road
  or BoonNovel novel opens ("0 chapters"); Nekori's log says "parseNovel
  returned invalid totalPages undefined for a paged plugin". Nekori requires
  `totalPages` from any plugin with `parsePage`; LNReader does not.
- **Added** both, built by `tools/make_patched.js`: `parseNovel` gives
  `totalPages: 1` (Royal Road-P only while its volume view setting is off).
- **Test:** `test/patched_test.js` applies Nekori's rule; it fails on the
  official code. BoonNovel-P passes live (1,047 chapters); Royal Road's bot
  check does not pass from the PC. In Nekori on a phone (2026-12-03) both
  open novels and read chapters, as do the three plugins below.

## 2026-12-03 — Nightjar Reads-P, BloodcoreTL-P, Divine Dao Library-P: official plugins with fixes

- **Found** testing every official English plugin: these three sites are up
  and their official plugins cannot read them since recent site changes
  (Nightjar Reads: new chapter body format, "Could not load this chapter";
  BloodcoreTL: chapter text in a new block, "no chapter text"; Divine Dao
  Library: moved to the Fictioneer theme, no novels).
- **Added** `tools/make_patched.js`: converts an official plugin (or an
  official multisrc template) from TypeScript once, then applies named edits
  that must each match exactly once; `check.sh` checks the outputs are
  current. The three plugins are built with it from `tools/patches/`.
- **Nightjar Reads-P** also reads a chapter's own locked flag; the official
  check could mark a free chapter locked (found by the new offline test).
- **Test:** `test/patched_test.js` (offline, in `check.sh`), failing on the
  official code. Live runs pass (Nightjar 150 chapters, BloodcoreTL 967,
  Divine Dao Library 1,253).

## 2026-12-03 — Template plugins say why a list is empty (Noice, Doby, Primodial 1.1.1)

- **Found** on the A71 test phone: Noice Translations-P showed "No results
  found" in Nekori. The site was answering HTTP 429 (too many requests) to
  this connection after a day of testing; the Madara template read the 429
  page as a page without novels (`.catch(() => '')`, status never checked).
  The LightNovelWP template read every page the same way.
- **Fixed** in both templates (`lnrepo.py`): pages are read through
  `fetchText`/`textOf` in `COMMON_HEAD`, which raise a rate limit, a
  Cloudflare check or another HTTP error with the site's name. A 404 past the
  last page ends a list. Madara: a listing base the site does not use (404) is
  skipped, none at all is an error naming the bases tried; a chapter-list
  request the site lacks (client error) is logged and the other tried, a
  refusal is raised. A novel page without a title and a chapter without text
  are errors instead of an empty novel or chapter.
- Noice Translations-P, Doby Translations-P and Primodial Translation-P are
  1.1.1, regenerated. `test/templates_test.js` (offline, in `check.sh`) fails
  on 1.1.0 and passes on 1.1.1; live runs pass.

## 2026-12-03 — WuxiaWorld.Site-P 2.0.0: the rebuilt site

- **Found** while testing every plugin on the A71 test phone and from here:
  wuxiaworld.site is now a Next.js app. The official plugin ("WuxiaWorld.Site"
  2.4.1) still asks for the old WordPress pages and gets HTTP 404, so it lists
  nothing.
- **Added back** WuxiaWorld.Site-P (id `wuxiaworldsite`, removed on 2026-12-02
  because the official plugin covered the site) as a new plugin for the new
  site: lists, latest updates, search, the site's own filters (sort, status,
  type, original language, genres), every chapter (50 a page on the site),
  synopsis, status, author, genres, and covers through the site's resizer.
  Library paths from 1.x (trailing slash) still open.
- **Test:** `test/wuxiaworldsite_test.js`, offline, in `check.sh`; it caught
  `"$undefined"` being shown as a synopsis before release. Live run passes
  (40- and 3,165-chapter novels, filters).

## 2026-12-02 (night) — Fenrir Realm-P 1.2.1: the site's ads no longer run in Nekori's reader

- **Owner's report:** with 1.2.0 Nekori closed on about one Fenrir chapter in
  ten; sometimes no next-chapter button at the end, or the chapter not marked
  read; sometimes the next chapter stuck on Nekori's loading screen after the
  previous one had loaded and been read (infinite scroll off).
- **Crash log** (7 closes, WebView 157.0.8103.50): every one is the same
  native crash inside Android System WebView on Nekori's main thread, a
  use-after-free WebView caught (freed-memory pattern `0xEF…`). In the one with
  a full log, WebView had just ended the reader page's process (a rejected
  `TextInputStateChanged` message), and Nekori's handler for that calls
  `loadUrl("about:blank")` and `destroy()` on the WebView. The crash dump
  embedded in the log (decoded) shows Nekori fetching vdo.ai and PubFuture ad
  files at that moment.
- **Found:** run in our frame, the site's ad tags (vdo.ai, PubFuture) write
  their scripts into the reader page itself, which the same-origin frame can
  reach; vdo.ai's video player, Google's IMA and ad libraries, Vidverto and
  Funding Choices then ran in Nekori's reader with 22 ad frames, and kept
  running after the frame was gone (live page, desktop Chromium, stack traces
  of each insertion).
- **Fixed:** the reader script lets the page in its frame load scripts only
  from fenrirealm.com and Cloudflare's checker (`challenges.cloudflare.com`,
  which the site's verification needs). Live: a.vdo.ai, cdn.pubfuture-ad.com
  and platform.bidgear.com blocked and logged, nothing added to the reader
  page, the site's own app and check still ran. The site does not withhold
  chapters when its ads do not load (it only counts that for analytics).
- **Fixed:** the site's "Confirm you're human to continue reading" and "We
  could not confirm your access" boxes were taken for chapter text (the frame
  was then removed, so the check could not be done). The reader script now
  shows the frame at once and gives the person three minutes; LNReader's
  hidden WebView waits for real text and refuses the prompt with its reason.
- Whether the missing next-chapter button, the missed read mark and the
  stuck loading screen came from the ads running in the reader is not
  proven; they were not reproduced here (this machine's emulators cannot run
  Nekori's reader). The crash path itself is in Nekori and WebView.
- Tests: `test/fenrir_reader_test.js`, 25 cases (6 new: an ad tag that writes
  into `window.top`, loaded four ways and after a reload of the page; both
  unlock boxes in the reader script; the prompt in LNReader's route, waited
  past and refused). Each new case failed on 1.2.0. Ten parts of the fix were
  each removed once and a case failed every time (the `src` property gate,
  the attribute gate, the insertion gate, Cloudflare allowed, the guard
  loop, re-guarding a later page, unlock boxes in the reader script, the
  person's time, the LNReader selector, unlock boxes in the plugin).
  `check.sh --live`: 39 passed, 2 skipped (Cloudflare checks on Novellunar
  and Novel Updates).

## 2026-12-02 (evening) — NovelScroll-P and WeebsRead-P

- **NovelScroll-P 1.0.0** (novelscroll.com): browse (the whole catalogue, one
  page), latest (the homepage's latest releases), search (titles), novel
  details, every chapter with its date, chapter text. The site tests every
  visitor that calls itself a browser with a "Checking your browser..." page
  and serves its pages to other programs, so the plugin names itself in its
  User-Agent; it passes no test. Covers and chapter images load through the
  site's image CDN, which the app's image loader can reach.
- **WeebsRead-P 1.0.0** (www.weebsread.com): browse with a filter for the
  blog's own labels (featured, translation completed, translation dropped),
  latest (by newest chapter), search (titles), novel details, chapters,
  chapter text, from Blogger's JSON feeds. Chapters are in number order:
  the blog's posting order is not reading order for 6 of its 21 novels.
- Tests: `test/sites_test.js`, 15 offline cases, in `check.sh`. Ten
  behaviours were each broken on purpose once and a case failed every time
  (the User-Agent and its version, CDN covers, short-form titles, novels
  missing from the catalogue, chapter de-duplication in both plugins, feed
  paging and its cap, zero-width cleanup). The chapter-order case failed on
  the first version (posting order) before the fix. Live: both pass `check.sh --live`; every WeebsRead novel parses.
  On the emulator: both browse, open novels and give chapter text in
  Nekori 0.1.3 (downloaded chapters, 7,539 and 7,582 characters; the emulator's
  WebView 113 is too old for Nekori's reader) and LNReader 2.1.4 (read in the
  reader).
- **Not built yet: Shining Novel Translations.** It answered HTTP 429 (Too
  Many Requests) to this machine for over 45 minutes; see DEVELOPMENT.md.

## 2026-12-02 (later) — Novel Updates-P 1.0.1; Fenrir needs Nekori's default network setting

- **Novel Updates-P 1.0.1.** On the owner's phone 1.0.0 told them to pass the
  check in WebView, but Nekori's WebView showed no check and the plugin still
  failed, while LNReader worked. 1.0.0 claimed a Cloudflare check for every
  request without an answer, which it could not know (Nekori reports a check it
  could not pass and a dropped connection the same way, and in LNReader such a
  failure is always the connection). In Nekori it now reads the names of
  Nekori's cookies for novelupdates.com before the request and after a failure
  (values never read out) and says what they show: no pass held, a pass held
  and removed by Nekori (Cloudflare did not accept it), or a pass still there
  (most likely the connection), with the seconds the failure took and whether a
  sign-in cookie was there. In LNReader it says it could not reach the site.
  8 cases fail on 1.0.0 and pass on 1.0.1 (`test/novelupdates_test.js`, now 19
  cases); checked end to end in Nekori 0.1.3 on an emulator against the live
  site (Cloudflare challenged; message and log line as specified, no cookie
  value in the log).
- **Fenrir Realm in Nekori** needs Settings → Advanced → Novel WebView →
  Network request handling left at its default, "Application network
  interceptor": with "Load HTTP and HTTPS resources directly in WebView" the
  app crashed on the owner's phone; with the default, chapters load. The
  README used to suggest the WebView setting when chapters stayed on the
  loading note; it now says to keep the default. (The first version of this
  entry, in commit 70cf757, had the two settings the wrong way round.)

## 2026-12-02 — Nekori: icons, Fenrir 1.2.0, Curspe, Novel Updates; three plugins removed

- **Nekori support.** Nekori refused the repository ("plugin entry 0 is missing
  a nonblank iconUrl"): the manifest was built with `--no-icons`. Every plugin
  now has an icon drawn by `tools/make_icons.py`, `lnrepo.py build` stops when
  one is missing, and `tools/check_manifest.py` (in `check.sh`) holds the
  manifest to Nekori's rules; it fails on the old manifest with Nekori's error.
  The build emits `customJS`/`customCSS` URLs from `sources.json`.
- **Fenrir Realm-P 1.2.0.** The token/decryption code is gone: a plugin's
  requests cannot obtain a reading token (1.1.x, device tests 2026-11-13/14).
  The site's own reader page now does the reading in a real WebView on the
  device: LNReader's `fetchViaWebview` where it exists; in Nekori a placeholder
  that `repo/static/fenrirealm/reader.js` fills from a sandboxed same-origin
  frame of the reader page; otherwise an error saying why. Locked chapters are
  refused from the stored chapter list. `test/fenrir_crypto_test.js` (15 519
  bytes) was replaced by `test/fenrir_reader_test.js` (Chromium, local
  stand-in site, 18 cases); `harness.js --nekori` checks the reader page live.
- **Curspe-P 1.1.0** (curspe.com reachable again): browse with sort, status,
  language, minimum chapters and genres; search; premium chapters marked 🔒
  and refused with a message; "Hide locked chapters".
- **Novel Updates-P 1.0.0**: the official plugin 0.9.12 (MIT) with stated
  edits, made by `tools/make_novelupdates.js`. In Nekori a Cloudflare check
  surfaced as a bare "Network request failed"; it now says which site stopped
  the request and how to pass the check in WebView. Offline test against the
  official plugin (`test/novelupdates_test.js`, 14 cases).
- **New ids for NovelDex-P and Noice Translations-P** (`noveldexp`,
  `noicetranslationsp`), on the owner's instruction: they had the official
  plugins' ids, so only one of each pair could be installed. Only the id and
  icon lines changed (the Noice plugin regenerated from its template; its
  filter file renamed). `check_manifest.py --official` now fails on any id the
  official repository uses; it failed on the old ids. Novels added from the old
  versions need Browse → Migrate.
- **Removed** on the owner's instruction, because the official LNReader
  repository has them: Penguin Squad-P (`penguinsquad.js`, 10 832 bytes),
  WuxiaWorld.site-P (`wuxiaworldsite.js`, 15 226 bytes, and
  `filters/wuxiaworldsite.json`, 5 786 bytes), Genesis Studio-P
  (`genesistudio.js`, 13 761 bytes). Their files remain in git history.

## 2026-11-14 — Fenrir: in-app reading unavailable (docs)

1.1.5 on the phone: the token request was refused even as the first request
(`token request HTTP 403 challenge`, `session cookie seen`), and the official
plugin failed the same way. The token-first hypothesis behind 1.1.5 is
therefore wrong; the 1.1.5 entry below is kept as it was written. The site
refuses to issue reading tokens to the app's connection; the plugin keeps
everything else working and points to WebView for reading. No code change.

## 2026-11-14 — Fenrir 1.1.5: token first, in the official plugin's order

1.1.4 on the owner's phone (signed in): every address locked, token request
refused, `session cookie unknown`. In every device test the token request was
refused only after the plugin had already asked for the chapter; the official
plugin, which reads some of the time, asks for the token first. 1.1.5 does the
same: token for the chapter (exchanged from the WebView session), then the
chapter by id, then the other two addresses. Chapter ids are remembered when a
novel is opened, so no chapter request precedes the token request. The cookie
probe accepts the page's minified and JSON forms and reports the page status.
A signed-in Bearer path was examined and not added: the site's reader sends
the sign-in through cookies, which the plugin already carries.

## 2026-11-13 (late) — Fenrir 1.1.4: the site reader's address, a correction

1.1.3 concluded the site serves chapters only to the browser that passed its
check. The owner reports the official plugin reads some of the time, so that
was wrong as stated, and the README no longer says it. A difference was found
instead: this plugin asked for chapters at an address neither the site's reader
nor the official plugin uses. 1.1.4 resolves the chapter at the old address,
then reads it at the site reader's address (`series/<s>/<number>`), renews the
token, and retries the reader's address, the official plugin's
(`chapters/<uuid>`) and the old one, each step in the diagnostic. The offline
test serves the session at only one of the three addresses at a time and the
plugin reads the chapter in each case; 1.1.3 fails it.

## 2026-11-13 (night) — Fenrir 1.1.3: the site refuses in-app reading

The 1.1.2 device report was `[chapter 200 locked, mint 403 challenge, cookie
seen]`: the WebView session reached the site and was refused anyway. The site
ties reading to the browser that passed its check (visitor cookie `fr_vid`,
IP, and a check that rejects automated clients). The plugin cannot read
chapters in the app without disguising the app as a browser, which it will not
do. 1.1.3 says so and points to WebView reading when the cookie arrives but is
refused, keeps asking for the check when it does not arrive, and spells out the
diagnostic (`chapter request HTTP 200 locked; ...`) so the status code is not
mistaken for a chapter number.

## 2026-11-13 (evening) — Fenrir 1.1.2: same-origin requests, cookie diagnostic

A device test of 1.1.1 reported `[chapter 200 locked, mint challenge]`: after
a WebView check the site still saw no reading session. 1.1.2:
- sends every request with `credentials: 'include'`, so the app's HTTP client
  attaches the WebView cookie jar explicitly rather than by default;
- sends `Origin`, `Referer` and `Sec-Fetch-Site: same-origin` like the site's
  own reader (a cookie-backed POST without them is commonly refused);
- on failure, fetches the chapter page, whose server-rendered data says
  `hasReadCookie`, and reports `cookie seen` / `cookie not seen`, so the next
  report tells a missing cookie from a refused one.
The offline test now requires both; 1.1.1 fails it with the reported line.

## 2026-11-13 (latest) — sort and filters for the remaining plugins (1.1.1)

Each option was taken from what the site itself accepts and checked live:
- **Penguin Squad:** sort (updated, views, newest), genre, tag, status,
  illustrated; result counts equal the site's own (Action 74, Academy 40,
  completed 42, illustrated 89, Action+completed 10).
- **Bright Novels:** sort (trending, newest, updated, title A-Z/Z-A), status,
  genres (any of), tags typed by name (758 tags; names converted to the site's
  slugs, matching all 758). Origin is not offered: the site ignores it.
- **TapToTale:** sort (most chapters, title, newest added); the site has no
  genres or tags.
- **The Sun Is Cold:** sort by title; four novels and no genre or status data.
- **Novellunar:** sort (ranking, latest), its two listing pages. Not checkable
  live from here (Cloudflare); genre or status filters could not be found.

## 2026-11-13 (later) — Fenrir session, Boti filters, Anikku URL

- **Fenrir Realm 1.1.1:** 1.1.0 failed even after a WebView check: it sent its
  own `Cookie: fr_read=<token>` header, replacing the session cookie the
  WebView had created, and its first exchange left out `chapter_id`. Rewritten
  to follow the site's own reader code: no Cookie header (the app's cookie jar
  carries the session), mint per chapter, decrypt with that chapter's token,
  mint and refetch when a body cannot be decrypted, renew before expiry.
  Errors now end with a diagnostic line. The offline test was rebuilt on the
  site's real model; it fails on 1.1.0 with the reported symptom and passes on
  1.1.1. Live reading is still unproven from here (needs a person's check).
- **Boti Translation 1.1.1:** sort (most popular, popular translations, most
  words, recently updated) from the site's own ranking lists, plus genre and
  status filters. Browse now lists this site's catalogue; before, it listed the
  whole StoryWave network. Each sort and filter checked live against the API's
  own genre and status for every result.
- **Anikku URL:** Anikku only accepts a repository URL ending in
  `/index.min.json` (`CreateExtensionRepo`, `^https://.*/index\.min\.json$`).
  The docs said to enter the base URL, which Anikku rejects; corrected for the
  patched repo and `mirror-anikku`.

## 2026-11-13 — rebase on the latest official repositories

### LNReader plugins (all now 1.1.0)
- **Fenrir Realm:** the site now encrypts chapter text and requires a read
  token, which broke the plugin (it returned a 33-character page). Rewritten:
  decryption ported from the official plugin; the read token is stored in
  plugin storage, rotated tokens are captured, and a token is exchanged before
  it expires, so one WebView check lasts across restarts until the site's
  exchange allowance runs out (the official plugin keeps the token in memory
  only, which is why it works only some of the time). Genre filter fixed: the
  API ignores genre slugs, so it now sends the numeric ids. Library paths are
  unchanged. Proven offline by `test/fenrir_crypto_test.js` (fake server +
  parity with the official decryption); live reading needs a person's captcha,
  so it is not proven here.
- **Hide locked chapters** for every plugin that lists paid chapters (8), from
  one shared block (`tools/private_common.js`), checked for drift by `check.sh`.
- **Filters** added: NovelDex (the official set; its API accepts the same
  params), Genesis (genre + four sorts; the official plugin declares filters it
  never applies), Noice and WuxiaWorld.site (official Madara lists), Doby and
  Primodial (read from each site's form). Each filter was checked live to
  change the result set.
- Madara and LightNovelWP plugins are regenerated from the templates again
  (they had drifted); the templates gained filters, `premium-block` lock
  marking, de-duplicated listings, and ad-script removal.
- **Novellunar:** behind Cloudflare since 2026-11; it now says so and asks for
  WebView instead of returning an empty list.
- **Bright Novels:** the proxy is now an optional plugin setting instead of a
  hard-coded Worker URL; `tools/cf-worker.js` is a proxy-only recipe with a
  host allow-list.
- **Removed:** Curspe (server unreachable from every network tried) and Zetro
  Translation (retired by its owners; its new home konkon.ink is covered by the
  official repository).
- `test/harness.js` now mirrors the app's runtime (real `FilterTypes` values,
  default filter values, `@libs/storage`, `@libs/aes`, dayjs, htmlparser2),
  validates filter schemas, and checks "Hide locked chapters" both ways.

### Anikku
- Rebuilt on `yuzono/anime-extensions@227457f` with its new Gradle build:
  `patches/apply_private_build.py` replaces the old suffix script (absolute
  class meta-data and keep rule, `-P` names, `.p` package, version bump).
- **AnimeIto-P 16.20** carries the two `lib/m3u8server` fixes upstream still
  lacks (re-verified with `patches/verify_fix.py`). Same signing key as before,
  so installs update in place.
- **Retired:** Anikoto-P, AnimeSogo-P, AniWave-P, AnimeKai-P (upstream replaced
  the stream path those fixes were for), Animetsu-P (site dead, removed
  upstream) and Miruro-P (removed upstream).
- `package_repo.py` reads package, version and source ids from the build's
  metadata, cross-checks them against the signed APK, and takes the keystore
  password from the environment; the password is no longer in any file.
- `anikku/build.sh`: one reproducible build from the pinned commit.

### Mirrors
- New `mirrors/mirror.py` (fetch, verify, retarget) and `mirrors/publish.sh`.
  Official LNReader, Anikku and Mihon (Keiyoushi) repositories mirrored on
  branches `mirror-lnreader`, `mirror-anikku`, `mirror-mihon`; every APK's
  signing certificate is checked against the repository key.
- The old in-tree backups (`anikku/backup-official/`, tracked; and an untracked
  `backup-official/` LNReader snapshot of 2026-07-13, 16 MB) were removed from
  the main tree in favour of the mirror branches. The untracked snapshot was
  deleted without first being recorded; it is reproducible from upstream
  commits `8bcdc2d` (plugins/v3.0.0) and `9958254` (master).

### Repository
- Published as `8Chronicle8/reader-repos`; the private-repo serving paths
  (token in URL, token-holding Worker) are gone from the docs and tools.
- `check.sh`: every check, one verdict.
