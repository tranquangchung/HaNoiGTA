// mapicons.js — ONE registry of map marker icons (VIEC code72 lượt 2).
// Every marker type gets a picture a player can read at a glance: coloured
// badge + dark outline + white pictogram, drawn with canvas paths (QA fonts
// do not render emoji, LOI #25). The big-map legend (#sh-legend) is generated
// from this same registry, so map and legend can never drift apart.
// Also holds: per-kind on/off switches (click/number key, persisted) and a
// registry of static points-of-interest used to filter the small minimap.

const TAU = Math.PI * 2;
const DARK = 'rgba(10,10,14,.9)';

function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }

// ---- pictograms: white glyph inside the badge, coords relative to centre ----
// each glyph keeps a ~2r box; strokes are thick so they survive at r≈5 px.
const GLYPH = {
  // petrol pump: body + window + hose
  fuel(g, r) {
    g.lineWidth = r * 0.34;
    g.strokeRect(-r * 0.62, -r * 0.75, r * 0.9, r * 1.5);
    g.fillRect(-r * 0.42, -r * 0.55, r * 0.5, r * 0.42);
    g.beginPath(); g.moveTo(r * 0.28, -r * 0.75); g.lineTo(r * 0.62, -r * 0.3);
    g.lineTo(r * 0.62, r * 0.45); g.stroke();
  },
  // spanner: diagonal handle + open jaw
  wrench(g, r) {
    g.lineWidth = r * 0.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-r * 0.5, r * 0.55); g.lineTo(r * 0.18, -r * 0.18); g.stroke();
    g.lineWidth = r * 0.36;
    g.beginPath(); g.arc(r * 0.38, -r * 0.38, r * 0.42, Math.PI * 0.15, Math.PI * 1.55); g.stroke();
  },
  // food bowl + chopsticks
  bowl(g, r) {
    g.lineWidth = r * 0.3;
    g.beginPath(); g.arc(0, -r * 0.05, r * 0.72, 0, Math.PI); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-r * 0.85, -r * 0.05); g.lineTo(r * 0.85, -r * 0.05); g.stroke();
    g.lineWidth = r * 0.2;
    g.beginPath(); g.moveTo(r * 0.1, -r * 0.95); g.lineTo(r * 0.55, -r * 0.25); g.stroke();
  },
  // beer mug: body + handle + foam
  beer(g, r) {
    g.fillRect(-r * 0.6, -r * 0.45, r * 0.95, r * 1.2);
    circle(g, -r * 0.35, -r * 0.55, r * 0.22); g.fill();
    circle(g, r * 0.05, -r * 0.6, r * 0.24); g.fill();
    g.lineWidth = r * 0.26;
    g.beginPath(); g.arc(r * 0.52, r * 0.1, r * 0.34, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
  },
  // bed: head board + mattress + pillow
  bed(g, r) {
    g.fillRect(-r * 0.85, -r * 0.55, r * 0.24, r * 1.2);
    g.fillRect(-r * 0.85, r * 0.2, r * 1.7, r * 0.35);
    g.fillRect(-r * 0.45, -r * 0.12, r * 0.5, r * 0.3);
  },
  // hospital: red cross (badge is white for this one)
  cross(g, r) {
    g.fillRect(-r * 0.22, -r * 0.7, r * 0.44, r * 1.4);
    g.fillRect(-r * 0.7, -r * 0.22, r * 1.4, r * 0.44);
  },
  // market bag: trapezoid + handle
  bag(g, r) {
    g.beginPath(); g.moveTo(-r * 0.6, -r * 0.3); g.lineTo(r * 0.6, -r * 0.3);
    g.lineTo(r * 0.45, r * 0.75); g.lineTo(-r * 0.45, r * 0.75); g.closePath(); g.fill();
    g.lineWidth = r * 0.22;
    g.beginPath(); g.arc(0, -r * 0.3, r * 0.34, Math.PI, 0); g.stroke();
  },
  // boat: hull + sail
  boat(g, r) {
    g.beginPath(); g.moveTo(-r * 0.8, r * 0.25); g.lineTo(r * 0.8, r * 0.25);
    g.lineTo(r * 0.45, r * 0.7); g.lineTo(-r * 0.45, r * 0.7); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-r * 0.08, -r * 0.8); g.lineTo(r * 0.55, r * 0.12);
    g.lineTo(-r * 0.08, r * 0.12); g.closePath(); g.fill();
  },
  // train/metro: front + windows + rails
  train(g, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(-r * 0.55, -r * 0.8, r * 1.1, r * 1.35, r * 0.3);
    else g.rect(-r * 0.55, -r * 0.8, r * 1.1, r * 1.35);
    g.fill();
    g.strokeStyle = 'rgba(10,10,14,.9)'; g.lineWidth = r * 0.16;
    g.strokeRect(-r * 0.34, -r * 0.58, r * 0.68, r * 0.45);
    g.fillStyle = '#fff';
    circle(g, -r * 0.26, r * 0.28, r * 0.12); g.fill();
    circle(g, r * 0.26, r * 0.28, r * 0.12); g.fill();
    g.lineWidth = r * 0.2;
    g.beginPath(); g.moveTo(-r * 0.5, r * 0.85); g.lineTo(r * 0.5, r * 0.85); g.stroke();
  },
  // fine camera: body, lens, viewfinder (signposted ones only, addons/csgt.js)
  camera(g, r) {
    g.fillRect(-r * 0.7, -r * 0.4, r * 1.1, r * 0.85);
    g.beginPath(); g.moveTo(r * 0.42, 0); g.lineTo(r * 0.85, -r * 0.35); g.lineTo(r * 0.85, r * 0.4); g.closePath(); g.fill();
    g.fillStyle = DARK; circle(g, -r * 0.18, r * 0.02, r * 0.24); g.fill();
  },
  // stamp: perforated frame + star
  stamp(g, r) {
    g.fillRect(-r * 0.62, -r * 0.75, r * 1.24, r * 1.5);
    g.strokeStyle = 'rgba(10,10,14,.9)'; g.lineWidth = r * 0.14;
    g.strokeRect(-r * 0.4, -r * 0.52, r * 0.8, r * 1.04);
    g.fillStyle = 'rgba(10,10,14,.9)';
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * TAU / 5, a2 = a + TAU / 10;
      g.lineTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
      g.lineTo(Math.cos(a2) * r * 0.13, Math.sin(a2) * r * 0.13);
    }
    g.closePath(); g.fill();
  },
  // quest giver: head + shoulders
  giver(g, r) {
    circle(g, 0, -r * 0.35, r * 0.34); g.fill();
    g.beginPath(); g.arc(0, r * 0.75, r * 0.62, Math.PI, 0); g.closePath(); g.fill();
  },
  // objective flag
  flag(g, r) {
    g.lineWidth = r * 0.24;
    g.beginPath(); g.moveTo(-r * 0.45, -r * 0.85); g.lineTo(-r * 0.45, r * 0.85); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.33, -r * 0.8); g.lineTo(r * 0.7, -r * 0.45);
    g.lineTo(-r * 0.33, -r * 0.05); g.closePath(); g.fill();
  },
  // five-point star (mission lanterns / story beacons)
  star(g, r) {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * TAU / 5, a2 = a + TAU / 10;
      g.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
      g.lineTo(Math.cos(a2) * r * 0.36, Math.sin(a2) * r * 0.36);
    }
    g.closePath(); g.fill();
  },
  // mission start: play triangle
  start(g, r) {
    g.beginPath(); g.moveTo(-r * 0.4, -r * 0.65); g.lineTo(r * 0.65, 0);
    g.lineTo(-r * 0.4, r * 0.65); g.closePath(); g.fill();
  },
  // scooter (your vehicle)
  ride(g, r) {
    g.lineWidth = r * 0.24;
    circle(g, -r * 0.5, r * 0.45, r * 0.26); g.stroke();
    circle(g, r * 0.55, r * 0.45, r * 0.26); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.5, r * 0.45); g.lineTo(-r * 0.1, r * 0.1);
    g.lineTo(r * 0.3, r * 0.1); g.lineTo(r * 0.55, r * 0.45); g.stroke();
    g.beginPath(); g.moveTo(r * 0.3, r * 0.1); g.lineTo(r * 0.45, -r * 0.55); g.stroke();
  },
  // helipad: the big H painted on the ground
  pad(g, r) {
    g.fillRect(-r * 0.55, -r * 0.65, r * 0.3, r * 1.3); g.fillRect(r * 0.25, -r * 0.65, r * 0.3, r * 1.3);
    g.fillRect(-r * 0.4, -r * 0.15, r * 0.8, r * 0.3);
  },
  // helicopter (police pursuit)
  heli(g, r) {
    g.lineWidth = r * 0.2;
    g.beginPath(); g.moveTo(-r * 0.9, -r * 0.5); g.lineTo(r * 0.9, -r * 0.5); g.stroke();
    g.beginPath(); g.moveTo(0, -r * 0.5); g.lineTo(0, -r * 0.25); g.stroke();
    g.beginPath(); g.ellipse(0, r * 0.05, r * 0.55, r * 0.32, 0, 0, TAU); g.fill();
    g.lineWidth = r * 0.16;
    g.beginPath(); g.moveTo(r * 0.5, r * 0.05); g.lineTo(r * 0.95, r * 0.25); g.stroke();
  },
  // rival racer: crossed flags
  rival(g, r) {
    g.lineWidth = r * 0.2;
    g.beginPath(); g.moveTo(-r * 0.55, r * 0.8); g.lineTo(r * 0.35, -r * 0.7); g.stroke();
    g.beginPath(); g.moveTo(r * 0.55, r * 0.8); g.lineTo(-r * 0.35, -r * 0.7); g.stroke();
    g.beginPath(); g.moveTo(-r * 0.1, -r * 0.7); g.lineTo(r * 0.55, -r * 0.45);
    g.lineTo(-r * 0.1, -r * 0.15); g.closePath(); g.fill();
  },
  // exclamation mark (side jobs, events)
  bang(g, r) {
    g.fillRect(-r * 0.16, -r * 0.62, r * 0.32, r * 0.82);
    circle(g, 0, r * 0.52, r * 0.19); g.fill();
  },
  // smiling mask (water puppet show)
  mask(g, r) {
    g.beginPath(); g.moveTo(-r * 0.62, -r * 0.6); g.lineTo(r * 0.62, -r * 0.6);
    g.quadraticCurveTo(r * 0.7, r * 0.75, 0, r * 0.8); g.quadraticCurveTo(-r * 0.7, r * 0.75, -r * 0.62, -r * 0.6); g.fill();
    g.fillStyle = DARK; circle(g, -r * 0.27, -r * 0.18, r * 0.12); g.fill(); circle(g, r * 0.27, -r * 0.18, r * 0.12); g.fill();
    g.strokeStyle = DARK; g.lineWidth = r * 0.14; g.beginPath(); g.arc(0, r * 0.12, r * 0.32, 0.25, Math.PI - 0.25); g.stroke();
  },
  // gear (tuning shop)
  gear(g, r) {
    for (let i = 0; i < 6; i++) {
      g.save(); g.rotate(i * TAU / 6);
      g.fillRect(-r * 0.14, -r * 0.95, r * 0.28, r * 0.4);
      g.restore();
    }
    circle(g, 0, 0, r * 0.6); g.fill();
    g.fillStyle = DARK; circle(g, 0, 0, r * 0.24); g.fill();
  },
};

