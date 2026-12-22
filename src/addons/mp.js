// mp.js — online multiplayer client ("nhiều người chơi").
// Active ONLY when the page URL has ?mp=<room> (optional &name=<nick>,
// &server=ws://host:port). Without ?mp, create() returns null: no socket, no DOM.
//   Enter  open chat (Enter sends, Esc cancels; every other key goes to the input)
//   H      (riding) the existing horn is also sent to the room
// Remote players: snapshot interpolation (~100 ms behind), short capped
// extrapolation, each player's real character (Minh, else a char-lib
// variant chosen by a hash of the NAME), a mesh-only clone of their vehicle in
// its colour / garage paint, name tags that fade with distance, chat bubbles,
// ride modes (metro = hidden, boat hull, Grab pillion), minimap dots.
// Co-op: busting the bag snatcher or winning the lake race tells the whole room
// (Phây post + a small shared reward). Protocol 2 extras are optional, so old
// clients / an old server still share a room (see server/README.md).
// Relay server: server/mp_server.js (see server/README.md).
import { getLib } from '../world/35_chars.js';
import { TUN, KIT } from '../core/00_const.js';
import { buildScooter } from '../world/36_scooter.js';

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
const TAG_FADE0 = 60;          // name tags start fading here (m), gone at TAG_FAR
const BUBBLE_S = 6;            // chat bubble lifetime (s)
const SHARE_REWARD = 20000, SHARE_CD = 60000;   // co-op bounty per kind (₫, ms)
const MODES = { metro: 1, 'boat:swan': 1, 'boat:canoe': 1, grab: 1, hidden: 1 };
// the protagonists' looks (same templates/palettes as the playable spawn).
// Minh is the only playable character since LOI #31 removed duo.js; 'lan'
// stays so snapshots from old duo-era peers still render.
const LOOKS = {
  minh: { tpl: 5, palette: { skin: KIT.skin, shirt: KIT.shirt[1], pants: KIT.denim, shoes: KIT.steelDark }, hatColor: KIT.line },
  lan: { tpl: 6, palette: { skin: 0xE8B07E, shirt: 0x2B1D16, pants: 0x1B1B22, shoes: 0x8E1B1B }, hatColor: 0xC0392B },
};
const VEH_OK = { scooter: 1, motor: 1, car: 1, cyclo: 1, bus: 1 };

