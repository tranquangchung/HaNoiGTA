// src/addons/hinh_m07.js — lớp HÌNH cho ch2m7 "CƯỚP GHẾ XEM BÓNG" (quán nước bà Tư).
// Chỉ thêm cảnh: không đụng luật / tốc độ / phím / tiền / lời thoại.
// Vòng 2: đồ thủ công nào có trong kho mô hình thì thay bằng model kho (muon_xe):
//   nhà ống thật (kho/nha_ong1+3+4, ~20.4k tris) thay mặt tiền vẽ,
//   màn chiếu (kho/man_chieu, 4.6k) thay khung tivi — mặt trận đấu vẫn tự vẽ,
//   đèn dây (kho/den_day ×3, 3.8k) thay wire+bulb tự dựng,
//   thùng gỗ (kho/thung_go) + ấm trà (am_tra) + cốc trà (coc_tra ×2) thay quầy Box/Cylinder.
// Bản vẽ tay cũ giữ làm fallback khi load kho lỗi (DEP cho phép).
// Tổng thêm ~58k tam giác / ~50 draw call (trần DEP 60k / 60), không đèn thật.
// Vải canvas ≤1024, cache theo module (userData.shared), dispose không xoá chung.
// Toạ độ con của root: x = lat, z = s (xem tro_cuopghe.js), y lên trên.
import { createMuon } from './muon_xe.js';

