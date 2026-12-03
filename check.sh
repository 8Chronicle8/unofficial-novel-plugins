#!/bin/sh
# Every check in one command, one verdict.
#
#   ./check.sh             offline checks
#   ./check.sh --live      also run every plugin against its live site
#   ./check.sh --release   offline + live, and a skipped check counts as a failure
#
# OFFICIAL_MANIFEST is a copy of the official lnreader-plugins manifest
# (default ../mirror-data/lnreader/plugins/.dist/plugins.min.json), so no id
# here repeats an official one. ICON_FONT is the bold font the icons are drawn with
# (default DejaVuSans-Bold). A check that cannot run says SKIP with the
# reason, and the verdict counts it.
set -u
cd "$(dirname "$0")"
LIVE=0; RELEASE=0
for a in "$@"; do
  case "$a" in
    --live) LIVE=1 ;;
    --release) LIVE=1; RELEASE=1 ;;
    *) echo "unknown option: $a"; exit 2 ;;
  esac
done
mkdir -p logs
pass=0; fail=0; skip=0
ok()   { echo "PASS $1"; pass=$((pass + 1)); }
bad()  { echo "FAIL $1"; fail=$((fail + 1)); }
skp()  { echo "SKIP $1"; skip=$((skip + 1)); }
step() { name=$1; shift; if "$@" > "logs/check-$(echo "$name" | tr ' /' '__').log" 2>&1; then ok "$name"; else bad "$name (logs/check-$(echo "$name" | tr ' /' '__').log)"; fi; }

step "shared plugin block" python3 -I scripts/private_common.py check
for f in plugins/*/*.js; do step "syntax $(basename "$f")" node --check "$f"; done
step "manifest lists every plugin" python3 -I -c "
import json
st = {p['id']: p for p in json.load(open('plugins/sources.json'))['plugins']}
man = {p['id']: p for p in json.load(open('.dist/plugins.min.json'))}
assert st and set(st) == set(man), (sorted(st), sorted(man))
for i, p in st.items():
    assert man[i]['version'] == p['version'], i
    src = open(man[i]['url'].split('/main/', 1)[1]).read()
    assert \"this.version = '%s'\" % p['version'] in src, i + ': plugin file version differs from manifest'
    if 'iconUrl' in man[i]:
        import os
        assert os.path.isfile(man[i]['iconUrl'].split('/main/', 1)[1]), i + ': iconUrl points at a missing file'
"

step "Nekori manifest rules" python3 -I scripts/check_manifest.py .dist/plugins.min.json
OFFICIAL_MANIFEST=${OFFICIAL_MANIFEST:-../mirror-data/lnreader/plugins/.dist/plugins.min.json}
if [ -f "$OFFICIAL_MANIFEST" ]; then
  step "no id shared with official plugins" python3 -I scripts/check_manifest.py .dist/plugins.min.json --official "$OFFICIAL_MANIFEST"
else
  skp "official id clash: no official manifest at $OFFICIAL_MANIFEST"
fi
ICON_FONT=${ICON_FONT:-/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf}
if [ -f "$ICON_FONT" ]; then
  step "icons drawn" python3 -I scripts/make_icons.py --font "$ICON_FONT" --check
else
  skp "icons drawn: no font at $ICON_FONT (set ICON_FONT)"
fi
step "fenrir reader (browser)" sh -c "cd test && node fenrir_reader_test.js ../plugins/english/fenrirealm.js ../public/static/src/en/fenrirealm/reader.js"
step "novelupdates fork = upstream + edits" node scripts/make_novelupdates.js build --check
step "novelupdates offline" sh -c "cd test && node novelupdates_test.js ../plugins/english/novelupdatesp.js ../scripts/upstream/novelupdates.js"
step "novelscroll + weebsread offline" sh -c "cd test && node sites_test.js ../plugins/english/novelscroll.js ../plugins/english/weebsread.js"
step "templates offline" sh -c "cd test && node templates_test.js ../plugins/english/noicetranslationsp.js ../plugins/english/dobytranslations.js"
step "patched plugins built from their patches" node scripts/make_patched.js build --check
step "patched plugins offline" sh -c "cd test && node patched_test.js ../plugins/english/nightjarreadsp.js ../plugins/english/bloodcoretlp.js ../plugins/english/royalroadp.js ../plugins/english/boonnovelp.js ../plugins/english/kdtnovelsp.js ../plugins/english/dragonholicp.js ../plugins/english/novelightp.js"
step "wuxiaworldsite offline" sh -c "cd test && node wuxiaworldsite_test.js ../plugins/english/wuxiaworldsite.js"

if [ "$LIVE" = 1 ]; then
  for f in plugins/*/*.js; do
    id=$(basename "$f" .js); extra=""
    grep -q "<private-common>" "$f" && extra="--hide-locked"
    # A plugin that reads through Nekori's reader runs as Nekori would load it.
    grep -q "@nekori/" "$f" && extra="$extra --nekori"
    if (cd test && timeout 240 node harness.js "../$f" $extra) > "logs/check-live-$id.log" 2>&1; then
      ok "live $id"
    elif grep -qE "WebView" "logs/check-live-$id.log"; then
      # A site that demands a human check (captcha / Cloudflare) cannot pass here.
      skp "live $id: site requires a check in WebView ($(grep -m1 FAIL "logs/check-live-$id.log" | cut -c7-80)...)"
    else
      bad "live $id (logs/check-live-$id.log)"
    fi
  done
else
  skp "live plugin runs: pass --live"
fi

echo "---"
echo "passed $pass, failed $fail, skipped $skip"
if [ "$fail" -gt 0 ] || { [ "$RELEASE" = 1 ] && [ "$skip" -gt 0 ]; }; then echo "VERDICT: FAIL"; exit 1; fi
echo "VERDICT: PASS"
