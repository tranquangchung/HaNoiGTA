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
| Pause / mute | Esc / M |
| Camera | drag to orbit, wheel to zoom |

On touch devices, an on-screen joystick and buttons appear.

## Gameplay

- Story mode: 15 missions in 4 chapters, following a rookie xe-om rider. Chapters unlock after 3, 7 and 11 completed
  missions. Missions start only from the menu (L); gold beacons in the world just mark where they are. Mission types: deliveries, scooter races, taxi rides, police
  escapes, the Train Street dash, and lantern hunts.
- Scooters, motorbikes and cars reach about 100 km/h.
- Police heat (0–3) goes up when you speed, run red lights, or hit things. Lose the police in alleys or across Long Biên.
- Health, money, a hospital fee when you go down, and shop items (food, bamboo stick, helmet).
- Progress, money, and settings are saved in `localStorage`.

## Project layout

| Path | Contents |
|---|---|
| `index.html` | Entry page and import map |
| `src/main.js` | Boot, fixed-step loop (1/60 s), wiring |
| `src/core/` | Constants, player, vehicles, police, race, missions, demo autopilot |
| `src/world/` | City geometry, textures, traffic and trains, weather, props, crowd, characters, scooters |
| `src/fx/`, `src/ui/`, `src/audio/` | Post-processing, HUD, procedural audio |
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

## Credits

All third-party assets are CC0 (Poly Haven, Quaternius). three.js is MIT. Details are in `assets/CREDITS.md`.
