# Multiplayer relay server (`mp_server.js`)

A zero-dependency Node.js WebSocket relay for online multiplayer
("nhiều người chơi"). It implements the RFC 6455 handshake and framing itself
(`http` + `crypto` only), so there is nothing to `npm install`. Tested on
Node 16 and Node 20.

The same process can also serve the game's static files, so one command hosts
everything.

## Run

```bash
# from the repo root
node server/mp_server.js                    # http + ws on 0.0.0.0:8787
MP_PORT=18787 node server/mp_server.js      # another port
MP_HOST=127.0.0.1 node server/mp_server.js  # local only
MP_STATIC=0 node server/mp_server.js        # relay only, no static files
```

| env               | default   | meaning                                         |
|-------------------|-----------|-------------------------------------------------|
| `MP_PORT`         | `8787`    | listen port (HTTP and WebSocket share it)       |
| `MP_HOST`         | `0.0.0.0` | bind address                                    |
| `MP_STATIC`       | on        | `0` disables serving the game files             |
| `MP_HEARTBEAT_MS` | `10000`   | ping interval; 2 missed pongs drop the socket   |

Keep it running in the background, e.g. `nohup node server/mp_server.js > mp.log 2>&1 &`
or inside `tmux`. Health check: `curl http://HOST:8787/mp/health`.

## Play

Every player opens the same room code:

```
http://HOST:8787/index.html?mp=<room>&name=<nick>
```

* `mp=<room>` — room code, `[A-Za-z0-9_-]`, 1–24 chars (case-insensitive). Without
  `?mp` the game is pure single-player and opens no socket.
* `name=<nick>` — optional, max 16 chars (remembered in localStorage).
* `server=ws://host:port` — optional. Default: same origin when the page is
  served by `mp_server.js`, otherwise the page's host on port 8787. Use this when
  the game files are hosted elsewhere (e.g. `tools/serve.sh` on port 8000).

Over the internet behind HTTPS use a reverse proxy that forwards WebSocket
upgrades and open the page with `server=wss://...`.

In game: **Enter** opens chat (Enter sends, Esc cancels), **H** on a vehicle
honks for everyone nearby.

## Limits and safety

* 16 players per room (the 17th gets `{t:'full'}` and close code 4001),
  256 rooms, 1024 sockets.
* Messages over 2 KB (single or fragmented) close the socket with 1009.
  Malformed frames (unmasked, reserved bits, bad opcode, oversized or
  fragmented control frames, orphan continuations) close with 1002. Bad JSON and
  unknown messages are dropped; a client that keeps sending junk is dropped.
* Token-bucket rate limit: ~30 messages/s per socket, chat 1 line/s (burst 5).
* Names and chat are stripped of control/bidi characters; chat max 140 chars.
* State relay: the server keeps each player's latest state and broadcasts one
  snapshot per room at 15 Hz. The server is a relay, not an authority — it does
  not validate positions against the map.
* Static files: path traversal, dotfiles (`.git`), `node_modules` and `server/`
  are refused.

## Protocol (JSON text frames)

Client → server: `{t:'hello',room,name}`, `{t:'s',p:[x,y,z,heading,speed],f,v,a,d}`,
`{t:'chat',m}`, `{t:'ev',e:'honk'|'race'|'bust'|'racewin'}`.

Server → client: `{t:'welcome',id,room,max,caps,players:[{id,name}]}`, `{t:'full',max}`,
`{t:'join',id,name}`, `{t:'leave',id}`,
`{t:'snap',ts,p:[[id,x,y,z,h,speed,onFoot,vehicle,anim,dead,recvDelta],...]}`,
`{t:'chat',id,name,m}`, `{t:'ev',id,e}`.

Protocol 2 (`caps: 2` in welcome) is backward-compatible both ways: a state may add
`k` (look `minh`/`lan`), `c` (vehicle colour index), `pc` (garage paint 0xRRGGBB) and
`m` (ride mode `metro`, `boat:swan`, `boat:canoe`, `grab`, `hidden`); the server then
appends `[k,c,pc,m]` after `recvDelta` in that player's snapshot row, which old clients
never read. `bust` / `racewin` are co-op bounty events (one per kind per player per
30 s); new clients only send them when the server announced `caps >= 2`.
