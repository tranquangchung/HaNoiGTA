// hinh_ch1m5.js — visual layer of mission ch1m5 "Năm khách một giờ" (VIEC kho).
// Owner: "đồ hoạ như thời nguyên thủ, quá xấu, làm lại hết". Every pickup point
// around Hoan Kiem gets a trà đá corner (stall cart, red plastic stools, tea
// flask + glasses), bus stops at two points, plastic tables/chairs, lotus and
// kerb clutter from the kho catalog. Rules, dialog, money and difficulty are
// untouched —
// this file only adds scenery groups. Geometry/materials are per-instance
// (story.js disposes them); canvas textures are module-cached and shared.
// All lengths in metres.
import { createMuon } from './muon_xe.js';

// ---- kho models (KHO.md): every prop the catalog has comes from assets/muon/kho ----
// muon hands out clone(true) which SHARES geometry and materials; story.js
// disposal disposes both, so every prop is deep-owned first (same as hinh_m01).
let MUON = null;
function own(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
  });
  return root;
}
function mu(ctx) {
  if (!MUON && ctx) MUON = createMuon(ctx);
  return MUON;
}
// ctx is the game ctx; cb(root) fires only when the model landed
function kho(ctx, name, cb) {
  try {
    const m = mu(ctx);
    if (!m) return;
    m.get('kho/' + name, (root) => { if (root) cb(own(root)); });
  } catch (e) { /* no loader: the spot stays empty, nothing else breaks */ }
}
// non-kho game asset already shipped in assets/muon (the city bus stop)
function gameAsset(ctx, name, cb) {
  try {
    const m = mu(ctx);
    if (!m) return;
    m.get(name, (root) => { if (root) cb(own(root)); });
  } catch (e) { /* keep the hand sign only */ }
}
// put a model on the ground at (x,z), scaled by s, centred on that spot
function place(root, T, s, x, y, z) {
  const b = meshBox(T, root), k = s || 1;
  root.scale.setScalar(k);
  root.position.set((x || 0) - ((b.min.x + b.max.x) / 2) * k, (y || 0) - b.min.y * k, (z || 0) - ((b.min.z + b.max.z) / 2) * k);
  return root;
}
// measure meshes only, ignoring stray far nodes (> LIM m) like hinh_m01
const LIM = 60;
function meshBox(T, root) {
  const b = new T.Box3(), t = new T.Box3(), sz = new T.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (Math.max(sz.x, sz.y, sz.z) > LIM) return;
    b.union(t);
  });
  return b;
}

// ---- shared canvas textures (module cache; textures survive prop disposal) ----
const TEX = {};
function tex(T, key, w, h, paint) {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
  t.userData.shared = true;
  return (TEX[key] = t);
}
const rnd = (a, b) => a + Math.random() * (b - a);
function speck(g, w, h, n, col, r0, r1) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = rnd(0.05, 0.18);
    g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(r0, r1), 0, 6.283); g.fill();
  }
  g.globalAlpha = 1;
}
// shop board: one big line + one small line, Vietnamese only (KHO.md / DEP.md)
function paintShop(main, sub, bg, fg) {
  return (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = Math.round(h * 0.42);
    g.font = '900 ' + fs + 'px system-ui, sans-serif';
    while (fs > 10 && g.measureText(main).width > w - 40) {
      fs -= 2; g.font = '900 ' + fs + 'px system-ui, sans-serif';
    }
    g.fillText(main, w / 2, sub ? h * 0.36 : h / 2 + 2);
    if (sub) {
      g.font = '600 ' + Math.round(h * 0.2) + 'px system-ui, sans-serif';
      g.fillText(sub, w / 2, h * 0.74);
    }
    speck(g, w, h, 30, 'rgba(0,0,0,.5)', 2, 6);
  };
}
// double-sided board on a post: front faces +z, back is a plain copy (m01 lesson)
function board(T, w, h, t, x, y, z, ry) {
  const g = new T.Group();
  const m = new T.MeshBasicMaterial({ map: t, side: T.FrontSide });
  for (const s of [1, -1]) {
    const f = new T.Mesh(new T.PlaneGeometry(w, h), m);
    f.position.z = s * 0.006; f.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(f);
  }
  g.position.set(x, y, z);
  g.rotation.y = ry || 0;
  return g;
}
// sign post (the kho has no sign post — recorded under "THIẾU" in BAO_CAO.md)
function post(T, x, z, h) {
  const geo = new T.CylinderGeometry(0.03, 0.03, h, 6);
  geo.translate(x, h / 2, z);
  return new T.Mesh(geo, new T.MeshLambertMaterial({ color: 0x6b6b73 }));
}

