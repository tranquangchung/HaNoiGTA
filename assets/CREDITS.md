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

## Prop kit (assets/muon/kho, Sketchfab, modified: rescaled, simplified, textures reduced)
| file | upstream model | author | licence | page |
|---|---|---|---|---|
| am_tra.glb | Old Soviet teapot | Amagitsune | CC BY 4.0 | https://sketchfab.com/3d-models/none-9b087673052446299e6decda222a42da |
| ban_da.glb | Stone table and stone bench | 3D modeler | CC BY 4.0 | https://sketchfab.com/3d-models/none-1303b4ae23d241c78296bd746600050f |
| ban_ghe_nhua.glb | Table_ Chair_ Plastic_5_MB | Mehdi Shahsavan | CC BY 4.0 | https://sketchfab.com/3d-models/none-089fc49a03d542f0a5655501161aff34 |
| ban_xoay.glb | Pottery Wheels | Chih.Leung | CC BY 4.0 | https://sketchfab.com/3d-models/none-6035e687f23e428e8dcfe1a311ac1119 |
| binh_ga.glb | Gas Bottles Set | Gamefruit | CC BY 4.0 | https://sketchfab.com/3d-models/none-d671d93577b546b3bc8eda586ee75b31 |
| binh_vn.glb | Vietnamese Bottle Vase (Yu-hu chun), 15th C CE | Minneapolis Institute of Art | CC0 1.0 | https://sketchfab.com/3d-models/none-49dc9488d3cd465ebc92f6b2d1bc1dc7 |
| bom_bia.glb | Old Keg | David DeTogni | CC BY 4.0 | https://sketchfab.com/3d-models/none-427eeb5f405b4800a237fc2d4c81cd94 |
| bui_tre.glb | Bamboo Bush | sujirour | CC BY 4.0 | https://sketchfab.com/3d-models/none-d0d5eb345ff7420bb7f5c5239fcec637 |
| canh_sat.glb | Low Poly Police Officer | GrandFor_0 | CC BY 4.0 | https://sketchfab.com/3d-models/none-5fb800ec587046f68a5f281d50b57150 |
| cau_truot.glb | Playground Equipment Pack - Low Poly | Fevzi_Beydili | CC BY 4.0 | https://sketchfab.com/3d-models/none-30aa6e194e5c48228fa01e885ce157ee |
| cho_rau.glb | Vietnamese Vegetable Market | Khoa Nguyen | CC BY 4.0 | https://sketchfab.com/3d-models/none-a3c935d758624c8f866bc27776f86712 |
| chum_cu.glb | Assorted Old Pots | Kigha | CC BY 4.0 | https://sketchfab.com/3d-models/none-7795c6a5fa144bfcb1c33041c71eab00 |
| chum_lam.glb | 1986.69 Jar with Dragon and Clouds Design | Cleveland Museum of Art | CC0 1.0 | https://sketchfab.com/3d-models/none-1f533426e1674bee91ac4ad886c35b8f |
| chuong_ga.glb | Chicken Coop (Free) | wolfgar74 | CC BY 4.0 | https://sketchfab.com/3d-models/none-360923e446994fe8a3db68e016cc57b1 |
| co_tuong.glb | Chinese chess board - Xiangqi | elsa2297 | CC BY 4.0 | https://sketchfab.com/3d-models/none-068525be5e4e44aaa10d34c01f72f545 |
| coc_bia.glb | Bar Glasses | Saandy | CC BY 4.0 | https://sketchfab.com/3d-models/none-c466971661f04251b159319b7dcc50a5 |
| coc_giao_thong.glb | Traffic Cones | NotAnotherApocalypticCo. | CC BY 4.0 | https://sketchfab.com/3d-models/none-e03b1d2dfdc0416bb8324d15573ea60c |
| coc_tra.glb | Glass of Tea | Tiago Lopes | CC BY 4.0 | https://sketchfab.com/3d-models/none-7669b27d4e634e7b9cd114d50c33af97 |
| container.glb | Classic Shipping Container (Free/Gameready) | Sebastian Webster | CC BY 4.0 | https://sketchfab.com/3d-models/none-772f4be391a245f699c54e6cf157c58d |
| cot_dien.glb | Rooftop Utility Pole | TomasKiniulis | CC BY 4.0 | https://sketchfab.com/3d-models/none-9ed483258b8b45a898783270a6544286 |
| cua_hang_cu.glb | Old Japanese Store | Frid.blend | CC BY 4.0 | https://sketchfab.com/3d-models/none-d3442a89f7ff43ed9867d305b8951be0 |
| cuon_day.glb | Coiled Rope | TepidGames | CC BY 4.0 | https://sketchfab.com/3d-models/none-f771d9bbc8384f44aeb63f100b3a16a4 |
| dau_bep.glb | Low Poly Rigged Chef | LowPoly3d | CC BY 4.0 | https://sketchfab.com/3d-models/none-8620b5a36364447ba6191409dd25163e |
| day_pho.glb | Asian Shop Pack Free Gameready | abhayexe | CC BY 4.0 | https://sketchfab.com/3d-models/none-2f603ad8d5c640f7b9794f6916f9fbdd |
| den_day.glb | String Lights | GooGoobie | CC BY 4.0 | https://sketchfab.com/3d-models/none-996e758d881642b79f61b3ec1ccb3f0a |
| dong_rom.glb | Haystack | ljungman | CC BY 4.0 | https://sketchfab.com/3d-models/none-f9e0ae0859fa4e71a2d7dbe55810c1a8 |
| flycam.glb | Quadrocopter 2 | yanix | CC BY 4.0 | https://sketchfab.com/3d-models/none-6885c5f1a68148e1b2b3a4f69b8b3d70 |
| ga.glb | Chicken - rigged | Maf'j Alvarez | CC BY 4.0 | https://sketchfab.com/3d-models/none-6e3b93c078114c52bfe4cfa08b9843eb |
| gach_hoa.glb | Vietnamese Tile Background | pnhtuan | CC BY 4.0 | https://sketchfab.com/3d-models/none-872d0b9b50084646bb4765ab01845fc4 |
| ghe_chong.glb | Classic Plastic Chairs | Francesco Coldesina | CC BY 4.0 | https://sketchfab.com/3d-models/none-6d139742099d48f195e6774514ccb7ef |
| ghe_do.glb | Vietnamese Red Plastic Stool — Game-ready PBR | Saigon Sidewalk | CC BY 4.0 | https://sketchfab.com/3d-models/none-f07bfecbffa648c3b61227760901942b |
| ghe_tua.glb | Monobloc Plastic Garden Chair | Kuutti Siitonen | CC BY 4.0 | https://sketchfab.com/3d-models/none-68089dce5fa1461981d690f1cfd657fa |
| giay_vun.glb | Old Paper & Cardboard Boxes | TooManyDemons | CC BY 4.0 | https://sketchfab.com/3d-models/none-72a4804f8a4d4de18e59abb60b81c54f |
| gieng.glb | Old Well with Hanging Bucket | Glowbox 3D | CC BY 4.0 | https://sketchfab.com/3d-models/none-7fa29793eff14a7587ee0af15446a675 |
| gom_bo.glb | Decorative Vases | Helindu | CC BY 4.0 | https://sketchfab.com/3d-models/none-99e58861576f4b22bec52ecf595872d3 |
| gom_moc.glb | Stylized Pottery Asset Pack | Gebus | CC BY 4.0 | https://sketchfab.com/3d-models/none-2c0ea30cc4484066a7a99a5779d61ee6 |
| hang_rao.glb | Old / Street / Fences / Pack | YadroGames | CC BY 4.0 | https://sketchfab.com/3d-models/none-0953ef9c6e9b4a099daf53f91d29cf09 |
| lo_nung.glb | Furnace | Tronin Dmitry | CC BY 4.0 | https://sketchfab.com/3d-models/none-64f344213c084424ba438875e62bd452 |
| man_chieu.glb | Projector Screen_7MB | Mehdi Shahsavan | CC BY 4.0 | https://sketchfab.com/3d-models/none-cac0e255058348558715109b97697e07 |
| may_lanh_vat.glb | Random Factory Assets HD | lumoize | CC BY 4.0 | https://sketchfab.com/3d-models/none-c6a0b51f52934a739fae43d734d099ec |
| mu_bao_hiem.glb | motorcycle helmet classic | zeleniy89 | CC BY 4.0 | https://sketchfab.com/3d-models/none-a4d4ef2f17c843828cf24d538a9edbd3 |
| nha_ong1.glb | Low Poly Vietnamese Urban House [Game Ready] | RimiChama | CC BY 4.0 | https://sketchfab.com/3d-models/none-f147ad1c71cd4c8c9de545ae3bf0de4b |
| nha_ong2.glb | Low Poly Vietnamese Urban House [Game Ready] | RimiChama | CC BY 4.0 | https://sketchfab.com/3d-models/none-33efe4938fd649da8b7359485db75058 |
| nha_ong3.glb | Low Poly Vietnamese Urban House [Game Ready] | RimiChama | CC BY 4.0 | https://sketchfab.com/3d-models/none-69280f32326b4a79986720005463a308 |
| nha_ong4.glb | Low Poly Vietnamese Urban House [Game Ready] | RimiChama | CC BY 4.0 | https://sketchfab.com/3d-models/none-f2ffe6fb7efc4e138d9b15702fdce4d5 |
| nha_que.glb | Rural Brick House with Barn and Chicken Coop | Vitalii.Sandula | CC BY 4.0 | https://sketchfab.com/3d-models/none-4708a315b2ff42d08c55c6f5d5ca7c21 |
| nha_san.glb | Stilt house in DenHung (CanTho - VietNam) | Wang Sh D | CC BY 4.0 | https://sketchfab.com/3d-models/none-73b917a1b8564feaad1583dfe263c40b |
| non_la.glb | Asian conical hat | Samuel F. Angrick-Johanns (Oneironauticus) | CC BY 4.0 | https://sketchfab.com/3d-models/none-d407409ab62543669aac4a30dcb744b5 |
| o_che.glb | White outdoor Umbrella | Ngo.Phuoc.Truong | CC BY 4.0 | https://sketchfab.com/3d-models/none-d6c9705a4f8e421ea473196ab9910088 |
| phong_khach_vn.glb | Vietnamese House in 2000s | Khoa Nguyen | CC BY 4.0 | https://sketchfab.com/3d-models/none-582936c8eac641a885343e91766e71b1 |
| quan_xep.glb | FREE Stylized Asian Street Food Stall Diorama | Halabalo067 | CC BY 4.0 | https://sketchfab.com/3d-models/none-82a1f4f904804fd6801714233ecd886f |
| radio.glb | VINTAGE RETRO RADIO | Pavlo_Holubov | CC BY 4.0 | https://sketchfab.com/3d-models/none-26fb0de1015d4570bac28cd8b1fb0a62 |
| rao_chan.glb | Barrier & Traffic Cone Pack | Sabri Ayeş | CC BY 4.0 | https://sketchfab.com/3d-models/none-23c4dfca76a24bf0b21894847867af2a |
| rao_cong_an.glb | Police Crowd Barrier | 3x1S7 | CC BY 4.0 | https://sketchfab.com/3d-models/none-27146861408c43dfa6abeacf11f23988 |
| rom_cuon.glb | Haystack 1 | Frice | CC BY 4.0 | https://sketchfab.com/3d-models/none-a1bbf38e91b74b08aba7851a00917843 |
| ruong.glb | Treasure Chest | Multipainkiller Studio | CC BY 4.0 | https://sketchfab.com/3d-models/none-b124919b7bc3470c82daeef72823f941 |
| san_choi.glb | Low Poly Kids Playground | 99.Miles | CC BY 4.0 | https://sketchfab.com/3d-models/none-61c6f6f70db14bbb89ecdfa04b99bbc6 |
| sen.glb | Hand Painted Lotus Plant | Sarath K | CC BY 4.0 | https://sketchfab.com/3d-models/none-aeceb2d45fb84a69a394363d437c20d7 |
| thang.glb | Ladder | niver_mk | CC BY 4.0 | https://sketchfab.com/3d-models/none-adf229c426194740ab0ec9cdb00262b4 |
| thung_giay.glb | Set of Cardboard Boxes | NotAnotherApocalypticCo. | CC BY 4.0 | https://sketchfab.com/3d-models/none-8986ba512f704ac5b253286a0d1ad8bb |
| thung_giay2.glb | Free Pack - Boxes | PolyOne Studio | CC BY 4.0 | https://sketchfab.com/3d-models/none-a700c3ac3a5c426f9203117cce4aa0da |
| thung_go.glb | Wooden Boxes | MaX3Dd | CC BY 4.0 | https://sketchfab.com/3d-models/none-ddecbe4586594bddb4822a90c0cba222 |
| thung_trai_cay.glb | Low-Poly Fruit Box Assets | Bowen154 | CC BY 4.0 | https://sketchfab.com/3d-models/none-9c66e47273b14057a1c6a646336cffda |
| thung_xop.glb | Foam box isolated | YouniqueĪdeaStudio | CC BY 4.0 | https://sketchfab.com/3d-models/none-dbb343b5dab946aeb07bbaa6dcec8f18 |
| thung_xop_ho.glb | Styrofoam box open | DiOMeta | CC BY 4.0 | https://sketchfab.com/3d-models/none-34bc9ae0610d4ecd8996b886c6562c44 |
| tivi.glb | Retro Television | Tom Seddon | CC BY 4.0 | https://sketchfab.com/3d-models/none-e938241a182a4229ad48a1fc589e676e |
| tu_lanh.glb | An old refrigerator and a wooden crate | Eugen S. | CC BY 4.0 | https://sketchfab.com/3d-models/none-9664f9f194ae4256a64ab168f74f8b9b |
| xe_day_quan.glb | 煎饼车/Gerobak Lumpia | billionlioe | CC BY 4.0 | https://sketchfab.com/3d-models/none-bca4551289cb456dbf2de4ed91e4acfc |
| xe_do_nuong.glb | Avika Street Food Cart | AVIKA | CC BY 4.0 | https://sketchfab.com/3d-models/none-d54005c378fa45c3a06090d65a53fb23 |

## Radio music (`assets/nhac/`)

All tracks by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0
(https://creativecommons.org/licenses/by/4.0/). Changes: shortened, loudness levelled, re-encoded.
Blippy Trance, Cloud Dancer, Club Diver, EDM Detection Mode, Electrodoodle, Raving Energy, Disco con Tutti,
Stringed Disco, Boogie Party, Neon Laser Horizon, Newer Wave, Funkorama, Funky Chunk, Getting it Done, Protofunk,
Exit the Premises, Metalmania, Motherlode, Jet Fueled Vixen, Super Power Cool Dude, Aces High, Carefree,
Life of Riley, Pixelland, Hyperfun, Local Forecast, Latin Industries.