// ---- the registry: legend order = array order, number keys 1..9,0 follow it ----
// col = badge colour; glyph = white pictogram; off = no badge (line samples).
export const MAP_ICONS = [
  { key: 'dest',     vi: 'Đích nhiệm vụ',   en: 'Objective',        col: '#ffd166', glyph: 'flag' },
  { key: 'giver',    vi: 'Người giao việc', en: 'Mission giver',    col: '#00d26a', glyph: 'giver' },
  { key: 'star',     vi: 'Điểm nhiệm vụ',   en: 'Mission point',    col: '#ffc83a', glyph: 'star' },
  { key: 'start',    vi: 'Bắt đầu nhiệm vụ', en: 'Mission start',   col: '#2f9bff', glyph: 'start' },
  { key: 'fuel',     vi: 'Cây xăng',        en: 'Petrol',           col: '#f07a1a', glyph: 'fuel' },
  { key: 'wrench',   vi: 'Vá xe',           en: 'Tyre repair',      col: '#ffd54a', glyph: 'wrench' },
  { key: 'bowl',     vi: 'Quán ăn',         en: 'Eatery',           col: '#ff9f1c', glyph: 'bowl' },
  { key: 'beer',     vi: 'Quán bia hơi',    en: 'Bia hoi stand',    col: '#ffb347', glyph: 'beer' },
  { key: 'bed',      vi: 'Nhà nghỉ',        en: 'Inn',              col: '#8fd16a', glyph: 'bed' },
  { key: 'cross',    vi: 'Bệnh viện',       en: 'Hospital',         col: '#ffffff', glyph: 'cross', cross: '#e02020' },
  { key: 'bag',      vi: 'Phố nghề / cửa hàng', en: 'Shops / market', col: '#f2c230', glyph: 'bag' },
  { key: 'boat',     vi: 'Bến thuyền',      en: 'Boat dock',        col: '#38a0ff', glyph: 'boat' },
  { key: 'train',    vi: 'Ga metro',        en: 'Metro station',    col: '#18a058', glyph: 'train' },
  { key: 'pad',      vi: 'Bãi trực thăng',  en: 'Helipad',          col: '#7c4dff', glyph: 'pad' },
  { key: 'stamp',    vi: 'Con tem',         en: 'Stamp',            col: '#e8b84b', glyph: 'stamp' },
  { key: 'ride',     vi: 'Xe của bạn',      en: 'Your vehicle',     col: '#e53935', glyph: 'ride' },
  { key: 'rival',    vi: 'Đối thủ đua',     en: 'Rival racer',      col: '#f9a825', glyph: 'rival' },
  { key: 'tune',     vi: 'Tiệm độ xe',      en: 'Tuning shop',      col: '#ff9a3c', glyph: 'gear' },
  { key: 'puppet',   vi: 'Múa rối nước',    en: 'Water puppets',    col: '#d8433a', glyph: 'mask' },
  { key: 'side',     vi: 'Việc dọc đường',  en: 'Side job / event', col: '#ff5a2a', glyph: 'bang' },
  { key: 'heli',     vi: 'Công an truy đuổi', en: 'Police chase',   col: '#38a0ff', glyph: 'heli' },
  { key: 'camera',   vi: 'Camera phạt nguội', en: 'Fine camera',    col: '#5b6cff', glyph: 'camera' },
  { key: 'route',    vi: 'Đường dẫn',       en: 'Route',            col: '#ffd166', off: true, line: 'dash' },
  { key: 'search',   vi: 'Vùng lùng sục',   en: 'Search zone',      col: '#ff3344', off: true, line: 'zone' },
];
const BY_KEY = {};
for (const it of MAP_ICONS) BY_KEY[it.key] = it;

