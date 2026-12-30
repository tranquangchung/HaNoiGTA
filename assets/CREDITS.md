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

## Borrowed 3D models (assets/muon, Sketchfab, CC BY 4.0, modified)
| file | upstream model | author | changes | page |
|---|---|---|---|---|
| wave.glb | Honda Supra x 125 | untitled.vvti | full mesh, flat colours, wheels split, no logo | https://sketchfab.com/3d-models/none-6d61abb3aa3a4161bda31ef783111015 |
| air.glb | Vario PSX Style | Han66st | lighter, wheels split, no logo | https://sketchfab.com/3d-models/none-6c67aa3f3c60455ba12780f442c65a81 |
| cub.glb | Honda Super CUB | Azimut Cheng | lighter, wheels split, no logo | https://sketchfab.com/3d-models/none-dfac2b92b05746709674bea223ee596d |
| dau.glb | Yamaha RX115 (White) | ashminggu | lighter, wheels split, no logo | https://sketchfab.com/3d-models/none-f7c99cafa3b44d1ea8ff4c28c3fb1de5 |
| thap_rua.glb | Tháp Rùa - Turtle Tower on Hoan Kiem Lake | minhduc26119931 | smaller textures | https://sketchfab.com/3d-models/none-a22adcd051914e2e911debf0730cab28 |
| car_vf.glb (+_far) | Vinfast Vf3 | Hoàng Huy | lighter, logo and plate removed, body recoloured | https://sketchfab.com/3d-models/none-6a2caea4505347d18c47ef4d47840859 |
| mail.glb (+_far) | Vietnamese Isuzu Mail Truck | asian3dmodel | lighter, relabelled, no logo | https://sketchfab.com/3d-models/none-bd15fc6c55d64746831e9950cb34d195 |
| bus.glb (+_far) | Low Poly Vietnamese Bus, Hanoi Bus | RimiChama | smaller textures | https://sketchfab.com/3d-models/none-bd40cceb9abe48e38fdaca5a28a7adf6 |
| busstop.glb | Old Soviet Bus Stop | Coozy | lighter | https://sketchfab.com/3d-models/none-fe4d132434c24e1c8447a6d1190e8c6d |
| boat.glb | Wooden Boat | donnichols | lighter | https://sketchfab.com/3d-models/none-627ba38e06aa4536b90706a8626c74d4 |
| swan.glb | Swan Boat | Polygonal_64 | smaller textures | https://sketchfab.com/3d-models/none-4005d64c3f7b44878802aca82b7e2678 |
| heli.glb | helicopter Police | LeftysArt | relabelled | https://sketchfab.com/3d-models/none-595f18c1672c44049deb3be2cabaf169 |
| shiba.glb | Shiba | zixisun02 | lighter, front legs split | https://sketchfab.com/3d-models/none-faef9fe5ace445e7b2989d1c1ece361c |
| moto_to.glb | Kawasaki Z1000 2014 | EmanuelRestrepoVelez | lighter, wheels/steer split, logo covered | https://sketchfab.com/3d-models/none-70cecfa5568347428c5ad72e9a156be9 |

## Metro dressing (assets/muon — Sketchfab, CC BY 4.0, modified)

Lightened by code112's `tools/release/metro_muon.py` (vertex-colour glb, decimated,
re-grounded, repaints). Used by `src/addons/metro_dep.js` (streams in near stations;
missing file = procedural look, no error).

| file | upstream model | author | page |
|---|---|---|---|
| muon/tau_dau.glb | Japan Train Tokyo Metro Ginza Line (low poly) | ditovirnantio | https://sketchfab.com/3d-models/none-dc622d519f8d4b7ab1fd478815d129f8 |
| muon/tau_giua.glb | Japan Train Tokyo Metro Ginza Line (mid car) | ditovirnantio | https://sketchfab.com/3d-models/none-dc622d519f8d4b7ab1fd478815d129f8 |
| muon/so_ve.glb | Low Poly Turnstiles | anDDDres | https://sketchfab.com/3d-models/none-12536f966f9048dcba7e33fa08d9d6b5 |
| muon/cua_ga.glb | Subway Entrance [Street Assets Vol. 01] | Alt | https://sketchfab.com/3d-models/none-35c02eee93ea4a2f80af8acb84351d8c |

## Long Bien bridge model (assets/muon/cau_nhip.glb)
- "Cau Long Bien" by **SEAP VR**, licensed **CC-BY-4.0**
  (https://creativecommons.org/licenses/by/4.0/).
  Source: https://sketchfab.com/3d-models/cau-long-bien-7e77bc555a944bd28d37b27289166fa0
- Heavily edited from the original: rescaled ×3 in plan, truss planes stretched to
  ±8.2 m in Z, handrails/rails/road nodes dropped, corridor gate clamped, 512 px
  re-baked texture, per-span LOD boxes generated by tools/release/cau_nhip.py.
  Derived asset, same CC-BY-4.0 license as the source.

## Boats, bread cart, tour helicopter (assets/muon, Sketchfab, CC BY 4.0, modified)
| file | upstream model | author | licence | page |
|---|---|---|---|---|
| canoe.glb | mkt jet cruiser | amogusstrikesback2 | CC BY 4.0 | https://sketchfab.com/3d-models/none-1be56c0859e2407baa023a4e48a8b7fc |
| swanbig.glb | Big Swan Boat - Lake Yamanakaka | Kiklox | CC BY 4.0 | https://sketchfab.com/3d-models/none-876c7e2a44804b888db60233916590a2 |
| yacht.glb | Free Low Poly Yacht | GameAssetsFin | CC BY 4.0 | https://sketchfab.com/3d-models/none-fafb7f55aeae460a8dbac92968a9a141 |
| banhmi.glb | Low poly bánh mì cart | €r!c | CC BY 4.0 | https://sketchfab.com/3d-models/none-e451f91d7d10403c98205cfa1abd3f71 |
| tructhang.glb | helicopter Police | LeftysArt | CC BY 4.0 | https://sketchfab.com/3d-models/none-595f18c1672c44049deb3be2cabaf169 |
