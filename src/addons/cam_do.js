// src/addons/cam_do.js — helper chung cầm đồ vật (lỗi tay cầm mọi nhiệm vụ):
// cam(char, vat, {tay:'P'|'T'|'hai', diem | diemP+diemT})
//  - 'P'/'T' (một tay): vat là con của socket trên xương bàn tay (điểm nắm nằm
//    giữa nắm tay); mỗi frame cẳng tay gập ~70-90° đưa vật ra trước ngực, không
//    buông thõng.
//  - 'hai' (hai tay): vat KHÔNG thuộc vào tay — đặt trước bụng/ngực, cách thân
//    0,28-0,35 m; hai điểm nắm là HAI MÉP vat (diemP phải, diemT trái); IK 2 đốt
//    thật vai→khuỷu→cổ tay cho cả hai tay, khuỷu chỉa xuống và ra ngoài; tay với
//    không tới thì kéo vật lại gần, không để tay hụt.
// Sai số = khoảng cách từ XƯƠNG BÀN TAY (world) tới điểm nắm, phải < 4 cm mỗi tay.
// tick() chạy MỘT lần mỗi khung hình ngay trước khi vẽ (gọi từ main.js, sau mọi
// addon frame/tick và sau mixer) nên nhiệm vụ không ghi đè được dáng tay.
// Headless (không xương/không scene): cam() trả null, tick() no-op.
// Bone space 100x như story_cast piece(): socket chia tỉ lệ ra.
import * as THREE from 'three';

const REG = [];                       // các lần đang cầm: {root, socket, vat, tay, diemP, diemT, y0, f0}
const P = (o) => o.getWorldPosition(new THREE.Vector3());
const Q = (o) => o.getWorldQuaternion(new THREE.Quaternion());

function bone(root, n) { return root && root.getObjectByName ? root.getObjectByName(n) : null; }

// K.realPerson trả group bọc; chấp nhận thêm {group} (bộ điều khiển người chơi,
// char của lib.spawn) hoặc chính group có xương
function rootOf(char) {
  if (!char) return null;
  const isO = !!char.getObjectByName;
  if (isO && bone(char, 'HandR')) return char;
  if (char.group && char.group.getObjectByName && bone(char.group, 'HandR')) return char.group;
  if (isO) {
    const c = char.children && char.children[0];
    if (c && c.userData && c.userData.char && bone(c.userData.char.group, 'HandR')) return c.userData.char.group;
  }
  return null;
}

// unit world vector dọc ngón tay (khớp Index nếu rig có, không thì trục +z của hand)
function fingerDir(root, s, hand) {
  hand.updateWorldMatrix(true, false);
  const a = bone(root, 'Index1' + s) || bone(root, 'Index2' + s);
  if (a) {
    a.updateWorldMatrix(true, false);
    const p = P(a).sub(P(hand));
    if (p.lengthSq() > 1e-8) return p.normalize();
  }
  return new THREE.Vector3(0, 0, 1).applyQuaternion(Q(hand));
}

// vai-khuỷ: vị trí vai + độ dài hai đốt + tầm với tối đa (world, mét)
function armLen(root, s) {
  const ua = bone(root, 'UpperArm' + s), la = bone(root, 'LowerArm' + s), hd = bone(root, 'Hand' + s);
  if (!ua || !la || !hd) return null;
  const S = P(ua), L1 = S.distanceTo(P(la)), L2 = P(la).distanceTo(P(hd));
  return { S, L1, L2, max: L1 + L2 - 0.02 };
}

// kéo W lại về phía vai nếu vượt tầm với — không để tay hụt (vat theo tay mà về)
function pullW(a, W) {
  if (!a) return W;
  const dir = W.clone().sub(a.S);
  const d = dir.length();
  if (d <= a.max) return W;
  dir.divideScalar(d || 1);
  return a.S.clone().addScaledVector(dir, a.max);
}

const V3 = (a) => new THREE.Vector3(a && a[0] || 0, a && a[1] || 0, a && a[2] || 0);

