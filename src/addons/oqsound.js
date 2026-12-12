// oqsound.js — PR10 (WAVE 20 OLD QUARTER ROUND 3): Old Quarter sound bed.
// Motorbike horn chorus + vendor calls + shop music, varying by STREET (the
// street_profiles shop-kind / vendor-density of the street under the player)
// and by HOUR (three daily curves: dawn market + rush, lunch, evening trade;
// near silence after 22h).
// Pure Web Audio synthesis — no audio files, no real voices: oscillators and
// noise through filters only, the same synth vocabulary as radio.js (env /
// syllable / pluck idioms, invented content) and ambience.js (sHorn pitch
// families scooter 520-820 / car 330-470 / truck 190-250, speak() vowel
// formants). "Reuse ambience.js" = reuse of contract + vocabulary: the same
// ctx.audio.context/master sharing (ambience.js:162), the same
// started/muted/paused gating and mix.out formula (ambience.js:444-445), the
// same equalpower positional-panner pool — kept in its OWN module so
// ambience.js stays byte-identical (V9FIX rewrites ambience's env/oq anchor
// and applyMix lines; zero landing conflict) and the WAVE 18/19 own-module +
// one-registry-line rule holds. Draw calls: 0 (audio only).
// NaN safety: EVERY AudioParam write goes through a fin()-guarded helper with
// V9FIX-style fallbacks (setTargetAtTime throws TypeError on non-finite
// input), and stats() env/mix are numeric-only and finite by construction.
// OQ anchor: OSM mode -> assets/osm/nav.json derived.oqCenter (-376.1,
// -391.6), identical in v8+v9 (v9's osm/index.js:1065 exposes it as
// pois.oqCenter; v8's osm pois block does not, hence the hardcoded constant).
// Hand city -> ctx.city.pois.oqCenter (20_city.js:2236 = 599,-339). Core rect
// +-279 soft-30 = the V9FIX geometry; it covers the 8 profiled streets nearest
// the nav center (offline census /tmp/fp6/pr10/oq_census.json: Hang Chi 59 m,
// Hang Gai 117, Tam Thuong 142, Luong Van Can 167, Le Thai To 245, Gia Ngu
// 249, Dinh Tien Hoang 265, Hang Bac 268); profiled 'oq'-district streets
// outside the core get a 0.5 factor (Ma May 497, Dong Xuan 506, Hang Luoc
// 489 ...), any 'oq'-district point a 0.3 floor. Street sense: profiles.js
// streetNameAt (18 m) / profileAt / roadWidthAt — all null-grid safe in hand
// city (streetNameAt -> null, roadWidthAt -> 0, profileAt -> district DEF).

import { profileAt, streetNameAt, districtAt, roadWidthAt } from '../world/osm/profiles.js';

const OSM_OQ = { x: -376.1, z: -391.6 };  // nav.json derived.oqCenter (v8+v9)
const HAND_OQ = { x: 599, z: -339 };      // 20_city.js:2236 pois.oqCenter
const CORE = 279, SOFT = 30;              // V9FIX rect geometry (oc +-279, soft 30)
const SAVE_KEY = 'hanoi36_oqsound';

const fin = (v, f) => (Number.isFinite(v) ? v : f);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function curve(pts, h) {                  // piecewise-linear hour curve, 0..24
  const x = fin(h, 12) % 24;
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const a = pts[i - 1], b = pts[i];
      const t = b[0] > a[0] ? (x - a[0]) / (b[0] - a[0]) : 0;
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return pts[pts.length - 1][1];
}
// Old Quarter street-life rhythm (real OQ pattern — sources in done.txt):
// dawn market from ~5h, morning rush 7-9, lunch peak, evening trade 17-20.
const HORN_C = [[0, 0.04], [5, 0.22], [7, 0.9], [9, 0.65], [12, 0.5], [14, 0.45], [17, 0.95], [19, 0.8], [22, 0.3], [24, 0.08]];
const VEND_C = [[0, 0], [5, 0.08], [6, 0.55], [8, 0.9], [11, 0.7], [13, 0.85], [15, 0.55], [17, 0.8], [20, 0.55], [22, 0.12], [24, 0]];
const MUS_C = [[0, 0.04], [7, 0.18], [9, 0.65], [11, 0.85], [14, 0.75], [17, 0.9], [20, 0.55], [22, 0.22], [24, 0.06]];

