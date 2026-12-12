// gk02.js — GK02 (WAVE 50 "Phố cổ chi tiết"): Phố Hàng Trống street detail.
// Task verbatim (BACKLOG.md:1105): "GK02 Phố cổ chi tiết — Hàng Trống: tiệm
//   tranh, hiệu sách cũ, biển hiệu gỗ, dây điện ngang".
// Base: int/v10 (worktree task/GK02). ONE module, self-registers with the PC01
//   registry; ONE appended import line at EOF of pho_co/index.js (pc22 line +
//   trailing NL, pr09/px01 precedent) — no osm/index.js hunk.
//
// GIẢ ĐỊNH (NGUYEN_TAC_CODE.md nguyên tắc 1)
// G1. "tiệm tranh" + "hiệu sách cũ" = two shop-front prop clusters on the
//   pavement band, NOT new buildings. houses.js/street.js already draw the
//   shop houses from tile data (street_profiles/hang-trong.js: house width
//   [3.2,4.6], floors [3,4]); adding geometry there would be a shared-file
//   edit, which is out of scope for one corner task.
// G2. "biển hiệu gỗ" = ONE kind of board (a dark-lacquered plank on two iron
//   brackets, flat against the facade) — no second hanging/vertical variant.
//   Minimal geometry per nguyên tắc 2.
// G3. No lettering / no canvas atlas. px01_signs.js owns the Hàng Trống
//   signboard band (y 3.75..4.60 m, 19 real OSM POI names) and burns atlas
//   cells; GK02 boards carry carved border + stroke-bars instead of glyphs,
//   so no new texture and no real-brand risk. Recorded as a follow-up, not
//   silently dropped.
// G4. "dây điện ngang" = spans ACROSS the street (perpendicular to the
//   centreline). Along-street cables already exist (lamps_main.js: pole row on
//   one kerb + cable chain, PH 6.5, for profiled streets with 0 < width < 8,
//   and Hàng Trống roadWidth = 5), and 20_city.js:1229-1257 draws tangled OQ
//   wires on a 10x10 intersection grid (OQX/OQZ) only — neither produces
//   per-street crossing spans, so this is a real gap, not a redo.
// G5. alley wires (ngo.js) do NOT cover this street: ngo.js is alley-only
//   (< 4 m segments); Hàng Trống is cls=3 with roadWidth 5.
// G6. Shop kinds: the task says "hiệu sách cũ"; street_profiles/hang-trong.js
//   lists shops.kinds ['tranh','đồ gỗ','quà'] (no books). Task text wins for
//   what to build; the profile vs data mismatch is reported, not "fixed" (shared
//   file). Both 'tranh' and books are therefore present.
// G7. "leave 1 m of clear pavement" CANNOT be met by geometry here: the
//   street's own profile is sidewalk 0.8 m. Props are kept inside the
//   2.5..3.3 m pavement band (carriageway half-width 2.5 + sidewalk 0.8) and
//   never inside the carriageway; the sub-1 m residual is a data fact and is
//   reported to the lead rather than worked around.
// G8. The facade plane is taken as carriageway half-width + profile.sidewalk
//   (3.3 m here): profiles.js exposes no facade query, so boards sit 0.03 m
//   proud of that line and their iron brackets reach BRANCH 0.55 m back into
//   the wall mass — anchored even if the real frontage is set back further.
// G9. Crossing spans match lamps_main.js's SPACING and ATTACH HEIGHT (CABLE_STEP
//   = POLE_STEP 30 m, WIRE_Y = PH 6.5 - 0.4 = 6.10 m) but are NOT phase-locked
//   to individual poles: lamps_main exports no pole positions and its
//   inStatePoly() row-splits, so a per-pole lock is not derivable. Both rows are
//   at 6.10 m, so spans read as the same tangle; the endpoints may miss a pole
//   by up to 15 m along the street.
//
// TIÊU CHÍ (NGUYEN_TAC_CODE.md nguyên tắc 4) — kết quả ghi ở done.txt
// T1. Syntax: node --check passes on an .mjs copy (no package.json in the
//   worktree, so .js is CJS there — sandbox copy, hf04/pr09 convention).
// T2. Placement is derived at RUNTIME from profiles.js (streetNames +
//   streetLines + roadWidthAt + profileAt), never hardcoded coordinates, so
//   the module cannot drift from streets.json.
// T3. No prop vertex inside the carriageway, over EVERY named way near this
//   street (not just districtLines('oq'), which drops unprofiled ways): count = 0
//   measured offline against profiles.roadAt. Overhead wires are exempt by
//   design (the task's "dây điện ngang" is 6.1 m up) and are height-checked by
//   T7 instead.
// T4. No prop blocks a crossing street: a slot is rejected when its whole
//   footprint would land in another way's carriageway — pad = the item's own
//   radius (PRAD ground props, BRAD boards) + CJ. Widths follow roadAt's own
//   fallback (roadWidthAt || 5), so an unprofiled crossing is not a blind spot.
// T5. No prop inside water (ctx.isWater) and none beyond the street's own
//   length (t in [0.06, 0.94] of the polyline).
// T6. Wooden boards sit ABOVE the px01 band: board bottom y >= 4.75 m
//   (px01 top = 4.60 m) => no z-fight/overlap with the 19 existing signs.
// T7. Crossing wires sit above the boards and above head height: every wire
//   vertex y >= 5.6 m; cables are ONE LineSegments (no per-span mesh).
// T8. Colliders: solid ground props only, and each box IS that instance's
//   measured world AABB — never a round constant, so no box can overshoot the
//   geometry (houses.js:479-484 collars a 3.2 m kind=roof shed with a 9.6-16 m
//   box: the invisible wall). Measured footprint <= 0.98 m/side (limit 1.05),
//   top <= 1.58 m (limit 1.75), and every ground vertex lands inside some box.
//   Boards and wires get NO collider (above head height —
//   landmarks_x/gantry_buoi_ring.js colH:0 precedent). Residual, reported not
//   hidden: an axis-aligned box around a prop yawed ~45 deg has empty corners
//   that reach up to 0.33 m back toward the kerb. That is the smallest
//   axis-aligned box enclosing the prop, and trimming its faces cuts real
//   geometry (measured), so it stays; no prop vertex is in a carriageway (T3).
// T9. Draw calls added <= 6 (target +2: one merged prop mesh + one wire
//   LineSegments). Counted offline by geometry kind, confirmed by census.
// T10. Deterministic: all randomness seeded on the street name (mulberry32,
//   pr09 convention) => the same 435 m street always yields the same layout.
// T11. Registry: exactly ONE appended import line in pho_co/index.js; no other
//   shared file touched (NGUYEN_TAC 3).
// T12. No host filesystem paths and no real people/brands in any
//   committed file.
//
// Facts of record (measured offline, see done.txt NGUỒN):
//   names[1625] "Phố Hàng Trống", cls=3, 8 pts, L=434.9 m,
//   (-349.5,-278.0) (-291.0,-188.0) (-237.5,-117.0) (-220.0,-85.5)
//   (-188.5,-22.0) (-163.5,34.0) (-152.5,60.0) (-139.0,100.0)
//   profile: roadWidth 5, sidewalk 0.8, district oq, shops.awning 0.88,
//   street.wires 0.95, street.trees 0.05 (OQ = ít cây, NGUOI_HN_SOI.md:19)
// Rendering: vertex-coloured BufferGeometry merged into ONE mesh + ONE shared
//   MeshStandardMaterial (pc08/hf02 recipe — no atlas cells burned). No THREE
//   import at module top (offline-censusable, pr09/hf04 convention): THREE
//   arrives via build(ctx).
import { mulberry32 } from '../../../core/00_const.js';
import { streetNames, streetLines, roadWidthAt, profileAt, normName } from '../profiles.js';
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WANT = 'hang trong';      // normName() form of Phố Hàng Trống
const CJ = 0.4;                 // extra gap to a crossing street's carriageway
const T0 = 0.06, T1 = 0.94;     // keep props off the two street ends
const STEP = 5.4;               // m between prop candidates. Photo density pass:
//   stock/anh_goc/GC 02/05/06 show goods in front of nearly EVERY shop front,
//   not every 9 m as the first cut did (9.0 -> 6.5 -> 5.4, census-verified each).
const CABLE_STEP = 30.0;        // m between crossing spans = lamps_main.js:20 POLE_STEP
const NEAR = 14;                // m of bbox slack when collecting crossing chords
const WIRE_Y = 6.10;            // = lamps_main.js PH(6.5) - 0.4: the cable attach height
// Lateral offsets (along the street) of the strands in one crossing span. The
// real photos (stock/anh_goc/GC 02/04/05/09) show a BUNDLE of parallel strands,
// not a single wire; offsets are horizontal only so T7's floor (5.6 m) is
// untouched — sag alone sets the lowest vertex.
const STRAND = [-0.22, 0, 0.22];
// hex, not 0..1 triples: renderer.outputColorSpace = SRGBColorSpace (main.js:26)
// and three's ColorManagement is on, so colours must go through new THREE.Color(hex)
// exactly like pc08 `t()` / pr09 `paint()` — raw sRGB floats would read as linear.
const C = {
  wood: 0x4d3624, woodLt: 0x6b4f33, woodDk: 0x302117,
  lacq: 0x211a1c, gold: 0xb8943d, iron: 0x38383d,
  paper: 0xdbd4bd, canvas: 0xc9bfa8, ink: 0x292b33,
  red: 0x8c2924, book1: 0x704d38, book2: 0x425766,
  book3: 0x857854, wire: 0x1a1a1c,
};
const BOARD_Y = 4.85;           // bottom of the wooden plank (T6: px01 tops out at 4.60)
const BRANCH = 0.55;            // how far the iron brackets reach into the wall mass
// Placement half-depth (local -z reach) of a ground prop, used only to push its
// centre clear of the kerb. The COLLIDER is not taken from here: build() measures
// each instance's world bounding box, so no constant can overshoot the geometry
// (houses.js:479-484 collars kind=roof buildings with a 9.6-16 m box for a 3.2 m
// shed — the invisible-wall bug this module must not repeat). Boards/wires get no
// collider at all (G3/G7/T8: they are above head height).
const PDEPTH = 0.25;
// Conservative horizontal radius of a ground prop, used ONLY to reject a slot that
// sits too close to a crossing carriageway. Measured offline: the widest side of
// any instance AABB is 0.98 m (half-extent 0.49), so 0.55 clears it with margin.
// The census re-measures every footprint after the fact rather than trusting this.
const PRAD = 0.55;
// Board half-width: the plank is W = 1.90 m wide (boardProp), so 1.0 m + CJ keeps
// a board off the carriageway of a street crossing underneath it — a wall sign has
// no business hanging over a junction where there is no wall to hang it from.
const BRAD = 1.0;

