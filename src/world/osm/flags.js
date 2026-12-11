// flags.js — Old Quarter street dressing on tube-house fronts.
//   (1) Vietnamese national flag: red 1.2x0.8 m rectangle with a flat yellow
//       5-point star (real Shape geometry), flag+star merged into ONE
//       vertex-coloured geometry (~10 tris) on a short pole sticking out
//       ~45 deg from the wall at 2nd-floor height, ~35% of segments.
//   (2) yellow/red hanging fabric lanterns (small cylinders + dark cord), ~20%:
//       each hangs from a short 45-deg wall arm so nothing floats.
//   (3) street-crossing lantern strings, ~10%: catenary of 8 small red spheres
//       at 5 m height, anchored on the OPPOSING facade (like shopfront
//       planWires); dropped when no opposing front lies 3.5-14 m away.
//   Nothing pokes above its own roof line (lanterns clamp, strings need 2+ floors).
//
// API: buildFlags(THREE, segs, seed) -> THREE.Group
//   segs: [{ ax, az, bx, bz, floors, nx, nz }] street-facing fronts;
//   (nx, nz) = outward normal toward the street (normalised here).
//   Ground floor 3.2 m, then 3.3 m per floor. Deterministic (mulberry32),
//   no textures, <= 5 InstancedMesh draws. NOT wired anywhere yet.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/00_const.js';

const G1 = 3.2, GF = 3.3; // ground floor, then per-floor height (m)
const C = {
  flagRed: 0xda251d, starYel: 0xffde00, pole: 0x5a5f66,
  lantYel: 0xf5c242, lantRed: 0xd8452f, cord: 0x3a3a3a, redLant: 0xe03127,
};

let T = null;

// ---------- geometry helpers ----------

// constant vertex colour on a geometry (so merged parts keep their colours)
function paint(geo, hex) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new T.Color(hex);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new T.BufferAttribute(arr, 3));
  return geo;
}

