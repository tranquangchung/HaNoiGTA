// oto_dep.js — VIEC code115 line 2: the two "THUÊ Ô TÔ ĐIỆN VF" rental spots
// (one wide-street spot near the Old Quarter, one near Cat Linh station).
// Each depot: a merged 1-draw structure (slab + roof + 4 posts + counter +
// planter curbs), a brick-pavement pad with a connecting path to the street
// (1 canvas-textured mesh), a TWO-SIDED canvas sign readable from both sides
// with fitted text (NO phone number — Sketchfab rule), one rental-staff NPC,
// and 3 display VF cars (colorIdx 0/1/2) streamed in when the player is
// <200 m and disposed when >300 m (0 draws far away).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { spawnVehicle, vehiclesNear } from '../core/32_vehicles.js';
import { getLib } from '../world/35_chars.js';
import { mulberry32 } from '../core/00_const.js';

// local slab frame: +x points AT the road, +z runs along the road
const SLAB_T = 0.05;                 // thin painted pad — cars barely sit on it
const CAR_X = 1.6;                   // display-car line (nose out, toward road)
const CAR_Z = [-5.5, 0, 5.5];        // 3 bays, 1.7 m gaps — "xếp ngay ngắn"
const STAFF_L = { x: -1.8, z: 8.0 }; // staff stands beside the counter, faces road
const POSTS = [[3.4, 8.8], [-3.4, 8.8], [3.4, -8.8], [-3.4, -8.8]];
const COUNTER = { x: -3.0, z: 7.8, w: 1.6, h: 1.0, d: 2.0 };

// one vertex-colored box, ready to merge (no uv — keeps the merge 1 draw)
function boxGeo(T, w, h, d, x, y, z, col) {
  const g = new T.BoxGeometry(w, h, d).toNonIndexed();
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const ca = new Float32Array(n * 3);
  const c = new T.Color(col);
  for (let i = 0; i < n; i++) { ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(ca, 3));
  g.translate(x, y, z);
  return g;
}

// slab + roof + 4 posts + counter + counter top + planter curbs (mép bồn cây)
// = ONE merged mesh (1 draw)
function buildStructure(T) {
  const CURB = 0x8d7a63, PLANT = 0x6d4c41, BUSH = 0x2e7d32;
  const parts = [
    boxGeo(T, 8, SLAB_T, 19, 0, SLAB_T / 2, 0, 0x4a4f54),
    boxGeo(T, 8.6, 0.22, 19.6, 0, 3.61, 0, 0x0b5f57),
    boxGeo(T, 0.3, 3.5, 0.3, POSTS[0][0], 1.75, POSTS[0][1], 0x546e7a),
    boxGeo(T, 0.3, 3.5, 0.3, POSTS[1][0], 1.75, POSTS[1][1], 0x546e7a),
    boxGeo(T, 0.3, 3.5, 0.3, POSTS[2][0], 1.75, POSTS[2][1], 0x546e7a),
    boxGeo(T, 0.3, 3.5, 0.3, POSTS[3][0], 1.75, POSTS[3][1], 0x546e7a),
    boxGeo(T, COUNTER.w, COUNTER.h, COUNTER.d, COUNTER.x, SLAB_T + COUNTER.h / 2, COUNTER.z, 0x8d6e63),
    boxGeo(T, COUNTER.w + 0.1, 0.08, COUNTER.d + 0.1, COUNTER.x, SLAB_T + COUNTER.h + 0.04, COUNTER.z, 0xd7ccc8),
    // curbs framing the pad; the road edge (+x) is split by the path gap
    boxGeo(T, 0.25, 0.30, 19.4, -4.1, 0.15, 0, CURB),
    boxGeo(T, 8.4, 0.30, 0.25, 0, 0.15, -9.6, CURB),
    boxGeo(T, 8.4, 0.30, 0.25, 0, 0.15, 9.6, CURB),
    boxGeo(T, 0.25, 0.30, 7.85, 4.1, 0.15, -5.675, CURB),
    boxGeo(T, 0.25, 0.30, 7.85, 4.1, 0.15, 5.675, CURB),
    // two planters flanking the path opening (bush on a pot)
    boxGeo(T, 1.0, 0.50, 1.0, 3.5, 0.25, -2.5, PLANT),
    boxGeo(T, 0.8, 0.45, 0.8, 3.5, 0.62, -2.5, BUSH),
    boxGeo(T, 1.0, 0.50, 1.0, 3.5, 0.25, 2.5, PLANT),
    boxGeo(T, 0.8, 0.45, 0.8, 3.5, 0.62, 2.5, BUSH),
  ];
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  const m = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
  m.userData.noCast = true;
  return m;
}