// ---------------------------------------------------------------- helpers
function cumOf(w) {
  const cum = [0];
  for (let i = 1; i < w.length; i++)
    cum.push(cum[i - 1] + Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]));
  return cum;
}
/** Point + unit tangent at arc length s (metres) along polyline w. */
function atS(w, cum, s) {
  const L = cum[cum.length - 1];
  s = s < 0 ? 0 : s > L ? L : s;
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const a = w[i - 1], b = w[i], seg = cum[i] - cum[i - 1] || 1;
  const u = (s - cum[i - 1]) / seg;
  return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u,
    dx: (b[0] - a[0]) / seg, dz: (b[1] - a[1]) / seg };
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  let u = ((px - ax) * dx + (pz - az) * dz) / l2;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  return Math.hypot(px - (ax + dx * u), pz - (az + dz * u));
}
/** FNV-1a over the street name: same 435 m street => same layout, every boot (T10). */
function seedOf(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// --- crossing streets (T3/T4): EVERY other carriageway chord near this street,
// minus this street's own run. Two facts from the offline census drive this:
//   * districtLines('oq') is NOT enough — the street that broke the first cut,
//     Phố Nhà Thờ at (-202,-43), is district 'french' AND unprofiled;
//   * an unprofiled way still carries a carriageway: profiles.js roadAt falls back
//     to the OSM default 5 the renderer draws, so the `|| 5` below is load-bearing.
// Widths therefore follow roadAt's own rule. Only 33 chords fall inside this
// street's bbox + NEAR (measured offline), so they are tested by exact segment
// distance — no grid, no baked blob (NGUYEN_TAC 2). The scan costs ~100 ms over
// 3324 names / 4217 runs, so it is cached per street index: the registry rebuilds
// this module every time the player walks back inside LOAD_R.
let NEAR_C = null, NEAR_MI = -1;
function crossRoads(mi, ownRefs, bb) {
  if (NEAR_C && NEAR_MI === mi) return NEAR_C;
  const nm = streetNames(), out = [];
  for (let i = 0; i < nm.length; i++) {
    for (const pts of streetLines(i)) {
      if (!pts || pts.length < 2 || ownRefs.has(pts)) continue;
      for (let k = 1; k < pts.length; k++) {
        const ax = pts[k - 1][0], az = pts[k - 1][1], bx = pts[k][0], bz = pts[k][1];
        if (Math.min(ax, bx) > bb[1] + NEAR || Math.max(ax, bx) < bb[0] - NEAR
          || Math.min(az, bz) > bb[3] + NEAR || Math.max(az, bz) < bb[2] - NEAR) continue;
        out.push([ax, az, bx, bz, (roadWidthAt((ax + bx) / 2, (az + bz) / 2) || 5) / 2]);
      }
    }
  }
  NEAR_MI = mi;
  return (NEAR_C = out);
}
// pad = the item's own radius + CJ: a chord blocks when its carriageway comes
// within pad of the item's CENTRE, which keeps the item's whole extent clear.
function blocked(x, z, near, pad) {
  for (const c of near) {
    if (x < Math.min(c[0], c[2]) - c[4] - pad || x > Math.max(c[0], c[2]) + c[4] + pad
      || z < Math.min(c[1], c[3]) - c[4] - pad || z > Math.max(c[1], c[3]) + c[4] + pad) continue;
    if (segDist(x, z, c[0], c[1], c[2], c[3]) < c[4] + pad) return true;
  }
  return false;
}

/** Geometry kit. THREE only arrives through build(ctx) (pr09/hf04 convention),
 *  so every builder takes K = kit(THREE). */
function kit(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const Cy = (rt, rb, h, seg, x = 0, y = 0, z = 0) =>
    new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
  const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d); // for tilted pieces (rotate then translate)
  const t = (g, hex) => { // non-indexed + one flat vertex colour (pc08 `t`, pr09 `paint`)
    const o = g.index ? g.toNonIndexed() : g, k = o.attributes.position.count;
    const c = new THREE.Color(hex), a = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { a[3 * i] = c.r; a[3 * i + 1] = c.g; a[3 * i + 2] = c.b; }
    o.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return o;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  return { B, Bx, Cy, t, m };
}

// ---------------------------------------------------------------- prop kinds
// Local frame for every kind: +Z = front (faces the carriageway), y = 0 = ground,
// x = along the frontage. Footprints stay small (widest side measured 0.98 m,
// census maxAABB) so the collider clears the carriageway and stays inside the
// pavement band G7 assumes. Every dimension below comes from
// street_profiles/hang-trong.js (house width [3.2,4.6], shops.open 0.6) or from
// NGUOI_HN_SOI.md — nothing invented at street scale.

/** Tiem tranh — Hang Trong painting shop spilled onto the pavement (NGUOI_HN_SOI.md:10
 *  "hang tran ra truoc cua dung mat hang"): A-frame easel + canvas + a bench of
 *  sheets + rolled scrolls on the ground. */
function tranhProp(K, r) {
  const p = [
    K.t(K.B(0.05, 1.58, 0.05, -0.30, 0.79, 0.17), C.woodDk),   // easel front legs
    K.t(K.B(0.05, 1.58, 0.05, 0.30, 0.79, 0.17), C.woodDk),
    K.t(K.B(0.05, 1.46, 0.05, 0.00, 0.73, -0.21), C.woodDk),   // back leg
    K.t(K.B(0.68, 0.04, 0.04, 0.00, 1.12, 0.16), C.wood),      // cross bar
    K.t(K.Bx(0.62, 0.76, 0.025).rotateX(-0.09).translate(0, 0.94, 0.19), C.canvas),
    K.t(K.B(0.62, 0.05, 0.03, 0.00, 0.56, 0.20), C.wood),      // canvas ledge
    K.t(K.B(0.34, 0.44, 0.02).rotateY(0.5).translate(-0.27, 0.24, -0.05), C.canvas),
    K.t(K.B(0.82, 0.05, 0.30, 0.03, 0.44, -0.06), C.woodLt),   // bench top
    K.t(K.B(0.05, 0.42, 0.05, -0.30, 0.21, -0.06), C.wood),    // bench legs
    K.t(K.B(0.05, 0.42, 0.05, 0.38, 0.21, -0.06), C.wood),
    K.t(K.B(0.40, 0.012, 0.26, 0.04, 0.47, -0.06), C.paper),   // sheets on the bench
    K.t(K.B(0.30, 0.010, 0.22, -0.14, 0.48, -0.02), C.paper),
  ];
  for (let i = 0; i < 3; i++)                                  // rolled scrolls, front-left
    p.push(K.t(K.Cy(0.033, 0.033, 0.46, 7).rotateZ(Math.PI / 2)
      .translate(-0.20 + r() * 0.08, 0.16 + i * 0.075, 0.20 - i * 0.02),
      i === 1 ? C.woodLt : C.paper));
  return K.m(p);
}

/** Hieu sach cu — used-book stall: trestle table + open crate + uneven stacks. */
function sachProp(K, r) {
  const p = [
    K.t(K.B(0.88, 0.05, 0.44, 0.00, 0.76, 0.00), C.woodLt),    // trestle top
    K.t(K.B(0.05, 0.74, 0.40, -0.40, 0.37, 0.00), C.wood),     // end panels
    K.t(K.B(0.05, 0.74, 0.40, 0.40, 0.37, 0.00), C.wood),
    K.t(K.B(0.74, 0.04, 0.05, 0.00, 0.30, 0.00), C.woodDk),    // stretcher
    K.t(K.B(0.36, 0.24, 0.30, -0.22, 0.90, -0.02), C.woodDk),  // open crate
    K.t(K.B(0.32, 0.03, 0.26, -0.22, 1.03, -0.02), C.wood),    // crate rim
    K.t(K.B(0.30, 0.14, 0.24, 0.22, 0.86, 0.00), C.book1),     // stacks on the top
    K.t(K.B(0.28, 0.10, 0.22, 0.22, 0.98, 0.01), C.book2),
    K.t(K.B(0.26, 0.07, 0.20, 0.21, 1.06, 0.00), C.book3),
  ];
  for (let i = 0; i < 3; i++) {                                // ground piles, uneven
    const x = -0.30 + i * 0.28 + (r() - 0.5) * 0.06;
    p.push(K.t(K.B(0.24, 0.20, 0.22, x, 0.10, 0.13), i === 1 ? C.book2 : C.book1));
    p.push(K.t(K.B(0.20, 0.05, 0.19, x + 0.01, 0.22, 0.13), C.paper));
  }
  return K.m(p);
}

/** Bien hieu go — one kind (G2): dark-lacquered plank on two iron brackets, flat
 *  against the facade. NO lettering and NO atlas cells (G3): px01_signs.js owns
 *  the Hang Trong sign band (y 3.75..4.60) and burns atlas cells, so this plank
 *  carries a carved border + stroke bars instead of glyphs. No collider (T8):
 *  bottom y = BOARD_Y = 4.85 m, above px01's 4.60 m top (T6). */
function boardProp(K, r) {
  const W = 1.90, H = 0.42, T = 0.055, y = BOARD_Y + H / 2;
  const p = [
    K.t(K.B(W, H, T, 0, y, 0), C.lacq),                         // plank
    K.t(K.B(W, 0.035, 0.012, 0, y + H / 2 - 0.030, T / 2), C.gold), // carved border
    K.t(K.B(W, 0.035, 0.012, 0, y - H / 2 + 0.030, T / 2), C.gold),
    K.t(K.B(0.035, H, 0.012, -W / 2 + 0.030, y, T / 2), C.gold),
    K.t(K.B(0.035, H, 0.012, W / 2 - 0.030, y, T / 2), C.gold),
  ];
  let x = -W / 2 + 0.16;                                        // stroke bars, not glyphs
  while (x < W / 2 - 0.16) {
    const w = 0.07 + r() * 0.09, h = 0.14 + r() * 0.12;
    p.push(K.t(K.B(w, h, 0.014, x, y + (r() - 0.5) * 0.06, T / 2 + 0.004),
      r() < 0.22 ? C.gold : C.paper));
    x += w + 0.05 + r() * 0.05;
  }
  for (const sx of [-0.72, 0.72]) {                             // brackets into the wall
    p.push(K.t(K.B(0.05, 0.05, BRANCH, sx, y + 0.10, -T / 2 - BRANCH / 2), C.iron));
    p.push(K.t(K.B(0.05, 0.30, 0.04, sx, y + 0.10, -T / 2 - BRANCH + 0.02), C.iron));
  }
  return K.m(p);
}

// ------------------------------------------------------------- crossing wires
/** Day dien ngang (G4): ONE LineSegments for the whole street. Spans run
 *  PERPENDICULAR to the centreline, anchored on the building line both sides;
 *  each span is a 3-strand bundle (STRAND) because the real photos show parallel
 *  strands, not one wire; the sag is the parabola from flags.js:186
 *  (`y0 - 4*sag*u*(1-u)`). No collider (T8): the lowest vertex is y0 - sag,
 *  >= 5.70 m (T7 floor 5.6; y0 >= 6.10, sag <= 0.40). */
function wireGeo(THREE, spans) {
  const pos = [], N = 7;
  for (const s of spans) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz) || 1;
    const px = -dz / L, pz = dx / L;                  // along the street
    for (const o of STRAND)
      for (let k = 0; k < N; k++)
        for (const u of [k / N, (k + 1) / N])
          pos.push(s.ax + dx * u + px * o, s.y0 - 4 * s.sag * u * (1 - u),
            s.az + dz * u + pz * o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

let WIREMAT = null;
function wireMat(THREE) { // module-level like pc08 MAT: build/unload never leaks it
  return WIREMAT || (WIREMAT = new THREE.LineBasicMaterial({ color: C.wire }));
}

let MAT = null;
function propMat(THREE) { // shared vertex-colour material (pc08 recipe, no atlas cells)
  return MAT || (MAT = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide,
  }));
}

