// pc06.js — PC06 (WAVE 18): Old Quarter signboards.
// Vertical/horizontal Vietnamese signboards on street-facing shopfronts:
// hand-painted boards by day, LED lightboxes glowing at night, trade word
// matched to the street's real trades (street_profiles shops.kinds), correct
// diacritics painted into the ONE shared PC01 atlas (7 cells: 6 trade words +
// 1 deco). Per registration: 2 instanced meshes (painted + LED) = 2 draw calls.
// Data: assets/osm/pho_co/PC06.json (gen_pc06.mjs); named-street attribution
// from assets/osm/streets.json; placement gated off the roadway (board centre
// must miss every tile road by >= width/2+0.05 and never sit on water).
// No colliders: boards are thin planes whose lowest edge is >= 2.4 m up —
// above head height, nothing to walk into (spec: colliders on solids only).

import { registerPhoCo } from './index.js';
import { registerGlobe, nightGlobes } from '../night.js';

// ---- group areas (hardcoded: registration is sync/top-level; values from
// gen_pc06.mjs output, nearest-centre clusters over the 49 OQ streets) ----
const AREAS = {
  PC06A: { x: -231.5, z: -744.0, r: 752.9 },
  PC06B: { x: -671.0, z: -246.3, r: 469.0 },
  PC06C: { x: 2.8, z: -315.8, r: 569.9 },
};
// trade words — alloc order MUST match PC06.json words[] (gen_pc06.mjs WORDS)
const WORDS = ['VÀNG BẠC', 'LỤA', 'ĐÈN LỒNG', 'CÀ PHÊ', 'MỸ NGHỆ GỖ', 'THUỐC BẮC'];
const MAXN = 3000;      // preallocated instances per mesh (fill sets .count)
const NAMED_HW = 5.5;   // named-street hit half-width: 6 m road /2 + 2.5 (parity)
const CELLUV = 0.125;   // atlas cell 256/2048 in UV units
const TILE = 500;

