# Novel plugin repository (Nekori and LNReader)

A plugin repository in the layout of the official `lnreader-plugins` repo, for
[Nekori](https://github.com/Yuneko-dev/Nekori) and
[LNReader](https://www.lnreader.app/).

## Add it

```
https://raw.githubusercontent.com/8Chronicle8/reader-repos/main/repo/.dist/plugins.min.json
```

- **Nekori:** Settings → Browse → Novel extension repos → add the URL.
- **LNReader:** Browse → gear icon → **Add repository**.

## Run your own copy

Fork the repository, then rebuild the manifest against your fork so every
plugin URL points at it:
`python3 lnrepo.py build --github <you>/<repo> --branch main --subdir repo`.
Nekori refuses a manifest whose entries lack `iconUrl`, so keep the icons
(`tools/make_icons.py`) and do not pass `--no-icons`.

## Layout

```
.dist/
  plugins.min.json      manifest served to the apps (minified)
  plugins.json          same, pretty-printed for diffs
icons/
  <id>.png              plugin icons (drawn by tools/make_icons.py)
src/plugins/english/
  <id>.js               plugin source (plain CommonJS, LNReader v3 API)
static/<id>/
  reader.js, reader.css reader script/stylesheet installed with a plugin
filters/
  <id>.json             filter data for template plugins
```

## Plugins

| Plugin | Site | Type |
|---|---|---|
| Boti Translation-P | botitranslation.com | StoryWave JSON API |
| Bright Novels-P | brightnovels.com | Laravel + Inertia.js SPA |
| Curspe-P | curspe.com | WordPress (JormunTL theme), HTML |
| Doby Translations-P | dobytranslations.com | LightNovelWP |
| Fenrir Realm-P | fenrirealm.com | SvelteKit JSON API; chapters read from the site's reader page |
| NovelDex-P | noveldex.io | Next.js App Router RSC |
| Noice Translations-P | noicetranslations.com | Madara |
| Novel Updates-P | novelupdates.com | the official LNReader plugin, with clearer Cloudflare messages |
| Novellunar-P | novellunar.com | Next.js App Router RSC |
| NovelScroll-P | novelscroll.com | WordPress (GeneratePress), HTML |
| Primodial Translation-P | primodialtranslation.com | LightNovelWP |
| TapToTale-P | taptotale.com | WordPress (category=novel) |
| The Sun Is Cold-P | thesuniscold.translatednovels.com | WordPress REST |
| WeebsRead-P | www.weebsread.com | Blogger JSON feeds |

Paid/subscriber chapters are shown with a 🔒 and cannot be read without
unlocking them on the site. Setup notes for Fenrir Realm and Novel Updates are
in the [main README](../README.md).

## Generated with

The `lnrepo.py` tool in the parent project. It auto-detects the site type
(WordPress themes, Next.js, generic SPA+API, or generic HTML) and generates
a matching plugin, then builds this `.dist/` manifest.

## Disclaimer

Independent, community-built plugins — **not affiliated with or endorsed by**
Nekori, LNReader or any of the source websites. This repository hosts plugin
**code only**; it does not host, store, or redistribute any novel content —
plugins fetch pages directly from each site on the user's device. Paid or
subscriber chapters are marked 🔒 and are never bypassed. Source-site owners
can request removal by opening an
[issue](https://github.com/8Chronicle8/reader-repos/issues/new); sites removed
at their owners' request are not re-added. Novel Updates-P contains code from
the official LNReader plugin (MIT License, Copyright (c) 2021 Rajarshee
Chatterjee; notice in the file). Provided as is, for personal use (MIT License).
