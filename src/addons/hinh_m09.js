// hinh_m09.js —dep09: lớp hình cho ch2m9 "GOAT là ai?" (VIEC vòng 2).
// Additive: goat_scene.js mount() gọi hinhM09(K, ctx, H) một lần; module tự
// thêm đồ vào H.root và tự đăng ký frame hook (ctx.addons) để diễn hoạt theo
// đồng hồ thật, đọc H.st (act/landAt) nên không đụng vào step() của goat_scene.
// v2 (VIEC vòng 2):
//  - máy quay thoại PAN MƯỢT tới người nói (không cắt giật): goat_scene đã dò
//    góc sạch bằng raycast (chooseStage/bestAngle) nên ở đây chỉ cần lerp;
//  - hơi nước bốc từ TAI hai fan, mặt đỏ dần theo cơn cãi (heat tích tụ);
//  - camera lượt nhảy hạ thấp + xoay nhè nhẹ theo cú nhảy;
//  - bụi toả vòng khi tiếp đất;
//  - giấu thẻ radio + bảng nhiệm vụ khi đang thoại (hết thoại hiện lại).
// Mọi thứ bọc try/catch — hỏng cũng không làm kẹt nhiệm vụ.
// Không dùng các cú pháp bundler cấm; không gọi mạng/tệp ngoài.

const TEX = {};   // canvas texture dùng chung (<=1024), tạo một lần