function hash32(n) {           // small integer hash -> stable per-id colors/templates
  n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4;
  n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0;
}
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return hash32(h >>> 0);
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

  // look: 'minh' | 'lan' -> a protagonist look; otherwise a variant from the
  // name hash (stable across reconnects, unlike the session id)
  function makeChar(p, look) {
    const lib = getLib();
    const h = hashStr(p.name || String(p.id));
    if (lib && lib.spawn) {
      const L = LOOKS[look];
      const ch = L
        ? lib.spawn(L.tpl, { palette: L.palette, hat: 'helmet', hatColor: L.hatColor, shadow: !ctx.lowfx })
        : lib.spawn(h % lib.count, {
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

  function makeVehicle(type, colorIdx, paint) {
    const f = ctx.vehicleTypes && ctx.vehicleTypes[type];
    if (!f) return null;
    let v;
    try { v = f({ x: 0, z: 0, heading: 0, colorIdx }); } catch (e) { return null; }
    // mesh only: drop it from the physics/live list and the world group at once
    if (v.dispose) v.dispose();
    if (v.state) v.state.occupied = true;
    const g = v.group;
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = !ctx.lowfx; o.receiveShadow = true; } });
    // garage paint: recolour the body panels that carry the stock colour (as garage.js does)
    let paintMat = null;
    if (paint) {
      const col = KIT.scooter[colorIdx % KIT.scooter.length];
      paintMat = new THREE.MeshStandardMaterial({ color: paint, roughness: 0.35, metalness: 0.3 });
      g.traverse((o) => { if (o.isMesh && o.material && o.material.color && o.material.color.getHex() === col) o.material = paintMat; });
    }
    return { type, group: g, paintMat, seat: v.seatLocal ? v.seatLocal.clone() : new THREE.Vector3(0, 0.6, -0.1) };
  }
  function disposeVehicle(vm) {
    if (!vm) return;
    if (vm.group.parent) vm.group.parent.remove(vm.group);
    // materials come from the shared vehicle material cache: geometry only (+ our paint)
    vm.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    if (vm.paintMat) vm.paintMat.dispose();
  }
  // ---- ride-mode props: boat hulls (shared geometry) and the Grab scooter
  const hullGeo = {};
  const hullMat = { swan: new THREE.MeshLambertMaterial({ color: 0xf4f1ea }), canoe: new THREE.MeshLambertMaterial({ color: 0xd84b3a }),
    beak: new THREE.MeshLambertMaterial({ color: 0xf2a33a }) };
  function makeHull(kind) {
    if (!hullGeo[kind]) {
      if (kind === 'swan') {
        const body = new THREE.SphereGeometry(1, 16, 10); body.scale(0.95, 0.45, 1.5); body.translate(0, 0.25, 0);
        const neck = new THREE.CylinderGeometry(0.12, 0.18, 1.1, 8); neck.rotateX(-0.25); neck.translate(0, 0.95, 1.15);
        const head = new THREE.SphereGeometry(0.22, 10, 8); head.translate(0, 1.5, 1.32);
        const beak = new THREE.ConeGeometry(0.08, 0.26, 8); beak.rotateX(Math.PI / 2); beak.translate(0, 1.47, 1.6);
        hullGeo.swan = [body, neck, head, beak];
      } else {
        const body = new THREE.BoxGeometry(1.7, 0.5, 4.6); body.translate(0, 0.2, 0);
        const bow = new THREE.ConeGeometry(0.85, 1.2, 4); bow.rotateX(Math.PI / 2); bow.rotateZ(Math.PI / 4); bow.scale(1, 0.42, 1); bow.translate(0, 0.2, 2.9);
        hullGeo.canoe = [body, bow];
      }
      geoOwned.push(...hullGeo[kind]);
    }
    const g = new THREE.Group();
    hullGeo[kind].forEach((geo, i) => g.add(new THREE.Mesh(geo, kind === 'swan' && i === 3 ? hullMat.beak : hullMat[kind])));
    return g;
  }
  const GRAB_SEAT_Z = 0.72;    // the sender's position is the pillion, 0.72 m behind the scooter origin
  function makeGrab() {
    const g = new THREE.Group();
    const sc = buildScooter(THREE, { color: 0x00b14f, rider: false });
    sc.position.z = GRAB_SEAT_Z; g.add(sc);
    let drv = null;
    const lib = getLib();
    if (lib && lib.spawn) {
      try {
        drv = lib.spawn(2, { pose: 'drive', hat: 'helmet', hatColor: 0x00b14f, shadow: !ctx.lowfx,
          palette: lib.randomColors(Math.random, { shirt: 0x00b14f, pants: 0x263238 }) });
        drv.group.position.set(0, -0.03, GRAB_SEAT_Z - 0.3); g.add(drv.group);
      } catch (e) { drv = null; }
    }
    return { g, sc, drv };
  }
  function disposeGrab(gb) {
    if (!gb) return;
    if (gb.g.parent) gb.g.parent.remove(gb.g);
    gb.sc.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } });
    if (gb.drv) disposeChar(gb.drv);
  }
  function disposeChar(ch) {
    if (!ch) return;
    if (ch.group.parent) ch.group.parent.remove(ch.group);
    if (ch.mixer) { ch.mixer.stopAllAction(); ch.mixer.uncacheRoot(ch.group); }
    // each cloned skeleton owns a bone DataTexture once rendered: free it
    const skels = new Set();
    ch.group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) skels.add(o.skeleton); });
    for (const sk of skels) sk.dispose();
    ch.dispose();
    if (ch.hat) ch.hat.traverse((o) => {
      if (o.isMesh) { o.geometry.dispose(); if (o.material !== (getLib() || {})._coneMat) o.material.dispose(); }
    });
  }
  // ---- chat bubble (one canvas sprite per peer, redrawn per message)
  function drawBubble(b, text) {
    const g = b.g, W = 512, H = 160;
    g.clearRect(0, 0, W, H);
    g.font = '700 30px system-ui,sans-serif';
    const words = String(text).split(' '), lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width > W - 60 && cur) { lines.push(cur); cur = w; if (lines.length === 2) break; } else cur = t;
    }
    if (lines.length < 3 && cur) lines.push(cur);
    if (lines.length > 3) lines.length = 3;
    if (lines.length === 3 || (words.length && g.measureText(lines[lines.length - 1]).width > W - 60)) lines[lines.length - 1] = lines[lines.length - 1].slice(0, 24) + '…';
    const lw = Math.min(W - 20, Math.max(...lines.map((l) => g.measureText(l).width)) + 40), lh = lines.length * 38 + 22;
    const x0 = (W - lw) / 2, y0 = H - lh - 18;
    g.fillStyle = 'rgba(255,255,255,.94)'; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
    g.beginPath();
    if (g.roundRect) g.roundRect(x0, y0, lw, lh, 20); else g.rect(x0, y0, lw, lh);
    g.moveTo(W / 2 - 14, y0 + lh); g.lineTo(W / 2, H - 2); g.lineTo(W / 2 + 14, y0 + lh);
    g.fill(); g.stroke();
    g.fillStyle = '#16181d'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, W / 2, y0 + 30 + i * 38));
    b.tex.needsUpdate = true;
  }
  function showBubble(p, text) {
    const a = p.av; if (!a) return;
    if (!a.bubble) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
      spr.scale.set(3.2, 1, 1); spr.renderOrder = 11;
      a.root.add(spr);
      a.bubble = { cv, g: cv.getContext('2d'), tex, spr, t: 0 };
    }
    drawBubble(a.bubble, text);
    a.bubble.t = BUBBLE_S; a.bubble.spr.visible = true;
    api.bubbles++;
  }

  function makeAvatar(p) {
    const root = new THREE.Group();
    root.name = 'mp-peer-' + p.id;
    root.visible = false;
    const ch = makeChar(p, '');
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
    p.av = { root, ch, tag, ring, veh: null, vehType: '', vehKey: '', honkT: -1, pose: '', look: '', mode: '', hull: null, grab: null, bubble: null };
  }
  function disposeAvatar(p) {
    const a = p.av;
    if (!a) return;
    p.av = null;
    scene.remove(a.root);
    disposeVehicle(a.veh);
    disposeGrab(a.grab);
    if (a.ch && !a.ch.fallback) disposeChar(a.ch);
    if (a.bubble) { a.bubble.tex.dispose(); a.bubble.spr.material.dispose(); }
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
        f: !!r[6], v: VEH_OK[r[7]] ? r[7] : '', a: String(r[8] || 'stand'), d: !!r[9],
        // protocol-2 extras (absent from old clients): look, colour, paint, ride mode
        k: LOOKS[r[11]] ? r[11] : '', c: (r[12] | 0) & 15, pc: (r[13] | 0) & 0xffffff, m: MODES[r[14]] ? r[14] : '' };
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
      p.cur = { x: smp.x, y: smp.y, z: smp.z, h: smp.h, mode: smp.mode, f: smp.f, v: smp.v, m: smp.m || '' };
      const dx = smp.x - cam.x, dz = smp.z - cam.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const rm = smp.m || '';
      a.root.visible = d < AVATAR_FAR && rm !== 'metro' && rm !== 'hidden';   // inside the train: hidden
      a.root.position.set(smp.x, smp.y, smp.z);
      a.root.rotation.y = smp.h;
      // chat bubble timer runs even when hidden
      if (a.bubble && a.bubble.t > 0) {
        a.bubble.t -= dt;
        a.bubble.spr.visible = a.bubble.t > 0;
        a.bubble.spr.material.opacity = Math.min(1, a.bubble.t / 0.8);
      }
      if (!a.root.visible) continue;
      // character: rebuild when the look changes (a remote peer's look)
      if ((smp.k || '') !== a.look && !a.ch.fallback) {
        disposeChar(a.ch);
        a.ch = makeChar(p, smp.k || ''); a.look = smp.k || ''; a.pose = '';
        a.root.add(a.ch.group);
      }
      // ride-mode props
      if (rm !== a.mode) {
        if (a.hull) { a.root.remove(a.hull); a.hull = null; }
        disposeGrab(a.grab); a.grab = null;
        if (rm === 'boat:swan' || rm === 'boat:canoe') { a.hull = makeHull(rm.slice(5)); a.root.add(a.hull); }
        else if (rm === 'grab') { a.grab = makeGrab(); a.root.add(a.grab.g); }
        a.mode = rm;
      }
      // vehicle: build/swap the mesh clone when the type / colour / paint changes
      const vt = smp.f || rm ? '' : smp.v;
      const vkey = vt ? vt + '|' + (smp.c | 0) + '|' + (smp.pc | 0) : '';
      if (vkey !== a.vehKey) {
        disposeVehicle(a.veh); a.veh = null; a.vehType = vt; a.vehKey = vkey;
        if (vt) { a.veh = makeVehicle(vt, smp.c | 0, smp.pc | 0); if (a.veh) a.root.add(a.veh.group); }
      }
      const ch = a.ch;
      const enclosed = vt === 'car' || vt === 'bus';
      ch.group.visible = !enclosed;
      if (rm === 'grab' || rm === 'boat:swan' || rm === 'boat:canoe') {
        const seatY = rm === 'grab' ? -0.03 : rm === 'boat:swan' ? -0.03 : 0;
        ch.group.position.set(0, seatY, rm === 'grab' ? 0 : -0.25);
        ch.group.rotation.set(0, 0, 0);
        if (ch.hat) ch.hat.visible = rm === 'grab';
        if (a.pose !== 'drive') { ch.setPose('drive', 0.2); a.pose = 'drive'; }
        if (a.grab && a.grab.drv) a.grab.drv.update(dt);
      } else if (vt && a.veh) {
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
      // name tag fades out between TAG_FADE0 and TAG_FAR
      const fade = d <= TAG_FADE0 ? 1 : Math.max(0, 1 - (d - TAG_FADE0) / (TAG_FAR - TAG_FADE0));
      a.tag.visible = fade > 0.02;
      a.tag.material.opacity = fade;
      a.tag.position.y = vt === 'bus' ? 3.6 : vt === 'car' ? 2.1 : rm === 'boat:swan' ? 2.6 : 2.25;
      if (a.bubble) a.bubble.spr.position.y = a.tag.position.y + 0.95;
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
  let lastSent = '', lastSentT = 0, sendTimer = 0, full = false, caps = 0;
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
        caps = m.caps | 0;             // 0 = old server: no bounty events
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
        const sp = peers.get(m.id);
        if (sp) showBubble(sp, String(m.m || '').slice(0, 140));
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
    } else if (m.e === 'bust' || m.e === 'racewin') onBounty(p, m.e);
  }
  // co-op shared bounty: a friend's bust / race win pays everyone in the room a little
  const shareAt = { bust: -1e9, racewin: -1e9 };
  function onBounty(p, kind) {
    const now = performance.now();
    const paid = now - shareAt[kind] >= SHARE_CD;
    if (paid) {
      shareAt[kind] = now;
      const ps = ctx.player && ctx.player.state;
      if (ps) ps.money = (ps.money || 0) + SHARE_REWARD;
      api.shared += SHARE_REWARD;
    }
    const n = p.name;
    const [vi, en] = kind === 'bust'
      ? [`🚨 ${n} vừa tóm gọn tên cướp giật! Cả phòng được chia thưởng${paid ? ' 20.000₫' : ''} 👏`,
        `${n} just took down the bag snatcher! The whole room shares the bounty${paid ? ' (20,000₫)' : ''}`]
      : [`🏁 ${n} vừa về nhất cuộc đua quanh hồ Gươm! Cả phòng ăn mừng${paid ? ' +20.000₫' : ''} 🎉`,
        `${n} just won the lake race! The room celebrates${paid ? ' (+20,000₫)' : ''}`];
    try { if (ctx.feed && ctx.feed.post) ctx.feed.post(vi, en, 'coop'); } catch { /* optional */ }
    toast(vi, en, '#ffd54a');
    logLine('', vi, true);
    api.bounties.push({ id: p.id, kind, paid });
    if (api.bounties.length > 20) api.bounties.shift();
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
    // protocol-2 extras (an old server ignores unknown fields)
    const find = (id) => (ctx.addons || []).find((x) => x && x.id === id);
    const metro = find('metro');
    const k = 'minh';   // one playable protagonist since LOI #31 removed duo.js
    let m = '';
    if (metro && metro.ride) m = 'metro';
    else if (ctx.boats && ctx.boats.riding) m = MODES['boat:' + ctx.boats.riding] ? 'boat:' + ctx.boats.riding : 'boat:swan';
    else if (ctx.grab && ctx.grab.state && ctx.grab.state.phase === 'riding') m = 'grab';
    const c = v && Number.isInteger(v.colorIdx) ? v.colorIdx & 15 : 0;
    const pc = v && v._g && v._g.look && v._g.look.paint ? v._g.look.paint & 0xffffff : 0;
    return { t: 's', p: [r(s.x), r(s.y), r(s.z), Math.round((s.heading || 0) * 1000) / 1000, r(s.speed)],
      f: v ? 0 : 1, v: v ? v.type : '', a, d: ps.dead ? 1 : 0, k, c, pc, m };
  }
  // own co-op triggers: snatcher busted (events addon) / lake race won (core race)
  let snatchLive = false, evDone = -1;
  function bountyTick(ph) {
    if (caps < 2) return;
    const evA = (ctx.addons || []).find((x) => x && x.id === 'events');
    if (evA && evA.stats) {
      const done = evA.stats.done | 0;
      if (evDone >= 0 && done > evDone && snatchLive) { sendRaw({ t: 'ev', e: 'bust' }); api.sentBounty.push('bust'); }
      evDone = done;
      const act = evA.active;
      snatchLive = !!(act && act.kind === 'snatch');
    }
    if (ph === 'done' && racePhase !== 'done' && ctx.race.state.pos === 1) { sendRaw({ t: 'ev', e: 'racewin' }); api.sentBounty.push('racewin'); }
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
    bountyTick(ph);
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
      { key: '—', vi: 'Tóm tên cướp giật hoặc về nhất đua hồ Gươm: cả phòng được chia 20.000₫', en: 'Bust the bag snatcher or win the lake race: everyone in the room gets 20,000₫' },
      { key: 'URL', vi: 'Thêm ?mp=tênphòng&name=biệt-danh vào địa chỉ để vào phòng', en: 'Add ?mp=room&name=nick to the URL to join a room' },
    ],
    active: true,
    room, url,
    get name() { return myName; },
    get myId() { return myId; },
    get status() { return status; },
    get chatOpen() { return chatOpen; },
    get clockOff() { return clockOff; },
    peers, stats, chatLog: [], honks: 0, bubbles: 0, shared: 0, bounties: [], sentBounty: [],
    get caps() { return caps; },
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
      for (const k in hullMat) hullMat[k].dispose();
      chatBox.remove(); listEl.remove(); css.remove();
      const i = ctx.addons ? ctx.addons.indexOf(api) : -1;
      if (i >= 0) ctx.addons.splice(i, 1);
    },
  };
  ctx.mp = api;
  return api;
}
