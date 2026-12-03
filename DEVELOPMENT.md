# Development notes

How each supported site delivers its data, and what to remember when adding or
maintaining plugins. What changed and when is in CHANGES.md.

## What this is
A personal, unofficial repository of novel plugins for LNReader and Nekori
(not affiliated with either project). Plugins use the LNReader plugin API
(CommonJS, `@libs/*` modules), which Nekori runs in its own JS runtime with
extra `@nekori/*` modules and stricter rules; the layout follows the official
lnreader-plugins repository (`plugins/<language>/`, `public/static/src/<code>/<id>/`,
`.dist/`). `scripts/lnrepo.py` generates plugins for new sites and builds the
manifest (`.dist/plugins.min.json`). Plugins are plain JavaScript run by the
app, so each file is self-contained; code shared between them is either
emitted by the generator (`COMMON_HEAD`, the engine templates) or synced by
`scripts/private_common.py`.

## Plugins (23)
Every plugin is named `<site> (LNReader and Nekori)` or `<site> (Nekori)`,
after the apps it was seen working in (browse, open a novel, read a chapter;
LNReader 2.1.4 and Nekori 0.1.3 on a phone or the test emulator, 2026-12-03).
`plugins/sources.json` holds the names; `lnrepo.py build` writes each into its
plugin file; `make_icons.py` draws initials from the part before the bracket. A plugin's code
changes get a new version, or Nekori keeps the old copy.

Template plugins, re-emitted with `scripts/lnrepo.py regen <id>`:
dobytranslations, primodialtranslation (`lightnovelwp`). The `madara` template
has no plugin since Noice Translations left on 2026-12-03; its last output is
`test/fixtures/madara-template-plugin.js`, which `test/templates_test.js` runs. Edit the template, not the output. thesuniscold was made
from the `wpblog` template and adapted by hand: do not regen it.

Hand-written: thesuniscold, taptotale (`universal`, since adapted), novellunar,
noveldexp, botitranslation, brightnovels, fenrirealm, curspe, novelscroll,
weebsread, wuxiaworldsite.

**Ids:** Nekori holds one plugin per id, so an id must differ from every
official plugin's (`check_manifest.py --official`, run by `check.sh` against
a copy of the official manifest). The convention is the site's name plus `p`
when the plain name is taken. Changing an id detaches novels already in a
library (they are keyed by plugin id and path), so it is done only when needed
and users migrate.

Official plugins with small fixes or additions: nightjarreadsp, bloodcoretlp,
divinedaolibraryp, royalroadp, boonnovelp, kdtnovelsp, dragonholicp, indratranslationsp, wetriedtlsp, novelightp, by `scripts/make_patched.js` from
`scripts/patches/<id>.js` (the official source, converted once into
`scripts/upstream/`, plus named edits that must each match exactly once; a
template plugin is the official `plugins/multisrc/<t>/template.ts` plus its
settings, as the official generator makes it). Edit the patch, not the output;
`check.sh` runs `make_patched.js build --check`. To take a newer official
version, rerun `upstream` for the patch (needs the typescript package and an
lnreader-plugins checkout, `--commit` its hash), then `build`. When the
official plugin works in Nekori again, the fixed copy is removed.
A built plugin that marks chapters with a 🔒 gets the shared "Hide locked
chapters" block (`scripts/private_common.js`) at its end, so a patch that
only adds that setting has no edits (dragonholicp, indratranslationsp,
wetriedtlsp).

## Shared behaviour
- **Retry:** every plugin wraps `fetchApi` with up to three attempts on network
  errors and 5xx (`COMMON_HEAD`).
- **Icons and the manifest:** Nekori refuses the whole repository when one entry
  lacks a non-blank `iconUrl` (or id, name, site, lang, version, url). Every
  plugin gets an icon drawn by `scripts/make_icons.py` (initials of the site
  name on a colour from the id; site logos are not ours to redistribute) at
  `public/static/src/<code>/<id>/icon.png`; `lnrepo.py build` stops if
  one is missing, and `scripts/check_manifest.py` holds the built manifest to
  Nekori's rules (read from `JsPluginManager.decodeRepositoryManifest`).
