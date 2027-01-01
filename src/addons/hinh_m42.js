// hinh_m42.js — the visual layer of mission ch9m42 "Nhà ống bốn mét vuông".
// Canvas facades (12 Hanoi storey themes), neighbour rows, the site, the skyline
// behind (Old Quarter roofs, Hoan Kiem lake, drifting clouds and birds), crane
// dressing and the effect pools (dust, bricks, mortar, confetti, crack flash).
// tro_nhaong.js imports this statically. Nothing here touches the rules.
// Local frame: x east (crane side +x), z south (street/camera side +z), y up.

const rnd = (a, b) => a + Math.random() * (b - a);
const FC = {};                                          // module texture cache: shared, bounded

function tex(THREE, key, w, h, paint) {
  if (FC[key]) return FC[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.__h42 = true;                                        // shared: dispose() must keep it
  FC[key] = t;
  return t;
}
// speckle grain over a base fill — every wall surface gets it
function grain(g, w, h, base, n, amp) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = ((Math.random() * amp) | 0) - amp / 2;
    g.fillStyle = 'rgba(' + (128 + v) + ',' + (122 + v) + ',' + (110 + v) + ',0.10)';
    g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(1, 3));
  }
}
function drips(g, w, h, n, col) {                      // rain streaks under sills and cracks
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h * 0.6;
    g.fillStyle = col || 'rgba(70,62,50,' + rnd(0.05, 0.14) + ')';
    g.fillRect(x, y, rnd(1.5, 4), rnd(20, h - y));
  }
}
function win(g, x, y, w, h, o) {                       // framed window: o = {lit, bars, curtain, open, glass}
  o = o || {};
  g.fillStyle = 'rgba(40,34,26,0.85)'; g.fillRect(x - 3, y - 3, w + 6, h + 6);          // reveal shadow
  g.fillStyle = o.glass || (o.lit ? '#ffd98a' : '#2c3a46'); g.fillRect(x, y, w, h);
  if (o.lit) { const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,170,60,0.15)'); g.fillStyle = gr; g.fillRect(x, y, w, h); }
  g.strokeStyle = '#d8d2c2'; g.lineWidth = 3; g.strokeRect(x, y, w, h);                 // frame
  g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke();        // mullion
  if (o.curtain) { g.fillStyle = o.curtain; g.fillRect(x + 2, y + 2, w * 0.3, h - 4); g.fillRect(x + w - 2 - w * 0.3, y + 2, w * 0.3, h - 4); }
  if (o.open) { g.fillStyle = 'rgba(20,16,12,0.9)'; g.fillRect(x + w * 0.5, y, w * 0.5, h); }   // one sash swung open (dark inside)
  if (o.bars) { g.strokeStyle = '#3c4247'; g.lineWidth = 2.5; for (let bx = x + 5; bx < x + w; bx += 7) { g.beginPath(); g.moveTo(bx, y); g.lineTo(bx, y + h); g.stroke(); } }
  g.fillStyle = 'rgba(216,210,194,0.9)'; g.fillRect(x - 5, y + h + 3, w + 10, 4);       // sill
}
function sign(g, x, y, w, h, bg, fg, text, px) {       // shop sign; text is a menu/street name only
  g.fillStyle = 'rgba(30,26,20,0.6)'; g.fillRect(x + 2, y + 3, w, h);
  g.fillStyle = bg; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = px || h * 0.55;
  do { g.font = '800 ' + s + 'px "Be Vietnam Pro",system-ui,sans-serif'; s -= 2; } while (g.measureText(text).width > w - 14 && s > 8);
  g.fillText(text, x + w / 2, y + h / 2 + 1);
}
function acUnit(g, x, y, s) {                          // wall AC unit, s = width in px
  g.fillStyle = '#c9ced2'; g.fillRect(x, y, s, s * 0.66);
  g.strokeStyle = '#8a9096'; g.lineWidth = 2; g.strokeRect(x, y, s, s * 0.66);
  g.beginPath(); g.arc(x + s * 0.32, y + s * 0.33, s * 0.22, 0, 7); g.stroke();
  g.fillStyle = '#6f767c'; for (let i = 0; i < 4; i++) g.fillRect(x + s * 0.6, y + 4 + i * s * 0.14, s * 0.3, 2);
  g.strokeStyle = '#9aa0a6'; g.beginPath(); g.moveTo(x + s, y + s * 0.5); g.lineTo(x + s + 10, y + s * 0.5); g.lineTo(x + s + 10, y - 14); g.stroke();
}