// ------------------------------------------------------------------ placement
const MARGIN = 0.08;          // kerb -> prop back face
const BOARD_DENS = 0.75;      // boards per slot: NGUOI_HN_SOI.md:15 dense layering.
//   Photo density pass: GC/02/06 show a sign above nearly every shop front
//   (0.45 -> 0.62 -> 0.75, census-verified each). Boards cost no draw call.

/** Everything is derived from profiles.js at RUNTIME (T2): no baked coordinate,
 *  so the module cannot drift from streets.json. Rejections: water (ctx.isWater,
 *  pr09 form), crossing-street corridors (T4), street ends (T5). */
function placeAll(ctx) {
  const nm = streetNames();
  let mi = -1;
  for (let i = 0; i < nm.length; i++) if (nm[i] && normName(nm[i]) === WANT) { mi = i; break; }
  if (mi < 0) return null;                        // street not in this tree -> no-op
  const runs = streetLines(mi);
  if (!runs.length) return null;
  let w = runs[0], best = 0;
  for (const r of runs) {                         // longest run = the centreline
    const c = cumOf(r), L = c[c.length - 1];
    if (L > best) { best = L; w = r; }
  }
  const cum = cumOf(w), L = cum[cum.length - 1];
  if (L < 80) return null;
  const bb = [1e9, -1e9, 1e9, -1e9];
  for (const q of w) {
    if (q[0] < bb[0]) bb[0] = q[0];
    if (q[0] > bb[1]) bb[1] = q[0];
    if (q[1] < bb[2]) bb[2] = q[1];
    if (q[1] > bb[3]) bb[3] = q[1];
  }
  const near = crossRoads(mi, new Set(runs), bb); // own street dropped by identity
  const root = seedOf(nm[mi]);
  const wr = mulberry32((root ^ 0x9e3779b9) >>> 0); // wire stream, separate from prop stream
  const props = [], boards = [], spans = [];
  const lo = T0 * L, hi = T1 * L;
  let nextCable = lo + CABLE_STEP * 0.5;
  for (let s = lo; s <= hi + 1e-6; s += STEP) {
    const p = atS(w, cum, s);
    const halfW = (roadWidthAt(p.x, p.z) || 5) / 2; // roadAt's own fallback
    const prof = profileAt(p.x, p.z) || {};
    const sw = prof.sidewalk || 0.8;
    const band = Math.max(0.6, sw);               // board line: facade = halfW + sidewalk
    for (const side of [-1, 1]) {
      const sd = (Math.imul(Math.round(s * 10) + 1, 2654435761)
        ^ Math.imul(side + 2, 40503) ^ root) >>> 0;
      const r = mulberry32(sd);
      const nx = -p.dz * side, nz = p.dx * side;  // outward lateral normal
      const yaw = Math.atan2(-nx, -nz);           // local +Z faces the carriageway
      if (sw >= 0.6) {                            // T3: keep inside the pavement band
        const kind = r() < 0.55 ? 'tranh' : 'sach';
        const off = halfW + MARGIN + PDEPTH;      // back face MARGIN off the kerb
        const x = p.x + nx * off, z = p.z + nz * off;
        // T3/T4: reject water, and reject any slot whose whole footprint would
        // land in a crossing carriageway. The pad is the prop's own radius + CJ,
        // so the guarantee holds for whatever yaw the prop ends up with.
        if (!ctx.isWater(x, z) && !blocked(x, z, near, PRAD + CJ))
          props.push({ kind, x, z, yaw, seed: (sd ^ 0x5bf03635) >>> 0 });
      }
      if (r() < BOARD_DENS) {                     // T6: band 4.85..5.27, px01 tops 4.60
        const off = halfW + band + 0.03;
        const x = p.x + nx * off, z = p.z + nz * off;
        // No scale jitter on boards: dummy.scale scales about the WORLD origin, so
        // it also scaled the mount height (census run 2 measured 4.447..5.778
        // instead of 4.85..5.27, breaking T6). Variety comes from the carved
        // border + stroke-bar pattern and from the board density, not from size.
        if (!blocked(x, z, near, BRAD + CJ))
          boards.push({ x, z, yaw, seed: (sd ^ 0x1b873593) >>> 0 });
      }
    }
    while (s >= nextCable && nextCable <= hi) {   // crossing span at this station
      const q = atS(w, cum, nextCable);
      const reach = (roadWidthAt(q.x, q.z) || 5) / 2 // roadAt's own fallback
        + Math.max(0.6, (profileAt(q.x, q.z) || {}).sidewalk || 0.8) + 0.10;
      const nx = -q.dz, nz = q.dx;
      const ax = q.x - nx * reach, az = q.z - nz * reach;
      const bx = q.x + nx * reach, bz = q.z + nz * reach;
      // Ends land at the lamp cable height (WIRE_Y = lamps_main PH 6.5 - 0.4), so
      // the crossing wires read as part of the same tangle as the along-street
      // run instead of floating above it. Sag is capped at 0.40 m so the lowest
      // vertex stays >= 5.70 m (T7 floor 5.6): sag = 4*sag*u*(1-u) peaks at u=0.5.
      spans.push({ ax, az, bx, bz, y0: WIRE_Y + wr() * 0.04, sag: 0.28 + wr() * 0.12 });
      nextCable += CABLE_STEP;
    }
  }
  return { props, boards, spans, L };
}