- **Reader files:** a plugin's `customJS`/`customCSS` in `sources.json` (paths
  in the repository, under `public/static/src/<code>/<id>/`) become manifest
  URLs; Nekori downloads them at install and runs the script once per reader
  page (after `window.nekori.ready`).
- **Hide locked chapters:** `scripts/private_common.js` is appended to every plugin
  whose source marks chapters with 🔒. It adds the setting and filters
  `parseNovel` output, reading the setting on each call. `private_common.py
  check` (part of `check.sh`) fails if a copy drifts, is missing where a plugin
  marks locks, or is present where it does not.
- **Filters** come from data with a stated source: `plugins/filters/<id>.json` for
  template plugins (`source` names where each list was read), and inline,
  with the same note, in hand-written plugins. Madara lists are read from the
  official plugin with `scripts/official_filters.js`; LightNovelWP lists from the
  site's own `/series/` form with `lnrepo.py filters <id>`.
- **A failure says why.** A Cloudflare page, a captcha requirement or an HTTP
  error is raised with a message for the user, never returned as an empty list.
  The templates read every page through `fetchText`/`textOf` (`COMMON_HEAD`),
  which raise HTTP 429 ("limiting requests"), a Cloudflare check and any other
  HTTP error with the site's name; Nekori would otherwise show "No results
  found". Found 2026-12-03: noicetranslations.com answered HTTP 429 to this
  connection after a day of testing, and Noice Translations-P 1.1.0 (removed 2026-12-03) showed an
  empty list. A 404 past the last page of a list or of search results is the
  end of the list. Madara's two chapter-list requests: a client error means
  the site lacks that one (logged, the other is tried); a refusal, server error
  or lost connection is raised. `test/templates_test.js` (offline) checks both
  templates.
- **One-page lists in Nekori.** Nekori 0.1.3 (`JsSource.parseMangasPage`)
  assumes a next page when a plugin returns 20 or more novels, and shows "No
  results found" (`NoResultsException`) when that page is empty. A plugin can
  only say "no next page" by returning `{ novels, hasNextPage }`, which
  LNReader does not accept, so plugins keep returning arrays and the bar shows
  at the end of complete one-page lists.

## Site notes

### fenrirealm.com
SvelteKit over a JSON API (`api/new/v2/`). Browse filters that work:
`sort=popular|latest|updated`, `statuses[]=<status>`, `genres[]=<numeric id>`
(genre slugs are silently ignored; checked against the result totals). Chapter
list: `series/<slug>/chapters` (uuid, slug, price/lock state per chapter).

**Chapter text (1.2.0, 2026-12-02).** The site gives chapter text only to its
own reader page, `https://fenrirealm.com/series/<slug>/<chapter slug>` (the
chapter slug already carries a volume or part: `vol-1/1`, `441-1`). For every
chapter that page solves a check in the browser (Cap proof of work from
`/cap/`, or an invisible Turnstile), sends the result as `X-Turnstile-Token`
with its token request (`POST /api/read-token`), and decrypts what the
chapter API returns. Without that the token request answers 403
`challenge_required` and the chapter API `content_format: locked`. Reading is
bound to IP + visitor cookie (`fr_vid`). A plugin's HTTP requests cannot get
a token, and 1.1.x tried every order of requests to show it (device results
2026-11-13/14, LNReader 2.1.4: session cookie seen, token refused; the official
plugin was refused the same way). Imitating a browser to pass the check is not
done. So 1.2.0 has the site's page do the reading in a real WebView on the
device and takes the text it displays:

