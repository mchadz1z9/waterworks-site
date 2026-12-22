#!/bin/bash
# Build Rink Rivals and publish it to both Cloudflare Pages projects.
#   tools/deploy.sh --check   build only, publish nothing (no keys needed)
#   tools/deploy.sh           build and publish (needs CLOUDFLARE_API_TOKEN and RELAY_KEY)
set -euo pipefail
cd "$(dirname "$0")/.."
CHECK=0; [ "${1:-}" = "--check" ] && CHECK=1
if [ $CHECK = 0 ]; then
  for v in CLOUDFLARE_API_TOKEN RELAY_KEY; do [ -n "${!v:-}" ] || { echo "Not published: $v is not set."; exit 1; }; done
fi
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
L=$OUT/live; mkdir "$L"; cd rink-rivals
cp ./*.html ./*.js ./*.css ./*.webp ./*.rbxlx _headers _redirects _routes.json updates.json "$L/"
cp -r oss lib rf "$L/"; cp -r functions "$OUT/functions"; cd ..
python3 tools/assetver.py "$L"; python3 tools/speed.py "$L"; python3 tools/site_files.py "$L" >/dev/null
echo "{\"v\":\"$(date +%s)\"}" > "$L/version.json"
if [ $CHECK = 1 ]; then echo "Build OK: $(find "$L" -type f | wc -l) files. Nothing was published."; exit 0; fi
OUT="$OUT" python3 - <<'PY'
import os
for f in ('rr/[[path]].js', '_middleware.js'):
    p = os.path.join(os.environ['OUT'], 'functions', f); s = open(p).read()
    open(p, 'w').write(s.replace('__RELAY_KEY__', os.environ['RELAY_KEY']))
PY
cd "$OUT"
for proj in rink-rivals arcade-rivals; do npx -y wrangler@3 pages deploy live --project-name="$proj" --branch=main --commit-dirty=true; done