// ---- steam puffs over the tea flask (smoke = allowed primitive, m01 pattern) ----
function putM(T, mesh, slot, x, y, z, s, ry) {
  const q = new T.Quaternion().setFromEuler(new T.Euler(0, ry || 0, 0));
  mesh.setMatrixAt(slot, new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(s, s, s)));
}
function steam(T, x, y, z, n) {
  const mat = new T.MeshBasicMaterial({ color: 0xf7f0e0, transparent: true, opacity: 0.13, depthWrite: false });
  const mesh = new T.InstancedMesh(new T.SphereGeometry(0.5, 8, 6), mat, n || 3);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.position.set(x, y, z);
  return { mesh, n: n || 3, t: Math.random() * 6, T };
}
function steamTick(S, h) {
  S.t += h;
  for (let i = 0; i < S.n; i++) {
    const ph = (S.t * 0.4 + i / S.n) % 1;
    const s = (0.06 + ph * 0.2) * (0.7 + 0.3 * Math.sin(i * 2.4));
    putM(S.T, S.mesh, i,
      Math.sin(i * 2.1 + S.t * 0.8) * 0.09, 0.03 + ph * 0.42, Math.cos(i * 1.7 + S.t * 0.6) * 0.09,
      s, i * 1.3);
  }
  S.mesh.instanceMatrix.needsUpdate = true;
}