// flat 5-point star in the XY plane, one point up
function starGeo(R) {
  const s = new T.Shape();
  const r = R * 0.42; // pentagram inner radius
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 5;
    const rad = k % 2 === 0 ? R : r;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (k === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  return new T.ShapeGeometry(s, 1);
}

// canonical frame: pole along +X (45 deg up in the world), +Y the in-plane
// normal, so world "down" is (-1,-1)/sqrt2. The cloth is tied to the outer end of
// the pole and drapes straight down with two soft folds; star on both faces.
function flagGeo() {
  const K = Math.SQRT1_2, HOIST = 0.8, FLY = 1.2, NS = 2, NF = 6;
  const at = (s, f) => { // s 0..1 along the pole, f 0..1 down the cloth
    const x = 0.5 + s * HOIST - K * f * FLY, y = -K * f * FLY;
    return [x, y, f * (0.07 * Math.sin(s * 6.5 + f * 2) + 0.03 * Math.sin(f * 7))];
  };
  const pos = [], idx = [];
  for (let f = 0; f <= NF; f++) for (let k = 0; k <= NS; k++) pos.push(...at(k / NS, f / NF));
  for (let f = 0; f < NF; f++) for (let k = 0; k < NS; k++) {
    const a = f * (NS + 1) + k, b = a + NS + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const cloth = new T.BufferGeometry();
  cloth.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  cloth.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  cloth.setIndex(idx);
  cloth.computeVertexNormals();
  paint(cloth, C.flagRed);
  const parts = [cloth];
  const [cx, cy, cz] = at(0.5, 0.5);
  for (const z of [0.07, -0.07]) {
    const star = starGeo(0.22);
    star.translate(cx, cy, cz + z);
    paint(star, C.starYel);
    parts.push(star);
  }
  return mergeGeometries(parts, false);
}

function poleGeo() {
  const g = new T.CylinderGeometry(0.022, 0.03, 1.35, 6, 1, true);
  g.rotateZ(-Math.PI / 2); // along +X, base at the origin
  g.translate(0.675, 0, 0);
  return g;
}

// hanging fabric lantern: white body (tinted per instance) + dark cord above
function lantGeo() {
  const body = new T.CylinderGeometry(0.11, 0.11, 0.2, 8, 1, false);
  paint(body, 0xffffff);
  const cord = new T.CylinderGeometry(0.012, 0.012, 0.26, 4);
  cord.translate(0, 0.23, 0);
  paint(cord, C.cord);
  return mergeGeometries([body, cord], false);
}

// short 45-deg wall arm a lantern hangs from (same basis as the flag pole)
function armGeo() {
  const g = new T.CylinderGeometry(0.016, 0.022, 0.5, 5, 1, true);
  g.rotateZ(-Math.PI / 2); // along +X, base at the origin
  g.translate(0.25, 0, 0);
  return g;
}

// instance-aware bounds so far-from-origin streets survive frustum culling
function fit(im) {
  if (im.computeBoundingSphere) im.computeBoundingSphere();
  else im.frustumCulled = false;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
}

// ---------- main ----------

export function buildFlags(THREE, segs, seed) {
  T = THREE;
  const group = new T.Group();
  group.name = 'osm-flags';
  if (!Array.isArray(segs) || !segs.length) return group;
  const rng = mulberry32((seed | 0) || 20261210);
  const dummy = new T.Object3D();
  const yA = new T.Vector3(), zA = new T.Vector3(), m4 = new T.Matrix4();
  const d = new T.Vector3();
  const col = new T.Color();

  const mFlag = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x5a1410 }); // cloth glows a little: reads red, not maroon, in shade
  const mPole = new T.MeshLambertMaterial({ color: C.pole });
  const mLant = new T.MeshLambertMaterial({ vertexColors: true });
  const mRed = new T.MeshLambertMaterial({ color: C.redLant });

  const fGeo = flagGeo(), pGeo = poleGeo(), lGeo = lantGeo(), aGeo = armGeo();
  const sGeo = new T.IcosahedronGeometry(0.085, 0); // 20 tris, lantern-ish

  // one deterministic pass: roll flags / lanterns / string per segment.
  // Everything hangs from something visible and stays under its own roof line.
  const flags = [], lants = [], beads = [];
  const fronts = [];
  for (const s of segs) {
    let nx = s.nx || 0, nz = s.nz || 0;
    const nl = Math.hypot(nx, nz);
    if (!nl) continue;
    fronts.push({ s, nx: nx / nl, nz: nz / nl, fl: (s.floors | 0) || 1 });
  }
  for (const f of fronts) {
    const s = f.s, nx = f.nx, nz = f.nz, fl = f.fl;
    const roofY = G1 + (fl - 1) * GF; // top of this front's wall
    const t = 0.15 + rng() * 0.7; // point along the front
    const px = s.ax + (s.bx - s.ax) * t;
    const pz = s.az + (s.bz - s.az) * t;
    if (rng() < 0.35 && fl >= 2) {
      // pole tip reaches y+0.96 = 5.16 m, under the 6.5 m two-floor roof line
      flags.push({ px, pz, nx, nz, y: G1 + 1.0 });
    }
    if (rng() < 0.20) {
      const y = Math.min(2.6 + rng() * 1.3, roofY - 0.9); // hangs from a wall arm
      lants.push({ px, pz, nx, nz, y, hex: rng() < 0.5 ? C.lantYel : C.lantRed });
    }
    if (rng() < 0.10 && fl >= 2) {
      // string lights: find an opposing facade to anchor the far end, else drop
      let best = null;
      for (const o of fronts) {
        if (o === f || o.fl < 2 || o.nx * nx + o.nz * nz > -0.7) continue;
        const L2 = (o.s.bx - o.s.ax) * (o.s.bx - o.s.ax) + (o.s.bz - o.s.az) * (o.s.bz - o.s.az);
        let v = L2 > 0.01
          ? ((px - o.s.ax) * (o.s.bx - o.s.ax) + (pz - o.s.az) * (o.s.bz - o.s.az)) / L2 : 0;
        v = Math.max(-0.15, Math.min(1.15, v));
        const qx = o.s.ax + (o.s.bx - o.s.ax) * v, qz = o.s.az + (o.s.bz - o.s.az) * v;
        const d = Math.hypot(qx - px, qz - pz);
        if (d >= 3.5 && d <= 14 && (!best || d < best.d)) best = { qx, qz, d };
      }
      if (best) {
        const ax = px + nx * 0.1, az = pz + nz * 0.1; // near end, just off the wall
        const sag = Math.min(1.0, best.d * 0.12);
        for (let k = 0; k < 8; k++) {
          const w = k / 7;
          beads.push({
            x: ax + (best.qx - ax) * w, z: az + (best.qz - az) * w,
            y: 5 - 4 * sag * w * (1 - w), // parabola, sag scales with the span
          });
        }
      }
    }
  }

  if (flags.length) {
    const fim = new T.InstancedMesh(fGeo, mFlag, flags.length);
    const pim = new T.InstancedMesh(pGeo, mPole, flags.length);
    flags.forEach((f, i) => {
      d.set(f.nx * 0.7071, 0.7071, f.nz * 0.7071); // pole out at ~45 deg up
      dummy.position.set(f.px + f.nx * 0.05, f.y, f.pz + f.nz * 0.05);
      // vertical plane through the pole: X along it, Y up-and-back toward the wall
      yA.set(-f.nx * 0.7071, 0.7071, -f.nz * 0.7071);
      dummy.quaternion.setFromRotationMatrix(m4.makeBasis(d, yA, zA.crossVectors(d, yA)));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fim.setMatrixAt(i, dummy.matrix);
      pim.setMatrixAt(i, dummy.matrix);
    });
    fit(fim); fit(pim);
    group.add(fim, pim);
  }
  if (lants.length) {
    const im = new T.InstancedMesh(lGeo, mLant, lants.length);
    const aim = new T.InstancedMesh(aGeo, mPole, lants.length); // the visible wall arm
    lants.forEach((l, i) => {
      d.set(l.nx * 0.7071, 0.7071, l.nz * 0.7071); // arm out at ~45 deg up
      dummy.position.set(l.px + l.nx * 0.03, l.y + 0.02, l.pz + l.nz * 0.03);
      yA.set(-l.nx * 0.7071, 0.7071, -l.nz * 0.7071);
      dummy.quaternion.setFromRotationMatrix(m4.makeBasis(d, yA, zA.crossVectors(d, yA)));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      aim.setMatrixAt(i, dummy.matrix);
      // body hangs from the arm tip: cord top (body centre + 0.36) meets the tip
      dummy.position.set(l.px + l.nx * 0.384, l.y + 0.014, l.pz + l.nz * 0.384);
      dummy.quaternion.identity();
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, col.setHex(l.hex));
    });
    fit(im); fit(aim);
    group.add(im, aim);
  }
  if (beads.length) {
    const im = new T.InstancedMesh(sGeo, mRed, beads.length);
    beads.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.quaternion.identity();
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    fit(im);
    group.add(im);
  }
  return group;
}