// Sign — canvas text, MeshBasicMaterial so it reads day AND night. TWO
// FrontSide planes back-to-back: from behind you used to see the mirrored
// DoubleSide face (VIEC bug). Text is measureText-fitted so nothing is cut.
// No phone number anywhere (Sketchfab rule in VIEC).
function makeSign(T) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 88;
  const g = cv.getContext('2d');
  g.fillStyle = '#0e7f74'; g.fillRect(0, 0, 512, 88);
  g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeRect(5, 5, 502, 78);
  g.fillStyle = '#ffffff';
  const txt = 'THUÊ Ô TÔ ĐIỆN VF';
  let fs = 42;
  g.font = 'bold ' + fs + 'px sans-serif';
  const wpx = g.measureText(txt).width;
  if (wpx > 468) {                        // fit inside the white border
    fs = Math.max(16, Math.floor(fs * 468 / wpx));
    g.font = 'bold ' + fs + 'px sans-serif';
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(txt, 256, 47);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const geo = new T.PlaneGeometry(5.2, 0.9);
  const mat = new T.MeshBasicMaterial({ map: tex });
  const front = new T.Mesh(geo, mat);
  front.rotation.y = Math.PI / 2;         // normal -> local +x (toward road)
  front.position.set(4.14, 3.0, 0);
  const back = new T.Mesh(geo, mat);
  back.rotation.y = -Math.PI / 2;         // normal -> local -x: reads, not mirrors
  back.position.set(4.16, 3.0, 0);
  front.userData.noCast = true;
  back.userData.noCast = true;
  const grp = new T.Group();
  grp.add(front); grp.add(back);
  return grp;
}

// ---- brick pavement (nền gạch) + connecting path (đường nối ra phố) -------
// ONE quad-pair mesh with a 128px running-bond canvas texture (RepeatWrapping,
// 1 tile = 2 m), +1 draw per depot. UVs are world/2 so bricks tile across the
// pad AND the path without a seam.
function quadGeo(T, x0, x1, z0, z1, y) {
  const g = new T.BufferGeometry();
  const S = 2;                            // uv scale: 1 texture tile per 2 m
  g.setAttribute('position', new T.BufferAttribute(new Float32Array([
    x0, y, z0, x0, y, z1, x1, y, z1,
    x0, y, z0, x1, y, z1, x1, y, z0,
  ]), 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array([
    x0 / S, z0 / S, x0 / S, z1 / S, x1 / S, z1 / S,
    x0 / S, z0 / S, x1 / S, z1 / S, x1 / S, z0 / S,
  ]), 2));
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(18).fill(0), 3));
  g.attributes.normal.array.forEach((v, i) => { if (i % 3 === 1) g.attributes.normal.array[i] = 1; });
  return g;
}

function buildPaving(T, pathLen) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#9c5a41'; g.fillRect(0, 0, 128, 128);        // brick red
  g.strokeStyle = '#c9b8a8'; g.lineWidth = 3;                 // light mortar
  for (let r = 0; r < 4; r++) {                               // running bond
    const y = r * 32;
    g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
    const off = (r % 2) * 32;
    for (let c = 0; c < 2; c++) {
      const x = (off + c * 64) % 128;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke();
    }
  }
  const tex = new T.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  const geo = mergeGeometries([
    quadGeo(T, -4.2, 4.2, -9.7, 9.7, 0.065),                  // pad over the slab
    quadGeo(T, 4.0, 4.0 + pathLen, -1.8, 1.8, 0.065),         // path to street
  ]);
  const m = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex }));
  m.userData.noCast = true;
  return m;
}

