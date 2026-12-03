# Nekori plugins

Novel plugins for [Nekori](https://github.com/Yuneko-dev/Nekori): fixed versions
of official LNReader plugins that fail in Nekori or against their site today,
and plugins for sites the official
[lnreader-plugins](https://github.com/LNReader/lnreader-plugins) repository
does not have. The layout follows lnreader-plugins.

## Add it

Settings → Browse → Novel extension repos → add:

```
https://raw.githubusercontent.com/8Chronicle8/reader-repos/main/.dist/plugins.min.json
```

Every plugin is named `Nekori: <site>` and has its own id, so it installs next
to the official plugin for the same site; `check.sh` makes sure no id repeats
an official one. Nekori refuses a whole repository when one plugin in it has
no icon or breaks another of its rules; `check.sh` holds the manifest to them.

## Fixed official plugins

Sites the official repository also has, where its plugin fails in Nekori or
against the site today, or lacks what these add.

| Plugin | Site | What is different | Filters |
|---|---|---|---|
| Nekori: BloodcoreTL | bloodcoretl.com | chapter text moved to a new block on the site | none: one novel |
| Nekori: BoonNovel | reader.boondollars.com | Nekori refused every novel (see below) | none |
| Nekori: Divine Dao Library | www.divinedaolibrary.com | the site moved to the Fictioneer theme; made from the official Fictioneer template | none |
| Nekori: Dragonholic | dragonholictranslations.com | "Hide locked chapters": the official plugin marks premium chapters but cannot hide them | none |
| Nekori: Fenrir Realm | fenrirealm.com | own plugin: chapters are read through the site's own reader page, hide locked chapters | sort, status, genres |
| Nekori: NovelDex | noveldex.io | own plugin: the site's JSON API with every browse filter, hide locked chapters | sort, type, status, origin, genre/tag include+exclude, chapters |
| Nekori: Indra Translations | indratranslations.com | "Hide locked chapters": the official plugin marks locked chapters but cannot hide them | the official plugin's |
| Nekori: KDT Novels | kdtnovels.net | "Hide locked chapters": the official plugin marks paid chapters but cannot hide them | the official plugin's |
| Nekori: Nightjar Reads | nightjarreads.com | the site's new chapter format; free chapters no longer taken for locked | none: 18 novels |
| Nekori: Noice Translations | noicetranslations.com | own plugin (Madara template): filters, hide locked chapters, says why a list is empty | genre, status, author, artist, year, adult, order |
| Nekori: Novel Updates | novelupdates.com | says what Nekori's Cloudflare cookies show (see below) | the official plugin's |
| Nekori: Novelight | novelight.net | the whole chapter list at once (the official plugin shows it in pages of 50, one at a time) | the official plugin's |
| Nekori: Royal Road | www.royalroad.com | Nekori refused every novel (see below) | the official plugin's |
| Nekori: We Tried TLS | wetriedtls.com | "Hide locked chapters": the official plugin marks paid chapters but cannot hide them | the official plugin's |
| Nekori: WuxiaWorld.Site | wuxiaworld.site | rewritten for the rebuilt site | sort, status, type, original language, genres |

## Plugins not in the official repository

| Plugin | Site | Filters | Hide locked chapters |
|---|---|---|---|
| Nekori: Boti Translation | botitranslation.com | sort (popular, translations, words, updated), genre, status | yes |
| Nekori: Bright Novels | brightnovels.com | sort (trending, newest, updated, title), status, genres, tags (typed) | yes |
| Nekori: Curspe | curspe.com | sort, status, language, minimum chapters, genres (all of) | yes |
| Nekori: Doby Translations | dobytranslations.com | genre, type, status, order | – (paid chapters are not listed) |
| Nekori: Novellunar | novellunar.com | sort (ranking, latest) | – |
| Nekori: NovelScroll | novelscroll.com | none: the site lists every novel on one page | – (premium chapters are on Patreon, not listed) |
| Nekori: Primodial Translation | primodialtranslation.com | genre, type, status, order | – (paid chapters are not listed) |
| Nekori: TapToTale | taptotale.com | sort (chapters, title, newest); the site has no genres or tags | – |
| Nekori: The Sun Is Cold | thesuniscold.translatednovels.com | sort (title); four novels, no genre or status data | – |
| Nekori: WeebsRead | www.weebsread.com | show: all, featured, translation completed, translation dropped | – |

"Hide locked chapters" is in each plugin's settings. Locked (paid) chapters are
listed with a 🔒 and are never unlocked: the plugins read only what a site
serves to any visitor. Fenrir Realm, NovelDex, Noice Translations, Dragonholic, Indra
Translations, KDT Novels and We Tried TLS have the setting too.

## Notes on some sites

- **Royal Road, BoonNovel.** The official plugins have `parsePage` but give
  no `totalPages`; Nekori then refuses the novel ("parseNovel returned invalid
  totalPages undefined for a paged plugin") and shows "0 chapters". These give
  `totalPages: 1`. Leave Royal Road's "volume view" setting off: with it, its
  pages are volume names, which Nekori refuses.
- **Fenrir Realm** gives chapter text only to its own reader page, which runs
  the site's check in the browser for every chapter. The plugin has that page
  do the reading, in a real WebView on your device, and takes the text it
  shows; nothing is solved or imitated by the plugin.
  - Leave Settings → Advanced → Novel WebView → **Network request handling**
    at its default, "Application network interceptor": with "Load HTTP and
    HTTPS resources directly in WebView" Nekori crashed on a phone when
    opening Fenrir chapters. Keep **Use plugin custom JavaScript** and **Use
    plugin custom CSS** on (reader settings; both on by default).
  - A chapter opens with "Loading this chapter from Fenrir Realm's reader
    page…", and the text replaces it after a few seconds. If the page wants a
    person (its "Confirm you're human to continue reading" box, another check,
    a sign-in), it is shown in the chapter so you can complete it there; you
    have three minutes once it asks. A downloaded Fenrir chapter holds only
    that note and loads the text when opened online.
  - The page may load scripts only from fenrirealm.com and Cloudflare's
    checker, so the site's ads do not run in the reader.
  - Locked (paid) chapters say they are locked; unlock them on the site.
- **Novel Updates** challenges apps with Cloudflare. Nekori gets through only
  with a Cloudflare pass that its own WebView earned. When Cloudflare
  challenges a request, Nekori deletes its pass and tries the check in a hidden
  WebView, which cannot tick a box; the official plugin then shows only
  "Network request failed". This plugin says what Nekori's cookies showed, e.g.
  `[Nekori cookies for Novel Updates: Cloudflare pass no before, no after;
  signed in yes.]`, and what can help: if Cloudflare's check appears when you
  open Novel Updates in WebView, pass it and refresh. If WebView opens Novel
  Updates with no check and the message still says "Cloudflare pass no", Novel
  Updates cannot be read in Nekori until Nekori can fetch through its WebView.
- **Novellunar** is behind a Cloudflare check; pass it once in WebView.
- **Curspe** premium chapters are listed with a 🔒 and say so when opened;
  unlock them on curspe.com (signed in through WebView), then reload.
- **NovelScroll** runs a "Checking your browser..." test on every visitor that
  calls itself a browser, and serves its pages to other programs. So the
  plugin tells the site its own name (`Nekori-NovelScroll/<version>`, with a
  link to this repository) instead of a browser's; it passes no test. If the
  site ever shows its check to the plugin too, the plugin says so.
- **Bright Novels** can route through a proxy you run
  ([scripts/cf-worker.js](scripts/cf-worker.js)); set it in the plugin's
  settings if the site refuses the app's connections.

A list of 20 or more novels that is complete on one page (NovelScroll,
WeebsRead, some search results) ends with a "No results found" bar: Nekori asks
for a second page and the plugin has none. The list above it is complete.

## Layout

```
.dist/
  plugins.min.json          the manifest Nekori reads
  plugins.json              the same, pretty-printed
plugins/
  english/<id>.js           plugin code (CommonJS, LNReader plugin API)
  sources.json              the plugins this repository has: id, name, site, version, how made
  filters/<id>.json         browse filters of template plugins
public/static/src/en/<id>/
  icon.png                  plugin icon (drawn by scripts/make_icons.py)
  reader.js, reader.css     reader script/stylesheet a plugin installs with it
scripts/
  lnrepo.py                 plugin generator and manifest builder
  make_patched.js           fixed official plugins: official source + named edits
  patches/, upstream/       those edits, and the official sources converted to JS (MIT)
  make_novelupdates.js      the Novel Updates plugin, made the same way
  make_icons.py, check_manifest.py, private_common.*, ...
test/                       live harness and offline tests
check.sh                    every check, one verdict
```

## Working on the plugins

```sh
./setup.sh                                          # test dependencies (node modules)
python3 scripts/lnrepo.py add <url> --name "Nekori: Name"   # generate a plugin for a new site
python3 scripts/lnrepo.py filters <id>              # read a LightNovelWP site's filter form
python3 scripts/lnrepo.py regen <id>                # re-emit a template plugin
python3 scripts/private_common.py sync              # shared plugin code (hide locked chapters)
node scripts/make_patched.js build                  # fixed official plugins from scripts/patches/
node scripts/make_novelupdates.js build             # Nekori: Novel Updates
python3 scripts/make_icons.py --font /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
python3 scripts/lnrepo.py build --github 8Chronicle8/reader-repos --branch main
./check.sh --live                                   # every check, one verdict
```

Run one plugin against its live site:

```sh
cd test && node harness.js ../plugins/english/<id>.js [search] [--hide-locked] [--filters '<json>'] [--nekori]
```

To serve your own copy, fork the repository and rebuild the manifest with
`--github <you>/<repo>` so every URL points at the fork. Notes on each site
are in [DEVELOPMENT.md](DEVELOPMENT.md); what changed and why is in
[CHANGES.md](CHANGES.md).

## Disclaimer

This is an independent, community-built project. It is **not affiliated with,
endorsed by, or connected to** Nekori, LNReader, or any site the plugins read
from.

- **No third-party content is hosted here.** The repository holds plugin
  *code*. Plugins fetch from each site on the user's own device at read time;
  nothing is stored, copied, or redistributed here.
- **Access controls are respected.** Paid or subscriber-only chapters are marked
  🔒 and never unlocked; checks a site asks a person to complete are left to the
  person.
- **Official code.** The fixed official plugins contain code from the official
  LNReader plugins (MIT License); each file's header names its source and
  carries the notice.
- **Removal / takedown.** If you own or represent a source site and want its
  plugin removed, open an [issue](https://github.com/8Chronicle8/reader-repos/issues/new)
  and it will be removed promptly; sites removed at their owners' request are
  not re-added.
- Provided **as is**, for personal use, under the [MIT License](LICENSE). Users
  are responsible for complying with the terms of service and laws that apply to
  what they access.