- `readingRoute()`: `@libs/fetch` has `fetchViaWebview` (LNReader since PR
  #2128, 2026-11-16) → load the page in LNReader's hidden WebView, wait for
  `#reader-area-<uuid> p:not([aria-hidden]):not([data-testid^="unlock-"] p)`
  (a chapter paragraph, not the site's unlock prompt), clean the box with
  cheerio; a box showing an unlock prompt is an error naming it.
  Else `@nekori/pluginMetadata` exists (Nekori; LNReader and Nekori return
  undefined for an unknown module, a stricter host may throw, so the require is
  in a try) → return a placeholder `div.fenrir-reader[data-fenrir-page][data-fenrir-uuid]`.
  Else → an error saying why and to read in WebView.
- `public/static/src/en/fenrirealm/reader.js` (Nekori's reader runs it): Nekori loads a
  chapter with `loadDataWithBaseURL(resolveUrl(chapter))`, so the reader page's
  origin is fenrirealm.com and a same-origin frame of the site's reader page
  can be read. For each placeholder, one at a time: a sandboxed frame
  (`allow-scripts allow-same-origin allow-forms`: no top navigation, no
  popups), poll every 250 ms for visible paragraphs, take them once unchanged
  for 500 ms, clean (aria-hidden decoys, `.reader-attribution`,
  `[data-fr-attr]`, "Copy reference:"/"Bookmark:" lines, invisible marks, all
  attributes but href/src/alt/colspan/rowspan), replace the placeholder,
  `nekori.layout.reflow(true)`, and re-apply the saved position for the chapter
  the reader opened (`seekPercent` when paged, scroll otherwise). After 12 s
  without text the frame is shown so a person can complete what the page asks;
  after 45 s, a page that left the site, or "Too Many Attempts" shown on the
  page: an error with Try again. The site's unlock boxes
  (`[data-testid^="unlock-"]`: "Confirm you're human to continue reading",
  "We could not confirm your access") are never text: the frame is shown at
  once and the person gets `PERSON_MS` (3 min) from then. Logs start
  `[fenrir-reader]`. Cost, measured
  2026-12-02 on the live reader page (450 elements, desktop Chromium): 1.1 ms
  per poll while the text is pending; polling stops once a chapter is in.
- **Scripts in the frame.** Run as the site serves it, the page's ad tags
  write into the reader page: the frame is same-origin with it, so
  `a.vdo.ai/core/v-fenrirealm/vdo.ai.js` and PubFuture's `pt.js` append their
  scripts to `window.top` (stack traces, live page, 2026-12-02), then vdo.ai's
  player, Google's IMA, GPT, Vidverto and Funding Choices load there; after
  the frame was removed 22 ad frames and their scripts stayed in the reader.
  `guardFrame` patches the frame's realm so a script element gets a `src`
  only from the page's own origin or `challenges.cloudflare.com` (the site
  says its verification needs it): the `src` property and
  `setAttribute`/`setAttributeNS`, and on insertion (`appendChild`,
  `insertBefore`, `replaceChild`, `append`, `prepend`, `before`, `after`,
  `replaceWith`, `insertAdjacentElement`) any script inside the inserted node
  with another `src` loses it. Each blocked host is logged once. Chromium
  keeps the frame's initial about:blank window for its first same-origin
  page, so that page is guarded before its first script; a later page in the
  frame is guarded within `GUARD_MS` (20 ms). Not covered: a third-party
  `<script>` written in the page's HTML (the site has only Google Tag
  Manager's there) and `document.write`. Live, 2026-12-02, desktop Chromium:
  blocked a.vdo.ai, cdn.pubfuture-ad.com, platform.bidgear.com; nothing was
  added to the reader page; the page's own app and Cap check ran (Cap then
  refused the automated browser, "Blocked by instrumentation", and the page
  showed its human-check box, which the script left to the person). The site
  only counts blocked ads for analytics (`trackAdBlockDetected`); it does not
  withhold chapters.
- `reader.css` keeps the placeholder taller than the screen while it loads, so
  Nekori does not mark the chapter read on a loading note.
- Locked chapters are known from the stored chapter list (refreshed when a
  chapter is missing or looks locked) and refused with the price.
- On a phone (owner, 2026-12-02) Fenrir chapters load in Nekori with
  "Network request handling" at its default, "Application network
  interceptor" (Nekori fetches the frame's GET requests through OkHttp). Set
  to "Load HTTP and HTTPS resources directly in WebView", the app crashed. No
  crash log was taken, so the cause inside Nekori is unknown; the README says
  to keep the default.
  Downloads store the placeholder.
- **Crash log, owner's phone (Galaxy SM-S948B, Android 17, WebView
  157.0.8103.50, Nekori 0.1.3, with 1.2.0), 2026-12-02.** Seven closes, all the
  same native crash on Nekori's main thread: SIGSEGV reading `0x8073dbfbfc` in
  `art::JNI::NewGlobalRef`, called from `libwebviewchromium.so` in a task run
  by the looper (no Java frame), with a register holding
  `0xefefefefefefefef`, PartitionAlloc's fill for freed memory under
  MiraclePtr: a use-after-free inside WebView that WebView caught. Five came
  4–12 s after restarts (the reopened chapter crashed again). The one with a
  full log (18:08) was preceded, 0.47 s earlier, by `Message 4 rejected by
  interface blink.mojom.WidgetHost` (`TextInputStateChanged` in 157); a
  rejected message makes the browser end the page's renderer, and Nekori's
  `onRenderProcessGone` then calls `stopLoading()`, `loadUrl("about:blank")`
  and `destroy()` on that WebView. WebView's crash dump (embedded in the log as
  base94 + zlib, decoded) shows Nekori's network threads fetching from
  vdo.ai, cdnpf.com and pubfuture-ad.com at the time: the site's ads were
  running in the reader. 1.2.1 keeps them out; the crash path itself is in
  Nekori/WebView. Page console messages (`[fenrir-reader]` lines) reach
  logcat at info level, but Nekori's "Dump crash logs" writes errors only
  unless Settings → Advanced → Verbose logging is on (`CrashLogUtil`:
  `logcat *:E`, or `*:V` when verbose).