export function buildDepots(ctx) {
  const T = ctx.THREE, C = ctx.city;
  const rng = mulberry32(0xc0115);        // fixed seed — same layout every session
  const root = new T.Group();
  root.name = 'otodepots';
  ctx.scene.add(root);
  const depots = [];

  // ---- keep-out: mission anchors, market, lanterns, fuel stations ----
  const keepOut = [];
  const P = C.pois || {};
  if (P.start) keepOut.push([P.start.x, P.start.z, 45]);
  for (const m of P.marketSpots || []) keepOut.push([m.x, m.z, 20]);
  for (const l of P.lanterns || []) keepOut.push([l.x, l.z, 14]);
  const fuelA = (ctx.addons || []).find((a) => a && a.id === 'fuel');
  for (const s of (fuelA && fuelA.stations) || []) keepOut.push([s.x, s.z, 34]);

  const clearPt = (x, z, r) => {
    if (C.waterAt && C.waterAt(x, z)) return false;
    if (C.colliders && C.colliders.query && C.colliders.query(x, z, r).length) return false;
    for (const k of keepOut) if (Math.hypot(k[0] - x, k[1] - z) < k[2]) return false;
    return true;
  };

  // Find a slab spot beside a WIDE street (not an alley) near `target`.
  // Cheap checks first (spatial hash), slow R.nearest() only on survivors.
  function findSpot(target, maxR, minW, corridor) {
    const R = C.roads;
    if (!R || !R.edges) return null;
    const cand = [];
    for (const e of R.edges) {
      const a = R.nodes[e.a], b = R.nodes[e.b];
      if (!a || !b || e.kind === 'lane') continue;
      const mx0 = (a.x + b.x) / 2, mz0 = (a.z + b.z) / 2;
      if (Math.hypot(mx0 - target.x, mz0 - target.z) > maxR + 45) continue;
      if ((e.w || 5) < minW) continue;
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
      if (L < 40) continue;
      const ux = dx / L, uz = dz / L;
      // several offsets: hug the street but never on it (off = half road + gap)
      for (const t of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9])
        for (const side of [1, -1])
          for (const oa of [5, 6.5, 8, 9.5, 11, 12.5, 14]) {
            const off = (e.w || 5) / 2 + oa;
            const px0 = -uz * side, pz0 = ux * side;  // road -> slab perpendicular
            const x = a.x + dx * t + px0 * off, z = a.z + dz * t + pz0 * off;
            const dT = Math.hypot(x - target.x, z - target.z);
            if (dT > maxR) continue;
            if (!clearPt(x, z, 2.5)) continue;        // cheap center prefilter
            // slab footprint (8 x 19): 15 probe points must be clear ground
            let ok = true;
            for (const u of [-4, 0, 4]) for (const n of [-9.5, -4.75, 0, 4.75, 9.5]) {
              if (!clearPt(x + px0 * u + ux * n, z + pz0 * u + uz * n, 2.5)) { ok = false; break; }
            }
            if (!ok) continue;
            // keep the sightline road -> sign clear (no tree trunk in front)
            if (corridor) {
              let okc = true;
              for (const n of [3, 6, 9, 12]) for (const lat of [-1.5, 0, 1.5]) {
                const qx = x - px0 * (4.15 + n) + ux * lat;
                const qz = z - pz0 * (4.15 + n) + uz * lat;
                if (!clearPt(qx, qz, 1.0)) { okc = false; break; }
              }
              if (!okc) continue;
            }
            cand.push({ x, z, px0, pz0, ux, uz, w: e.w || 5, oa, edge: e, dT });
          }
    }
    // prefer close + WIDE street (6m bonus per meter of road width)
    cand.sort((p, q) => (p.dT - p.w * 6) - (q.dT - q.w * 6));
    // slow check on the few survivors: must not sit on ANOTHER road either
    for (const s of cand.slice(0, 40)) {
      const nr = R.nearest(s.x, s.z);
      if (nr && nr.edge && nr.edge !== s.edge) {
        const na = R.nodes[nr.edge.a], nb = R.nodes[nr.edge.b];
        const qx = na.x + (nb.x - na.x) * nr.t, qz = na.z + (nb.z - na.z) * nr.t;
        if (Math.hypot(qx - s.x, qz - s.z) < (nr.edge.w || 5) / 2 + 5) continue;
      }
      let bad = false;
      for (const u of [-4, 4]) for (const n of [-9.5, 9.5]) {
        const qx = s.x + s.px0 * u + s.ux * n, qz = s.z + s.pz0 * u + s.uz * n;
        const nr2 = R.nearest(qx, qz);
        if (nr2 && nr2.edge && nr2.edge !== s.edge) {
          const na2 = R.nodes[nr2.edge.a], nb2 = R.nodes[nr2.edge.b];
          const rx = na2.x + (nb2.x - na2.x) * nr2.t, rz = na2.z + (nb2.z - na2.z) * nr2.t;
          if (Math.hypot(rx - qx, rz - qz) < (nr2.edge.w || 5) / 2 + 1.5) { bad = true; break; }
        }
      }
      if (!bad) return s;
    }
    return null;
  }

  // ---- one depot: structure + sign + staff + 3 streamed display cars ----
  function makeDepot(spot) {
    const dirx = spot.px0, dirz = spot.pz0;          // road -> slab
    const th = Math.atan2(dirz, -dirx);              // local +x -> world (-dirx,-dirz)
    const right = { x: -dirx, z: -dirz };
    const fwd = { x: dirz, z: -dirx };
    const gy = C.groundY ? C.groundY(spot.x, spot.z) : 0;
    const w2l = (lx, lz) => ({
      x: spot.x + right.x * lx + fwd.x * lz,
      z: spot.z + right.z * lx + fwd.z * lz,
    });

    const grp = new T.Group();
    grp.position.set(spot.x, gy, spot.z);
    grp.rotation.y = th;
    root.add(grp);
    grp.add(buildStructure(T));
    grp.add(makeSign(T));
    // brick pad + path to the street: gap = slab-edge (x 4.2) to road edge
    // (road centre sits at local x = w/2 + oa, so its near edge is at oa)
    grp.add(buildPaving(T, Math.max(1.0, spot.oa - 3.6)));

    // colliders that match the shape: 4 posts + the counter (posts are thin,
    // the rotated AABB is a hair bigger — fine for a 0.3 m post)
    const colItems = [];
    if (C.colliders && C.colliders.add) {
      for (const p of POSTS) {
        const w = w2l(p[0], p[1]);
        colItems.push(C.colliders.add([w.x - 0.35, gy, w.z - 0.35], [w.x + 0.35, gy + 3.5, w.z + 0.35], 'cột mái che'));
      }
      const cw = w2l(COUNTER.x, COUNTER.z);
      colItems.push(C.colliders.add([cw.x - 1.0, gy, cw.z - 1.2], [cw.x + 1.0, gy + 1.2, cw.z + 1.2], 'quầy thuê xe'));
    }

    // rental staff — stands beside the counter, faces the road (+x local)
    let ch = null, staffT = 0;
    function tryStaff() {
      if (ch) return;
      try {
        const lib = getLib();
        const c = lib.spawn(7, {
          palette: lib.randomColors(rng, { shirt: 0x0e7f74 }),
          shadow: false, pose: 'stand',
        });
        if (!c || !c.group) return;
        c.group.position.set(STAFF_L.x, SLAB_T, STAFF_L.z);
        c.group.rotation.y = Math.PI / 2;            // face local +x = the road
        grp.add(c.group);
        grp.updateMatrixWorld(true);
        c.group.traverse((o) => {
          if (o.isSkinnedMesh && o.skeleton) { try { o.skeleton.update(); } catch (e) { /* warm only */ } }
        });
        ch = c;
      } catch (e) { ch = null; }
    }

    // display cars: streamed <200 m in, disposed >300 m out
    const slots = [null, null, null];
    let spawnT = 0;
    // code145 VIEC: per-car LOD — >35 m swap to the far model, >150 m hide
    // (10% hysteresis so nothing flickers at the boundary). Ridden car: near.
    const CARP = CAR_Z.map((cz) => w2l(CAR_X, cz));
    const LOD2 = 35 * 35, HID2 = 150 * 150;
    const carHeading = Math.atan2(-dirx, -dirz);     // nose out, toward the road
    function spawnCar(i) {
      if (slots[i]) return slots[i];
      const p = w2l(CAR_X, CAR_Z[i]);
      const v = spawnVehicle('car', p.x, p.z, carHeading, { colorIdx: i });
      if (!v) return null;
      v._depot = api;
      v._slot = i;
      slots[i] = v;
      return v;
    }
    function dropCar(i) {
      const v = slots[i];
      if (!v) return;
      const p = ctx.player && ctx.player.state;
      if (p && p.vehicle === v) return;              // never drop the ridden car
      v.dispose();
      slots[i] = null;
    }

    const api = {
      x: spot.x, z: spot.z,
      ix: w2l(STAFF_L.x, STAFF_L.z).x, iz: w2l(STAFF_L.x, STAFF_L.z).z,
      rx: -dirx, rz: -dirz, // slab -> road (for test shots)
      slots,
      takeCar(i) { return spawnCar(i); },
      release(v) { const i = slots.indexOf(v); if (i >= 0) slots[i] = null; },   // rented out: no longer ours to hide or drop
      near(x, z, r) { return Math.hypot(x - spot.x, z - spot.z) <= r; },
      update(h, dt) {
        if (!ch) { staffT -= dt; if (staffT <= 0) { staffT = 1; tryStaff(); } }
        const p = ctx.player && ctx.player.state;
        let px = 1e9, pz = 1e9;
        if (p) {
          if (!p.onFoot && p.vehicle) { px = p.vehicle.state.x; pz = p.vehicle.state.z; }
          else { px = p.x; pz = p.z; }
        }
        const d = Math.hypot(px - spot.x, pz - spot.z);
        if (d < 200) {
          spawnT -= dt;
          if (spawnT <= 0) {
            // not on top of a rented car still standing in its bay
            const i = slots.findIndex((s, k) => !s && !vehiclesNear(CARP[k].x, CARP[k].z, 3).length);
            if (i >= 0) { spawnCar(i); spawnT = 0.35; }   // stagger: no frame spike
          }
        } else if (d > 300) {
          for (let i = 0; i < 3; i++) dropCar(i);
        }
        for (let i = 0; i < 3; i++) {              // code145: car LOD by dist
          const v = slots[i];
          if (!v) continue;
          const ridden = p && p.vehicle === v;
          const cp = CARP[i];
          const dc2 = (cp.x - px) * (cp.x - px) + (cp.z - pz) * (cp.z - pz);
          const far = ridden ? false : (v._far ? dc2 > LOD2 * 1.21 : dc2 > LOD2);
          if (far !== !!v._far) { v._far = far; v.setLod(far); }
          const hid = ridden ? false : (v._hid ? dc2 > HID2 * 1.21 : dc2 > HID2);
          if (hid !== !!v._hid) { v._hid = hid; v.group.visible = !hid; }
        }
        if (ch && ch.update) ch.update(h);
      },
      dispose() {
        for (let i = 0; i < 3; i++) { const v = slots[i]; if (v) { v.dispose(); slots[i] = null; } }
        for (const it of colItems) { try { C.colliders.remove(it); } catch (e) { /* gone */ } }
        grp.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
        });
        root.remove(grp);
      },
    };
    return api;
  }

  // pick a spot: prefer one with a clear road->sign sightline, else any legal spot
  const pickSpot = (t, r) => {
    for (const cor of [true, false])
      for (const w of [7, 6, 5]) {
        const s = findSpot(t, r, w, cor);
        if (s) return s;
      }
    return null;
  };
  // depot 1: Old Quarter — wide street, NOT an alley (min width 7 first)
  const s1 = pickSpot({ x: 599, z: -339 }, 340);
  if (s1) depots.push(makeDepot(s1));
  // depot 2: near Cat Linh station (metro.js ROUTE x0=-632, station z=380)
  const s2 = pickSpot({ x: -632, z: 380 }, 150);
  if (s2) depots.push(makeDepot(s2));

  return {
    list: depots,
    nearest(x, z, r) {
      let best = null, bd = r;
      for (const d of depots) {
        const dd = Math.hypot(x - d.x, z - d.z);
        if (dd <= bd) { bd = dd; best = d; }
      }
      return best;
    },
    update(h, dt) { for (const d of depots) d.update(h, dt); },
    dispose() { for (const d of depots) d.dispose(); root.removeFromParent(); },
  };
}