export function cam(char, vat, opts) {
  if (!vat || !vat.isObject3D) return null;
  const root = rootOf(char);
  if (!root) return null;                       // headless / chưa spawn: bỏ qua
  const o = opts || {};
  const tay = o.tay === 'T' ? 'T' : o.tay === 'hai' ? 'hai' : 'P';
  const s = tay === 'T' ? 'L' : 'R';            // 'hai' gắn socket vào tay phải, tay trái IK theo
  const hand = bone(root, 'Hand' + s);
  if (!hand) return null;
  root.updateWorldMatrix(true, true);
  const k = hand.getWorldScale(new THREE.Vector3()).x || 100;
  const socket = new THREE.Group();
  socket.scale.setScalar(1 / k);
  // điểm nắm một tay đặt vào giữa nắm tay: qua cổ tay 3.5 cm dọc ngón tay
  const fl = fingerDir(root, s, hand).applyQuaternion(Q(hand).invert());
  socket.position.copy(fl).multiplyScalar(0.035 / k);
  if (vat.parent) vat.parent.remove(vat);
  hand.add(socket);
  let diemP, diemT = null, y0 = 1.02, f0 = 0.30;
  if (tay === 'hai') {
    diemP = V3(o.diemP || o.diem);
    diemT = o.diemT ? V3(o.diemT) : diemP.clone().negate();   // mặc định: hai mép soi gương
    if (o.y0 != null) y0 = o.y0;
    if (o.f0 != null) f0 = o.f0;
    root.add(vat);                              // 'hai': vat thuộc về người, không con của tay
    vat.position.set(0, y0, f0);
    vat.quaternion.identity();
  } else {
    socket.add(vat);
    diemP = V3(o.diem);
    vat.position.copy(diemP).multiply(vat.scale).applyQuaternion(vat.quaternion).negate();
  }
  socket.userData.camDo = { tay, diemP: diemP.toArray(), diemT: diemT ? diemT.toArray() : null, vat };
  // pose local của vat tại lúc cam(): một tay giữ nguyên pose này mỗi frame để
  // điểm nắm luôn nằm trong nắm tay dù mission có animate vat
  REG.push({ root, socket, vat, tay, diemP, diemT, y0, f0,
             vp: vat.position.clone(), vq: vat.quaternion.clone() });
  return vat;
}

export function tha(vat) {
  for (let i = REG.length - 1; i >= 0; i--) {
    const e = REG[i];
    if (e.vat !== vat) continue;
    REG.splice(i, 1);
    e.socket.userData.camDo = null;             // socket cũ không còn được đếm
    const host = e.root.parent;                 // giữ vật ở pose world hiện tại
    if (host && e.vat.parent) {
      e.vat.updateWorldMatrix(true, false);
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      e.vat.matrixWorld.decompose(p, q, sc);
      e.vat.parent.remove(e.vat);
      host.add(e.vat);
      e.vat.position.copy(p); e.vat.quaternion.copy(q); e.vat.scale.copy(sc);
    } else if (e.socket.parent) e.socket.parent.remove(e.socket);
  }
}

// vài rig lật R/L (xương 'Right' nằm phía −x): dấu x vai trong không gian root
// quyết định mép vật nào thuộc tay nào — không đoán theo tên bone
function sideSign(root, a) {
  if (!a) return 1;
  return Math.sign(root.worldToLocal(a.S.clone()).x) || 1;
}

// IK 2 đốt vai-khuỷ cho cổ tay chạm W (world), giống gripBars trong 35_chars;
// pole khuỷu (0.5*side, -0.75, -0.25): khuỷu chỉa xuống và ra ngoài
function ik(root, s, W) {
  const ua = bone(root, 'UpperArm' + s), la = bone(root, 'LowerArm' + s), hd = bone(root, 'Hand' + s);
  if (!ua || !la || !hd) return;
  const turn = (b, dq) => {
    const pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
    b.quaternion.premultiply(pw.clone().invert().multiply(dq).multiply(pw));
    b.updateWorldMatrix(false, true);
  };
  const aim = (b, c, to) => turn(b, new THREE.Quaternion().setFromUnitVectors(
    P(c).sub(P(b)).normalize(), to.clone().sub(P(b)).normalize()));
  const S = P(ua);
  const L1 = S.distanceTo(P(la)), L2 = P(la).distanceTo(P(hd));
  const dir = W.clone().sub(S);
  const d = Math.min(Math.max(dir.length(), 1e-4), L1 + L2 - 0.012); dir.normalize();
  const side = s === 'L' ? -1 : 1;
  const pole = new THREE.Vector3(0.5 * side, -0.75, -0.25);
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const c = Math.min(1, Math.max(-1, (d * d + L1 * L1 - L2 * L2) / (2 * d * L1)));
  aim(ua, la, S.clone().addScaledVector(dir, L1 * c).addScaledVector(pole, L1 * Math.sqrt(1 - c * c)));
  aim(la, hd, W);
}