const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[đĐ]/g, 'd').toLowerCase();
// Shop-kind tokens -> music style. Token list from the census over ALL 151
// street_profiles shop kinds (cua hang 60, van phong 57, quan an 54, khach
// san 28, quan ca phe 26, ca phe 24, tap hoa 21, nha hang 19, quan ao 13,
// vai 7, tiệm vàng 6, ...): /tmp/fp6/pr10. First match wins; order matters
// (eatery before cafe so 'quán ăn' never falls through, 'ca phe' kept whole).
const KIND_STYLE = [
  ['eatery', ['quan an', 'nha hang', 'pho', 'bun', 'banh', 'nem', 'cha ca', 'bia hoi']],
  ['cafe', ['ca phe', 'quan nuoc', 'tra da', 'tra sua']],
  ['metal', ['vang', 'kim khi', 'sua xe', 'xe may', 'dien thoai']],
  ['textile', ['vai', 'quan ao', 'giay', 'lua']],
  ['quiet', ['sach', 'van phong', 'vp pham', 'thuoc', 'kham']],
  ['grocer', ['tap hoa', 'o mai', 'do go', 'gia dung']],
];
// Street-name hints for OQ streets without a profile file (classic trade names).
const NAME_STYLE = [['hang bac', 'metal'], ['hang gai', 'textile'], ['hang ma', 'grocer'],
  ['luong ngoc quyen', 'textile'], ['hang dam', 'metal'], ['hang bo', 'textile']];
const STYLE_IDS = ['oq', 'eatery', 'cafe', 'metal', 'textile', 'quiet', 'grocer'];
// Phrase roots (MIDI) + pentatonic walk for the shop-music layer.
const ROOTM = { oq: 57, eatery: 60, cafe: 55, metal: 69, textile: 55, quiet: 62, grocer: 60 };
const PENTA = [0, 2, 4, 7, 9];
const mtof = (m) => 440 * Math.pow(2, (fin(m, 69) - 69) / 12);

