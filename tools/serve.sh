#!/usr/bin/env bash
# tools/serve.sh — static server for the game on a random 4xxxx port.
# Usage: bash tools/serve.sh   (then open the printed URL)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT=$(( (RANDOM % 9000) + 40000 ))
echo "open: http://127.0.0.1:$PORT/index.html"
exec python3 -m http.server "$PORT" --directory "$ROOT" --bind 127.0.0.1