// src/addons/lang_battrang.js — Làng gốm Bát Tràng (VIEC battrang #1): the pottery
// village that is ALWAYS in the world, east of the road at x=1420 across the river
// from the Old Quarter. Nothing is built until the player comes within 250 m, then
// it assembles in <=8 ms chunks over following frames; beyond 250 m the whole group
// is hidden (0 draws) and its colliders are pulled. Layout from tools/studio/lang_probe.py:
// dry empty strip x 1428..1468, z -150..-96, road node (1420,-160), depot (1427,-96).
// Local frame: origin at the gate (OX,OZ); +x = east (lat), +z = south (into village).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCast } from './story_cast.js';
import { getLib } from '../world/35_chars.js';
import { KIT } from '../core/00_const.js';
import { createMuon } from './muon_xe.js';

const OX = 1434, OZ = -148;            // world position of the village gate
export const GATE = { x: OX, z: OZ };  // shared with story_ch8 m39 (Trai phố về làng)
const VIS_R = 250;                     // beyond this: hidden, 0 draws, no colliders
const CX = 1448, CZ = -120;            // village centre for the distance test

// ---------- small helpers ----------
const rnd = (a, b) => a + Math.random() * (b - a);
function tex(T, w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
  return t;
}
// multiply a geometry's UVs so a 2 m tile repeats over its size (merged meshes share
// one material, so tiling has to live in the UVs, not in texture.repeat)
function tile(g, su, sv) {
  const uv = g.attributes.uv;
  if (!uv) return g;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}
function put(arr, geo, x, y, z, ry, su, sv) {
  const g = geo.clone();
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  if (su) tile(g, su, sv === undefined ? su : sv);
  arr.push(g);
  return g;
}
const B = (T, w, h, d) => new T.BoxGeometry(w, h, d);

