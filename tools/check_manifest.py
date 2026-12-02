#!/usr/bin/env python3
"""Check the built manifest against what Nekori and LNReader accept.

  python3 tools/check_manifest.py repo/.dist/plugins.min.json

Nekori (JsPluginManager.decodeRepositoryManifest, read 2026-12-02 at
Yuneko-dev/Nekori 876c67d) refuses the WHOLE repository when one entry breaks
a rule, naming only the entry's index ("plugin entry 0 is missing a nonblank
iconUrl"). The rules checked here, in its order:
  - the manifest is a non-empty JSON array of objects;
  - id, name, site, lang, version, url and iconUrl are non-blank strings;
  - the id is safe (not empty, '.', '..'; no '/', '\\' or NUL);
  - minApiVersion, when present, is a number above 0.
At install it downloads url, customJS and customCSS (absolute http(s) URLs)
and requires the plugin code's id to equal the entry's id.
Beyond Nekori: ids are unique, and every URL names a file in this repository
(the part after --prefix, default '/main/repo/'), so a push cannot publish a
manifest that points at missing files. With --official <manifest>, no id may
be one the official LNReader repository uses: an app holds one plugin per id,
so a shared id means only one of the two can be installed.
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REQUIRED = ("id", "name", "site", "lang", "version", "url", "iconUrl")
URL_KEYS = ("url", "iconUrl", "customJS", "customCSS")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("manifest", help="the built manifest, e.g. repo/.dist/plugins.min.json")
    ap.add_argument("--prefix", default="/main/repo/",
                    help="the part of each URL after which the repository path starts")
    ap.add_argument("--official", help="the official repository's manifest; its ids must not be reused")
    args = ap.parse_args()
    path, prefix = args.manifest, args.prefix
    problems = []
    official = {}
    if args.official:
        try:
            official = {p["id"]: p.get("name") for p in json.load(open(args.official, encoding="utf-8"))}
        except (OSError, ValueError, TypeError, KeyError) as e:
            sys.exit(f"FAIL {args.official}: not an official manifest ({e})")
        if not official:
            sys.exit(f"FAIL {args.official}: lists no plugins")
    try:
        entries = json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError) as e:
        sys.exit(f"FAIL {path}: not readable JSON ({e})")
    if not isinstance(entries, list) or not entries:
        sys.exit(f"FAIL {path}: must be a non-empty JSON array")
    seen = set()
    for i, e in enumerate(entries):
        where = f"entry {i}"
        if not isinstance(e, dict):
            problems.append(f"{where}: not an object")
            continue
        where = f"entry {i} ({e.get('id')!r})"
        for key in REQUIRED:
            v = e.get(key)
            if not isinstance(v, str) or not v.strip():
                problems.append(f"{where}: missing a nonblank {key}")
        pid = e.get("id")
        pid = pid if isinstance(pid, str) else ""
        if pid in ("", ".", "..") or any(c in pid for c in "/\\\0"):
            problems.append(f"{where}: unsafe id")
        if pid in seen:
            problems.append(f"{where}: id used twice")
        if pid in official:
            problems.append(f"{where}: the official plugin {official[pid]!r} uses this id too; only one can be installed")
        seen.add(pid)
        if "minApiVersion" in e and not (isinstance(e["minApiVersion"], (int, float))
                                         and not isinstance(e["minApiVersion"], bool)
                                         and e["minApiVersion"] > 0):
            problems.append(f"{where}: invalid minApiVersion")
        for key in URL_KEYS:
            v = e.get(key)
            if v is None and key in ("customJS", "customCSS"):
                continue
            if not isinstance(v, str) or not re.match(r"^https?://[^/\s]+/", v):
                problems.append(f"{where}: {key} is not an absolute http(s) URL: {v!r}")
                continue
            if prefix not in v:
                problems.append(f"{where}: {key} does not contain {prefix!r}: {v}")
                continue
            local = os.path.join(ROOT, "repo", v.split(prefix, 1)[1])
            if not os.path.isfile(local) or os.path.getsize(local) == 0:
                problems.append(f"{where}: {key} names a missing or empty file: {os.path.relpath(local, ROOT)}")
            elif key == "url":
                code = open(local, encoding="utf-8").read()
                m = re.search(r"this\.id\s*=\s*['\"]([^'\"]+)['\"]", code)
                if not m or m.group(1) != pid:
                    problems.append(f"{where}: plugin code's id is {m.group(1) if m else None!r}")
                m = re.search(r"this\.version\s*=\s*['\"]([^'\"]+)['\"]", code)
                if not m or m.group(1) != e.get("version"):
                    problems.append(f"{where}: plugin code's version is {m.group(1) if m else None!r}")
    for p in problems:
        print("FAIL " + p)
    if problems:
        sys.exit(1)
    print(f"{path}: {len(entries)} entries meet Nekori's manifest rules"
          + (f"; no id shared with {len(official)} official plugins" if official else ""))


if __name__ == "__main__":
    main()