`test/fenrir_reader_test.js` runs both routes in Chromium against a local
stand-in (text after a delay, never, a click-to-pass check, top-navigation and
popup attempts, an off-site redirect, a rate-limit page, appended chapters,
saved position, an ad tag that writes into `window.top` loaded four ways and
after a reload of the page, the site's two unlock boxes with their real
markup) and holds the plugin's cheerio cleaner and the script's DOM
cleaner to the same output. `harness.js --nekori` checks live that the
placeholder's page answers 200 and holds `reader-area-<uuid>`.

Library paths stay `series/<slug>` and `series/<slug>/<chapterSlug>`; the
official plugin's shapes (`<slug>`, `…~~<uuid>`) are accepted too.

### noveldex.io
JSON API: `/api/series?sort=&page=` takes the same filter params as the site's
browse page (`genre`, `exgenre`, `tag`, `extag`, `type`, `status`, `origin`,
`sale`, `images`, `ch_min`, `ch_max`; checked against result totals). Full
chapter list from `chapter/1`'s RSC (`allChapters`). Chapter bodies arrive
encoded and are decoded in-plugin. HTML routes return 403 to Node's fetch (TLS
fingerprint) but 200 to curl and the app; the harness only uses the API.

### Madara sites (no plugin now; fixture test/fixtures/madara-template-plugin.js)
Post-type slug varies (`novel|manga|series|...`): the template probes and
caches it. Filtered browsing uses the search form
(`/page/N/?s=&post_type=wp-manga&genre[]=...`). Paid chapters carry
`premium-block` on their `<li>`. Chapter lists load by AJAX (`<novel>/ajax/chapters/`
or `admin-ajax.php action=manga_get_chapters`).

### LightNovelWP sites (dobytranslations, primodialtranslation)
Filters on `/series/?genre[]=&type[]=&status=&order=`. Their public chapter
lists contain only readable chapters (checked: the newest listed chapters
return full text), so no chapter is marked locked. Ad scripts inside chapter
bodies are stripped.

### botitranslation.com
StoryWave backend (`api.mystorywave.com`, header `site-domain`). Browse uses
the site's own ranking lists, `POST /content/books/custom/<List>` with
`{conditionJson: "{}", pageNumber, pageSize}` (lists `MostPopularLocal`,
`TranslationMostPopularLocal`, `MostWordCountLocal`, `LastUpdatedLocal`, as
the home page sends them): this site's catalogue (1,971 books), paged on the
server. `GET /content/books` is the whole StoryWave network (about 20,000) and
is no longer used for browsing. The lists ignore genre and status, so with
either filter set the plugin fetches the whole list of the chosen order once
(about 5 MB, kept 10 minutes) and filters it; status 1 = ongoing, 2 = completed.
The website itself is behind a Cloudflare challenge; the API is not.

