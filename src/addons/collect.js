// collect.js — open-world side activities (no keys needed):
//   1. "Tem Hà Nội xưa": 30 hidden old-Hanoi postage stamps (one InstancedMesh).
//      Ride or walk within 2 m to collect; money reward, milestones at 10/20/30.
//   2. "Camera phạt nguội": 6 roadside speed cameras on the longest roads. Passing
//      one in a vehicle snaps your speed (personal best per camera); above
//      100 km/h a small fine + a little police heat.
//   3. "Đường đua thời gian": time trials between landmarks. Drive through the
//      golden start gate, then through each cyan gate; best time is saved.
//      (Stunt ramps were not possible: vehicles are glued to city.groundY.)
// Progress persists in localStorage 'hanoi36_collect'.
const SAVE_KEY = 'hanoi36_collect';
const PICK_R = 2.0;           // stamp pickup radius (m)
const CAM_R = 8.0;            // speed-camera trigger radius (m)
const CAM_MIN = 20 / 3.6;     // below this speed a camera does not bother (m/s)
const FINE_KMH = 100;
const FINE = 30000;
const STAMP_REWARD = 20000;
const MILESTONES = { 10: 100000, 20: 200000, 30: 500000 };
const GATE_R = 9.0;

// Hand-picked stamp spots [x, z, vi hint]; validated + nudged at boot so none
// sits inside a collider or in water. y follows city.groundY (bridge decks).
const SPOTS = [
  [413, -184], [630, -339], [785, -494], [475, -60], [320, -463],   // Old Quarter
  [560, -760], [560, -900],                                          // Train Street
  [1100, -160], [1250, -160], [1420, -60],                           // Long Bien deck + east bank
  [238, 110], [-8, 232], [-245, 101], [-160, -188],                  // Hoan Kiem ring / shore
  [55, -22],                                                         // Thê Húc bridge
  [-120, -620], [-560, -250], [-1000, -620],                         // West Lake ring
  [-225, -415],                                                      // Tran Quoc causeway
  [-620, -70], [-430, 120],                                          // Ba Dinh
  [0, 760], [-400, 760],                                             // southern ring road
  [480, 460], [600, 700], [720, 820], [840, 940], [900, 580],        // modern district
  [878, 200], [1000, 300],                                           // arterials
];

const TRIALS = [
  { id: 'lb', vi: 'Hồ Gươm → Cầu Long Biên', en: 'Sword Lake → Long Bien Bridge',
    pts: [[272, 0], [443, -60], [692, -60], [878, -122], [960, -160], [1200, -160], [1420, -100]] },
  { id: 'ring', vi: 'Vành đai phía Nam', en: 'Southern ring road',
    pts: [[-400, 760], [100, 760], [540, 760], [1000, 760], [1000, 300]] },
];

function fmtMoney(n) { return Math.round(n).toLocaleString('vi-VN') + 'đ'; }
function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

