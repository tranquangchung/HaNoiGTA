// pu12_food.js — BACKLOG WAVE 23 PU12 (fp6, 2026-12-12).
// "Hang Ma / Hang Bong / Hang Cot: street food stalls, plastic stools,
// charcoal stoves, signboards, steam particles (cheap)."
// Runtime streets decode from ctx.osmNames (same feed PT05/PS05 addons use):
// Pho Hang Ma / Hang Bong / Hang Cot centre-lines from streets.json. Each
// stall = counter + 4 posts + striped tarp canopy + goods + hanging menu
// sign; charcoal stoves (bep than) with ember + pot; plastic stools; steam
// = 3 static translucent quads per steaming stove (cheap, no per-frame cost).
// ONE merged opaque mesh (vertex colours, PT05 pattern) + ONE cheap steam
// mesh => +2 draws max. Placement guards: outside ANY decoded carriageway
// (segD2) + renderer roadAt width, live-building collider reject, spacing
// grid reject. C.onRoad must stay 0. lowfx: densities x0.6.
// Overlaps: PT05 facade bands are on the wall line (depth hw+0.27..0.64,
// y<=2.52) — PU12 items sit deeper on the sidewalk (hw+1.9..2.8) and below
// y2.1; PQ05 Hang Ma lantern wires cross overhead at y2.3-2.5 — canopy top
// y2.12 clears them. Never throws; NaN-safe by construction.
import { mergeTransformed } from './merge_geo.js';
import { roadAt } from './profiles.js';

