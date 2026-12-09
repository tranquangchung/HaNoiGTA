// mp.js — online multiplayer client ("nhiều người chơi").
// Active ONLY when the page URL has ?mp=<room> (optional &name=<nick>,
// &server=ws://host:port). Without ?mp, create() returns null: no socket, no DOM.
//   Enter  open chat (Enter sends, Esc cancels; every other key goes to the input)
//   H      (riding) the existing horn is also sent to the room
// Remote players: snapshot interpolation (~100 ms behind), short capped
// extrapolation, CC0 characters from the char lib on foot, a mesh-only clone of
// the vehicle model when riding, canvas-sprite name tags, minimap dots.
// Relay server: server/mp_server.js (see server/README.md).
import { getLib } from '../world/35_chars.js';
import { TUN } from '../core/00_const.js';

const SAVE_KEY = 'hanoi36_mp';
const SEND_MS = 66;            // ~15 Hz
const IDLE_SEND_MS = 500;      // unchanged state -> 2 Hz keepalive
const DELAY_MS = 100;          // interpolation buffer
const EXTRAP_MS = 250;         // extrapolation cap past the newest snapshot
const TELEPORT_M = 30;         // a jump this large between snapshots is a teleport
const BUF_MAX = 40;
const TAG_FAR = 140;           // name tags hidden beyond this (m)
const AVATAR_FAR = 320;        // avatars hidden / not animated beyond this (m)
const CHAT_KEEP = 40, CHAT_SHOW_MS = 15000;
const VEH_OK = { scooter: 1, motor: 1, car: 1, cyclo: 1, bus: 1 };

function hash32(n) {           // small integer hash -> stable per-id colors/templates
  n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4;
  n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0;
}
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const angLerp = (a, b, t) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/g, '')
  .replace(/\s+/g, ' ').trim().slice(0, 16);

