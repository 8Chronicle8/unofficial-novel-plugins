# Unofficial novel plugins

**Personally made plugins. Not affiliated with, endorsed by, or part of the
[Nekori](https://github.com/Yuneko-dev/Nekori) project or the
[LNReader](https://github.com/LNReader/lnreader) project** (nor its official
[lnreader-plugins](https://github.com/LNReader/lnreader-plugins) repository).
Please do not report problems with these plugins to either project.

Novel plugins for LNReader and Nekori: fixed versions of official LNReader
plugins that fail against their site today or in Nekori, and plugins for sites
the official repository does not have. The layout follows lnreader-plugins.

## Add it

```
https://raw.githubusercontent.com/8Chronicle8/unofficial-novel-plugins/main/.dist/plugins.min.json
```

- **Nekori:** Settings → Browse → Novel extension repos → Add.
- **LNReader:** More → Settings → Repositories → Add.

## Names

Each plugin's name says which apps it was seen working in, opening a novel
and reading a chapter (LNReader 2.1.4 and Nekori 0.1.3, 2026-12-03):

- `<site> (LNReader and Nekori)`: works in both.
- `<site> (Nekori)`: works in Nekori only; the plugin says why when opened in LNReader.

Every plugin has its own id, so it installs next to the official plugin for
the same site; `check.sh` makes sure no id repeats an official one. Nekori
refuses a whole repository when one plugin in it has no icon or breaks another
of its rules; `check.sh` holds the manifest to them.

## Fixed official plugins

Sites the official repository also has, where its plugin fails in Nekori or
against the site today, or lacks what these add.

| Plugin | Site | What is different | Filters |
|---|---|---|---|
| BloodcoreTL (LNReader and Nekori) | bloodcoretl.com | chapter text moved to a new block on the site | none: one novel |
| BoonNovel (LNReader and Nekori) | reader.boondollars.com | Nekori refused every novel (see below) | none |
| Divine Dao Library (LNReader and Nekori) | www.divinedaolibrary.com | the site moved to the Fictioneer theme; made from the official Fictioneer template | none |
| Dragonholic (LNReader and Nekori) | dragonholictranslations.com | "Hide locked chapters": the official plugin marks premium chapters but cannot hide them | none |
| Fenrir Realm (Nekori) | fenrirealm.com | own plugin: chapters are read through the site's own reader page, hide locked chapters | sort, status, genres |
| NovelDex (LNReader and Nekori) | noveldex.io | own plugin: the site's JSON API with every browse filter, hide locked chapters | sort, type, status, origin, genre/tag include+exclude, chapters |
| Indra Translations (LNReader and Nekori) | indratranslations.com | "Hide locked chapters": the official plugin marks locked chapters but cannot hide them | the official plugin's |
| KDT Novels (Nekori) | kdtnovels.net | chapters are read through the site's own chapter page (see below); "Hide locked chapters" | the official plugin's |
| Nightjar Reads (LNReader and Nekori) | nightjarreads.com | the site's new chapter format; free chapters no longer taken for locked | none: 18 novels |
| Novelight (LNReader and Nekori) | novelight.net | the whole chapter list at once (the official plugin shows it in pages of 50, one at a time) | the official plugin's |
| Royal Road (LNReader and Nekori) | www.royalroad.com | Nekori refused every novel (see below) | the official plugin's |
| We Tried TLS (LNReader and Nekori) | wetriedtls.com | "Hide locked chapters": the official plugin marks paid chapters but cannot hide them | the official plugin's |
| WuxiaWorld.Site (LNReader and Nekori) | wuxiaworld.site | rewritten for the rebuilt site | sort, status, type, original language, genres |

## Plugins not in the official repository

| Plugin | Site | Filters | Hide locked chapters |
|---|---|---|---|
| Boti Translation (LNReader and Nekori) | botitranslation.com | sort (popular, translations, words, updated), genre, status | yes |
| Bright Novels (LNReader and Nekori) | brightnovels.com | sort (trending, newest, updated, title), status, genres, tags (typed) | yes |
| Curspe (LNReader and Nekori) | curspe.com | sort, status, language, minimum chapters, genres (all of) | yes |
| Doby Translations (LNReader and Nekori) | dobytranslations.com | genre, type, status, order | – (paid chapters are not listed) |
| Novellunar (LNReader and Nekori) | novellunar.com | sort (ranking, latest) | – |
| NovelScroll (LNReader and Nekori) | novelscroll.com | none: the site lists every novel on one page | – (premium chapters are on Patreon, not listed) |
| Primodial Translation (LNReader and Nekori) | primodialtranslation.com | genre, type, status, order | – (paid chapters are not listed) |
| TapToTale (LNReader and Nekori) | taptotale.com | sort (chapters, title, newest); the site has no genres or tags | – |
| The Sun Is Cold (LNReader and Nekori) | thesuniscold.translatednovels.com | sort (title); four novels, no genre or status data | – |
| WeebsRead (LNReader and Nekori) | www.weebsread.com | show: all, featured, translation completed, translation dropped | – |

"Hide locked chapters" is in each plugin's settings. Locked (paid) chapters are
listed with a 🔒 and are never unlocked: the plugins read only what a site
serves to any visitor. Fenrir Realm, NovelDex, Dragonholic, Indra Translations,
KDT Novels and We Tried TLS have the setting too.

## Not included: the site does not work (2026-12-03)

| Site | Why |
|---|---|
| Noice Translations | the site does not load, on a phone's mobile data too (this repository had a plugin for it until 2026-12-03) |
| SleepyTranslations | the site does not load, on a phone's mobile data too |
| Novel Updates | Cloudflare refuses the apps' requests: Nekori never gets a pass, and in LNReader novels do not open even after the check is passed in WebView (this repository had a plugin for it until 2026-12-03) |
| LibRead | the chapter list does not load (HTTP 403) |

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
- **KDT Novels** (since 2026-12-03) gives chapter text only to its own chapter
  page: its reader API refuses anything that is not a full browser running the
  page's script, and the official plugin fails every chapter with "Reload this
  page and try again". In Nekori this plugin does what it does for Fenrir
  Realm: the site's own chapter page loads in a frame of the reader, in a real
  WebView on your device, and the plugin takes the text it shows; nothing is
  imitated. Keep **Use plugin custom JavaScript** on. A locked chapter says it
  is locked; unlock it on kdtnovels.net. In LNReader the plugin says why it
  cannot read the chapter; browsing and chapter lists work there.
- **Novellunar** is behind a Cloudflare check; pass it once in WebView (in LNReader it passed by itself there).
- **Curspe** premium chapters are listed with a 🔒 and say so when opened;
  unlock them on curspe.com (signed in through WebView), then reload.
- **NovelScroll** runs a "Checking your browser..." test on every visitor that
  calls itself a browser, and serves its pages to other programs. So the
  plugin tells the site its own name (`NovelScroll-plugin/<version>`, with a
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
  make_icons.py, check_manifest.py, private_common.*, ...
test/                       live harness and offline tests
check.sh                    every check, one verdict
```

## Working on the plugins

```sh
./setup.sh                                          # test dependencies (node modules)
python3 scripts/lnrepo.py add <url> --name "Name (LNReader and Nekori)"   # generate a plugin for a new site
python3 scripts/lnrepo.py filters <id>              # read a LightNovelWP site's filter form
python3 scripts/lnrepo.py regen <id>                # re-emit a template plugin
python3 scripts/private_common.py sync              # shared plugin code (hide locked chapters)
node scripts/make_patched.js build                  # fixed official plugins from scripts/patches/
python3 scripts/make_icons.py --font /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
python3 scripts/lnrepo.py build --github 8Chronicle8/unofficial-novel-plugins --branch main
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

These are **personally made plugins**, written and kept up by one person for
their own reading. They are **not affiliated with, endorsed by, or connected
to** the Nekori project, the LNReader project, or any site the plugins read
from; "Nekori" and "LNReader" are named only to say which apps the plugins
were tested in. Problems with these plugins belong here, not with either
project.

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
  plugin removed, open an [issue](https://github.com/8Chronicle8/unofficial-novel-plugins/issues/new)
  and it will be removed promptly; sites removed at their owners' request are
  not re-added.
- Provided **as is**, for personal use, under the [MIT License](LICENSE). Users
  are responsible for complying with the terms of service and laws that apply to
  what they access.
