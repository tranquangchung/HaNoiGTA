// nguoi_that.js — real animated people for the places that used to draw a person as a tube and a ball:
// piers, the big swan boat, the helipad, street vendors, cyclo drivers, the scooter thief.
// people(ctx).add(spec, onReal) keeps its entry alive when main.js swaps the crowd for a new one;
// onReal(true) tells the owner to take the plain stand-in away.
const PARK = 1e6, SEAT = 0.81;         // seat height the drive pose sits at
const SHIRTS = [0x3f7fbf, 0xc0563c, 0x5d8f4a, 0xb8a03c, 0x7a4fbf, 0x2f9e8f, 0xe0567a];
const PANTS = [0x2b3a55, 0x2c2c34, 0x4a4036, 0x35527a], SKINS = [0xe8b07e, 0xd99a5b, 0xc68642];

export function people(ctx) {
  if (ctx.nguoi) return ctx.nguoi;
  const all = [];
  let cr = null;
  function wire(p) {
    const i = p.i, s = p.spec;
    p.e = cr.add({ tpl: s.tpl !== undefined ? s.tpl : i % 2 ? 6 : i % 4 ? 0 : 1, pose: p.pose, hat: s.hat || 0, hatColor: s.hatColor || 0, scale: s.scale || 0.95,
      palette: { shirt: s.shirt !== undefined ? s.shirt : SHIRTS[i % SHIRTS.length], pants: s.pants !== undefined ? s.pants : PANTS[i % PANTS.length],
        skin: SKINS[i % SKINS.length], hair: 0x1a1614, shoes: 0x241c18 },
      x: p.x, y: p.y, z: p.z, heading: p.h });
    if (p.onReal) p.onReal(true);
  }
  const api = {
    add(spec, onReal) {
      const p = { spec, onReal, i: all.length, e: null, pose: spec.pose || 'stand', x: spec.x !== undefined ? spec.x : PARK, y: spec.y || 0, z: spec.z !== undefined ? spec.z : PARK, h: spec.h || 0,
        set(x, y, z, h, speed) { p.x = x; p.y = y; p.z = z; p.h = h; if (p.e) cr.set(p.e, x, y, z, h, speed || 0); },
        hide() { if (p.x !== PARK) p.set(PARK, 0, PARK, 0, 0); } };
      all.push(p); if (cr) wire(p);
      return p;
    },
    tick() {
      const c = ctx.crowd && ctx.crowd.cr;
      if (!c || c === cr) return;
      cr = c; for (const p of all) wire(p);
    },
    get real() { return !!cr; }, all,
  };
  return (ctx.nguoi = api);
}

export function create(ctx) {
  const P = people(ctx), CY_R2 = 40 * 40;
  let wired = false, t = 0;
  const cy = [];
  function step(dt) {
    P.tick();
    const T = ctx.traffic, c = ctx.camera && ctx.camera.position;
    if (!P.real || !T || !c) return;
    if (!wired) {
      wired = true;
      (T.vendors || []).forEach((v, i) => P.add({ x: v.x, z: v.z, h: v.h || 0, tpl: i % 3 ? 6 : 2, hat: 1 }, (on) => T.plainVendors && T.plainVendors(!on)));
      for (let i = 0; i < 3; i++) cy.push({ v: null, p: P.add({ pose: 'drive', tpl: i % 2 ? 2 : 0, hat: 1 }) });
    }
    const shown = !T.group || T.group.visible !== false, d2 = (v) => (v.x - c.x) ** 2 + (v.z - c.z) ** 2;
    t -= dt;
    if (t <= 0) {
      t = 0.25;
      for (const q of cy) if (q.v && (!shown || d2(q.v) > CY_R2 * 1.3)) { q.v.rig = false; q.v = null; q.p.hide(); }
      if (shown) for (const v of T.cyclos || []) if (!v.rig && d2(v) < CY_R2) { const q = cy.find((a) => !a.v); if (!q) break; q.v = v; v.rig = true; }
    }
    for (const q of cy) if (q.v) {
      const v = q.v, h = v.h || 0;
      q.p.set(v.x - Math.sin(h) * 0.74, 0.86 - SEAT, v.z - Math.cos(h) * 0.74, h, v.speed || v.v || 0);
    }
  }
  return { id: 'nguoi_that', update: step, people: P };
}
