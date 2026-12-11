# Phố Hà Nội: Ride or Die

An open-world 3D action-driving game set in Hanoi that runs in the browser. It is built with three.js and has no build step.

A stylized city about 1.5 × 1.5 km: Hoàn Kiếm Lake with Ngọc Sơn Temple and The Huc Bridge, Old Quarter tube houses,
Train Street with a passing train, Long Biên bridge over the Red River, Ba Đình square, West Lake with Trấn Quốc Pagoda,
and a modern district with ring-road flyovers. Vietnamese dialogue with English subtitles, a day/night cycle, and rain.

## Run

```bash
bash tools/serve.sh        # prints http://127.0.0.1:<port>/index.html
```

Any static file server rooted at this folder also works. You must use `http://`, because `file://` cannot load ES modules.
Add `?demo=1` to the URL to start the scripted autopilot demo.

## Controls

| Action | Keyboard / mouse |
|---|---|
| Throttle / brake | W / S or ↑ / ↓ |
| Steer | A / D or ← / → |
| Handbrake / drift | Space |
| Run / jump (on foot) | Shift / K |
| Enter / exit vehicle | E |
| Punch / kick | F / G |
| Street shop (near a vendor) | T |
| Mission menu (chapters and story) | L |
| Free race around Hoàn Kiếm (after story mission 5) | R |
| Pause / mute | Esc / N |
| Camera | drag to orbit, wheel to zoom |
| Help: every key, including add-on keys | F1 |
| FPS overlay / graphics preset (auto, low, med, high) | F3 / F4 |
| Switch protagonist (Minh / Lan) | C |
| Radio station (while riding) | Q |
| Phone (Phây, Grab, forecast, achievements, ...) | I |
| Shop / food stall / garage (when near one) | B |
| Bag (gold, silver, diamonds, goods) | U |
| Bánh mì job (at Bánh mì 25) | Y |
| Board the metro (at a station entrance) | O |
| Achievements list | ` |
| Multiplayer chat | Enter |

On touch devices, an on-screen joystick and buttons appear.

## Gameplay

- Story mode: 15 missions in 4 chapters, following a rookie xe-om rider. Chapters unlock after 3, 7 and 11 completed
  missions. Missions start only from the menu (L); gold beacons in the world just mark where they are. Mission types: deliveries, scooter races, taxi rides, police
  escapes, the Train Street dash, and lantern hunts.
- Scooters, motorbikes and cars reach about 100 km/h.
- Police heat (0–3) goes up when you speed, run red lights, or hit things. Lose the police in alleys or across Long Biên.
- Health, money, a hospital fee when you go down, and shop items (food, bamboo stick, helmet).
- Progress, money, and settings are saved in `localStorage`.

### Add-on features

Each feature is an add-on in `src/addons/`, listed in `src/addons/index.js`. The game keeps running if one fails to load.

- **Graphics and performance** (`perf`, `gfx`, `roofs`, `dressing`): time-of-day HDRI lighting, lit windows and neon at
  night, wet roads with puddles in rain, sunset sky, speed blur and low-health vignette. Old Quarter tube houses with
  roof clutter and window cages, French villas in Ba Đình, tangled power cables, parked scooters, plastic stools,
  street vendors and shop signs. Dynamic resolution and graphics presets (F4).
- **Living city** (`events`, `festival`, `ambience`): bag snatchers, accidents and stalled cars to help with; water
  puppets at Hoàn Kiếm and a weekend walking street; Tết, Mid-Autumn and National Day decorations with fireworks;
  a positional soundscape of traffic, horns, street life, birds, cicadas, frogs and rain. Pedestrians dodge vehicles,
  react to the horn and flee fights.
- **Getting around** (`duo`, `metro`, `boats`, `grab`, `fuel`): two protagonists, Minh and Lan; the elevated Cát Linh
  metro (8,000₫); swan pedal boats on Hồ Tây and a speedboat on the Red River; Grab motorbike taxis from the phone;
  fuel and Petrolimex stations.
- **Money and trade** (`trade`, `life`, `garage`): gold, silver and diamonds at Hàng Bạc with moving prices, craft
  goods and a pawn shop; famous Hanoi food stalls, a bánh mì job and dog thieves to stop; a garage for paint, decals,
  neon, plates and engine stages.
- **Phone and progress** (`phone`, `feed`, `radio`, `forecast`, `collect`, `achieve`): a phone with the Phây social
  feed, a 6-hour weather forecast and add-on apps; four original radio stations; 30 collectible stamps, speed cameras
  and time trials; 32 achievements.
- **Police** (`wanted`): heat rises only when someone witnesses the offence; hide in alleys or switch vehicles unseen.
- **Help and settings** (`help`, `settings`): F1 lists every key; the pause menu has mouse sensitivity, invert Y,
  field of view, volumes, graphics, language and a save reset.

### Multiplayer

Run `node server/mp_server.js` (WebSocket, port 8787), then open the game with `?mp=<room>&name=<nick>` on each
machine. Players see each other's character, vehicle colour, name tag and chat; snatcher busts and race wins are
shared with the room. Expose the port only on a network you trust.

## Project layout

| Path | Contents |
|---|---|
| `index.html` | Entry page and import map |
| `src/main.js` | Boot, fixed-step loop (1/60 s), wiring |
| `src/core/` | Constants, player, vehicles, police, race, missions, demo autopilot |
| `src/world/` | City geometry, textures, traffic and trains, weather, props, crowd, characters, scooters |
| `src/fx/`, `src/ui/`, `src/audio/` | Post-processing, HUD, procedural audio |
| `src/addons/` | Optional feature add-ons, loaded from `src/addons/index.js` |
| `server/` | Multiplayer WebSocket server |
| `assets/three/` | Vendored three.js r170 (`build/` and `jsm/` addons), MIT license |
| `assets/pbr/`, `assets/hdri/`, `assets/characters/` | CC0 textures, HDRI, and characters. See `assets/CREDITS.md` |
| `tools/` | Dev server and headless test harness (Playwright) |

## Headless tests

```bash
cd tools && npm install          # installs playwright-core
node playtest.mjs                # drives the game headless and checks the features
bash syntax.sh                   # syntax-checks every module
```

The harness looks for Chromium under `~/.cache/ms-playwright`. To use a different browser, set `GAME_CHROME` (and optionally `GAME_GPU_LIBS` for GPU driver libs).

## Real-Hanoi map (?map=osm)

`?map=osm` swaps the handcrafted city for a real map of the Hoàn Kiếm district
built from OpenStreetMap data: `tools/osm/fetch.sh` downloads raw Overpass
responses (gitignored cache), `tools/osm/build.mjs` turns them into 500 m tiles
plus a road graph (`assets/osm/`), and `src/world/osm/index.js` (the single entry point, `buildOsmCity`) streams the tiles
around the camera. Coordinate-bound addons and missions are disabled in this mode.

`tools/osm/names.mjs` reads the same cache and writes `assets/osm/streets.json`
(street polylines with names, lakes, parks, railway, landmarks, named junctions).
It drives the real street minimap and big map (`M`, mouse wheel zooms), the
current street name under the minimap, "entering Phố cổ / Hồ Gươm / Ba Đình"
toasts (`src/world/osm/minimap.js`) and the blue street-name plates at junctions
near the player (`src/world/osm/street_signs.js`).

All map runtime code lives in `src/world/osm/` (houses, shopfronts, street
dressing, landmarks, scenery, minimap; module map at the top of `index.js`).
Each street can have a look profile in `src/world/osm/street_profiles/<slug>.js`
(house widths, floors, colours, shop names, wires, scooters...; format at the top
of `src/world/osm/profiles.js`). `tools/osm/landmarks.mjs` writes
`assets/osm/landmarks.json` (real landmark footprints and named places).

#### Place and street lookup (`GH.osm`)

The map is reusable: `src/world/osm/` contains no story or mission logic. Story
data refers to places by id and streets by name, never by raw coordinates:

```js
GH.osm.place('nha_tho_lon')   // { id, name, en, kind, x, z, y, r, gate: {x, z} } or null
GH.osm.place('Chợ Đồng Xuân') // names work too, accents optional
GH.osm.street('Hàng Bồ')      // { name, lines, length, start, mid, end, at(t) } or null
GH.osm.street('Hàng Bồ').at(0.25) // { x, z, dx, dz }: a quarter of the way along
GH.osm.places('landmark')     // every place of one kind (no argument: all places)
GH.osm.streetAt(x, z)         // name of the street at a point, or null
```

`gate` is the nearest point on a road: use it for spawns and mission markers. A
missing place or street returns `null`, so check before use. `GH.osm` only exists
under `?map=osm`. Stable landmark ids are listed in `PLACE_IDS`
(`src/world/osm/lookup.js`).

Map data © OpenStreetMap contributors, licensed under the Open Database License
(ODbL) — https://www.openstreetmap.org/copyright. The attribution is shown on screen.

## Credits

All third-party assets are CC0 (Poly Haven, Quaternius). three.js is MIT. Details are in `assets/CREDITS.md`.
