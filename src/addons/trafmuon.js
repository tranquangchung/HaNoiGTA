// trafmuon.js — task-4 (VIEC code107 #4): GLB skins for road traffic.
// Builds near/far InstancedMesh sets for the car subtypes and buses tagged by
// 25_traffic.js (cars[i].sub) and hands them over via traffic.useMuon(). Any
// set that fails to load is dropped: those vehicles keep their procedural
// meshes, so a missing file or offline fetch changes nothing but the look.
import { createMuon } from './muon_xe.js';

const CAP = 64;                    // >= N_CAR (60) / N_BUS (8), covers lowfx too
// [glb name, traffic sub key, geometry rotY, tinted material, far glb override]
const WANTS = [
  ['car_vf', 'vf', 0, 'Material.001', 'car_vf_far3'],   // 4th = body material, tinted per car; 5th = 152-tri far LOD (code145)
  ['mail', 'mail', 0],
];

export function create(ctx) {
  const t = ctx.traffic;
  if (!t || !t.useMuon) return {};
  const muon = createMuon(ctx);
  const car = {};
  let bus = null;
  let pending = WANTS.length + 1;
  const install = () => {
    if (--pending > 0) return;
    t.useMuon({ car, bus });
    for (const k in car) {
      car[k][0].group.name = 'muon_' + k; car[k][1].group.name = 'muonf_' + k;
      ctx.scene.add(car[k][0].group); ctx.scene.add(car[k][1].group);
    }
    if (bus) {
      bus[0].group.name = 'muon_bus'; bus[1].group.name = 'muonf_bus';
      ctx.scene.add(bus[0].group); ctx.scene.add(bus[1].group);
    }
  };
  const pair = (name, opts, far) => Promise.all([muon.inst(name, CAP, opts), muon.inst(far || name + '_far', CAP, opts)]);
  for (const [name, key, rotY, tint, far] of WANTS) {
    const opts = { rotY, tint };
    pair(name, opts, far).then(([a, b]) => { if (a && b) car[key] = [a, b]; install(); }).catch(install);
  }
  pair('bus', {}).then(([a, b]) => { if (a && b) bus = [a, b]; install(); }).catch(install);
  return {};
}