// ---- the twelve storey themes, front facade 512x288 (4 m x 2.2 m) ----
// Each returns paint(g,w,h); wall colour comes from the slab behind the plane.
const THEME = [
  // 0 ground floor: shutter grocery
  (g, w, h) => {
    grain(g, w, h, '#c8b48e', 2600);
    g.fillStyle = '#8f8577'; g.fillRect(0, h - 26, w, 26);                      // worn kerb strip
    const sx = 30, sy = 60, sw = 250, sh = h - sy - 10;
    g.fillStyle = '#5d666d'; g.fillRect(sx, sy, sw, sh);                        // cửa cuốn
    for (let y = sy; y < sy + sh; y += 9) { g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(sx, y, sw, 3); g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(sx, y + 6, sw, 2); }
    g.fillStyle = '#3c4247'; g.fillRect(sx - 6, sy - 12, sw + 12, 14);          // shutter box
    sign(g, sx - 10, 14, sw + 20, 40, '#1d5fa8', '#fff', 'TẠP HÓA', 26);
    win(g, 330, 70, 130, 90, { bars: true });
    g.fillStyle = '#7c5530'; g.fillRect(330, 190, 60, 44); g.fillRect(398, 200, 52, 34);   // fruit crates
    g.fillStyle = '#c8452f'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(338 + (i % 4) * 13, 198 + ((i / 4) | 0) * 12, 5, 0, 7); g.fill(); }
    g.fillStyle = '#5f9e3a'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(404 + (i % 3) * 14, 208 + ((i / 3) | 0) * 11, 5, 0, 7); g.fill(); }
    drips(g, w, h, 8);
  },
  // 1 karaoke: coloured lights, dark facade
  (g, w, h) => {
    grain(g, w, h, '#4a4258', 2200);
    sign(g, 24, 12, 300, 44, '#7a1fa8', '#ffe14a', 'CARAO', 30);
    const cols = ['#ff4d6d', '#4dd2ff', '#ffe14a', '#7CFC9A', '#ff9d4d'];
    for (let i = 0; i < 16; i++) {
      const x = 20 + (i % 8) * 62, y = i < 8 ? 64 : h - 26, c = cols[i % 5];
      const gr = g.createRadialGradient(x, y, 1, x, y, 26);
      gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, 26, 0, 7); g.fill();
    }
    win(g, 60, 96, 150, 110, { lit: true, glass: '#3a2c52', curtain: '#a8324a' });
    win(g, 280, 96, 150, 110, { lit: true, glass: '#274058', bars: true });
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.font = '600 15px system-ui'; g.textAlign = 'left';
    g.fillText('ca dao • tan tinh', 300, h - 34);
    drips(g, w, h, 5, 'rgba(20,16,26,0.2)');
  },
  // 2 iron cage balcony (chuồng cọp) with plant pots
  (g, w, h) => {
    grain(g, w, h, '#b9c4bb', 2400);
    sign(g, 350, 16, 140, 34, '#2c6e49', '#fff', 'SO 12', 20);
    win(g, 40, 60, 120, 100, { open: true, curtain: '#d9c9a8' });
    win(g, 200, 60, 110, 100, { bars: true });
    g.fillStyle = 'rgba(154,167,173,0.35)'; g.fillRect(16, 50, 300, 150);       // cage shadow box
    g.strokeStyle = '#3c4247'; g.lineWidth = 4;
    for (let x = 20; x < 320; x += 16) { g.beginPath(); g.moveTo(x, 50); g.lineTo(x, 200); g.stroke(); }
    g.strokeRect(18, 50, 304, 4); g.strokeRect(18, 196, 304, 6);
    for (const [px, py, c] of [[50, 168, '#c8452f'], [110, 172, '#e0a03a'], [240, 166, '#5f9e3a']]) {   // pots on the cage floor
      g.fillStyle = '#a8552f'; g.fillRect(px, py, 26, 22);
      g.fillStyle = c; g.beginPath(); g.arc(px + 13, py - 6, 13, 0, 7); g.fill();
      g.fillStyle = '#3f7d3a'; g.beginPath(); g.arc(px + 4, py - 12, 8, 0, 7); g.arc(px + 21, py - 10, 7, 0, 7); g.fill();
    }
    acUnit(g, 380, 90, 84);
    drips(g, w, h, 7);
  },
  // 3 clothes-drying floor
  (g, w, h) => {
    grain(g, w, h, '#d3c3a0', 2400);
    win(g, 40, 56, 120, 96, { open: true });
    win(g, 330, 56, 120, 96, { curtain: '#9fc4b0' });
    g.strokeStyle = '#4a4f55'; g.lineWidth = 3;
    for (const y of [40, 66]) { g.beginPath(); g.moveTo(10, y); g.quadraticCurveTo(w / 2, y + 12, w - 10, y); g.stroke(); }   // sagging lines
    const clo = ['#e86a8a', '#6ab8e8', '#f2efe4', '#8fd14f', '#f2c14e', '#b57fd6'];
    for (let i = 0; i < 6; i++) {
      const x = 40 + i * 78, y = 44 + (i % 2) * 26, c = clo[i];
      g.fillStyle = c; g.beginPath();
      g.moveTo(x, y); g.lineTo(x + 34, y); g.lineTo(x + 30, y + 40); g.lineTo(x + 4, y + 42); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x + 14, y + 4, 4, 36);
    }
    g.fillStyle = '#6a4a2a'; g.fillRect(200, 190, 90, 16); g.fillRect(206, 206, 8, 40); g.fillRect(276, 206, 8, 40);   // bench
    drips(g, w, h, 6);
  },
  // 4 dancing girl: lit room, speaker, open window (person placed by tro_nhaong)
  (g, w, h) => {
    grain(g, w, h, '#c9a3b5', 2200);
    sign(g, 30, 14, 180, 36, '#b03060', '#ffe9f2', 'NHẠC TRẺ', 20);
    win(g, 70, 70, 170, 130, { open: true, lit: true, glass: '#52304a' });
    g.fillStyle = '#26222a'; g.fillRect(290, 120, 56, 90);                       // speaker stack
    g.strokeStyle = '#57505e'; g.lineWidth = 2;
    for (const [cx, cy, r] of [[318, 146, 18], [318, 186, 12]]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
    g.fillStyle = '#ff4d6d'; g.beginPath(); g.arc(318, 146, 6, 0, 7); g.fill();
    win(g, 380, 80, 100, 90, { bars: true, curtain: '#f2a6c8' });
    g.fillStyle = 'rgba(255,220,120,0.25)'; g.beginPath(); g.ellipse(155, 250, 120, 26, 0, 0, 7); g.fill();   // light spill on the ledge
    drips(g, w, h, 5);
  },
  // 5 old man watering: plants everywhere, calm
  (g, w, h) => {
    grain(g, w, h, '#9fc4b0', 2400);
    sign(g, 360, 16, 130, 32, '#2c6e49', '#fff', 'CÂY CẢNH', 18);
    win(g, 60, 56, 140, 100, { open: true, curtain: '#dfe8d2' });
    win(g, 260, 56, 120, 100, { glass: '#31424e' });
    g.fillStyle = '#7c5530'; g.fillRect(30, 196, 430, 12);                        // plant shelf
    for (let i = 0; i < 7; i++) {
      const x = 44 + i * 60;
      g.fillStyle = i % 2 ? '#a8552f' : '#8a6a4a'; g.fillRect(x, 172, 30, 24);
      g.fillStyle = '#3f7d3a';
      for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + 6 + k * 6, 164 - (k % 2) * 8, 9, 5, rnd(-0.6, 0.6), 0, 7); g.fill(); }
    }
    g.fillStyle = '#57626b'; g.fillRect(430, 150, 16, 26); g.fillRect(446, 158, 22, 6);   // watering can silhouette
    drips(g, w, h, 6);
  },
  // 6 rooster morning: rice baskets, cage with a rooster on the ledge
  (g, w, h) => {
    grain(g, w, h, '#dfc069', 2400);
    sign(g, 40, 14, 200, 36, '#a8452a', '#ffe9c9', 'GÀ GÁY', 22);
    win(g, 290, 60, 150, 100, { open: true, lit: true, glass: '#6b5a32' });
    g.fillStyle = '#c9a25a'; g.beginPath(); g.ellipse(90, 214, 34, 12, 0, 0, 7); g.fill();   //sticky-rice baskets
    g.fillStyle = '#e8d9a0'; g.beginPath(); g.ellipse(90, 208, 28, 8, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(160, 218, 28, 10, 0, 0, 7); g.fill();
    g.fillStyle = '#b03a2e'; g.beginPath(); g.moveTo(210, 150); g.lineTo(238, 150); g.lineTo(232, 196); g.lineTo(216, 196); g.closePath(); g.fill();  // rooster body
    g.fillStyle = '#8a2a1e'; g.beginPath(); g.moveTo(236, 152); g.lineTo(258, 130); g.lineTo(252, 168); g.closePath(); g.fill();                     // tail
    g.fillStyle = '#e8b923'; g.beginPath(); g.moveTo(206, 148); g.lineTo(196, 138); g.lineTo(204, 132); g.closePath(); g.fill();                     // beak up, crowing
    g.fillStyle = '#d43a3a'; g.beginPath(); g.arc(212, 140, 5, 0, 7); g.fill();                                                                       // comb
    g.fillStyle = '#fff'; g.beginPath(); g.arc(216, 152, 3, 0, 7); g.fill();
    drips(g, w, h, 6);
  },
  // 7 fish tank: glowing blue window
  (g, w, h) => {
    grain(g, w, h, '#93b4d6', 2200);
    win(g, 50, 60, 180, 120, { glass: '#123a52' });
    const gr = g.createLinearGradient(50, 60, 50, 180);
    gr.addColorStop(0, 'rgba(90,200,255,0.55)'); gr.addColorStop(1, 'rgba(20,80,140,0.75)');
    g.fillStyle = gr; g.fillRect(53, 63, 174, 114);                                    // the tank glows
    g.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(66 + Math.random() * 148, 80 + Math.random() * 90, rnd(1.5, 4), 0, 7); g.fill(); }   // bubbles
    g.fillStyle = '#e86a3a';
    for (let i = 0; i < 3; i++) { const fx = 80 + i * 50, fy = 120 + (i % 2) * 30; g.beginPath(); g.ellipse(fx, fy, 9, 4, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(fx + 8, fy); g.lineTo(fx + 15, fy - 4); g.lineTo(fx + 15, fy + 4); g.closePath(); g.fill(); }
    g.fillStyle = '#2c6e49'; for (let i = 0; i < 5; i++) { g.fillRect(60 + i * 36, 158, 4, -rnd(14, 26)); }                                        // plants
    sign(g, 300, 30, 180, 40, '#155a78', '#bfe9ff', 'CÁ CẢNH', 22);
    win(g, 320, 100, 130, 90, { bars: true });
    acUnit(g, 330, 210, 76);
    drips(g, w, h, 6);
  },
  // 8 ancestor altar: red lamp, incense smoke, gold paper
  (g, w, h) => {
    grain(g, w, h, '#b5735a', 2400);
    win(g, 40, 56, 130, 100, { bars: true, curtain: '#8a2a1e' });
    g.fillStyle = '#5a2c1e'; g.fillRect(210, 120, 250, 14);                                    // altar table
    g.fillRect(216, 134, 10, 88); g.fillRect(444, 134, 10, 88);
    g.fillStyle = '#7a1f14'; g.fillRect(230, 60, 200, 60);                                     // shrine back panel
    g.fillStyle = '#e8b923'; g.fillRect(238, 68, 184, 6); g.fillRect(238, 106, 184, 6);
    const lamp = g.createRadialGradient(330, 92, 2, 330, 92, 34);                              // the red lamp
    lamp.addColorStop(0, '#ff8a5c'); lamp.addColorStop(0.4, '#d43a2a'); lamp.addColorStop(1, 'rgba(120,20,10,0)');
    g.fillStyle = lamp; g.beginPath(); g.arc(330, 92, 34, 0, 7); g.fill();
    g.fillStyle = '#e8d9a0'; for (let i = 0; i < 3; i++) g.fillRect(280 + i * 40, 108, 5, -18); // incense sticks
    g.strokeStyle = 'rgba(220,220,210,0.4)'; g.lineWidth = 2;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(282 + i * 40, 90); g.quadraticCurveTo(276 + i * 40, 74, 286 + i * 40, 60); g.stroke(); }
    g.fillStyle = '#d43a3a'; for (let i = 0; i < 5; i++) g.fillRect(226 + i * 46, 140, 26, 16); // red paper strips
    g.fillStyle = '#e8b923'; g.font = '600 12px system-ui'; g.textAlign = 'center'; g.fillText('thắp hương', 330, 200);
    drips(g, w, h, 5);
  },
  // 9 coffee shop: chairs, small tables, plant, warm sign
  (g, w, h) => {
    grain(g, w, h, '#8a6a4a', 2200);
    sign(g, 60, 12, 390, 46, '#3a2a1e', '#e8c88a', 'CÀ PHÊ QUÁN', 28);
    g.fillStyle = 'rgba(58,42,30,0.5)'; g.fillRect(40, 66, 430, 12);                           // awning bar
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#a8452a' : '#e8d9a0'; g.fillRect(44 + i * 48, 66, 44, 26); }   // striped awning
    win(g, 60, 104, 130, 96, { open: true, lit: true, glass: '#4a3a26' });
    win(g, 320, 104, 130, 96, { lit: true, glass: '#4a3a26', curtain: '#c9a25a' });
    g.fillStyle = '#2c2620';                                                                     // table + two chairs
    g.beginPath(); g.ellipse(250, 196, 30, 9, 0, 0, 7); g.fill(); g.fillRect(246, 196, 8, 44);
    for (const cx of [206, 288]) { g.fillRect(cx, 168, 6, 60); g.fillRect(cx - 2, 168, 26, 6); g.fillRect(cx + 18, 174, 6, 34); }
    g.fillStyle = '#e8e2d2'; g.fillRect(240, 186, 10, 8); g.fillRect(256, 186, 10, 8);          // cups
    drips(g, w, h, 6);
  },
  // 10 tangled AC units: pipes crossing the wall
  (g, w, h) => {
    grain(g, w, h, '#b8bcc2', 2400);
    win(g, 40, 50, 120, 90, { bars: true });
    win(g, 210, 50, 120, 90, { curtain: '#6ab8e8' });
    win(g, 380, 50, 100, 90, { bars: true });
    acUnit(g, 30, 160, 92); acUnit(g, 140, 176, 80); acUnit(g, 240, 156, 96); acUnit(g, 360, 178, 84);
    g.strokeStyle = '#8a9096'; g.lineWidth = 5;
    for (const [x0, y0, x1, y1] of [[122, 180, 140, 196], [220, 196, 240, 176], [336, 176, 360, 196], [444, 200, 470, 150], [70, 160, 70, 30], [288, 156, 288, 24]]) {
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + rnd(-16, 16), (y0 + y1) / 2, x1, y1); g.stroke();
    }
    g.strokeStyle = '#5d666d'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { const x = 20 + i * 100; g.beginPath(); g.moveTo(x, 24); g.quadraticCurveTo(x + 50, 40, x + 100, 20); g.stroke(); }  // cable tangle
    sign(g, 180, 232, 160, 34, '#555b60', '#ffe14a', 'SỬA ĐIỀU HÒA', 17);
    drips(g, w, h, 9);
  },
  // 11 top floor: brick parapet, the inox tank and corrugated roof ride on top (3D)
  (g, w, h) => {
    grain(g, w, h, '#c2b8a8', 2400);
    g.fillStyle = 'rgba(120,60,40,0.25)'; g.fillRect(0, 0, w, 30);                              // parapet band
    for (let y = 4; y < 30; y += 9) for (let x = (y % 18 ? 0 : 12); x < w; x += 26) { g.strokeStyle = 'rgba(90,50,34,0.4)'; g.lineWidth = 1.5; g.strokeRect(x, y, 24, 8); }
    win(g, 60, 70, 130, 100, { open: true, curtain: '#d9c9a8' });
    win(g, 320, 70, 130, 100, { glass: '#31424e', bars: true });
    g.strokeStyle = '#5d666d'; g.lineWidth = 3;                                                  // satellite dish + aerial
    g.beginPath(); g.arc(470, 60, 16, Math.PI * 0.6, Math.PI * 1.7); g.stroke();
    g.beginPath(); g.moveTo(470, 60); g.lineTo(470, 96); g.stroke();
    g.beginPath(); g.moveTo(240, 40); g.lineTo(240, 12); g.moveTo(228, 20); g.lineTo(252, 20); g.moveTo(232, 28); g.lineTo(248, 28); g.stroke();
    g.fillStyle = '#8f8577'; g.fillRect(0, h - 14, w, 14);
    drips(g, w, h, 7);
  },
];

