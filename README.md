# Phố Hà Nội: Ride or Die

An open-world 3D action-driving game set in Hanoi that runs in the browser, built with three.js.

**Play it: https://hanoigta.pages.dev**

You are Minh, a rookie xe ôm rider in the Old Quarter. The city is about 1.5 × 1.5 km: Hoàn Kiếm Lake with Ngọc Sơn
Temple and The Huc Bridge, tube houses, Train Street with a passing train, Long Biên bridge over the Red River, Ba Đình
square, West Lake with Trấn Quốc Pagoda, and a modern district with flyovers. Vietnamese dialogue with English
subtitles, a day/night cycle, and rain.

## Run locally

The source runs as is, with no build step.

```bash
bash tools/serve.sh        # prints http://127.0.0.1:<port>/index.html
```

Any static file server rooted at this folder also works. You must use `http://`, because `file://` cannot load ES modules.
Add `?demo=1` to the URL to start the scripted autopilot demo.

## Controls

| Action | Key |
|---|---|
| Walk / drive | W A S D or arrow keys |
| Run (on foot) / nitro (riding) | Shift |
| Brake (riding) | Space |
| Jump | J or K |
| Get on / off a vehicle | E |
| Talk / take a mission; next radio station while riding | Q |
| Punch / kick | F / G |
| Horn | H |
| Mission board | L |
| Big map | M |
| Facebook feed (larger view) | C |
| Phone (Grab, forecast, ...) | I |
| Shop, food stall or garage (when near one) | B |
| Street shop (near a vendor) | T |
| Bag (gold, silver, goods) | U |
| Metro (at a station entrance) | O |
| Race around Hoàn Kiếm | R |
| First / third person view | V |
| Photo mode / mute / pause | P / N / Esc |
| Achievements | ` |
| Help with every key | F1 |
| FPS overlay / graphics quality | F3 / F4 |
| Camera | mouse to orbit, wheel to zoom |

On touch devices, an on-screen joystick and buttons appear.

## Gameplay

- Story: 50 missions in 10 chapters plus an ending. Each mission unlocks the next. Follow the gold beam to the person
  with the job and press Q. The top-left card says what to do; the on-screen pointer and the minimap line show the way.
- The first win of every story mission pays money for petrol and food.
- Odd jobs: 10 short optional jobs on the mission board (L), paid less than the story missions.
- Traffic stops at red lights, and the police expect you to do the same.
- Scooters, motorbikes and cars reach about 100 km/h.
- Police heat (0–3 stars) goes up when you speed, run red lights, or hit people. Get away and hide until the stars are gone.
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
- **Getting around** (`metro`, `boats`, `grab`, `fuel`): the elevated Cát Linh
  metro (8,000₫); swan pedal boats on Hồ Tây and a speedboat on the Red River; Grab motorbike taxis from the phone;
  fuel and Petrolimex stations.
- **Money and trade** (`trade`, `life`, `garage`): gold, silver and diamonds at Hàng Bạc with moving prices, craft
  goods and a pawn shop; famous Hanoi food stalls, a bánh mì job and dog thieves to stop; a garage for paint, decals,
  neon, plates and engine stages.
- **Phone and progress** (`phone`, `feed`, `radio`, `forecast`, `collect`, `achieve`): a phone with the Facebook social
  feed, a 6-hour weather forecast and add-on apps; four original radio stations; 30 collectible stamps, speed cameras
  and time trials; achievements.
- **Police** (`wanted`): heat rises only when someone witnesses the offence; hide in alleys or switch vehicles unseen.
- **Street life** (`bulky`, `shipper`, `dogthief`, `nails`, `redlight`, `wheelie`, `biahoi`, `thuoclao`): bulky-goods and
  bubble-tea deliveries, dog thieves and nail scatterers to stop, wheelies, bia hơi and thuốc lào stops.
- **Story** (`story`, `story_ending`, `hoso`): the 50 missions, their dialogue, and the ending.
- **Help and settings** (`help`, `tips`, `settings`): F1 lists every key; the pause menu has mouse sensitivity, invert Y,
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
| `tools/` | Dev server and headless tests |
| `tools/studio/` | Autopilot playtests: missions, traffic, police, camera, performance |
| `tools/release/` | Builds the package that is deployed |

## Tests

```bash
bash tools/studio/round.sh <out-dir>                            # full round: checks plus all 50 missions
MID=ch1m1 python3 tools/studio/play.py tools/studio/mission.py  # an autopilot plays one mission
```

They need Python 3 with `aiohttp`, Node, and a Playwright Chromium under `~/.cache/ms-playwright`
(or set `CHROME` to a browser binary).

## Release

```bash
mkdir out && bash tools/release/build.sh out    # packages the last commit into static files
python3 tools/release/serve_test.py out . 0     # serves the package locally
```

The output is plain static files and can go on any static host.

## Real-Hanoi map (?map=osm)

`?map=osm` swaps the handcrafted city for a real map of the Hoàn Kiếm district
built from OpenStreetMap data: `tools/osm/fetch.sh` downloads raw Overpass
responses (gitignored cache), `tools/osm/build.mjs` turns them into 500 m tiles
plus a road graph (`assets/osm/`), and `src/world/osm_city.js` streams the tiles
around the camera. Add-ons tied to the handcrafted city (metro, boats, street dressing and a few others)
are disabled in this mode.

Map data © OpenStreetMap contributors, licensed under the Open Database License
(ODbL) — https://www.openstreetmap.org/copyright. The attribution is shown on screen.

## Credits

All third-party assets are CC0 (Poly Haven, Quaternius). three.js is MIT. Details are in `assets/CREDITS.md`.
