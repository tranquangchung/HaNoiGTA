// solidray.js — lưới XZ uniform tren tam giac the gioi cua mesh tinh (tile/landmark).
// F8 cho F3 (v11fix, CLAUDE 14:05Z): phan doi cham nhanh cho co che chung
// camera-vs-mesh (buoc R raycast + containment F5 14:12Z). KHONG import THREE:
// doc truc tiep BufferGeometry attribute + matrixWorld (node smoke stub duoc).
//
// API:
//   sr.addGroup(obj)                 index moi Mesh thuong duoi obj (idempotent per mesh)
//   sr.removeGroup(obj)               danh dau mesh chet; query skip; tu dong
//                                     rebuild incremental slice ~9ms thu hoi RAM
//                                     [F11-jumpcut C] (compact sync van con qua API)
//   sr.rayHit(ox,oy,oz,dx,dy,dz,far,out) -> true + out.{t,x,y,z,name} hit gan nhat
//   sr.contains(x,y,z,far)            -> true neu diem nam trong solid (parity ray huong len)
//   sr.stats                          {queries, queryNs, hits, buildMs, meshes, tris, cells}
// [F8 Fix 2 v11fix] InstancedMesh (kit house_kit_build + decor pool) duoc TRIEN
// KHAI theo tung instance (matrixWorld * instanceMatrix[i]) vao luoi — truoc day
// bi loai tru nen camera nam TRONG kit mesh ma sixSR=0 (Class B: -304,511 va
// 190.8,626.7 f8_cam_rest1). Instance tinh sau build (cullDetail chi doi
// visible, decor.js chi setMatrixAt luc build) nen expand 1 lan la du.
// Van loai tru: Sprite/Points/Line (khong phai Mesh).
const nowMs = (typeof performance !== 'undefined' && performance.now)
  ? () => performance.now() : () => Date.now();
const ID3 = (me) => me[0] === 1 && me[5] === 1 && me[10] === 1 && me[15] === 1
  && me[12] === 0 && me[13] === 0 && me[14] === 0 && me[1] === 0 && me[2] === 0
  && me[3] === 0 && me[4] === 0 && me[6] === 0 && me[7] === 0 && me[8] === 0
  && me[9] === 0 && me[11] === 0;