// generic neighbour facade: 3 variants, tinted per instance
function nbTex(THREE, v) {
  return tex(THREE, 'nb' + v, 256, 448, (g, w, h) => {
    grain(g, w, h, ['#c9b48f', '#b5735a', '#9fb7c4'][v], 3000);
    const rows = v === 1 ? 4 : 3;
    for (let r = 0; r < rows; r++) {
      const y = 60 + r * ((h - 120) / rows);
      win(g, 30, y, 80, 64, { bars: r % 2 === 0, curtain: r % 3 === 0 ? '#d9c9a8' : null, lit: (r + v) % 3 === 1 });
      win(g, 146, y, 80, 64, { open: (r + v) % 2 === 0 });
      if ((r + v) % 2 === 0) {                                                       // little balcony with laundry
        g.strokeStyle = '#4a4f55'; g.lineWidth = 2.5;
        g.strokeRect(20, y + 66, 216, 26);
        for (let x = 26; x < 232; x += 14) { g.beginPath(); g.moveTo(x, y + 66); g.lineTo(x, y + 92); g.stroke(); }
        if (r % 2 === 0) { g.fillStyle = ['#e86a8a', '#6ab8e8', '#f2efe4'][(r + v) % 3]; g.fillRect(60 + r * 30, y + 70, 22, 18); }
      }
    }
    g.fillStyle = '#6a4a2a'; g.fillRect(96, h - 66, 64, 66);                          // door
    g.fillStyle = '#2c2620'; g.beginPath(); g.arc(150, h - 34, 3, 0, 7); g.fill();
    sign(g, 40, h - 96, 176, 30, ['#1d5fa8', '#a8452a', '#2c6e49'][v], '#fff', ['PHỐ HOA LOA', 'QUÁN PHỞ', 'TƯ VẤN'][v], 18);
    acUnit(g, 190, 40, 52);
    drips(g, w, h, 12);
  });
}
// corrugated roof stripe
function tonTex(THREE) {
  return tex(THREE, 'ton', 128, 128, (g, w, h) => {
    for (let x = 0; x < w; x += 8) {
      const v = 120 + Math.sin(x * 0.8) * 30;
      g.fillStyle = 'rgb(' + ((v * 1.05) | 0) + ',' + ((v * 0.8) | 0) + ',' + ((v * 0.7) | 0) + ')';
      g.fillRect(x, 0, 8, h);
    }
    g.fillStyle = 'rgba(90,40,20,0.25)';
    for (let i = 0; i < 10; i++) g.fillRect(Math.random() * w, Math.random() * h, rnd(4, 14), rnd(3, 8));
  });
}
// site concrete: cracks, gravel, tyre marks, a painted landing zone
function siteTex(THREE) {
  return tex(THREE, 'site', 512, 512, (g, w, h) => {
    grain(g, w, h, '#8f8c84', 9000, 40);
    for (let i = 0; i < 10; i++) {                                            // cracks
      g.strokeStyle = 'rgba(50,46,40,' + rnd(0.3, 0.55) + ')'; g.lineWidth = rnd(0.8, 2);
      let x = Math.random() * w, y = Math.random() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += rnd(-40, 40); y += rnd(-40, 40); g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 16; i++) {                                            // dirt/sand patches
      g.fillStyle = 'rgba(' + (150 + rnd(-20, 20)) + ',' + (132 + rnd(-16, 16)) + ',' + (100 + rnd(-14, 14)) + ',' + rnd(0.1, 0.24) + ')';
      g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rnd(20, 70), rnd(14, 44), rnd(0, 3), 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(40,38,34,0.18)'; g.lineWidth = 9;                   // tyre marks to the crane side
    for (const off of [-7, 7]) { g.beginPath(); g.moveTo(w * 0.62 + off, h * 0.5); g.quadraticCurveTo(w * 0.8, h * 0.5 + off * 3, w, h * 0.42 + off * 2); g.stroke(); }
    g.strokeStyle = 'rgba(216,178,58,0.85)'; g.lineWidth = 7;                 // painted landing zone
    g.setLineDash([26, 18]); g.strokeRect(w * 0.5 - 66, h * 0.5 - 62, 132, 104); g.setLineDash([]);
    g.fillStyle = 'rgba(216,178,58,0.5)'; g.font = '800 22px system-ui'; g.textAlign = 'center';
    g.fillText('VÙNG THẢ', w * 0.5, h * 0.5 + 4);
    g.fillStyle = 'rgba(168,69,42,0.5)';                                      // brick dust near the pile
    g.beginPath(); g.ellipse(w * 0.2, h * 0.72, 60, 34, 0.3, 0, 7); g.fill();
  });
}
// soft blob shadow
function blobTex(THREE) {
  return tex(THREE, 'blob', 64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
// plaster grain for tinted boxes (walls, slabs): noise only, so tinting stays clean
function plasterTex(THREE) {
  return tex(THREE, 'plaster', 128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = 225 + ((Math.random() * 30) | 0);
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + ((v - 6) | 0) + ',0.5)';
      g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(1, 3));
    }
    g.strokeStyle = 'rgba(160,150,135,0.35)'; g.lineWidth = 1;
    for (let i = 0; i < 4; i++) {                                            // hairline cracks
      let x = Math.random() * w, y = Math.random() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += rnd(-20, 20); y += rnd(-14, 14); g.lineTo(x, y); }
      g.stroke();
    }
  });
}

