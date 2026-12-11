# Decor JSON — Phố Tạ Hiện (DECOR_TRIAL)

Street props placed by `src/world/osm/decor.js` (step 1, visual only: no colliders, no
physics, no mission/save/NPC access). You edit **only `assets/osm/decor/*.json`** (step 2).
Validate after every edit:

```
node tools/decor_check.cjs        # prints PASS/FAIL + 1-based bad item numbers
```

Missing or bad JSON = no decor at runtime, never a crash. The checker is the gate: fix
until it prints PASS (stop after 5 failed rounds and report).

**Builder notes (step 1):** the sha256 baseline (`tools/decor_sha256.txt`, written by the
builder via `node tools/decor_check.cjs --snapshot` or `--save`) protects files OUTSIDE
`assets/osm/decor/` only — edits to the decor JSONs never trip it. Sample decision: the
earlier 244-item draft was replaced by this clean 10-item sample covering all 8 kinds;
`segments.json` is not part of this stack (segments are derived at runtime from
`assets/osm/streets.json` + `street_profiles/ta-hien.js`, table above).

## Item schema (`ta-hien.json` = `{"items": [ ... ]}`, max 400 items)

| field | meaning | range / rule |
|---|---|---|
| `kind` | prop kind | `stool` `table` `lantern` `sign` `plant` `scooter` `crate` `menu_board` `busstop` |
| `seg` | segment index from the table below | integer `0..15` |
| `t` | position along the segment | `0..1` |
| `side` | which wall of the street | `-1` or `1` (required) |
| `off` | metres from the wall line **into the lane** (Tạ Hiện is a narrow lane: `off` runs INWARD, not outward — see below) | ground props `>= 0.15`; hanging `>= 0.05`; `off + r <= 3.7` (r = footprint radius below) |
| `y` | hang height — **required for `lantern`/`sign`, forbidden (0/absent) for all others** | `0.3..6.4` (facade/wire band) |
| `yaw` | rotation, radians; absent = default | any finite number |
| `scale` | size multiplier; absent = 1 | `0.4..2.5` (typical 0.8..1.3) |
| `color` | tint for `stool`/`scooter`/`lantern`/`sign`; absent = base colour | `"#rrggbb"` or integer `0..16777215` |

Footprint radii the checker uses (overlap + block rules): stool 0.25, table 0.5,
plant 0.3, crate 0.35, menu_board 0.45, lantern 0.2, sign 0.25, scooter 0.9,
busstop 1.2.

`busstop` (R08, 2026-12-11): low-poly shelter (2 posts + blue roof + back panel +
bench + route-sign plate), 3.0 m along the street (default yaw), ground kind, not
tinted. Placed on wide main roads only (roadWidth >= 8, sidewalk >= 1.8), one stop
per ~450 m alternating sides, `off = sidewalk * 0.5` so the shelter stays inside
the pavement band (`off + 1.2 <= sidewalk + 0.3`). Appended to the 20 longest
eligible street decor JSONs; existing items untouched.

## Geometry conventions

- **Segments**: each OSM way of the street is resampled into `<= 15 m` equal chords
  (seg 0..9 = the long south stretch, then the north
  stretch). `t` runs from the segment start to its end; the two ways share the corner at
  (-35.5, -654), so seg boundaries never cross it.
- **off**: Tạ Hiện's profile is `roadWidth: 4` m — narrower than the 6.6 m kerb
  threshold, so the game treats it as a narrow lane: the facade line IS the wall and there
  is no outward pavement. Props are placed `off` metres **inward from the wall line**,
  exactly like street.js street-life clamps them. On a wide street (`roadWidth >= 6.6`)
  the same field would mean metres outward from the kerb onto the pavement.
- **side**: with the segment direction `d`, the outward normal is `(-d.z, d.x)`; `side: 1`
  puts the item on that side of the centreline, `side: -1` on the other.
- **yaw**: rotation about Y. The scooter's nose points along `(cos yaw, -sin yaw)`; its
  default (yaw absent) is along the street. Boards/signs face `(sin yaw, cos yaw)`; their
  default faces along the street (signs read like blade signs hanging over the lane).
- **ground y**: fixed by the game (0.03 m in narrow lanes) — never put `y` on ground props.

## Segment table (generated — do not edit by hand; regenerate via tools)

| seg | len (m) | start (x, z) | end (x, z) | corridor (usable `off`) | facade kinds |
|---|---|---|---|---|---|
| 0 | 13.5 | -35.5, -654.0 | -39.3, -667.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 1 | 13.5 | -39.3, -667.0 | -43.0, -680.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 2 | 13.5 | -43.0, -680.0 | -46.8, -693.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 3 | 13.5 | -46.8, -693.0 | -50.5, -706.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 4 | 13.5 | -50.5, -706.0 | -54.3, -719.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 5 | 13.5 | -54.3, -719.0 | -58.0, -732.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 6 | 13.5 | -58.0, -732.0 | -61.8, -745.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 7 | 13.5 | -61.8, -745.0 | -65.5, -758.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 8 | 13.5 | -65.5, -758.0 | -69.3, -771.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 9 | 13.5 | -69.3, -771.0 | -73.0, -784.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 10 | 14.6 | -35.5, -654.0 | -37.5, -639.5 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 11 | 14.6 | -37.5, -639.5 | -39.5, -625.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 12 | 14.6 | -39.5, -625.0 | -41.5, -610.5 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 13 | 14.6 | -41.5, -610.5 | -43.5, -596.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 14 | 14.6 | -43.5, -596.0 | -45.5, -581.5 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |
| 15 | 14.6 | -45.5, -581.5 | -47.5, -567.0 | lane 4.0 m wide: off 0.15 .. 3.7 inward from the wall line | bia, bar, cà phê |

Facade kinds come from the street profile (`street_profiles/ta-hien.js`: shops
`bia, bar, cà phê`, sign style both, awnings, dense lanterns) — the tile data carries no facade info.

## HOWTO (step 2 decorator)

1. Open `assets/osm/decor/ta-hien.json`; keep the `{"items": [...]}` shape.
2. Dress the street as a beer street: stool+table clusters outside the bia/bar doors,
   lantern rows across/along the lane (y 4.5-6), invented Vietnamese shop signs (no real
   people or brands), plants by doorsteps, scooters leaning at the walls, menu boards by
   entrances. Vary spacing and colours; keep a clear walking gap down the middle.
3. Run `node tools/decor_check.cjs`; fix every reported item number; repeat until PASS.
   Stop after 5 failed rounds and report.

Checker rules you will hit: unknown kind / bad ranges; `off` clipping the wall or reaching
the other facade; floating props (y>0 only for lantern/sign within 0.3..6.4); two items
overlapping (circle radii above; hanging items only clash at the same height); scooter+table
sealing >=85% of any 4 m slice of one side (leave a walking gap); >400 items; and any file
outside `assets/osm/decor/` changed since step 1 (sha256 baseline `tools/decor_sha256.txt` —
the builder writes it; if it is missing, ask the builder to run `--snapshot`).

Colour ideas: plastic stools red #c8453a / blue #2f6ea5 / yellow #d9b23e; lanterns
#c8453a #d9453a #e8b23e #4a8a58; scooters muted red/blue/green/ochre/grey.