// bàn tay nắm: ngón trước-sau, ngón cái lên trong — basis như umbGrip 35_chars
function orient(root, s) {
  const hd = bone(root, 'Hand' + s);
  const k = bone(root, 'Index1' + s) ? 1 : 2;
  const mid = bone(root, 'Middle' + k + s), ix = bone(root, 'Index' + k + s), pk = bone(root, 'Pinky' + k + s);
  if (!hd || !mid || !ix || !pk) return;
  const basis = (f, a) => { f.normalize(); a.addScaledVector(f, -a.dot(f)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, f, a.clone().cross(f))); };
  const now = basis(P(mid).sub(P(hd)), P(ix).sub(P(pk)));
  const side = s === 'L' ? -1 : 1;
  const want = basis(new THREE.Vector3(0, 0.18, 1), new THREE.Vector3(-side * 0.45, 0.8, 0));
  const pw = hd.parent.getWorldQuaternion(new THREE.Quaternion());
  hd.quaternion.premultiply(pw.clone().invert().multiply(want.multiply(now.invert())).multiply(pw));
  hd.updateWorldMatrix(false, true);
}

// studio: danh sách bản ghi đang sống (socket còn mang vat trong tay)
export function reg() { return REG; }

// studio: sai số mỗi lần đang cầm = |xương bàn tay (world) − điểm nắm|, mét.
// 'P'/'T': {tay, d}; 'hai': {tay, dR, dL}. Yêu cầu < 0.04 cho CẢ HAI tay.
export function measure() {
  const out = [];
  for (const e of REG) {
    if (e.tay === 'hai') {
      e.vat.updateWorldMatrix(true, false);
      const hR = bone(e.root, 'HandR'), hL = bone(e.root, 'HandL');
      const lx = sideSign(e.root, armLen(e.root, 'R'));
      const gR = lx < 0 ? e.diemT : e.diemP, gL = lx < 0 ? e.diemP : e.diemT;
      const r = { tay: 'hai' };
      if (hR) r.dR = +P(hR).distanceTo(e.vat.localToWorld(gR.clone())).toFixed(3);
      if (hL) r.dL = +P(hL).distanceTo(e.vat.localToWorld(gL.clone())).toFixed(3);
      out.push(r);
    } else {
      const hd = bone(e.root, e.tay === 'T' ? 'HandL' : 'HandR');
      if (!hd) continue;
      out.push({ tay: e.tay, d: +P(hd).distanceTo(e.vat.localToWorld(e.diemP.clone())).toFixed(3) });
    }
  }
  return out;
}

// gọi MỘT FRAME từ main.js ngay trước khi vẽ (sau mọi addon frame/tick, sau
// mixer): đè dáng tay cho mọi người đang cầm — không nhiệm vụ nào ghi đè được
export function tick() {
  for (let i = REG.length - 1; i >= 0; i--) {
    const e = REG[i];
    if (!e.vat.parent || !e.socket.parent) { REG.splice(i, 1); e.socket.userData.camDo = null; continue; }
    e.root.updateWorldMatrix(true, true);
    if (e.tay === 'hai') {
      // đặt vat trước bụng/ngực cách thân f0 (0,28-0,35 m); với không tới hai mép
      // thì kéo vật lại gần từng nấc cho tới khi hai tay với được
      e.vat.quaternion.identity();
      const aR = armLen(e.root, 'R'), aL = armLen(e.root, 'L');
      // rig lật R/L thì mép +x thuộc tay TRÁI: đổi mép nắm theo vai thật
      const lx = sideSign(e.root, aR);
      const gR = lx < 0 ? e.diemT : e.diemP, gL = lx < 0 ? e.diemP : e.diemT;
      let f = e.f0, WR = null, WL = null;
      for (let it = 0; it < 10; it++) {
        e.vat.position.set(0, e.y0, f);
        e.vat.updateWorldMatrix(true, false);
        WR = e.vat.localToWorld(gR.clone());
        WL = e.vat.localToWorld(gL.clone());
        if (aR && aL && pullW(aR, WR).equals(WR) && pullW(aL, WL).equals(WL)) break;
        f = Math.max(0.10, f * 0.88);
      }
      if (aR) { ik(e.root, 'R', pullW(aR, WR)); orient(e.root, 'R'); }
      if (aL) { ik(e.root, 'L', pullW(aL, WL)); orient(e.root, 'L'); }
    } else {
      // một tay: cẳng tay gập ~70-90° đưa vật ra trước ngực (không buông thõng);
      // với không tới thì kéo điểm cổ tay lại gần vai; vật về phía vai thật (rig lật)
      if (e.vat.parent !== e.socket) e.socket.add(e.vat);   // mission gỡ vat ra: nắm tay giữ lại
      e.vat.position.copy(e.vp); e.vat.quaternion.copy(e.vq);
      const s = e.tay === 'T' ? 'L' : 'R';
      const a = armLen(e.root, s);
      const lx = sideSign(e.root, a);
      const W = pullW(a, e.root.localToWorld(new THREE.Vector3(lx * 0.18, 1.06, 0.28)));
      ik(e.root, s, W);
      orient(e.root, s);
    }
  }
}