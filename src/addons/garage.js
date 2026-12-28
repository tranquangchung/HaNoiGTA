// garage.js — "Tiệm độ xe Hàng Bông": vehicle customisation shop.
// Ride into the bay and stop (speed < 0.5 m/s): the menu opens by itself,
// or press B while riding inside the bay. Every option previews live on the
// vehicle you ride; Mua (Buy) pays the total of what changed, Hủy (Cancel) /
// Esc reverts the preview.
//   paint (gloss / metallic / matte), decals "tem xe", rim colour, neon
//   underglow (ground glow stronger at night), licence plate text (editable),
//   engine tiers (+8/+16/+25 % accel and top speed). No "repair" service:
//   vehicles have no damage state of their own, and a bike shop must not
//   heal the rider (code21: crash damage belongs to the hospital/rest, not here).
// Engine tiers do not touch 32_vehicles.js: the vehicle's own update() is
// wrapped and TUN.veh[type] is scaled only for the duration of that call
// (synchronous, so no other vehicle ever sees the scaled numbers).
// Louder exhaust is skipped: 60_audio.js exposes no per-vehicle pitch hook.
// The look of the player's own vehicle is saved in hanoi36_garage and
// re-applied after reload (to the scooter main.js hands out at start).
import { KIT, TUN } from '../core/00_const.js';
import { drawIcon } from './mapicons.js';

const SAVE_KEY = 'hanoi36_garage';
const BAY_TARGET = { x: 380, z: -75 };    // Old Quarter's south-west edge (Hàng Bông side)
const BAY_HALF = { w: 2.2, l: 3.4 };     // bay half width / half length (m)

const PAINTS = [
  [0xC0392B, 'Đỏ', 'Red'], [0x1B1B1F, 'Đen', 'Black'], [0xEDEDED, 'Trắng', 'White'],
  [0x1E5BB8, 'Xanh dương', 'Blue'], [0xF2C230, 'Vàng', 'Yellow'], [0x2E8B57, 'Xanh lá', 'Green'],
  [0xE84E8A, 'Hồng', 'Pink'], [0xA8ADB3, 'Bạc', 'Silver'],
];
const FINISH = {
  gloss: { vi: 'Bóng', en: 'Gloss', metal: 0.15, rough: 0.35, price: 150000 },
  metal: { vi: 'Ánh kim', en: 'Metallic', metal: 0.75, rough: 0.28, price: 250000 },
  matte: { vi: 'Nhám', en: 'Matte', metal: 0.0, rough: 0.95, price: 230000 },
};
const DECALS = {
  none: { vi: 'Không', en: 'None', price: 0 },
  side: { vi: 'Sọc hông', en: 'Side stripe', price: 80000 },
  double: { vi: 'Sọc đôi', en: 'Twin stripes', price: 110000 },
  top: { vi: 'Sọc giữa vàng', en: 'Gold centre stripe', price: 90000 },
};
const RIMS = [[0xD7DBDF, 'Crôm', 'Chrome'], [0xF2C230, 'Vàng', 'Gold'], [0x111111, 'Đen', 'Black'], [0xC0392B, 'Đỏ', 'Red']];
const NEONS = [[0x38E1FF, 'Xanh ngọc', 'Cyan'], [0xFF3EC8, 'Hồng', 'Magenta'], [0x8AFF6A, 'Xanh lá', 'Lime'], [0xFFB347, 'Cam', 'Amber']];
const TIERS = [
  { k: 1.00, vi: 'Zin', en: 'Stock', price: 0 },
  { k: 1.08, vi: 'Độ 1', en: 'Stage 1', price: 300000 },
  { k: 1.16, vi: 'Độ 2', en: 'Stage 2', price: 700000 },
  { k: 1.25, vi: 'Độ 3', en: 'Stage 3', price: 1500000 },
];
const PRICE = { rims: 120000, neon: 200000, plate: 50000 };
const PLATE_RE = /^\d{2}-[A-Z][A-Z0-9] \d{3}\.\d{2}$/;   // Hanoi bike format "29-X1 123.45"
const CAN_CUSTOM = { scooter: 1, motor: 1, car: 1 };
// rear plate anchor per type (body-local): x, y, z, width, height, twoLine
const PLATE_AT = {
  scooter: [0, 0.52, -0.66, 0.19, 0.14, true],
  motor: [0, 0.70, -0.74, 0.19, 0.14, true],
  car: [0, 0.50, -1.96, 0.46, 0.12, false],
};

const stock = () => ({ paint: null, finish: 'gloss', decal: 'none', rims: null, neon: null, plate: '', perf: 0 });
const clone = (l) => Object.assign(stock(), l || {});
const vnd = (n) => Math.round(n || 0).toLocaleString('en-US');

