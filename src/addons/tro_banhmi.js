// tro_banhmi.js — mission 1: the three loaves you can see. A basket behind the rider, a customer at the
// kerb in the middle of the block, and a loaf that goes from the basket into the customer's hand.
import { streetAt } from '../core/streets.js';
import { HINH01 } from './hinh_m01.js';

const CRUST = 0xd9973f, CUT = 0xf3d9a0, PAPER = 0xf4efe2, RED = 0xc8402f, CANE = 0xa8743a;

export function loaf(T, s) {
  const g = new T.Group(), mat = (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.75 });
  const body = new T.Mesh(new T.SphereGeometry(0.5, 14, 10), mat(CRUST)); body.scale.set(0.27, 0.24, 1); body.castShadow = true; g.add(body);
  for (const z of [-0.2, 0, 0.2]) { const c = new T.Mesh(new T.BoxGeometry(0.17, 0.02, 0.05), mat(CUT)); c.position.set(0, 0.112 - Math.abs(z) * 0.06, z); c.rotation.y = 0.6; g.add(c); }
  // dep01: newspaper sleeve over the back half only — the crusty tip must stay visible
  // (a full-length paper tube made the loaf read as a rocket in the playtest shots)
  const w = new T.Mesh(new T.CylinderGeometry(0.142, 0.126, 0.32, 12, 1, true), new T.MeshStandardMaterial({ map: HINH01.paperTex(T), roughness: 0.9 }));
  w.material.side = T.DoubleSide; w.rotation.x = Math.PI / 2; w.scale.set(1, 1, 0.86); w.position.z = -0.31; g.add(w);
  const r = new T.Mesh(new T.CylinderGeometry(0.146, 0.144, 0.045, 12, 1, true), mat(RED)); r.rotation.x = Math.PI / 2; r.position.z = -0.18; r.scale.set(1, 1, 0.86); g.add(r);
  g.scale.setScalar(s || 0.5);
  return g;
}

function basket(T) {
  // dep01: woven cane texture instead of flat brown boxes
  const g = new T.Group(), m = new T.MeshStandardMaterial({ color: CANE, roughness: 0.9, map: HINH01.weaveTex(T) });
  const add = (w, h, d, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); };
  add(0.62, 0.03, 0.44, 0, 0.015, 0);
  for (const y of [0.07, 0.15, 0.23]) { add(0.64, 0.045, 0.03, 0, y, 0.22); add(0.64, 0.045, 0.03, 0, y, -0.22); add(0.03, 0.045, 0.44, 0.31, y, 0); add(0.03, 0.045, 0.44, -0.31, y, 0); }
  for (const x of [-0.31, 0.31]) for (const z of [-0.22, 0.22]) add(0.04, 0.27, 0.04, x, 0.135, z);
  return g;
}

// from a crossing, the middle of the longest street that leaves it; s = the kerb the customer stands on
export function midBlock(city, p, side) {
  try {
    const R = city.roads, nr = R.nearest(p.x, p.z), n = typeof nr.node === 'number' ? nr.node : R.nodes.indexOf(nr.node);
    let best = null;
    for (const e of R.edges) {
      if (e.a !== n && e.b !== n) continue;
      const a = R.nodes[n], b = R.nodes[e.a === n ? e.b : e.a], l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l > 24 && (!best || l > best.l)) best = { a, b, l };
    }
    if (!best) return null;
    const { a, b, l } = best, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
    for (const k of [0.5, 0.4, 0.6, 0.35, 0.65]) for (const s of [side, -side]) for (const off of [3.9, 4.4, 5]) {
      const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, wx = x - uz * off * s, wz = z + ux * off * s;
      if ((city.waterAt && city.waterAt(wx, wz)) || (city.colliders.query(wx, wz, 0.7) || []).length) continue;
      const gy = city.groundY ? city.groundY(x, z) || 0 : 0;
      return { x: x - uz * 1.9 * s, z: z + ux * 1.9 * s, y: gy, who: { x: wx, z: wz }, street: streetAt(x, z)[0] || '' };
    }
  } catch (e) { /* no street data: the crossing itself */ }
  return null;
}

export function banhMi(ctx, addProp, left) {
  const T = ctx.THREE, box = basket(T), own = [], v3 = new T.Vector3();
  // dep01: 0.5 m loaves, not 0.62 — the old ones overhung the basket and swallowed the frame
  for (let i = 0; i < left; i++) { const l = loaf(T, 0.5); l.position.set((i - 1) * 0.155, 0.235, 0.02); l.rotation.x = -0.12; box.add(l); own.push(l); }
  addProp(box);
  // dep01: steam off the hot loaves (scales with heat) + crumb burst for the deep bite
  const steam = HINH01.basketSteam(T);
  steam.mesh.position.set(0, 0.34, 0);
  box.add(steam.mesh);
  const crumb = HINH01.crumbs(T);
  addProp(crumb.mesh, 0, 0);
  let fly = null;
  // the basket rides as a part of the bike; Minh on foot leaves it there
  const seat = () => {
    const ps = ctx.player.state, v = !ps.onFoot && ps.vehicle, b = v && v.group && v.group.children[0];
    if (!b || box.parent === b) return;
    const sl = v.seatLocal || { x: 0, y: 0.6, z: -0.12 };
    b.add(box); box.position.set(sl.x, sl.y + 0.04, sl.z - 0.44); box.rotation.set(0, 0, 0);
  };
  seat();
  return {
    box,
    // moves the basket with the bike, the loaf through the air and the bite;
    // heat01 (0..1) drives the steam; true once a loaf has just landed
    tick(h, heat01) {
      seat();
      steam.tick(h, heat01);
      crumb.tick(h);
      if (!fly) return false;
      fly.t += h;
      const p = fly.who.grp.position, a = fly.who.grp.rotation.y, u = Math.min(1, fly.t / 0.7), l = fly.l;
      const tx = p.x + Math.sin(a) * 0.36, tz = p.z + Math.cos(a) * 0.36, ty = p.y + 1.22;
      l.position.set(fly.x + (tx - fly.x) * u, fly.y + (ty - fly.y) * u + Math.sin(Math.PI * u) * 0.7, fly.z + (tz - fly.z) * u);
      // dep01: one gentle tumble instead of two full spins — a loaf that spins is unreadable in the air
      l.rotation.set(u < 1 ? Math.sin(Math.PI * u) * 0.55 : 0, a + Math.PI / 2, 0);
      if (u < 1) return false;
      if (!fly.done) {
        // dep01: the loaf lands in the customer's hand — deep bite: crumbs fly,
        // the loaf is chewed down a quarter with two quick chomps
        fly.done = true; fly.bt = 0;
        l.getWorldPosition(v3);
        crumb.spawn(v3.x - crumb.mesh.position.x, v3.y - crumb.mesh.position.y, v3.z - crumb.mesh.position.z);
        return true;
      }
      fly.bt += h;
      const chew = fly.bt < 0.5 ? Math.sin(fly.bt * 26) * 0.05 : 0;
      l.scale.setScalar(0.5 * (1 - 0.25 * Math.min(1, fly.bt * 3.5)) * (1 + chew));
      return false;
    },
    // hand one loaf over
    give(who) {
      const l = own.pop();
      if (!l || !who || !who.grp) return false;
      box.updateWorldMatrix(true, true); l.getWorldPosition(v3); box.remove(l); addProp(l);
      l.position.copy(v3); l.scale.setScalar(0.5);
      fly = { l, who, t: 0, x: v3.x, y: v3.y, z: v3.z, done: false };
      return true;
    },
  };
}
