#!/usr/bin/env bash
# syntax.sh — node --check every game module as ESM (copies to a temp .mjs dir).
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
D=$(mktemp -d -t hanoi_syntax.XXXX)
fail=0
for f in "$ROOT"/src/*.js "$ROOT"/src/*/*.js; do
  [ -e "$f" ] || continue
  n=$(basename "$f" .js)
  cp "$f" "$D/$n.mjs"
  node --check "$D/$n.mjs" || { echo "FAIL $f"; fail=1; }
done
if [ $fail -eq 0 ]; then echo ALL_SYNTAX_OK; else echo SYNTAX_ERRORS; fi