export function create(ctx) {
  const qs = new URLSearchParams(location.search);
  if (!qs.has('mp')) return null;          // single-player: nothing at all
  const { THREE, scene } = ctx;

  // ---------------------------------------------------------------- config
  const room = (qs.get('mp') || 'hanoi').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || 'hanoi';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch { saved = {}; }
  let myName = cleanName(qs.get('name')) || cleanName(saved.name) ||
    ('Khach' + Math.floor(1000 + Math.random() * 9000));
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ name: myName })); } catch { /* private */ }
  function serverUrl() {
    const s = qs.get('server');
    if (s && /^wss?:\/\/[^\s]+$/i.test(s)) return s;
    const secure = location.protocol === 'https:';
    if (document.querySelector('meta[name="hanoi-mp"]'))
      return (secure ? 'wss://' : 'ws://') + location.host + '/mp';
    let h = location.hostname || '127.0.0.1';
    if (h.indexOf(':') >= 0 && h[0] !== '[') h = '[' + h + ']';
    return (secure ? 'wss://' : 'ws://') + h + ':8787/mp';
  }
  const url = serverUrl();

  // ---------------------------------------------------------------- DOM
  const css = document.createElement('style');
  css.textContent = [
    '#mp-chat{position:fixed;left:12px;bottom:16px;width:min(380px,70vw);z-index:30;font:600 13px/1.35 system-ui,sans-serif;color:#fff;pointer-events:none}',
    '@media (pointer:coarse){#mp-chat{bottom:176px}}',
    '#mp-log{display:flex;flex-direction:column;gap:2px;max-height:190px;overflow:hidden;justify-content:flex-end}',
    '#mp-log div{background:rgba(0,0,0,.45);padding:2px 8px;border-radius:5px;text-shadow:0 1px 2px #000;word-wrap:break-word;transition:opacity .6s;align-self:flex-start;max-width:100%}',
    '#mp-log div.old{opacity:0}',
    '#mp-chat.open #mp-log div.old{opacity:.85}',
    '#mp-log b{color:#ffd54a}#mp-log .sys{color:#9ad0ff;font-weight:500}',
    '#mp-in{display:none;margin-top:4px;width:100%;box-sizing:border-box;padding:6px 9px;border-radius:6px;border:1px solid #d4a537;',
    '  background:rgba(10,12,18,.9);color:#fff;font:600 13px system-ui,sans-serif;outline:none;pointer-events:auto}',
    '#mp-chat.open #mp-in{display:block}',
    '#mp-list{position:fixed;left:12px;bottom:232px;z-index:30;min-width:150px;max-width:220px;padding:6px 9px;border-radius:7px;',
    '  background:rgba(0,0,0,.45);color:#eee;font:600 12px/1.4 system-ui,sans-serif;pointer-events:none;text-shadow:0 1px 2px #000}',
    '@media (pointer:coarse){#mp-list{bottom:392px}}',
    '#mp-list .hd{color:#ffd54a;font-weight:800;margin-bottom:2px}#mp-list .me{color:#8f8}',
    '#mp-list .st{color:#ff9d5c;font-weight:500}',
  ].join('\n');
  document.head.appendChild(css);
  const chatBox = document.createElement('div'); chatBox.id = 'mp-chat';
  const logEl = document.createElement('div'); logEl.id = 'mp-log';
  const inEl = document.createElement('input'); inEl.id = 'mp-in';
  inEl.maxLength = 140; inEl.autocomplete = 'off'; inEl.spellcheck = false;
  inEl.placeholder = 'Nhập tin nhắn… (Enter gửi, Esc hủy) / Type a message';
  chatBox.appendChild(logEl); chatBox.appendChild(inEl);
  const listEl = document.createElement('div'); listEl.id = 'mp-list';
  document.body.appendChild(chatBox); document.body.appendChild(listEl);

  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col || '#9ad0ff'); };
  function logLine(name, text, sys) {
    const d = document.createElement('div');
    if (sys) { d.className = 'sys'; d.textContent = text; }
    else {
      const b = document.createElement('b'); b.textContent = name + ': ';
      d.appendChild(b); d.appendChild(document.createTextNode(text));
    }
    logEl.appendChild(d);
    while (logEl.childNodes.length > CHAT_KEEP) logEl.removeChild(logEl.firstChild);
    setTimeout(() => d.classList.add('old'), CHAT_SHOW_MS);
    api.chatLog.push({ name, text, sys: !!sys });
    if (api.chatLog.length > CHAT_KEEP) api.chatLog.shift();
  }

  // ---------------------------------------------------------------- chat input
  let chatOpen = false;
  let draft = '';                // text kept if focus is lost mid-typing
  function overlayOpen() {
    return (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) || (ctx.mmenu && ctx.mmenu.isOpen);
  }
  function openChat() {
    chatOpen = true;
    // keyups land on the input (and are swallowed there): release held keys now
    const i = ctx.input;
    if (i) for (const k of ['f', 'b', 'left', 'right', 'run', 'brake', 'jump', 'enter', 'punch', 'kick']) i[k] = 0;
    try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch { /* ok */ }
    chatBox.classList.add('open');
    inEl.value = draft;
    draft = '';
    inEl.focus();
  }
  function closeChat(keepDraft) {
    if (!chatOpen) return;
    chatOpen = false;
    draft = keepDraft ? inEl.value : '';
    chatBox.classList.remove('open');
    inEl.value = '';
    if (document.activeElement === inEl) inEl.blur();
  }
  function submitChat() {
    const m = inEl.value.trim();
    if (m) sendChat(m);
    closeChat();
  }
  // Every key typed into the chat stops HERE: main.js and the other addons
  // listen on window (bubble phase) and never see it.
  const swallow = (e) => { e.stopPropagation(); };
  inEl.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;          // IME (Telex/VNI) composing
    if (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      submitChat();
    } else if (e.key === 'Escape') { e.preventDefault(); closeChat(); }
    else if (e.key === 'Tab') e.preventDefault();             // keep focus in the input
  });
  inEl.addEventListener('keyup', swallow);
  inEl.addEventListener('keypress', swallow);
  // Focus lost: if the whole window lost focus (alt-tab, devtools) keep the chat
  // open and take focus back when the window returns; if the player clicked
  // elsewhere in the page, close but keep the draft for the next Enter.
  inEl.addEventListener('blur', () => {
    if (!chatOpen) return;
    setTimeout(() => {
      if (!chatOpen || document.activeElement === inEl) return;
      if (!document.hasFocus()) return;
      closeChat(true);
    }, 0);
  });
  const onWinFocus = () => { if (chatOpen && document.activeElement !== inEl) inEl.focus(); };
  window.addEventListener('focus', onWinFocus);

  // ---------------------------------------------------------------- avatars
  const tmpV = new THREE.Vector3();
  const fallbackGeo = { body: null, head: null };
  const fallbackMat = new THREE.MeshLambertMaterial({ color: 0x3a7bd5 });
  const ringGeo = new THREE.RingGeometry(0.85, 1, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const geoOwned = [];          // shared geometries created here, freed in dispose()
  geoOwned.push(ringGeo);

  function makeTag(name, id) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const g = cv.getContext('2d');
    g.font = '800 30px system-ui,sans-serif';
    const w = Math.min(248, g.measureText(name).width + 28);
    g.fillStyle = 'rgba(10,12,20,.72)';
    const x0 = (256 - w) / 2;
    g.beginPath();
    if (g.roundRect) g.roundRect(x0, 8, w, 48, 14); else g.rect(x0, 8, w, 48);
    g.fill();
    g.fillStyle = 'hsl(' + (hash32(id) % 360) + ',85%,62%)';
    g.fillRect(x0 + 10, 26, 8, 12);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, 128 + 6, 33, 220);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
    const s = new THREE.Sprite(mat);
    s.scale.set(2.6, 0.65, 1);
    s.renderOrder = 10;
    return s;
  }

  function makeChar(id) {
    const lib = getLib();
    const h = hash32(id);
    if (lib && lib.spawn) {
      const ch = lib.spawn(h % lib.count, {
        palette: lib.randomColors(seeded(h)), hat: 'helmet',
        hatColor: [0xC0392B, 0x1565C0, 0xF9A825, 0x2E7D32, 0xECEFF1][h % 5], shadow: !ctx.lowfx,
      });
      return ch;
    }
    // fallback rig: a capsule with a head
    if (!fallbackGeo.body) {
      fallbackGeo.body = new THREE.CylinderGeometry(0.28, 0.24, 1.2, 10); fallbackGeo.body.translate(0, 0.75, 0);
      fallbackGeo.head = new THREE.SphereGeometry(0.2, 12, 8); fallbackGeo.head.translate(0, 1.55, 0);
      geoOwned.push(fallbackGeo.body, fallbackGeo.head);
    }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(fallbackGeo.body, fallbackMat), new THREE.Mesh(fallbackGeo.head, fallbackMat));
    return { group: g, setPose() {}, setSpeed() {}, update() {}, dispose() {}, fallback: true };
  }

  function makeVehicle(type, id) {
    const f = ctx.vehicleTypes && ctx.vehicleTypes[type];
    if (!f) return null;
    let v;
    try { v = f({ x: 0, z: 0, heading: 0, colorIdx: hash32(id) % 6 }); } catch (e) { return null; }
    // mesh only: drop it from the physics/live list and the world group at once
    if (v.dispose) v.dispose();
    if (v.state) v.state.occupied = true;
    const g = v.group;
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = !ctx.lowfx; o.receiveShadow = true; } });
    return { type, group: g, seat: v.seatLocal ? v.seatLocal.clone() : new THREE.Vector3(0, 0.6, -0.1) };
  }
  function disposeVehicle(vm) {
    if (!vm) return;
    if (vm.group.parent) vm.group.parent.remove(vm.group);
    // materials come from the shared vehicle material cache: geometry only
    vm.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  }

  function makeAvatar(p) {
    const root = new THREE.Group();
    root.name = 'mp-peer-' + p.id;
    root.visible = false;
    const ch = makeChar(p.id);
    root.add(ch.group);
    if (ch.hat) ch.hat.visible = false;
    const tag = makeTag(p.name, p.id);
    tag.position.set(0, 2.25, 0);
    root.add(tag);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      color: 0xffd54a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    ring.visible = false; ring.position.y = 0.15;
    root.add(ring);
    scene.add(root);
    p.av = { root, ch, tag, ring, veh: null, vehType: '', honkT: -1, pose: '' };
  }
  function disposeAvatar(p) {
    const a = p.av;
    if (!a) return;
    p.av = null;
    scene.remove(a.root);
    disposeVehicle(a.veh);
    if (a.ch) {
      if (a.ch.mixer) { a.ch.mixer.stopAllAction(); a.ch.mixer.uncacheRoot(a.ch.group); }
      // each cloned skeleton owns a bone DataTexture once rendered: free it
      const skels = new Set();
      a.ch.group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) skels.add(o.skeleton); });
      for (const sk of skels) sk.dispose();
      a.ch.dispose();
      if (a.ch.hat) a.ch.hat.traverse((o) => {
        if (o.isMesh) { o.geometry.dispose(); if (o.material !== (getLib() || {})._coneMat) o.material.dispose(); }
      });
    }
    a.tag.material.map.dispose(); a.tag.material.dispose();
    a.ring.material.dispose();
  }

  // ---------------------------------------------------------------- peers
  const peers = new Map();       // id -> { id, name, buf:[], av, last }
  let myId = 0;
  let clockOff = null;           // local ms - server ms (min-filtered)

  function addPeer(id, name, quiet) {
    if (id === myId || peers.has(id)) return;
    const p = { id, name: cleanName(name) || ('#' + id), buf: [], av: null, cur: null };
    peers.set(id, p);
    makeAvatar(p);
    if (!quiet) {
      logLine('', '→ ' + p.name + ' vào phòng / joined', true);
      toast(p.name + ' đã vào phòng', p.name + ' joined the room', '#8f8');
    }
    renderList();
  }
  function removePeer(id, quiet) {
    const p = peers.get(id);
    if (!p) return;
    disposeAvatar(p);
    peers.delete(id);
    if (!quiet) logLine('', '← ' + p.name + ' rời phòng / left', true);
    renderList();
  }
  function clearPeers() { for (const id of Array.from(peers.keys())) removePeer(id, true); }

  function onSnap(m) {
    const now = performance.now();
    if (typeof m.ts === 'number') {
      const o = now - m.ts;
      if (clockOff === null || o < clockOff) clockOff = o;
      else clockOff += (o - clockOff) * 0.01;   // drift up slowly if latency grows
    }
    if (typeof m.ts !== 'number' || !Array.isArray(m.p)) return;
    const t = m.ts;              // buffer in SERVER time; render time is mapped via clockOff
    for (const r of m.p) {
      if (!Array.isArray(r) || r[0] === myId) continue;
      const p = peers.get(r[0]);
      if (!p) continue;
      const s = { t: t + (+r[10] || 0), x: +r[1] || 0, y: +r[2] || 0, z: +r[3] || 0, h: +r[4] || 0, sp: +r[5] || 0,
        f: !!r[6], v: VEH_OK[r[7]] ? r[7] : '', a: String(r[8] || 'stand'), d: !!r[9] };
      const b = p.buf;
      if (b.length && s.t <= b[b.length - 1].t) b[b.length - 1] = s;   // same tick: replace
      else b.push(s);
      if (b.length > BUF_MAX) b.shift();
    }
  }

  // sample a peer at render time rt (SERVER clock) -> out (x,y,z,h,sp,f,v,a,d)
  function sample(p, rt, out) {
    const b = p.buf;
    if (!b.length) return false;
    let s0 = b[0], s1 = null;
    if (rt <= s0.t) { Object.assign(out, s0); out.mode = 'hold'; return true; }
    for (let i = b.length - 1; i >= 0; i--) {
      if (b[i].t <= rt) { s0 = b[i]; s1 = b[i + 1] || null; break; }
    }
    if (s1) {
      const dx = s1.x - s0.x, dz = s1.z - s0.z;
      if (dx * dx + dz * dz > TELEPORT_M * TELEPORT_M) {
        Object.assign(out, (rt - s0.t) / (s1.t - s0.t) < 0.5 ? s0 : s1); out.mode = 'jump'; return true;
      }
      const k = (rt - s0.t) / Math.max(1, s1.t - s0.t);
      Object.assign(out, k < 0.5 ? s0 : s1);   // discrete fields from the nearer snapshot
      out.x = s0.x + dx * k; out.y = s0.y + (s1.y - s0.y) * k; out.z = s0.z + dz * k;
      out.h = angLerp(s0.h, s1.h, k); out.sp = s0.sp + (s1.sp - s0.sp) * k;
      out.mode = 'lerp';
      return true;
    }
    // past the newest snapshot: extrapolate along the last velocity, capped
    Object.assign(out, s0);
    out.mode = 'hold';
    const prev = b.length >= 2 ? b[b.length - 2] : null;
    if (prev && s0.t > prev.t) {
      const dt = s0.t - prev.t;
      const vx = (s0.x - prev.x) / dt, vz = (s0.z - prev.z) / dt, vy = (s0.y - prev.y) / dt;
      const e = Math.min(EXTRAP_MS, rt - s0.t);
      if ((s0.x - prev.x) ** 2 + (s0.z - prev.z) ** 2 < TELEPORT_M * TELEPORT_M) {
        out.x += vx * e; out.y += vy * e; out.z += vz * e;
        out.mode = e >= EXTRAP_MS ? 'cap' : 'extrap';
      }
    }
    return true;
  }

  const smp = {};
  function updateAvatars(dt) {
    if (clockOff === null) return;
    const rt = performance.now() - DELAY_MS - clockOff;
    const cam = ctx.camera.position;
    for (const p of peers.values()) {
      const a = p.av;
      if (!a || !sample(p, rt, smp)) continue;
      // drop buffer entries older than the one we interpolate from
      while (p.buf.length > 2 && p.buf[1].t < rt) p.buf.shift();
      p.cur = { x: smp.x, y: smp.y, z: smp.z, h: smp.h, mode: smp.mode, f: smp.f, v: smp.v };
      const dx = smp.x - cam.x, dz = smp.z - cam.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      a.root.visible = d < AVATAR_FAR;
      a.root.position.set(smp.x, smp.y, smp.z);
      a.root.rotation.y = smp.h;
      if (!a.root.visible) continue;
      // vehicle: build/swap the mesh clone when the type changes
      const vt = smp.f ? '' : smp.v;
      if (vt !== a.vehType) {
        disposeVehicle(a.veh); a.veh = null; a.vehType = vt;
        if (vt) { a.veh = makeVehicle(vt, p.id); if (a.veh) a.root.add(a.veh.group); }
      }
      const ch = a.ch;
      const enclosed = vt === 'car' || vt === 'bus';
      ch.group.visible = !enclosed;
      if (vt && a.veh) {
        ch.group.position.set(0, a.veh.seat.y - 0.81, a.veh.seat.z + 0.10);
        ch.group.rotation.set(0, 0, 0);
        if (ch.hat) ch.hat.visible = true;
        if (a.pose !== 'drive') { ch.setPose('drive', 0.2); a.pose = 'drive'; }
      } else {
        ch.group.position.set(0, 0, 0);
        if (ch.hat) ch.hat.visible = false;
        if (smp.d) { ch.group.rotation.set(-Math.PI / 2, 0, 0); ch.group.position.y = 0.25; }
        else ch.group.rotation.set(0, 0, 0);
        const pose = smp.d ? 'stand' : (smp.a === 'walk' || smp.a === 'jog' || smp.a === 'run' ? smp.a : 'stand');
        if (a.pose !== pose) { ch.setPose(pose, 0.25); a.pose = pose; }
      }
      ch.setSpeed(smp.sp);
      if (!ch.fallback) ch.update(dt);
      a.tag.visible = d < TAG_FAR;
      a.tag.position.y = vt === 'bus' ? 3.6 : vt === 'car' ? 2.1 : 2.25;
      // honk ring: expands and fades over 0.7 s
      if (a.honkT >= 0) {
        a.honkT += dt;
        const k = a.honkT / 0.7;
        if (k >= 1) { a.honkT = -1; a.ring.visible = false; }
        else {
          a.ring.visible = true;
          a.ring.scale.setScalar(1 + k * 7);
          a.ring.material.opacity = 0.85 * (1 - k);
        }
      }
    }
  }

  // ---------------------------------------------------------------- network
  let ws = null, wantOpen = true, attempts = 0, retryTimer = 0, status = 'connecting';
  let lastSent = '', lastSentT = 0, sendTimer = 0, full = false;
  const stats = { sent: 0, recv: 0, snaps: 0, reconnects: 0 };

  function setStatus(s) { status = s; renderList(); }
  function connect() {
    retryTimer = 0;
    if (!wantOpen) return;
    setStatus(attempts ? 'reconnecting' : 'connecting');
    let sock;
    try { sock = new WebSocket(url); } catch (e) { scheduleRetry(); return; }
    ws = sock;
    sock.onopen = () => {
      if (ws !== sock) return;
      sendRaw({ t: 'hello', room, name: myName });
    };
    sock.onmessage = (ev) => {
      if (ws !== sock || typeof ev.data !== 'string') return;
      let m;
      try { m = JSON.parse(ev.data); } catch { return; }
      stats.recv++;
      onMessage(m);
    };
    sock.onerror = () => { /* onclose follows */ };
    sock.onclose = () => {
      if (ws !== sock) return;
      ws = null;
      const was = myId;
      myId = 0;
      clearPeers();
      if (was && wantOpen && !full) logLine('', 'Mất kết nối — đang thử lại… / Connection lost, retrying…', true);
      if (wantOpen && !full) scheduleRetry(); else setStatus(full ? 'full' : 'offline');
    };
  }
  function scheduleRetry() {
    if (retryTimer || !wantOpen) return;
    const base = Math.min(15000, 1000 * Math.pow(2, attempts));
    attempts++;
    stats.reconnects++;
    setStatus('reconnecting');
    retryTimer = setTimeout(connect, base * (0.75 + Math.random() * 0.5));
  }
  function sendRaw(o) {
    if (!ws || ws.readyState !== 1) return false;
    if (ws.bufferedAmount > 64 * 1024) return false;     // congested: skip a tick
    try { ws.send(JSON.stringify(o)); stats.sent++; return true; } catch { return false; }
  }
  function onMessage(m) {
    switch (m.t) {
      case 'welcome':
        attempts = 0;
        myId = m.id;
        clearPeers();
        clockOff = null;
        if (Array.isArray(m.players)) for (const pl of m.players) addPeer(pl.id, pl.name, true);
        setStatus('online');
        logLine('', 'Đã vào phòng "' + m.room + '" (' + (peers.size + 1) + '/' + m.max + ') — Enter để chat / Enter to chat', true);
        toast('ĐÃ VÀO PHÒNG ' + String(m.room).toUpperCase(), (peers.size + 1) + ' người chơi / players online', '#8f8');
        lastSent = ''; lastSentT = 0;
        while (outbox.length) if (!sendRaw({ t: 'chat', m: outbox.shift() })) break;
        break;
      case 'full':
        full = true;
        toast('Phòng đã đầy (' + m.max + ' người)', 'Room is full (' + m.max + ' players)', '#ff5544');
        logLine('', 'Phòng đầy / Room full', true);
        break;
      case 'join': addPeer(m.id, m.name); break;
      case 'leave': removePeer(m.id); break;
      case 'snap': stats.snaps++; onSnap(m); break;
      case 'chat': {
        const name = m.id === myId ? myName : ((peers.get(m.id) || {}).name || cleanName(m.name));
        logLine(name, String(m.m || '').slice(0, 140));
        break;
      }
      case 'ev': onEvent(m); break;
      default: break;
    }
  }
  function onEvent(m) {
    const p = peers.get(m.id);
    if (!p) return;
    if (m.e === 'honk') {
      if (p.av) p.av.honkT = 0;
      const c = p.cur;
      if (c && ctx.audio && ctx.audio.horn) {
        const cam = ctx.camera.position;
        const d = Math.hypot(c.x - cam.x, c.z - cam.z);
        const vol = Math.max(0, 1 - d / 70);
        if (vol > 0.02) ctx.audio.horn(c.v === 'car' || c.v === 'bus' ? c.v : 'scooter', vol);
      }
      api.honks++;
    } else if (m.e === 'race') {
      toast(p.name + ' đang đua quanh hồ Gươm!', p.name + ' started a lake race — press R to race too', '#ffd54a');
    }
  }
  const outbox = [];             // chat typed while (re)connecting, flushed on welcome
  function sendChat(m) {
    m = m.slice(0, 140);
    if (myId && sendRaw({ t: 'chat', m })) return;
    if (outbox.length < 5) outbox.push(m);
    logLine('', 'Đang kết nối — tin nhắn sẽ được gửi sau / Not connected, message queued', true);
  }

  function myState() {
    const ps = ctx.player && ctx.player.state;
    if (!ps) return null;
    const v = !ps.onFoot && ps.vehicle ? ps.vehicle : null;
    const s = v && v.state ? v.state : ps;
    const sp = Math.abs(s.speed || 0);
    let a = 'stand';
    if (v) a = 'drive';
    else if (sp >= 0.15) a = sp < TUN.walk + 0.5 ? 'walk' : sp < TUN.run - 0.6 ? 'jog' : 'run';
    const r = (x) => Math.round((x || 0) * 100) / 100;
    return { t: 's', p: [r(s.x), r(s.y), r(s.z), Math.round((s.heading || 0) * 1000) / 1000, r(s.speed)],
      f: v ? 0 : 1, v: v ? v.type : '', a, d: ps.dead ? 1 : 0 };
  }
  let racePhase = 'idle';
  function netTick() {
    if (!myId || !ctx.state.started) return;
    const st = myState();
    if (st) {
      const key = JSON.stringify(st);
      const now = performance.now();
      if (key !== lastSent || now - lastSentT >= IDLE_SEND_MS) {
        if (sendRaw(st)) { lastSent = key; lastSentT = now; }
      }
    }
    const ph = ctx.race && ctx.race.state ? ctx.race.state.phase : 'idle';
    if (ph !== racePhase) {
      if (racePhase === 'idle' && ph === 'count') sendRaw({ t: 'ev', e: 'race' });
      racePhase = ph;
    }
  }

  // ---------------------------------------------------------------- player list
  let listDirty = true;
  function renderList() { listDirty = true; }
  function flushList() {
    if (!listDirty) return;
    listDirty = false;
    listEl.textContent = '';
    const hd = document.createElement('div'); hd.className = 'hd';
    hd.textContent = '🌐 Phòng ' + room + ' · ' + (myId ? peers.size + 1 : 0) + '/16';
    listEl.appendChild(hd);
    if (status !== 'online') {
      const st = document.createElement('div'); st.className = 'st';
      st.textContent = status === 'full' ? 'Phòng đầy / Room full'
        : status === 'offline' ? 'Ngoại tuyến / Offline'
          : status === 'reconnecting' ? 'Đang kết nối lại… / Reconnecting…' : 'Đang kết nối… / Connecting…';
      listEl.appendChild(st);
    }
    if (myId) {
      const me = document.createElement('div'); me.className = 'me'; me.textContent = '● ' + myName + ' (bạn/you)';
      listEl.appendChild(me);
    }
    for (const p of peers.values()) {
      const d = document.createElement('div'); d.textContent = '● ' + p.name;
      d.style.color = 'hsl(' + (hash32(p.id) % 360) + ',85%,72%)';
      listEl.appendChild(d);
    }
  }

  // ---------------------------------------------------------------- minimap
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S2, big) => {
      if (!api.active) return;
      const r = big ? Math.max(5, S2 / 140) : 5;
      g.font = '700 ' + (big ? Math.round(S2 / 60) : 11) + 'px system-ui';
      g.textBaseline = 'middle'; g.textAlign = 'left';
      for (const p of peers.values()) {
        const c = p.cur;
        if (!c) continue;
        const [x, y] = W2M(c.x, c.z);
        if (x < -10 || x > S2 + 10 || y < -10 || y > S2 + 10) continue;
        g.fillStyle = 'hsl(' + (hash32(p.id) % 360) + ',85%,60%)';
        g.strokeStyle = '#000'; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        if (big) { g.fillStyle = '#fff'; g.fillText(p.name, x + r + 3, y); }
      }
    });
  }

  // ---------------------------------------------------------------- lifecycle
  function onPageHide() { if (ws) try { ws.close(1000, 'bye'); } catch { /* ok */ } }
  window.addEventListener('pagehide', onPageHide);
  sendTimer = setInterval(netTick, SEND_MS);
  connect();

  const api = {
    id: 'mp',
    helpTitle: ['Chơi mạng', 'Multiplayer'],
    help: [
      { key: 'Enter', vi: 'Mở chat (Enter gửi, Esc hủy)', en: 'Open chat (Enter sends, Esc cancels)' },
      { key: 'H', vi: 'Còi xe cũng được gửi tới phòng', en: 'Your horn is heard in the room too' },
      { key: 'URL', vi: 'Thêm ?mp=tênphòng&name=biệt-danh vào địa chỉ để vào phòng', en: 'Add ?mp=room&name=nick to the URL to join a room' },
    ],
    active: true,
    room, url,
    get name() { return myName; },
    get myId() { return myId; },
    get status() { return status; },
    get chatOpen() { return chatOpen; },
    get clockOff() { return clockOff; },
    peers, stats, chatLog: [], honks: 0,
    // sample(id, localMs): interpolated state of a peer at a local performance.now() time
    sample: (id, rt) => {
      const p = peers.get(id); const o = {};
      return p && clockOff !== null && sample(p, rt - clockOff, o) ? o : null;
    },
    sendChat,
    key(e) {
      if (chatOpen) {
        // the input lost focus but chat is still open: handle the key here
        if (e.code === 'Enter' || e.code === 'NumpadEnter') submitChat();
        else if (e.code === 'Escape') closeChat();
        else inEl.focus();
        return true;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (e.repeat || !ctx.state.started || ctx.state.paused || overlayOpen()) return false;
        openChat();
        return true;
      }
      // observe (do not consume) the horn: main.js still plays it locally
      if (e.code === 'KeyH' && !e.repeat && !ctx.state.paused && ctx.player &&
          ctx.player.state.vehicle && !ctx.player.state.onFoot && !ctx.player.state.dead) {
        sendRaw({ t: 'ev', e: 'honk' });
      }
      return false;
    },
    frame(dt) {
      updateAvatars(dt);
      flushList();
    },
    // full teardown (tests / leaving the room): socket, meshes, DOM, timers
    dispose() {
      if (!api.active) return;
      api.active = false;
      wantOpen = false;
      clearTimeout(retryTimer); clearInterval(sendTimer);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('focus', onWinFocus);
      if (ws) { const s = ws; ws = null; try { s.close(1000, 'bye'); } catch { /* ok */ } }
      myId = 0;
      clearPeers();
      for (const g of geoOwned) g.dispose();
      fallbackMat.dispose();
      chatBox.remove(); listEl.remove(); css.remove();
      const i = ctx.addons ? ctx.addons.indexOf(api) : -1;
      if (i >= 0) ctx.addons.splice(i, 1);
    },
  };
  ctx.mp = api;
  return api;
}
