# reader-repos

Extension repositories for three open-source reader apps, plus tools to
generate, test and back them up:

| App | What is here | Add this URL in the app |
|---|---|---|
| [Nekori](https://github.com/Yuneko-dev/Nekori), [LNReader](https://github.com/LNReader/lnreader) | 12 novel-site plugins (`repo/`) | `https://raw.githubusercontent.com/8Chronicle8/reader-repos/main/repo/.dist/plugins.min.json` |
| [Anikku](https://github.com/komikku-app/anikku) | patched anime extensions (`anikku/`) | `https://raw.githubusercontent.com/8Chronicle8/reader-repos/main/anikku/patched/index.min.json` |
| LNReader, Anikku, [Mihon](https://github.com/mihonapp/mihon) | mirrors of the official repositories | see [mirrors/README.md](mirrors/README.md) |

- **Nekori:** Settings → Browse → Novel extension repos → add the URL. Nekori
  refuses a repository if any plugin in it has no icon; `check.sh` holds the
  manifest to Nekori's rules.
- **LNReader:** Settings → Repositories → Add (the plugin names end in `-P`, so
  they sit next to the official plugins).
- **Anikku:** Settings → Browse → Extension repos → Add. Anikku only accepts a
  URL ending in `/index.min.json`; it finds `apk/` and `icon/` next to it.

## Novel plugins (Nekori and LNReader)

| Plugin | Site | Filters | Hide locked chapters |
|---|---|---|---|
| BloodcoreTL-P | bloodcoretl.com | none: one novel | – |
| BoonNovel-P | reader.boondollars.com | none | – |
| Boti Translation-P | botitranslation.com | sort (popular, translations, words, updated), genre, status | yes |
| Bright Novels-P | brightnovels.com | sort (trending, newest, updated, title), status, genres, tags (typed) | yes |
| Curspe-P | curspe.com | sort, status, language, minimum chapters, genres (all of) | yes |
| Divine Dao Library-P | www.divinedaolibrary.com | none (the official template's) | – |
| Doby Translations-P | dobytranslations.com | genre, type, status, order | – (paid chapters are not listed) |
| Fenrir Realm-P | fenrirealm.com | sort, status, genres | yes |
| NovelDex-P | noveldex.io | sort, type, status, origin, genre/tag include+exclude, chapters | yes |
| Nightjar Reads-P | nightjarreads.com | none: 18 novels | – (a locked chapter says so) |
| Noice Translations-P | noicetranslations.com | genre, status, author, artist, year, adult, order | yes |
| Novel Updates-P | novelupdates.com | the official plugin's (sort, order, language, type, genres, reading lists, status) | – |
| Novellunar-P | novellunar.com | sort (ranking, latest) | – |
| NovelScroll-P | novelscroll.com | none: the site lists every novel on one page | – (premium chapters are on Patreon, not listed) |
| Primodial Translation-P | primodialtranslation.com | genre, type, status, order | – (paid chapters are not listed) |
| Royal Road-P | www.royalroad.com | the official plugin's (keyword, author, genres, tags, warnings, pages, rating, status, order, type) | – |
| TapToTale-P | taptotale.com | sort (chapters, title, newest); the site has no genres or tags | – |
| The Sun Is Cold-P | thesuniscold.translatednovels.com | sort (title); four novels, no genre or status data | – |
| WeebsRead-P | www.weebsread.com | show: all, featured, translation completed, translation dropped | – |
| WuxiaWorld.Site-P | wuxiaworld.site | sort, status, type, original language, genres | – |

Genesis Studio and Penguin Squad were removed on 2026-12-02: the official
LNReader repository has plugins for them; use those. WuxiaWorld.Site-P was
removed then too and is back since 2026-12-03 as 2.0.0: the site was rebuilt
and the official plugin no longer reads it (HTTP 404).
BloodcoreTL-P, Divine Dao Library-P and Nightjar Reads-P are the official
plugins (or, for Divine Dao Library, the official Fictioneer template) with
small fixes for site changes made on 2026-12-03, until the official ones are
fixed. Royal Road-P and BoonNovel-P are the official plugins made to open
novels in Nekori, which refuses the official ones (see DEVELOPMENT.md);
in LNReader the official ones work. All five are built by
`tools/make_patched.js` from `tools/patches/`.
No plugin here shares its id with an official plugin (`check.sh` checks), so
each installs next to the official one. NovelDex-P and Noice Translations-P
had the official ids until 2026-12-02 (now `noveldexp`, `noicetranslationsp`);
novels added from the old versions are moved over with Browse → Migrate.

"Hide locked chapters" is in each plugin's settings. Locked (paid) chapters are
listed with a 🔒 and are never unlocked: the plugins read only what a site
serves to any visitor.

Sites that need more than a plain request:

- **Fenrir Realm** gives chapter text only to its own reader page, which runs
  the site's check in the browser for every chapter. Fenrir Realm-P has that
  page do the reading, in a real WebView on your device, and takes the text it
  shows; nothing is solved or imitated by the plugin.
  - *Nekori:* leave Settings → Advanced → Novel WebView → **Network request
    handling** at its default, "Application network interceptor". With "Load
    HTTP and HTTPS resources directly in WebView" Nekori crashed on a phone
    when opening Fenrir chapters (2026-12-02); with the default they load.
    Chapters open with
    "Loading this chapter from Fenrir Realm's reader page…" and the text
    replaces it after a few seconds. Keep **Use plugin custom JavaScript** and
    **Use plugin custom CSS** on (reader settings; both on by default).
    If the page wants a person (its "Confirm you're human to continue
    reading" box, another check, a sign-in), it is shown in the chapter so you
    can complete it there; you have three minutes once it asks. A
    *downloaded* Fenrir chapter holds only that note and loads the text when
    opened online.
    The site's page runs hidden inside Nekori's reader, and its ads (vdo.ai,
    PubFuture and others) used to write themselves into the reader and keep
    running there, video ads included. Since 1.2.1 the page may load scripts
    only from fenrirealm.com and Cloudflare's checker, so no ads run in the
    reader. If Nekori still closes on a Fenrir chapter, send its crash log
    (Settings → Advanced: turn on Verbose logging, reproduce the close, then
    Dump crash logs; without Verbose logging the log holds errors only, not
    the reader script's lines): the closes seen so far were a
    crash inside Android System WebView 157 while Nekori cleaned up after the
    chapter's page process ended (DEVELOPMENT.md).
  - *LNReader:* chapters are read in its hidden WebView when the app has
    `fetchViaWebview` (added to LNReader on 2026-11-16, after 2.1.4); older versions say
    so and you read Fenrir chapters in WebView.
  - Locked (paid) chapters say they are locked; unlock them on the site.
- **Novel Updates** challenges apps with Cloudflare. An app gets through only
  with a Cloudflare pass (the `cf_clearance` cookie) that its own WebView
  earned by passing the check, and that Cloudflare then accepts on the app's
  requests.
  - *LNReader:* open Novel Updates in WebView (globe icon), pass the check,
    go back and refresh.
  - *Nekori:* when Cloudflare challenges a request, Nekori deletes its pass
    and tries the check in a hidden WebView, which cannot tick a box; the
    official plugin then shows only "Network request failed". Novel Updates-P
    says instead what Nekori's cookies showed, e.g. `[Nekori cookies for Novel
    Updates: Cloudflare pass no before, no after; signed in yes.]`, and what
    can help: if Cloudflare's check appears when you open Novel Updates in
    WebView, pass it and refresh. If WebView opens Novel Updates with no check
    and the message still says "Cloudflare pass no", Nekori got no pass that
    way, and Novel Updates cannot be read in Nekori until Nekori can fetch
    through its WebView. That is what happened on a phone on 2026-12-02: no
    check in WebView, then "Cloudflare pass no before, no after; signed in
    yes", while LNReader on the same phone worked. A request for that
    feature is drafted for Nekori's developer.
  - Novel Updates-P is the official plugin with these messages added (MIT,
    see the file's header); it installs next to the official one.
- **Novellunar** is behind a Cloudflare check; pass it once in WebView.
- **Curspe** premium chapters are listed with a 🔒 and say so when opened;
  unlock them on curspe.com (signed in through WebView), then reload.
- **NovelScroll** runs a "Checking your browser..." test on every visitor that
  calls itself a browser, and serves its pages to other programs. So
  NovelScroll-P tells the site its own name (`NovelScroll-P/<version>`, with a
  link to this repository) instead of the app's browser name; it passes no
  test. If the site ever shows its check to the plugin too, the plugin says so;
  WebView (globe icon) still opens the site.

In Nekori, a list of 20 or more novels that is complete on one page
(NovelScroll, WeebsRead, some search results) ends with a "No results found"
bar: Nekori asks for a second page and the plugin has none. The list above it
is complete.

Bright Novels can optionally route through a proxy you run
([tools/cf-worker.js](tools/cf-worker.js)); set it in the plugin's settings if
the site refuses the app's connections.

## Working on the plugins

```sh
./setup.sh                                      # test dependencies (node modules)
python3 lnrepo.py add <url> --name "Name"       # generate a plugin for a new site
python3 lnrepo.py filters <id>                  # read a LightNovelWP site's filter form
python3 lnrepo.py regen <id>                    # re-emit a template plugin
python3 tools/private_common.py sync            # shared plugin code (hide locked chapters)
python3 tools/make_icons.py --font /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf   # one icon per plugin
node tools/make_novelupdates.js build            # Novel Updates-P from the official plugin + edits
python3 lnrepo.py build --github 8Chronicle8/reader-repos --branch main --subdir repo
./check.sh --live                               # every check, one verdict
```

Run one plugin against its live site:

```sh
cd test && node harness.js ../repo/src/plugins/english/<id>.js [search] [--hide-locked] [--filters '<json>'] [--nekori]
```

Notes on each site and the generator are in [DEVELOPMENT.md](DEVELOPMENT.md);
what changed and why is in [CHANGES.md](CHANGES.md).

## Layout

```
repo/                 plugin repository (what Nekori and LNReader read)
  .dist/              manifest           icons/     plugin icons (drawn by tools/make_icons.py)
  src/plugins/        plugin code        filters/   per-site filter data
  static/<id>/        reader script/stylesheet a plugin installs with it
lnrepo.py             plugin generator and manifest builder
tools/                shared plugin block, icons, manifest check, Novel Updates fork, filter extraction
  upstream/           the official Novel Updates plugin, converted to JS (MIT)
test/                 live harness, Fenrir reader test (browser), Novel Updates offline test
anikku/               Anikku repository (patched/), its build and patches
mirrors/              mirror tool for the official repositories
check.sh              all checks
```

## Disclaimer

This is an independent, community-built project. It is **not affiliated with,
endorsed by, or connected to** LNReader, Anikku, Mihon, Keiyoushi, Yūzōnō, or
any site the plugins and extensions read from.

- **No third-party content is hosted here.** The repository holds plugin and
  extension *code*. They fetch from each source site on the user's own device
  at read or watch time; nothing is stored, copied, or redistributed here. The
  mirror branches hold unmodified copies of the official repositories' published
  extension builds, which are open-source software.
- **Access controls are respected.** Paid or subscriber-only chapters are marked
  🔒 and never unlocked; checks a site asks a person to complete are left to the
  person.
- **Removal / takedown.** If you own or represent a source site and want its
  plugin removed, open an [issue](https://github.com/8Chronicle8/reader-repos/issues/new)
  and it will be removed promptly.
- Provided **as is**, for personal use, under the [MIT License](LICENSE). Users
  are responsible for complying with the terms of service and laws that apply to
  what they access.