// ---- instancing helper ----
function inst(THREE, geo, mat, n, fill) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.frustumCulled = false;
  const d = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
    fill(d, i); d.updateMatrix(); m.setMatrixAt(i, d.matrix);
  }
  m.instanceMatrix.needsUpdate = true;
  return m;
}
const tint = (THREE, m, cols) => {
  const c = new THREE.Color();
  for (let i = 0; i < cols.length; i++) m.setColorAt(i, c.setHex(cols[i]));
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
};

// ---- one storey: tinted slab + themed facade plane + a couple of 3D props ----
// i = theme 0..11; returns { g, props } — props are extra children for special floors
function floorUnit(THREE, i, W, FH, D, col, keep) {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, FH - 0.08, D),
    new THREE.MeshLambertMaterial({ color: col, map: plasterTex(THREE) }));
  wall.position.y = FH / 2; wall.castShadow = true; g.add(wall);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, FH - 0.12),
    new THREE.MeshLambertMaterial({ map: tex(THREE, 'fac' + i, 512, 288, THEME[i]) }));
  face.position.set(0, FH / 2, D / 2 + 0.02); g.add(face);
  const props = [];
  const add = (m) => { g.add(m); props.push(m); return m; };
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  if (i === 2) {                                                                                   // cage-balcony ledge
    const led = add(new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 0.8), lam(0x8d9299)));
    led.position.set(0.1, 0.62, D / 2 + 0.4);
    const rail = add(new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.07, 0.07), lam(0x3c4247)));
    rail.position.set(0.1, 1.32, D / 2 + 0.78);
  }
  if (i === 3) {                                                                                   // real drying line out front
    const line = add(new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.04, 0.04), lam(0x4a4f55)));
    line.position.set(0, FH - 0.3, D / 2 + 0.42);
    const clo = [0xe86a8a, 0x6ab8e8, 0xf2efe4, 0x8fd14f];
    for (let k = 0; k < 4; k++) {
      const c = add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.46, 0.03), lam(clo[k])));
      c.position.set(-1.2 + k * 0.8, FH - 0.56, D / 2 + 0.42);
    }
  }
  if (i === 5) {                                                                                   // watering can on the shelf
    const can = add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 8), lam(0x7d848b)));
    can.position.set(1.5, 0.75, D / 2 + 0.3);
  }
  if (i === 6) {                                                                                   // a real rooster on the ledge, crowing
    const roo = add(new THREE.Group());
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lam(0xb03a2e)); body.scale.set(1.3, 1, 0.9); roo.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 6), lam(0xc94a34)); head.position.set(0.18, 0.14, 0); roo.add(head);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.03), lam(0xd43a3a)); comb.position.set(0.18, 0.22, 0); roo.add(comb);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 5), lam(0x2c6e49)); tail.position.set(-0.24, 0.1, 0); tail.rotation.z = 0.9; roo.add(tail);
    roo.position.set(-1.3, FH - 0.55, D / 2 + 0.3);
    g.userData.roo = roo;
  }
  if (i === 11) {                                                                                  // rooftop: inox tank + corrugated roof
    const roof = add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.09, D + 0.3),
      new THREE.MeshLambertMaterial({ map: tonTex(THREE), color: 0xb5735a })));
    roof.position.y = FH + 0.04; roof.rotation.x = -0.05;
    const tank = add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.95, 14),
      new THREE.MeshLambertMaterial({ color: 0xd8dde0, emissive: 0x2a2e30 })));
    tank.position.set(-1.1, FH + 0.55, -0.4);
    const lid = add(new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.07, 14), lam(0x9aa7ad)));
    lid.position.set(-1.1, FH + 1.05, -0.4);
    for (const [lx, lz] of [[-1.45, -0.75], [-0.75, -0.75], [-1.45, -0.05], [-0.75, -0.05]]) {
      const leg = add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.06), lam(0x5d666d)));
      leg.position.set(lx, FH + 0.2, lz);
    }
    void keep;
  }
  return { g, props };
}

