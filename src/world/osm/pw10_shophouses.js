// pw10_shophouses.js — WAVE 26 PW10: Old Quarter round 5 — shop-house facade
// identity for the three named trade streets: Hang Bac (silver), Hang Ngang
// (fabric/footwear), Hang Dao (silk/clothing). Matched to OSM building
// outlines: every element hangs off a street-facing ring edge of a real OSM
// building (tiles fetched at runtime, same scheme as houses.js).
// Per-street palette identity (cloth / trim / glyph / band), following the
// street profiles (street_profiles/hang-*.js) and the PT05 trade-street
// precedent (patches/PT05_tho18.patch — NOT in the v9 base):
//   Hang Bac    crimson  + gold   + silver glyphs  (silver_display goods
//               already exist via HF02 decor json — no ground goods here)
//   Hang Ngang  indigo   + cream  + fabric-roll glyphs + bolt-stack goods
//   Hang Dao    peach    + cream  + swatch glyphs    + silk-display goods
// Placed in the facade bands PT05 proved FREE of existing geometry (shopfront
// awnings y>=2.56 at depth<=0.6, houses.js sign bands y 2.6-3.3 at depth 0.15,
// blade signs y>=3.3, laundry y>=4.1):
//   1. painted sidewalk threshold bands, one per building frontage (ground)
//   2. hanging vertical trade boards, y 1.05-2.52, depth hw+0.30, per-street
//      glyph shapes (no lettering, no brands — PR06/PS11 precedent)
//   3. pennant garland strings, y 2.26-2.48, depth hw+0.42
//   4. trade goods on the sidewalk (Hang Ngang bolt stacks, Hang Dao silk
//      displays), ground y<=0.76, live-collider + spacing guarded
// Budget: ONE merged vertex-colour static mesh = 1 draw call. Visual-only
// (HF07/PT05 precedent): no colliders added. Deterministic: mulberry32 seeded
// per (street, frontage). Road guard: every placement rejects any decoded
// roadway (segD2) + renderer roadAt width; C.onRoad must stay 0. Counters on
// window.__pw10; lowfx: densities x0.6.
import { mergeTransformed } from './merge_geo.js';
import { roadAt } from './profiles.js';
import { mulberry32 } from '../../core/00_const.js';

const STREETS = [
  { key: 'bac', match: 'hàng bạc', cloth: 0x8a1f1f, trim: 0xd9a441, glyph: 0xd9dee3, band: 0x7e4a42, goods: 0 },
  { key: 'ngang', match: 'hàng ngang', cloth: 0x33518a, trim: 0xf0e6c8, glyph: 0xf5f0e6, band: 0x4a5a7a, goods: 1 },
  { key: 'dao', match: 'hàng đào', cloth: 0xd95f3a, trim: 0xf5d9b0, glyph: 0xe0b23c, band: 0x9a5a42, goods: 1 },
];
const HALF_W = [5.5, 4.75, 4.25, 3.75, 2.75, 2.25, 2, 1.6]; // class -> half width
const CAP = { bands: 220, boards: 96, strings: 150, goods: 84 };
const PER_STREET = 72;
const C_CORD = 0x3a3226, C_IRON = 0x2b2b2e;
const WOOD = 0x8a6a3c, WOOD2 = 0x6b4a2f;
// silk / fabric colours for the ground goods (Hang Ngang bolts, Hang Dao silk)
const SILK = [0xc94f4f, 0x3a5f9b, 0xe0b23c, 0x7a9b5a, 0xd98ab0, 0xf0e6d0, 0x8a5aa8];