// ---- deterministic helpers (same recipes as houses.js) ----
function hash01(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// norm fold — MUST stay byte-identical to gen_pc06.mjs norm()
const norm = (s) => String(s).toLowerCase().replace(/đ/g, 'd').normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim();

// ---- module-cached shared state (survives unload by design; registry only
// disposes InstancedMesh instance attrs + the per-build geo clones) ----
let GEO = null, MAT_PAINT = null, MAT_LED = null, CELLS = null, ATLAS_REF = null;
const C = (typeof window !== 'undefined')
  ? (window.__phocoPC06 = {
    built: 0, instances: 0, onRoadSkipped: 0, onRoadPlaced: 0, leds: 0,
    painted: 0, vert: 0, horiz: 0, cells: 0, errs: 0, overflow: 0, dbg: null,
  })
  : null;

// word cell: white bg + black border + auto-fit black text (2-line wrap for
// long words). White bg is tinted per-instance by instanceColor -> coloured
// board with dark lettering; LED emissiveMap glows the bg, text stays dark.
function drawWord(word) {
  return (g, cell, cx, cy) => {
    g.fillStyle = '#ffffff'; g.fillRect(cx, cy, cell, cell);
    g.strokeStyle = '#141414'; g.lineWidth = 10;
    g.strokeRect(cx + 8, cy + 8, cell - 16, cell - 16);
    g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const parts = word.split(' ');
    let lines = [word], size = 60;
    g.font = 'bold ' + size + 'px sans-serif';
    if (g.measureText(word).width > cell - 44 && parts.length > 1) {
      const a = Math.ceil(parts.length / 2);
      lines = [parts.slice(0, a).join(' '), parts.slice(a).join(' ')];
      size = 46;
    }
    for (; size > 22;) {
      g.font = 'bold ' + size + 'px sans-serif';
      let wm = 0;
      for (const L of lines) wm = Math.max(wm, g.measureText(L).width);
      if (wm <= cell - 40) break;
      size -= 4;
    }
    const lh = size * 1.14, y0 = cy + cell / 2 - ((lines.length - 1) * lh) / 2;
    for (let i = 0; i < lines.length; i++) g.fillText(lines[i], cx + cell / 2, y0 + i * lh);
  };
}
// deco cell (unmapped streets): white bg + border + 3 abstract black bands
function drawDeco(g, cell, cx, cy) {
  g.fillStyle = '#ffffff'; g.fillRect(cx, cy, cell, cell);
  g.strokeStyle = '#141414'; g.lineWidth = 10;
  g.strokeRect(cx + 8, cy + 8, cell - 16, cell - 16);
  g.fillStyle = '#141414';
  for (let i = 0; i < 3; i++) g.fillRect(cx + 36, cy + 56 + i * 54, cell - 72, 26);
}

function ensureShared(ctx) {
  if (GEO && ATLAS_REF === ctx.atlas) return;
  const THREE = ctx.THREE;
  ATLAS_REF = ctx.atlas;
  GEO = new THREE.PlaneGeometry(1, 1);
  const nv = GEO.attributes.position.count;
  GEO.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3).fill(1), 3));
  // atlas cells: 6 trade words + deco (PC01 contract: PC06 = 7 cells approved)
  CELLS = WORDS.map((w) => ctx.atlas.alloc(drawWord(w)));
  const deco = ctx.atlas.alloc(drawDeco);
  if (CELLS.some((c) => !c) || !deco) {
    if (C) C.errs++;
    CELLS = null; // atlas full — signs skip themselves (fill checks CELLS)
  } else {
    CELLS.push(deco); // index 6 = deco (w:-1 streets)
    if (C) C.cells = CELLS.length;
  }
  MAT_PAINT = ctx.atlas.material(); // MeshStandardMaterial map+vertexColors
  MAT_LED = new THREE.MeshStandardMaterial({
    map: ctx.atlas.texture, emissive: 0xffffff, emissiveMap: ctx.atlas.texture,
    vertexColors: true, roughness: 0.9, metalness: 0,
  });
  // aCell picks the atlas cell; aRot=1 rotates UV 90 deg for vertical blades
  const patch = (m) => {
    m.onBeforeCompile = (s) => {
      s.vertexShader = 'attribute vec2 aCell;\nattribute float aRot;\n' + s.vertexShader
        .replace('#include <uv_vertex>',
          '#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv = mix(vMapUv, vec2(vMapUv.y, 1.0 - vMapUv.x), aRot) * ' + CELLUV + ' + aCell;\n#endif'
          + '\n#ifdef USE_EMISSIVEMAP\n\tvEmissiveMapUv = mix(vEmissiveMapUv, vec2(vEmissiveMapUv.y, 1.0 - vEmissiveMapUv.x), aRot) * ' + CELLUV + ' + aCell;\n#endif');
    };
  };
  patch(MAT_PAINT); patch(MAT_LED);
  if (C) C.dbg = { MAT_LED, nightGlobes };
}

