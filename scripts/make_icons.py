#!/usr/bin/env python3
"""Draw a plugin icon for every plugin in plugins/sources.json.

  python3 scripts/make_icons.py --font <bold .ttf> [--check]

Each icon is written to public/static/src/<language code>/<id>/icon.png, where
the official lnreader-plugins repository keeps its icons.

Nekori refuses a repository whose manifest entries lack a non-blank iconUrl,
so every plugin needs an icon file. The icons are drawn here (initials on a
coloured tile) rather than copied from the sites: a site's logo is not ours to
redistribute. The colour comes from the plugin id, so an icon only changes
when its plugin's id or name does.

--check draws into memory and exits non-zero when a file is missing or
differs from what would be drawn (check.sh runs this).
"""
import argparse
import colorsys
import hashlib
import io
import json
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SOURCES = os.path.join(ROOT, "plugins", "sources.json")
ICON_ROOT = os.path.join(ROOT, "public", "static", "src")
LANG_CODES = {"English": "en"}  # as in scripts/lnrepo.py
SIZE = 128
STOPWORDS = {"the", "a", "an", "of"}


def initials(name):
    # Every plugin here is "<site> (<apps it works in>)"; the site is what
    # tells them apart.
    base = re.sub(r"\s*\([^)]*\)\s*$", "", name)
    # "NovelDex" and "NovelLunar" would both draw "N": a capital inside a
    # word starts a new word.
    spaced = "".join(" " + c if c.isupper() and i and base[i - 1].islower() else c for i, c in enumerate(base))
    words = [w for w in spaced.replace(".", " ").split() if w]
    meaningful = [w for w in words if w.lower() not in STOPWORDS] or words
    if not meaningful:
        raise ValueError(f"plugin name {name!r} has no letters to draw")
    if len(meaningful) == 1:
        return meaningful[0][0].upper()
    return (meaningful[0][0] + meaningful[1][0]).upper()


def colour(plugin_id):
    hue = int.from_bytes(hashlib.sha256(plugin_id.encode()).digest()[:2], "big") / 65535
    r, g, b = colorsys.hls_to_rgb(hue, 0.38, 0.55)
    return int(r * 255), int(g * 255), int(b * 255), 255


def draw(plugin_id, name, font_path):
    img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, SIZE - 1, SIZE - 1), radius=SIZE // 5, fill=colour(plugin_id))
    text = initials(name)
    font = ImageFont.truetype(font_path, 64 if len(text) == 1 else 52)
    left, top, right, bottom = d.textbbox((0, 0), text, font=font)
    x = (SIZE - (right - left)) / 2 - left
    y = (SIZE - (bottom - top)) / 2 - top
    d.text((x, y), text, font=font, fill=(255, 255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--font", required=True, help="a bold TrueType font, e.g. DejaVuSans-Bold.ttf")
    ap.add_argument("--check", action="store_true", help="verify instead of writing")
    args = ap.parse_args()
    if not os.path.isfile(args.font):
        sys.exit(f"font not found: {args.font}")
    plugins = json.load(open(SOURCES, encoding="utf-8"))["plugins"]
    if not plugins:
        sys.exit(f"no plugins in {SOURCES}")
    problems = []
    for p in plugins:
        png = draw(p["id"], p["name"], args.font)
        if p["lang"] not in LANG_CODES:
            sys.exit(f"{p['id']}: no folder code for language {p['lang']!r}")
        path = os.path.join(ICON_ROOT, LANG_CODES[p["lang"]], p["id"], "icon.png")
        if args.check:
            if not os.path.isfile(path):
                problems.append(f"{p['id']}: {path} is missing")
            elif open(path, "rb").read() != png:
                problems.append(f"{p['id']}: {path} differs from the drawn icon (run make_icons.py)")
            continue
        os.makedirs(os.path.dirname(path), exist_ok=True)
        tmp = path + ".tmp"
        with open(tmp, "wb") as f:
            f.write(png)
        os.replace(tmp, path)
        print(f"wrote {path} ({initials(p['name'])})")
    ids = {p["id"] for p in plugins}
    for code in sorted(os.listdir(ICON_ROOT)) if os.path.isdir(ICON_ROOT) else []:
        for pid in sorted(os.listdir(os.path.join(ICON_ROOT, code))):
            if pid not in ids and os.path.isfile(os.path.join(ICON_ROOT, code, pid, "icon.png")):
                problems.append(f"src/{code}/{pid}/icon.png: icon for a plugin that is not in sources.json")
    for line in problems:
        print("FAIL " + line)
    if problems:
        sys.exit(1)
    if args.check:
        print(f"{len(plugins)} icons match")


if __name__ == "__main__":
    main()