// plain side wall: plaster + window grid + AC units, for the face turned to the site
function sideTex(THREE) {
  return tex(THREE, 'side42', 128, 128, (g, w, h) => {
    g.fillStyle = '#b3a893'; g.fillRect(0, 0, w, h);
    grain(g, w, h, '#8f8c84', 2500, 22);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const x = 12 + c * 40, y = 10 + r * 40;
      g.fillStyle = rnd() < 0.5 ? '#2e3d4d' : '#57677a'; g.fillRect(x, y, 22, 26);
      g.strokeStyle = '#e8e2d4'; g.lineWidth = 2; g.strokeRect(x, y, 22, 26);
      if (rnd() < 0.4) { g.fillStyle = '#c8cdd2'; g.fillRect(x + 4, y + 28, 14, 8); }   // AC unit
    }
    drips(g, w, h, 6);
  });
}

// ---- neighbour house: tinted wall + themed facade + corrugated roof ----
function neighbour(THREE, x, z, w, hgt, d, v, ry) {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d),
    new THREE.MeshLambertMaterial({ color: [0xc9b48f, 0xb5735a, 0x9fb7c4][v % 3], map: plasterTex(THREE) }));
  wall.position.y = hgt / 2; wall.castShadow = true; g.add(wall);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, hgt - 0.1),
    new THREE.MeshLambertMaterial({ map: nbTex(THREE, v % 3) }));
  face.position.set(0, hgt / 2, d / 2 + 0.02); g.add(face);
  // the side facing the site centre gets windows too, so no blank grey wall shows
  const sx = x < 0 ? 1 : -1;
  const side = new THREE.Mesh(new THREE.PlaneGeometry(d - 0.08, hgt - 0.1),
    new THREE.MeshLambertMaterial({ map: sideTex(THREE) }));
  side.position.set(sx * (w / 2 + 0.02), hgt / 2, 0); side.rotation.y = sx * Math.PI / 2;
  g.add(side);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.1, d + 0.5),
    new THREE.MeshLambertMaterial({ map: tonTex(THREE), color: v % 2 ? 0x8a5a44 : 0x6f767c }));
  roof.position.y = hgt + 0.05; roof.rotation.x = -0.06; g.add(roof);
  const par = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.22, 0.1),
    new THREE.MeshLambertMaterial({ color: 0x8f8577 }));
  par.position.set(0, hgt + 0.2, d / 2 + 0.15); g.add(par);
  g.position.set(x, 0, z); g.rotation.y = ry || 0;
  return g;
}

// ---- kho tube houses: the real GLB neighbours of the alley (inst = 1 draw per model).
//      muon missing or a load fails -> the old painted box stands in for that slot. ----
const KHO_ROW = [
  ['kho/nha_ong2', -7.4, -16.6, 0.05], ['kho/nha_ong2', 11.9, -17.0, -0.06],
  ['kho/nha_ong3', 7.6, -16.4, -0.04], ['kho/nha_ong3', -16.6, -17.6, 0.14],
  ['kho/nha_ong4', -11.8, -16.8, 0.08], ['kho/nha_ong4', 16.8, -17.4, -0.12],
];
function khoRow(THREE, root, muon) {
  // asphalt alley strip behind the site so the houses stand on a street, not on grass
  const road = new THREE.Mesh(new THREE.PlaneGeometry(36, 14),
    new THREE.MeshLambertMaterial({ map: tex(THREE, 'alley42', 256, 128, (g, w, h) => {
      grain(g, w, h, '#5b5852', 2200, 40);
      g.fillStyle = 'rgba(214,204,176,0.4)';
      for (let x = 10; x < w - 20; x += 44) g.fillRect(x, h / 2 - 2, 24, 4);   // worn centre line
      g.fillStyle = 'rgba(150,142,128,0.4)'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
      g.fillStyle = 'rgba(120,110,96,0.3)';
      for (let i = 0; i < 26; i++) g.fillRect(Math.random() * w, Math.random() * h, rnd(6, 20), rnd(3, 9));
    }) }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0.03, -17); root.add(road);
  const box = (x, z, ry, v) => root.add(neighbour(THREE, x, z, 4.6, rnd(6.4, 10.4), 4.2, v, ry));
  if (!muon) { KHO_ROW.forEach(([nm, x, z, ry], i) => box(x, z, ry, i % 3)); return; }
  const byName = {};
  for (const [nm, x, z, ry] of KHO_ROW) (byName[nm] = byName[nm] || []).push([x, z, ry]);
  let v = 0;
  for (const nm in byName) {
    const slots = byName[nm], vv = v++;
    muon.inst(nm, slots.length).then((im) => {
      if (!root.parent) return;
      if (!im) { for (const [x, z, ry] of slots) box(x, z, ry, vv); return; }
      const d = new THREE.Object3D();
      slots.forEach(([x, z, ry], i) => {
        d.position.set(x, 0, z); d.rotation.set(0, ry, 0); d.scale.set(1, 1, 1); d.updateMatrix();
        im.set(i, d.matrix);
      });
      im.flush(); root.add(im.group);
    });
  }
}

// ---- the construction site: textured ground, kerb, brick pile, kho crates, blobs ----
function site(THREE, root, muon) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(36, 22),
    new THREE.MeshLambertMaterial({ map: siteTex(THREE) }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.02; root.add(ground);
  const kerbMat = new THREE.MeshLambertMaterial({ color: 0xa9a294, map: plasterTex(THREE) });
  for (const [x, z, w, d] of [[0, 10.8, 36, 0.5], [0, -10.8, 36, 0.5], [-17.8, 0, 0.5, 22], [17.8, 0, 0.5, 22]]) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), kerbMat);
    k.position.set(x, 0.11, z); root.add(k);
  }
  // brick pile + loose bricks + sand heap
  const brickMat = new THREE.MeshLambertMaterial({ color: 0xa8552f });
  const pile = inst(THREE, new THREE.BoxGeometry(0.42, 0.14, 0.22), brickMat, 30, (o, i) => {
    const row = (i / 6) | 0;
    o.position.set(-6.6 + (i % 6) * 0.46 + (row % 2) * 0.2, 0.09 + row * 0.15, 3.4 + (row % 3) * 0.05);
    o.rotation.y = rnd(-0.12, 0.12);
  });
  root.add(pile);
  // building materials from the kho: crates, cardboard, tarp-covered piles, rolled sheets
  if (muon) {
    const P = [
      ['kho/thung_giay', 4, -8.4, 4.6, 0.4], ['kho/thung_go', 4, 8.8, 3.4, -0.3],
      ['kho/thung_xop_ho', 5, 6.4, 5.6, 0.2], ['kho/giay_vun', 2, -5.2, 4.6, 0.1],
      ['kho/cuon_day', 5, 2.6, 6.4, 0.0],
    ];
    for (const [nm, n, x, z, ry] of P) muon.inst(nm, n).then((im) => {
      if (!im || !root.parent) return;
      const d = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        d.position.set(x + rnd(-1.9, 1.9), 0, z + rnd(-1.5, 1.5));
        d.rotation.set(0, ry + rnd(-0.7, 0.7), 0); d.scale.set(1, 1, 1); d.updateMatrix();
        im.set(i, d.matrix);
      }
      im.flush(); root.add(im.group);
    });
    muon.get('kho/thang', (m) => {          // the ladder leans by the brick pile
      if (!m || !root.parent) return;
      m.traverse((o) => { o.userData.h42keep = true; });   // clone shares the muon cache: never dispose
      m.position.set(-8.9, 0, 2.4); m.rotation.set(-0.22, 0.55, 0); root.add(m);
    });
  }
  // site fence: corrugated panels on the two back corners
  const fenceMat = new THREE.MeshLambertMaterial({ map: tex(THREE, 'fence42', 256, 64, (g, w, h) => {
    for (let x = 0; x < w; x += 8) { const v = 140 + Math.sin(x * 0.8) * 24; g.fillStyle = 'rgb(' + ((v * 1.04) | 0) + ',' + ((v * 0.99) | 0) + ',' + ((v * 0.9) | 0) + ')'; g.fillRect(x, 0, 8, h); }
    g.fillStyle = 'rgba(120,70,40,0.3)'; for (let i = 0; i < 8; i++) g.fillRect(Math.random() * w, 0, rnd(3, 8), rnd(10, h));
    sign(g, 12, 10, 232, 44, '#b3261e', '#fff', 'CÔNG TRÌNH XÂY DỰNG', 24);
  }) });
  const panels = [[-13.5, -9.6, 0], [-9.5, -9.6, 0], [13.5, -9.6, 0], [9.5, -9.6, 0], [-16.9, -6, Math.PI / 2], [16.9, -6, Math.PI / 2]];
  root.add(inst(THREE, new THREE.BoxGeometry(3.8, 1.7, 0.07), fenceMat, panels.length, (o, i) => {
    o.position.set(panels[i][0], 0.85, panels[i][1]); o.rotation.y = panels[i][2];
  }));
  // soft blob shadows under the pile, sand and fence corners
  const bm = new THREE.MeshBasicMaterial({ map: blobTex(THREE), transparent: true, depthWrite: false, opacity: 0.5 });
  root.add(inst(THREE, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), bm, 4, (o, i) => {
    const p = [[-5.6, 3.6, 3.4], [-5.2, 4.6, 2.2], [-11.5, -9.4, 4], [11.5, -9.4, 4]][i];
    o.position.set(p[0], 0.045, p[1]); o.scale.set(p[2], 1, p[2] * 0.7);
  }));
}

