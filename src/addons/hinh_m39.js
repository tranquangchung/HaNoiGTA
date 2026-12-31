// src/addons/hinh_m39.js — trang trí nhiệm vụ ch8m39 "Trai phố về làng" (VIEC làm đẹp).
// Tất cả dựng bằng hình học + canvas texture tự vẽ, không asset ngoài, không đèn thật.
// Hệ toạ độ cục bộ của group village: x = lat (ngang), y = cao, z = s (dọc, +s vào làng).
// buildVillage(T, group) gọi MỘT lần từ story_ch8 initLang; group được addProp để
// cleanupMission tự xoá. Dispose(): trả lại geometry/material/texture đã tạo.

function cvTex(T, w, h, draw, rep) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const tx = new T.CanvasTexture(cv);
  if (rep) { tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(rep[0], rep[1]); }
  return tx;
}
const rnd = (() => { let s = 39039; return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); })();

// cổng làng: cột gạch phủ rêu, mái ngói, biển "LÀNG VẠN PHÚC LỘC" hai mặt.
// keep(o) do buildVillage truyền vào để theo dõi dispose; mặt biển quay về ±z.
function makeGate(T, keep) {
  const g = new T.Group();
  const brick = new T.MeshLambertMaterial({
    color: 0xbdb4a4,
    map: keep(cvTex(T, 256, 256, (c, w, h) => {
      c.fillStyle = '#8d8578'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 21) for (let x = (y / 21) % 2 ? 0 : -26; x < w; x += 52) {
        c.fillStyle = ['#9a9184', '#7e766a', '#a29a8c', '#8a7f70'][(x * 7 + y * 13) % 4];
        c.fillRect(x + 2, y + 2, 48, 17);
      }
      c.fillStyle = 'rgba(74,110,48,.55)';                       // rêu chân cột
      for (let i = 0; i < 60; i++) { const y = h - rnd() * 90; c.beginPath(); c.arc(rnd() * w, y, 3 + rnd() * 7, 0, 7); c.fill(); }
    }, [1, 2])),
  });
  const tile = new T.MeshLambertMaterial({
    color: 0xaeb6c2,
    map: keep(cvTex(T, 256, 128, (c, w, h) => {
      c.fillStyle = '#5b6470'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 26) for (let x = (y / 26) % 2 ? 0 : -18; x < w; x += 36) {
        c.fillStyle = ['#6a7382', '#525a66', '#5f6875'][(x + y) % 3]; c.fillRect(x + 2, y + 2, 32, 20);
        c.strokeStyle = '#39404a'; c.lineWidth = 3;
        c.beginPath(); c.arc(x + 18, y + 26, 17, Math.PI, 0); c.stroke();
      }
    }, [3, 1])),
  });
  const wood = keep(new T.MeshLambertMaterial({ color: 0x6b4a2a }));
  const sign = new T.MeshLambertMaterial({
    color: 0xffffff, emissive: 0x332200,
    map: keep(cvTex(T, 512, 128, (c, w, h) => {
      c.fillStyle = '#4a2410'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#e8c56a'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
      // VÒNG 3: chữ cũ 52px tràn canvas bị cụt hai đầu ("NG VẠN PHÚC LỘ")
      c.fillStyle = '#ffe9a8'; c.font = '700 40px system-ui,sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('LÀNG VẠN PHÚC LỘC', w / 2, h / 2 + 4);
    })),
  });
  const add = (geo, mat, x, y, z) => {
    keep(geo);
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m;
  };
  add(new T.BoxGeometry(0.9, 4.2, 0.9), brick, -2.6, 2.1, 0);   // cột trái
  add(new T.BoxGeometry(0.9, 4.2, 0.9), brick, 2.6, 2.1, 0);    // cột phải
  add(new T.BoxGeometry(6.4, 0.42, 0.7), wood, 0, 4.0, 0);      // xà
  const r1 = add(new T.BoxGeometry(7.2, 0.16, 1.5), tile, 0, 4.62, -0.42); r1.rotation.x = 0.34;
  const r2 = add(new T.BoxGeometry(7.2, 0.16, 1.5), tile, 0, 4.62, 0.42); r2.rotation.x = -0.34;
  add(new T.BoxGeometry(7.4, 0.2, 0.24), wood, 0, 4.92, 0);     // nóc
  // VÒNG 3: biển đẩy ra trước mặt cột (z ±0.55) cho khỏi bị mép cột che
  add(new T.PlaneGeometry(3.6, 0.9), sign, 0, 3.2, 0.55);       // biển trước
  const s2 = add(new T.PlaneGeometry(3.6, 0.9), sign, 0, 3.2, -0.55); s2.rotation.y = Math.PI;
  return g;
}

