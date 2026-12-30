// cau_dep.js — the sandal errand's fishing: from a stopped duck boat, hold Space to swing the rod and let go to cast,
// then reel the honeycomb sandal in while a catfish that likes it pulls back.
import * as THREE from 'three';

const REACH = 13, MIN_L = 2, MAX_L = 15, HIT = 1.4;   // m: cast range from the boat, shortest and longest throw, how close counts
const SWING = 1.7;                                    // s, the power needle there and back

export function createFishing(ctx, api) {
  const F = { ph: 'off', pw: 0, t: 0, L: 0, rem: 0, ten: 0, fight: false, next: 0, d: 0, miss: 0, hit: false };
  let held = false, grp = null, rod = null, line = null, lure = null, el = null, bar = null, txt = null, zone = null, pin = null;
  const ps = () => ctx.player.state;
  const boat = () => { const p = ps(), v = p.vehicle; return v && !p.onFoot && v.type === 'swan' ? v : null; };
  const toast = (vi, en, c) => ctx.hud && ctx.hud.toast && ctx.hud.toast(vi, en, c);
  const on = () => F.ph !== 'off';

  function build() {
    grp = new THREE.Group(); grp.name = 'caudep'; ctx.scene.add(grp);
    rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.035, 1, 6).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0x8a5a2b }));
    lure = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshLambertMaterial({ color: 0xff3b30 }));
    line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3)), new THREE.LineBasicMaterial({ color: 0xf5f5f5 }));
    line.frustumCulled = false; grp.add(rod, lure, line);
    el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:47;background:rgba(10,10,14,.78);color:#fff;font:600 14px/1.4 system-ui;padding:8px 16px;border-radius:10px;border:1px solid rgba(255,255,255,.25);text-align:center;pointer-events:none;';
    txt = document.createElement('div');
    bar = document.createElement('div'); bar.style.cssText = 'position:relative;height:12px;width:280px;margin:7px auto 2px;border-radius:6px;background:#39404f;overflow:hidden;';
    zone = document.createElement('div'); zone.style.cssText = 'position:absolute;top:0;bottom:0;background:#3ecf6b;';
    pin = document.createElement('div'); pin.style.cssText = 'position:absolute;top:0;bottom:0;width:5px;background:#fff;';
    bar.append(zone, pin); el.append(txt, bar); document.body.appendChild(el);
  }
  function stop() {
    if (!on()) return;
    F.ph = 'off'; held = false; ctx.freeCam = null;
    for (const o of [rod, lure, line]) { o.geometry.dispose(); o.material.dispose(); }
    ctx.scene.remove(grp); grp = null; el.remove(); el = null;
    const jb = document.getElementById('st-panel'); if (jb) jb.style.visibility = '';
  }
  const showBar = (a, b, x, col) => { bar.style.display = ''; zone.style.left = a * 100 + '%'; zone.style.width = (b - a) * 100 + '%'; zone.style.background = col; pin.style.left = 'calc(' + Math.min(1, x) * 100 + '% - 3px)'; };

  function press(d) {
    if (d === held) return;
    held = d;
    if (d && F.ph === 'ready' && F.why === '') { F.ph = 'aim'; F.t = 0; F.pw = 0; }
    else if (!d && F.ph === 'aim') { F.ph = 'fly'; F.t = 0; F.L = MIN_L + (MAX_L - MIN_L) * F.pw; }
  }
  function update(h) {
    const b = boat(), sp = api.spot();
    if (!b || !sp || ps().dead) { stop(); return; }
    const p = ps(), d = Math.hypot(sp.x - p.x, sp.z - p.z); F.d = d;
    if (!on()) { if (d > 60) return; build(); F.ph = 'ready'; F.why = 'xa'; }
    F.t += h;
    const v = Math.abs(p.speed || (b.state && b.state.speed) || 0);
    if (F.ph === 'ready') F.why = d > REACH ? 'xa' : v > 0.8 ? 'chay' : '';
    else if (F.ph === 'aim') {
      const k = (F.t % SWING) / SWING; F.pw = k < 0.5 ? k * 2 : 2 - k * 2;
      if (d > REACH + 3) { F.ph = 'ready'; held = false; }
    } else if (F.ph === 'fly') {
      if (F.t < 0.8) return;
      F.t = 0; const off = F.L - d;
      if (Math.abs(off) <= HIT) {
        F.ph = 'reel'; F.rem = d; F.ten = 0; F.fight = false; F.next = 1.6;
        toast('Móc trúng quai dép rồi! Ơ, có con cá trê đang ngậm đầu kia...', 'Hooked the strap! And a catfish has the other end...', '#8be28b');
      } else {
        F.ph = 'back'; F.miss++;
        toast(off < 0 ? ['Ngắn quá, câu trúng cái bóng của mình.', 'Chưa tới! Vịt nó quay lại nhìn kìa.'][F.miss % 2] : ['Xa quá, suýt móc trúng nón ông câu bên kia.', 'Quá tay rồi! Dép ở gần hơn cơ.'][F.miss % 2],
          off < 0 ? 'Too short.' : 'Too far.', '#ffb35c');
      }
    } else if (F.ph === 'back') { if (F.t > 0.7) F.ph = 'ready'; }
    else if (F.ph === 'reel') {
      if (F.t > F.next) { F.fight = !F.fight; F.t = 0; F.next = F.fight ? 1.1 + Math.random() * 0.8 : 1.7 + Math.random() * 1.2; }
      if (held) { F.ten += (F.fight ? 0.75 : 0.06) * h; F.rem -= (F.fight ? 0.5 : 2.1) * h; }
      else { F.ten -= 0.6 * h; if (F.fight) F.rem = Math.min(REACH, F.rem + 0.5 * h); }
      F.ten = Math.max(0, F.ten);
      if (F.ten >= 1) { F.ph = 'back'; F.t = 0; toast('Phựt! Đứt cước. Nó giằng thì phải nhả tay ra chứ!', 'Snap! Let go while it pulls.', '#ff7a5c'); }
      else if (F.rem < 1.6) { stop(); api.done(); }
    }
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  function frame() {
    if (!on()) return;
    const p = ps(), sp = api.spot(), s = api.sandal(); if (!sp) return;
    const near = F.d <= REACH + 3, ux = (sp.x - p.x) / (F.d || 1), uz = (sp.z - p.z) / (F.d || 1), wy = api.water();
    // rod: in the hands, pulled back while aiming, bent forward when the fish pulls
    const lean = F.ph === 'aim' ? -0.5 - F.pw * 0.5 : F.ph === 'fly' ? 1.1 : F.ph === 'reel' ? (F.fight ? 1.15 : 0.75) : 0.7;
    A.set(p.x + ux * 0.45, p.y + 1.15, p.z + uz * 0.45);
    B.set(A.x + ux * Math.sin(lean) * 2.6, A.y + Math.cos(lean) * 2.6, A.z + uz * Math.sin(lean) * 2.6);
    rod.position.copy(A); rod.scale.set(1, 2.6, 1); rod.quaternion.setFromUnitVectors(Y, B.clone().sub(A).normalize());
    let r = 1.2, y = B.y - 0.9;
    if (F.ph === 'fly') { const k = Math.min(1, F.t / 0.8); r = 1 + (F.L - 1) * k; y = B.y + (wy - B.y) * k + Math.sin(k * Math.PI) * 2.2; }
    else if (F.ph === 'back') { const k = Math.min(1, F.t / 0.7); r = F.L + (1.2 - F.L) * k; y = wy + (B.y - 0.9 - wy) * k; }
    else if (F.ph === 'reel') { r = F.rem; y = wy + 0.05; }
    if (F.ph === 'aim') lure.position.set(B.x, B.y - 0.7, B.z); else lure.position.set(p.x + ux * r, y, p.z + uz * r);
    if (s) {
      const q = F.ph === 'reel' ? F.rem : F.d, w = F.ph === 'reel' && F.fight ? Math.sin(performance.now() / 45) * 0.16 : 0;
      s.position.x = p.x + ux * q - uz * w; s.position.z = p.z + uz * q + ux * w;
    }
    const a = line.geometry.attributes.position, slack = F.ph === 'reel' ? Math.max(0, 0.6 - F.ten) : 0.3;
    for (let i = 0; i < 9; i++) { const k = i / 8; a.setXYZ(i, B.x + (lure.position.x - B.x) * k, B.y + (lure.position.y - B.y) * k - Math.sin(k * Math.PI) * slack, B.z + (lure.position.z - B.z) * k); }
    a.needsUpdate = true;
    line.material.color.setHex(F.ph === 'reel' && F.ten > 0.6 ? 0xff5a3c : 0xf5f5f5);
    grp.visible = near;
    // seen from the side: boat on one end, sandal on the other
    const m = Math.min(F.d, REACH) * 0.5, off = 6.4 + m * 0.8;
    ctx.freeCam = near ? { p: [p.x + ux * m - uz * off, p.y + 3.2, p.z + uz * m + ux * off], l: [p.x + ux * m, p.y - 0.1, p.z + uz * m] } : null;
    const jb = document.getElementById('st-panel'); if (jb) jb.style.visibility = near ? 'hidden' : '';
    el.style.display = near ? '' : 'none'; bar.style.display = 'none';
    const zc = (F.d - MIN_L) / (MAX_L - MIN_L), zw = HIT / (MAX_L - MIN_L);
    if (F.ph === 'ready') txt.textContent = F.why === 'xa' ? 'Lại gần thêm chút nữa' : F.why === 'chay' ? 'Dừng thuyền lại đã rồi hãy quăng cần' : 'Giữ Space để vung cần, thả ra để quăng';
    else if (F.ph === 'aim') { txt.textContent = 'Thả Space khi vạch trắng vào vùng xanh'; showBar(Math.max(0, zc - zw), Math.min(1, zc + zw), F.pw, '#3ecf6b'); }
    else if (F.ph === 'reel') { txt.textContent = F.fight ? 'Cá trê đang giằng, NHẢ Space ra!' : 'Giữ Space kéo vào · còn ' + Math.max(0, F.rem - 1.5).toFixed(1) + ' m'; txt.style.color = F.fight ? '#ff8a70' : '#fff'; showBar(0, F.ten, F.ten, F.ten > 0.6 ? '#ff5a3c' : '#ffd166'); }
    else txt.textContent = F.ph === 'fly' ? 'Vút...' : 'Cuộn dây về';
    if (F.ph !== 'reel') txt.style.color = '#fff';
  }
  // Space belongs to the rod while the stopped boat is in range (before that it brakes); V waits, the view is fixed here
  const mine = (e) => (e.code === 'Space' ? !(F.ph === 'ready' && F.why) : e.code === 'KeyV') && on() && F.d <= REACH + 3 && ctx.state.started && !ctx.state.paused;
  window.addEventListener('keydown', (e) => { if (!mine(e)) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && e.code === 'Space') press(true); }, true);
  window.addEventListener('keyup', (e) => { if (e.code === 'Space' && held) press(false); }, true);
  window.addEventListener('blur', () => { held = false; if (F.ph === 'aim') F.ph = 'ready'; });
  return { update, frame, stop, owns: mine, state: () => ({ ...F, held }),
    tip: () => (F.ph === 'reel' ? 'Kéo dép vào, cá giằng thì nhả tay.' : F.d <= REACH && on() ? 'Giữ Space vung cần, thả ra để quăng vào chiếc dép.' : 'Đạp vịt lại gần chiếc dép rồi dừng lại.') };
}
