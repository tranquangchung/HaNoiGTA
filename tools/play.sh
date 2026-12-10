#!/usr/bin/env bash
# tools/play.sh — start the game (and optionally the multiplayer server).
#
#   bash tools/play.sh            # game only, http://127.0.0.1:8080/index.html
#   bash tools/play.sh 9000       # game on another port
#   bash tools/play.sh 8080 mp    # game + multiplayer server (WebSocket :8787)
#
# Then open the printed URL in Chrome. For multiplayer, open
#   http://127.0.0.1:<port>/index.html?mp=room1&name=yourname
# in each browser. Ctrl+C stops everything.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${1:-8080}"
MP="$2"
BIND="${BIND:-127.0.0.1}"   # BIND=0.0.0.0 to allow other machines on your LAN

pids=()
cleanup() { for p in "${pids[@]}"; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT INT TERM

if [ "$MP" = "mp" ]; then
  command -v node >/dev/null || { echo "node is required for multiplayer"; exit 1; }
  node "$ROOT/server/mp_server.js" &
  pids+=($!)
  echo "multiplayer server: ws://$BIND:${MP_PORT:-8787}"
fi

echo "game: http://127.0.0.1:$PORT/index.html"
[ "$MP" = "mp" ] && echo "multiplayer: http://127.0.0.1:$PORT/index.html?mp=room1&name=yourname"
python3 -m http.server "$PORT" --bind "$BIND" --directory "$ROOT" &
pids+=($!)
wait