// ---------- shared textures, built once per page load ----------
let TX = null;
function textures(T) {
  if (TX) return TX;
  const wrap = (t) => { t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const brick = wrap(tex(T, 256, 256, (g, w, h) => {
    g.fillStyle = '#c9b6a0'; g.fillRect(0, 0, w, h);            // mortar
    for (let y = 0; y < h; y += 16) {
      const off = (y / 16) % 2 ? 16 : 0;
      for (let x = -32; x < w; x += 32) {
        const r = rnd(-18, 18);
        g.fillStyle = 'rgb(' + (150 + r) + ',' + (84 + r * 0.6) + ',' + (62 + r * 0.4) + ')';
        g.fillRect(x + off + 1, y + 1, 30, 14);
      }
    }
    for (let i = 0; i < 260; i++) {                              // age speckles
      g.fillStyle = 'rgba(60,40,30,' + rnd(0.03, 0.12) + ')';
      g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 4), rnd(1, 3));
    }
  }));
  const pave = wrap(tex(T, 256, 256, (g, w, h) => {              // grey-red brick paving
    g.fillStyle = '#8d7a68'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) {
      const r = rnd(-14, 14);
      g.fillStyle = 'rgb(' + (146 + r) + ',' + (122 + r) + ',' + (104 + r) + ')';
      g.fillRect(x + 1, y + 1, 30, 30);
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = 'rgba(50,40,30,' + rnd(0.03, 0.1) + ')';
      g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 2));
    }
  }));
  const roof = wrap(tex(T, 256, 256, (g, w, h) => {              // warm grey tile rows (DEP: no dark objects)
    g.fillStyle = '#57503f'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 21) {
      for (let x = 0; x < w; x += 16) {
        const r = rnd(-10, 12);
        g.fillStyle = 'rgb(' + (118 + r) + ',' + (106 + r) + ',' + (88 + r) + ')';
        g.beginPath(); g.arc(x + 8, y + 21, 8, Math.PI, 0); g.fill();
        g.fillStyle = 'rgba(52,44,34,0.5)';
        g.fillRect(x + 6, y + 12, 4, 9);
      }
      g.fillStyle = 'rgba(46,40,32,0.45)'; g.fillRect(0, y + 19, w, 2);
    }
  }));
  const wood = wrap(tex(T, 128, 128, (g, w, h) => {
    g.fillStyle = '#7a5a38'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = 'rgba(' + (90 + rnd(-30, 30)) + ',' + (64 + rnd(-20, 20)) + ',40,0.5)';
      g.lineWidth = rnd(0.5, 2);
      const x = rnd(0, w);
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(-6, 6), h / 3, x + rnd(-6, 6), 2 * h / 3, x + rnd(-4, 4), h); g.stroke();
    }
  }));
  const paper = wrap(tex(T, 256, 256, (g, w, h) => {             // plaster wall with charcoal-briquette ads
    g.fillStyle = '#d9cfba'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = 'rgba(120,105,80,' + rnd(0.03, 0.1) + ')';
      g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 5), rnd(1, 4));
    }
    for (let y = 8; y < h - 30; y += 46) for (let x = 8; x < w - 30; x += 40) {  // black ad sheets
      g.fillStyle = '#191614'; g.fillRect(x, y, 34, 40);
      g.strokeStyle = 'rgba(210,200,180,0.5)'; g.lineWidth = 1;   // faded print marks, no readable words
      for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x + 4, y + 6 + k * 7); g.lineTo(x + 30 - rnd(0, 8), y + 6 + k * 7); g.stroke(); }
      g.fillStyle = 'rgba(190,60,40,0.65)'; g.fillRect(x + 4, y + 3, 10, 4);
    }
  }));
  const clay = wrap(tex(T, 128, 128, (g, w, h) => {              // unfired terracotta, throwing rings
    g.fillStyle = '#b07048'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 7) {
      g.strokeStyle = 'rgba(120,70,40,' + rnd(0.15, 0.35) + ')';
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + rnd(-1, 1)); g.stroke();
    }
  }));
  const yard = wrap(tex(T, 256, 256, (g, w, h) => {              // warm packed earth: dung flecks, straw, pebbles
    g.fillStyle = '#b98852'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = ['rgba(150,96,50,0.45)', 'rgba(210,160,96,0.4)', 'rgba(110,72,40,0.35)'][i % 3];
      g.fillRect(rnd(0, w), rnd(0, h), rnd(2, 5), rnd(1, 3));
    }
    for (let i = 0; i < 90; i++) {                                  // straw bits
      g.strokeStyle = 'rgba(232,196,110,0.7)'; g.lineWidth = 1;
      const x = rnd(0, w), y = rnd(0, h), a = rnd(0, 3);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke();
    }
    for (let i = 0; i < 40; i++) {                                  // pebbles
      g.fillStyle = 'rgba(96,84,70,0.7)'; g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(1.5, 3), rnd(1, 2.2), 0, 0, 7); g.fill();
    }
  }));
  const lam = wrap(tex(T, 128, 128, (g, w, h) => {               // men lam: indigo glaze with brush swirls
    g.fillStyle = '#20386e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = 'rgba(' + (120 + rnd(-30, 40)) + ',' + (150 + rnd(-20, 40)) + ',' + (210 + rnd(-30, 30)) + ',' + rnd(0.1, 0.3) + ')';
      g.lineWidth = rnd(1, 3.5);
      g.beginPath();
      g.arc(rnd(0, w), rnd(0, h), rnd(6, 26), rnd(0, 3), rnd(3, 6));
      g.stroke();
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(230,240,255,' + rnd(0.04, 0.14) + ')';
      g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), rnd(1, 2));
    }
  }));
  const leaf = wrap(tex(T, 128, 128, (g, w, h) => {
    g.fillStyle = '#4d7c39'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const r = rnd(-26, 26);
      g.fillStyle = 'rgb(' + (62 + r) + ',' + (118 + r) + ',' + (52 + r * 0.6) + ')';
      g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(1.5, 4.5), 0, 7); g.fill();
    }
  }));
  const water = wrap(tex(T, 128, 128, (g, w, h) => {
    g.fillStyle = '#3d6a72'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = 'rgba(190,220,225,' + rnd(0.06, 0.2) + ')';
      g.lineWidth = rnd(0.6, 1.6);
      g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(6, 22), rnd(1.5, 4), 0, 0, 7); g.stroke();
    }
  }));
  const smoke = tex(T, 64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(210,205,198,0.75)');
    gr.addColorStop(0.6, 'rgba(200,196,190,0.28)');
    gr.addColorStop(1, 'rgba(200,196,190,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const blob = tex(T, 64, 64, (g, w, h) => {                     // cheap round shadow
    const gr = g.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(20,16,10,0.4)');
    gr.addColorStop(0.7, 'rgba(20,16,10,0.16)');
    gr.addColorStop(1, 'rgba(20,16,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const sign = tex(T, 512, 128, (g, w, h) => {
    g.fillStyle = '#5e4026'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2e1f10'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#f0e2c0';
    g.font = '700 52px Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('LÀNG GỐM BÁT TRÀNG', w / 2, h / 2 + 2, w - 48);
  });
  TX = { brick, pave, roof, wood, paper, clay, yard, lam, leaf, water, smoke, blob, sign };
  return TX;
}
// ---------- props: every builder pushes merged geometry into buckets ----------
// buckets -> one mesh each, so the whole village is ~18 draws + people.
function potG(T, r, h, seg) {                    // unfired pot / jar lathe profile
  const pts = [];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push(new T.Vector2(Math.max(0.02, r * (0.45 + 0.75 * Math.sin(u * 2.6))), u * h));
  }
  pts[0].x = r * 0.5; pts[n].x = r * 0.62;
  return new T.LatheGeometry(pts, seg || 9);
}
function roofGable(bk, T, x, z, w, d, wh, ry) {  // two slabs + ridge, along local x
  const rh = Math.min(1.8, Math.max(1.1, d * 0.3));
  const slab = B(T, w + 0.9, 0.14, d / 2 + 0.55);
  for (const s of [-1, 1]) {
    const g = slab.clone();
    g.rotateX(s * 0.52);
    g.translate(x, wh + rh * 0.5, z + s * d * 0.26);
    if (ry) { g.rotateY(ry); }
    tile(g, (w + 0.9) / 2.4, (d / 2 + 0.55) / 1.6);
    bk.push(g);
  }
  const rg = B(T, w + 1.0, 0.2, 0.3);
  rg.translate(x, wh + rh * 0.94, z);
  bk.push(rg);
}
function house(bk, T, x, z, w, d, wh, doorSide) {
  const wall = B(T, w, wh, d);
  wall.translate(x, wh / 2, z);
  tile(wall, w / 2.6, wh / 2.6);
  bk.brick.push(wall);
  roofGable(bk.roof, T, x, z, w, d, wh, 0);
  // door + two shutter windows on the facing side
  const fx = doorSide;                            // -1 door faces west (-x), +1 east
  const dx = x + fx * (w / 2 + 0.03);
  const door = B(T, 0.1, 2.0, 1.0);
  door.translate(dx, 1.0, z);
  bk.wood.push(door);
  for (const s of [-1, 1]) {
    const win = B(T, 0.08, 0.85, 0.85);
    win.translate(dx, 1.9, z + s * (d / 2 - 1.1));
    bk.wood.push(win);
    const bars = B(T, 0.1, 0.08, 0.85);
    bars.translate(dx + fx * 0.03, 1.9, z + s * (d / 2 - 1.1));
    bk.wood.push(bars);
  }
  // flower pots + shrubs by the door
  for (const s of [-1, 1]) {
    const pz = z + s * 1.2;
    const fp = potG(T, 0.16, 0.22, 7);
    fp.translate(dx + fx * 0.35, 0, pz);
    bk.clay.push(fp);
    const bush = new T.IcosahedronGeometry(0.26, 0);
    bush.translate(dx + fx * 0.35, 0.34, pz);
    bk.leaf.push(bush);
  }
}
function rack(bk, T, x, z) {                      // wooden drying rack, 3 shelves of greenware
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = B(T, 0.12, 1.7, 0.12);
    p.translate(x + sx * 1.4, 0.85, z + sz * 0.32);
    bk.wood.push(p);
  }
  for (let lv = 0; lv < 3; lv++) {
    const y = 0.45 + lv * 0.5;
    const pl = B(T, 3.0, 0.07, 0.72);
    pl.translate(x, y, z);
    bk.wood.push(pl);
    for (let i = 0; i < 5; i++) {
      const r = rnd(0.12, 0.19), h = rnd(0.18, 0.34);
      const pg = potG(T, r, h, 7);
      pg.translate(x - 1.15 + i * 0.57, y + 0.04, z + rnd(-0.12, 0.12));
      bk.clay.push(pg);
    }
  }
}
function shelf(bk, T, x, z, ry) {                 // retail shelf: indigo jars, bowls, plates
  const cs = Math.cos(ry || 0), sn = Math.sin(ry || 0);
  const at = (lx, ly, lz) => [x + lx * cs + lz * sn, ly, z - lx * sn + lz * cs];
  for (const sx of [-1, 1]) {
    const p = B(T, 0.1, 1.9, 0.55);
    const [px, py, pz] = at(sx * 1.15, 0.95, 0);
    p.translate(px, py, pz); p.rotateY(ry || 0);
    bk.wood.push(p);
  }
  for (let lv = 0; lv < 3; lv++) {
    const y = 0.5 + lv * 0.6;
    const pl = B(T, 2.4, 0.06, 0.55);
    const [px, , pz] = at(0, y, 0);
    pl.translate(px, y, pz); pl.rotateY(ry || 0);
    bk.wood.push(pl);
    for (let i = 0; i < 5; i++) {
      const lx = -0.95 + i * 0.48;
      let g;
      if (lv === 0) g = potG(T, 0.19, 0.42, 8);            // chum vại
      else if (lv === 1) g = potG(T, 0.1, 0.11, 8);        // bát
      else g = new T.CylinderGeometry(0.15, 0.13, 0.035, 9); // đĩa
      const [gx, , gz] = at(lx, 0, rnd(-0.08, 0.08));
      g.translate(gx, y + 0.04 + (lv === 2 ? 0.05 * (i % 2) : 0), gz);
      bk.lam.push(g);
    }
  }
}
function kiln(bk, T, x, z) {                      // lò bầu: gourd kiln, sooty brick
  const pts = [];
  const prof = [[0.02, 0], [1.0, 0.05], [1.42, 0.6], [1.5, 1.3], [1.3, 2.2], [0.88, 3.0], [0.6, 3.5], [0.54, 4.1], [0.66, 4.45], [0.5, 4.5]];
  for (const [r, y] of prof) pts.push(new T.Vector2(r, y));
  const g = new T.LatheGeometry(pts, 11);
  g.translate(x, 0, z);
  tile(g, 3, 3);
  bk.brick.push(g);
  const mouth = B(T, 0.75, 0.65, 0.3);           // fire mouth, south face
  mouth.translate(x, 0.5, z + 1.32);
  bk.wood.push(mouth);
}
function cart(bk, T, x, z, ry) {                  // xe thồ gốm: two-wheel hand cart loaded with pots
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const at = (lx, ly, lz) => [x + lx * cs + lz * sn, ly, z - lx * sn + lz * cs];
  const bed = B(T, 1.7, 0.09, 1.05);
  const [bx, by, bz] = at(0, 0.62, 0);
  bed.translate(bx, by, bz); bed.rotateY(ry);
  bk.wood.push(bed);
  for (const s of [-1, 1]) {
    const wg = new T.CylinderGeometry(0.42, 0.42, 0.07, 12);
    wg.rotateZ(Math.PI / 2);
    const [wx, , wz] = at(0, 0.42, s * 0.58);
    wg.translate(wx, 0.42, wz); wg.rotateY(ry);
    bk.wood.push(wg);
    const h = B(T, 1.1, 0.07, 0.07);             // shafts
    const [hx, , hz] = at(-1.2, 0.55, s * 0.4);
    h.translate(hx, 0.55, hz); h.rotateY(ry);
    bk.wood.push(h);
  }
  for (let i = 0; i < 3; i++) {                  // load: indigo jars + one greenware pot
    const g = i === 2 ? potG(T, 0.15, 0.24, 8) : potG(T, 0.2, 0.4, 8);
    const [gx, , gz] = at(-0.45 + i * 0.45, 0, rnd(-0.15, 0.15));
    g.translate(gx, 0.67, gz);
    (i === 2 ? bk.clay : bk.lam).push(g);
  }
}
function banyan(bk, T, x, z) {                    // cây đa: trunk, aerial roots, wide canopy
  const tr = new T.CylinderGeometry(0.42, 0.62, 3.4, 9);
  tr.translate(x, 1.7, z);
  tile(tr, 2, 3);
  bk.bark.push(tr);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.4, r = rnd(0.9, 1.7);
    const rt = new T.CylinderGeometry(0.07, 0.12, rnd(1.8, 2.9), 5);
    rt.translate(x + Math.cos(a) * r, 1.2, z + Math.sin(a) * r);
    bk.bark.push(rt);
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + rnd(-0.3, 0.3);
    const bl = new T.IcosahedronGeometry(rnd(1.5, 2.3), 1);
    bl.translate(x + Math.cos(a) * rnd(1.2, 2.8), rnd(3.9, 5.2), z + Math.sin(a) * rnd(1.2, 2.6));
    bk.leaf.push(bl);
  }
}
function hedge(bk, T, x, z, w, d) {
  const g = B(T, w, 1.0, d);
  g.translate(x, 0.5, z);
  tile(g, Math.max(w, d) / 1.4, 0.8);
  bk.leaf.push(g);
}
// ---------- the village itself ----------
const HOUSES = [                                  // kho-model footprints: x, z, w, d
  [13, 12, 7.9, 10.9], [-12, 20, 7.9, 10.9],      // nha_que (barn + coop), facades to the lane
];
// VIEC: nhà ống / nhà sàn tự dựng bằng house() gạch mái ngói, 7x8 m, cửa quay ra ngõ
// (nha_ong1/nha_ong3/nha_san trong kho có mặt sau trơn màu trắng -> bỏ hẳn)
const VILLAS = [                                  // [x, z, doorSide] -1 cửa hướng tây, +1 hướng đông
  [12, 26, -1], [12, 40, -1], [-9, 36, 1], [10, 58, -1],
  // [12,26] = nhà Thắm: cuối ngõ gạch nhìn từ sân ném dép (bài 32 cho cô đứng
  // trước cửa tây ~local (8,27)); [10,58] = nhà gác cuối ngõ phía kho gốm
];
const RACKS = [[18, 34], [23, 40], [17, 48], [27, 30]];
const THUNG = [[10.5, 19, 0], [10.5, 33.5, 0.4], [21, 46, -1.2], [6, 50, 0.2]];
const KILNS = [[22, 10], [26, 18], [9, -4.5]];     // 3rd kiln watches the gate yard
const CARTS = [[4.8, 22, 0.3], [15, 50, 1.2]];
// VIEC ch8m39 gate-yard dressing, all at lat < 0 (behind the flight lane, never
// between cam and person/dodge/slipper): jars west, hero jar + rack east, dong edges
const YARD_JARS = [[-4.6, -2.6, 0.4], [-5.4, -3.9, 1.9], [-6.2, -3.2, 2.8], [5.2, -2.8, 0.6]];
const YARD_DONG = [[12.6, -6.2, 0.5], [-9.4, -4.6, -0.7]];
const YARD_THUNG = [[6.2, -3.4, 0.3]];
const DONG = [[20, 52, 0.4], [18, 56, -0.7]];
const HEDGES = [[30.4, 27, 0.8, 44], [17, 3.8, 26, 0.8], [17, 50.6, 26, 0.8],
  [4.2, 13, 0.8, 14], [4.2, 42, 0.8, 12], [-14.6, 44, 0.8, 28]];
