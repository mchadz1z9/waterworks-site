#!/bin/bash
# Build Rink Rivals and publish it to both Cloudflare Pages projects.
#   tools/deploy.sh --check   build only, publish nothing (no keys needed)
#   tools/deploy.sh           build and publish (needs CLOUDFLARE_API_TOKEN)
set -euo pipefail
cd "$(dirname "$0")/.."
CHECK=0; [ "${1:-}" = "--check" ] && CHECK=1
export CLOUDFLARE_ACCOUNT_ID=${CLOUDFLARE_ACCOUNT_ID:-5e8f938a3a5251d24882ef7a81bf696f}   # an id, not a secret
PROJECTS="rink-rivals arcade-rivals"
if [ $CHECK = 0 ]; then
  [ -n "${CLOUDFLARE_API_TOKEN:-}" ] || { echo "Not published: CLOUDFLARE_API_TOKEN is not set."; exit 1; }
  # the backup route for chat and online play needs this secret on each Pages project
  for proj in $PROJECTS; do
    LIST=$(npx -y wrangler@3 pages secret list --project-name="$proj" 2>&1) || { echo "Not published: could not reach $proj on Cloudflare."; echo "$LIST"; exit 1; }
    grep -q RELAY_KEY <<<"$LIST" || { echo "Not published: the RELAY_KEY secret is missing on $proj."; exit 1; }
  done
fi
python3 tools/gamemeta.py >/dev/null   # dates for the home page shelves: without this, new games stay hidden
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
L=$OUT/live; mkdir "$L"; cd rink-rivals
cp ./*.html ./*.js ./*.css ./*.webp ./*.rbxlx _headers _redirects _routes.json updates.json "$L/"
cp -r oss lib rf "$L/"; cp -r functions "$OUT/functions"; cd ..
python3 tools/assetver.py "$L"; python3 tools/speed.py "$L"; python3 tools/site_files.py "$L" >/dev/null
echo "{\"v\":\"$(date +%s)\"}" > "$L/version.json"
if [ $CHECK = 1 ]; then echo "Build OK: $(find "$L" -type f | wc -l) files. Nothing was published."; exit 0; fi
cd "$OUT"
for proj in $PROJECTS; do npx -y wrangler@3 pages deploy live --project-name="$proj" --branch=main --commit-dirty=true; done
