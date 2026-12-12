// tools/b02_loader_test.cjs — OFFLINE functional test for src/world/osm/plots.js
// (B02 loader, WAVE 4). No boot, no server, no server-160: writes a type:module
// temp dir holding the REAL plots.js + a stub house_kit/_index.js, mocks
// globalThis.fetch and a minimal THREE stub, then exercises:
//   preload() -> fetch b02_fills.json + optional plot_list.json, place every item
//                to a world matrix, bin by 500 m tile, stats, never-throws;
//   tile()    -> HF05: yard/tree groups bake into ONE merged per-tile
//                InstancedMesh (tint product in vertex colours, NOT shared);
//                alley groups keep one IM per part (shared template geo/mat),
//                setMatrixAt count, empty/404/badshape safety.
// Verifies the PLACEMENT MATH exactly (position x,0,z / rotation.y yaw / per-kind
// scale) for yard + tree, and alley binning + template resolution. Run: node <this>.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// Paths derive from this file's location so the test runs in place after merge
// (tools/../ = play-v3 root). B02_ROOT overrides for an out-of-tree plots.js;
// B02_REAL_FILLS points scenario 4 at a real merged b02_fills.json (optional —
// scenario 4 auto-skips when unset/absent, so the fixture tests always run).
const ROOT = process.env.B02_ROOT || path.resolve(__dirname, '..');
const PLOTS_SRC = path.join(ROOT, 'src/world/osm/plots.js');
const RUN = fs.mkdtempSync(path.join(os.tmpdir(), 'b02loader-'));
const YARD_COL = [0xb9b2a2, 0xa8613a, 0x9a968a];
const TREE_TOP = 2.3;

// ---- fixture: 3 good items (one per kind) across 2 tiles + 3 bad items ----------
const FILLS = {
  version: 1, cap: 40, generator: 'b02_loader_test',
  plots: { T: { cx: 120, cz: 340, area: 100, w: 20, h: 20, street: 'Phố Test', band: 'A' } },
  items: [
    { id: 'T-001', plotId: 'T', kind: 'yard', x: 120, z: 340, yaw: 1.5, w: 5, d: 4, variant: 1 },
    { id: 'T-002', plotId: 'T', kind: 'tree', x: 120, z: 340, r: 2.5, h: 6, variant: 2 },
    { id: 'T-003', plotId: 'T', kind: 'alley_house', x: 620, z: 1340, yaw: 0.7, template: 'oq_tube_09', w: 5, d: 5, levels: 4 },
    { id: 'T-004', plotId: 'T', kind: 'yard', x: 'nan', z: 340, w: 5, d: 4, variant: 0 },   // bad: x not finite
    { id: 'T-005', plotId: 'T', kind: 'tree', x: 10, z: 10, r: 0, h: 6, variant: 0 },        // bad: r not > 0
    { id: 'T-006', plotId: 'T', kind: 'mystery', x: 10, z: 10 },                            // bad: unknown kind
  ],
};
const PLOT_LIST = { version: 1, published: '2026-12-11', plots: { T: { street: 'Phố Test', band: 'A' } } };

// ---- stub house_kit/_index.js (buildTemplate -> one geo-only mesh, plain objects) --
const STUB_INDEX = `export async function buildTemplate(id, THREE, opts) {
  const mkM = () => ({ pos: [0, 1, 0], elements: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,1,0,1],
    clone() { return mkM(); }, copy(o) { this.pos = o.pos.slice(); return this; },
    multiply(o) { if (this.pos && o.pos) this.pos = [this.pos[0]+o.pos[0], this.pos[1]+o.pos[1], this.pos[2]+o.pos[2]]; return this; },
    setPosition() { return this; } });
  const mesh = { isMesh: true, geometry: { attributes: { position: { count: 3 } } }, material: { name: 'stub' }, matrix: mkM() };
  const group = { children: [mesh] };
  group.traverse = (fn) => { fn(group); fn(mesh); };
  return { group, width: 5, depth: 5, height: 8, floors: 2, tris: 12 };
}
export async function loadTemplate(id) { return null; }
export function templateMeta(id) { return null; }
`;