export function create(ctx) {
  const { THREE } = ctx;
  const live = { mats: 0, geos: 0, texs: 0 };       // objects this addon created and still owns
  const mkMat = (m) => { live.mats++; return m; };
  const mkGeo = (g) => { live.geos++; return g; };
  const freeMat = (m) => { if (m) { if (m.map && m.map._garageOwned) { m.map.dispose(); live.texs--; } m.dispose(); live.mats--; } };
  const freeGeo = (g) => { if (g) { g.dispose(); live.geos--; } };
  const neonCars = new Set();
  let glowTex = null;
  function getGlowTex() {
    if (glowTex) return glowTex;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);              // shared for the session
    return glowTex;
  }

  // ---- per-vehicle customisation state ----------------------------------------
  function bodyOf(v) { return (v.group.children[0] && v.group.children[0].isObject3D) ? v.group.children[0] : v.group; }
  function gs(v) {
    if (v._g) return v._g;
    const body = bodyOf(v);
    const col = KIT.scooter[v.colorIdx % KIT.scooter.length];
    const paintMeshes = [], origMats = [], wheels = [];
    // code119: GLB scooter (36_scooter upgradeScooter) — paint panels are
    // multi-material meshes tagged by a material named paint*; recolour those
    // materials in place instead of swapping whole materials.
    const glb = !!(body.userData && body.userData.bikeUpgraded);
    const paintMats = [];
    for (const o of body.children) {
      if (!o.isMesh) continue;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      if (glb) {
        let has = false;
        for (const m of list) if (m && m.name && m.name.indexOf('paint') === 0) {
          has = true;
          if (paintMats.indexOf(m) < 0) paintMats.push(m);
        }
        if (has) { paintMeshes.push(o); origMats.push(o.material); }
      } else if (o.material && o.material.color && o.material.color.getHex() === col) {
        paintMeshes.push(o); origMats.push(o.material);
      }
    }
    if (glb) {
      // GLB wheels: tagged nodes (wheelFront/wheelRear), nested under steer
      for (const w of body.userData.wheels || []) if (w) wheels.push(w);
    } else {
      for (const o of body.children) {
        if (o.isGroup) for (const w of o.children)
          if (w.isMesh && w.geometry && w.geometry.type === 'CylinderGeometry') wheels.push(w);
      }
    }
    // original look of each GLB paint material, for "paint: null" restore
    const paintOrig = paintMats.map((m) => ({ c: m.color.getHex(), r: m.roughness, mt: m.metalness }));
    v._g = { body, glb, paintMats, paintOrig, paintMeshes, origMats, wheels, paintMat: null, rimMat: null, rims: [],
      decal: null, decalKey: 'none', neon: null, plate: null, plateText: '',
      look: stock(), perfK: 1 };
    return v._g;
  }

  function ensurePerfWrap(v) {
    if (v._gPerfWrapped) return;
    v._gPerfWrapped = true;
    const orig = v.update;
    const tun = TUN.veh[v.type] || TUN.veh.scooter;
    v.update = function (dt, cmd) {
      const k = v._g ? v._g.perfK : 1;
      if (k === 1) return orig(dt, cmd);
      const a = tun.a, s = tun.v;
      tun.a = a * k; tun.v = s * k;
      try { return orig(dt, cmd); } finally { tun.a = a; tun.v = s; }
    };
  }

  function drawPlate(c, text, two) {
    const g = c.getContext('2d');
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(3, 3, c.width - 6, c.height - 6);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (two) {
      const [a, b] = text.split(' ');
      g.font = 'bold 40px sans-serif'; g.fillText(a || '', c.width / 2, c.height * 0.3);
      g.font = 'bold 44px sans-serif'; g.fillText(b || '', c.width / 2, c.height * 0.72);
    } else {
      g.font = 'bold 46px sans-serif'; g.fillText(text, c.width / 2, c.height / 2 + 2);
    }
  }

  function buildDecal(S, key, type) {
    const base = S.paintMeshes[0];
    if (!base || key === 'none') return null;
    let w, h, d, cx = base.position.x, cy = base.position.y, cz = base.position.z;
    if (S.glb) {
      // code119: GLB panels have no BoxGeometry.parameters — take the union
      // bbox of the paint meshes (body-local) as the stripe volume
      const box = new THREE.Box3();
      const t = new THREE.Vector3();
      for (const m of S.paintMeshes) {
        const geo = m.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const b = geo.boundingBox.clone().applyMatrix4(m.matrix);
        box.union(b);
      }
      if (box.isEmpty()) return null;
      box.getSize(t); w = t.x; h = t.y; d = t.z;
      box.getCenter(t); cx = t.x; cy = t.y; cz = t.z;
    } else {
      if (!base.geometry.parameters) return null;
      const p = base.geometry.parameters;
      w = p.width; h = p.height; d = p.depth;
    }
    const grp = new THREE.Group();
    const color = key === 'top' ? 0xF2C230 : key === 'double' ? 0xFFFFFF : 0xF4F4F4;
    const mat = mkMat(new THREE.MeshLambertMaterial({ color }));
    grp.userData.mat = mat;
    const add = (gw, gh, gd, x, y, z) => {
      const m = new THREE.Mesh(mkGeo(new THREE.BoxGeometry(gw, gh, gd)), mat);
      m.position.set(cx + x, cy + y, cz + z);
      grp.add(m);
    };
    // code119: GLB bodies are curved/open-frame — a full-length stripe floats
    // off the sides (grey slab past front/rear); keep it over the mid-body.
    const len = d * (S.glb ? 0.55 : 0.92), th = 0.006;
    if (key === 'side') {
      for (const s of [-1, 1]) add(th, h * 0.14, len, s * (w / 2 + th / 2), h * 0.12, 0);
    } else if (key === 'double') {
      for (const s of [-1, 1]) {
        add(th, h * 0.08, len, s * (w / 2 + th / 2), h * 0.22, 0);
        add(th, h * 0.08, len, s * (w / 2 + th / 2), -h * 0.02, 0);
      }
    } else if (key === 'top') {
      add(w * (type === 'car' ? 0.22 : 0.3), th, len, 0, h / 2 + th / 2, 0);
    }
    S.body.add(grp);
    return grp;
  }
  function dropDecal(S) {
    if (!S.decal) return;
    S.decal.parent.remove(S.decal);
    for (const m of S.decal.children) freeGeo(m.geometry);
    freeMat(S.decal.userData.mat);
    S.decal = null;
  }

  // Apply a look to a vehicle; idempotent and diff-based (no churn on repeat).
  function applyLook(v, look) {
    const S = gs(v);
    look = clone(look);
    // paint
    if (S.glb) {
      // GLB: multi-material meshes — recolour the paint* materials in place
      // (swapping o.material would drop the tyre/dark materials of the array)
      if (look.paint === null) {
        S.paintMats.forEach((m, i) => {
          const o = S.paintOrig[i];
          m.color.setHex(o.c); m.roughness = o.r; m.metalness = o.mt;
        });
      } else {
        const f = FINISH[look.finish] || FINISH.gloss;
        for (const m of S.paintMats) {
          m.color.setHex(look.paint);
          if ('metalness' in m) m.metalness = f.metal;
          if ('roughness' in m) m.roughness = f.rough;
        }
      }
    } else if (look.paint === null) {
      S.paintMeshes.forEach((m, i) => { m.material = S.origMats[i]; });
      if (S.paintMat) { freeMat(S.paintMat); S.paintMat = null; }
    } else {
      if (!S.paintMat) S.paintMat = mkMat(new THREE.MeshStandardMaterial({ color: look.paint }));
      const f = FINISH[look.finish] || FINISH.gloss;
      S.paintMat.color.setHex(look.paint);
      S.paintMat.metalness = f.metal; S.paintMat.roughness = f.rough;
      for (const m of S.paintMeshes) m.material = S.paintMat;
    }
    // rims: a coloured disc inside each wheel (child of the wheel: spins with it)
    if (look.rims === null) {
      for (const r of S.rims) { r.parent.remove(r); freeGeo(r.geometry); }
      S.rims.length = 0;
      if (S.rimMat) { freeMat(S.rimMat); S.rimMat = null; }
    } else {
      if (!S.rimMat) S.rimMat = mkMat(new THREE.MeshStandardMaterial({ color: look.rims, metalness: 0.7, roughness: 0.3 }));
      S.rimMat.color.setHex(look.rims);
      if (!S.rims.length) {
        for (const w of S.wheels) {
          let r, hh, disc;
          if (S.glb) {
            // code119: GLB wheel node — disc coaxial with the tyre: axle = the
            // thinnest local geometry axis, disc centred on the geometry bbox.
            // The wheel node is a Group in most GLBs: take its first mesh.
            const wm = w.isMesh ? w : w.getObjectByProperty('isMesh', true);
            if (!wm || !wm.geometry) continue;
            const geo = wm.geometry;
            if (!geo.boundingBox) geo.computeBoundingBox();
            const bb = geo.boundingBox, sz = bb.getSize(new THREE.Vector3());
            const c = bb.getCenter(new THREE.Vector3());
            const axX = sz.x <= sz.y && sz.x <= sz.z, axZ = sz.z < sz.x && sz.z <= sz.y;
            const dia = axX ? (sz.y + sz.z) / 2 : axZ ? (sz.x + sz.y) / 2 : (sz.x + sz.z) / 2;
            const wide = axX ? sz.x : axZ ? sz.z : sz.y;
            r = dia * 0.31; hh = wide * 1.15;
            disc = new THREE.Mesh(mkGeo(new THREE.CylinderGeometry(r, r, hh, 14)), S.rimMat);
            if (axX) disc.rotation.z = Math.PI / 2; else if (axZ) disc.rotation.x = Math.PI / 2;
            disc.position.copy(c);
          } else {
            const pp = w.geometry.parameters || {};
            r = (pp.radiusTop || 0.3) * 0.62; hh = (pp.height || 0.1) * 1.08;
            disc = new THREE.Mesh(mkGeo(new THREE.CylinderGeometry(r, r, hh, 14)), S.rimMat);
          }
          w.add(disc); S.rims.push(disc);
        }
      }
    }
    // decals
    if (look.decal !== S.decalKey) {
      dropDecal(S);
      S.decal = buildDecal(S, look.decal, v.type);
      S.decalKey = look.decal;
    }
    // neon underglow: emissive strip under the frame + additive ground glow
    if (look.neon === null) {
      if (S.neon) {
        v.group.remove(S.neon);
        for (const m of S.neon.children) { freeGeo(m.geometry); freeMat(m.material); }
        S.neon = null; neonCars.delete(v);
      }
    } else {
      if (!S.neon) {
        const car = v.type === 'car';
        const grp = new THREE.Group();
        const strip = new THREE.Mesh(mkGeo(new THREE.BoxGeometry(car ? 1.5 : 0.16, 0.03, car ? 3.4 : 0.95)),
          mkMat(new THREE.MeshBasicMaterial({ color: look.neon })));
        strip.position.y = car ? 0.2 : 0.16;
        const glow = new THREE.Mesh(mkGeo(new THREE.PlaneGeometry(car ? 3.0 : 1.3, car ? 5.4 : 2.3)),
          mkMat(new THREE.MeshBasicMaterial({ color: look.neon, map: getGlowTex(), transparent: true,
            blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 })));
        glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; glow.renderOrder = 2;
        grp.add(strip, glow);
        v.group.add(grp);
        S.neon = grp; neonCars.add(v);
      }
      for (const m of S.neon.children) m.material.color.setHex(look.neon);
    }
    // plate
    const pa = PLATE_AT[v.type];
    if (!look.plate || !pa) {
      if (S.plate) { S.plate.parent.remove(S.plate); freeGeo(S.plate.geometry); freeMat(S.plate.material); S.plate = null; S.plateText = ''; }
    } else {
      if (!S.plate) {
        const c = document.createElement('canvas');
        c.width = pa[5] ? 160 : 320; c.height = pa[5] ? 120 : 84;
        const tex = new THREE.CanvasTexture(c); tex._garageOwned = true; live.texs++;
        const m = new THREE.Mesh(mkGeo(new THREE.PlaneGeometry(pa[3], pa[4])),
          mkMat(new THREE.MeshLambertMaterial({ map: tex })));
        m.position.set(pa[0], pa[1], pa[2]); m.rotation.y = Math.PI;
        m.userData.canvas = c;
        S.body.add(m); S.plate = m; S.plateText = '';
      }
      if (S.plateText !== look.plate) {
        drawPlate(S.plate.userData.canvas, look.plate, pa[5]);
        S.plate.material.map.needsUpdate = true;
        S.plateText = look.plate;
      }
    }
    // engine tier
    ensurePerfWrap(v);
    S.perfK = (TIERS[look.perf] || TIERS[0]).k;
    S.look = look;
  }

  function priceOf(from, to) {
    let t = 0;
    if (to.paint !== null && (to.paint !== from.paint || to.finish !== from.finish)) t += (FINISH[to.finish] || FINISH.gloss).price;
    if (to.decal !== from.decal) t += DECALS[to.decal].price;
    if (to.rims !== null && to.rims !== from.rims) t += PRICE.rims;
    if (to.neon !== null && to.neon !== from.neon) t += PRICE.neon;
    if (to.plate && to.plate !== from.plate) t += PRICE.plate;
    if (to.perf > from.perf) t += TIERS[to.perf].price - TIERS[from.perf].price;
    return t;
  }

  // ---- persistence ---------------------------------------------------------------
  function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; } }
  function writeSave(v) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, own: { type: v.type, look: v._g.look } })); } catch { /* private mode */ }
  }

  // ---- the bay (world) -----------------------------------------------------------
  const bay = { x: BAY_TARGET.x, z: BAY_TARGET.z, h: 0 };
  (function placeBay() {
    const roads = ctx.city && ctx.city.roads;
    const cols = ctx.city && ctx.city.colliders;
    const clear = (x, z) => !(cols && (cols.query(x, z, 5) || []).some((b) => {
      const cx = Math.max(b.minx, Math.min(x, b.maxx)), cz = Math.max(b.minz, Math.min(z, b.maxz));
      return Math.hypot(x - cx, z - cz) < 4.2;
    })) && !(ctx.city.waterAt && ctx.city.waterAt(x, z, 0));
    if (roads && roads.nearest) {
      const n = roads.nearest(BAY_TARGET.x, BAY_TARGET.z);
      if (n && n.edge) {
        const a = roads.nodes[n.edge.a], b = roads.nodes[n.edge.b];
        bay.h = Math.atan2(b.x - a.x, b.z - a.z);
        for (let i = 0; i <= 20; i++) {      // slide along the edge to a clear spot
          const t = 0.5 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2)) * 0.04;
          if (t < 0.05 || t > 0.95) continue;
          const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
          if (clear(x, z)) { bay.x = x; bay.z = z; break; }
        }
      }
    }
    // floor plate + sign (visual only, no colliders)
    const c = document.createElement('canvas'); c.width = 128; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#2b2d31'; g.fillRect(0, 0, 128, 192);
    g.strokeStyle = '#f2c230'; g.lineWidth = 8; g.setLineDash([16, 10]); g.strokeRect(6, 6, 116, 180);
    g.setLineDash([]); g.fillStyle = '#f2c230'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center';
    g.fillText('ĐỘ XE', 64, 100);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(BAY_HALF.w * 2, BAY_HALF.l * 2),
      new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.92, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.035; floor.renderOrder = 1;
    const s = document.createElement('canvas'); s.width = 512; s.height = 96;
    const sg = s.getContext('2d');
    sg.fillStyle = '#7a1418'; sg.fillRect(0, 0, 512, 96);
    sg.fillStyle = '#ffd24a'; sg.font = 'bold 44px sans-serif'; sg.textAlign = 'center'; sg.textBaseline = 'middle';
    sg.fillText('TIỆM ĐỘ XE HÀNG BÔNG', 256, 50);
    const signMat = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(s), emissive: 0x331010 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(BAY_HALF.w * 2 + 0.6, 0.62, 0.08), signMat);
    sign.position.set(0, 3.4, 0);
    const postM = new THREE.MeshLambertMaterial({ color: 0x3a3f45 });
    const postG = new THREE.CylinderGeometry(0.07, 0.07, 3.7, 8);
    const grp = new THREE.Group();
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(postG, postM); p.position.set(sx * (BAY_HALF.w + 0.25), 1.85, 0); grp.add(p); }
    const yaw = new THREE.Group(); yaw.add(floor, sign, ...grp.children);
    yaw.position.set(bay.x, 0, bay.z); yaw.rotation.y = bay.h;
    if (ctx.scene) ctx.scene.add(yaw);
    bay.group = yaw;
  })();
  function inBay(x, z) {
    const dx = x - bay.x, dz = z - bay.z;
    const ch = Math.cos(bay.h), sh = Math.sin(bay.h);
    const lx = dx * ch - dz * sh, lz = dx * sh + dz * ch;     // into bay-local axes
    return Math.abs(lx) <= BAY_HALF.w && Math.abs(lz) <= BAY_HALF.l;
  }
  if (ctx.hud && ctx.hud.addMapLayer) {
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      const [mx, my] = W2M(bay.x, bay.z);
      if (mx < -10 || my < -10 || mx > S + 10 || my > S + 10) return;
      const r = big ? 10 : 8;
      // VIEC code72: gear icon for the tuning shop
      drawIcon(g, 'tune', mx, my, r);
      if (g.note) g.note(mx, my, r, 'Độ xe');
      // no lone letters any more — big map carries the full word (see legend)
      if (big) {
        const en = ctx.hud && ctx.hud.lang === 'en';
        g.fillStyle = '#ffd24a'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.needName = true;
        g.fillText(en ? 'Tuning shop' : 'Độ xe', mx + r + 4, my);
        g.needName = false;
      }
    });
  }

  // ---- menu (DOM) ----------------------------------------------------------------
  let ui = null, cur = null;      // cur = { v, committed, draft, wasPaused }
  const css = `#gar-ov{position:fixed;inset:0;display:flex;align-items:center;justify-content:flex-end;z-index:60;pointer-events:none;font-family:system-ui,sans-serif}
#gar-p{pointer-events:auto;width:min(380px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;margin:16px;background:rgba(18,19,22,.93);color:#eee;border:1px solid #f2c23055;border-radius:10px;padding:14px 14px 12px}
#gar-p h2{margin:0 0 2px;font-size:18px;color:#ffd24a}#gar-p .sub{font-size:12px;opacity:.7;margin-bottom:8px}
#gar-p .cat{margin:9px 0 3px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;opacity:.75}
#gar-p .row{display:flex;flex-wrap:wrap;gap:5px}#gar-p button{font:inherit;font-size:12px;color:#eee;background:#2a2c31;border:1px solid #444;border-radius:6px;padding:5px 8px;cursor:pointer}
#gar-p button.on{border-color:#ffd24a;background:#4a3b10}#gar-p .sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}
#gar-p input{font:inherit;width:140px;background:#111;color:#fff;border:1px solid #555;border-radius:6px;padding:5px}
#gar-p .bar{display:flex;gap:8px;align-items:center;margin-top:12px}#gar-p .tot{flex:1;font-weight:bold;color:#ffd24a}
#gar-p .buy{background:#2e6b3a;border-color:#4a9}#gar-p .bad{color:#ff7a6a;font-size:12px;min-height:14px;margin-top:4px}`;
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag); if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e;
  }
  const L = () => (ctx.hud && ctx.hud.lang === 'en' ? 1 : 0);   // 0 = vi, 1 = en
  function render() {
    if (!ui || !cur) return;
    const p = ui.panel; p.textContent = '';
    const lg = L(), d = cur.draft, c = cur.committed;
    el('h2', null, p, lg ? 'Hàng Bông Custom Garage' : 'Tiệm độ xe Hàng Bông');
    el('div', 'sub', p, (lg ? 'Previewing on your ' : 'Xem trước trên xe ') + cur.v.type + ' · ' +
      (lg ? 'Wallet ' : 'Ví ') + vnd(ctx.player.state.money) + '₫');
    const cat = (vi, en) => el('div', 'cat', p, lg ? en : vi);
    const btn = (row, label, on, fn, sw) => {
      const b = el('button', on ? 'on' : null, row);
      if (sw !== undefined) { const s = el('span', 'sw', b); s.style.background = '#' + sw.toString(16).padStart(6, '0'); }
      b.appendChild(document.createTextNode(label));
      b.onclick = () => { fn(); preview(); };
      return b;
    };
    cat('Sơn xe', 'Paint');
    let r = el('div', 'row', p);
    btn(r, lg ? 'Factory' : 'Zin', d.paint === null, () => { d.paint = null; });
    for (const [hx, vi, en] of PAINTS) btn(r, lg ? en : vi, d.paint === hx, () => { d.paint = hx; }, hx);
    r = el('div', 'row', p);
    for (const k of Object.keys(FINISH)) btn(r, (lg ? FINISH[k].en : FINISH[k].vi) + ' ' + vnd(FINISH[k].price), d.finish === k,
      () => { d.finish = k; if (d.paint === null) d.paint = PAINTS[0][0]; });
    cat('Tem xe', 'Decals');
    r = el('div', 'row', p);
    for (const k of Object.keys(DECALS)) btn(r, (lg ? DECALS[k].en : DECALS[k].vi) + (DECALS[k].price ? ' ' + vnd(DECALS[k].price) : ''), d.decal === k, () => { d.decal = k; });
    cat('Mâm (vành) ' + vnd(PRICE.rims), 'Rims ' + vnd(PRICE.rims));
    r = el('div', 'row', p);
    btn(r, lg ? 'Stock' : 'Zin', d.rims === null, () => { d.rims = null; });
    for (const [hx, vi, en] of RIMS) btn(r, lg ? en : vi, d.rims === hx, () => { d.rims = hx; }, hx);
    cat('Đèn gầm neon ' + vnd(PRICE.neon), 'Neon underglow ' + vnd(PRICE.neon));
    r = el('div', 'row', p);
    btn(r, lg ? 'Off' : 'Tắt', d.neon === null, () => { d.neon = null; });
    for (const [hx, vi, en] of NEONS) btn(r, lg ? en : vi, d.neon === hx, () => { d.neon = hx; }, hx);
    cat('Biển số ' + vnd(PRICE.plate), 'Licence plate ' + vnd(PRICE.plate));
    r = el('div', 'row', p);
    const inp = el('input', null, r); inp.value = d.plate; inp.placeholder = '29-X1 123.45'; inp.maxLength = 12;
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); });   // typing never reaches game keys
    inp.addEventListener('keyup', (e) => { e.stopPropagation(); });
    inp.addEventListener('input', () => { d.plate = inp.value.toUpperCase(); applyLook(cur.v, d); updTotal(); });
    btn(r, lg ? 'None' : 'Bỏ', !d.plate, () => { d.plate = ''; });
    cat('Động cơ', 'Engine');
    r = el('div', 'row', p);
    TIERS.forEach((t, i) => {
      const b = btn(r, (lg ? t.en : t.vi) + (i ? ' +' + Math.round((t.k - 1) * 100) + '%' : ''), d.perf === i, () => { d.perf = i; });
      if (i < c.perf) b.disabled = true, b.style.opacity = 0.4;   // no refunds for downgrades
    });
    const bar = el('div', 'bar', p);
    ui.tot = el('div', 'tot', bar);
    el('button', null, bar, lg ? 'Cancel (Esc)' : 'Hủy (Esc)').onclick = () => close(false);
    el('button', 'buy', bar, lg ? 'Buy' : 'Mua').onclick = () => buy();
    ui.bad = el('div', 'bad', p);
    updTotal();
  }
  function updTotal() {
    if (!ui || !ui.tot) return;
    ui.tot.textContent = (L() ? 'Total ' : 'Tổng ') + vnd(priceOf(cur.committed, cur.draft)) + '₫';
  }
  function preview() { applyLook(cur.v, cur.draft); render(); }
  function say(vi, en) { if (ui && ui.bad) ui.bad.textContent = L() ? en : vi; }

  function open() {
    const ps = ctx.player.state, v = ps.vehicle;
    if (!v || !CAN_CUSTOM[v.type]) {
      if (ctx.hud) ctx.hud.toast('Tiệm chỉ nhận độ xe máy và ô tô', 'This garage only does scooters, bikes and cars', '#ff9a3c');
      return false;
    }
    // code16: mods only ever attach to the player's own vehicle — a borrowed
    // roadside scooter is turned away at the door
    if (v._borrowed) {
      if (ctx.hud) ctx.hud.toast('Xe mượn không độ ở đây — mang xe của mình tới nhé', 'Borrowed bikes are not tuned here — bring your own scooter', '#ff9a3c');
      return false;
    }
    const committed = clone(gs(v).look);
    cur = { v, committed, draft: clone(committed), wasPaused: ctx.state.paused };
    v.state.vx = v.state.vz = 0; v.state.speed = 0;
    ctx.state.paused = true;
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    if (!ui) {
      const st = el('style', null, document.head); st.textContent = css;
      const ov = el('div', null, document.body); ov.id = 'gar-ov';
      const panel = el('div', null, ov); panel.id = 'gar-p';
      ui = { ov, panel };
    }
    ui.ov.style.display = 'flex';
    render();
    // first visit: one line explains how to use the panel (VIEC code12 #8)
    if (ctx.nearby && ctx.nearby.firstTip('garage')) {
      say('Lần đầu tới tiệm: bấm vào món muốn độ, hiện tổng tiền rồi bấm Đồng ý — Esc bỏ ra',
        'First time: click the upgrades you want, check the total, then confirm — Esc to leave');
    }
    return true;
  }
  function close(bought) {
    if (!cur) return;
    if (!bought) applyLook(cur.v, cur.committed);        // revert the preview
    ctx.state.paused = cur.wasPaused;
    cur = null;
    if (ui) ui.ov.style.display = 'none';
  }
  // Phây social feed (radio-phone addon): optional, guarded
  const FEED_STAGE3 = [
    ['Có người vừa độ {veh} lên Độ 3 ở Hàng Bông. Tiếng pô nghe như máy bay cất cánh ở Nội Bài ✈️', 'Someone just took their {vehEn} to Stage 3 on Hang Bong. The exhaust sounds like a jet leaving Noi Bai ✈️'],
    ['Chiếc {veh} Độ 3 vừa ra lò, cả phố Hàng Bông bịt tai 🙉🔥', 'A Stage 3 {vehEn} just rolled out — all of Hang Bong is covering their ears 🙉🔥'],
    ['Thợ Hàng Bông bảo: "Độ 3 rồi, giờ chỉ thiếu cánh là bay" 🛠️🚀', 'Hang Bong mechanic: "Stage 3 done — it only lacks wings now" 🛠️🚀'],
  ];
  const FEED_LOOK = [
    ['Chiếc {veh} vừa lột xác ở tiệm độ Hàng Bông, đẹp tới mức hàng xóm không nhận ra 😍', 'A {vehEn} just got a makeover on Hang Bong — the neighbours no longer recognise it 😍'],
    ['Xe mới, dáng mới, tự tin mới! Ai đi ngang Hàng Bông chắc thấy chiếc {veh} này rồi ✨', 'New paint, new vibe, new confidence! If you passed Hang Bong you saw this {vehEn} ✨'],
    ['Chi {money}₫ độ chiếc {veh}. Ví mỏng nhưng xe phải chất 💅', 'Spent {money}₫ customising a {vehEn}. Thin wallet, fresh ride 💅'],
  ];
  function feedPost(lines, vars, tag) {
    if (!(ctx.feed && ctx.feed.post)) return;
    const l = lines[Math.floor(Math.random() * lines.length)];
    const f = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    ctx.feed.post(f(l[0]), f(l[1]), tag);
  }
  function buy() {
    const ps = ctx.player.state, d = cur.draft;
    if (d.plate && !PLATE_RE.test(d.plate)) { say('Biển số sai kiểu rồi (ví dụ đúng: 29-X1 123.45)', 'Plate format: 29-X1 123.45'); return false; }
    const total = priceOf(cur.committed, d);
    if ((ps.money || 0) < total) {
      say('Không đủ tiền!', 'Not enough money!');
      if (ctx.hud) ctx.hud.toast('Không đủ tiền!', 'Not enough money!', '#ff5544');
      return false;
    }
    ps.money -= total;
    const stage3 = d.perf === TIERS.length - 1 && cur.committed.perf < d.perf;
    const vehName = { scooter: 'xe tay ga', motor: 'mô tô', car: 'ô tô' }[cur.v.type] || 'xe';
    const vehEn = { scooter: 'scooter', motor: 'motorbike', car: 'car' }[cur.v.type] || 'ride';
    applyLook(cur.v, d);
    cur.v._garageOwn = true;
    writeSave(cur.v);
    if (ctx.hud) ctx.hud.toast('Độ xe xong, hết ' + vnd(total) + '₫.', 'Ride customised, paid ' + vnd(total) + '₫', '#ffd24a'); // VIEC code48 #7
    if (stage3) feedPost(FEED_STAGE3, { veh: vehName, vehEn }, 'garage');
    else if (total > 0) feedPost(FEED_LOOK, { veh: vehName, vehEn, money: vnd(total) }, 'garage');
    close(true);
    return true;
  }
  // ---- hooks -----------------------------------------------------------------
  let lockOut = false;       // auto-open once per visit; re-armed after leaving the bay
  const api = {
    id: 'garage',
    helpTitle: ['Tiệm độ xe', 'Custom garage'],
    help: [
      { key: 'B', vi: 'Mở tiệm độ xe (khi đang đi xe trong ô của tiệm Hàng Bông; dừng lại trong ô cũng tự mở)', en: 'Open the custom garage (riding inside the Hàng Bông bay; stopping there opens it too)' },
      { key: 'Esc', vi: 'Hủy, trả lại kiểu xe cũ', en: 'Cancel and restore the old look' },
    ],
    bay, applyLook, priceOf, live, open, close, buy,
    get isOpen() { return !!cur; },
    get draft() { return cur ? cur.draft : null; },
    key(e) {
      if (cur) {                                   // menu owns the keyboard
        if (e.code === 'Escape') close(false);
        return true;
      }
      if (e.code !== 'KeyB' || e.repeat) return false;
      const ps = ctx.player && ctx.player.state;
      if (!ctx.state.started || ctx.state.paused || !ps || ps.dead || !ps.vehicle) return false;
      if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) return false;
      if (ctx.mmenu && ctx.mmenu.isOpen) return false;
      if (!inBay(ps.x, ps.z)) return false;
      open();
      return true;
    },
    start() {
      const sv = loadSave();
      const ps = ctx.player && ctx.player.state;
      // LOI: skip borrowed rides — a stolen bike must not get the paid garage look
      if (sv && sv.own && ps && ps.vehicle && !ps.vehicle._borrowed && ps.vehicle.type === sv.own.type) {
        applyLook(ps.vehicle, sv.own.look);
        ps.vehicle._garageOwn = true;
      }
    },
    update() {
      const ps = ctx.player && ctx.player.state;
      if (!ps || !ctx.state.started) return;
      // code119: the async GLB swap in 32_vehicles nulls v._g after the look
      // was applied to the box mesh — re-apply the saved look to the new body
      const v0 = ps.vehicle;
      if (v0 && v0._garageOwn && !v0._g) {
        const sv = loadSave();
        if (sv && sv.own && sv.own.type === v0.type) applyLook(v0, sv.own.look);
      }
      const here = !!ps.vehicle && inBay(ps.x, ps.z);
      if (!here) lockOut = false;
      else if (!cur && !lockOut && !ps.dead && Math.abs(ps.vehicle.state.speed) < 0.5 &&
               !(ctx.mmenu && ctx.mmenu.isOpen) && !(ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen())) {
        lockOut = true;
        open();
      }
    },
    frame() {
      if (!neonCars.size) return;
      const op = 0.28 + 0.6 * (ctx.night || 0);
      for (const v of neonCars) if (v._g && v._g.neon) v._g.neon.children[1].material.opacity = op;
    },
  };
  return api;
}