// ---- road indexes (roadIndex copied from houses.js; roadOn = strict board
// check with hw = width/2 + 0.05; named = streets.json decode with names) ----
function gridIndex(segs) {
  const CELL = 24, grid = new Map();
  for (let k = 0; k < segs.length; k++) {
    const s = segs[k], hw = s[4];
    const x0 = Math.floor((Math.min(s[0], s[2]) - hw) / CELL), x1 = Math.floor((Math.max(s[0], s[2]) + hw) / CELL);
    const z0 = Math.floor((Math.min(s[1], s[3]) - hw) / CELL), z1 = Math.floor((Math.max(s[1], s[3]) + hw) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const key = i * 73856 + j;
      let c = grid.get(key);
      if (!c) grid.set(key, (c = []));
      c.push(k);
    }
  }
  return (x, z) => {
    const c = grid.get(Math.floor(x / CELL) * 73856 + Math.floor(z / CELL));
    if (!c) return null;
    for (const k of c) {
      const s = segs[k], dx = s[2] - s[0], dz = s[3] - s[1];
      const L2 = dx * dx + dz * dz;
      let t = L2 > 0 ? ((x - s[0]) * dx + (z - s[1]) * dz) / L2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = s[0] + dx * t - x, qz = s[1] + dz * t - z;
      if (qx * qx + qz * qz < s[4] * s[4]) return segs[k];
    }
    return null;
  };
}
function tileRoadSegs(roads) {
  const segs = [];
  for (const r of roads) {
    const pts = r.pts || [];
    const hw = (r.width || 5) / 2 + 2.5;
    for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hw]);
  }
  return segs;
}
function tileRoadOnSegs(roads) { // strict: half-width + 0.05 (board must miss roadway)
  const segs = [];
  for (const r of roads) {
    const pts = r.pts || [];
    const hw = (r.width || 5) / 2 + 0.05;
    for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hw]);
  }
  return segs;
}
// named-street index: streets.json roads[] = [cls, nameIdx, [x0*2, z0*2, dx, dz...]]
// half-metre deltas (NEVER affine); returns the folded name of the hit segment
function namedIndex(sj) {
  const names = sj.names || [], segs = [];
  for (const r of sj.roads) {
    const ni = r[1], e = r[2];
    if (ni < 0 || !e || e.length < 4) continue;
    const nm = norm(names[ni] || '');
    if (!nm) continue;
    let x = e[0] / 2, z = e[1] / 2;
    for (let i = 2; i + 1 < e.length; i += 2) {
      const x2 = x + e[i] / 2, z2 = z + e[i + 1] / 2;
      segs.push([x, z, x2, z2, NAMED_HW, nm]);
      x = x2; z = z2;
    }
  }
  const q = gridIndex(segs);
  return (x, z) => { const s = q(x, z); return s ? s[5] : null; };
}