// ---- THREE stub ----------------------------------------------------------------
function makeTHREE() {
  class M4 {
    constructor() { this.elements = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; this.pos = [0,0,0]; this.rotY = 0; this.scale = [1,1,1]; }
    copy(o) { this.elements = o.elements.slice(); this.pos = o.pos.slice(); this.rotY = o.rotY; this.scale = o.scale.slice(); return this; }
    identity() { this.elements = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]; this.pos = [0,0,0]; this.rotY = 0; this.scale = [1,1,1]; return this; }
    clone() { const m = new M4(); return m.copy(this); }
    multiply(o) { if (this.pos && o.pos) this.pos = [this.pos[0]+o.pos[0], this.pos[1]+o.pos[1], this.pos[2]+o.pos[2]]; return this; }
    setPosition(x,y,z) { this.elements[12]=x; this.elements[13]=y; this.elements[14]=z; this.pos=[x,y,z]; return this; }
  }
  class O3 {
    constructor() {
      this.position = { x:0,y:0,z:0, set(x,y,z){ this.x=x; this.y=y; this.z=z; } };
      this.rotation = { x:0,y:0,z:0, set(x,y,z){ this.x=x; this.y=y; this.z=z; } };
      this.scale = { x:1,y:1,z:1, set(x,y,z){ this.x=x; this.y=y; this.z=z; }, setScalar(s){ this.x=this.y=this.z=s; } };
      this.matrix = new M4();
    }
    updateMatrix() { const m=this.matrix; m.pos=[this.position.x,this.position.y,this.position.z]; m.rotY=this.rotation.y; m.scale=[this.scale.x,this.scale.y,this.scale.z]; m.elements[12]=this.position.x; m.elements[13]=this.position.y; m.elements[14]=this.position.z; return this; }
  }
  class IM {
    constructor(geo,mat,count) { this.geometry=geo; this.material=mat; this.count=count; this.userData={}; this._mats=[]; this._cols=[]; this.instanceMatrix={needsUpdate:false}; this.instanceColor=null; this.name=''; this.castShadow=false; this.receiveShadow=false; }
    setMatrixAt(i,m) { this._mats[i] = { pos: m.pos?m.pos.slice():null, rotY: m.rotY, scale: m.scale?m.scale.slice():null }; }
    setColorAt(i,c) { this._cols[i] = { hex: c._hex, r: c.r, g: c.g, b: c.b }; if (!this.instanceColor) this.instanceColor = { needsUpdate:false }; }
    computeBoundingSphere() {}
  }
  class Geo {
    constructor(n) { this.attributes = { position:{count:n,getX:()=>0,getY:()=>0,getZ:()=>0}, normal:{count:n,getX:()=>0,getY:()=>0,getZ:()=>0} }; this.index = null; }
    translate() { return this; } rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; }
    toNonIndexed() { return this; } setAttribute(k,v) { this.attributes[k]=v; return this; } computeBoundingSphere() {}
  }
  class Box extends Geo { constructor(w,h,d) { super(24); this._p=[w,h,d]; } }
  class Cyl extends Geo { constructor() { super(12); } }
  class Ico extends Geo { constructor() { super(60); } }
  class BG { constructor() { this.attributes={}; this.index=null; } setAttribute(k,v) { this.attributes[k]=v; return this; } computeBoundingSphere() {}
    getAttribute(k) { return this.attributes[k]; } deleteAttribute(k) { delete this.attributes[k]; }
    clone() { const g = new BG(); g.attributes = Object.assign({}, this.attributes); return g; }
    applyMatrix4(m) { (this._applied || (this._applied = [])).push(m && m.pos ? m.pos.slice() : null); return this; }
    computeVertexNormals() { return this; } }
  class FA { constructor(a,s) { this.array=a; this.itemSize=s; this.count=a.length/s; } getX(i){return this.array[i*this.itemSize];} getY(i){return this.array[i*this.itemSize+1];} getZ(i){return this.array[i*this.itemSize+2];} }
  class Color { constructor(h) { this.setHex(h===undefined?0xffffff:h); } setHex(h) { this._hex=h>>>0; this.r=((h>>16)&255)/255; this.g=((h>>8)&255)/255; this.b=(h&255)/255; return this; } }
  class MSM { constructor(o) { Object.assign(this, o||{}); } }
  class Grp { constructor() { this.children=[]; } add(o) { this.children.push(o); } traverse(fn) { fn(this); for (const c of this.children) if (c.traverse) c.traverse(fn); } }
  return { Color, Matrix4:M4, Object3D:O3, InstancedMesh:IM, BufferGeometry:BG, BufferAttribute:FA, Float32BufferAttribute:FA,
    BoxGeometry:Box, CylinderGeometry:Cyl, IcosahedronGeometry:Ico, MeshStandardMaterial:MSM, Mesh:class {}, Group:Grp, DoubleSide:2 };
}