### brightnovels.com
Laravel + Inertia.js: page props are JSON in `<div id="app" data-page="...">`.
`/series` accepts `sort=trending|updated|title` (+ `order=asc`; nothing =
newest), `status=ongoing|completed|hiatus`, `genres=<slug,...>` and
`tags=<slug,...>` (comma = any of); `origin` in any form is ignored. Tag slugs
drop `/` and apostrophes (`College/University` -> `collegeuniversity`); the
plugin's conversion matches all 758 site tags.
Its Cloudflare has at times refused the app's TLS fingerprint with no
challenge; the plugin can route through a user-run proxy (setting "Proxy URL",
`scripts/cf-worker.js`). Direct access worked on 2026-11-13.

### taptotale.com
Each novel is a WordPress category (127, flat, no tags); sorting uses the REST
API's `orderby=count|name|id`.

### novellunar.com
Next.js App Router; content lives in the `self.__next_f.push` RSC stream
(Flight text chunks `<id>:T<hexLen>,` are UTF-8 byte lengths). Since
2026-11 the site is behind Cloudflare: curl, Node and headless Chromium all get
the challenge or block page, so it cannot be checked from a script. The
plugin reports the challenge and asks for WebView; LNReader then sends the
clearance cookie with plugin requests.

### curspe.com
WordPress with the JormunTL theme; its REST API answers 401, so the plugin
reads HTML (checked 2026-12-02). Browse:
`/novels/?orderby=&status=&language=&genres=a,b&min_chapters=&pg=N`, 24 per
page, "No series match these filters" past the end; genres combine as AND.
Search: `/?s=<term>&post_type=webnovel`, every result on one page.
Novel page: `h1.wn-title`, `.wn-cover img`, `.wn-synopsis`, `.wn-meta-row`,
`.wn-genre-list a.wn-genre`; chapters `a.wn-chapter-item[data-locked=0|1]`
with dates like "Mar 7, 2026" (parsed by hand: `Date.parse` shifts them a day
in time zones west of UTC). Chapter text `.chapter-content`; a premium chapter
shows `.locked-chapter-overlay` and is refused with a message.

### novelscroll.com
WordPress (GeneratePress) on WordPress.com hosting (read 2026-12-02). Every
client whose User-Agent names a browser gets HTTP 403 with a "Checking your
browser..." page that needs JavaScript; other clients get the pages. So the
plugin sends its own User-Agent (`NovelScroll-plugin/<version> (...; +<repo>)`);
both apps merge plugin headers over their defaults (`{...defaults,
...init.headers}` in `@libs/fetch`), and Nekori's `UserAgentInterceptor` keeps
a non-empty one. Checked in both apps on the emulator. The uploads answer
the app's image loader (a browser User-Agent) with the check page too, so
covers and chapter images go through Jetpack's CDN
(`i0.wp.com/novelscroll.com/wp-content/uploads/...`), which serves them.
Catalogue: `/genre/all/`, every novel on one page (`div.manga-item`, links
`/manga/<slug>/`, which redirect to the novel page). Latest: the homepage's
`.ns-lr .ns-li` "Latest Releases"; titles there may add a short form,
"(MHIPBLN)", and a novel can be missing from the catalogue (seen: the newest
one; its `/manga/<slug>/` was 404), so it is listed by its own page's slug.
The site's search lists chapter posts, so search filters the catalogue.
Novel page: `.ns-hd` (`.ns-hd-t` title, `.ns-bd` status, `.ns-cv` background
cover), `.ns-sum` synopsis (it also holds an old list of chapter links and an
ad script), `.auto-toc` every chapter in reading order with a dd-mm-yyyy date,
`.nsp-toc` a Patreon link for premium chapters (not listed). Chapter text:
`div.entry-content`, keeping text blocks only (ads, navigation, library bar
and recommendations are divs).