const STREETS = [
  { key: 'ma', match: 'hàng mã', canopy: [0x2f6db3, 0xe9e3d3] },
  { key: 'bong', match: 'hàng bông', canopy: [0x3f7d4f, 0xe9e3d3] },
  { key: 'cot', match: 'hàng cót', canopy: [0xb3402f, 0xe9e3d3] },
];
const CANOPY_ALT = [0x3f7d4f, 0x2f6db3, 0xb3402f, 0xc9a227]; // per-stall alternates
const HALF_W = [5.5, 4.75, 4.25, 3.75, 2.75, 2.25, 2, 1.6]; // class -> half width
const CAP = { stalls: 30, stoves: 22, stools: 70 };
const C_POST = 0x6b4a2f, C_IRON = 0x33363a, C_EMBER = 0xe05a1e, C_POT = 0x26282b;
const C_WOOD = 0x8a6a45, C_STEEL = 0x9aa0a6, C_SIGN = 0xf0e8d0, C_GLYPH = 0x22343a;
const C_RED = 0xb3282d, C_PLATE = 0xe8e6de, C_BOWL = 0x7fb0c9, C_THERMOS = 0x3f7dc9;
const STOOL = [0xd94f4f, 0x3f7dc9, 0x4fae62, 0xe8c33f];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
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
    built: 0, rebuilds: 0, stalls: 0, stools: 0, stoves: 0, steam: 0,
    onRoad: 0, errs: 0, ma: 0, bong: 0, cot: 0,
  };
  if (typeof window !== 'undefined') window.__pu12 = C;
  const dens = ctx.lowfx ? 0.6 : 1;

  // ---------- unit templates ----------
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const potG = new THREE.CylinderGeometry(0.22, 0.19, 0.18, 10);
  const bowlG = new THREE.CylinderGeometry(0.09, 0.06, 0.07, 8);
  const plateG = new THREE.CylinderGeometry(0.12, 0.12, 0.03, 8);
  const quads = new THREE.PlaneGeometry(1, 1);
  const UP = new THREE.Vector3(0, 1, 0);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  let parts = [], sparts = [];
  function P(geo, x, y, z, sx, sy, sz, hex, yaw) {
    const m = new THREE.Matrix4();
    m.compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw || 0), V3(sx, sy, sz));
    parts.push({ geo, m, colorHex: hex });
  }

  // ---------- persistent scene objects (2 draws) ----------
  const group = new THREE.Group(); group.name = 'pu12-food';
  const matStatic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), matStatic);
  mesh.name = 'pu12-static'; mesh.frustumCulled = false;
  const matSteam = new THREE.MeshBasicMaterial({
    color: 0xdfe6ea, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide,
  });
  const steamMesh = new THREE.Mesh(new THREE.BufferGeometry(), matSteam);
  steamMesh.name = 'pu12-steam'; steamMesh.frustumCulled = false; steamMesh.renderOrder = 2;
  group.add(mesh); group.add(steamMesh);
  ctx.scene.add(group);

  // ---------- OSM ingest: the three food streets ----------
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
  // ---------- placement guards ----------
  const grid = new Map(), GC = 6;
  const gk = (ix, iz) => ix * 92821 + iz;
  const placed = []; // {x,z,r} for the onRoad audit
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
  // roadway clearance: outside ANY decoded carriageway (own or other street)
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
  // cluster-member check: roadway + buildings only; the spacing grid is
  // optional (stools/stoves belong to their own stall cluster)
  function soloOk(x, z, r, useGrid) {
    if (!roadClear(x, z, r)) return false;
    const cols = city.colliders;
    if (cols && cols.query && cols.query(x, z, 0.15).length) return false;
    if (useGrid && !clearSpot(x, z, r)) return false;
    return true;
  }

  // ---------- rebuild ----------
  function rebuild() {
    parts = []; sparts = []; placed.length = 0;
    C.stalls = 0; C.stools = 0; C.stoves = 0; C.steam = 0;
    C.ma = 0; C.bong = 0; C.cot = 0;
    grid.clear();
    if (segs.length) {
      for (const s of segs) {
        const st = STREETS[s.si];
        const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz);
        if (L < 6) continue;
        const ux = dx / L, uz = dz / L;
        const wMid = (roadAt((s.ax + s.bx) / 2, (s.az + s.bz) / 2) || [0, 0])[1] || 0;
        const hwE = Math.max(s.hw, wMid / 2);
        const rng = mulberry32((strSeed(st.key) ^ Math.imul(s.ax * 73 | 0, 31) ^ Math.imul(s.az * 91 | 0, 17)) >>> 0);
        // charcoal stove (bep than) + steam quads at a world point
        const stoveAt = (wx, wz, yawS, useGrid) => {
          if (C.stoves >= CAP.stoves || !soloOk(wx, wz, 0.55, useGrid)) return;
          const cs = Math.cos(yawS), sn = Math.sin(yawS);
          const SP = (lx, ly, lz, geo, sx, sy, sz, hex) =>
            P(geo, wx + lx * cs + lz * sn, ly, wz - lx * sn + lz * cs, sx, sy, sz, hex, yawS);
          SP(0, 0.21, 0, boxG, 0.55, 0.42, 0.55, C_IRON);    // drum
          SP(0, 0.45, 0, boxG, 0.6, 0.06, 0.6, 0x2a2d31);    // rim
          SP(0, 0.49, 0, boxG, 0.34, 0.05, 0.34, C_EMBER);   // glowing coals
          SP(-0.12, 0.53, 0, boxG, 0.05, 0.03, 0.5, C_IRON); // grill bars
          SP(0.12, 0.53, 0, boxG, 0.05, 0.03, 0.5, C_IRON);
          SP(0, 0.62, 0, potG, 1.05, 1, 1.05, C_POT);        // pot on the coals
          placed.push({ x: wx, z: wz, r: 0.55 }); addSpot(wx, wz, 0.55);
          C.stoves++; C[st.key]++;
          if (rng() < 0.8 && C.steam < 54) {                 // cheap static steam
            for (let k = 0; k < 3; k++) {
              const w = 0.3 + k * 0.15;
              const m = new THREE.Matrix4();
              m.compose(V3(wx + (rng() - 0.5) * 0.16, 0.95 + k * 0.45 + rng() * 0.1, wz + (rng() - 0.5) * 0.16),
                new THREE.Quaternion().setFromAxisAngle(UP, yawS + (rng() - 0.5) * 0.8), V3(w, w, 1));
              sparts.push({ geo: quads, m, colorHex: null });
              C.steam++;
            }
          }
        };
        for (const side of [1, -1]) {
          const nx = -uz * side, nz = ux * side;
          const yawS = Math.atan2(nx, nz), cosS = Math.cos(yawS), sinS = Math.sin(yawS);
          let dAt = 7 + rng() * 9;
          while (dAt < L - 6) {
            const px = s.ax + ux * dAt, pz = s.az + uz * dAt;
            // standalone stove near the kerb (grid-checked: keeps clusters apart)
            if (rng() < 0.3 * dens) stoveAt(px + nx * (hwE + 1.15), pz + nz * (hwE + 1.15), yawS, true);
            // street food stall on the sidewalk band
            if (C.stalls < CAP.stalls && rng() < 0.62 * dens) {
              const off = 1.9 + rng() * 0.9;
              const bx = px + nx * (hwE + off), bz = pz + nz * (hwE + off);
              if (goodsOk(bx, bz, 1.5)) {
                const colA = rng() < 0.6 ? st.canopy[0] : CANOPY_ALT[(rng() * CANOPY_ALT.length) | 0];
                const colB = st.canopy[1];
                const wood = rng() < 0.5 ? C_WOOD : C_STEEL;
                const EP = (lx, ly, lz, geo, sx, sy, sz, hex) =>
                  P(geo, bx + lx * cosS + lz * sinS, ly, bz - lx * sinS + lz * cosS, sx, sy, sz, hex, yawS);
                EP(0, 0.42, 0.15, boxG, 1.7, 0.84, 0.7, wood);            // counter
                for (const ax2 of [-0.92, 0.92]) for (const az2 of [-0.4, 0.7])
                  EP(ax2, 1.0, az2, boxG, 0.09, 2.0, 0.09, C_POST);       // 4 posts
                for (let i = 0; i < 5; i++)                               // striped tarp canopy
                  EP(-0.88 + i * 0.44, 2.06, 0.12, boxG, 0.44, 0.07, 1.7, i % 2 ? colB : colA);
                EP(0, 0.62, -0.52, boxG, 1.7, 0.42, 0.05, colA);          // front skirt
                const gv = (rng() * 3) | 0;                               // counter goods
                if (gv !== 1) EP(0.35, 0.92, 0.1, potG, 0.9, 0.9, 0.9, C_POT);
                if (gv !== 2) { EP(-0.4, 0.88, 0.0, bowlG, 1, 1, 1, C_BOWL); EP(-0.12, 0.88, 0.3, bowlG, 1, 1, 1, C_BOWL); }
                if (gv === 1) EP(0.68, 1.0, 0.25, boxG, 0.13, 0.32, 0.13, C_THERMOS);
                else for (let k = 0; k < 3; k++) EP(-0.68, 0.87 + k * 0.035, 0.25, plateG, 1, 1, 1, C_PLATE);
                EP(0.92, 1.42, -0.66, boxG, 0.34, 1.3, 0.07, C_SIGN);     // hanging menu sign
                for (let k = 0; k < 4; k++)
                  EP(0.92, 1.88 - k * 0.3, -0.71, boxG, 0.22, 0.16, 0.02, k % 2 ? C_GLYPH : C_RED);
                const nSt = 2 + ((rng() * 3) | 0);                        // plastic stools
                for (let k = 0; k < nSt && C.stools < CAP.stools; k++) {
                  const lx = -0.85 + k * 0.55 + (rng() - 0.5) * 0.25, lz = -1.15 - rng() * 0.4;
                  const sx2 = bx + lx * cosS + lz * sinS, sz2 = bz - lx * sinS + lz * cosS;
                  if (!soloOk(sx2, sz2, 0.3, false)) continue;
                  const hex = STOOL[(k + C.stools) % STOOL.length];
                  P(boxG, sx2, 0.44, sz2, 0.32, 0.06, 0.32, hex, yawS);   // seat
                  P(boxG, sx2, 0.21, sz2, 0.09, 0.38, 0.09, hex, yawS);   // leg
                  placed.push({ x: sx2, z: sz2, r: 0.3 }); addSpot(sx2, sz2, 0.35);
                  C.stools++;
                }
                if (rng() < 0.7) {                                        // stove beside the stall
                  const lx = (rng() < 0.5 ? -1 : 1) * (1.25 + rng() * 0.35), lz = -0.15 + rng() * 0.3;
                  stoveAt(bx + lx * cosS + lz * sinS, bz - lx * sinS + lz * cosS, yawS, false);
                }
                placed.push({ x: bx, z: bz, r: 1.5 }); addSpot(bx, bz, 1.5);
                C.stalls++; C[st.key]++;
              }
            }
            dAt += 11 + rng() * 9;
          }
        }
      }
    }
    // onRoad audit: every placed item must sit clear of ALL roadways
    for (const p of placed) if (!roadClear(p.x, p.z, p.r)) C.onRoad++;
    finish(parts.length ? mergeTransformed(THREE, parts) : null,
      sparts.length ? mergeTransformed(THREE, sparts) : null);
    C.rebuilds++;
  }
  function finish(geo, sgeo) {
    mesh.geometry.dispose(); steamMesh.geometry.dispose();
    mesh.geometry = geo || new THREE.BufferGeometry();
    steamMesh.geometry = sgeo || new THREE.BufferGeometry();
  }

  // ---------- update loop (ingest-once + one settle rebuild for live colliders) ----------
  let ingested = false, acc = 0, wasLoading = false, force = false;
  return {
    id: 'pu12food', group,
    count: () => C.stalls + C.stools + C.stoves + C.steam,
    update(h) {
      try {
        if (!ingested) {
          if (ctx.osmNames && ctx.osmNames.ready && ctx.osmNames.data) {
            ingest(ctx.osmNames.data); ingested = true; force = true;
          } else return;
        }
        const ts = city.tileStats ? city.tileStats() : null;
        if (ts && ts.loading) { wasLoading = true; return; }
        if (wasLoading) { wasLoading = false; force = true; }
        acc += h;
        if (acc < 0.5 && !force) return;
        acc = 0;
        if (!C.built || force) { rebuild(); C.built = 1; force = false; return; }
      } catch (err) { C.errs++; if (C.errs < 4) console.warn('[pu12]', String(err && err.message).slice(0, 100)); }
    },
  };
}