const COLLIDERS = [];                             // local [x0,z0,x1,z1], filled at build
const col = (x0, z0, x1, z1) => COLLIDERS.push([x0, z0, x1, z1]);

function layoutA(T, bk) {                         // ground, lane, gate, ad walls, houses
  const pave = bk.pave;
  put(pave, B(T, 6, 0.1, 60), 0, 0.05, 30, 0, 3, 30);        // brick lane, gate → depot
  put(pave, B(T, 12, 0.1, 4.4), -8, 0.05, 1, 0, 6, 2.2);     // spur from the road
  put(pave, B(T, 12, 0.1, 6), -6, 0.05, 52, 0, 6, 3);        // spur to the pottery depot
  // VIEC ch8m39: warm village yard in front of the gate (brick plaza + dirt lane)
  // so the slipper fight reads as "back to the village", not bare grass
  put(pave, B(T, 34, 0.08, 20), 2, 0.04, -11.6, 0, 17, 10);
  put(pave, B(T, 26, 0.08, 46), 17, 0.04, 27, 0, 13, 23);    // east yard floor
  put(pave, B(T, 10, 0.08, 28), -9, 0.04, 44, 0, 5, 14);     // west yard floor
  // gate: two brick pillars, lintel, tile cap
  for (const s of [-1, 1]) {
    const p = B(T, 1.1, 4.2, 1.1);
    p.translate(s * 2.6, 2.1, 0);
    tile(p, 0.6, 2.2);
    bk.brick.push(p);
    col(s * 2.6 - 0.55, -0.55, s * 2.6 + 0.55, 0.55);
    put(bk.shadow, new T.PlaneGeometry(1.8, 1.8).rotateX(-Math.PI / 2), s * 2.6, 0.13, 0);
  }
  const lin = B(T, 6.4, 0.9, 1.0);
  lin.translate(0, 4.5, 0);
  tile(lin, 3.2, 0.5);
  bk.brick.push(lin);
  put(bk.roof, B(T, 7.4, 0.3, 2.1), 0, 5.1, 0, 0, 3.6, 1);   // tile cap
  put(bk.roof, B(T, 7.6, 0.22, 0.34), 0, 5.36, 0, 0, 3.8, 0.2);
  // charcoal-ad walls flanking the lane
  for (const [wx, wz, wl] of [[3.6, 8, 10], [3.6, 44, 10], [-3.6, 20, 12]]) {
    const w = B(T, 0.3, 2.6, wl);
    w.translate(wx, 1.3, wz);
    tile(w, wl / 2.6, 1.3);
    bk.brick.push(w);
    const face = wx > 0 ? -1 : 1;
    const pp = B(T, 0.06, 2.2, wl - 1);
    pp.translate(wx + face * 0.18, 1.4, wz);
    bk.paper.push(pp);
    col(wx - 0.2, wz - wl / 2, wx + 0.2, wz + wl / 2);
  }
  for (const [hx, hz, hw, hd] of HOUSES) {        // houses come from kho (khoStep)
    col(hx - hw / 2, hz - hd / 2, hx + hw / 2, hz + hd / 2);
    put(bk.shadow, new T.PlaneGeometry(hw + 2.4, hd + 2.4).rotateX(-Math.PI / 2), hx, 0.13, hz);
  }
  for (const [vx, vz, vd] of VILLAS) {            // hand-built tube/stilt houses 7x8
    house(bk, T, vx, vz, 7, 8, 3.2, vd);
    col(vx - 3.5, vz - 4, vx + 3.5, vz + 4);
    put(bk.shadow, new T.PlaneGeometry(9.4, 10.4).rotateX(-Math.PI / 2), vx, 0.13, vz);
  }
  // laundry line between H2 and a courtyard pole
  for (const pz of [19, 21]) {
    const pole = new T.CylinderGeometry(0.05, 0.06, 2.4, 6);
    pole.translate(5.2, 1.2, pz);
    bk.wood.push(pole);
  }
  const line = B(T, 0.03, 0.03, 2.2);
  line.translate(6.6, 2.3, 20);
  bk.wood.push(line);
  const cols = [0xd95f43, 0x4f83c2, 0xe8d9a0, 0x79a86b];
  for (let i = 0; i < 4; i++) {
    const c = new T.PlaneGeometry(0.62, 0.85);
    c.rotateY(Math.PI / 2);
    c.translate(6.6, 1.85, 19.2 + i * 0.55);
    const n = c.attributes.position.count, ca = new Float32Array(n * 3);
    const col3 = new T.Color(cols[i % 4]);
    for (let k = 0; k < n; k++) { ca[k * 3] = col3.r; ca[k * 3 + 1] = col3.g; ca[k * 3 + 2] = col3.b; }
    c.setAttribute('color', new T.BufferAttribute(ca, 3));
    bk.cloth.push(c);
  }
}
function layoutB(T, bk) {                         // colliders + shadows + hand-made keeps
  for (const [kx, kz] of KILNS) {                 // lo_nung from kho (khoStep)
    col(kx - 2.9, kz - 1.8, kx + 2.9, kz + 1.8);
    put(bk.shadow, new T.CircleGeometry(3.2, 14).rotateX(-Math.PI / 2), kx, 0.13, kz);
  }
  for (const [rx, rz] of RACKS) {
    rack(bk, T, rx, rz);                          // drying rack: not in kho, stays hand-made
    col(rx - 1.6, rz - 0.5, rx + 1.6, rz + 0.5);
    put(bk.shadow, new T.PlaneGeometry(3.6, 1.3).rotateX(-Math.PI / 2), rx, 0.13, rz);
  }
  for (const [sx, sz] of THUNG) {                 // thung_go crate tables from kho
    col(sx - 1.05, sz - 0.4, sx + 1.05, sz + 0.4);
    put(bk.shadow, new T.PlaneGeometry(2.6, 1.3).rotateX(-Math.PI / 2), sx, 0.13, sz);
  }
  for (const [cx, cz] of CARTS) {                 // xe_day_quan from kho
    col(cx - 1.6, cz - 0.9, cx + 1.6, cz + 0.9);
    put(bk.shadow, new T.PlaneGeometry(3.2, 1.8).rotateX(-Math.PI / 2), cx, 0.13, cz);
  }
  col(6.0, 7.5, 7.0, 8.5);                        // ban_xoay wheel
  put(bk.shadow, new T.CircleGeometry(1.1, 12).rotateX(-Math.PI / 2), 6.5, 0.13, 8);
  col(-5.2, 31.3, -3.8, 32.7);                    // gieng well
  put(bk.shadow, new T.CircleGeometry(1.5, 12).rotateX(-Math.PI / 2), -4.5, 0.13, 32);
  col(19.0, 31.2, 21.0, 32.8);                    // chuong_ga coop, east yard by the mission spot
  put(bk.shadow, new T.CircleGeometry(1.3, 12).rotateX(-Math.PI / 2), 20, 0.14, 32);
  for (const [dx, dz] of DONG) {                  // dong_rom haystacks
    col(dx - 2.0, dz - 2.6, dx + 2.0, dz + 2.6);
    put(bk.shadow, new T.CircleGeometry(2.8, 14).rotateX(-Math.PI / 2), dx, 0.13, dz);
  }
  for (const [jx, jz] of YARD_JARS) {             // gate-yard jars + shadows
    col(jx - 0.8, jz - 0.8, jx + 0.8, jz + 0.8);
    put(bk.shadow, new T.CircleGeometry(1.0, 10).rotateX(-Math.PI / 2), jx, 0.13, jz);
  }
  for (const [hx2, hz2] of YARD_DONG) {
    col(hx2 - 2.0, hz2 - 2.6, hx2 + 2.0, hz2 + 2.6);
    put(bk.shadow, new T.CircleGeometry(2.8, 14).rotateX(-Math.PI / 2), hx2, 0.13, hz2);
  }
  for (const [tx2, tz2] of YARD_THUNG) {
    col(tx2 - 1.05, tz2 - 0.4, tx2 + 1.05, tz2 + 0.4);
    put(bk.shadow, new T.PlaneGeometry(2.6, 1.3).rotateX(-Math.PI / 2), tx2, 0.13, tz2);
  }
  rack(bk, T, 7.4, -2.2);                         // drying rack east edge of the yard
  col(5.8, -2.7, 9.0, -1.7);
  put(bk.shadow, new T.PlaneGeometry(3.6, 1.3).rotateX(-Math.PI / 2), 7.4, 0.13, -2.2);
  put(bk.yard, B(T, 13, 0.07, 13), 20, 0.1, 32, 0, 6.5, 6.5);     // warm yard, above the east pave slab (top 0.08)
  put(bk.shadow, new T.CircleGeometry(1.0, 10).rotateX(-Math.PI / 2), 18.2, 0.14, 29.8);
  // no collider on the feeder crate: it sits on the player's line from the mission spot to the coop
  col(-10.7, 41.3, -5.3, 46.7);                   // cho_rau market stall
  put(bk.shadow, new T.PlaneGeometry(5.6, 5.6).rotateX(-Math.PI / 2), -8, 0.13, 44);
  col(-14.1, 47.9, -5.9, 56.1);                   // cua_hang_cu old shop
  put(bk.shadow, new T.PlaneGeometry(9.5, 9.5).rotateX(-Math.PI / 2), -10, 0.13, 52);
  banyan(bk, T, -9, 6);                           // cây đa: not in kho, stays hand-made
  col(-9.8, 5.2, -8.2, 6.8);
  put(bk.shadow, new T.CircleGeometry(3.4, 16).rotateX(-Math.PI / 2), -9, 0.13, 6);
  // pond: water + earthen rim hand-made (no pond in kho); lotus = kho sen
  const water = new T.CircleGeometry(2.6, 18).rotateX(-Math.PI / 2);
  water.translate(27, 0.07, 46);
  bk.water.push(water);
  const rim = new T.TorusGeometry(2.72, 0.24, 6, 18).rotateX(-Math.PI / 2);
  rim.translate(27, 0.16, 46);
  bk.brick.push(rim);
  col(24.6, 43.6, 29.4, 48.4);
  for (const [hx, hz, hw, hd] of HEDGES) {        // hedge clumps from hedge(), kho hang_rao dropped
    hedge(bk, T, hx, hz, hw, hd);
    col(hx - hw / 2, hz - hd / 2, hx + hw / 2, hz + hd / 2);
  }
}
// ---------- kho models (KHO.md): every prop comes from the shared catalog ----------
// one() bakes a single clone to one mesh (1 draw); many() makes one InstancedMesh
// set (1 draw). Both are async: muon fetches only after state.started, so the
// village shows its hand-made ground/gate first and props pop in over ~2 s.
function khoStep(muon, G) {
  const T = THREE;
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler();
  const V = new T.Vector3(), SC = new T.Vector3();
  const R = Math.PI / 2;
  const mat4 = (x, y, z, ry, s) => {
    EU.set(0, ry || 0, 0); Q.setFromEuler(EU);
    V.set(x, y || 0, z); SC.setScalar(s || 1);
    return M4.compose(V, Q, SC);
  };
  const one = (name, x, z, ry, y) => {
    muon.get('kho/' + name, (root) => {
      if (!root) return;
      root.position.set(x, y || 0, z);
      if (ry) root.rotation.y = ry;
      const m = muon.bake(root);
      if (m) { m.name = 'kho_' + name; G.add(m); }
      else G.add(root);                       // atlas full: keep the raw clone
    });
  };
  const many = (name, list) => {              // list entries: [x, z, ry, y?]
    if (!list.length) return;
    muon.inst('kho/' + name, list.length).then((set) => {
      if (!set) return;
      list.forEach((p, i) => set.set(i, mat4(p[0], p[3], p[1], p[2])));
      set.flush();
      set.group.name = 'kho_' + name;
      G.add(set.group);
    });
  };
  // houses + shop (nha_ong1/nha_ong3/nha_san dropped: plain white back faces;
  // the tube/stilt houses are hand-built with house() in layoutA instead)
  one('nha_que', 13, 12, 0);                      // facade faces the lane (west)
  one('nha_que', -12, 20, R * 2);                 // facade faces the lane (east)
  one('cua_hang_cu', -10, 52, R);
  // kilns, wheel, well, coop, carts, market, shade
  one('lo_nung', 22, 10, 0);
  one('lo_nung', 26, 18, 0.5);
  one('ban_xoay', 6.5, 8, -0.6);
  one('gieng', -4.5, 32, 0.3);
  one('chuong_ga', 20, 32, 0.4);                  // coop moved to the east yard mission spot
  one('thung_go', 18.2, 29.8, 0.5, 0);            // feeder crate in the chicken yard
  one('dong_rom', 23.6, 35.2, 0.3);               // straw by the coop (ch1m3 reads lived-in)
  one('xe_day_quan', 17.4, 35.4, 0.9);
  // VIEC ch8m39 gate yard: 3rd kiln, jars, haystacks, crate table (side margins)
  one('lo_nung', 9, -4.5, 0.9);
  many('chum_cu', YARD_JARS.slice(0, 3));
  one('chum_lam', YARD_JARS[3][0], YARD_JARS[3][1], YARD_JARS[3][2]);
  many('dong_rom', YARD_DONG);
  many('thung_go', YARD_THUNG);
  many('xe_day_quan', CARTS.slice(0, 1));   // 10.8k tris each: one cart is enough
  one('cho_rau', -8, 44, 0.3);
  one('o_che', 6.2, 24.5, 0);
  many('dong_rom', DONG);
  // crate tables with the tea set + plastic stools (Hanoi courtyard life)
  many('thung_go', THUNG.slice(0, 3));      // tri budget: 4k each
  one('am_tra', 10.5, 19, 0, 1.15);
  many('coc_tra', [[9.8, 18.6, 0, 1.13], [11.2, 19.4, 0, 1.13]]);   // 3.7k tris each
  many('ghe_do', [[9.6, 20.2, 0.3], [11.4, 18.2, -0.4], [20.2, 47, 0.6], [22, 45.2, -0.2]]);
  many('non_la', [[10.9, 19.7, 0.4, 1.14], [6.3, 50.4, -0.3, 1.14]]);
  // greenware: glazed jars, old pots, drying clusters
  // tri budget: chum_lam is 17k tris each, so only 3 hero jars stay (KHO 120k/scene)
  many('chum_lam', [[9.3, 20.8, 0], [11.7, 17.6, 0.4], [19.8, 47.4, 0.5]]);
  many('chum_cu', [[19.6, 13.2, 0], [24.6, 35.8, -0.3]]);
  many('gom_moc', [[18, 35.6, 0.1], [23, 41.6, -0.2], [17, 49.6, 0.3], [27, 31.6, 0],
    [7.6, 30.4, -0.4], [-6.4, 50.6, 0.2], [13.8, 52.4, 0]]);
  // hang_rao fence dropped: HEDGES are solid hedge() clumps now (layoutB)
  // bui_tre (bamboo): dropped — its leaf cards rely on alpha that the bake
  // atlas cannot carry, they render as white billboards (see BAO_CAO "THIẾU")
  // lotus on the pond, chickens by the coop and racks
  many('sen', [[26.2, 45.4, 0.2], [27.8, 46.4, -0.5], [26.4, 47.6, 0.9]]);
}