### www.weebsread.com
Blogger. Labels carry the structure (read 2026-12-02): `novel` marks a
novel's page, `chapter` a chapter; each novel has one label of its own shared
with its chapters; `featured`, `completed` and `dropped` mark novels. Lists
come from the JSON feeds, at most 150 entries per request, paged by
`start-index`: `/feeds/posts/summary/-/novel`,
`/feeds/posts/summary/-/chapter/<label>`; one novel's details (cover, author,
genres, status, synopsis) are in its post, `/feeds/posts/default/<post id>`.
Chapter text: the post page's `#chapterContent`, lines split by `<br>` with
zero-width spaces on blank lines. Posting order is not reading order: batch
uploads posted chapters 11-20 before 1-10 (6 of 21 novels out of order), so
chapters are sorted by their number and a chapter without one stays after
the numbered chapter posted before it. Latest orders novels by their newest
chapter in the chapter feed.

### nightjarreads.com, bloodcoretl.com, divinedaolibrary.com (patched official plugins)
Seen 2026-12-03, each a small site change the official plugin missed:
- **nightjarreads.com** sends a chapter's body as blocks,
  `"body":[{"kind":"paragraph","lines":[...]}],"translatorNotes":...`, where
  it was a list of strings; the official plugin showed "Could not load this
  chapter" for all. Only `paragraph` blocks were seen; another kind with lines
  is kept as a paragraph and logged, one without lines is logged as left out.
  The official locked-chapter test matched `"locked":true` anywhere in the
  400 characters after the body, so a free chapter without comments followed
  by a record of a locked one read as locked; the patch reads the chapter's
  own flag.
- **bloodcoretl.com** renders chapter text in `div.reader-prose` (was
  `div.hyphens-auto`).
- **divinedaolibrary.com** moved to the Fictioneer theme (`/story/<slug>/`,
  REST types `fcn_story`, `fcn_chapter`); the official plugin reads the old
  pages and finds nothing. The official Fictioneer template with
  `browsePage: 'stories'` reads it unchanged (10 stories a page).
`test/patched_test.js` (offline, in `check.sh`) checks the Nightjar and
BloodcoreTL fixes; each check fails on the official code.

### royalroad.com, reader.boondollars.com (official plugins Nekori refuses)
Nekori (js-runtime `normalizePluginNovel`, 0.1.3) treats a plugin that has
`parsePage` as paged, and then requires `parseNovel` to give a whole
`totalPages` >= 1 and chapter pages that are whole numbers; otherwise the
novel fails with "parseNovel returned invalid totalPages undefined for a
paged plugin" and shows "0 chapters". LNReader accepts a missing
`totalPages` and uses the chapters from `parseNovel`; it calls `parsePage`
only to reopen a saved novel with no stored chapters, so the plugins keep it.
Royal Road (LNReader and Nekori) and BoonNovel (LNReader and Nekori) give `totalPages: 1` (page 1 is the whole
list). Royal Road's "volume view" setting (marked not recommended) makes
volume titles the pages: then Royal Road (LNReader and Nekori) gives no `totalPages`, as LNReader
needs to list the volumes, and Nekori still refuses the novel; leave the
setting off in Nekori. `test/patched_test.js` applies Nekori's rule.


### wuxiaworld.site
Rebuilt as a Next.js app (seen 2026-12-03); the old WordPress/Madara pages,
which the official plugin and WuxiaWorld.site-P 1.x read, answer 404. Pages
carry their data in the server-component stream (`self.__next_f.push([1,
"..."])` chunks), which the plugin joins and reads as JSON:
- lists: `/novels-list` with `sortBy` (rating, chapterCount, createdAt, title,
  relevance), `sortOrder`, comma-separated `status`, `type`, `origin`, `genre`,
  and `search`, `page`: `"novels"` (20 a page) and `"totalPages"`. There is no
  sort by views. The filter values are those of the page's own scripts.
- latest: `/latest-updates?page=` (`"updates"`, 24 a page, a novel can repeat).
- novel: `/novel/<slug>`: h1, the first `data-slot="badge"` in the header
  (status), author and genre links; the full synopsis is the first
  `"description"`, usually a reference (`"$47"`) to a text row
  (`\n47:T<UTF-8 byte length in hex>,<text>`). The stream also writes
  `"$undefined"` for a missing value and `"$$"` for a literal `$`.