export function buildVillage(T, group) {
  const geos = [], mats = [], texs = [];
  const keep = (o) => { if (o && o.isTexture) texs.push(o); else if (o && o.isMaterial) mats.push(o); else if (o) geos.push(o); return o; };
  const lam = (c, extra) => keep(new T.MeshLambertMaterial(Object.assign({ color: c }, extra || {})));
  const mesh = (geo, mat, x, y, z, parent) => {
    keep(geo);
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); (parent || group).add(m); return m;
  };
  const blob = (x, z, r, op) => {                                  // bóng/contact shadow
    const m = mesh(new T.CircleGeometry(r, 14),
      keep(new T.MeshBasicMaterial({ color: 0x1a1408, transparent: true, opacity: op == null ? 0.28 : op, depthWrite: false })),
      x, 0.03, z);
    m.rotation.x = -Math.PI / 2; return m;
  };

  // ---- sân gạch đất: phủ nền cỏ đơn sắc thành sân làng loang lổ
  const courtTex = keep(cvTex(T, 512, 512, (c, w, h) => {
    c.fillStyle = '#96794e'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {                                 // loang lổ đất/cỏ khô
      c.fillStyle = ['#a5875a', '#87693f', '#9d8a55', '#7d6a45', '#ab9468'][(rnd() * 5) | 0];
      c.globalAlpha = 0.25 + rnd() * 0.5;
      const r = 4 + rnd() * 26; c.beginPath(); c.arc(rnd() * w, rnd() * h, r, 0, 7); c.fill();
    }
    c.globalAlpha = 0.85;
    for (let y = 0; y < h; y += 42) for (let x = (y / 42) % 2 ? 0 : -31; x < w; x += 62) {  // vài dải gạch
      if (rnd() < 0.45) continue;
      c.fillStyle = ['#9c5f43', '#8f5540', '#a56a4a'][(rnd() * 3) | 0];
      c.fillRect(x + 2, y + 2, 58, 38);
      c.strokeStyle = 'rgba(60,40,25,.5)'; c.lineWidth = 2; c.strokeRect(x + 2, y + 2, 58, 38);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 260; i++) {                                 // rơm rạ vãi
      c.strokeStyle = rnd() < 0.5 ? '#c9ab63' : '#7c6535'; c.lineWidth = 1.6;
      const x = rnd() * w, y = rnd() * h, a = rnd() * 7;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); c.stroke();
    }
  }, [5, 5]));
  const court = mesh(new T.PlaneGeometry(21, 24),
    keep(new T.MeshLambertMaterial({ map: courtTex })), -1.5, 0.02, -1.5);
  court.rotation.x = -Math.PI / 2;

  // ---- hàng giậu tre: thân+dá lá bằng texture, 1 draw call
  const hedgeTex = keep(cvTex(T, 256, 128, (c, w, h) => {
    c.fillStyle = '#3f6b2a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = ['#54843a', '#2f5420', '#6a9a48', '#47752f'][(rnd() * 4) | 0];
      c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 3 + rnd() * 6, 1.6 + rnd() * 3, rnd() * 7, 0, 7); c.fill();
    }
    c.strokeStyle = 'rgba(150,190,90,.6)'; c.lineWidth = 2;         // thân tre
    for (let x = 8; x < w; x += 26) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 6, h * 0.3); c.stroke(); }
  }, [8, 1]));
  const hedgeMat = keep(new T.MeshLambertMaterial({ map: hedgeTex, side: T.DoubleSide }));
  const hedge = mesh(new T.BoxGeometry(0.7, 1.5, 19), hedgeMat, -5.6, 0.75, -1.5);
  const hedge2 = mesh(new T.BoxGeometry(0.6, 1.1, 8), hedgeMat, 3.4, 0.55, -7.5);  // giậu góc phải xa

  // ---- nhà ngói xa: tường hồ + mái ngói, 3 căn khác màu
  const houseTex = keep(cvTex(T, 256, 128, (c, w, h) => {
    c.fillStyle = '#f2ead8'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { c.fillStyle = 'rgba(190,175,145,.4)'; c.beginPath(); c.arc(rnd() * w, rnd() * h, 2 + rnd() * 8, 0, 7); c.fill(); }
    c.fillStyle = '#3a2c1c';                                        // cửa + cửa sổ
    c.fillRect(w / 2 - 22, h - 62, 44, 62);
    for (const x of [34, w - 70]) { c.fillRect(x, 30, 36, 34); c.strokeStyle = '#8a744e'; c.lineWidth = 3; c.strokeRect(x, 30, 36, 34); c.beginPath(); c.moveTo(x + 18, 30); c.lineTo(x + 18, 64); c.stroke(); }
    c.fillStyle = 'rgba(120,90,50,.35)'; c.fillRect(0, h - 14, w, 14);  // vết đất chân tường
  }));
  const roofTex = keep(cvTex(T, 128, 64, (c, w, h) => {
    c.fillStyle = '#8a4a3a'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 14) for (let x = (y / 14) % 2 ? 0 : -10; x < w; x += 20) {
      c.fillStyle = ['#9c5844', '#7c4234', '#a5624c'][(x + y) % 3]; c.fillRect(x + 1, y + 1, 18, 12);
      c.strokeStyle = 'rgba(50,25,18,.6)'; c.beginPath(); c.arc(x + 10, y + 14, 9, Math.PI, 0); c.stroke();
    }
  }, [4, 1]));
  const houseAt = (x, z, wcol, sc) => {
    const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(sc || 1); group.add(g);
    const wall = mesh(new T.BoxGeometry(4.6, 2.6, 3.4), keep(new T.MeshLambertMaterial({ map: houseTex, color: wcol })), 0, 1.3, 0, g);
    const r = mesh(new T.CylinderGeometry(0.01, 2.9, 1.5, 4, 1), keep(new T.MeshLambertMaterial({ map: roofTex })), 0, 3.3, 0, g);
    r.rotation.y = Math.PI / 4; r.scale.set(1.32, 1, 1);
    return g;
  };
  houseAt(-8.6, -6.5, 0xfff2d8, 1.05);
  houseAt(-9.4, 1.5, 0xf4e3c0, 0.95);
  houseAt(-8.2, 7.5, 0xffeeda, 1.0);

  // ---- cổng làng ở cuối+s, biển hướng về người tới (−s)
  const gate = makeGate(T, keep);
  gate.position.set(0, 0, 8); gate.rotation.y = Math.PI;
  group.add(gate);

  // ---- cây đa: thân + 3 tán + rễ khí sinh, 2 cây
  const bark = lam(0x5f4630), leafA = lam(0x3e7a34), leafB = lam(0x2f6128), leafC = lam(0x54944a);
  const banyan = (x, z, sc) => {
    const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(sc || 1); group.add(g);
    const tr = mesh(new T.CylinderGeometry(0.34, 0.62, 3.4, 9), bark, 0, 1.7, 0, g);
    tr.rotation.z = 0.06;
    for (const [rx, rz] of [[0.5, 0.3], [-0.45, -0.25]]) {         // rễ khí sinh
      const r = mesh(new T.CylinderGeometry(0.07, 0.1, 2.6, 5), bark, rx, 1.3, rz, g);
      r.rotation.z = rx > 0 ? -0.18 : 0.18;
    }
    const blobs = [[0, 4.3, 0, 2.1, leafA], [1.5, 3.7, 0.6, 1.4, leafB], [-1.4, 3.8, -0.5, 1.5, leafC], [0.3, 3.6, -1.3, 1.1, leafB]];
    for (const [bx, by, bz, br, bm] of blobs) {
      const b = mesh(new T.IcosahedronGeometry(br, 1), bm, bx, by, bz, g);
      b.scale.y = 0.72; b.rotation.set(rnd(), rnd(), rnd());
    }
    blob(x, z, 2.4 * (sc || 1), 0.22);
    return g;
  };
  banyan(-4.4, -9.2, 1.15);
  banyan(4.6, 5.8, 0.85);

  // ---- ao sen: nước + bờ đá + lá sen
  const waterTex = keep(cvTex(T, 256, 256, (c, w, h) => {
    const gr = c.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#5fb2b4'); gr.addColorStop(0.7, '#3d8b93'); gr.addColorStop(1, '#2b6b78');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(180,225,210,.35)'; c.lineWidth = 2;      // gợn nước
    for (let i = 0; i < 14; i++) {
      const y = rnd() * h, x = rnd() * w;
      c.beginPath(); c.arc(x, y, 8 + rnd() * 22, 0.2, 2.6); c.stroke();
    }
  }));
  const pond = new T.Group(); pond.position.set(-3.9, 0, 4.2); group.add(pond);
  const wat = mesh(new T.CircleGeometry(2.0, 22),
    keep(new T.MeshLambertMaterial({ map: waterTex })), 0, 0.09, 0, pond);
  wat.rotation.x = -Math.PI / 2; wat.scale.set(1.25, 1, 1);
  const rim = mesh(new T.TorusGeometry(2.0, 0.08, 6, 26), lam(0xb0a68e), 0, 0.08, 0, pond);
  rim.rotation.x = -Math.PI / 2; rim.scale.set(1.25, 1, 1);
  const padM = lam(0x4c8f3a);
  for (const [px, pz, pr] of [[-0.9, 0.5, 0.42], [0.7, -0.6, 0.5], [1.2, 0.7, 0.34]]) {
    const p = mesh(new T.CircleGeometry(pr, 9), padM, px, 0.09, pz, pond);
    p.rotation.x = -Math.PI / 2;
  }
  const lotus = mesh(new T.SphereGeometry(0.13, 7, 5), lam(0xe88fb4, { emissive: 0x571f33 }), 0.7, 0.16, -0.6, pond);
  lotus.scale.y = 0.6;

  // ---- chồng rơm: thân có vân rạ + bóng contact, thay 2 dome trơn cũ
  const strawTex = keep(cvTex(T, 256, 256, (c, w, h) => {
    c.fillStyle = '#c9a558'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      c.strokeStyle = ['#e0c078', '#a5823c', '#d4b068', '#8f6f30'][(rnd() * 4) | 0];
      c.lineWidth = 1 + rnd() * 2;
      const y = rnd() * h, x = rnd() * w, len = 14 + rnd() * 40;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y + (rnd() - 0.5) * 7); c.stroke();
    }
  }, [2, 1]));
  const strawMat = keep(new T.MeshLambertMaterial({ map: strawTex }));
  const hayGeo = (r, h) => new T.LatheGeometry([[r * 0.9, 0], [r, h * 0.2], [r * 0.93, h * 0.45], [r * 0.7, h * 0.7], [r * 0.36, h * 0.9], [0.03, h]]
    .map((q) => new T.Vector2(q[0], q[1])), 14);
  for (const [hx, hz, hr, hh] of [[-2.6, -4.5, 1.25, 2.0], [-2.9, -6.4, 0.8, 1.2]]) {
    mesh(hayGeo(hr, hh), strawMat, hx, 0, hz);
    blob(hx, hz, hr * 1.35);
    const band = mesh(new T.TorusGeometry(hr * 0.72, 0.05, 5, 16), lam(0x7c5a26), hx, hh * 0.52, hz);
    band.rotation.x = Math.PI / 2;
  }

  // ---- trâu nằm nhai lại: thân + đầu+sừng + hàm tập nhai + chân gấp
  const buf = new T.Group(); buf.position.set(-3.1, 0, 0.8); buf.rotation.y = 0.5; group.add(buf);
  // vòng 3: tiếp tục sáng lên cho đọc được khối trâu khi ngược sáng
  const hide = lam(0x8d8172), hideD = lam(0x6a5f52);
  const bbody = mesh(new T.SphereGeometry(0.85, 12, 9), hide, 0, 0.62, 0, buf);
  bbody.scale.set(0.8, 0.72, 1.35);
  // vòng 4: gò + sống lưng để nhìn từ sau cũng đọc ra khối trâu (trước chỉ là quả trứng)
  mesh(new T.BoxGeometry(0.14, 0.16, 1.5), hideD, 0, 1.16, 0.05, buf);              // sống lưng
  for (const sx of [-1, 1]) {
    const hump = mesh(new T.SphereGeometry(0.3, 8, 6), hide, sx * 0.34, 1.02, 0.5, buf);
    hump.scale.set(0.8, 0.7, 1.1);
  }
  const hip = mesh(new T.SphereGeometry(0.32, 8, 6), hide, 0, 0.98, -0.72, buf);
  hip.scale.set(0.9, 0.75, 1.0);
  const bhead = mesh(new T.SphereGeometry(0.34, 10, 8), hideD, 0, 0.5, 1.25, buf);
  bhead.scale.set(0.9, 0.85, 1.1);
  const jaw = mesh(new T.BoxGeometry(0.3, 0.14, 0.4), hideD, 0, 0.34, 1.42, buf);   // hàm nhai
  for (const sx of [-1, 1]) {
    const horn = mesh(new T.TorusGeometry(0.3, 0.055, 5, 12, Math.PI * 1.1), lam(0xcfc4a8), sx * 0.3, 0.72, 1.15, buf);
    horn.rotation.set(0.3, sx * 0.9, sx * 1.9);
    mesh(new T.BoxGeometry(0.16, 0.2, 0.5), hideD, sx * 0.5, 0.12, 0.55, buf);      // chân gấp
    mesh(new T.BoxGeometry(0.16, 0.2, 0.5), hideD, sx * 0.5, 0.12, -0.5, buf);
    const ear = mesh(new T.SphereGeometry(0.11, 6, 5), hideD, sx * 0.34, 0.62, 1.05, buf);
    ear.scale.set(1.4, 0.5, 0.8);
  }
  const tail = mesh(new T.CylinderGeometry(0.03, 0.05, 0.9, 5), hideD, 0, 0.6, -1.2, buf);
  tail.rotation.x = 0.9;
  blob(-3.1, 0.8, 1.5, 0.3);

  // ---- gà chạy: 3 con, tick chạy tới lui + gõ thóc
  const chickM = [];
  const chicken = (x, z, col, ph) => {
    const g = new T.Group(); g.position.set(x, 0, z); group.add(g);
    const bm = lam(col);
    const body = mesh(new T.SphereGeometry(0.16, 8, 6), bm, 0, 0.2, 0, g);
    body.scale.set(0.85, 0.9, 1.25);
    const head = mesh(new T.SphereGeometry(0.085, 7, 5), bm, 0, 0.4, 0.14, g);
    mesh(new T.BoxGeometry(0.03, 0.07, 0.05), lam(0xd83a2a), 0, 0.5, 0.14, g);       // mào
    mesh(new T.ConeGeometry(0.03, 0.09, 5), lam(0xe8a33c), 0, 0.4, 0.24, g).rotation.x = Math.PI / 2;
    const tailF = mesh(new T.BoxGeometry(0.04, 0.14, 0.16), lam(0x2c2620), 0, 0.3, -0.2, g);
    tailF.rotation.x = -0.5;
    chickM.push({ g, head, x, z, ph, s0: z });
  };
  chicken(1.9, -5.4, 0xe8dcc0, 0);
  chicken(2.4, -6.1, 0x8a5a30, 2.1);
  chicken(-4.2, -2.2, 0xd8d0c0, 4.2);

  // ---- cờ lễ hội: 2 dây cờ tam giác nối cổng vào sân (1 geometry/dây, vertex màu)
  const flagCols = [0xe03a3a, 0xffd23f, 0x3aa0e0, 0x5ad06a, 0xf07ab0];
  const strings = [];
  const flagString = (x0, z0, x1, z1, n, sag) => {
    const pos = [], col = [];
    const c = new T.Color();
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 0.72) / n;
      const px = (u) => x0 + (x1 - x0) * u;
      const pz = (u) => z0 + (z1 - z0) * u;
      const py = (u) => 3.9 - Math.sin(Math.PI * u) * sag;
      pos.push(px(u0), py(u0), pz(u0), px(u1), py(u1), pz(u1), px((u0 + u1) / 2), py((u0 + u1) / 2) - 0.34, pz((u0 + u1) / 2));
      c.setHex(flagCols[i % flagCols.length]);
      for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
    }
    const geo = keep(new T.BufferGeometry());
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();   // thiếu normal → MeshLambert render đen (vòng 1)
    const m = new T.Mesh(geo, keep(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
    group.add(m); strings.push(m);
  };
  flagString(-2.4, 7.6, -1.2, 0.6, 11, 0.8);
  flagString(2.4, 7.6, 1.2, 0.6, 11, 0.8);

  // ---- tick: gà chạy, trâu nhai, cờ thổi nhẹ
  const tick = (dt, t) => {
    for (const c of chickM) {
      const ph = t * 1.1 + c.ph;
      c.g.position.z = c.s0 + Math.sin(ph) * 1.1;
      c.g.position.x = c.x + Math.sin(ph * 0.7) * 0.5;
      c.g.rotation.y = Math.cos(ph) > 0 ? 0 : Math.PI;
      c.g.position.y = Math.abs(Math.sin(t * 9 + c.ph)) * 0.05;
      c.head.position.y = 0.4 + Math.max(0, Math.sin(t * 5.5 + c.ph)) * -0.1;       // gõ thóc
    }
    jaw.rotation.x = 0.2 + Math.sin(t * 3.2) * 0.16;                                  // nhai lại
    tail.rotation.z = Math.sin(t * 1.7) * 0.25;
    for (let i = 0; i < strings.length; i++) strings[i].rotation.z = Math.sin(t * 1.3 + i * 2) * 0.012;
    lotus.position.y = 0.16 + Math.sin(t * 2) * 0.015;
  };
  const dispose = () => {
    for (const g of geos) { try { g.dispose(); } catch (e) { /* ignore */ } }
    for (const m of mats) { try { m.dispose(); } catch (e) { /* ignore */ } }
    for (const x of texs) { try { x.dispose(); } catch (e) { /* ignore */ } }
  };
  return { tick, dispose };
}