function strSeed(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function segD2(ax, az, bx, bz, px, pz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return qx * qx + qz * qz;
}

export function create(ctx) {
  const city = ctx.city, THREE = ctx.THREE;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;
  const C = {
    built: 0, rebuilds: 0, outlines: 0, bands: 0, boards: 0, strings: 0, goods: 0,
    onRoad: 0, errs: 0, bac: 0, ngang: 0, dao: 0,
  };
  if (typeof window !== 'undefined') window.__pw10 = C;
  const dens = ctx.lowfx ? 0.6 : 1;

  // ---------- unit templates ----------
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  // fabric bolt: cylinder lying along local +X (baked), yaw then aims it
  const rollG = new THREE.CylinderGeometry(0.075, 0.075, 1, 8);
  rollG.rotateZ(Math.PI / 2);
  const UP = new THREE.Vector3(0, 1, 0);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  let parts = [];
  function P(geo, x, y, z, sx, sy, sz, hex, yaw) {
    const m = new THREE.Matrix4();
    m.compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw || 0), V3(sx, sy, sz));
    parts.push({ geo, m, colorHex: hex });
  }

  // ---------- persistent scene objects (1 draw) ----------
  const group = new THREE.Group(); group.name = 'pw10-shophouses';
  const matStatic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), matStatic);
  mesh.name = 'pw10-static'; mesh.frustumCulled = false;
  group.add(mesh);
  ctx.scene.add(group);

  // ---------- OSM ingest: the three trade streets (streets.json decode) ----------
  let segs = []; // {ax,az,bx,bz,hw,cls,si}
  function ingest(data) {
    segs = [];
    const roads = data.roads || [], names = data.names || [];
    for (const r of roads) {
      const nm = r[1] >= 0 ? (names[r[1]] || '') : '';
      if (!nm) continue;
      const low = nm.toLowerCase();
      let si = -1;
      for (let i = 0; i < STREETS.length; i++) if (low.includes(STREETS[i].match)) { si = i; break; }
      if (si < 0) continue;
      const e = r[2];
      if (!e || e.length < 4) continue;
      const hw = HALF_W[r[0]] || 2;
      let x = e[0] / 2, z = e[1] / 2;
      for (let i = 2; i + 1 < e.length; i += 2) {
        const nx = x + e[i] / 2, nz = z + e[i + 1] / 2;
        if (Math.hypot(nx - x, nz - z) >= 0.5) segs.push({ ax: x, az: z, bx: nx, bz: nz, hw, cls: r[0], si });
        x = nx; z = nz;
      }
    }
  }

  // ---------- building outlines -> street-facing frontages ----------
  // One frontage per building: the ring edge closest to a street centreline
  // whose outward normal faces the street. Tile files fetched once (bbox of
  // the decoded streets + 25 m), deduped by centroid.
  let fronts = []; // {x,z,nx,nz,len,si, hwE,ux,uz,px,pz,tanYaw,edgeYaw}
  const seenB = new Set();
  function collectFronts(b) {
    const ring = b.ring;
    if (!ring || ring.length < 4) return;
    let cx = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cz += p[1]; }
    cx /= ring.length; cz /= ring.length;
    const key = Math.round(cx * 10) + ',' + Math.round(cz * 10);
    if (seenB.has(key)) return;
    seenB.add(key);
    const closed = Math.hypot(ring[0][0] - ring[ring.length - 1][0],
      ring[0][1] - ring[ring.length - 1][1]) < 0.05;
    const nseg = closed ? ring.length - 1 : ring.length;
    let best = null;
    for (let e = 0; e < nseg; e++) {
      const p0 = ring[e], p1 = ring[(e + 1) % ring.length];
      const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      const len = Math.hypot(dx, dz);
      if (len < 2.5) continue;
      let nx = dz / len, nz = -dx / len;                 // outward (away from centroid)
      const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
      if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
      for (const s of segs) {
        const d = Math.sqrt(segD2(s.ax, s.az, s.bx, s.bz, mx, mz));
        if (d > s.hw + 4.5) continue;
        // street direction at the edge, and the side its normal faces
        const sdx = s.bx - s.ax, sdz = s.bz - s.az, sl = Math.hypot(sdx, sdz) || 1;
        const sux = sdx / sl, suz = sdz / sl;
        const side = nx * -suz + nz * sux >= 0 ? 1 : -1; // perp(-suz,sux) side
        const toward = nx * (-suz * side) + nz * (sux * side);
        if (toward < 0.3) continue;                      // edge must face the street
        if (!best || d < best.d) best = { d, mx, mz, nx, nz, len, si: s.si, s, sux, suz };
      }
    }
    if (!best) return;
    const s = best.s;
    const wMid = (roadAt(best.mx, best.mz) || [0, 0])[1] || 0;
    const hwE = Math.max(s.hw, wMid / 2);
    // projection of the edge midpoint on the street line
    const t = Math.max(0, Math.min(1,
      ((best.mx - s.ax) * (s.bx - s.ax) + (best.mz - s.az) * (s.bz - s.az)) /
      Math.max(1e-6, (s.bx - s.ax) ** 2 + (s.bz - s.az) ** 2)));
    const px = s.ax + (s.bx - s.ax) * t, pz = s.az + (s.bz - s.az) * t;
    const inv = 1 / Math.max(1e-6, Math.hypot(best.mx - px, best.mz - pz));
    fronts.push({
      x: best.mx, z: best.mz, nx: best.nx, nz: best.nz, len: best.len, si: best.si,
      hwE, d: best.d, ux: best.sux, uz: best.suz, px, pz,
      sx: (best.mx - px) * inv, sz: (best.mz - pz) * inv, // street -> building
      tanYaw: Math.atan2(-best.suz, best.sux),
      edgeYaw: Math.atan2(best.nx, best.nz),
    });
  }
  // [F11 row5 BUG_DO_TIM] tile-manifest filter (ps05_market/pr12_signs pattern):
  // assets/osm/index.json lists the 939 real tiles; a cell outside the map 404s in
  // the console. Cached promise; if index.json is unreadable -> null -> fetch all.
  let tileManifestP = null;
  const tileManifest = () => (tileManifestP || (tileManifestP =
    fetch('assets/osm/index.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((dd) => (dd && dd.tiles ? new Set(dd.tiles.map((t) => t.i + ',' + t.j)) : null))
      .catch(() => null)));
  async function loadOutlines() {
    if (!segs.length) return;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const s of segs) {
      x0 = Math.min(x0, s.ax, s.bx); x1 = Math.max(x1, s.ax, s.bx);
      z0 = Math.min(z0, s.az, s.bz); z1 = Math.max(z1, s.az, s.bz);
    }
    const keys = [];
    for (let i = Math.floor((x0 - 25) / 500); i <= Math.floor((x1 + 25) / 500); i++)
      for (let j = Math.floor((z0 - 25) / 500); j <= Math.floor((z1 + 25) / 500); j++)
        keys.push(i + ',' + j);
    const mf = await tileManifest();
    for (const k of keys) {
      if (mf && !mf.has(k)) continue;      // tile absent from the map: skip silently
      const [i, j] = k.split(',');
      try {
        const r = await fetch('assets/osm/t_' + i + '_' + j + '.json');
        if (!r.ok) continue;
        const d = await r.json();
        for (const b of d.buildings || []) collectFronts(b);
      } catch (e) { /* optional asset */ }
    }
    C.outlines = fronts.length;
    force = true;
  }

  // ---------- placement guards (PT05 scheme) ----------
  const grid = new Map(), GC = 6;
  const gk = (ix, iz) => ix * 92821 + iz;
  function addSpot(x, z, r) {
    const k = gk(Math.floor(x / GC), Math.floor(z / GC));
    let L = grid.get(k); if (!L) grid.set(k, L = []);
    L.push(x, z, r);
  }
  function clearSpot(x, z, r) {
    const ix = Math.floor(x / GC), iz = Math.floor(z / GC);
    for (let i = ix - 1; i <= ix + 1; i++) for (let j = iz - 1; j <= iz + 1; j++) {
      const L = grid.get(gk(i, j)); if (!L) continue;
      for (let t = 0; t < L.length; t += 3) {
        const dx = L[t] - x, dz = L[t + 1] - z, rr = r + L[t + 2] + 0.4;
        if (dx * dx + dz * dz < rr * rr) return false;
      }
    }
    return true;
  }
  function roadClear(x, z, r) {
    for (const s of segs) {
      const rr = s.hw + r;
      if (segD2(s.ax, s.az, s.bx, s.bz, x, z) < rr * rr) return false;
    }
    const ra = roadAt(x, z);
    if (ra && ra[0] < ra[1] / 2 + r + 0.3) return false; // renderer-width check
    return true;
  }
  function goodsOk(x, z, r) {
    if (!roadClear(x, z, r)) return false;
    const cols = city.colliders;
    if (cols && cols.query && cols.query(x, z, 0.15).length) return false;
    if (!clearSpot(x, z, r)) return false;
    return true;
  }

  // ---------- feature builders (PT05-proven free facade bands) ----------
  // 1. painted sidewalk threshold band + trim stripe, ground y~0.15
  function bandParts(st, f) {
    const len = Math.min(f.len * 0.92, 7);
    const bx = f.x + f.nx * 0.9, bz = f.z + f.nz * 0.9;
    if (!roadClear(bx, bz, 0.4)) return false;
    P(boxG, bx, 0.15, bz, len, 0.05, 1.1, st.band, f.edgeYaw);
    // trim stripe on the street-side edge of the band
    P(boxG, bx - f.nx * 0.48, 0.156, bz - f.nz * 0.48, len * 0.96, 0.045, 0.13, st.trim, f.edgeYaw);
    return true;
  }
  // 2. hanging vertical trade board, y 1.05-2.52, per-street glyph shapes.
  //    (fx,fz) = unit vector board->street; (ux,uz) = street direction.
  function boardParts(st, x, z, yaw, fx, fz, ux, uz) {
    const bw = 0.34, bh = 1.27, byc = 1.665;
    P(boxG, x, 2.56, z, 0.5, 0.035, 0.035, C_IRON, yaw);        // crossbar
    P(boxG, x, 2.44, z, 0.02, 0.22, 0.02, C_CORD, yaw);         // cord
    P(boxG, x, 2.335, z, bw + 0.06, 0.05, 0.05, st.trim, yaw);  // top cap
    P(boxG, x, byc, z, bw, bh, 0.05, st.cloth, yaw);            // body
    P(boxG, x, 0.995, z, bw + 0.06, 0.05, 0.05, st.trim, yaw);  // bottom cap
    const gx = x + fx * 0.05, gz = z + fz * 0.05;               // front face
    if (st.key === 'bac') {
      for (let k = 0; k < 3; k++)
        P(boxG, gx, 2.04 - 0.34 * k, gz, 0.2, 0.16, 0.02, st.glyph, yaw);
    } else if (st.key === 'ngang') {
      P(rollG, gx, 2.02, gz, 0.28, 1, 1, st.glyph, yaw);        // fabric rolls
      P(rollG, gx, 1.62, gz, 0.28, 1, 1, st.trim, yaw);
    } else {
      P(boxG, gx + ux * 0.09, 1.78, gz + uz * 0.09, 0.12, 0.5, 0.02, st.glyph, yaw);
      P(boxG, gx - ux * 0.09, 1.5, gz - uz * 0.09, 0.12, 0.5, 0.02, st.trim, yaw);
    }
  }
  // 3. pennant garland across the frontage, cord y2.37, pennants y~2.30
  function garlandParts(st, x, z, yaw, len) {
    P(boxG, x, 2.37, z, len, 0.015, 0.015, C_CORD, yaw);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5 - 0.5;
      P(boxG, x + cy * len * t, 2.3, z - sy * len * t, 0.16, 0.13, 0.012,
        i % 2 ? st.trim : st.cloth, yaw);
    }
  }
  // 4. trade goods on the sidewalk (Ngang fabric bolts, Dao silk display)
  function goodsParts(st, f, rng) {
    const gx = f.x + f.nx * (1.05 + rng() * 0.75);
    const gz = f.z + f.nz * (1.05 + rng() * 0.75);
    if (!goodsOk(gx, gz, 0.6)) return false;
    addSpot(gx, gz, 0.6);
    const yaw = f.edgeYaw, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const c1 = SILK[(rng() * SILK.length) | 0], c2 = SILK[(rng() * SILK.length) | 0];
    if (st.key === 'ngang') {
      P(boxG, gx, 0.175, gz, 0.62, 0.35, 0.44, WOOD, yaw);      // crate
      if (rng() < 0.55) {
        const n = 2 + ((rng() * 2) | 0);                        // bolt stack
        for (let i = 0; i < n; i++) {
          const o = (i - (n - 1) / 2) * 0.17;
          P(rollG, gx + sy * o, 0.43 + (i % 2) * 0.14, gz + cy * o,
            0.55, 1, 1, SILK[(rng() * SILK.length) | 0], yaw + (rng() - 0.5) * 0.2);
        }
      } else {
        P(boxG, gx, 0.43, gz, 0.34, 0.16, 0.26, c1, yaw);       // folded bolts
        P(boxG, gx + 0.02, 0.57, gz, 0.3, 0.13, 0.22, c2, yaw);
      }
    } else {
      P(boxG, gx, 0.3, gz, 0.8, 0.06, 0.5, WOOD2, yaw);         // display table
      P(boxG, gx + cy * 0.3, 0.15, gz - sy * 0.3, 0.06, 0.3, 0.06, WOOD2, yaw);
      P(boxG, gx - cy * 0.3, 0.15, gz + sy * 0.3, 0.06, 0.3, 0.06, WOOD2, yaw);
      P(boxG, gx - cy * 0.16, 0.39, gz + sy * 0.16, 0.3, 0.12, 0.24, c1, yaw);
      P(boxG, gx + cy * 0.18, 0.39, gz - sy * 0.18, 0.26, 0.1, 0.2, c2, yaw);
      P(rollG, gx, 0.4, gz, 0.44, 1, 1, SILK[(rng() * SILK.length) | 0], yaw + 0.12);
    }
    return true;
  }

  // ---------- rebuild: one merged mesh = 1 draw ----------
  let force = true, ingested = false, wasLoading = false, acc = 0;
  function rebuild() {
    parts = [];
    C.bands = C.boards = C.strings = C.goods = 0;
    C.bac = C.ngang = C.dao = 0;
    const per = {};
    fronts.sort((a, b) => (a.si - b.si) || (a.px - b.px) || (a.pz - b.pz));
    for (const f of fronts) {
      const st = STREETS[f.si];
      per[f.si] = per[f.si] || 0;
      if (per[f.si] >= PER_STREET) continue;
      const rng = mulberry32(strSeed(st.key) ^ ((f.px * 73) | 0) ^ ((f.pz * 91) | 0));
      // 1. sidewalk threshold band (every frontage)
      if (C.bands < CAP.bands && bandParts(st, f)) { C.bands++; per[f.si]++; }
      // 2. hanging trade board, tied to the frontage. Depth = max(PT05 band,
      //    facade distance + 0.45) so it never lands inside the road (the
      //    renderer-width term of roadClear has a +0.3 margin) nor inside
      //    the building wall.
      if (C.boards < CAP.boards && rng() < 0.8 * dens) {
        const bd = Math.max(f.hwE + 0.3, f.d + 0.45);
        const bx = f.px + f.sx * bd, bz = f.pz + f.sz * bd;
        if (roadClear(bx, bz, 0.15)) {
          boardParts(st, bx, bz, f.tanYaw, -f.sx, -f.sz, f.ux, f.uz);
          C.boards++; per[f.si]++; C[st.key]++;
        }
      }
      // 3. pennant garland over the frontage (same depth logic, +0.55)
      if (C.strings < CAP.strings && rng() < 0.5 * dens) {
        const sd = Math.max(f.hwE + 0.5, f.d + 0.55);
        const gxp = f.px + f.sx * sd, gzp = f.pz + f.sz * sd;
        if (roadClear(gxp, gzp, 0.15)) {
          garlandParts(st, gxp, gzp, f.tanYaw, Math.min(f.len * 0.8, 3.2));
          C.strings++; per[f.si]++;
        }
      }
      // 4. trade goods (Ngang bolts, Dao silk)
      if (st.goods && C.goods < CAP.goods && rng() < 0.5 * dens) {
        if (goodsParts(st, f, rng)) { C.goods++; per[f.si]++; C[st.key]++; }
      }
    }
    mesh.geometry.dispose();
    mesh.geometry = parts.length ? mergeTransformed(THREE, parts) : new THREE.BufferGeometry();
    C.rebuilds++;
    C.built = 1;
  }

  // ---------- update loop (PT05 pattern: ingest-once, settle rebuild,
  // plus a second force-rebuild when the async outline fetch lands) ----------
  return {
    id: 'pw10sh', group,
    count: () => C.bands + C.boards + C.strings + C.goods,
    update(h) {
      try {
        if (!ingested) {
          if (ctx.osmNames && ctx.osmNames.ready && ctx.osmNames.data) {
            ingest(ctx.osmNames.data); ingested = true;
            loadOutlines();
            force = true;
          } else return;
        }
        const st = city.tileStats ? city.tileStats() : null;
        if (st && st.loading) { wasLoading = true; return; }
        if (wasLoading) { wasLoading = false; force = true; }
        acc += h;
        if (acc < 0.4 && !force) return;
        acc = 0;
        if (!C.built || force) { rebuild(); force = false; }
      } catch (err) {
        C.errs++;
        if (C.errs < 4) console.warn('[pw10]', String(err && err.message).slice(0, 100));
      }
    },
  };
}