// ---- power poles + sagging wires behind the row ----
function wires(THREE, root) {
  const poles = [[-15, -8.5], [0, -10.5], [15, -8.5]];
  root.add(inst(THREE, new THREE.CylinderGeometry(0.13, 0.18, 8, 7),
    new THREE.MeshLambertMaterial({ color: 0x9a948a, map: plasterTex(THREE) }), poles.length, (o, i) => {
      o.position.set(poles[i][0], 4, poles[i][1]);
    }));
  root.add(inst(THREE, new THREE.BoxGeometry(1.6, 0.09, 0.09),
    new THREE.MeshLambertMaterial({ color: 0x77716a }), poles.length * 2, (o, i) => {
      const p = poles[(i / 2) | 0];
      o.position.set(p[0], 7.4 + (i % 2) * 0.5, p[1]);
    }));
  // one catenary per arm-end pair, 5 thin segments each
  const segs = [];
  for (let a = 0; a < poles.length - 1; a++) {
    for (const [ax, az] of [[poles[a][0] - 0.7, poles[a][1]], [poles[a][0] + 0.7, poles[a][1]]]) {
      const bx = poles[a + 1][0] + (ax < poles[a][0] ? -0.7 : 0.7), bz = poles[a + 1][1];
      for (let s = 0; s < 4; s++) {
        const t0 = s / 4, t1 = (s + 1) / 4;
        segs.push([ax + (bx - ax) * t0, az + (bz - az) * t0, ax + (bx - ax) * t1, az + (bz - az) * t1, a]);
      }
    }
  }
  root.add(inst(THREE, new THREE.BoxGeometry(1, 0.03, 0.03),
    new THREE.MeshLambertMaterial({ color: 0x2c2f33 }), segs.length, (o, i) => {
      const [ax, az, bx, bz, row] = segs[i];
      const sag = (t) => -0.9 * Math.sin(t * Math.PI);
      const t = (i % 4 + 0.5) / 4;
      o.position.set((ax + bx) / 2, 7.5 + row * 0.5 + sag(t), (az + bz) / 2);
      o.rotation.y = Math.atan2(bx - ax, bz - az) - Math.PI / 2;
      o.rotation.z = 0; o.scale.x = Math.hypot(bx - ax, bz - az);
      o.rotation.order = 'YZX';
    }));
}