// VIEC code97 muc 1: ONE knob for the big-map (M) icon size — the owner asked
// for the icons "to hơn xíu" (~40%). Applied inside drawIcon while the HUD
// flags the canvas with g.__big, so no caller hardcodes its own bonus; the
// minimap and every other canvas keep the old sizes.
export const BIG_ICON_SCALE = 1.4;

// draw one icon: badge + glyph, thick dark outline. r = badge radius (px).
// col overrides the badge colour (per-instance variants); raw = skip the
// big-map overlap dedupe (dynamic markers like rivals must never vanish).
// The HUD sets g.markOK on the big map and g.__kinds to record what was drawn.
export function drawIcon(g, key, x, y, r, col, raw) {
  const it = BY_KEY[key]; if (!it || it.off || iconOff(key)) return;
  if (g.__big) {                       // big map: shared size knob + merge pass
    r *= BIG_ICON_SCALE;
    // VIEC code97 l2 muc 2: every kind gets a readable minimum badge radius
    // (HUD sets g.__minR ~11 px at 1440x790); red-light diamonds bypass this
    // (they are drawn raw by redlight.js, kept small and under everything).
    if (g.__minR && r < g.__minR) r = g.__minR;
    if (g.__buf) {
      // l4 muc 1: remember the buffered entry — the HUD's g.note (called right
      // after drawIcon by every layer) hangs the place name on it, so a merged
      // cluster can re-note its painted spot for hover.
      const b = { key, x, y, r, col, raw: !!raw };
      g.__buf.push(b); g.__lastBuf = b; return;
    }
  }
  if (!raw && g.markOK && !g.markOK(x, y, r * 1.2)) return;
  paintIcon(g, key, x, y, r, col);
}