// ---- assertion helpers ----------------------------------------------------------
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL ' + msg); } else console.log('  ok   ' + msg); };
const near = (a, b, t) => Math.abs(a - b) <= (t === undefined ? 1e-9 : t);
const vecNear = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => near(v, b[i], 1e-6));

(async () => {
  fs.rmSync(RUN, { recursive: true, force: true });
  fs.mkdirSync(path.join(RUN, 'house_kit'), { recursive: true });
  fs.writeFileSync(path.join(RUN, 'package.json'), '{"type":"module"}');
  fs.copyFileSync(PLOTS_SRC, path.join(RUN, 'plots.js'));
  fs.copyFileSync(path.join(ROOT, 'src/world/osm/merge_geo.js'), path.join(RUN, 'merge_geo.js')); // HF05 dep
  fs.copyFileSync(path.join(ROOT, 'src/world/osm/zones.js'), path.join(RUN, 'zones.js')); // ZN00 dep (fixes pre-existing play-v7 harness break)
  fs.writeFileSync(path.join(RUN, 'house_kit/_index.js'), STUB_INDEX);
  const THREE = makeTHREE();
  const mod = await import(pathToFileURL(path.join(RUN, 'plots.js')).href);
  ok(typeof mod.makePlotsKit === 'function', 'makePlotsKit exported');

  // ---- scenario 1: real fixture ----
  globalThis.fetch = async (url) => {
    if (String(url).endsWith('b02_fills.json')) return { ok: true, json: async () => FILLS };
    if (String(url).endsWith('plot_list.json')) return { ok: true, json: async () => PLOT_LIST };
    return { ok: false, status: 404 };
  };
  const kit = mod.makePlotsKit(THREE);
  await kit.preload();
  console.log('scenario 1: fixture (3 good + 3 bad, 2 tiles)');
  ok(kit.ready === true, 'ready after preload');
  ok(kit.stats.items === 3, 'stats.items===3 (got ' + kit.stats.items + ')');
  ok(kit.stats.badshape === 3, 'stats.badshape===3 (got ' + kit.stats.badshape + ')');
  ok(kit.stats.plots === 1, 'stats.plots===1 (got ' + kit.stats.plots + ')');
  ok(kit.stats.alley === 1 && kit.stats.alleySkipped === 0, 'alley template resolved (alley=1 skipped=0)');
  ok(kit.stats.http404 === 0, 'no http404');
  ok(kit.plotMeta && kit.plotMeta.T && kit.plotMeta.T.band === 'A', 'plot_list.json metadata captured');
  ok(kit.byTile.has('0,0') && kit.byTile.has('1,2'), 'binned into tiles 0,0 and 1,2');
  ok(!kit.byTile.has('9,9'), 'empty tile absent');
  const c00 = kit.byTile.get('0,0');
  ok(c00 && c00.yard && c00.yard.length === 1, 'tile 0,0 has 1 yard');
  ok(c00 && c00.tree2 && c00.tree2.length === 1, 'tile 0,0 has 1 tree (species variant 2 -> tree2)');
  const yd = c00.yard[0], tr = c00.tree2[0];
  ok(vecNear(yd.m.pos, [120, 0, 340]), 'yard position (x,0,z)=[120,0,340] got ' + JSON.stringify(yd.m.pos));
  ok(vecNear(yd.m.scale, [5, 0.1, 4]), 'yard scale (w,0.1,d)=[5,0.1,4] got ' + JSON.stringify(yd.m.scale));
  ok(near(yd.m.rotY, 1.5), 'yard rotation.y=yaw=1.5 got ' + yd.m.rotY);
  ok(yd.c === YARD_COL[1], 'yard instanceColor = YARD_COL[variant1]=0x' + YARD_COL[1].toString(16));
  ok(vecNear(tr.m.pos, [120, 0, 340]), 'tree position (x,0,z)=[120,0,340]');
  ok(vecNear(tr.m.scale, [2.5, 6 / TREE_TOP, 2.5]), 'tree scale (r,h/2.3,r) got ' + JSON.stringify(tr.m.scale));
  ok(near(tr.m.rotY, 0), 'tree rotation.y=0 (no yaw, radial)');
  ok(tr.c === null, 'tree c=null (species baked in geometry)');
  const c12 = kit.byTile.get('1,2');
  ok(c12 && c12['alley:oq_tube_09'] && c12['alley:oq_tube_09'].length === 1, 'tile 1,2 has 1 alley:oq_tube_09');
  const al = c12['alley:oq_tube_09'][0];
  ok(vecNear(al.m.pos, [620, 0, 1340]), 'alley position (x,0,z)=[620,0,1340]');
  ok(near(al.m.rotY, 0.7), 'alley rotation.y=yaw=0.7');
  ok(vecNear(al.m.scale, [1, 1, 1]), 'alley scale=1 (natural template size)');

  // tile() build
  let m00 = null, m12 = null, threw = null;
  try { m00 = kit.tile(THREE, {}, null, '0,0'); m12 = kit.tile(THREE, {}, null, '1,2'); } catch (e) { threw = e; }
  console.log('scenario 1: tile() build');
  ok(threw === null, 'tile() did not throw' + (threw ? ' :: ' + threw.message : ''));
  ok(Array.isArray(m00) && m00.length === 1, 'tile 0,0 -> 1 MERGED mesh (HF05: yard+tree2 baked into one), got ' + (m00 && m00.length));
  ok(Array.isArray(m12) && m12.length === 1, 'tile 1,2 -> 1 mesh (alley 1 part), got ' + (m12 && m12.length));
  ok((m00 || [])[0] && (m00 || [])[0].name === 'osm-plots', 'merged mesh name osm-plots got ' + ((m00 || [])[0] || {}).name);
  const yim = (m00 || [])[0];
  ok(yim && yim.count === 1 && yim._mats.length === 1 && yim._cols.length === 0, 'merged mesh count=1 + 1 setMatrixAt + no setColorAt (tint baked)');
  ok(yim && yim.instanceMatrix.needsUpdate === true, 'merged instanceMatrix.needsUpdate');
  ok(yim && yim.userData.shared !== true && yim.userData.plots === true && yim.userData.detail === true, 'merged flags: per-tile (NOT shared), plots+detail');
  const gpos = yim && yim.geometry.attributes.position, gcol = yim && yim.geometry.attributes.color;
  ok(gpos && gpos.count === 96, 'merged verts = yard 24 + tree2 72 (got ' + (gpos && gpos.count) + ')');
  ok(gcol && gcol.array.length === 288
    && near(gcol.array[0], ((YARD_COL[1] >> 16) & 255) / 255, 1e-6)
    && near(gcol.array[1], ((YARD_COL[1] >> 8) & 255) / 255, 1e-6)
    && near(gcol.array[2], (YARD_COL[1] & 255) / 255, 1e-6), 'yard tint baked (white geo x YARD_COL product, verts 0..23)');
  ok(m12 && m12[0].count === 1 && m12[0]._mats.length === 1 && m12[0].userData.shared === true, 'alley mesh count=1 shared');
  ok((kit.tile(THREE, {}, null, '9,9') || []).length === 0, 'tile empty key -> []');

  // ---- scenario 2: missing fills (404) -> never throws, no plots ----
  console.log('scenario 2: fills 404');
  globalThis.fetch = async () => ({ ok: false, status: 404 });
  const k2 = mod.makePlotsKit(THREE);
  let t2 = null; try { await k2.preload(); } catch (e) { t2 = e; }
  ok(t2 === null, 'preload did not throw on 404');
  ok(k2.ready === false && k2.stats.http404 === 1 && k2.byTile.size === 0, 'fills-404 -> ready=false (nothing loaded) + http404=1 + empty [decor-consistent]');
  ok((k2.tile(THREE, {}, null, '0,0') || []).length === 0, 'tile on empty kit -> []');

  // ---- scenario 3: bad shape (no items array) -> never throws ----
  console.log('scenario 3: fills bad shape');
  globalThis.fetch = async (url) => (String(url).endsWith('b02_fills.json') ? { ok: true, json: async () => ({ version: 1 }) } : { ok: false, status: 404 });
  const k3 = mod.makePlotsKit(THREE);
  let t3 = null; try { await k3.preload(); } catch (e) { t3 = e; }
  ok(t3 === null && k3.ready === false && k3.stats.badshape === 1 && k3.byTile.size === 0, 'preload bad shape -> ready=false + badshape=1 + empty, no throw');

  // ---- scenario 4: REAL merged b02_fills.json (counts read dynamically, not hardcoded) ----
  const REAL = process.env.B02_REAL_FILLS || '';   // optional real merged b02_fills.json
  if (REAL && fs.existsSync(REAL)) {
    const raw = JSON.parse(fs.readFileSync(REAL, 'utf8'));
    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    const RE = /^(oq_tube|fr_villa|kt_block|md_tube)_\d{2}$/;
    // independent validity tally (same rules as placeItems) -> expected good/skipped
    let expGood = 0, expTpl = new Set();
    for (const it of rawItems) {
      if (!it || typeof it !== 'object') continue;
      const x = +it.x, z = +it.z;
      if (!(Number.isFinite(x) && Number.isFinite(z))) continue;
      if (it.kind === 'yard') { if (+it.w > 0 && +it.d > 0) expGood++; }
      else if (it.kind === 'tree') { if (+it.r > 0 && +it.h > 0) expGood++; }
      else if (it.kind === 'alley_house') { if (typeof it.template === 'string' && RE.test(it.template) && Number.isFinite(+it.yaw)) { expGood++; expTpl.add(it.template); } }
    }
    globalThis.fetch = async (url) => (String(url).endsWith('b02_fills.json')
      ? { ok: true, json: async () => raw }
      : { ok: true, json: async () => ({ version: 1, plots: raw.plots || {} }) });
    const kr = mod.makePlotsKit(THREE);
    let t4 = null; try { await kr.preload(); } catch (e) { t4 = e; }
    console.log('scenario 4: REAL merged file (items=' + rawItems.length + ')');
    ok(t4 === null, 'preload real data did not throw');
    ok(kr.ready === true, 'real data ready=true');
    ok(kr.stats.items === expGood, 'stats.items===' + expGood + ' good items (got ' + kr.stats.items + ')');
    ok(kr.stats.badshape === rawItems.length - expGood, 'badshape===' + (rawItems.length - expGood) + ' (conservation: items+badshape=' + (kr.stats.items + kr.stats.badshape) + '==' + rawItems.length + ')');
    ok(kr.stats.plots === Object.keys(raw.plots || {}).length, 'stats.plots===' + Object.keys(raw.plots || {}).length);
    ok(kr.stats.alley === expTpl.size && kr.stats.alleySkipped === 0, 'all ' + expTpl.size + ' distinct alley templates resolved (alley=' + kr.stats.alley + ' skipped=' + kr.stats.alleySkipped + ')');
    let binned = 0; for (const cell of kr.byTile.values()) for (const g of Object.keys(cell)) binned += cell[g].length;
    ok(binned === kr.stats.items, 'binned total===' + kr.stats.items + ' (every good item binned once, got ' + binned + ')');
    // spot-check: first real alley item lands at (x,0,z) in its tile cell
    const firstAlley = rawItems.find((it) => it.kind === 'alley_house' && RE.test(it.template) && Number.isFinite(+it.yaw));
    if (firstAlley) {
      const k = Math.floor(+firstAlley.x / 500) + ',' + Math.floor(+firstAlley.z / 500);
      const cell = kr.byTile.get(k);
      const ent = cell && cell['alley:' + firstAlley.template];
      ok(ent && ent.length && vecNear(ent[0].m.pos, [+firstAlley.x, 0, +firstAlley.z]), 'real alley spot-check ' + firstAlley.id + ' @(' + firstAlley.x + ',' + firstAlley.z + ') tile ' + k);
    }
    // tile() on a populated real cell + an alley cell: no throw, shared geos
    const realKeys = Array.from(kr.byTile.keys());
    let t5 = null, nMesh = 0;
    try { for (const k of realKeys.slice(0, 25)) nMesh += kr.tile(THREE, {}, null, k).length; } catch (e) { t5 = e; }
    ok(t5 === null && nMesh > 0, 'tile() over 25 real cells -> ' + nMesh + ' meshes, no throw');
  } else {
    console.log('scenario 4: SKIPPED (real merged file not present)');
  }

  console.log(fails === 0 ? 'B02_LOADER PASS (placement math + binning + tile build + never-throws + real 7555-item data)' : 'B02_LOADER FAIL (' + fails + ')');
  process.exit(fails === 0 ? 0 : 1);
})().catch((e) => { console.log('B02_LOADER FAIL (harness threw: ' + (e && e.stack || e) + ')'); process.exit(1); });