// ---- the ch1m5 scene set ----------------------------------------------------
// chain(T, ctx, list) builds one scenery group per point. list entries:
//   { x, z, ry, kind } — kind: bus | cart | market | radio | suit | tea | final
// Returns { points, instGroup, mountInst, tick, dispose }. story.js addProps
// each point at (x,z) with rotation ry, mounts instGroup, ticks it and calls
// dispose() from cleanupMission (after detaching the point groups).
export function chain(T, ctx, list) {
  const points = [];
  const steams = [];
  const stools = [];                       // world matrices for the instanced set
  const instGroup = new T.Group();
  let stoolSet = null;

  // one instanced red-stool set for the whole mission (baked: single draw call)
  const pushStool = (wx, wz, ry) => {
    stools.push({ x: wx, z: wz, ry: ry == null ? rnd(0, 6.28) : ry });
    if (stoolSet) placeStool(stools.length - 1);
  };
  const sm = new T.Matrix4(), sq = new T.Quaternion(), sp = new T.Vector3(), su = new T.Vector3(1, 1, 1), sax = new T.Vector3(0, 1, 0);
  const placeStool = (i) => {
    const s = stools[i];
    let y = 0;
    try { if (ctx.city && ctx.city.groundY) y = ctx.city.groundY(s.x, s.z) || 0; } catch (e) { y = 0; }
    sq.setFromAxisAngle(sax, s.ry);
    sp.set(s.x, y, s.z);
    sm.compose(sp, sq, su);
    stoolSet.set(i, sm);
    stoolSet.flush();
  };
  try {
    const m = mu(ctx);
    if (m) m.inst('kho/ghe_do', 24).then((set) => {
      if (!set) return;
      stoolSet = set;
      instGroup.add(set.group);
      for (let i = 0; i < stools.length; i++) placeStool(i);
      set.count(stools.length);
    }).catch(() => {});
  } catch (e) { /* stools stay empty; the rest of the scene still loads */ }

  // local -> world for the instanced props (point group rotates by ry)
  const toWorld = (p, lx, lz) => {
    const c = Math.cos(p.ry), s = Math.sin(p.ry);
    return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c };
  };

  // thung_go is a STACK of crates: the whole-box top would leave the tea set
  // floating over the low crates. Per-mesh boxes in g-space (g is at identity
  // while we build) give the tallest crate's lid centre + height instead.
  function tableTop(root) {
    root.updateMatrixWorld(true);
    let best = null;
    const t = new T.Box3();
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      if (Math.max(t.max.x - t.min.x, t.max.y - t.min.y, t.max.z - t.min.z) > LIM) return;
      if (!best || t.max.y > best.y)
        best = { x: (t.min.x + t.max.x) / 2, z: (t.min.z + t.max.z) / 2, y: t.max.y };
    });
    return best || { x: 0, z: 0, y: 0 };
  }

  // tea table: wooden crate stack from the kho, flask + glasses + steam on the lid
  function teaTable(p, g, x, z, o) {
    o = o || {};
    kho(ctx, 'thung_go', (r) => {
      place(r, T, o.s || 1, x, 0, z);
      r.rotation.y = rnd(-0.3, 0.3);
      g.add(r);
      const tp = tableTop(r);
      if (o.tea !== false) {
        kho(ctx, 'am_tra', (a) => {
          a.position.set(tp.x + 0.1, tp.y, tp.z - 0.05);
          a.rotation.y = rnd(0, 6);
          g.add(a);
          const st = steam(T, tp.x + 0.1, tp.y + 0.3, tp.z - 0.05, 3);
          g.add(st.mesh); steams.push(st);
        });
        for (let i = 0; i < (o.cups == null ? 2 : o.cups); i++) {
          kho(ctx, 'coc_tra', (c) => {
            c.position.set(tp.x - 0.22 + i * 0.26, tp.y, tp.z + 0.16);
            c.rotation.y = rnd(0, 6);
            g.add(c);
          });
        }
      }
      if (o.radio) kho(ctx, 'radio', (rr) => { rr.position.set(tp.x - 0.15, tp.y, tp.z + 0.05); rr.rotation.y = 0.5; g.add(rr); });
      if (o.hat) kho(ctx, 'non_la', (h) => { h.position.set(tp.x + 0.32, tp.y, tp.z - 0.18); h.rotation.set(0.12, rnd(0, 6), 0.1); g.add(h); });
    });
  }

  // sign on a post, facing the point's outward side (+z local)
  function sign(p, g, x, z, main, sub, bg, fg, w) {
    const key = 'm05s:' + main + sub;
    g.add(post(T, x, z, 2.3));
    g.add(board(T, w || 1.5, 0.5, tex(T, key, 512, 170, paintShop(main, sub, bg, fg)), x, 2.0, z, 0));
  }

  // NOTE: no extra rigged bystanders here — a city char costs ~49k tris + ~16
  // draws (measured 2027-01-01: 9 of them blew the +60 draw / +60k tri budget and
  // made swiftshader frames > 3 s). "Khách đủ kiểu" comes from the 5 mission pax
  // (hats added in story.js); the street life stays with the city's own peds.

  for (const p of list || []) {
    const g = new T.Group();
    const sw = (lx, lz) => toWorld(p, lx, lz);
    if (p.kind === 'bus') {
      // bến xe buýt: the city's own bus stop model + a Vietnamese route board
      gameAsset(ctx, 'busstop', (r) => {
        place(r, T, 1, -3.4, 0, 0.4);
        r.rotation.y = p.ry + Math.PI / 2;      // shelter faces along the kerb
        g.add(r);
      });
      sign(p, g, -1.7, 2.1, 'BẾN XE BUÝT', '01 • Hồ Gươm', '#1f4e8f', '#ffffff', 1.6);
      teaTable(p, g, 2.6, 1.6, { cups: 1 });
      for (const s of [[1.8, 2.7], [3.3, 2.6]]) { const w = sw(s[0], s[1]); pushStool(w.x, w.z); }
    } else if (p.kind === 'cart') {
      kho(ctx, 'xe_day_quan', (r) => { place(r, T, 1, 2.9, 0, -0.8); r.rotation.y = p.ry + 2.6; g.add(r); });
      sign(p, g, 1.3, 1.9, 'QUÁN TRÀ ĐÁ', 'nước đá sâu', '#0e6b4f', '#fff6df', 1.5);
      teaTable(p, g, -2.4, 1.8, {});
      for (const s of [[-1.6, 2.6], [-2.9, 2.7]]) { const w = sw(s[0], s[1]); pushStool(w.x, w.z); }
    } else if (p.kind === 'market') {
      kho(ctx, 'quan_xep', (r) => { place(r, T, 1, 3.0, 0, -0.6); r.rotation.y = p.ry + 2.9; g.add(r); });
      kho(ctx, 'o_che', (r) => { place(r, T, 1, 1.4, 0, 2.4); g.add(r); });
      // den_day reads as giant floating fruit at distance (hinh_m06 dropped it too)
      kho(ctx, 'thung_trai_cay', (r) => { place(r, T, 0.9, 0.4, 0, 2.6); g.add(r); });
      teaTable(p, g, -2.2, 2.0, { cups: 2 });
      for (const s of [[-1.4, 2.8], [-2.8, 2.9], [0.2, 2.9]]) { const w = sw(s[0], s[1]); pushStool(w.x, w.z); }
      kho(ctx, 'sen', (r) => { place(r, T, 1, -3.0, 0, -1.4); g.add(r); });
    } else if (p.kind === 'radio') {
      kho(ctx, 'xe_day_quan', (r) => { place(r, T, 1, 3.0, 0, -0.6); r.rotation.y = p.ry + 2.8; g.add(r); });
      teaTable(p, g, -2.2, 1.8, { radio: true, hat: true, cups: 1 });
      for (const s of [[-1.4, 2.6], [1.8, 2.4]]) { const w = sw(s[0], s[1]); pushStool(w.x, w.z); }
    } else if (p.kind === 'suit') {
      kho(ctx, 'tu_lanh', (r) => { place(r, T, 1, 2.9, 0, -0.7); r.rotation.y = p.ry + 2.7; g.add(r); });
      kho(ctx, 'sen', (r) => { place(r, T, 1, -0.6, 0, 2.4); g.add(r); });
      teaTable(p, g, -2.2, 1.9, { cups: 1 });
      { const w = sw(-1.4, 2.7); pushStool(w.x, w.z); }
    } else if (p.kind === 'tea') {
      // điểm trà sữa: bamboo hedge, umbrella, two crate tables, board, steam
      kho(ctx, 'bui_tre', (r) => { place(r, T, 1, 3.2, 0, -0.8); g.add(r); });
      kho(ctx, 'o_che', (r) => { place(r, T, 1, -1.6, 0, 2.2); g.add(r); });
      sign(p, g, 1.6, 2.0, 'TRÀ SỮA', 'trà đá • coconut', '#8a2b6e', '#ffedf5', 1.5);
      teaTable(p, g, 0.2, 1.2, { cups: 2 });
      teaTable(p, g, -2.4, 0.6, { cups: 1, s: 0.9 });
      for (const s of [[-0.8, 2.2], [-2.0, 1.6], [1.2, 2.2]]) { const w = sw(s[0], s[1]); pushStool(w.x, w.z); }
    } else if (p.kind === 'final') {
      sign(p, g, 1.8, 1.6, 'CẢM ƠN KHÁCH', 'hẹn lại nhé', '#b3541e', '#fff3e2', 1.7);
      teaTable(p, g, -2.0, 1.8, { cups: 1 });
      for (const s of [[-1.2, 2.6], [-2.6, 2.7], [0.4, 2.7]]) { const w = sw(s[0], s[1]); pushStool(w.x, w.z); }
      kho(ctx, 'sen', (r) => { place(r, T, 1, 2.6, 0, -1.2); g.add(r); });
      kho(ctx, 'thung_trai_cay', (r) => { place(r, T, 0.8, -2.8, 0, -0.6); g.add(r); });
    }
    points.push({ group: g, x: p.x, z: p.z, ry: p.ry || 0 });
  }

  return {
    points,
    instGroup,
    // the instanced stool set lives in world space: hang it off the first point
    // group (which addProp positioned) and cancel that offset out
    mountInst(p0) {
      if (!p0) return;
      // the point group is translated AND rotated; cancel both so the world-space
      // stool matrices land where they were computed (see toWorld above)
      const ry = p0.group.rotation.y;
      const px = p0.group.position.x, py = p0.group.position.y, pz = p0.group.position.z;
      const c = Math.cos(ry), s = Math.sin(ry);
      instGroup.rotation.y = -ry;
      instGroup.position.set(-px * c + pz * s, -py, -px * s - pz * c);
      p0.group.add(instGroup);
    },
    tick(h) { for (const s of steams) steamTick(s, h); },
    dispose() {
      const drop = (root) => root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        // baked instanced sets share the muon atlas material: keep it alive
        if (o.isInstancedMesh && o.userData.noCast) return;
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) m.dispose();
      });
      for (const p of points) drop(p.group);
      drop(instGroup);
    },
  };
}

export const HINH05 = { chain };