- chapters: `/novel/<slug>/chapters?page=`, 50 a page by chapter number, no
  larger page size accepted; a 3,165-chapter novel takes 64 requests (about
  10 s, four at a time).
- chapter: `div.content-rendered` (paragraphs and `<hr>`).
Covers on cdn.wuxiaworld.site can be 1.5 MB; the site's resizer
(`/_next/image?url=...&w=384&q=75`) serves the same picture at about 50 KB.
Old library paths with a trailing slash still open. `test/wuxiaworldsite_test.js`
(offline, in `check.sh`) pins the stream reading, paging and messages.

### shiningnoveltranslations.com (no plugin yet)
WordPress.com. Asked for on 2026-12-02. After a first look at a few pages it
answered HTTP 429 (Too Many Requests) to this machine for over 45 minutes, so
its novel, chapter and paid-chapter pages are not read yet. Keep requests few
and slow when building it.

### novelupdates.com (plugin removed 2026-12-03)
Every endpoint (series pages, series-finder, `extnu/<id>/` chapter
redirects, the chapter-list AJAX) answers scripts with HTTP 403
`cf-mitigated: challenge` (an interactive Turnstile), so it cannot be run
live from here. In Nekori a challenge reaches `CloudflareInterceptor`: it
deletes `cf_clearance`, tries the check in a hidden WebView for up to 30 s,
and when the check wants a person throws an IOException, which the plugin sees
as `TypeError: Network request failed`. The official plugin passes that on
bare (what the person saw). The WebView screen sends the same User-Agent as
plugin requests (Nekori 0.1.3: a fixed Chrome/149 string; LNReader 2.1.4's
default has the same form with Chrome/141) and shares the cookie jar.

Found 2026-12-02:
- Owner's phone: Novel Updates-P 1.0.0 failed in Nekori with "Network request
  failed" while the official plugin worked in LNReader on the same phone, and
  Nekori's WebView showed Novel Updates with no check. So "a check passed in
  WebView is honoured for plugin requests", which this file said before, is
  not shown for Nekori. Likely, not proven: LNReader holds a pass its WebView
  earned earlier; Nekori's WebView is not challenged, so it never gets one,
  while Nekori's OkHttp requests are.
- Owner's phone with 1.0.1, after opening Novel Updates in Nekori's WebView
  (no check shown): "Network request failed, after 4 s ... [Nekori cookies
  for Novel Updates: Cloudflare pass no before, no after; signed in yes.]".
  So the WebView and the plugin share the jar (sign-in cookie seen), Nekori
  holds no pass and its WebView earns none. The 4 s (19 s on the emulator,
  where the hidden WebView got Turnstile) suggests the hidden WebView is not
  challenged either. Novel Updates cannot work in Nekori through plugin
  requests; it needs a WebView fetch for plugins in Nekori (no plugin API
  for one in 0.1.3 or on main at 876c67d).
- Emulator (`organizer-test`, Android 14, WebView 113, this machine's
  connection): LNReader 2.1.4 with the official plugin showed "No results
  found" and its WebView a Turnstile box (left unticked); Nekori 0.1.3 with
  Novel Updates-P 1.0.1 from a local copy of the repo ended after 19 s with
  "Cloudflare pass no before, no after; signed in no". Nekori's log shows its
  hidden WebView loading the Turnstile. Nekori 0.1.3 is still installed there.

- Owner's phone, 2026-12-03, LNReader 2.1.4 with novelupdatesp 1.0.2: after
  the owner passed Cloudflare's check in LNReader's WebView the browse list
  loaded, but every novel ended in LNReader's "Unable to load novel" (its
  release build logs no plugin error). With Nekori already out, the plugin was
  removed on the owner's instruction. novelupdatesp, its generator
  `scripts/make_novelupdates.js` and `test/novelupdates_test.js` are in git
  history (last in commit 4a202df).