// badge + glyph; records the drawn kind.
// VIEC code97 l4 muc 1: the merged-cluster count badge is GONE — it left a
// blank white disc beside the icon (the number did not render). A cluster now
// paints ONE representative badge; bigIconFlush re-notes its painted spot so
// hovering still reads the name.
function paintIcon(g, key, x, y, r, col) {
  const it = BY_KEY[key];
  if (g.__kinds) g.__kinds.add(key);
  g.save(); g.translate(x, y);
  g.fillStyle = col || it.col; g.strokeStyle = DARK; g.lineWidth = Math.max(1, r * 0.22);
  circle(g, 0, 0, r); g.fill(); g.stroke();
  const gl = GLYPH[it.glyph];
  if (gl) { g.fillStyle = it.cross || '#fff'; gl(g, r * 0.82); }
  g.restore();
}

// ---- big-map merge pass (VIEC code97 muc 2) ----
// The HUD (drawBigMap) sets g.__big + g.__buf before any layer runs; every
// drawIcon call on the big map is buffered here instead of painted. Flush once
// per frame: same-kind icons whose centres are < 0.9 badge-widths apart merge
// into ONE representative badge (VIEC code97 l4 muc 1: no count disc — hover
// on the badge reads the name); zooming in spreads them past that distance
// and they draw apart again (clusters rebuild every frame). Icons
// drawn raw (flags, quests, the player, your vehicle, rivals, police) are
// never merged and paint LAST, so nothing can cover them.
let LAST_CL = [];
let LAST_STAT = { in: 0, drawn: 0, merged: 0, raw: 0, jitter: 0 };
export function bigIconClusters() { return LAST_CL; }
export function bigIconStats() { return LAST_STAT; }
// VIEC code97 l2 muc 1: NOTHING is ever dropped. A cluster whose true spot is
// taken is nudged up to g.__jit px (~14 at 1440x790) along 8 directions with a
// thin leader line back to the true spot; if every nudge collides it still
// paints (worst case: slight overlap) so the count of drawn points always
// equals the count buffered — the test compares in vs drawn per zoom.
export function bigIconFlush(g) {
  const buf = g.__buf || []; g.__buf = [];
  const cls = [];
  const byKey = {};                           // per-kind point counts (test hook)
  let rawN = 0;
  for (const b of buf) {
    byKey[b.key] = (byKey[b.key] || 0) + 1;
    if (b.raw) { rawN++; continue; }
    let c = null;
    for (const q of cls)
      if (q.key === b.key && Math.hypot(q.x - b.x, q.y - b.y) < 1.8 * q.r) { c = q; break; }
    if (c) { const n = c.n + 1; c.x = (c.x * c.n + b.x) / n; c.y = (c.y * c.n + b.y) / n; c.n = n;
      if (!c.name && b.name) c.name = b.name; }
    else cls.push({ key: b.key, x: b.x, y: b.y, r: b.r, col: b.col, n: 1, name: b.name || null });
  }
  const jit = g.__jit || 14;
  const OK = (x, y, r) => !g.markOK || g.markOK(x, y, r * 1.2);
  let drawn = 0, jitter = 0;
  for (const c of cls) {
    let px = c.x, py = c.y, ok = OK(px, py, c.r);
    if (!ok) {
      outer:
      for (const f of [0.36, 0.64, 1]) for (let a = 0; a < 8; a++) {
        const t = a * TAU / 8 + 0.4, rad = jit * f;
        const nx = c.x + Math.cos(t) * rad, ny = c.y + Math.sin(t) * rad;
        if (OK(nx, ny, c.r)) { px = nx; py = ny; ok = true; break outer; }
      }
      if (!ok) OK(px, py, c.r);           // reserve-ish; paint regardless
    }
    if (px !== c.x || py !== c.y) {       // faint leader back to the true spot
      // VIEC code97 l3 muc 4: dropped the white anchor dot (noise); leader line
      // dimmed so it reads as a hint, not a mark of its own.
      jitter++;
      g.save();
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(px, py); g.stroke();
      g.restore();
    }
    paintIcon(g, c.key, px, py, c.r, c.col);
    // l4 muc 1: hover on the painted spot reads the name (count badge is gone)
    if (c.name && g.note) g.note(px, py, c.r * 1.4, c.name);
    drawn += c.n;
  }
  for (const b of buf) if (b.raw) { paintIcon(g, b.key, b.x, b.y, b.r, b.col); drawn++; }
  LAST_CL = cls;
  LAST_STAT = { in: buf.length, drawn, merged: buf.length - rawN - cls.length, raw: rawN, jitter, byKey };
}