export function createSolidRay(opts) {
  opts = opts || {};
  const cell = opts.cell > 0 ? opts.cell : 4;
  const inv = 1 / cell;
  const accept = typeof opts.accept === 'function' ? opts.accept : null;
  // [F3 bug#1] rayOnly: entry van trong luoi cho rayHit (camera clearance
  // theo ruling CLAUDE 14:02Z khong loc ten/loai) nhung contains() bo qua —
  // parity ray len tren mesh MO (ta cay/leaf card) false-positive "trong".
  const rayOnly = typeof opts.rayOnly === 'function' ? opts.rayOnly : null;
  // [F11-jumpcut C] entries/cellMap = let: rebuild incremental swap 2 the
  // nguyen tu (gen cu tiep tuc serve query trong luc rebuild - startRebuild).
  let entries = [];        // {arr, idx, nv, nt, me, id3, box, name, dead, id}
  const meshMap = new Map(); // mesh -> entry
  let cellMap = new Map(); // "cx,cz" -> [id0, tri0, id1, tri1, ...]
  const seen = new Set();    // dung lai qua cac query (clear moi lan)
  const tmp9 = new Float64Array(9);
  let deadTris = 0, liveTris = 0;
  const stats = { queries: 0, queryMs: 0, hits: 0, buildMs: 0, meshes: 0, tris: 0, cells: 0 };
  // key cell so (numeric nhanh hon string): world +/-16km, cell>=0.5 -> |c|<=32768
  const ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

  // Toa do the gioi cua tam giac `tri` cua entry e -> tmp9 [x0,y0,z0,...]
  function triWorld(e, tri, out) {
    const b = tri * 3, a = e.arr, ix = e.idx, me = e.me, id3 = e.id3;
    for (let k = 0; k < 3; k++) {
      const vi = (ix ? ix[b + k] : b + k) * 3;
      let x = a[vi], y = a[vi + 1], z = a[vi + 2];
      if (!id3) {
        const nx = me[0] * x + me[4] * y + me[8] * z + me[12];
        const ny = me[1] * x + me[5] * y + me[9] * z + me[13];
        const nz = me[2] * x + me[6] * y + me[10] * z + me[14];
        x = nx; y = ny; z = nz;
      }
      out[k * 3] = x; out[k * 3 + 1] = y; out[k * 3 + 2] = z;
    }
  }

  function indexMesh(mesh, ro) {
    const g = mesh.geometry;
    const pos = g && g.attributes && g.attributes.position;
    if (!pos || !pos.array || pos.itemSize !== 3) return; // chi ho tro vec3
    const arr = pos.array;
    const ix = g.index ? g.index.array : null;
    const nv = pos.count, nt = ix ? (ix.length / 3) | 0 : (nv / 3) | 0;
    if (nt <= 0) return;
    const me = mesh.matrixWorld.elements;
    const e = {
      arr, idx: ix, nv, nt, me, id3: ID3(me), box: null, dead: false, id: entries.length,
      name: mesh.name || (mesh.material && mesh.material.type) || 'mesh', rayOnly: !!ro,
    };
    entries.push(e);
    meshMap.set(mesh, e);
    liveTris += bucketEntry(e, e.id, cellMap);
    stats.meshes = meshMap.size; stats.tris = liveTris; stats.cells = cellMap.size;
  }

  // c = a * b (4x4 cot-chinh); b doc tu instanceMatrix[i*16..] cua InstancedMesh
  function mulM4(a, b, bo, o) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[bo + c * 4], b1 = b[bo + c * 4 + 1], b2 = b[bo + c * 4 + 2], b3 = b[bo + c * 4 + 3];
      o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
  }

  // [F8 Fix 2] Index InstancedMesh: moi instance -> 1 entry rieng (chung
  // arr/idx geometry, me = matrixWorld * instanceMatrix[i]). grp lien ket cac
  // entry anh em de removeGroup danh dau het. Chi index i < im.count (decor.js
  // dat count=total luc build; capacity co the lon hon).
  function indexInstanced(im, ro) {
    const g = im.geometry;
    const pos = g && g.attributes && g.attributes.position;
    if (!pos || !pos.array || pos.itemSize !== 3) return;
    const iw = im.instanceMatrix && im.instanceMatrix.array;
    const n = im.count;
    if (!iw || !(n > 0)) return;
    const arr = pos.array;
    const ix = g.index ? g.index.array : null;
    const nv = pos.count, nt = ix ? (ix.length / 3) | 0 : (nv / 3) | 0;
    if (nt <= 0) return;
    const base = im.matrixWorld.elements;
    const name = im.name || (im.material && im.material.type) || 'im';
    const grp = [];
    for (let i = 0; i < n; i++) {
      const cm = new Float64Array(16);
      mulM4(base, iw, i * 16, cm);
      const e = {
        arr, idx: ix, nv, nt, me: cm, id3: ID3(cm), box: null, dead: false,
        id: entries.length, name, grp: null, rayOnly: !!ro,
      };
      entries.push(e);
      grp.push(e);
      liveTris += bucketEntry(e, e.id, cellMap);
    }
    stats.tris = liveTris; stats.cells = cellMap.size;
    if (grp.length) {
      for (const e of grp) e.grp = grp;
      meshMap.set(im, grp[0]);
      stats.meshes = meshMap.size;
    }
  }

  // Chia nho toan bo tam giac cua entry vao map + tinh box mesh.
  // [F11-jumpcut C] (id, map) tham so -> rebuild incremental bucket vao gen
  // moi khong cham cellMap global; tra ve so tri da bucket (ke toan liveTris
  // o caller), khong tu cap nhat stats.
  function bucketEntry(e, id, map) {
    const inv2 = inv;
    let minx = Infinity, miny = Infinity, minz = Infinity;
    let maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
    let n = 0;
    for (let tri = 0; tri < e.nt; tri++) {
      triWorld(e, tri, tmp9);
      let t0x = Infinity, t1x = -Infinity, t0z = Infinity, t1z = -Infinity;
      for (let k = 0; k < 3; k++) {
        const x = tmp9[k * 3], y = tmp9[k * 3 + 1], z = tmp9[k * 3 + 2];
        if (x < minx) minx = x; if (x > maxx) maxx = x;
        if (y < miny) miny = y; if (y > maxy) maxy = y;
        if (z < minz) minz = z; if (z > maxz) maxz = z;
        if (x < t0x) t0x = x; if (x > t1x) t1x = x;
        if (z < t0z) t0z = z; if (z > t1z) t1z = z;
      }
      const cx0 = Math.floor(t0x * inv2), cx1 = Math.floor(t1x * inv2);
      const cz0 = Math.floor(t0z * inv2), cz1 = Math.floor(t1z * inv2);
      if ((cx1 - cx0 + 1) * (cz1 - cz0 + 1) > 4096) continue; // tam giac suy bien: bo qua
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const key = ckey(cx, cz);
          let refs = map.get(key);
          if (!refs) { refs = []; map.set(key, refs); }
          refs.push(id, tri);
        }
      }
      n++;
    }
    e.box = [minx, miny, minz, maxx, maxy, maxz];
    return n;
  }

  // Thu hoi toan phan dong bo (giu hanh vi cu qua API; 0 caller trong src
  // sau [F11-jumpcut C] - duong sinh dong la startRebuild slice ~9ms).
  function compact() {
    if (rbTimer) { clearTimeout(rbTimer); rbTimer = 0; }
    rb = null;
    const es = [], map = new Map();
    let live = 0;
    for (const e of entries) {
      if (e.dead) continue;
      es.push(e);
      live += bucketEntry(e, es.length - 1, map);
    }
    entries = es; cellMap = map;
    for (let i = 0; i < entries.length; i++) entries[i].id = i; // DUYET 2014(1): renumber tai swap
    deadTris = 0; liveTris = live;
    stats.tris = liveTris;
    stats.cells = cellMap.size;
  }

  function removeGroup(obj) {
    if (!obj || !obj.traverse) return;
    let killed = 0;
    obj.traverse((o) => {
      const e = meshMap.get(o);
      if (!e || e.dead) return;
      const grp = e.grp || [e]; // [F8 Fix 2] IM: kill tat ca instance entries
      for (const s of grp) if (!s.dead) { s.dead = true; deadTris += s.nt; killed += s.nt; }
      meshMap.delete(o);
    });
    stats.meshes = meshMap.size;
    // [F11-jumpcut C] compact dong bo 1.9s (F6FZ2 bvc3g9af0: bucketEntry
    // 1908ms self, frame 4.7-5.5s) -> rebuild incremental co budget, chi
    // start khi khong dang rebuild (compact storm het). DP ROUND 103(1).
    if (killed && !rb && deadTris * 4 > liveTris) startRebuild();
  }

  // [F11-jumpcut C] Rebuild cellMap incremental + atomic swap (F6+F11, DP
  // ROUND 103(1) 07:31Z phuong an (a)): slice ~9ms/lan qua setTimeout, gen cu
  // serve query trong luc rebuild (rayHit/contains da skip e.dead; entry la
  // object dung reference nen dead flip giua rebuild tu dong bi lo o gen moi).
  const RB_BUDGET_MS = 9;
  let rb = null;       // { es, map, cur } - null = khong rebuild
  let rbTimer = 0;

  function startRebuild() {
    if (rb) return;
    rb = { es: [], map: new Map(), cur: 0 };
    rbSlice();
  }

  function rbSlice() {
    rbTimer = 0;
    const b = rb;
    if (!b) return;
    const t0 = nowMs();
    // addGroup co the push them vao entries giua rebuild -> cur duoi
    // entries.length moi slice, entry moi tu dong duoc pick up.
    while (b.cur < entries.length) {
      const e = entries[b.cur++];
      if (e.dead) continue;
      b.es.push(e);
      bucketEntry(e, b.es.length - 1, b.map);
      if (nowMs() - t0 > RB_BUDGET_MS) { rbTimer = setTimeout(rbSlice, 0); return; }
    }
    finishRebuild(b);
  }

  function finishRebuild(b) {
    if (rbTimer) { clearTimeout(rbTimer); rbTimer = 0; }
    if (rb !== b) return;
    rb = null;
    entries = b.es; cellMap = b.map; // swap nguyen tu (JS don tuyen trinh, giua 2 slice)
    // [F11-jumpcut C] DUYET board 2014(1): e.id on dinh trong toan bo rebuild,
    // CHI renumber tai swap duy nhat nay -> 2 the he entries[]/cellMap luon
    // paired; map moi khong duoc query truoc swap (gen cu serve).
    for (let i = 0; i < entries.length; i++) entries[i].id = i;
    let live = 0, dead = 0;
    for (const e of entries) { if (e.dead) dead += e.nt; else live += e.nt; }
    deadTris = dead; liveTris = live;
    stats.tris = liveTris;
    stats.cells = cellMap.size;
    // tombstone chet giua rebuild (chua kip copy) van con trong entries:
    // query da skip nen chi ton scan - prune refs tai cho (array op re).
    if (deadTris * 4 > liveTris) pruneDeadRefs();
  }

  // [F11-jumpcut C] Loc refs tro vao entry chet khoi cellMap tai cho - chi
  // array op (khong triWorld), giu query scan nhanh giua 2 vong rebuild day du.
  function pruneDeadRefs() {
    for (const [key, refs] of cellMap) {
      let w = 0;
      for (let r = 0; r < refs.length; r += 2) {
        if (!entries[refs[r]].dead) { refs[w++] = refs[r]; refs[w++] = refs[r + 1]; }
      }
      if (w !== refs.length) {
        if (w === 0) cellMap.delete(key);
        else refs.length = w;
      }
    }
  }

  // Ray gan nhat: di doan theo cell (buoc cell*0.6) + Möller–Trumbore
  function rayHit(ox, oy, oz, dx, dy, dz, far, out) {
    const t0 = nowMs();
    const L = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (!(L > 0) || !(far > 0)) return false;
    dx /= L; dy /= L; dz /= L;
    let best = far, bestE = null;
    const n = Math.max(1, Math.ceil(far / (cell * 0.6)));
    const dt = far / n;
    seen.clear();
    // i = 0..n (CA DAU CUOI): tia ngan (buoc C far 0.3) phai cham cell cua
    // diem bat dau — sample giua duy nhat o far>>cell se sot cell ke sat.
    for (let i = 0; i <= n; i++) {
      const tt = i * dt;
      const key = ckey(Math.floor((ox + dx * tt) * inv), Math.floor((oz + dz * tt) * inv));
      if (seen.has(key)) continue;
      seen.add(key);
      const refs = cellMap.get(key);
      if (!refs) continue;
      for (let r = 0; r < refs.length; r += 2) {
        const e = entries[refs[r]];
        if (e.dead) continue;
        triWorld(e, refs[r + 1], tmp9);
        const e1x = tmp9[3] - tmp9[0], e1y = tmp9[4] - tmp9[1], e1z = tmp9[5] - tmp9[2];
        const e2x = tmp9[6] - tmp9[0], e2y = tmp9[7] - tmp9[1], e2z = tmp9[8] - tmp9[2];
        const pvx = dy * e2z - dz * e2y, pvy = dz * e2x - dx * e2z, pvz = dx * e2y - dy * e2x;
        const det = e1x * pvx + e1y * pvy + e1z * pvz;
        if (det > -1e-12 && det < 1e-12) continue; // song song
        const invd = 1 / det;
        const tx = ox - tmp9[0], ty = oy - tmp9[1], tz = oz - tmp9[2];
        const u = (tx * pvx + ty * pvy + tz * pvz) * invd;
        if (u < -1e-9 || u > 1 + 1e-9) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * invd;
        if (v < -1e-9 || u + v > 1 + 1e-9) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * invd;
        if (t < 1e-6 || t >= best) continue;
        best = t; bestE = e;
      }
    }
    stats.queries++; stats.queryMs += nowMs() - t0;
    if (!bestE) return false;
    if (out) {
      out.t = best;
      out.x = ox + dx * best; out.y = oy + dy * best; out.z = oz + dz * best;
      out.name = bestE.name;
    }
    stats.hits++;
    return true;
  }

  // Chua trong solid?: parity cua ray huong len. Direction LECH nhe (1e-4,1,7e-5)
  // de tranh hit dung vao canh chung cua 2 tam giac (double-count pha parity).
  // (x,z gan co dinh -> chi doi cell cot khi t lon; quay duong di cell theo t.)
  function contains(x, y, z, far) {
    const f = far > 0 ? far : 60;
    const t0 = nowMs();
    const JX = 1e-4, JZ = 7e-5;
    const L = Math.sqrt(JX * JX + 1 + JZ * JZ);
    const dx = JX / L, dy = 1 / L, dz = JZ / L;
    let count = 0;
    seen.clear();
    const n = Math.max(1, Math.ceil(f / (cell * 0.6)));
    const dt = f / n;
    for (let i = 0; i <= n; i++) { // ca dau cuoi (parity ray huong len)
      const tt = i * dt;
      const key = ckey(Math.floor((x + dx * tt) * inv), Math.floor((z + dz * tt) * inv));
      if (seen.has(key)) continue;
      seen.add(key);
      const refs = cellMap.get(key);
      if (!refs) continue;
      for (let r = 0; r < refs.length; r += 2) {
        const e = entries[refs[r]];
        if (e.dead || e.rayOnly) continue; // [F3 bug#1] mesh MO: chi rayHit, khong parity
        triWorld(e, refs[r + 1], tmp9);
        const e1x = tmp9[3] - tmp9[0], e1y = tmp9[4] - tmp9[1], e1z = tmp9[5] - tmp9[2];
        const e2x = tmp9[6] - tmp9[0], e2y = tmp9[7] - tmp9[1], e2z = tmp9[8] - tmp9[2];
        const pvx = dy * e2z - dz * e2y, pvy = dz * e2x - dx * e2z, pvz = dx * e2y - dy * e2x;
        const det = e1x * pvx + e1y * pvy + e1z * pvz;
        if (det > -1e-12 && det < 1e-12) continue;
        const invd = 1 / det;
        const tx = x - tmp9[0], ty = y - tmp9[1], tz = z - tmp9[2];
        const u = (tx * pvx + ty * pvy + tz * pvz) * invd;
        if (u < -1e-9 || u > 1 + 1e-9) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * invd;
        if (v < -1e-9 || u + v > 1 + 1e-9) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * invd;
        if (t < 1e-9 || t > f) continue;
        count++;
      }
    }
    stats.queries++; stats.queryMs += nowMs() - t0;
    return (count & 1) === 1;
  }

  return {
    cell,
    stats,
    compact,
    removeGroup,
    rayHit,
    contains,
    addGroup(obj) {
      if (!obj || !obj.traverse) return;
      const t0 = nowMs();
      obj.updateWorldMatrix(true, true);
      obj.traverse((o) => {
        if (!o.isMesh) return;
        if (meshMap.has(o)) return; // idempotent
        if (accept && !accept(o)) return;
        const ro = !!(rayOnly && rayOnly(o));
        if (o.isInstancedMesh) indexInstanced(o, ro); // [F8 Fix 2] kit + decor pool
        else indexMesh(o, ro);
      });
      stats.buildMs += nowMs() - t0;
    },
  };
}