// ---- async fill: load data + intersecting tiles, place signs ----
async function fill(gid, area, ctx, imP, imL, group, attrs) {
  const THREE = ctx.THREE;
  const [data, sj] = await Promise.all([ctx.load('pho_co/PC06.json'), ctx.load('streets.json')]);
  if (!group.parent) return; // unloaded before fill finished
  if (!CELLS) return;
  const spec = data.byStreet || {};
  const grec = (data.groups || []).find((g) => g.id === gid);
  const mine = new Set((grec && grec.streets) || []);
  const named = namedIndex(sj);
  const i0 = Math.floor((area.x - area.r) / TILE), i1 = Math.floor((area.x + area.r) / TILE);
  const j0 = Math.floor((area.z - area.r) / TILE), j1 = Math.floor((area.z + area.r) / TILE);
  const files = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) files.push('t_' + i + '_' + j + '.json');
  const tiles = await Promise.all(files.map((f) => ctx.load(f).catch(() => null)));
  if (!group.parent) return;

  const { aCellP, aCellL, aRotP, aRotL } = attrs;
  const M = new THREE.Matrix4(), BAS = new THREE.Matrix4(), Q = new THREE.Quaternion();
  const POS = new THREE.Vector3(), SCL = new THREE.Vector3(), COL = new THREE.Color();
  const XA = new THREE.Vector3(), YA = new THREE.Vector3(), ZA = new THREE.Vector3();
  let nP = 0, nL = 0;

  const place = (im, n, cell, rot, bx, by, bz, ax, ay, az, zx, zy, zz, w, h, hex) => {
    if (n >= MAXN) { if (C) C.overflow++; return n; }
    POS.set(bx, by, bz);
    XA.set(ax, ay, az); YA.set(0, 1, 0); ZA.set(zx, zy, zz);
    BAS.makeBasis(XA, YA, ZA);
    Q.setFromRotationMatrix(BAS);
    SCL.set(w, h, 1);
    M.compose(POS, Q, SCL);
    im.setMatrixAt(n, M);
    COL.set(hex); im.setColorAt(n, COL);
    const ca = im === imP ? aCellP : aCellL, ar = im === imP ? aRotP : aRotL;
    ca.array[n * 2] = cell.u0; ca.array[n * 2 + 1] = cell.v0;
    ar.array[n] = rot;
    return n + 1;
  };

  for (const t of tiles) {
    if (!t || !t.buildings) continue;
    const hitF = gridIndex(tileRoadSegs(t.roads || []));   // facing test (hw+2.5)
    const hitOn = gridIndex(tileRoadOnSegs(t.roads || [])); // board roadway check
    for (const b of t.buildings) {
      const kind = b.kind || 'yes';
      if (kind === 'temple' || kind === 'church' || kind === 'cathedral' || kind === 'shrine'
        || kind === 'shed' || kind === 'garage' || kind === 'roof' || kind === 'hut') continue;
      const ring = b.ring;
      if (!ring || ring.length < 3) continue;
      const h = b.h || 0;
      if (h < 2.6) continue; // too low for a sign over the door
      let cx = 0, cz = 0, ar2 = 0;
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i], q2 = ring[(i + 1) % ring.length];
        cx += p[0]; cz += p[1];
        ar2 += p[0] * q2[1] - q2[0] * p[1];
      }
      cx /= ring.length; cz /= ring.length; ar2 = Math.abs(ar2) / 2;
      if (ar2 > 600 || (b.levels || 3) > 7) continue; // apartment block: no shop signs
      const closed = Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 0.05;
      const segs = closed ? ring.length - 1 : ring.length;
      for (let e = 0; e < segs; e++) {
        const p0 = ring[e], p1 = ring[(e + 1) % ring.length];
        const dx = p1[0] - p0[0], dz = p1[1] - p0[1];
        const len = Math.hypot(dx, dz);
        if (len < 2.2) continue;
        const ux = dx / len, uz = dz / len;
        let nx = uz, nz = -ux; // outward normal (away from centroid), houses.js parity
        const px = (p0[0] + p1[0]) / 2, pz = (p0[1] + p1[1]) / 2;
        const mx = px - cx, mz = pz - cz;
        if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
        const fx = px + nx * 2.5, fz = pz + nz * 2.5;
        if (!hitF(fx, fz)) continue;                 // wall must face a tile road
        const street = named(fx, fz);                // ...and a NAMED street (not an alley)
        if (!street || !mine.has(street)) continue;  // ...owned by this group
        const sp = spec[street];
        if (!sp) continue;
        const rr = mulberry32((hash01(gid + ':' + p0[0].toFixed(1) + ':' + p0[1].toFixed(1) + ':' + h.toFixed(1) + ':' + kind + ':' + e) * 2147483647) | 0);
        if (rr() >= (sp.dens != null ? sp.dens : 0.55)) continue; // max 1 sign per edge
        const vert = rr() < (sp.vert != null ? sp.vert : 0.35);
        const led = rr() < (sp.led != null ? sp.led : 0.22);
        const cell = CELLS[sp.w != null ? sp.w : -1] || CELLS[6];
        let w, hh, yC, bx, bz, proj;
        if (!vert) {
          w = Math.min(len - 0.5, 2.0 + rr() * 1.6);
          if (w < 1.2) continue;
          hh = 0.5 + rr() * 0.12;
          yC = 2.75 + rr() * 0.35;             // board over the door (SHOP_H 3.2 band)
          proj = 0.10 + rr() * 0.08;
        } else {
          hh = 1.5 + rr() * 0.8;               // blade 1.5-2.3 m tall
          w = 0.55 + rr() * 0.2;               // projects 0.55-0.75 m from facade
          yC = 4.0 + rr() * 1.2;               // bottom edge >= 2.85 m (head height)
          proj = 0.06 + w / 2;
        }
        bx = px + nx * proj; bz = pz + nz * proj;
        // board centre must miss every roadway and any water
        if (hitOn(bx, bz) || (ctx.isWater && ctx.isWater(bx, bz))) {
          if (C) C.onRoadSkipped++;
          continue;
        }
        const hex = sp.pal && sp.pal.length ? sp.pal[(rr() * sp.pal.length) | 0] : '#a03a2a';
        let n;
        if (!vert) {
          // horizontal board: localX -> tangent, localY -> up, localZ -> normal
          if (led) n = nL = place(imL, nL, cell, 0, bx, yC, bz, ux, 0, uz, 0, 1, 0, nx, 0, nz, w, hh, hex);
          else n = nP = place(imP, nP, cell, 0, bx, yC, bz, ux, 0, uz, 0, 1, 0, nx, 0, nz, w, hh, hex);
        } else {
          // vertical blade: localX -> normal (out over the pavement), localY -> up
          if (led) n = nL = place(imL, nL, cell, 1, bx, yC, bz, nx, 0, nz, 0, 1, 0, ux, 0, uz, w, hh, hex);
          else n = nP = place(imP, nP, cell, 1, bx, yC, bz, nx, 0, nz, 0, 1, 0, ux, 0, uz, w, hh, hex);
        }
        if (C) {
          C.instances++;
          if (led) C.leds++; else C.painted++;
          if (vert) C.vert++; else C.horiz++;
        }
      }
    }
  }
  imP.count = nP; imL.count = nL;
  if (nP) {
    imP.instanceMatrix.needsUpdate = true;
    if (imP.instanceColor) imP.instanceColor.needsUpdate = true;
    aCellP.needsUpdate = true; aRotP.needsUpdate = true;
  }
  if (nL) {
    imL.instanceMatrix.needsUpdate = true;
    if (imL.instanceColor) imL.instanceColor.needsUpdate = true;
    aCellL.needsUpdate = true; aRotL.needsUpdate = true;
  }
  group.userData.filled = true;
}