// ---- the world behind: Hoan Kiem lake + turtle hill, Old Quarter roofs,
//      drifting clouds, birds, and a dusk band that warms with the floor count ----
function skyline(THREE, root) {
  const s = {};
  // lake at root-local z = -318 (the mission site faces it); a wide plane reads fine from above
  const lake = new THREE.Mesh(new THREE.CircleGeometry(85, 26),
    new THREE.MeshLambertMaterial({ color: 0x41626f, emissive: 0x16242c }));
  lake.rotation.x = -Math.PI / 2; lake.position.set(0, 0.06, -318); root.add(lake);
  s.lake = lake;
  const hill = new THREE.Mesh(new THREE.SphereGeometry(14, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x3f6b35 }));
  hill.scale.y = 0.42; hill.position.set(6, 0, -330); root.add(hill);          // Nui Ruan on the lake
  // Old Quarter roof ridge between the site and the lake: instanced tile pyramids
  const roofs = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 34; i++) {
    roofs.push([-136 + i * 8 + rnd(-2, 2), -170 - r * 42 + rnd(-8, 8), rnd(5, 8), rnd(2.4, 3.6)]);
  }
  const roofMesh = tint(THREE, inst(THREE, new THREE.ConeGeometry(1, 1, 4),
    new THREE.MeshLambertMaterial({ color: 0xffffff }), roofs.length, (o, i) => {
      const [x, z, w, h] = roofs[i];
      o.position.set(x, 2.6 + h / 2, z); o.rotation.y = Math.PI / 4 + rnd(-0.1, 0.1);
      o.scale.set(w, h, w * 1.5);
    }), roofs.map((_, i) => [0x6f5a4a, 0x7a6a55, 0x5d5348, 0x8a6a52][i % 4]));
  root.add(roofMesh);
  // pale wall boxes under the pyramids so the band reads as a town, not bumps
  const wall42 = tint(THREE, inst(THREE, new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0xffffff }), roofs.length, (o, i) => {
      const [x, z, w] = roofs[i];
      o.position.set(x, 1.3, z); o.scale.set(w * 0.95, 2.6, w * 1.35);
    }), roofs.map((_, i) => [0xb9a98f, 0xa89880, 0xc4b49a, 0x9d8d76][i % 4]));
  root.add(wall42);
  // clouds: squashed spheres, one instanced mesh, drifting east and wrapping
  const cloudGeo = new THREE.SphereGeometry(1, 7, 5);
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xf4efe4, emissive: 0x6a6258, transparent: true, opacity: 0.92 });
  const clouds = [];
  for (let i = 0; i < 7; i++) clouds.push({ x: rnd(-260, 260), y: rnd(52, 96), z: rnd(-380, -140), s: rnd(9, 20), v: rnd(0.7, 1.7) });
  const cloudMesh = inst(THREE, cloudGeo, cloudMat, clouds.length, (o) => { o.position.set(0, -999, 0); });
  root.add(cloudMesh);
  s.clouds = clouds; s.cloudMesh = cloudMesh;
  // birds: a small flock crossing now and then
  const birdGeo = new THREE.BoxGeometry(0.5, 0.06, 0.16);
  const birds = [];
  for (let i = 0; i < 6; i++) birds.push({ x: -220 - i * 5 - rnd(0, 8), y: rnd(30, 44), z: rnd(-240, -120), v: rnd(7, 10), ph: rnd(0, 6) });
  const birdMesh = inst(THREE, birdGeo, new THREE.MeshLambertMaterial({ color: 0x2c2f33 }), birds.length, (o) => { o.position.set(0, -999, 0); });
  root.add(birdMesh);
  s.birds = birds; s.birdMesh = birdMesh; s.birdT = -20;
  // dusk band on the horizon: warm gradient, opacity rises with the floor count
  const band = new THREE.Mesh(new THREE.PlaneGeometry(1900, 150),
    new THREE.MeshBasicMaterial({
      map: tex(THREE, 'dusk', 64, 128, (g, w, h) => {
        const gr = g.createLinearGradient(0, h, 0, 0);
        gr.addColorStop(0, '#ff9d4d'); gr.addColorStop(0.45, '#e8734d'); gr.addColorStop(1, 'rgba(90,60,90,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      }),
      transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    }));
  band.position.set(0, 52, -560); root.add(band);
  s.band = band;
  return s;
}

// ---- crane dressing: pulley blocks, pendant cable, wind-warning flag ----
function craneKit(THREE, root, jib, hook) {
  const steel = new THREE.MeshLambertMaterial({ color: 0x3a3f45 });
  // pulley block hanging at the jib tip
  const pul = new THREE.Group();
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), steel);
  wheel.rotation.x = Math.PI / 2; pul.add(wheel);
  const cheek1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.3), steel);
  cheek1.position.set(-0.2, -0.15, 0); pul.add(cheek1);
  const cheek2 = cheek1.clone(); cheek2.position.x = 0.2; pul.add(cheek2);
  pul.position.set(0, 0.25, 0);
  jib.add(pul);
  // pendant cable from mast top to jib mid (thin box, angled)
  const pend = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1, 0.035), steel);
  jib.add(pend);
  // wind flag at the mast top: red hazard stripes, flaps always, hard when warning
  const flagMat = new THREE.MeshBasicMaterial({
    map: tex(THREE, 'flag42', 96, 48, (g, w, h) => {
      g.fillStyle = '#c62828'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f6c445';
      for (let i = -2; i < 6; i++) { g.save(); g.translate(i * 24, 0); g.rotate(0.5); g.fillRect(0, -20, 10, 120); g.restore(); }
    }),
    side: THREE.DoubleSide,
  });
  const flagGeo = new THREE.PlaneGeometry(1.5, 0.55, 7, 1);
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0.85, 0, 0);          // pivot at the pole edge
  const pole = new THREE.Group();
  pole.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 5), steel));
  pole.position.y = 0.7;
  flag.position.y = 1.15;
  pole.add(flag);
  void root; void hook;
  const base = flagGeo.attributes.position.array.slice();
  return {
    pul, pend, pole,
    flap(t, warn) {
      const pos = flagGeo.attributes.position;
      const amp = warn ? 0.34 : 0.12, spd = warn ? 16 : 6;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1];
        const k = (x + 0.75) / 1.5;
        pos.setZ(i, Math.sin(x * 5 - t * spd) * amp * k);
        pos.setY(i, y + Math.sin(x * 4 - t * spd) * 0.05 * k);
      }
      pos.needsUpdate = true;
      flag.rotation.y = warn ? Math.sin(t * 3) * 0.3 : 0.2 + Math.sin(t * 0.7) * 0.15;
    },
  };
}