// ---------------------------------------------------------------------- build
const MOD = {
  id: 'GK02',
  // bbox of Phố Hàng Trống x[-349.5,-139.0] z[-278.0,100.0]; centre + half-diagonal
  // 216.3 m -> r 225 (registry LOAD_R 400 => loads within 625 m of the centre).
  area: { x: -244.25, z: -89.0, r: 225 },
  build(ctx) {
    const THREE = ctx.THREE;
    const group = new THREE.Group();
    group.name = 'phoco_GK02';
    const cols = [], geos = [];
    const plan = placeAll(ctx);
    if (!plan) return { group, cols, geos, draws: 0 }; // street absent: empty, harmless
    const K = kit(THREE), dummy = new THREE.Object3D();
    const pp = [];
    const inst = (g, x, z, yaw) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      g.applyMatrix4(dummy.matrix);               // baked into world space
      pp.push(g);
      g.computeBoundingBox();                     // already world space after apply
      const b = g.boundingBox;
      return [b.min.x, b.min.z, b.max.x, b.max.z, b.max.y];
    };
    for (const it of plan.props) {
      // T8: the collider IS the measured world AABB of this instance, so no
      // constant can overshoot it (houses.js:479-484 collars a 3.2 m kind=roof
      // shed with a 9.6-16 m box — the invisible wall this module must not repeat).
      const ab = inst((it.kind === 'tranh' ? tranhProp : sachProp)(K, mulberry32(it.seed)),
        it.x, it.z, it.yaw);
      const col = ctx.colliders.add([ab[0], 0, ab[1]], [ab[2], ab[4], ab[3]], null);
      if (col) cols.push(col);
    }
    for (const it of plan.boards) // T6 band 4.85..5.27 m, merged into the same draw
      inst(boardProp(K, mulberry32(it.seed)), it.x, it.z, it.yaw); // no collider: above heads
    if (pp.length) {
      const merged = K.m(pp);
      for (const g of pp) g.dispose();            // only the merged buffer is kept
      const mesh = new THREE.Mesh(merged, propMat(THREE));
      mesh.name = 'phoco_GK02_props';
      mesh.frustumCulled = false;                 // short street; pc08 convention
      group.add(mesh);
      geos.push(merged);
    }
    if (plan.spans.length) {
      const wg = wireGeo(THREE, plan.spans);
      const wl = new THREE.LineSegments(wg, wireMat(THREE));
      wl.name = 'phoco_GK02_wires';
      wl.frustumCulled = false;
      group.add(wl);
      geos.push(wg);
    }
    return { group, cols, geos, draws: (pp.length ? 1 : 0) + (plan.spans.length ? 1 : 0) };
  },
};

// CIRCULAR-IMPORT GUARD (PC01 Addendum A2, pc08.js:181-192): the registry's bottom
// `import './gk02.js'` line is HOISTED, so this body can evaluate before the
// registry's `const MODS`. Sync first; on TDZ defer ONE microtask.
try { registerPhoCo(MOD); } catch (e) { queueMicrotask(() => registerPhoCo(MOD)); }