export const HINH07 = (() => {
  const TEX = new Map(), GEO = new Map();
  const tex = (T, key, w, h, paint) => {
    let t = TEX.get(key);
    if (t) return t;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    paint(cv.getContext('2d'), w, h);
    t = new T.CanvasTexture(cv);
    t.userData.shared = true;
    t.anisotropy = 8;
    TEX.set(key, t);
    return t;
  };
  const geo = (T, key, make) => {
    let g = GEO.get(key);
    if (!g) { g = make(); g.userData.shared = true; GEO.set(key, g); }
    return g;
  };
  const rnd0 = (() => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();

  // ---- nền sân: gạch cũ + vòng phấn kẻ lại + vết trà dầu, mép tan ra sân thật
  const paintGround = (c, w, h) => {
    const m = w / 18;                       // 1 m ≈ 56.9 px
    c.fillStyle = '#b28e60'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) {
      c.fillStyle = 'rgba(' + (150 + ((x * 7 + y * 13) % 40)) + ',' + (118 + ((x * 5 + y * 3) % 30)) + ',' + (80 + ((x * 3 + y * 7) % 24)) + ',.55)';
      c.fillRect(x + 1, y + 1, 30, 30);
    }
    c.strokeStyle = 'rgba(90,66,40,.5)'; c.lineWidth = 2;
    for (let i = 0; i <= 18; i++) {
      c.beginPath(); c.moveTo(i * m, 0); c.lineTo(i * m, h); c.stroke();
      c.beginPath(); c.moveTo(0, i * m); c.lineTo(w, i * m); c.stroke();
    }
    // vòng phấn mòn (bán kính 3 m quanh tâm sân) — vẽ dày cho khỏi mất vì mipmap
    c.strokeStyle = 'rgba(250,250,245,.9)'; c.lineWidth = 11;
    for (let a = 0; a < Math.PI * 2; a += 0.22) {
      if (rnd0() < 0.25) continue;
      c.beginPath(); c.arc(w / 2, h / 2, 3 * m, a, a + 0.16); c.stroke();
    }
    // mép ngoài đổi sang tone sân thành phố cho đỡ gắt khi giáp mép nền
    c.strokeStyle = '#b7a684'; c.lineWidth = 1.8 * m;
    c.beginPath(); c.arc(w / 2, h / 2, 8.1 * m, 0, 7); c.stroke();
    // vết trà / dầu / lá rụng cho có người ở
    for (let i = 0; i < 26; i++) {
      const x = rnd0() * w, y = rnd0() * h, r = 6 + rnd0() * 22;
      c.fillStyle = 'rgba(70,50,30,' + (0.1 + rnd0() * 0.12) + ')';
      c.beginPath(); c.ellipse(x, y, r, r * 0.6, rnd0() * 3, 0, 7); c.fill();
    }
    for (let i = 0; i < 40; i++) {
      c.fillStyle = rnd0() < 0.5 ? 'rgba(120,140,60,.5)' : 'rgba(160,120,50,.45)';
      c.fillRect(rnd0() * w, rnd0() * h, 6, 4);
    }
    // mép tan dần để không thấy viền
    const g = c.createRadialGradient(w / 2, h / 2, w * 0.4, w / 2, h / 2, w * 0.5);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
  };

  // ---- mặt tiền nhà ống: 3 căn sơn cũ, ban công, cửa chớp, máy lạnh, quần áo,
  //      mái tôn, hiên kẻ sọc, biển hàng chữ tiếng Việt
  const paintFacade = (c, w, h) => {
    const unit = w / 3, U = ['#d9b44a', '#7fa8a0', '#c96f4a'];
    const shut = ['#2b6cb0', '#2f855a', '#8d5a97'];
    c.fillStyle = '#6d675c'; c.fillRect(0, 0, w, h);
    for (let u = 0; u < 3; u++) {
      const x0 = u * unit;
      c.fillStyle = U[u]; c.fillRect(x0, h * 0.06, unit, h * 0.94);
      // vệt bụi mưa dọc
      for (let i = 0; i < 7; i++) {
        c.fillStyle = 'rgba(60,50,35,' + (0.05 + rnd0() * 0.08) + ')';
        c.fillRect(x0 + rnd0() * unit, h * 0.06, 3 + rnd0() * 6, h * (0.3 + rnd0() * 0.6));
      }
      // mái tôn + lan can mái
      c.fillStyle = '#8f9396'; c.fillRect(x0 - 2, h * 0.02, unit + 4, h * 0.05);
      c.fillStyle = '#5d6165';
      for (let x = x0; x < x0 + unit; x += 10) c.fillRect(x, h * 0.02, 4, h * 0.05);
      // cửa sổ 2 tầng × 3 hàng
      for (let fy = 0; fy < 2; fy++) for (let fx = 0; fx < 3; fx++) {
        const wx = x0 + unit * (0.12 + fx * 0.3), wy = h * (0.12 + fy * 0.24);
        c.fillStyle = '#3a3f45'; c.fillRect(wx - 3, wy - 3, unit * 0.2 + 6, h * 0.14 + 6);
        c.fillStyle = rnd0() < 0.5 ? '#1d2733' : '#ffd98a';
        c.fillRect(wx, wy, unit * 0.2, h * 0.14);
        c.fillStyle = shut[(u + fx + fy) % 3];
        c.fillRect(wx - unit * 0.1, wy, unit * 0.09, h * 0.14);
        c.fillRect(wx + unit * 0.21, wy, unit * 0.09, h * 0.14);
        c.fillStyle = 'rgba(255,255,255,.25)';
        c.fillRect(wx + 2, wy + 2, unit * 0.08, h * 0.05);
        if (rnd0() < 0.45) {   // chậu cây trên bậu cửa
          c.fillStyle = '#7a4a2a'; c.fillRect(wx + unit * 0.05, wy + h * 0.13, unit * 0.1, h * 0.03);
          c.fillStyle = '#3f7d3a';
          c.beginPath(); c.ellipse(wx + unit * 0.1, wy + h * 0.12, unit * 0.07, h * 0.03, 0, 0, 7); c.fill();
        }
      }
      // ban công tầng 2: sàn + lan can sắt
      const by = h * 0.36;
      c.fillStyle = '#b9b3a6'; c.fillRect(x0 + unit * 0.06, by, unit * 0.88, h * 0.02);
      c.strokeStyle = '#3c3f43'; c.lineWidth = 3;
      for (let x = x0 + unit * 0.08; x < x0 + unit * 0.92; x += 9) {
        c.beginPath(); c.moveTo(x, by); c.lineTo(x, by - h * 0.09); c.stroke();
      }
      c.beginPath(); c.moveTo(x0 + unit * 0.08, by - h * 0.09); c.lineTo(x0 + unit * 0.92, by - h * 0.09); c.stroke();
      // quần áo phơi
      c.strokeStyle = '#4a4a4a'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x0 + unit * 0.1, by - h * 0.13); c.lineTo(x0 + unit * 0.9, by - h * 0.13); c.stroke();
      for (let i = 0; i < 4; i++) {
        c.fillStyle = ['#e8e4da', '#d9342b', '#f2b632', '#4a7fbf'][i];
        c.fillRect(x0 + unit * (0.18 + i * 0.2), by - h * 0.13, unit * 0.11, h * 0.07);
      }
      // máy lạnh gắn tường
      c.fillStyle = '#d8d8d2'; c.fillRect(x0 + unit * 0.68, h * 0.62, unit * 0.16, h * 0.07);
      c.fillStyle = '#9a9a94'; c.fillRect(x0 + unit * 0.7, h * 0.645, unit * 0.12, h * 0.02);
      // tầng 1: cửa + hiên kẻ sọc + biển hàng
      c.fillStyle = '#2e2a26'; c.fillRect(x0 + unit * 0.36, h * 0.72, unit * 0.28, h * 0.28);
      const aw = u === 0 ? ['#c0392b', '#e8e4da'] : u === 1 ? ['#2b6cb0', '#e8e4da'] : ['#2f855a', '#e8e4da'];
      for (let i = 0; i < 8; i++) {
        c.fillStyle = aw[i % 2];
        c.fillRect(x0 + unit * (0.06 + i * 0.11), h * 0.66, unit * 0.11, h * 0.07);
      }
      c.fillStyle = 'rgba(40,30,20,.35)'; c.fillRect(x0, h * 0.73, unit, h * 0.03);
      // biển hàng: căn 0 với căn 1 có chữ (tránh vùng bị tivi che); căn 2
      // nằm sau lưng tivi nên dán poster bóng đá không chữ cho đỡ mất chữ
      const sg = [
        { t: 'NƯỚC BÀ TƯ', a: 0.08, b: 0.92, bg: '#20456b', fg: '#ffe9a8' },
        { t: 'TRÀ ĐÁ · CÀ PHÊ', a: 0.09, b: 0.61, bg: '#f2b632', fg: '#7a1f14' },
        null
      ][u];
      if (sg) {
        c.fillStyle = sg.bg;
        c.fillRect(x0 + unit * sg.a, h * 0.56, unit * (sg.b - sg.a), h * 0.085);
        c.fillStyle = sg.fg;
        c.font = '700 ' + Math.round(h * 0.052) + 'px system-ui,sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(sg.t, x0 + unit * (sg.a + sg.b) / 2, h * 0.603);
      } else {
        c.fillStyle = '#2f855a';
        c.fillRect(x0 + unit * 0.4, h * 0.55, unit * 0.51, h * 0.105);
        c.strokeStyle = '#e8e4da'; c.lineWidth = 3;
        c.strokeRect(x0 + unit * 0.4, h * 0.55, unit * 0.51, h * 0.105);
        c.beginPath(); c.arc(x0 + unit * 0.55, h * 0.602, h * 0.032, 0, 7);
        c.fillStyle = '#e8e4da'; c.fill();
        c.fillStyle = '#ffd27a';
        c.fillRect(x0 + unit * 0.68, h * 0.575, unit * 0.05, h * 0.055);
        c.fillStyle = '#ff6b57';
        c.fillRect(x0 + unit * 0.76, h * 0.575, unit * 0.05, h * 0.055);
      }
      // cột dây điện + ăng ten
      c.strokeStyle = '#333'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x0 + unit * 0.9, h * 0.02); c.lineTo(x0 + unit * 0.9, -h * 0.02); c.stroke();
    }
    // dây điện ngang + rêu chân tường
    c.strokeStyle = 'rgba(30,30,30,.7)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.moveTo(0, h * (0.05 + i * 0.02));
      c.quadraticCurveTo(w / 2, h * (0.09 + i * 0.02), w, h * (0.05 + i * 0.02)); c.stroke();
    }
    c.fillStyle = 'rgba(60,70,40,.25)'; c.fillRect(0, h * 0.96, w, h * 0.04);
  };

  // ---- tường hông: vữa ấm + cửa chớp + ống thoát nước + biển tên phố
  const paintSide = (c, w, h) => {
    c.fillStyle = '#c8b089'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = 'rgba(90,70,45,' + (0.04 + rnd0() * 0.07) + ')';
      c.fillRect(rnd0() * w, rnd0() * h, 4 + rnd0() * 14, 3 + rnd0() * 8);
    }
    c.fillStyle = 'rgba(80,60,40,.25)'; c.fillRect(0, h * 0.86, w, h * 0.14);
    for (let i = 0; i < 2; i++) {
      const x = w * (0.16 + i * 0.42), y = h * 0.2;
      c.fillStyle = '#3a3f45'; c.fillRect(x - 4, y - 4, w * 0.16 + 8, h * 0.3 + 8);
      c.fillStyle = '#1d2733'; c.fillRect(x, y, w * 0.16, h * 0.3);
      c.fillStyle = '#2b6cb0';
      c.fillRect(x - w * 0.07, y, w * 0.06, h * 0.3);
      c.fillRect(x + w * 0.17, y, w * 0.06, h * 0.3);
    }
    c.fillStyle = '#7d7f82'; c.fillRect(w * 0.9, 0, w * 0.02, h);
    c.fillStyle = '#20456b'; c.fillRect(w * 0.62, h * 0.62, w * 0.26, h * 0.12);
    c.fillStyle = '#fff';
    c.font = '700 ' + Math.round(h * 0.07) + 'px system-ui,sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('PHỐ HÀ BỖ', w * 0.75, h * 0.68);
  };

  // ---- băng rôn: chữ từ đề bài / tên quán
  const paintBanner = (c, w, h, bg, fg, s1) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = fg;
    c.font = '800 ' + Math.round(h * 0.44) + 'px system-ui,sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(s1, w / 2, h / 2 + 2);
    c.fillStyle = 'rgba(0,0,0,.18)';
    for (let x = 0; x < w; x += 24) c.fillRect(x, 0, 2, h);
  };

  // ---- màn hình tivi: trận đấu tự vẽ (sân, hai đội, bóng, bảng tỉ số, scanline)
  const paintMatch = (c, w, h, t) => {
    c.fillStyle = '#2e7d32'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.06)';
      c.fillRect((i * w) / 8, 0, w / 8, h);
    }
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 3;
    c.strokeRect(w * 0.04, h * 0.12, w * 0.92, h * 0.8);
    c.beginPath(); c.moveTo(w / 2, h * 0.12); c.lineTo(w / 2, h * 0.92); c.stroke();
    c.beginPath(); c.arc(w / 2, h * 0.52, w * 0.09, 0, 7); c.stroke();
    // khán đài điểm đốm
    for (let i = 0; i < 90; i++) {
      c.fillStyle = ['#ffd27a', '#ff6b57', '#7ee081', '#6ab7ff', '#e8e4da'][i % 5];
      c.fillRect((i * 37) % w, (i * 13) % (h * 0.1), 3, 3);
    }
    // hai đội chạy theo sin
    for (let k = 0; k < 5; k++) {
      const px = w * (0.18 + 0.07 * k), dx = Math.sin(t * 1.7 + k) * w * 0.09;
      const qx = w - px, ex = Math.sin(t * 1.5 + k * 2) * w * 0.09;
      c.fillStyle = '#d9342b';
      c.beginPath(); c.arc(px + dx, h * (0.3 + 0.12 * (k % 3)), 7, 0, 7); c.fill();
      c.fillStyle = '#2b6cb0';
      c.beginPath(); c.arc(qx + ex, h * (0.34 + 0.12 * (k % 3)), 7, 0, 7); c.fill();
    }
    const bx = w * (0.5 + Math.sin(t * 2.3) * 0.3), by = h * (0.52 + Math.sin(t * 3.1) * 0.24);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, 5, 0, 7); c.fill();
    c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(w * 0.04, 0, w * 0.3, h * 0.1);
    c.fillStyle = '#ffd27a';
    c.font = '700 ' + Math.round(h * 0.075) + 'px system-ui,sans-serif';
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText('ĐỎ 0 - 0 XANH', w * 0.05, h * 0.052);
    for (let y = 0; y < h; y += 4) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, y, w, 1); }
  };

  // ---- đốm bóng + hạt bụi
  const paintBlob = (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(20,14,8,.5)'); g.addColorStop(1, 'rgba(20,14,8,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  };
  const paintSoft = (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,240,214,.9)'); g.addColorStop(1, 'rgba(255,240,214,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  };

  const MATCH = { cv: null, ctx: null, t: 0 };

  // đèn dây: 3 nhịp dây chùng ngang trên đỉnh vòng + 24 bóng màu instanced
  const SPANS = [-3.4, -0.8, 1.8], SEG = 20, PER = 9;
  const spanY = (u) => 5.35 - 2.6 * u * (1 - u);   // chùng cao hơn đỉnh tivi (4.35)
  const wirePts = [], bulbPos = [];
  for (const L of SPANS) {
    let first = true, px = 0, py = 0, pz = 0;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, x = L, y = spanY(u), z = -6.6 + 13.2 * u;
      if (!first) wirePts.push(px, py, pz, x, y, z);
      first = false; px = x; py = y; pz = z;
    }
    for (let k = 1; k < PER; k++) { const u = k / PER; bulbPos.push([L, spanY(u) - 0.09, -6.6 + 13.2 * u]); }
  }

  // build: dựng cả cảnh vào root của minigame (con của root: x = lat, z = s).
  // opts: { root, O, ux, uz, rootY, gy, wl, wlat, beo } — trả { update, event, dispose }.
  const build = (K, opts) => {
    const T = K.THREE, root = opts.root, O = opts.O, ux = opts.ux, uz = opts.uz;
    const mats = [];
    const mk = (m) => { mats.push(m); return m; };
    const put = (o, lat, y, s) => { o.position.set(lat, y, s); root.add(o); return o; };
    const local = (wx, wz) => { const dx = wx - O.x, dz = wz - O.z; return { lat: dx * uz - dz * ux, s: dx * ux + dz * uz }; };
    const m4 = new T.Matrix4();

    // ---- model kho: clone + đặt chân xuống y, tâm (lat,s); cb(null) = load lỗi → giữ fallback
    const muon = createMuon(K);
    let hDisposed = false;
    const plant = (name, lat, y, s, rotY, cb) => {
      muon.get(name, (src) => {
        console.warn('[cg07] plant', name, src ? 'ok' : 'FAIL');
        if (!src || hDisposed) { if (cb) cb(null); return; }
        const c2 = src.clone(true);
        if (rotY) c2.rotation.y = rotY;
        const bb = new T.Box3().setFromObject(c2);
        c2.position.set(lat - (bb.min.x + bb.max.x) / 2, y - bb.min.y, s - (bb.min.z + bb.max.z) / 2);
        root.add(c2);
        if (cb) cb(c2);
      });
    };

    // nền sân gạch + vòng phấn + vết trà (mờ dần ra sân thật, không thấy viền)
    const gndM = mk(new T.MeshLambertMaterial({ map: tex(T, 'h07gnd', 1024, 1024, paintGround), transparent: true, depthWrite: false }));
    const gnd = put(new T.Mesh(geo(T, 'h07gndG', () => new T.PlaneGeometry(18, 18)), gndM), 0, 0.03, 0);
    gnd.rotation.x = -Math.PI / 2; gnd.renderOrder = 1;
    // vòng phấn chắc chắn bằng torus mảnh (hình học thật, khỏi phụ thuộc mipmap)
    const ring = put(new T.Mesh(geo(T, 'h07ringG', () => new T.TorusGeometry(3, 0.045, 6, 48)), mk(new T.MeshBasicMaterial({ color: 0xf2eee2, transparent: true, opacity: 0.5 }))), 0, 0.05, 0);
    ring.rotation.x = Math.PI / 2;

    // mặt tiền nhà ống Hà Nội (ban công, quần áo, biển hàng) + 2 tường hông
    const facM = mk(new T.MeshLambertMaterial({ map: tex(T, 'h07fac', 1024, 416, paintFacade) }));
    const fac = put(new T.Mesh(geo(T, 'h07facG', () => new T.PlaneGeometry(16, 6.5)), facM), -5.6, 3.25, 0);
    fac.rotation.y = Math.PI / 2;
    // nhà ống thật của kho xếp hàng dọc phố (mặt tiền quay ra vòng), thay mặt tiền vẽ
    let signOn = false;
    for (const [hs, hn] of [[-4.64, 'kho/nha_ong3'], [0, 'kho/nha_ong1'], [4.64, 'kho/nha_ong4']]) {
      plant(hn, 0, 0, hs, Math.PI / 2, (c2) => {
        if (!c2 || hDisposed) return;
        fac.visible = false;
        const bb = new T.Box3().setFromObject(c2);
        c2.position.x = -6.2 - bb.min.x;
        if (!signOn) {
          signOn = true;
          const sg = put(new T.Mesh(geo(T, 'h07signG', () => new T.PlaneGeometry(2.6, 0.6)),
            mk(new T.MeshLambertMaterial({ map: tex(T, 'h07sign', 1024, 236, (c, w, h) => paintBanner(c, w, h, '#20456b', '#ffd27a', 'NƯỚC BÀ TƯ · TRÀ ĐÁ')) }))),
            -6.08, 2.9, hs);
          sg.rotation.y = Math.PI / 2;
        }
      });
    }
    const sideT = tex(T, 'h07side', 512, 256, paintSide);
    // emissiveMap giữ cho tường hông ấm đúng màu vẽ, không bị ánh nguội kéo xám
    const sideM = mk(new T.MeshLambertMaterial({ map: sideT, emissive: 0xffffff, emissiveMap: sideT, emissiveIntensity: 0.38 }));
    const sideG = geo(T, 'h07sideG', () => new T.PlaneGeometry(15, 6.5));
    put(new T.Mesh(sideG, sideM), 0, 3.25, -7.8);
    put(new T.Mesh(sideG, sideM), 0, 3.25, 7.8).rotation.y = Math.PI;

    // tivi quán: khung tối + màn hình tự vẽ trận đấu (MeshBasic tự sáng, không đèn)
    const bez = put(new T.Mesh(geo(T, 'h07bezG', () => new T.BoxGeometry(0.16, 2.1, 3.6)), mk(new T.MeshLambertMaterial({ color: 0x23262b }))), -5.42, 3.3, -3.0);
    if (!MATCH.cv) {
      MATCH.cv = document.createElement('canvas');
      MATCH.cv.width = 512; MATCH.cv.height = 288;
      MATCH.ctx = MATCH.cv.getContext('2d');
      paintMatch(MATCH.ctx, 512, 288, 0);
    }
    let mTex = TEX.get('h07tv');
    if (!mTex) { mTex = new T.CanvasTexture(MATCH.cv); mTex.userData.shared = true; mTex.anisotropy = 4; TEX.set('h07tv', mTex); }
    const scr = put(new T.Mesh(geo(T, 'h07scrG', () => new T.PlaneGeometry(3.3, 1.85)), mk(new T.MeshBasicMaterial({ map: mTex }))), -5.32, 3.3, -3.0);
    scr.rotation.y = Math.PI / 2;
    // màn chiếu kho (man_chieu) thay khung tivi; mặt trận đấu tự vẽ trải lên màn
    plant('kho/man_chieu', -5.5, 0, -3.0, 0, (c2) => {
      if (!c2 || hDisposed) return;
      bez.visible = false;
      scr.geometry = geo(T, 'h07scr2G', () => new T.PlaneGeometry(4.05, 1.8));
      scr.position.set(-5.36, 1.32, -3.0);
    });

    // 2 băng rôn chữ từ đề bài / tên quán
    const banG = geo(T, 'h07banG', () => new T.PlaneGeometry(4.2, 0.85));
    // canvas 1024 cho vừa chữ (bản 512 trước đây làm chữ "CƯỚP GHẾ XEM BÓNG" tràn mép)
    const b1 = put(new T.Mesh(banG, mk(new T.MeshLambertMaterial({ map: tex(T, 'h07ban1', 1024, 104, (c, w, h) => paintBanner(c, w, h, '#c0392b', '#ffe9a8', 'CƯỚP GHẾ XEM BÓNG')) }))), -5.5, 4.1, 4.6);
    const b2 = put(new T.Mesh(banG, mk(new T.MeshLambertMaterial({ map: tex(T, 'h07ban2', 1024, 104, (c, w, h) => paintBanner(c, w, h, '#20456b', '#ffd27a', 'QUÁN NƯỚC BÀ TƯ')) }))), -5.5, 4.1, -4.6);
    b1.rotation.y = Math.PI / 2; b2.rotation.y = Math.PI / 2;

    // VÒNG 2 fix 5: hàng nhà ống + mặt tiền vẽ nhìn nghiêng vẫn ra "bìa" — phủ
    // phía trước bằng mô hình kho: quán cũ + sạp rau (quán), bụi tre (cây),
    // xe máy đỗ (moto_to). Không đèn thật, không Box/Sphere mới; prop visual
    // thuần nên không đụng luật va chạm của core. cb(null) giữ nguyên mặt tiền.
    // (vòng 3: s ±5.9..7.6 rơi vào mép màn sau cụm chỉ số / mini-map nên không
    //  thấy trong khung hình → kéo về hành lang nhìn được s ∈ [-4.6, +4.4];
    //  moto_to gọi 3 lần chỉ cb lần đầu (muon.get gộp theo tên) và vẫn không
    //  thấy trong khung → thay bằng xe đỗ kho riêng từng tên.)
    // Vòng 4: đo lại trục — local x = lat (gần/xa camera), local z = s
    // (trái/phải màn hình). Prop đặt lat ≈ -5 nhưng s ±3.9..4.3 rơi vào hai góc
    // x≈250/x≈700 bị mini-map + người đứng che → trải đều s ∈ [-3.2, +3.0] ở
    // dải xa lat ≈ -5..-5.3 (hành lang mở x≈280..630, y≈20..150); moto_to
    // kéo lat về -4.5 cho to hơn; bỏ xe_do_nuong (trùng vùng với hang_rao).
    plant('kho/xe_day_quan', -5.1, 0, -1.8, Math.PI / 2.6, null);
    plant('kho/cho_rau', -5.0, 0, -0.5, Math.PI / 2, null);
    plant('moto_to', -4.5, 0, 0.9, Math.PI / 1.75, null);
    plant('kho/bui_tre', -5.0, 0, 1.8, 0.2, null);
    plant('kho/hang_rao', -4.9, 0, 3.0, 0.7, null);

    // dây đèn + bóng màu (instanced, tự sáng) — fallback, thay bằng kho/den_day khi load được
    const wireL = new T.LineSegments(geo(T, 'h07wireG', () => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(wirePts, 3));
      return g;
    }), mk(new T.LineBasicMaterial({ color: 0x33302c })));
    root.add(wireL);
    const bulbs = new T.InstancedMesh(geo(T, 'h07bulbG', () => new T.SphereGeometry(0.06, 6, 4)), mk(new T.MeshBasicMaterial({ color: 0xffffff })), bulbPos.length);
    const cc = new T.Color(), BCOL = [0xffd27a, 0xff6b57, 0x7ee081, 0x6ab7ff, 0xf2b632];
    bulbPos.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); bulbs.setMatrixAt(i, m4); bulbs.setColorAt(i, cc.setHex(BCOL[i % 5])); });
    bulbs.instanceMatrix.needsUpdate = true;
    if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    root.add(bulbs);
    // đèn dây kho: 3 nhịp ngắn vắt ngang góc trà đá, vàng ấm đúng buổi tối trước giờ bóng
    let lightsOn = false;
    for (const [ls, ly] of [[-4.4, 3.15], [-0.2, 3.35], [3.9, 3.05]]) {
      plant('kho/den_day', -4.4, ly, ls, Math.PI / 2, (c2) => {
        if (!c2 || hDisposed || lightsOn) return;
        lightsOn = true;
        wireL.visible = false; bulbs.visible = false;
      });
    }

    // quầy trà đá của bà Tư: thân + mặt + phích nước + cốc instanced (fallback của kho/thung_go)
    const cnt = put(new T.Mesh(geo(T, 'h07cntG', () => new T.BoxGeometry(0.85, 1.0, 2.6)), mk(new T.MeshLambertMaterial({ color: 0x8a6236 }))), -4.7, 0.5, -3.0);
    const cntT = put(new T.Mesh(geo(T, 'h07cntTG', () => new T.BoxGeometry(1.05, 0.06, 2.8)), mk(new T.MeshLambertMaterial({ color: 0xa87c4a }))), -4.68, 1.03, -3.0);
    const therm = put(new T.Mesh(geo(T, 'h07thG', () => new T.CylinderGeometry(0.09, 0.1, 0.44, 10)), mk(new T.MeshLambertMaterial({ color: 0xc0392b }))), -4.75, 1.28, -3.95);
    const glasses = new T.InstancedMesh(geo(T, 'h07glG', () => new T.CylinderGeometry(0.045, 0.035, 0.13, 8)), mk(new T.MeshLambertMaterial({ color: 0xd8ecd0 })), 6);
    for (let i = 0; i < 6; i++) { m4.makeTranslation(-4.62, 1.125, -2.1 - i * 0.36); glasses.setMatrixAt(i, m4); }
    glasses.instanceMatrix.needsUpdate = true;
    root.add(glasses);
    // thùng gỗ kho thay quầy Box/Cylinder; ấm trà + cốc trà kho đặt lên mặt thùng
    plant('kho/thung_go', -4.7, 0, -3.0, Math.PI / 2, (crate) => {
      if (!crate || hDisposed) return;
      cnt.visible = false; cntT.visible = false; therm.visible = false; glasses.visible = false;
      const ty = new T.Box3().setFromObject(crate).max.y;
      plant('kho/am_tra', -4.72, ty, -3.62, 0, null);
      plant('kho/coc_tra', -4.68, ty, -2.62, 0, null);
      plant('kho/coc_tra', -4.74, ty, -2.36, 0.7, null);
    });

    // người xem: bà Tư sau quầy + 3 khán giả áo cổ vũ (K.realPerson; story
    // thêm bằng addProp nên cleanupMission tự xoá, cast tự dispose rig)
    const people = [];
    const addPerson = (shirt, who, lat, s) => {
      let g = null;
      try { if (K.realPerson) g = K.realPerson(shirt, who); } catch (e) { g = null; }
      if (!g) return;
      const w = opts.wl(lat, 0, s);
      if (K.addProp) K.addProp(g, w.x, w.z); else { g.position.set(w.x, w.y, w.z); root.add(g); }
      g.rotation.y = Math.atan2(O.x - w.x, O.z - w.z);
      people.push({ g, lat, s, baseY: g.position.y, hopT: 0, dur: 0.55 });
    };
    addPerson(0x8d5a97, 'Bà Tư', -5.35, -2.4);
    addPerson(0xd9342b, 'Hội fan', -4.5, 1.2);
    addPerson(0xe04b3a, 'Dân đỏ', -4.75, 2.9);
    addPerson(0xf2a65a, 'Nhóm khách', -4.35, 4.4);
    const hop = (dur) => { for (const p of people) { p.hopT = dur; p.dur = dur; } };

    // bóng đốm dưới chân mọi thứ (instanced, 1 draw): ghế + người chạy + Béo + khách
    const NB = 14;
    const blobs = new T.InstancedMesh(geo(T, 'h07blobG', () => {
      const g = new T.CircleGeometry(0.42, 10); g.rotateX(-Math.PI / 2); return g;
    }), mk(new T.MeshBasicMaterial({ map: tex(T, 'h07blob', 128, 128, paintBlob), transparent: true, depthWrite: false })), NB);
    blobs.renderOrder = 2; blobs.frustumCulled = false;
    root.add(blobs);
    const bq = new T.Quaternion(), bv = new T.Vector3(), bs = new T.Vector3();
    const setBlob = (i, lat, s, k) => {
      bv.set(lat, 0.045, s);
      bs.set(k, k, k);
      m4.compose(bv, bq, bs);
      blobs.setMatrixAt(i, m4);
    };

    // bụi xô ngã / ngồi phịch: 1 pool Points, không tạo object mới mỗi frame
    const DN = 90;
    const dpos = new Float32Array(DN * 3);
    for (let i = 0; i < DN; i++) dpos[i * 3 + 1] = -999;
    const dvel = new Float32Array(DN * 3);
    const dlife = new Float32Array(DN);
    const dustG = new T.BufferGeometry();
    dustG.setAttribute('position', new T.BufferAttribute(dpos, 3));
    const dust = new T.Points(dustG, mk(new T.PointsMaterial({ map: tex(T, 'h07soft', 64, 64, paintSoft), size: 0.34, transparent: true, opacity: 0.7, depthWrite: false })));
    dust.frustumCulled = false;
    root.add(dust);
    let dcur = 0;
    const dustAt = (lat, s, n, spread, up) => {
      for (let i = 0; i < n; i++) {
        const j = (dcur++) % DN, j3 = j * 3;
        dpos[j3] = lat + (rnd0() - 0.5) * spread;
        dpos[j3 + 1] = 0.06 + rnd0() * 0.2;
        dpos[j3 + 2] = s + (rnd0() - 0.5) * spread;
        dvel[j3] = (rnd0() - 0.5) * 1.1;
        dvel[j3 + 1] = up * (0.4 + rnd0() * 0.8);
        dvel[j3 + 2] = (rnd0() - 0.5) * 1.1;
        dlife[j] = 0.6 + rnd0() * 0.5;
      }
    };

    let tvAcc = 0.13;
    const update = (dt, G) => {
      // màn hình tivi vẽ lại ~8 lần/giây (trận đấu chạy theo sin)
      tvAcc += dt;
      if (tvAcc >= 0.12) {
        tvAcc = 0; MATCH.t += 0.12;
        paintMatch(MATCH.ctx, 512, 288, MATCH.t);
        mTex.needsUpdate = true;
      }
      // bóng đốm: ghế → người chạy → Béo → khách
      let bi = 0;
      if (G && G.chairs) for (const c of G.chairs) { if (bi < 4 && c) setBlob(bi++, c.lat, c.s, 0.8); }
      if (G && G.players) for (const p of G.players) {
        if (bi >= 9) break;
        setBlob(bi++, p.rad * Math.sin(p.ang), p.rad * Math.cos(p.ang), (p.state === 'run' || p.state === 'dash') ? 0.9 : 0.8);
      }
      if (opts.beo && bi < 10) { const l = local(opts.beo.position.x, opts.beo.position.z); setBlob(bi++, l.lat, l.s, 1.1); }
      for (const p of people) { if (bi >= NB) break; setBlob(bi++, p.lat, p.s, 0.9); }
      for (; bi < NB; bi++) setBlob(bi, 0, 0, 0);
      blobs.instanceMatrix.needsUpdate = true;
      // bụi
      let any = false;
      for (let i = 0; i < DN; i++) {
        if (dlife[i] <= 0) continue;
        any = true;
        dlife[i] -= dt;
        const j3 = i * 3;
        dpos[j3] += dvel[j3] * dt; dpos[j3 + 1] += dvel[j3 + 1] * dt; dpos[j3 + 2] += dvel[j3 + 2] * dt;
        dvel[j3] *= 0.93; dvel[j3 + 2] *= 0.93;
        dvel[j3 + 1] = dvel[j3 + 1] * 0.94 + 0.25 * dt;
        if (dlife[i] <= 0) dpos[j3 + 1] = -999;
      }
      if (any) dustG.attributes.position.needsUpdate = true;
      // khách nhảy lên khi nhạc tắt / hết vòng / thắng
      for (const p of people) {
        if (p.hopT > 0) {
          p.hopT -= dt;
          const k = 1 - Math.max(0, p.hopT) / p.dur;
          p.g.position.y = p.baseY + Math.sin(k * Math.PI) * 0.26;
          if (p.hopT <= 0) p.g.position.y = p.baseY;
        }
      }
    };

    const event = (ev, G) => {
      if (!G) return;
      if (ev.t === 'push') {
        const p = G.players && G.players[0];
        if (p) dustAt(p.rad * Math.sin(p.ang), p.rad * Math.cos(p.ang), 12, 1.2, 1.1);
      } else if (ev.t === 'slip' || ev.t === 'sit') {
        const p = G.players && G.players[ev.who];
        const ci = p ? (p.chair >= 0 ? p.chair : p.target) : -1;
        const c = (ci >= 0 && G.chairs[ci]) || (G.chairs && G.chairs[0]);
        if (c) dustAt(c.lat, c.s, ev.t === 'slip' ? 16 : 6, 1.5, ev.t === 'slip' ? 1.3 : 0.7);
      } else if (ev.t === 'musicOff') hop(0.5);
      else if (ev.t === 'roundWin') hop(0.6);
      else if (ev.t === 'win') hop(0.9);
    };

    const dispose = () => {
      hDisposed = true; // chặn callback plant() đến muộn sau khi rời mission
      for (const m of mats) { try { m.dispose(); } catch (e) { /* không chặn cleanup */ } }
      mats.length = 0;
      try { bulbs.dispose(); glasses.dispose(); blobs.dispose(); } catch (e) { /* ignore */ }
      try { dustG.dispose(); } catch (e) { /* ignore */ }
      // geo/vải canvas shared giữ trong cache module (10 lượt vào/ra không phình)
    };

    return { update, event, dispose };
  };

  return { tex, geo, paintMatch, paintGround, paintSide, paintBanner, build };
})();