export function create(ctx) {
  const THREE = ctx.THREE;
  const city = ctx.city;
  if (!city || !ctx.player) return null;
  const gy = (x, z) => (typeof city.groundY === 'function' ? city.groundY(x, z) : 0);

  // ---------------- persistence ----------------
  let save = { got: [], cam: {}, tt: {} };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s) save = { got: Array.isArray(s.got) ? s.got : [], cam: s.cam || {}, tt: s.tt || {} };
  } catch { /* fresh */ }
  const got = new Set(save.got);
  function persist() {
    save.got = [...got];
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ }
  }

  // ---------------- spot validation ----------------
  function spotOK(x, z) {
    const y = gy(x, z);
    if (typeof city.waterAt === 'function' && city.waterAt(x, z, y)) return false;
    const bs = city.colliders && city.colliders.query ? city.colliders.query(x, z, 1.2) : [];
    for (const b of bs) if (b.maxy > y + 0.15 && b.miny < y + 2.2) return false;
    return true;
  }
  function settle(x, z) {
    if (spotOK(x, z)) return { x, z, moved: 0 };
    for (let r = 2; r <= 30; r += 2) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r;
        if (spotOK(nx, nz)) return { x: nx, z: nz, moved: r };
      }
    }
    return { x, z, moved: -1 };   // no valid spot found (test flags it)
  }
  const stamps = SPOTS.map((p, i) => {
    const s = settle(p[0], p[1]);
    return { id: i, x: s.x, z: s.z, y: gy(s.x, s.z) + 1.1, moved: s.moved };
  });

  // ---------------- stamp visuals: ONE InstancedMesh ----------------
  const cv = document.createElement('canvas');
  cv.width = 96; cv.height = 120;
  {
    const g = cv.getContext('2d');
    g.fillStyle = '#f6eed8'; g.fillRect(0, 0, 96, 120);
    // perforated edge
    g.globalCompositeOperation = 'destination-out';
    for (let x = 4; x < 96; x += 8) { g.beginPath(); g.arc(x, 0, 3, 0, 7); g.arc(x, 120, 3, 0, 7); g.fill(); }
    for (let y = 4; y < 120; y += 8) { g.beginPath(); g.arc(0, y, 3, 0, 7); g.arc(96, y, 3, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#b8322a'; g.fillRect(9, 9, 78, 102);
    g.fillStyle = '#ffd34a';
    g.beginPath();                                   // star
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 9 : 22, a = -Math.PI / 2 + k * Math.PI / 5;
      g.lineTo(48 + Math.cos(a) * r, 46 + Math.sin(a) * r);
    }
    g.closePath(); g.fill();
    g.font = 'bold 13px sans-serif'; g.textAlign = 'center';
    g.fillText('HÀ NỘI', 48, 86);
    g.font = 'bold 11px sans-serif'; g.fillText('12 xu', 48, 102);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const stampGeo = new THREE.BoxGeometry(0.62, 0.78, 0.04);
  const stampMat = new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.85,
    roughness: 0.6, metalness: 0, alphaTest: 0.5,
  });
  const inst = new THREE.InstancedMesh(stampGeo, stampMat, stamps.length);
  inst.name = 'collect-stamps';
  inst.userData.noCast = true;
  inst.frustumCulled = false;
  ctx.scene.add(inst);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3();
  const _s = new THREE.Vector3(), _e = new THREE.Euler(), _zero = new THREE.Vector3(0, 0, 0);
  let animT = 0;
  function placeStamps() {
    for (const st of stamps) {
      if (got.has(st.id)) { _m.compose(_p.set(st.x, -50, st.z), _q.identity(), _zero); }
      else {
        _e.set(0, animT * 1.6 + st.id, 0.12);
        _q.setFromEuler(_e);
        _p.set(st.x, st.y + Math.sin(animT * 2.2 + st.id * 1.3) * 0.18, st.z);
        _s.set(1, 1, 1);
        _m.compose(_p, _q, _s);
      }
      inst.setMatrixAt(st.id, _m);
    }
    inst.instanceMatrix.needsUpdate = true;
  }
  placeStamps();

  // sparkle burst (one reusable Points object)
  const NSP = 48;
  const spPos = new Float32Array(NSP * 3), spDir = new Float32Array(NSP * 3);
  for (let i = 0; i < NSP; i++) {
    const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u);
    const sp = 2 + Math.random() * 3;
    spDir[i * 3] = Math.cos(a) * r * sp; spDir[i * 3 + 1] = Math.abs(u) * sp + 1.5; spDir[i * 3 + 2] = Math.sin(a) * r * sp;
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const spMat = new THREE.PointsMaterial({ color: 0xffd860, size: 0.28, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.Points(spGeo, spMat);
  sparks.visible = false; sparks.frustumCulled = false; sparks.userData.noCast = true;
  ctx.scene.add(sparks);
  let spT = -1, spX = 0, spY = 0, spZ = 0;
  function burst(x, y, z) { spX = x; spY = y; spZ = z; spT = 0; sparks.visible = true; }

  // ---------------- tiny WebAudio chimes ----------------
  let ac = null;
  function tone(freqs, dur, vol, wave) {
    if (ctx.audio && ctx.audio.muted) return;
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      let t = ac.currentTime + 0.01;
      for (const f of freqs) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = wave || 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g); g.connect(ac.destination);
        o.start(t); o.stop(t + dur + 0.02);
        t += dur * 0.55;
      }
    } catch { /* audio unavailable */ }
  }

  // ---------------- speed cameras from the road graph ----------------
  const cams = [];
  {
    const R = city.roads;
    const cand = [];
    if (R && R.edges) for (const e of R.edges) {
      if (e.kind === 'lane') continue;
      const a = R.nodes[e.a], b = R.nodes[e.b];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 150) continue;
      cand.push({ a, b, len, w: e.w || 5 });
    }
    cand.sort((p, q) => q.len - p.len);
    for (const c of cand) {
      if (cams.length >= 6) break;
      const dx = (c.b.x - c.a.x) / c.len, dz = (c.b.z - c.a.z) / c.len;
      // slide along the edge from its middle until 35 m either side of the
      // camera is a clear straight run (no pillar / building on the centreline)
      let mx = 0, mz = 0, found = false;
      for (let k = 0; k < 12 && !found; k++) {
        const t = 0.5 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.04;
        mx = c.a.x + (c.b.x - c.a.x) * t; mz = c.a.z + (c.b.z - c.a.z) * t;
        found = true;
        for (let d = -35; d <= 35 && found; d += 2.5) if (!spotOK(mx + dx * d, mz + dz * d)) found = false;
      }
      if (!found) continue;
      if (cams.some((k) => Math.hypot(k.x - mx, k.z - mz) < 250)) continue;
      // keep clear of time-trial gates so starting/racing a trial never snaps a camera
      if (TRIALS.some((t) => t.pts.some((p) => Math.hypot(p[0] - mx, p[1] - mz) < 80))) continue;
      const off = c.w / 2 + 1.4;
      // pole on the side without a collider (prefer right of travel)
      let px = mx + dz * off, pz = mz - dx * off;
      if (!spotOK(px, pz) && spotOK(mx - dz * off, mz + dx * off)) { px = mx - dz * off; pz = mz + dx * off; }
      cams.push({ id: 'c' + cams.length, x: mx, z: mz, y: gy(mx, mz), px, pz, py: gy(px, pz),
        heading: Math.atan2(dx, dz), armed: true, len: Math.round(c.len) });
    }
  }
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.11, 5.2, 8);
  poleGeo.translate(0, 2.6, 0);
  const headGeo = new THREE.BoxGeometry(0.5, 0.42, 0.75);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x8b9097, roughness: 0.5, metalness: 0.6 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5,
    emissive: 0xff2a2a, emissiveIntensity: 0.0 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, Math.max(1, cams.length));
  const heads = new THREE.InstancedMesh(headGeo, headMat, Math.max(1, cams.length));
  poles.count = heads.count = cams.length;
  cams.forEach((c, i) => {
    _q.setFromEuler(_e.set(0, c.heading, 0));
    _m.compose(_p.set(c.px, c.py, c.pz), _q, _s.set(1, 1, 1)); poles.setMatrixAt(i, _m);
    _q.setFromEuler(_e.set(0.25, c.heading + Math.PI, 0));
    _m.compose(_p.set(c.px, c.py + 5.0, c.pz), _q, _s.set(1, 1, 1)); heads.setMatrixAt(i, _m);
  });
  ctx.scene.add(poles, heads);

  // ---------------- time-trial gates ----------------
  for (const t of TRIALS) t.pts = t.pts.map((p) => { const q = settle(p[0], p[1]); return [q.x, q.z]; });
  const gateGeo = new THREE.TorusGeometry(4.2, 0.22, 8, 36);
  const startMat = new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.85 });
  const cpMat = new THREE.MeshBasicMaterial({ color: 0x38e1ff, transparent: true, opacity: 0.85 });
  const startGates = TRIALS.map((t) => {
    const m = new THREE.Mesh(gateGeo, startMat);
    const [x, z] = t.pts[0], [nx, nz] = t.pts[1];
    m.position.set(x, gy(x, z) + 4.4, z);
    m.rotation.y = Math.atan2(nx - x, nz - z);
    m.userData.noCast = true;
    ctx.scene.add(m);
    return m;
  });
  const cpGate = new THREE.Mesh(gateGeo, cpMat);
  cpGate.visible = false; cpGate.userData.noCast = true;
  ctx.scene.add(cpGate);
  let trial = null;              // { t, idx, time }
  const trialArmed = TRIALS.map(() => true);
  function showGate(t, idx) {
    const [x, z] = t.pts[idx];
    const nxt = t.pts[Math.min(idx + 1, t.pts.length - 1)], prv = t.pts[idx - 1];
    const dx = idx + 1 < t.pts.length ? nxt[0] - x : x - prv[0];
    const dz = idx + 1 < t.pts.length ? nxt[1] - z : z - prv[1];
    cpGate.position.set(x, gy(x, z) + 4.4, z);
    cpGate.rotation.y = Math.atan2(dx, dz);
    cpMat.color.setHex(idx === t.pts.length - 1 ? 0x8aff6a : 0x38e1ff);
    cpGate.visible = true;
  }
  function endTrial() { trial = null; cpGate.visible = false; }

  // ---------------- DOM: HUD pill + flash ----------------
  const pill = document.createElement('div');
  pill.className = 'sh-panel';
  pill.id = 'collect-pill';
  pill.style.cssText = 'position:absolute;top:222px;right:12px;padding:5px 11px;font:800 13px system-ui,sans-serif;' +
    'color:#ffd166;letter-spacing:.4px;pointer-events:none;white-space:pre;text-align:right;line-height:1.35';
  const hudRoot = document.getElementById('sh-root') || document.getElementById('ui') || document.body;
  hudRoot.appendChild(pill);
  let pillText = '';
  const flash = document.createElement('div');
  flash.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:45;transition:opacity .35s ease-out';
  document.body.appendChild(flash);
  function doFlash() {
    flash.style.transition = 'none'; flash.style.opacity = '0.85';
    void flash.offsetWidth;   // restart the fade
    flash.style.transition = 'opacity .35s ease-out'; flash.style.opacity = '0';
  }
  let uiT = 0;
  function refreshPill() {
    let s = 'TEM ' + got.size + '/' + stamps.length;
    // LOI #19b: ASCII "Time" instead of the ⏱ glyph — headless/some phones render
    // it as a tofu box "▯" next to the checkpoint counter ("▯ 0:12  1/2")
    if (trial) s += '\nTime ' + fmtTime(trial.time) + '  ' + (trial.idx - 1) + '/' + (trial.t.pts.length - 1);
    if (s !== pillText) { pillText = s; pill.textContent = s; }
  }
  refreshPill();

  // ---------------- map markers (HUD addMapLayer API, when present) ----------------
  // Stamps stay hidden: only uncollected ones within 60 m show, as a faint dot,
  // and only on the minimap (never the big map). Cameras get a small camera
  // icon; the active trial's next gate (or idle start gates) a ring.
  function mapLayer(g, w2m, S, big) {
    const r = Math.max(3, S / 90);
    if (!big) {
      const p = ps();
      g.fillStyle = 'rgba(255,209,102,.4)';
      for (const st of stamps) {
        if (got.has(st.id)) continue;
        const dx = st.x - p.x, dz = st.z - p.z;
        if (dx * dx + dz * dz > 60 * 60) continue;
        const [x, y] = w2m(st.x, st.z); g.beginPath(); g.arc(x, y, r * 0.6, 0, 7); g.fill();
      }
    }
    // speed cameras: white camera on a red badge, with its name written out
    const cr = big ? Math.max(9, S / 58) : Math.max(7, S / 26);
    for (const c of cams) {
      const [x, y] = w2m(c.x, c.z);
      if (x < -cr || y < -cr || x > S + cr || y > S + cr) continue;
      g.fillStyle = '#e02020'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, cr * 0.16);
      g.beginPath(); g.arc(x, y, cr, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#fff';
      g.fillRect(x - cr * 0.62, y - cr * 0.32, cr * 1.24, cr * 0.8);          // body
      g.fillRect(x - cr * 0.3, y - cr * 0.55, cr * 0.5, cr * 0.26);           // viewfinder
      g.fillStyle = '#e02020'; g.beginPath(); g.arc(x, y + cr * 0.08, cr * 0.26, 0, 7); g.fill();  // lens
      g.textBaseline = 'middle';
      if (big) {
        g.textAlign = 'center'; g.fillStyle = '#ff8a80';
        g.font = 'bold ' + Math.round(12 * S / 360 + 5) + 'px sans-serif';
        g.needName = true;                                                     // the HUD placer keeps it clear of street names
        g.fillText('Camera phạt nguội', x, y + cr + 11);
        g.needName = false;
      } else {
        const fs = Math.max(11, Math.round(10 * S / 360 + 4));
        g.font = 'bold ' + fs + 'px sans-serif';
        const tw = g.measureText('Camera').width;
        let lx = x + cr + 3; if (lx + tw > S - 4) lx = x - cr - 3 - tw;
        const ly = Math.min(Math.max(y, fs), S - fs);
        g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.9)';
        g.strokeText('Camera', lx, ly); g.fillStyle = '#ff8a80'; g.fillText('Camera', lx, ly);
      }
    }
    g.lineWidth = Math.max(1.5, r * 0.45);
    if (trial) {
      const [cx, cz] = trial.t.pts[trial.idx], [x, y] = w2m(cx, cz);
      g.strokeStyle = trial.idx === trial.t.pts.length - 1 ? '#8aff6a' : '#38e1ff';
      g.beginPath(); g.arc(x, y, r * 1.3, 0, 7); g.stroke();
    } else {
      g.strokeStyle = '#ffc83a';
      for (const t of TRIALS) {
        const [x, y] = w2m(t.pts[0][0], t.pts[0][1]);
        g.beginPath(); g.arc(x, y, r * 1.2, 0, 7); g.stroke();
      }
    }
  }
  if (ctx.hud && ctx.hud.addMapLayer) ctx.hud.addMapLayer(mapLayer);

  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const ps = () => ctx.player.state;
  function addMoney(n) { const p = ps(); p.money = Math.max(0, (p.money || 0) + n); }
  // Phây social feed (radio-phone addon): optional, guarded
  function feedPost(lines, vars, tag) {
    if (!(ctx.feed && ctx.feed.post)) return;
    const l = lines[Math.floor(Math.random() * lines.length)];
    const f = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    ctx.feed.post(f(l[0]), f(l[1]), tag);
  }
  const FEED_CAM = [
    ['Camera phạt nguội vừa chụp được một xe {kmh} km/h. Ảnh mờ quá, chỉ thấy mỗi vệt khói 💨', 'Speed camera clocked someone at {kmh} km/h. The photo is just a smoke trail 💨'],
    ['Kỷ lục camera mới: {kmh} km/h! Đề nghị trao giải "Tay lái lụa" kèm biên bản phạt 🏅📄', 'New camera record: {kmh} km/h! Award: "Silk hands" plus a ticket 🏅📄'],
    ['Đứng bán xôi cạnh cột camera, vừa nghe "tách" một cái là xe đã mất hút. {kmh} km/h các bác ạ 😳', 'Selling sticky rice next to the camera — "click", and the bike was gone. {kmh} km/h, folks 😳'],
  ];
  const FEED_STAMP = [
    ['Có người đã gom được {n} con tem Hà Nội xưa! Bưu điện Bờ Hồ xin nhận làm con nuôi 📮', 'Someone collected {n} old Hanoi stamps! The Lake post office wants to adopt them 📮'],
    ['{n} con tem rồi đấy, sắp đủ bộ để mở bảo tàng tại gia 🖼️', '{n} stamps already — almost enough for a home museum 🖼️'],
    ['Ông bà mình sưu tầm tem cả đời, bạn này {n} con trong một buổi chiều. Xin bái phục 🙇', 'Grandpa spent a lifetime collecting stamps; this one got {n} in an afternoon. Respect 🙇'],
  ];
  const FEED_TT = [
    ['Kỷ lục mới đường đua "{track}": {time}! Đồng hồ bấm giờ cũng phải xin nghỉ 🏁', 'New record on "{track}": {time}! Even the stopwatch needs a break 🏁'],
    ['{time} cho tuyến "{track}" — nhanh hơn cả shipper giao trà sữa giờ cao điểm 🧋', '{time} on "{track}" — faster than a bubble-tea shipper at rush hour 🧋'],
    ['Hội đua đêm đang họp khẩn: ai vừa phá kỷ lục "{track}" với {time} thế? 🤔', 'Night riders emergency meeting: who just set {time} on "{track}"? 🤔'],
  ];

  // ---------------- logic ----------------
  function collect(st) {
    got.add(st.id);
    persist();
    addMoney(STAMP_REWARD);
    burst(st.x, st.y, st.z);
    tone([1046, 1318, 1568], 0.22, 0.12);
    const n = got.size;
    toast('Tem Hà Nội xưa ' + n + '/' + stamps.length + '  +' + fmtMoney(STAMP_REWARD),
      'Old Hanoi stamp ' + n + '/' + stamps.length, '#ffd166');
    if (MILESTONES[n]) {
      addMoney(MILESTONES[n]);
      tone([784, 988, 1175, 1568], 0.3, 0.12, 'triangle');
      toast(n === stamps.length ? 'BỘ SƯU TẬP HOÀN CHỈNH! +' + fmtMoney(MILESTONES[n])
        : 'Mốc ' + n + ' con tem! Thưởng +' + fmtMoney(MILESTONES[n]),
      n === stamps.length ? 'Full stamp collection!' : n + ' stamps milestone bonus', '#8aff6a');
      feedPost(FEED_STAMP, { n }, 'stamps');
    }
    placeStamps();
    refreshPill();
  }

  let camHits = 0;
  function camHit(c, speed) {
    camHits++;
    const kmh = Math.round(speed * 3.6);
    const prev = save.cam[c.id] || 0;
    const rec = kmh > prev;
    if (rec) { save.cam[c.id] = kmh; persist(); }
    doFlash();
    tone([1800], 0.08, 0.1, 'square');
    camFlashT = 0.6; camFlashIdx = cams.indexOf(c);
    toast('CAMERA ' + kmh + ' km/h — kỷ lục ' + Math.max(kmh, prev) + (rec && prev ? ' (MỚI!)' : ''),
      'Speed camera ' + kmh + ' km/h — best ' + Math.max(kmh, prev) + (rec && prev ? ' (new record!)' : ''),
      rec ? '#ffd166' : '#ffffff');
    if (rec && (prev > 0 || kmh >= 60)) feedPost(FEED_CAM, { kmh }, 'speedcam');
    if (kmh > FINE_KMH) {
      const p = ps();
      const fine = Math.min(FINE, p.money || 0);
      addMoney(-fine);
      if (ctx.police && typeof ctx.police.addHeat === 'function') ctx.police.addHeat(0.4, { witnessed: true });   // the camera saw it
      toast('PHẠT NGUỘI −' + fmtMoney(fine) + ' (quá ' + FINE_KMH + ' km/h)',
        'Speeding ticket −' + fmtMoney(fine) + ' — worth it?', '#ff9d5c');
    }
    return kmh;
  }
  let camFlashT = 0, camFlashIdx = -1;

  function busy() {
    const m = ctx.missions && ctx.missions.active;
    const r = ctx.race && ctx.race.state && ctx.race.state.phase !== 'idle';
    return !!(m || r);
  }

  function update(h) {
    if (!ctx.state.started || ctx.state.paused) return;
    const p = ps();
    if (!p || p.dead) { if (trial) { endTrial(); refreshPill(); } return; }
    const v = (!p.onFoot && p.vehicle) ? p.vehicle.state : null;
    const x = v ? v.x : p.x, z = v ? v.z : p.z, y = v ? (v.y || 0) : (p.y || 0);
    const speed = v ? (v.speed || 0) : 0;

    // stamps
    for (const st of stamps) {
      if (got.has(st.id)) continue;
      const dx = st.x - x, dz = st.z - z;
      if (dx * dx + dz * dz < PICK_R * PICK_R && Math.abs(st.y - 1.1 - y) < 3) collect(st);
    }

    // speed cameras (vehicle only)
    for (const c of cams) {
      const dx = c.x - x, dz = c.z - z, d2 = dx * dx + dz * dz;
      if (d2 > 16 * 16 || Math.abs(c.y - y) > 4) { c.armed = true; continue; }
      if (c.armed && v && d2 < CAM_R * CAM_R && speed >= CAM_MIN) { c.armed = false; camHit(c, speed); }
    }

    // time trials
    if (trial) {
      trial.time += h;
      const t = trial.t, [cx, cz] = t.pts[trial.idx];
      const dx = cx - x, dz = cz - z;
      if (!v || busy() || trial.time > 300 || dx * dx + dz * dz > 600 * 600) {
        toast('Hủy đường đua thời gian', 'Time trial cancelled', '#ff9d5c');
        endTrial();
      } else if (dx * dx + dz * dz < GATE_R * GATE_R && Math.abs(gy(cx, cz) - y) < 5) {
        if (trial.idx === t.pts.length - 1) {
          const tm = trial.time, best = save.tt[t.id];
          const rec = !best || tm < best;
          if (rec) { save.tt[t.id] = Math.round(tm * 10) / 10; persist(); }
          addMoney(40000 + (rec ? 60000 : 0));
          tone(rec ? [784, 988, 1175, 1568] : [988, 1318], 0.28, 0.12, 'triangle');
          toast('VỀ ĐÍCH ' + fmtTime(tm) + (rec ? ' — KỶ LỤC MỚI!' : ' — kỷ lục ' + fmtTime(best)),
            'Finish ' + fmtTime(tm) + (rec ? ' — new record! +' + fmtMoney(100000) : ' +' + fmtMoney(40000)),
            rec ? '#8aff6a' : '#38e1ff');
          if (rec) feedPost(FEED_TT, { track: t.vi, time: fmtTime(tm) }, 'timetrial');
          trialArmed[TRIALS.indexOf(t)] = false;
          endTrial();
        } else {
          trial.idx++;
          tone([1318], 0.12, 0.1);
          showGate(t, trial.idx);
        }
      }
    } else if (v && !busy()) {
      for (let i = 0; i < TRIALS.length; i++) {
        const [sx, sz] = TRIALS[i].pts[0];
        const dx = sx - x, dz = sz - z, d2 = dx * dx + dz * dz;
        if (d2 > 20 * 20) { trialArmed[i] = true; continue; }
        if (trialArmed[i] && d2 < GATE_R * GATE_R && Math.abs(gy(sx, sz) - y) < 5) {
          trialArmed[i] = false;
          trial = { t: TRIALS[i], idx: 1, time: 0 };
          showGate(trial.t, 1);
          const best = save.tt[TRIALS[i].id];
          tone([880, 1175], 0.15, 0.1);
          toast('ĐƯỜNG ĐUA THỜI GIAN: ' + TRIALS[i].vi + (best ? ' — kỷ lục ' + fmtTime(best) : ''),
            'Time trial: ' + TRIALS[i].en + ' — drive through ' + (TRIALS[i].pts.length - 1) + ' gates', '#ffc83a');
          break;
        }
      }
    }
  }

  function frame(dt) {
    if (ctx.state.paused) return;
    animT += dt;
    placeStamps();
    if (spT >= 0) {
      spT += dt;
      if (spT > 0.9) { spT = -1; sparks.visible = false; }
      else {
        for (let i = 0; i < NSP; i++) {
          spPos[i * 3] = spX + spDir[i * 3] * spT;
          spPos[i * 3 + 1] = spY + spDir[i * 3 + 1] * spT - 4.9 * spT * spT;
          spPos[i * 3 + 2] = spZ + spDir[i * 3 + 2] * spT;
        }
        spGeo.attributes.position.needsUpdate = true;
        spMat.opacity = 1 - spT / 0.9;
      }
    }
    if (camFlashT > 0) { camFlashT -= dt; headMat.emissiveIntensity = camFlashT > 0 ? 2.5 : 0; }
    const pulse = 0.55 + 0.3 * Math.sin(animT * 4);
    startMat.opacity = trial ? 0.25 : pulse + 0.1;
    cpMat.opacity = pulse + 0.1;
    if (cpGate.visible) cpGate.rotation.z = animT * 0.6;
    uiT += dt;
    if (uiT > 0.1) { uiT = 0; refreshPill(); }
  }

  return {
    id: 'collect',
    helpTitle: ['Sưu tầm', 'Collectibles'],
    help: [
      { key: '—', vi: 'Tem Hà Nội xưa: chạm vào 30 con tem ẩn khắp phố để nhận tiền', en: 'Old Hanoi stamps: touch 30 hidden stamps around town for cash' },
      { key: '—', vi: 'Camera phạt nguội: chạy qua để ghi tốc độ (quá 100 km/h bị phạt)', en: 'Speed cameras: pass to log your speed (over 100 km/h means a fine)' },
      { key: '—', vi: 'Đường đua thời gian: chạy qua cổng vàng để bắt đầu, qua các cổng xanh', en: 'Time trials: drive through the gold gate to start, then the cyan gates' },
    ],
    update, frame,
    // test/debug surface
    stamps, cams, trials: TRIALS, spotOK, mapLayer,
    get collected() { return got.size; },
    get camHits() { return camHits; },
    get save() { return save; },
    get trial() { return trial ? { id: trial.t.id, idx: trial.idx, time: trial.time } : null; },
  };
}
