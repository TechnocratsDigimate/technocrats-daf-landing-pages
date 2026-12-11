#!/usr/bin/env bash
# Usage: lh.sh <baseUrl> <outDir> <path>...   Runs Lighthouse mobile + desktop per path, prints a summary line.
set -u
BASE="$1"; OUT="$2"; shift 2
mkdir -p "$OUT"
export CHROME_PATH=/opt/pw-browsers/chromium
unset HTTPS_PROXY HTTP_PROXY https_proxy http_proxy
LH=${LH:-npx --yes lighthouse@12}
for p in "$@"; do
  safe=$(echo "$p" | sed 's|^/$|home|; s|[^a-zA-Z0-9]\+|_|g; s|^_||; s|_$||')
  for mode in mobile desktop; do
    extra=""
    [ "$mode" = desktop ] && extra="--preset=desktop"
    $LH "$BASE$p" $extra --quiet --chrome-flags="--headless=new --no-sandbox" \
      --only-categories=performance,accessibility,best-practices,seo \
      --output=json --output=html --output-path="$OUT/$safe-$mode" >/dev/null 2>&1
    node -e '
      const r=require(require("path").resolve(process.argv[1])); const c=r.categories, a=r.audits;
      const s=k=>Math.round((c[k]?.score??0)*100);
      console.log([process.argv[2], process.argv[3], "perf",s("performance"),"a11y",s("accessibility"),"bp",s("best-practices"),"seo",s("seo"),
        "LCP",a["largest-contentful-paint"].displayValue,"CLS",a["cumulative-layout-shift"].displayValue,"TBT",a["total-blocking-time"].displayValue,"FCP",a["first-contentful-paint"].displayValue].join(" "));
    ' "$OUT/$safe-$mode.report.json" "$p" "$mode" 2>/dev/null || echo "$p $mode FAILED"
  done
done
