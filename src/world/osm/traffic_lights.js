// traffic_lights.js — R02: traffic signals at real major junctions, ?map=osm only.
// Junctions come from streets.json via ctx.osmNames (same feed as street_signs.js);
// only junctions where BOTH roads are class <= 2 (major) get signals. Two signals
// per junction on diagonally opposite corners (the diagonal pair a real crossing
// uses), each a pole + mast arm reaching toward the junction centre + head with
// red/amber/green lenses facing back at the corner (you see the backs of the
// lights on your own corner, faces of the far ones — as in real junctions).
// Cheap by design: three InstancedMeshes (poles / arms / heads) = 3 draw calls;
// head assembly is one merged vertex-coloured geometry. Re-picked only when the
// player has moved (same throttle as the street signs). No night glow (static).

const RADIUS = 200;                              // metres
const MAJOR = 2;                                 // both road classes must be <= MAJOR
const POLE_H = 6.0, ARM_Y = 5.6, ARM_LEN = 4.2;
// carriageway half widths per class (build.mjs WIDTHS) + sidewalk offset (as signs)
const HALF_W = [5.5, 4.75, 4.25, 3.75, 2.75, 2.25, 2, 1.6];

export function create(ctx) {
  const city = ctx.city, THREE = ctx.THREE;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;
  const MAXJ = ctx.lowfx ? 8 : 16;               // junctions kept around the player
  const NS = MAXJ * 2;                           // two signals per junction

  // ---------- meshes ----------
  const steel = new THREE.MeshLambertMaterial({ color: 0x4a4f55 });
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, POLE_H, 6);
  poleGeo.translate(0, POLE_H / 2, 0);
  const armGeo = new THREE.BoxGeometry(ARM_LEN, 0.12, 0.12);
  armGeo.translate(ARM_LEN / 2, 0, 0);           // local +X runs out from the pole
  const poles = new THREE.InstancedMesh(poleGeo, steel, NS);
  const arms = new THREE.InstancedMesh(armGeo, steel, NS);
  // head: shell hanging below the arm tip + three lenses on the -X face (corner side)
  const VP = [], VN = [], VC = [];
  const col = new THREE.Color();
  function addBox(w, h, d, x, y, z, hex) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    col.setHex(hex);   // setHex already sRGB->linear (ColorManagement on); no double convert
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      VP.push(p[i], p[i + 1], p[i + 2]);
      VN.push(n[i], n[i + 1], n[i + 2]);
      VC.push(col.r, col.g, col.b);
    }
    g.dispose();
  }
  addBox(0.34, 1.5, 0.3, 0, -0.81, 0, 0x22262a);            // shell (top at arm level)
  addBox(0.08, 0.2, 0.2, -0.21, -0.36, 0, 0xd8261c);        // red
  addBox(0.08, 0.2, 0.2, -0.21, -0.81, 0, 0xe8b21e);        // amber
  addBox(0.08, 0.2, 0.2, -0.21, -1.26, 0, 0x2fae4e);        // green
  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute('position', new THREE.Float32BufferAttribute(VP, 3));
  headGeo.setAttribute('normal', new THREE.Float32BufferAttribute(VN, 3));
  headGeo.setAttribute('color', new THREE.Float32BufferAttribute(VC, 3));
  const heads = new THREE.InstancedMesh(headGeo,
    new THREE.MeshLambertMaterial({ vertexColors: true }), NS);
  poles.count = arms.count = heads.count = 0;
  for (const m of [poles, arms, heads]) { m.frustumCulled = false; m.castShadow = false; }
  poles.name = 'osm-tl-poles'; arms.name = 'osm-tl-arms'; heads.name = 'osm-tl-heads';
  const group = new THREE.Group(); group.name = 'osm-traffic-lights';
  group.add(poles, arms, heads);
  ctx.scene.add(group);

  // ---------- junction index (stride 8, same feed/decode as street_signs.js) ----------
  let J = null;
  const JG = 100, jgrid = new Map();
  const jk = (i, j) => (i + 2048) * 4096 + (j + 2048);
  function ingest(d) {
    const n = d.junc.length;
    J = new Float32Array(n * 8);
    d.junc.forEach((q, k) => {
      const o = k * 8;
      J[o] = q[0] / 2; J[o + 1] = q[1] / 2;
      J[o + 2] = q[2]; J[o + 3] = q[3] * Math.PI / 180; J[o + 4] = q[4];
      J[o + 5] = q[5]; J[o + 6] = q[6] * Math.PI / 180; J[o + 7] = q[7];
      const key = jk(Math.floor(J[o] / JG), Math.floor(J[o + 1] / JG));
      let L = jgrid.get(key); if (!L) jgrid.set(key, L = []); L.push(k);
    });
  }

  // ---------- (re)placement ----------
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(),
    S1 = new THREE.Vector3(1, 1, 1);
  const UP = new THREE.Vector3(0, 1, 0);
  const pick = new Int32Array(256), pickD = new Float32Array(256);
  const lightX = new Float32Array(NS), lightZ = new Float32Array(NS);
  let lastX = 1e9, lastZ = 1e9;
  function rebuild(px, pz) {
    // nearest major junctions within RADIUS (insertion sort into a small buffer)
    let n = 0;
    const i0 = Math.floor((px - RADIUS) / JG), i1 = Math.floor((px + RADIUS) / JG);
    const j0 = Math.floor((pz - RADIUS) / JG), j1 = Math.floor((pz + RADIUS) / JG);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const L = jgrid.get(jk(i, j));
      if (!L) continue;
      for (const k of L) {
        const o = k * 8;
        if (J[o + 4] > MAJOR || J[o + 7] > MAJOR) continue;   // major x major only
        const d = Math.hypot(J[o] - px, J[o + 1] - pz);
        if (d > RADIUS) continue;
        let q = Math.min(n, MAXJ);
        if (q === MAXJ && d >= pickD[MAXJ - 1]) continue;
        if (q === MAXJ) q = MAXJ - 1;
        while (q > 0 && pickD[q - 1] > d) { pick[q] = pick[q - 1]; pickD[q] = pickD[q - 1]; q--; }
        pick[q] = k; pickD[q] = d;
        if (n < MAXJ) n++;
      }
    }
    let np = 0;
    for (let q = 0; q < n && np < NS; q++) {
      const o = pick[q] * 8;
      const x = J[o], z = J[o + 1];
      const aA = J[o + 3], aB = J[o + 6];
      const offA = HALF_W[J[o + 4] | 0] + 1.6, offB = HALF_W[J[o + 7] | 0] + 1.6;
      for (let side = 0; side < 2 && np < NS; side++) {
        // corner between +dirA/+dirB (side 0) and its diagonal opposite (side 1)
        const s = side ? -1 : 1;
        const cx = x + s * (Math.cos(aA) * offB + Math.cos(aB) * offA);
        const cz = z + s * (Math.sin(aA) * offB + Math.sin(aB) * offA);
        // forked ways can resolve two junctions to the same kerb: one signal only
        let near = false;
        for (let t = 0; t < np; t++)
          if (Math.abs(lightX[t] - cx) < 8 && Math.abs(lightZ[t] - cz) < 8) { near = true; break; }
        if (near) continue;
        const aC = Math.atan2(z - cz, x - cx);          // corner -> junction centre
        Q.setFromAxisAngle(UP, -aC);                    // local +X points at centre
        lightX[np] = cx; lightZ[np] = cz;
        P.set(cx, 0, cz); M.makeTranslation(P.x, P.y, P.z);
        poles.setMatrixAt(np, M);
        P.set(cx, ARM_Y, cz); M.compose(P, Q, S1);
        arms.setMatrixAt(np, M);
        P.set(cx + Math.cos(aC) * ARM_LEN, ARM_Y - 0.06, cz + Math.sin(aC) * ARM_LEN);
        M.compose(P, Q, S1);
        heads.setMatrixAt(np, M);
        np++;
      }
    }
    poles.count = arms.count = heads.count = np;
    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
  }

  let acc = 0;
  const api = { group, count: () => poles.count };
  ctx.osmTraffic = api;
  return {
    id: 'osmtl',
    update(h) {
      acc += h;
      if (acc < 0.5) return;
      acc = 0;
      if (!J) { if (ctx.osmNames && ctx.osmNames.ready) ingest(ctx.osmNames.data); else return; }
      const ps = ctx.player && ctx.player.state;
      if (!ps) return;
      if (Math.hypot(ps.x - lastX, ps.z - lastZ) < 25) return;
      lastX = ps.x; lastZ = ps.z;
      rebuild(ps.x, ps.z);
    },
  };
}