### kdtnovels.net (kdtnovelsp)
Since 2026-12-03 the reader API (`POST api/reader/session/`, then
`api/reader/chapter/<slug>/`) refuses non-browser clients: from a PC HTTP 403
`{"code":"reader_ticket_invalid","message":"A supported browser with
JavaScript is required."}`, in Nekori on a phone a 4xx with "Reload this page
and try again." (the official plugin shows that for every chapter, in both
apps). The chapter page `https://kdtnovels.net/<chapter slug>/` still renders
the text in a real WebView, in `div.text-content` (an `h1` and plain `p`s, no
hidden copies or invisible marks; checked in Nekori's WebView on the phone over
DevTools). Its scripts come from kdtnovels.net plus Cloudflare's analytics
beacon; no ads. A locked chapter's page shows "This chapter is locked" and an
unlock offer instead of `div.text-content`.

So kdtnovelsp (patch edits) still tries the API, and on a 4xx from the session
or a 403 / `reader_ticket_invalid` from the chapter request returns, in Nekori,
a placeholder `div.kdt-reader[data-kdt-page]`; elsewhere it throws a message
saying why and what to do. `public/static/src/en/kdtnovelsp/reader.js`
(customJS, made from Fenrir's) loads the page in a sandboxed same-origin frame
of Nekori's reader, lets in scripts only from kdtnovels.net and
challenges.cloudflare.com, shows the page to the person after 12 s without
text, reports a locked page, and puts the cleaned text in place.
`test/kdt_reader_test.js` holds both to a stand-in site. Seen working in Nekori
on the phone 2026-12-03 (prologue, 12,990 characters).

## Removed sites
- **noicetranslations.com** (2026-12-03, owner's instruction): the site does
  not load, on the owner's phone with mobile data too. noicetranslationsp is
  in git history.
- **novelupdates.com** (2026-12-03, owner's instruction): see its note above.
- **genesistudio.com, penguin-squad.com** (2026-12-02, on the owner's
  instruction): the official LNReader repository has plugins for them.
- **wuxiaworld.site** was removed on 2026-12-02 for the same reason and is back
  since 2026-12-03 (2.0.0, same id): the site was rebuilt and
  the official plugin gets HTTP 404 from it.
- **curspe.com** was removed on 2026-11-13 (connections refused) and is back
  since 2026-12-02 (reachable again; new plugin).
- **zetrotranslation.com** (2026-11-13): retired by its owners; the site points
  to konkon.ink, which the official repository covers (its plugin passes).
- Earlier: royalroad, novelfull, hangukhub (see git history).
- Not built: wuxiaworld.com (commercial, paywalled, terms forbid
  republication); cyborg-tl.com and asianovel.net (Cloudflare managed challenge).

## Testing
- `test/harness.js` runs a plugin against its live site with the same library
  shims and filter values the app provides; `--hide-locked` and `--filters`
  exercise the settings. A run that ends in a WebView message means the site
  needs a person's check, not that the plugin is broken.
- `harness.js --nekori` loads a plugin as Nekori would (its `@nekori` modules
  present); `check.sh --live` passes it to plugins that look for them.
- Run by `check.sh`: `test/fenrir_reader_test.js` (Chromium, local stand-in
  site), `test/kdt_reader_test.js` (Chromium, local stand-in site),
  `test/sites_test.js` (NovelScroll, WeebsRead), `test/templates_test.js` (the
  Madara and LightNovelWP templates), `test/wuxiaworldsite_test.js` (stand-in
  pages, offline), `test/patched_test.js` (the fixed official plugins, and
  Nekori's paged-plugin rule), `scripts/check_manifest.py`,
  `scripts/make_icons.py --check` and `scripts/make_patched.js build --check`.
- Node is not Nekori. Before a plugin counts as working it is opened in Nekori
  on a phone: browse, open a novel, read a chapter. Nekori's rules that LNReader
  lacks (a paged plugin's `totalPages`, a whole manifest refused for one bad
  entry) show only there.
- `./check.sh` runs every offline check; `--live` adds every plugin;
  `--release` counts a skipped check as a failure.

## Conventions
- `getPath()` is protocol-agnostic.
- Chapter lists are de-duplicated and numerically ordered.
- A plugin must not list chapters it cannot open; verify `parseChapter` returns
  real text (>400 chars) before considering a site done.
- Never change a plugin's library path format: saved novels and reading
  progress are keyed by it.