// ---- effect pools: dust, bricks, confetti, crack decals, rim flash ----
function fx(THREE, root) {
  const F = {};
  const hide = (o) => { o.position.set(0, -999, 0); o.scale.set(1, 1, 1); };

  // dust puffs (brown dirt or white mortar via instance color)
  const dustMat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.7, depthWrite: false });
  const dust = inst(THREE, new THREE.SphereGeometry(0.5, 6, 5), dustMat, 40, (o) => hide(o));
  root.add(dust);
  F.dust = [];
  for (let i = 0; i < 40; i++) F.dust.push({ on: false, p: null, v: null, life: 0, max: 1, s0: 1, s1: 2, m: new THREE.Object3D() });
  F.dustBurst = (x, y, z, n, col, up) => {
    let done = 0;
    for (let i = 0; i < F.dust.length; i++) {
      const d = F.dust[i];
      if (d.on || done >= n) continue;
      d.on = true; done++;
      d.p = new THREE.Vector3(x + rnd(-0.9, 0.9), y + rnd(-0.2, 0.4), z + rnd(-0.5, 0.5));
      d.v = new THREE.Vector3(rnd(-1.6, 1.6), rnd(0.3, up ? 2.4 : 1.2), rnd(-0.8, 0.8));
      d.life = 0; d.max = rnd(0.6, 1.1); d.s0 = rnd(0.25, 0.5); d.s1 = d.s0 * rnd(2.2, 3.2);
      dust.setColorAt(i, new THREE.Color(col));
    }
    if (dust.instanceColor) dust.instanceColor.needsUpdate = true;
  };

  // tumbling bricks
  const brickMat = new THREE.MeshLambertMaterial({ color: 0xa8552f });
  const bricks = inst(THREE, new THREE.BoxGeometry(0.3, 0.13, 0.17), brickMat, 26, (o) => hide(o));
  root.add(bricks);
  F.bricks = [];
  for (let i = 0; i < 26; i++) F.bricks.push({ on: false, p: null, v: null, r: null, rv: null, life: 0 });
  F.brickBurst = (x, y, z, n) => {
    let done = 0;
    for (const b of F.bricks) {
      if (b.on || done >= n) continue;
      b.on = true; done++;
      b.p = new THREE.Vector3(x + rnd(-0.8, 0.8), y + rnd(-0.6, 0.2), z + rnd(-0.3, 0.3));
      b.v = new THREE.Vector3(rnd(-2.2, 2.2), rnd(1, 3.4), rnd(0.6, 2.4));
      b.r = new THREE.Euler(rnd(0, 3), rnd(0, 3), rnd(0, 3));
      b.rv = new THREE.Vector3(rnd(-7, 7), rnd(-7, 7), rnd(-7, 7));
      b.life = 0;
    }
  };

  // confetti on win
  const confMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const conf = inst(THREE, new THREE.PlaneGeometry(0.22, 0.14), confMat, 90, (o) => hide(o));
  root.add(conf);
  const ccols = [0xe84a4a, 0xf6c445, 0x4aa3e8, 0x67c96a, 0xf2f2f2];
  conf.instanceColor = null;
  for (let i = 0; i < 90; i++) conf.setColorAt(i, new THREE.Color(ccols[i % 5]));
  F.conf = [];
  for (let i = 0; i < 90; i++) F.conf.push({ on: false, p: null, v: null, ph: rnd(0, 6), life: 0 });
  F.confetti = (x, y, z) => {
    for (const c of F.conf) {
      c.on = true; c.life = 0;
      c.p = new THREE.Vector3(x + rnd(-2.5, 2.5), y + rnd(0, 2), z + rnd(-1, 1.5));
      c.v = new THREE.Vector3(rnd(-1.2, 1.2), rnd(1.6, 3.6), rnd(-0.6, 1.2));
    }
  };

  // crack decals on the facade (own materials so each can fade alone)
  const crackTex = tex(THREE, 'crack42', 128, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(30,24,20,0.9)'; g.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      let x = w * 0.5 + rnd(-14, 14), y = rnd(0, h);
      g.moveTo(x, y);
      for (let s = 0; s < 5; s++) { x += rnd(-22, 22); y += rnd(-16, 16); g.lineTo(x, y); }
      g.stroke();
    }
  });
  F.cracks = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6),
      new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; root.add(m);
    F.cracks.push({ m, life: 0 });
  }
  F.crack = (x, y, z) => {
    const c = F.cracks.find((q) => q.life <= 0) || F.cracks[0];
    c.m.position.set(x, y, z + 0.05); c.m.visible = true; c.m.material.opacity = 0.95; c.life = 1.2;
  };

  // additive rim flash on a perfect drop
  const flashTex = tex(THREE, 'flash42', 128, 32, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,240,190,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  F.flashes = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.42),
      new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.visible = false; root.add(m);
    F.flashes.push({ m, life: 0 });
  }
  F.flash = (x, y, z) => {
    const f = F.flashes.find((q) => q.life <= 0) || F.flashes[0];
    f.m.position.set(x, y, z + 0.06); f.m.visible = true; f.m.material.opacity = 1; f.life = 0.45;
  };

  F.update = (dt) => {
    for (let i = 0; i < F.dust.length; i++) {
      const d = F.dust[i], o = d.m;
      if (d.on) {
        d.life += dt;
        if (d.life >= d.max) { d.on = false; hide(o); o.updateMatrixWorld(); dust.setMatrixAt(i, o.matrix); }
        else {
          d.p.addScaledVector(d.v, dt); d.v.y -= 0.6 * dt;
          const k = d.life / d.max;
          const shrink = k > 0.55 ? Math.max(0.15, 1 - (k - 0.55) / 0.45) : 1;   // puff shrinks as it dies
          o.position.copy(d.p);
          o.scale.setScalar((d.s0 + (d.s1 - d.s0) * k) * shrink);
          o.updateMatrixWorld(); dust.setMatrixAt(i, o.matrix);
        }
      }
    }
    dust.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < F.bricks.length; i++) {
      const b = F.bricks[i], o = F.bricks[i].m || (F.bricks[i].m = new THREE.Object3D());
      if (b.on) {
        b.life += dt;
        b.v.y -= 9.8 * dt;
        b.p.addScaledVector(b.v, dt);
        b.r.x += b.rv.x * dt; b.r.y += b.rv.y * dt; b.r.z += b.rv.z * dt;
        if (b.p.y < 0.08) { b.p.y = 0.08; b.v.set(0, 0, 0); b.rv.set(0, 0, 0); }
        o.position.copy(b.p); o.rotation.copy(b.r); o.scale.set(1, 1, 1);
        o.updateMatrixWorld(); bricks.setMatrixAt(i, o.matrix);
        if (b.life > 2.2 && b.v.y === 0) { b.on = false; }
        if (!b.on) hide(o), o.updateMatrixWorld(), bricks.setMatrixAt(i, o.matrix);
      }
    }
    bricks.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < F.conf.length; i++) {
      const c = F.conf[i], o = F.conf[i].m || (F.conf[i].m = new THREE.Object3D());
      if (c.on) {
        c.life += dt;
        if (c.life > 3.4) { c.on = false; hide(o); o.updateMatrixWorld(); conf.setMatrixAt(i, o.matrix); continue; }
        c.v.y -= 3.2 * dt;
        c.p.addScaledVector(c.v, dt);
        c.p.x += Math.sin(c.life * 5 + c.ph) * 0.6 * dt;
        o.position.copy(c.p);
        o.rotation.set(c.life * 4 + c.ph, c.life * 3, c.ph);
        o.scale.set(1, 1, 1);
        o.updateMatrixWorld(); conf.setMatrixAt(i, o.matrix);
      }
    }
    conf.instanceMatrix.needsUpdate = true;
    for (const c of F.cracks) {
      if (c.life > 0) { c.life -= dt; c.m.material.opacity = Math.max(0, c.life / 1.2) * 0.95; if (c.life <= 0) c.m.visible = false; }
    }
    for (const f of F.flashes) {
      if (f.life > 0) { f.life -= dt; f.m.material.opacity = Math.max(0, f.life / 0.45); f.m.scale.x = 1 + (1 - f.life / 0.45) * 0.5; if (f.life <= 0) f.m.visible = false; }
    }
  };
  return F;
}

// ---- per-frame ambient: clouds drift, birds cross, dusk band warms with floors ----
function ambient(THREE, s, dt, n) {
  if (s.cloudMesh) {
    const d = new THREE.Object3D();
    for (let i = 0; i < s.clouds.length; i++) {
      const c = s.clouds[i];
      c.x += c.v * dt; if (c.x > 290) c.x = -290;
      d.position.set(c.x, c.y, c.z);
      d.scale.set(c.s, c.s * 0.34, c.s * 0.6);
      d.rotation.set(0, 0, 0); d.updateMatrixWorld();
      s.cloudMesh.setMatrixAt(i, d.matrix);
    }
    s.cloudMesh.instanceMatrix.needsUpdate = true;
  }
  if (s.birdMesh) {
    s.birdT += dt;
    if (s.birdT < 0) for (let i = 0; i < s.birds.length; i++) s.birds[i].x = -240 - rnd(0, 40);
    if (s.birdT > 60) s.birdT = -14;                     // flock rest, then cross again
    const d = new THREE.Object3D();
    for (let i = 0; i < s.birds.length; i++) {
      const b = s.birds[i];
      b.x += b.v * dt; if (b.x > 240) b.x = -240 - rnd(0, 30);
      d.position.set(b.x, b.y + Math.sin(s.birdT * 6 + b.ph) * 0.8, b.z);
      d.rotation.set(0, 0, Math.sin(s.birdT * 9 + b.ph) * 0.4);
      d.scale.set(1, 1 + Math.sin(s.birdT * 11 + b.ph) * 0.8, 1);
      d.updateMatrixWorld();
      s.birdMesh.setMatrixAt(i, d.matrix);
    }
    s.birdMesh.instanceMatrix.needsUpdate = true;
  }
  if (s.band) {
    const k = Math.max(0, Math.min(1, (n - 3) / 9));     // warms from floor 3 to 12
    s.band.material.opacity = k * 0.8;
    s.band.material.color.setRGB(1, 0.82 - k * 0.18, 0.66 - k * 0.2);
  }
  void ambient;
}

// ---- full teardown for one mission run: geometries + materials, keep shared stuff ----
// subtrees tagged userData.h42keep (the real people — cast may share geometry/textures)
// are left alone; canvas textures marked __h42 live in FC and must survive into the next run.
function dispose(THREE, root) {
  void THREE;
  if (!root) return;
  const stack = [root];
  while (stack.length) {
    const o = stack.pop();
    if (o.userData && o.userData.h42keep) continue;
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (m.map && m.map.__h42) m.map = null;
      m.dispose();
    }
    for (const c of o.children) stack.push(c);
  }
}

export const HINH42 = {
  tex, floorUnit, neighbour, khoRow, site, wires, skyline, craneKit, fx, ambient, dispose,
  tonTex, plasterTex, blobTex,
};