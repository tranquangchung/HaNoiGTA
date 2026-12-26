# Asset credits — all CC0 (public domain), from Poly Haven (polyhaven.com)

## Textures (1k JPG, maps: diff / nor_gl / rough / ao)
| id | used for | page |
|---|---|---|
| asphalt_02 | road surface PBR | https://polyhaven.com/a/asphalt_02 |
| brick_pavement_02 | sidewalk pavers / tiled patches | https://polyhaven.com/a/brick_pavement_02 |
| worn_plaster_wall | tube-house walls, tower, parapets | https://polyhaven.com/a/worn_plaster_wall |
| worn_brick_wall | accent brick facades, walls | https://polyhaven.com/a/worn_brick_wall |
| rusty_corrugated_iron | corrugated roofs (tôn) | https://polyhaven.com/a/rusty_corrugated_iron |
| rusty_metal_sheet | Long Bien steel, shutters, signs | https://polyhaven.com/a/rusty_metal_sheet |
| wood_planks_dirt | carts, doors, goods crates | https://polyhaven.com/a/wood_planks_dirt |
| concrete_floor_damaged_01 | bridge deck, curb patches | https://polyhaven.com/a/concrete_floor_damaged_01 |

Direct file pattern: `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<id>/<id>_{diff,nor_gl,rough,ao}_1k.jpg`

## HDRI
| id | used for | page |
|---|---|---|
| kloofendal_48d_partly_cloudy (1k .hdr) | scene.environment via RGBELoader + PMREM | https://polyhaven.com/a/kloofendal_48d_partly_cloudy |

| venice_sunset (1k .hdr) | sunset/dawn environment (addons/gfx.js) | https://polyhaven.com/a/venice_sunset |
| shanghai_bund (1k .hdr) | night-city environment, neon reflections (addons/gfx.js) | https://polyhaven.com/a/shanghai_bund |

Direct file pattern: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/<id>_1k.hdr`

## Characters (round 4 — Quaternius, CC0-1.0)
All character models are by **Quaternius** (quaternius.com), licensed **CC0 1.0**
(https://creativecommons.org/publicdomain/zero/1.0/). Fetched as .glb from the
`trebeljahr/quaternius-showcase` GitHub mirror (repo LICENSES.md confirms
CC0-1.0 per pack, checked against quaternius.com 2026-10-10); animation clips from
the `J-Ponzo/gltf-universal-animation-library` mirror (README: CC0 1.0, Quaternius UAL).

| file | pack | upstream page |
|---|---|---|
| characters/men/{Casual,Casual2,Farmer,Worker,Punk,Suit}.glb | Ultimate Modular Men Pack | https://quaternius.com/packs/ultimatemodularcharacters.html |
| characters/women/{Casual,Formal,Worker}.glb | Ultimate Modular Women Pack | https://quaternius.com/packs/ultimatemodularwomen.html |
| characters/ual/AnimationLibrary_Godot_Standard.{gltf,bin} | Universal Animation Library (free ver., 46 clips) | https://quaternius.com/packs/universalanimationlibrary2.html |

- Clips used: Idle_Loop, Walk_Loop, Walk_Formal_Loop, Jog_Fwd_Loop, Sprint_Loop,
  Sitting_Idle_Loop, Crouch_Idle_Loop, Driving_Loop (retargeted by bone-name map onto
  the Modular Men/Women rigs — see src/world/35_chars.js).
- Characters carry no textures (flat materials); clothes are recolored at runtime by
  cloning materials (round-4 spec §1).

## Notes
- No water texture exists on Poly Haven in the allowed formats; river/lake water keeps the
  procedural animated-normal water shader (20_city.js).
- Total assets size ~35 MB (budget 120 MB, round 4).

## Character voices (assets/voice)
- Synthetic voices, no real person imitated. Generated with OmniVoice (k2-fsa), whose
  pre-trained model is CC-BY-NC: **non-commercial use only**. Replace or relicense these
  files before any paid release.