// ---------- module ----------
const BUCKETS = ['brick', 'pave', 'roof', 'wood', 'clay', 'yard', 'lam', 'leaf', 'bark', 'water', 'paper', 'cloth', 'shadow'];

export function create(ctx) {
  if (typeof document === 'undefined' || !ctx.scene) return null;
  const T = THREE;
  const TX = textures(T);
  const gy = (() => { try { return (ctx.city && ctx.city.groundY) ? (ctx.city.groundY(OX, OZ) || 0) : 0; } catch (e) { return 0; } })();
  const G = new T.Group();
  G.position.set(OX, gy, OZ);
  G.visible = false;                              // 0 draws until the player comes close
  ctx.scene.add(G);
  const bk = {};
  for (const k of BUCKETS) bk[k] = [];
  const lam = (o) => new T.MeshLambertMaterial(o);
  const mats = {
    brick: lam({ map: TX.brick }),
    pave: lam({ map: TX.pave }),
    roof: lam({ map: TX.roof, emissive: 0x2a1c12 }),   // warm lift so roof undersides are not black
    wood: lam({ map: TX.wood }),
    clay: lam({ map: TX.clay }),
    yard: lam({ map: TX.yard }),
    lam: lam({ map: TX.lam }),
    leaf: lam({ map: TX.leaf }),
    bark: lam({ map: TX.wood, color: 0x9a8a78 }),
    water: lam({ map: TX.water, transparent: true, opacity: 0.92 }),
    paper: lam({ map: TX.paper }),
    cloth: lam({ vertexColors: true, side: T.DoubleSide }),
    shadow: lam({ map: TX.blob, transparent: true, depthWrite: false }),
    sign: lam({ map: TX.sign }),
  };
  const cast = createCast(ctx, T, getLib, KIT);
  const muon = createMuon(ctx);
  const people = [];
  const collItems = [];
  const smoke = [];
  let built = false, shown = false, collAdded = false, discMesh = null, t = 0;
  const queue = [];

  function addColliders() {
    const C = ctx.city && ctx.city.colliders;
    if (!C || !C.add) return;
    for (const [x0, z0, x1, z1] of COLLIDERS)
      collItems.push(C.add([OX + x0, gy - 0.5, OZ + z0], [OX + x1, gy + 4, OZ + z1], 'lang_battrang'));
    collAdded = true;
  }
  function rmColliders() {
    const C = ctx.city && ctx.city.colliders;
    if (C && C.remove) for (const it of collItems) C.remove(it);
    collItems.length = 0;
    collAdded = false;
  }
  function spawnPeople() {
    const defs = [
      { who: 'Thợ gốm', shirt: 0x8a6a4a, x: 6.5, z: 9.3, ry: Math.PI, potter: true },
      { who: 'Dân làng', shirt: 0x5a7a9a, x: 0, z: 6, spd: 1.0, wp: [[0, 6], [0, 52], [2, 52], [2, 6]] },
      { who: 'Trai làng', shirt: 0x7a8a5a, x: -1.6, z: 6, spd: 1.05, wp: [[-1.6, 6], [-1.6, 47], [-4.5, 47], [-4.5, 6]] },
    ];
    for (const d of defs) {
      let g = null;
      try { g = cast.make(d.shirt, false, d.who); } catch (e) { g = null; }
      if (!g) continue;
      g.position.set(OX + d.x, gy, OZ + d.z);
      if (d.ry) g.rotation.y = d.ry;
      g.visible = shown;
      ctx.scene.add(g);
      const blob = new T.Mesh(new T.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), mats.shadow);
      blob.position.y = 0.06;
      g.add(blob);
      const p = { g, wp: d.wp, wi: 0, spd: d.spd || 0, potter: !!d.potter, arm: null };
      if (p.potter) {
        const e = cast.list.find((q) => q.g === g);
        if (e) { e.own = true; p.arm = e.arm; }        // the mission turns/works this one itself
      }
      people.push(p);
    }
  }
  function mergeStep(key) {
    return () => {
      const geos = bk[key];
      if (!geos.length) return;
      const anyNon = geos.some((g) => !g.index);
      const use = anyNon ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos;
      const merged = mergeGeometries(use, false);
      if (!merged) return;
      const m = new T.Mesh(merged, mats[key]);
      m.name = 'lang_' + key;
      if (key === 'shadow' || key === 'water') m.renderOrder = 1;
      G.add(m);
      bk[key] = [];
    };
  }
  function build() {
    if (built) return;
    built = true;
    queue.push(() => layoutA(T, bk), () => layoutB(T, bk));
    for (const k of BUCKETS) queue.push(mergeStep(k));
    queue.push(() => {                             // sign, kiln smoke, spinning wheel disc
      const sign = new T.Mesh(new T.PlaneGeometry(4.6, 1.05).rotateY(Math.PI), mats.sign);
      sign.position.set(0, 3.95, -1.35);           // in front of the gate: pillars must not clip the text
      G.add(sign);
      for (const [kx, kz] of KILNS) {
        const m = new T.Mesh(new T.PlaneGeometry(1.6, 2.6),
          new T.MeshBasicMaterial({ map: TX.smoke, color: 0xbfb4a6, transparent: true, depthWrite: false, opacity: 0.3 }));
        m.position.set(kx, 2.6, kz);
        m.renderOrder = 2;
        G.add(m);
        smoke.push({ m, ph: Math.random() * 1.6 });
      }
    });
    queue.push(() => { try { khoStep(muon, G); } catch (e) { /* hand-made village stands alone */ } });
    queue.push(() => { spawnPeople(); if (shown && !collAdded && !queue.length) addColliders(); });
  }
  function show() {
    shown = true;
    G.visible = true;
    for (const p of people) p.g.visible = true;
    if (!queue.length && !collAdded) addColliders();
  }
  function hide() {
    shown = false;
    G.visible = false;
    for (const p of people) p.g.visible = false;
    rmColliders();
  }

  return {
    id: 'lang_battrang',
    start() { },
    update(h) {
      const ps = ctx.player && ctx.player.state;
      if (!ps) return;
      const d = Math.hypot(ps.x - CX, ps.z - CZ);
      if (d < VIS_R) { if (!built) build(); if (!shown) show(); }
      else if (shown) hide();
    },
    frame(dt) {
      if (!(dt > 0)) return;
      const t0 = performance.now();
      while (queue.length && performance.now() - t0 < 8) queue.shift()();
      if (!queue.length && shown && !collAdded) addColliders();
      if (!shown) return;
      t += dt;
      for (const s of smoke) {                     // kiln smoke: short warm puffs hugging the chimney
        const u = ((t * 0.55 + s.ph) % 1.6) / 1.6;
        s.m.position.y = 2.5 + u * 1.9;
        s.m.material.opacity = 0.30 * (1 - u) * Math.min(1, u * 7);
        const sc = 0.55 + u * 1.0;
        s.m.scale.set(sc, sc, 1);
        if (ctx.camera) s.m.quaternion.copy(ctx.camera.quaternion);
      }
      for (const p of people) {                    // villagers walk their loops
        if (!p.wp) continue;
        const o = p.g.position;
        const tx = OX + p.wp[p.wi][0], tz = OZ + p.wp[p.wi][1];
        const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz);
        if (d < 0.4) { p.wi = (p.wi + 1) % p.wp.length; continue; }
        o.x += (dx / d) * p.spd * dt;
        o.z += (dz / d) * p.spd * dt;
      }
      cast.tick(dt);
      for (const p of people) {                    // the potter shapes clay after tick wins
        if (p.potter && p.arm) {
          p.arm.rotation.x = -1.15 + Math.sin(t * 2.6) * 0.18;
          p.arm.rotation.z = -0.3 + Math.cos(t * 2.6) * 0.12;
        }
      }
    },
  };
}