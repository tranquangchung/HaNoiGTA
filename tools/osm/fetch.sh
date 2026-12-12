#!/usr/bin/env bash
# tools/osm/fetch.sh — download OSM data for the real-Hanoi map from the Overpass API.
# Raw responses land in tools/osm/cache/ (gitignored); node tools/osm/build.mjs
# consumes the cache and emits assets/osm/*. Run on the build server (heavy queries).
# Re-running skips cache files that already look valid.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
CACHE="$HERE/cache"; mkdir -p "$CACHE"
UA="hanoigta-osm-import"
MIRRORS=(
  "https://lz4.overpass-api.de/api/interpreter"
  "https://overpass-api.de/api/interpreter"
)
# bbox: lat 21.010..21.075, lon 105.805..105.870 (Hoan Kiem + Ba Dinh + West Lake + Long Bien)
BLAT0=21.010; BLON0=105.805; BLAT1=21.075; BLON1=105.870
B="$BLAT0,$BLON0,$BLAT1,$BLON1"

# fetch <name> <bbox> <query-body-without-wrapper>
fetch() {
  local name=$1 bbox=$2 q=$3
  local out="$CACHE/$name.json"
  if [ -s "$out" ] && head -c 1 "$out" | grep -q '{' && grep -q '"elements"' "$out" && ! grep -q '"remark"' "$out"; then
    echo "cache $name ($(wc -c <"$out") bytes)"; return 0
  fi
  local attempt=0 delay=10
  while [ "$attempt" -lt 7 ]; do
    local url="${MIRRORS[$((attempt % ${#MIRRORS[@]}))]}"
    local tmp="$out.part"
    if curl -sf -A "$UA" --max-time 900 \
        --data-urlencode "data=[out:json][timeout:600];($q);out geom;" "$url" -o "$tmp" 2>/dev/null; then
      if head -c 1 "$tmp" | grep -q '{' && grep -q '"elements"' "$tmp" && ! grep -q '"remark"' "$tmp"; then
        mv "$tmp" "$out"; echo "ok    $name ($(wc -c <"$out") bytes)"; return 0
      fi
    fi
    attempt=$((attempt+1))
    echo "retry $name (attempt $attempt, ${delay}s) via ${url##*://}"
    sleep "$delay"; delay=$((delay*2))
  done
  echo "FAIL  $name" >&2
  return 1
}

rc=0
# quadrant split keeps single responses small enough for the public API
QLATS=("$BLAT0 21.043" "21.043 $BLAT1")
QLONS=("$BLON0 105.838" "105.838 $BLON1")
qi=0
for row in 0 1; do
  set -- ${QLATS[$row]}
  la0=$1; la1=$2
  for col in 0 1; do
    set -- ${QLONS[$col]}
    lo0=$1; lo1=$2
    qb="$la0,$lo0,$la1,$lo1"
    qi=$((qi+1))
    fetch "roads_q$qi"    "$qb" "way[\"highway\"]($qb);" || rc=1
  done
done
# buildings are split 4x4 instead: full-quadrant way+relation queries are the
# heaviest thing we send and public mirrors drop them when busy, while ~1/16-
# size boxes slip into a query slot and finish well inside the timeout
SLATS=(21.010 21.0265 21.043 21.059 21.075)
SLONS=(105.805 105.8215 105.838 105.854 105.870)
for r in 0 1 2 3; do
  for c in 0 1 2 3; do
    qb="${SLATS[$r]},${SLONS[$c]},${SLATS[$((r+1))]},${SLONS[$((c+1))]}"
    fetch "buildings_b${r}${c}" "$qb" "way[\"building\"]($qb);relation[\"building\"]($qb);" || rc=1
  done
done
fetch "water"  "$B" "way[\"natural\"=\"water\"]($B);relation[\"natural\"=\"water\"]($B);way[\"waterway\"=\"riverbank\"]($B);" || rc=1
fetch "green"  "$B" "way[\"leisure\"=\"park\"]($B);relation[\"leisure\"=\"park\"]($B);way[\"leisure\"=\"garden\"]($B);relation[\"leisure\"=\"garden\"]($B);way[\"landuse\"=\"grass\"]($B);way[\"landuse\"=\"forest\"]($B);" || rc=1
fetch "pois"   "$B" "node[\"amenity\"][\"name\"]($B);node[\"shop\"][\"name\"]($B);node[\"historic\"][\"name\"]($B);node[\"tourism\"][\"name\"]($B);" || rc=1
fetch "rail"   "$B" "way[\"railway\"=\"rail\"]($B);" || rc=1
# PY07 (WAVE 28): individually mapped trees (natural=tree) — prep for street
# species rows. Non-fatal: no build.mjs consumer of cache/trees.json yet, so a
# mirror hiccup here must not fail the whole run.
fetch "trees"  "$B" "node[\"natural\"=\"tree\"]($B);way[\"natural\"=\"tree\"]($B);" || echo "trees fetch failed (optional — PY07 prep)"
echo "fetch.sh done rc=$rc"
exit "$rc"