function steamTex(T3) {
  if (TEX.steam) return TEX.steam;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  rg.addColorStop(0, 'rgba(255,255,255,0.85)');
  rg.addColorStop(0.5, 'rgba(255,250,240,0.35)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  TEX.steam = new T3.CanvasTexture(c);
  return TEX.steam;
}

function crackTex(T3) {
  if (TEX.crack) return TEX.crack;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(30,26,22,0.9)'; g.lineCap = 'round';
  // tia nứt từ tâm + các nhánh phụ
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + (i % 3) * 0.2;
    g.lineWidth = 3 - (i % 3);
    g.beginPath(); g.moveTo(128, 128);
    let x = 128, y = 128, ang = a;
    for (let s = 0; s < 4; s++) {
      ang += (Math.sin(i * 7 + s * 3) * 0.5);
      x += Math.cos(ang) * (14 + s * 6); y += Math.sin(ang) * (14 + s * 6);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  TEX.crack = new T3.CanvasTexture(c);
  return TEX.crack;
}

export function hinhM09(K, ctx, H) {
  try {
    const T3 = K.THREE;
    const root = H.root;
    const rp = root.position;
    const yaw0 = root.rotation.y;
    const cY = Math.cos(yaw0), sY = Math.sin(yaw0);
    // toạ độ cục bộ của quán -> toạ độ thế giới (root.position + xoay theo yaw)
    const l2w = (lx, ly, lz) => [rp.x + lx * cY + lz * sY, rp.y + ly, rp.z - lx * sY + lz * cY];

    // ---- mặt đỏ + hơi bốc từ tai hai fan (tinh thần "nóng mặt") ----
    // Rí Con ĐỨNG chống bàn nên đầu cao ~1.5 m; Râu Con NGỒI nên đầu ~1.18 m.
    const fans = [];
    for (const p of [H.ro, H.m10]) {
      const headY = (p === H.ro) ? 1.5 : 1.18;
      const grp = new T3.Group();
      // vệt mặt đỏ (quyết liệt) — opacity tích dần theo heat của cơn cãi
      const face = new T3.Mesh(
        new T3.SphereGeometry(0.115, 10, 8),
        new T3.MeshBasicMaterial({ color: 0xc33a2c, transparent: true, opacity: 0.4 }));
      face.scale.set(1, 0.8, 0.6);
      face.position.set(0, headY - 0.02, 0.12);
      grp.add(face);
      // 4 tờ hơi nước bốc lên từ hai tai (khói bốc khi cãi nhau nảy lửa)
      const steams = [];
      for (let i = 0; i < 4; i++) {
        const side = (i % 2) ? 1 : -1;
        const sp = new T3.Sprite(new T3.SpriteMaterial({
          map: steamTex(T3), transparent: true, opacity: 0.0, depthWrite: false }));
        sp.scale.set(0.3, 0.38, 1);
        sp.position.set(side * 0.13, headY + 0.02, 0);
        sp.userData = { t: i * 0.25, side };
        grp.add(sp); steams.push(sp);
      }
      p.root.add(grp);
      fans.push({ grp, steams, face, headY });
    }
    let heat = 0;   // 0→1 khi cãi nhau ngày càng nóng (mặt đỏ dần)

    // ---- vỡ cốc: mảnh thuỷ tinh + nước + đá bay khi đập bàn (slam) ----
    const shards = [];
    const shardMat = new T3.MeshLambertMaterial({ color: 0xbfe6ef, transparent: true, opacity: 0.85 });
    const waterMat = new T3.MeshLambertMaterial({ color: 0x7fb6d9, transparent: true, opacity: 0.8 });
    const iceMat = new T3.MeshLambertMaterial({ color: 0xeaf6fb, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 14; i++) {
      const isIce = i % 5 === 0, isWater = i % 2 === 0 && !isIce;
      const geo = isIce ? new T3.BoxGeometry(0.035, 0.035, 0.035)
        : isWater ? new T3.SphereGeometry(0.02, 6, 5)
          : new T3.TetrahedronGeometry(0.035);
      const m = new T3.Mesh(geo, isIce ? iceMat : isWater ? waterMat : shardMat);
      m.visible = false;
      m.userData = { v: new T3.Vector3(), spin: new T3.Vector3(), t: -1 };
      root.add(m); shards.push(m);
    }
    let burstT = -1;

    // ---- vết nứt gạch khi tiếp đất (landing) ----
    const crack = new T3.Mesh(
      new T3.PlaneGeometry(1.5, 1.5),
      new T3.MeshBasicMaterial({ map: crackTex(T3), transparent: true, opacity: 0.0, depthWrite: false }));
    crack.rotation.x = -Math.PI / 2;
    crack.position.set(H.ro.x, 0.012, H.ro.z + 0.2);
    crack.visible = false;
    root.add(crack);
    let crackT = -1;

    // ---- bụi toả vòng khi Rí Con đáp đất (VIEC vòng 2 #4) ----
    const dust = [];
    for (let i = 0; i < 10; i++) {
      const sp = new T3.Sprite(new T3.SpriteMaterial({
        map: steamTex(T3), color: 0xd9d2c4, transparent: true, opacity: 0.0, depthWrite: false }));
      sp.scale.set(0.28, 0.28, 1);
      sp.visible = false;
      sp.userData = { a: (i / 10) * Math.PI * 2 + Math.random() * 0.4 };
      root.add(sp); dust.push(sp);
    }
    let dustT = -1;

    // ---- UI: đang thoại thì giấu bảng nhiệm vụ + thẻ radio (không che thoại) ----
    const uiRadio = [];
    const uiHide = () => {
      try {
        if (document && document.body) document.body.classList.add('st-ask');
        const kids = document.body.children;
        for (let i = 0; i < kids.length; i++) {
          const el = kids[i], s = el && el.style;
          // thẻ radio: div position:fixed, top:214px, z-index:45 (radio.js)
          if (s && s.position === 'fixed' && s.zIndex === '45' && s.top === '214px' && uiRadio.indexOf(el) < 0) {
            uiRadio.push(el); el.style.display = 'none';
          }
        }
      } catch (e) { /* headless */ }
    };
    const uiRestore = () => {
      try {
        if (document && document.body) document.body.classList.remove('st-ask');
        for (const el of uiRadio) if (el && el.style) el.style.display = '';
        uiRadio.length = 0;
      } catch (e) { /* headless */ }
    };

    // ---- máy quay: lerp mượt, pan tới người nói khi thoại ----
    // goat_scene.chooseStage đã chọn góc sạch cột đèn bằng raycast (H.cam,
    // H.camJump) nên ở đây không dò lại — chỉ làm chuyển động camera mượt.
    const camTo = (c) => ({ p: c.p.slice(), l: c.l.slice() });
    let camCur = null;      // camera đang hiện (đã lerp)
    let relT = -1;          // >=0: đang trả mượt về máy quay nhiệm vụ H.cam
    let jumpInit = false;   // đã lấy góc máy quay từ H.camJump chưa
    let jA0 = 0, jDist = 3.4, jY = 1.05;
    let lastT = 0;
    const talk = { on: false };

    const addon = {
      id: 'hinh_m09',
      frame: () => {
        try {
          const stw = H.st || {};
          const inGoat = stw.part === 'row' || stw.part === 'jump';
          let ph = '';
          try { ph = (H.ctx.story && H.ctx.story.debug && H.ctx.story.debug.info) ? H.ctx.story.debug.info().phase : ''; } catch (e) { ph = ''; }
          const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
          const dt = lastT ? Math.min((now - lastT) / 1000, 0.1) : 0.016;
          lastT = now;
          const st = H.st || {};
          // ---- camera ----
          const talking = inGoat && ph === 'talk';
          if (talking) {
            talk.on = true; relT = -1;
            uiHide();   // gọi mỗi khung: thẻ radio có thể tạo muộn
            if (!camCur) camCur = camTo(H.cam);
            // pan tới người nói: slam → Rí Con (đứng), pointMe → Râu Con (ngồi)
            let tl, sh;
            if (st.act === 'slam') { tl = l2w(H.ro.x, 1.42, H.ro.z); sh = H.ro.x * 0.3; }
            else if (st.act === 'pointMe') { tl = l2w(H.m10.x, 1.1, H.m10.z); sh = H.m10.x * 0.3; }
            else { tl = l2w(0, 0.95, 0.05); sh = 0; }
            const tp = [H.cam.p[0] + cY * sh, H.cam.p[1], H.cam.p[2] - sY * sh];
            const k = Math.min(1, dt * 2.2);
            for (let i = 0; i < 3; i++) {
              camCur.p[i] += (tp[i] - camCur.p[i]) * k;
              camCur.l[i] += (tl[i] - camCur.l[i]) * k;
            }
            H.ctx.freeCam = { p: camCur.p, l: camCur.l, goat: true };
          } else if (talk.on) {
            talk.on = false; uiRestore(); relT = 0;
          }
          // lượt nhảy: máy thấp, xoay nhè nhẹ theo cú nhảy (không cắt giật)
          if (stw.part === 'jump' && H.mode === 'jump') {
            if (!jumpInit) {
              jumpInit = true; relT = -1;
              const cj = H.camJump || H.cam;
              jA0 = Math.atan2(cj.p[2] - cj.l[2], cj.p[0] - cj.l[0]);
              jDist = Math.hypot(cj.p[0] - cj.l[0], cj.p[2] - cj.l[2]) || 3.4;
              jY = cj.p[1];
              if (!camCur) camCur = camTo(cj);
            }
            const jA = jA0 + Math.sin((H.modeT || 0) * 0.9) * 0.22;
            const tp = [rp.x + Math.cos(jA) * jDist, jY, rp.z + Math.sin(jA) * jDist];
            const tl = [rp.x, rp.y + 0.95, rp.z];
            const k = Math.min(1, dt * 3.0);
            for (let i = 0; i < 3; i++) {
              camCur.p[i] += (tp[i] - camCur.p[i]) * k;
              camCur.l[i] += (tl[i] - camCur.l[i]) * k;
            }
            H.ctx.freeCam = { p: camCur.p, l: camCur.l, goat: true };
          } else if (jumpInit) {
            jumpInit = false; if (relT < 0) relT = 0;
          }
          if (relT >= 0 && camCur) {   // trả mượt về máy quay nhiệm vụ rồi buông
            relT += dt;
            const k = Math.min(1, dt * 2.5);
            for (let i = 0; i < 3; i++) {
              camCur.p[i] += (H.cam.p[i] - camCur.p[i]) * k;
              camCur.l[i] += (H.cam.l[i] - camCur.l[i]) * k;
            }
            H.ctx.freeCam = { p: camCur.p, l: camCur.l, goat: true };
            if (relT > 1.2) relT = -1;
          }
          // ---- mặt đỏ dần theo cơn cãi + hơi bốc từ tai ----
          if (inGoat && (st.act === 'slam' || st.act === 'pointMe')) heat = Math.min(1, heat + dt * 0.06);
          for (const f of fans) {
            for (const sp of f.steams) {
              sp.userData.t += dt;
              const u = (sp.userData.t % 1.0);
              const sd = sp.userData.side;
              sp.position.y = f.headY + 0.02 + u * 0.55;          // bốc lên
              sp.position.x = sd * (0.13 + u * 0.12);              // lan ra ngoài tai
              sp.material.opacity = 0.75 * Math.sin(Math.PI * Math.min(1, u)) * (0.45 + 0.55 * heat);
              sp.material.rotation += dt * 0.6;
            }
            f.face.material.opacity = 0.35 + 0.45 * heat + 0.08 * Math.sin(H.t * 6);
          }
          // đập bàn -> vỡ cốc 1 lần
          if (st.act === 'slam' && burstT < 0) {
            burstT = 0;
            for (const m of shards) {
              const g = H.glasses[(Math.random() > 0.5 ? 0 : 1)] || H.glasses[0];
              m.position.copy(g.position);
              m.visible = true;
              m.userData.t = 0;
              m.userData.v.set((Math.random() - 0.5) * 2.2, 1.6 + Math.random() * 1.6, (Math.random() - 0.5) * 2.2);
              m.userData.spin.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
            }
          }
          if (burstT >= 0) {
            burstT += dt;
            let alive = 0;
            for (const m of shards) {
              if (!m.visible) continue;
              m.userData.t += dt;
              m.userData.v.y -= 6.5 * dt;
              m.position.addScaledVector(m.userData.v, dt);
              m.rotation.x += m.userData.spin.x * dt;
              m.rotation.y += m.userData.spin.y * dt;
              if (m.position.y < 0.02) { m.position.y = 0.02; m.userData.v.y *= -0.3; m.userData.v.x *= 0.6; m.userData.v.z *= 0.6; }
              m.material.opacity = Math.max(0, 0.85 - burstT * 0.7);
              if (burstT > 1.3) m.visible = false; else alive++;
            }
            if (!alive) burstT = -1;
          }
          // tiếp đất -> nứt gạch + bụi toả vòng
          if (st.landAt != null && crackT < 0) {
            crackT = 0; crack.visible = true;
            dustT = 0;
            for (const sp of dust) sp.visible = true;
          }
          if (crackT >= 0) {
            crackT += dt;
            crack.material.opacity = Math.min(0.9, crackT * 3);
            const s = 0.6 + Math.min(1, crackT * 2) * 0.5;
            crack.scale.set(s, s, 1);
          }
          if (dustT >= 0) {
            dustT += dt;
            const u = Math.min(1, dustT / 1.2);
            for (const sp of dust) {
              const a = sp.userData.a;
              const r = 0.15 + u * 0.95;
              sp.position.set(H.ro.x + Math.cos(a) * r, 0.06 + u * 0.14, H.ro.z + Math.sin(a) * r);
              const s = 0.24 + u * 0.4;
              sp.scale.set(s, s, 1);
              sp.material.opacity = 0.7 * (1 - u);
            }
            if (u >= 1) { dustT = -1; for (const sp of dust) sp.visible = false; }
          }
        } catch (e) { /* không bao giờ làm kẹt game */ }
      },
    };
    ctx.addons.push(addon);
    H.hinh = { fans, shards, crack, dust, addon, talk, uiRestore };
  } catch (e) {
    if (typeof console !== 'undefined') console.warn('hinh_m09:', e && e.message);
  }
}