function makeBuild(gid) {
  const area = AREAS[gid];
  return function build(ctx) {
    ensureShared(ctx);
    if (MAT_LED) registerGlobe(MAT_LED); // night.js clears nightGlobes on layer dispose; re-add each build (guard: never register null)
    const THREE = ctx.THREE;
    const group = new THREE.Group();
    group.name = 'pc06-' + gid;
    // per-build geo clones carry the instanced attrs (shared GEO stays cached);
    // returned in geos so the registry disposes them on unload
    const geoP = GEO.clone(), geoL = GEO.clone();
    const attrs = {
      aCellP: new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 2), 2),
      aCellL: new THREE.InstancedBufferAttribute(new Float32Array(MAXN * 2), 2),
      aRotP: new THREE.InstancedBufferAttribute(new Float32Array(MAXN), 1),
      aRotL: new THREE.InstancedBufferAttribute(new Float32Array(MAXN), 1),
    };
    geoP.setAttribute('aCell', attrs.aCellP); geoP.setAttribute('aRot', attrs.aRotP);
    geoL.setAttribute('aCell', attrs.aCellL); geoL.setAttribute('aRot', attrs.aRotL);
    const imP = new THREE.InstancedMesh(geoP, MAT_PAINT, MAXN);
    const imL = new THREE.InstancedMesh(geoL, MAT_LED, MAXN);
    imP.name = gid + '-painted'; imL.name = gid + '-led';
    imP.count = 0; imL.count = 0;
    imP.frustumCulled = false; imL.frustumCulled = false; // instanced bounds != geo bounds
    group.add(imP, imL);
    if (C) C.built++;
    fill(gid, area, ctx, imP, imL, group, attrs).catch((e) => {
      if (C) C.errs++;
      const P = window.__phoco;
      if (P && P.errors.length < 20) P.errors.push('PC06:' + String((e && e.message) || e).slice(0, 100));
    });
    return { group, draws: 2, geos: [geoP, geoL] };
  };
}

// Registration note (TDZ trap, 2026-12-11): the registry imports THIS module at
// its bottom marker, but ESM hoists imports — this body runs BEFORE the registry
// body, where `const MODS` is still in the temporal dead zone, so a direct
// registerPhoCo() call throws ReferenceError. Try sync (works once the registry
// lazy-inits MODS); on failure defer one microtask — the registry body has then
// run, and the host's initPhoCo (later task, after `await import`) snapshots recs.
function regAll() {
  registerPhoCo({ id: 'PC06A', area: AREAS.PC06A, build: makeBuild('PC06A') });
  registerPhoCo({ id: 'PC06B', area: AREAS.PC06B, build: makeBuild('PC06B') });
  registerPhoCo({ id: 'PC06C', area: AREAS.PC06C, build: makeBuild('PC06C') });
}
try { regAll(); } catch (e) {
  queueMicrotask(() => { try { regAll(); } catch (e2) { setTimeout(regAll, 0); } });
}