export function create(ctx) {
  // ---------------- state ----------------
  let ac = null, ok = false, failed = false;
  let out = null, comp = null, hornG = null, vendG = null, musG = null;
  let slots = [], cap = 0, act = 0, peakVoices = 0;
  let vol = 0.5;
  try { const s = localStorage.getItem(SAVE_KEY); if (s !== null) vol = clamp01(parseFloat(s)); } catch (e) { /* private mode */ }
  let seed = 0x51ab1e9d >>> 0;
  const rnd = () => {
    seed ^= (seed << 13); seed >>>= 0;
    seed ^= (seed >>> 17);
    seed ^= (seed << 5); seed >>>= 0;
    return seed / 4294967296;
  };
  let nodes = 0, spawned = 0, dropped = 0, simT = 0;
  const errs = [];
  const note = (m) => { if (errs.length < 12) errs.push('oqsound: ' + String(m).slice(0, 110)); };
  // stats contract: env/mix numeric-only, finite by construction (pz2 fin()).
  const env = { hour: 12, oq: 0, core: 0, streetF: 0, dist: 0, anchorX: OSM_OQ.x, anchorZ: OSM_OQ.z, osm: 0, vend: 0.15, open: 0.6, styleId: 0 };
  const mix = { horn: 0, vendor: 0, music: 0, out: 0 };
  let sName = null, style = 'oq', roadW = 0;
  let lastSX = 1e9, lastSZ = 1e9, lastSense = -9;
  let hornAcc = 0, vendAcc = 0, musT = 6, musEnd = 0, musBusy = false;
  let musSrcs = [], musNodes = [];
  let osmQ = null;

  const mk = (fn) => { const n = ac[fn](); nodes++; return n; };
  const nowA = () => (ac ? fin(ac.currentTime, 0) : 0);
  // guarded smoothed param write (V9FIX lesson: non-finite => TypeError)
  function tgt(p, v, tc, fb) {
    try { p.setTargetAtTime(fin(v, fb), nowA(), fin(tc, 0.1)); } catch (e) { note('tgt: ' + ((e && e.message) || e)); }
  }
  // attack/decay envelope, radio.js env() idiom; never ramps FROM zero
  function envG(g, t, v, a, d) {
    const p = g.gain;
    t = fin(t, nowA()); v = fin(v, 0);
    a = Math.max(0.004, fin(a, 0.01)); d = Math.max(0.02, fin(d, 0.1));
    if (!(v > 0)) { p.setValueAtTime(0, t); return; }
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(v, t + a);
    p.exponentialRampToValueAtTime(0.0008, t + a + d);
  }

  function osmMode() {
    if (osmQ === null) {
      osmQ = (typeof location !== 'undefined' && /[?&]map=osm(&|$)/.test(location.search || ''))
        || !!(ctx.city && ctx.city.group && ctx.city.group.name === 'city-osm');
    }
    return osmQ;
  }

  function init() {
    if (ok || failed) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { failed = true; return; }
    try {
      // share the game's AudioContext + master when 60_audio exposes them
      // (ambience.js:162 contract), else a private context
      const A = ctx.audio;
      ac = (A && A.context) ? A.context : new AC();
      out = mk('createGain'); out.gain.value = 0;
      comp = mk('createDynamicsCompressor');
      comp.threshold.value = -14; comp.ratio.value = 4;
      out.connect(comp);
      comp.connect((A && A.context === ac && A.master) ? A.master : ac.destination);
      hornG = mk('createGain'); hornG.connect(out);
      vendG = mk('createGain'); vendG.connect(out);
      musG = mk('createGain'); musG.connect(out);
      cap = ctx.lowfx ? 6 : 10;
      slots = [];
      for (let i = 0; i < cap; i++) {
        const pan = mk('createPanner');           // ambience.js:147 idiom
        pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse';
        pan.refDistance = 5; pan.maxDistance = 140; pan.rolloffFactor = 1.05;
        const g = mk('createGain'); g.gain.value = 0;
        g.connect(pan); pan.connect(out);
        slots.push({ pan, g, busy: false, prio: 0, end: 0, srcs: [], ns: [] });
      }
      ok = true;
    } catch (e) { note('init: ' + ((e && e.message) || e)); failed = true; }
  }

  // ---------------- voice pool (sim-time reaped; works even suspended) ------
  function release(s) {
    for (const q of s.srcs) { try { q.stop(); } catch (e) { /* not started */ } }
    for (const n of s.ns) { try { n.disconnect(); } catch (e) { /* gone */ } nodes--; }
    s.srcs.length = 0; s.ns.length = 0;
    try { s.g.gain.cancelScheduledValues(0); s.g.gain.value = 0; } catch (e) { note('rel: ' + ((e && e.message) || e)); }
    s.busy = false;
  }
  function acquire(prio) {
    let free = null, steal = null;
    for (const s of slots) {
      if (!s.busy) { free = s; break; }
      if (s.prio < prio && (!steal || s.end < steal.end)) steal = s;  // ambience steal rule
    }
    const s = free || steal;
    if (!s) { dropped++; return null; }
    if (steal) release(steal);
    s.busy = true; s.prio = prio; act++;
    if (act > peakVoices) peakVoices = act;
    return s;
  }
  function reap() {
    for (const s of slots) if (s.busy && simT > s.end) { release(s); act--; }
  }
  function place(s, x, z) {
    const p = s.pan; x = fin(x, 0); z = fin(z, 0);
    if (p.positionX) { p.positionX.value = x; p.positionY.value = 1.2; p.positionZ.value = z; }
    else p.setPosition(x, 1.2, z);              // ambience.js:210 idiom
  }
  function ringPos(x, z, d0, d1) {              // random point on a ring around (x,z)
    const a = rnd() * Math.PI * 2, d = d0 + rnd() * (d1 - d0);
    return [fin(x + Math.cos(a) * d, x), fin(z + Math.sin(a) * d, z)];
  }

  // ---------------- layer 1: motorbike horn bed ----------------
  // ambience.js sHorn pitch families; road width biases the mix (narrow OQ
  // alley -> scooter-heavy, wider street -> cars/trucks). Double-tap bursts
  // like real Hà Nội scooter horns.
  function hornNote(s, t, f, dur, v) {
    f = fin(f, 600); dur = fin(dur, 0.1); v = fin(v, 0.3);
    const o1 = mk('createOscillator'), o2 = mk('createOscillator');
    o1.type = 'sawtooth'; o2.type = 'square';
    o1.frequency.setValueAtTime(f, t);
    o2.frequency.setValueAtTime(fin(f * 1.007, 604), t);   // detune pair
    const bp = mk('createBiquadFilter'); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(fin(f * 1.5, 900), t); bp.Q.value = 0.8;
    const g = mk('createGain');
    o1.connect(bp); o2.connect(bp); bp.connect(g); g.connect(s.g);
    envG(g, t, v, 0.012, dur);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
    s.srcs.push(o1, o2); s.ns.push(o1, o2, bp, g);
  }
  function sHorn(x, z) {
    const s = acquire(1); if (!s) return;
    try {
      const t = nowA() + 0.02 + rnd() * 0.15;
      const w = roadW > 0 ? roadW : 6;          // roadWidthAt -> 0 without grid
      const r = rnd();
      const fam = w < 4.5 ? (r < 0.8 ? 0 : r < 0.93 ? 1 : 2) : (r < 0.45 ? 0 : r < 0.85 ? 1 : 2);
      const f0 = fam === 0 ? 520 + rnd() * 300 : fam === 1 ? 330 + rnd() * 140 : 190 + rnd() * 60;
      const v = (fam === 2 ? 0.4 : 0.34) * (0.8 + 0.4 * rnd());
      let tt = t;
      const nTap = fam === 2 ? 1 : (rnd() < 0.22 ? 2 : 1);
      for (let k = 0; k < nTap; k++) {
        const dur = fam === 2 ? 0.4 + rnd() * 0.25 : 0.07 + rnd() * 0.05;
        hornNote(s, tt, f0 * (1 + (rnd() - 0.5) * 0.03), dur, k ? v * 0.85 : v);
        tt += dur + (fam === 2 ? 0.05 : 0.11 + rnd() * 0.06);
      }
      place(s, x, z);
      s.end = simT + (tt - t) + 0.3;
      spawned++;
    } catch (e) { note('horn: ' + ((e && e.message) || e)); s.end = simT; }
  }

  // ---------------- layer 2: vendor calls ----------------
  // Formant-synth "speech" — ambience.js speak() vowel idiom, f0 195-320 Hz
  // (street-vendor range), 3-6 syllables with contour wobble. SYNTHETIC ONLY:
  // no real voices, no sampled words, no real people (task + WAVE rules).
  // Style tail: metal -> counter tinkle, grocer -> hand bell, eatery -> cup
  // clink; others stay bare so the bed never turns into a wall of sound.
  const VOWELS = [[730, 1090], [530, 1840], [400, 2000], [270, 2290], [600, 1400]];
  function syll(s, t, f0, dur, v) {
    f0 = fin(f0, 240); dur = fin(dur, 0.12); v = fin(v, 0.25);
    const o = mk('createOscillator'); o.type = 'sawtooth';
    o.frequency.setValueAtTime(fin(f0 * 0.94, 226), t);
    o.frequency.linearRampToValueAtTime(f0, t + dur * 0.4);
    o.frequency.linearRampToValueAtTime(fin(f0 * (0.9 + rnd() * 0.25), 220), t + dur);
    const vg = VOWELS[(rnd() * VOWELS.length) | 0] || VOWELS[0];
    const b1 = mk('createBiquadFilter'), b2 = mk('createBiquadFilter');
    b1.type = 'bandpass'; b1.frequency.setValueAtTime(fin(vg[0], 700), t); b1.Q.value = 6;
    b2.type = 'bandpass'; b2.frequency.setValueAtTime(fin(vg[1], 1500), t); b2.Q.value = 8;
    const g = mk('createGain');
    o.connect(b1); b1.connect(g); o.connect(b2); b2.connect(g); g.connect(s.g);
    envG(g, t, v, 0.02, dur);
    o.start(t); o.stop(t + dur + 0.05);
    s.srcs.push(o); s.ns.push(o, b1, b2, g);
  }
  function tail(s, t, v) {
    if (style === 'metal') {
      for (let k = 0; k < 3; k++) {
        const tt = t + k * (0.06 + rnd() * 0.04);
        const o = mk('createOscillator'); o.type = 'sine';
        o.frequency.setValueAtTime(fin(2400 + rnd() * 1800, 3000), tt);
        const g = mk('createGain'); o.connect(g); g.connect(s.g);
        envG(g, tt, v * 0.5, 0.004, 0.09);
        o.start(tt); o.stop(tt + 0.15);
        s.srcs.push(o); s.ns.push(o, g);
      }
      return 0.4;
    }
    if (style === 'grocer') {
      const o = mk('createOscillator'), o2 = mk('createOscillator');
      o.type = 'sine'; o2.type = 'sine';
      o.frequency.setValueAtTime(1568, t); o2.frequency.setValueAtTime(2349, t);
      const g = mk('createGain'); o.connect(g); o2.connect(g); g.connect(s.g);
      envG(g, t, v * 0.4, 0.005, 0.5);
      o.start(t); o2.start(t); o.stop(t + 0.7); o2.stop(t + 0.7);
      s.srcs.push(o, o2); s.ns.push(o, o2, g);
      return 0.8;
    }
    if (style === 'eatery') {
      for (let k = 0; k < 2; k++) {
        const tt = t + k * (0.09 + rnd() * 0.05);
        const o = mk('createOscillator'); o.type = 'square';
        o.frequency.setValueAtTime(fin(3100 + rnd() * 900, 3500), tt);
        const g = mk('createGain'); o.connect(g); g.connect(s.g);
        envG(g, tt, v * 0.28, 0.003, 0.035);    // cup-on-glass clink
        o.start(tt); o.stop(tt + 0.08);
        s.srcs.push(o); s.ns.push(o, g);
      }
      return 0.3;
    }
    return 0.1;
  }
  function sVendor(x, z) {
    const s = acquire(2); if (!s) return;
    try {
      const t = nowA() + 0.02 + rnd() * 0.2;
      const f0 = 195 + rnd() * 125;
      const n = 3 + ((rnd() * 4) | 0);
      const v = 0.22 + rnd() * 0.1;
      let tt = t;
      for (let i = 0; i < n; i++) {
        const dur = 0.09 + rnd() * 0.13;
        syll(s, tt, f0 * (0.92 + rnd() * 0.2), dur, v * (i === 0 ? 1 : 0.8 + rnd() * 0.3));
        tt += dur + 0.035 + rnd() * 0.09;
      }
      const td = tail(s, tt + 0.05, v);
      place(s, x, z);
      s.end = simT + (tt - t) + td + 0.3;
      spawned++;
    } catch (e) { note('vendor: ' + ((e && e.message) || e)); s.end = simT; }
  }

  // ---------------- layer 3: shop music ----------------
  // One phrase at a time, pentatonic walk keyed by the street's shop kinds;
  // scheduled as absolute-time notes INSIDE update() (no setInterval — the
  // node-drain/VT-clock trap; radio.js keeps its own timer, this must not).
  function musCleanup() {
    for (const q of musSrcs) { try { q.stop(); } catch (e) { /* done */ } }
    for (const n of musNodes) { try { n.disconnect(); } catch (e) { /* gone */ } nodes--; }
    musSrcs.length = 0; musNodes.length = 0;
  }
  function musNote(t, f, dur, v, type) {
    f = fin(f, 440); dur = fin(dur, 0.3); v = fin(v, 0.1);
    const o = mk('createOscillator'); o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    const g = mk('createGain'); o.connect(g); g.connect(musG);
    envG(g, t, v, type === 'triangle' ? 0.08 : 0.015, dur);
    o.start(t); o.stop(t + dur + 0.1);
    musSrcs.push(o); musNodes.push(o, g);
  }
  function sMusic() {
    if (musBusy && simT < musEnd) return;       // never overlap phrases
    musBusy = false; musCleanup();
    try {
      const t0 = nowA() + 0.05;
      const midi = fin(ROOTM[style], 57);
      const step = style === 'cafe' ? 0.42 : style === 'textile' ? 0.5 : 0.26;
      const n = 6 + ((rnd() * 5) | 0);
      let deg = (rnd() * 5) | 0, oct = 0;
      for (let i = 0; i < n; i++) {
        const t = t0 + i * step * (0.92 + rnd() * 0.16);
        let v = 0.085 + rnd() * 0.03, type = 'sine', dur = step * 1.6;
        if (style === 'eatery') { type = 'square'; v *= 0.8; dur = step * 0.9; }
        if (style === 'cafe' || style === 'textile') { type = 'triangle'; dur = step * 2.2; }
        if (style === 'metal') dur = step * 1.2;
        if (style === 'quiet' && i % 2) { deg = (deg + 1) % 5; continue; }  // sparse
        musNote(t, mtof(midi + PENTA[deg] + 12 * oct), dur, v, type);
        deg += [-1, 1, 1, 2, -2][(rnd() * 5) | 0];
        if (deg < 0) { deg += 5; oct -= 1; } else if (deg > 4) { deg -= 5; oct += 1; }
        if (oct > 1) oct = 1;
        if (oct < -1) oct = -1;
      }
      musEnd = simT + n * step + 0.8;
      musBusy = true;
      spawned++;
    } catch (e) { note('music: ' + ((e && e.message) || e)); musBusy = false; }
  }

  // ---------------- street sense (throttled; profiles.js null-grid safe) ----
  function styleOfProf(prof) {
    const kinds = (prof.shops && prof.shops.kinds) || [];
    const blob = kinds.map(norm).join(' ');
    for (const pair of KIND_STYLE) for (const tk of pair[1]) if (blob.indexOf(tk) >= 0) return pair[0];
    return 'oq';
  }
  function styleOfName(nm) {
    const b = norm(nm);
    for (const pair of NAME_STYLE) if (b.indexOf(pair[0]) >= 0) return pair[1];
    return 'oq';
  }
  function sense(px, pz) {
    sName = streetNameAt(px, pz, 18);           // null without the OSM grid
    const prof = sName ? profileAt(px, pz) : null;
    if (prof) {
      env.streetF = prof.district === 'oq' ? 1 : 0;
      style = styleOfProf(prof);
      env.vend = clamp01(fin(prof.street && prof.street.vendors, 0.15));
      env.open = clamp01(fin(prof.shops && prof.shops.open, 0.6));
    } else {
      env.streetF = 0;
      env.vend = 0.15; env.open = 0.6;          // profiles.js DEF defaults
      style = sName ? styleOfName(sName) : 'oq';
    }
    roadW = fin(roadWidthAt(px, pz), 0);
    env.styleId = Math.max(0, STYLE_IDS.indexOf(style));
  }

  // ---------------- hooks ----------------
  function start() {
    init();
    if (!ok) return;
    const resume = () => { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); };
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', resume, { once: true });
      window.addEventListener('keydown', resume, { once: true });
    }
    resume();
  }

  function update(h) {
    if (!ok) return;
    const dt = Math.min(0.25, Math.max(0, fin(h, 0)));
    simT += dt;
    const st = ctx.state || {};
    const A = ctx.audio;
    const muted = !!(A && A.muted) || !!st.muted;
    const ps = ctx.player && ctx.player.state;
    const px = ps ? fin(ps.x, NaN) : NaN, pz = ps ? fin(ps.z, NaN) : NaN;
    const inWorld = Number.isFinite(px) && Number.isFinite(pz);
    env.hour = (6 + fin(st.dayT, 0.5) * 24) % 24;   // radio.js report() idiom
    // anchor: OSM -> nav-derived center (v8 pois lacks oqCenter -> constant);
    // hand city / v9 OSM -> city.pois.oqCenter when finite
    const pois = (ctx.city && ctx.city.pois) || null;
    const poc = pois && pois.oqCenter;
    const oc = (poc && Number.isFinite(poc.x) && Number.isFinite(poc.z)) ? poc : (osmMode() ? OSM_OQ : HAND_OQ);
    env.osm = osmMode() ? 1 : 0;
    env.anchorX = fin(oc.x, OSM_OQ.x); env.anchorZ = fin(oc.z, OSM_OQ.z);
    let core = 0;
    if (inWorld) {
      // soft rect: 1 inside, linear fade to 0 over SOFT metres outside
      const dOut = Math.max(env.anchorX - CORE - px, px - (env.anchorX + CORE),
        env.anchorZ - CORE - pz, pz - (env.anchorZ + CORE), 0);
      core = 1 - clamp01(dOut / SOFT);
      env.dist = Math.round(fin(Math.hypot(px - env.anchorX, pz - env.anchorZ), 0));
      if (simT - lastSense > 0.5 || Math.abs(px - lastSX) + Math.abs(pz - lastSZ) > 3) {
        lastSense = simT; lastSX = px; lastSZ = pz;
        sense(px, pz);
      }
    } else {
      env.dist = 0; env.streetF = 0; sName = null; style = 'oq';
      env.vend = 0.15; env.open = 0.6; env.styleId = 0;
    }
    env.core = core;
    let oq = core;
    if (inWorld) {
      if (env.streetF > 0) oq = Math.max(oq, 0.5);   // profiled OQ street, off-core
      else if (osmMode() && districtAt(px, pz) === 'oq') oq = Math.max(oq, 0.3);
    }
    env.oq = clamp01(oq);
    mix.horn = env.oq * curve(HORN_C, env.hour);
    mix.vendor = env.oq * curve(VEND_C, env.hour) * env.vend * 2.2;
    mix.music = env.oq * curve(MUS_C, env.hour) * env.open;
    mix.out = !st.started || muted ? 0 : vol * (st.paused ? 0.15 : 1);  // ambience.js:445
    tgt(out.gain, mix.out, 0.08, 0);
    tgt(hornG.gain, mix.horn * 0.5, 0.3, 0);
    tgt(vendG.gain, mix.vendor * 0.55, 0.3, 0);
    tgt(musG.gain, mix.music * 0.42, 0.5, 0);
    if (!st.started || st.paused || mix.out <= 0) { hornAcc = 0; vendAcc = 0; return; }
    reap();
    // spawn rates (per sim-second): horn peaks ~0.48/s, vendor ~0.23/s at
    // dens 0.35; catch-up caps keep timer-throttled tabs from bursting.
    hornAcc = Math.min(4, hornAcc + mix.horn * 0.5 * dt);
    let n = 0;
    while (hornAcc >= 1 && n < 3) {
      hornAcc -= 1; n++;
      const hp = ringPos(px, pz, 12, 60);
      sHorn(hp[0], hp[1]);
    }
    vendAcc = Math.min(3, vendAcc + mix.vendor * 0.3 * dt);
    n = 0;
    while (vendAcc >= 1 && n < 2) {
      vendAcc -= 1; n++;
      const vp = ringPos(px, pz, 8, 30);
      sVendor(vp[0], vp[1]);
    }
    musT -= dt;
    if (musT <= 0) {
      if (mix.music > 0.06 && !musBusy) { sMusic(); musT = 15 + rnd() * 22; }
      else musT = 3;
    }
    if (simT > musEnd) musBusy = false;
  }

  function frame(dt) {
    if (!ok) return;
    try {
      const L = ac.listener, cam = ctx.camera;
      if (cam && cam.matrixWorld && cam.position) {   // ambience.js:471-481
        const e = cam.matrixWorld.elements, p = cam.position;
        if (L.positionX) {
          L.positionX.value = fin(p.x, 0); L.positionY.value = fin(p.y, 1.6); L.positionZ.value = fin(p.z, 0);
          L.forwardX.value = fin(-e[8], 0); L.forwardY.value = fin(-e[9], 0); L.forwardZ.value = fin(-e[10], -1);
          L.upX.value = fin(e[4], 0); L.upY.value = fin(e[5], 1); L.upZ.value = fin(e[6], 0);
        } else {
          L.setPosition(fin(p.x, 0), fin(p.y, 1.6), fin(p.z, 0));
          L.setOrientation(fin(-e[8], 0), fin(-e[9], 0), fin(-e[10], -1), fin(e[4], 0), fin(e[5], 1), fin(e[6], 0));
        }
      }
      // update() does not run while paused: keep the master fade alive
      // (ambience.js:518-520 pattern)
      const st = ctx.state || {};
      if (st.paused || !st.started) tgt(out.gain, mix.out, 0.05, 0);
    } catch (e) { note('frame: ' + ((e && e.message) || e)); }
  }

  function setVolume(v) {
    vol = clamp01(fin(v, vol));
    try { localStorage.setItem(SAVE_KEY, String(vol)); } catch (e) { /* private mode */ }
  }

  function stats() {
    return {
      ok, state: ac ? ac.state : 'none', cap, voices: act, peakVoices, nodes, spawned, dropped,
      env: Object.assign({}, env), mix: Object.assign({}, mix),
      street: sName, style, errs: errs.slice(0, 6),
    };
  }

  return {
    id: 'oqsound',
    help: 'Old Quarter sound bed: motorbike horns, vendor calls, shop music (PR10)',
    start, update, frame, setVolume, stats,
  };
}