// legend row painter (bigger, for #sh-legend): icon or line sample
export function drawLegendIcon(g, key, x, y, r) {
  const it = BY_KEY[key]; if (!it) return;
  if (it.off) {
    g.save(); g.translate(x, y);
    g.strokeStyle = it.col; g.fillStyle = it.col; g.lineWidth = r * 0.4;
    if (it.line === 'dash') { g.setLineDash([r * 0.5, r * 0.4]); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); }
    else { g.setLineDash([r * 0.35, r * 0.35]); g.beginPath(); g.arc(0, 0, r * 0.8, 0, TAU); g.stroke(); }
    g.restore(); return;
  }
  drawIcon(g, key, x, y, r);
}

// ---- per-kind visibility (big map legend toggles; persisted) ----
const OFF_KEY = 'hanoi36_mapicons_off';
const OFF = new Set();
try { for (const k of JSON.parse(localStorage.getItem(OFF_KEY) || '[]')) if (BY_KEY[k]) OFF.add(k); } catch (e) { /* fresh */ }
export function iconOff(key) { return OFF.has(key); }
export function toggleIcon(key) {
  if (!BY_KEY[key]) return;
  if (OFF.has(key)) OFF.delete(key); else OFF.add(key);
  try { localStorage.setItem(OFF_KEY, JSON.stringify([...OFF])); } catch (e) { /* private mode */ }
}

// ---- static POI registry: feeds the "6 nearest useful places" minimap filter ----
// addons call addSpots(kind, [{x, z, name}]) once at init; positions are static.
const SPOTS = {};
export function addSpots(kind, arr) { if (BY_KEY[kind] && Array.isArray(arr)) SPOTS[kind] = arr; }
export function spotKinds() { return Object.keys(SPOTS); }
export function nearestSpots(px, pz, range, max) {
  const out = [];
  for (const kind of Object.keys(SPOTS)) {
    if (iconOff(kind)) continue;
    for (const s of SPOTS[kind]) {
      const d = (s.x - px) * (s.x - px) + (s.z - pz) * (s.z - pz);
      if (d < range * range) out.push({ kind, x: s.x, z: s.z, d });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, max || 6);
}