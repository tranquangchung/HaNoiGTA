// radio.js — in-vehicle radio with procedural stations (pure Web Audio synthesis,
// no audio files, all music original).
//   Q  next station while riding/driving (the cycle includes "Tắt / Off")
// Plays only while riding: fades out on dismount / death and resumes the same
// station on the next ride. Ducks under the player's horn (H) and while a menu
// is open (pause, shop, mission board). Mute (N) silences it through the shared
// master bus. Reuses the game's AudioContext (ctx.audio.context).
// Other addons (phone) drive it through setStation()/stations/nowPlaying.
const SAVE_KEY = 'hanoi36_radio';
const LOOKAHEAD = 0.5;           // seconds scheduled ahead (rides out main-thread hitches)
const TICK_MS = 40;              // scheduler timer period
const BASE_VOL = 0.34;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- station catalogue (titles/artists are invented) ----
export const STATIONS = [
  { id: 'lofi', vi: 'Hà Nội Lo-fi', en: 'Hanoi Lo-fi', freq: '98.9', color: '#b59cff', bpm: 76,
    songs: [['Mưa Phố Cổ', 'Tràng Tiền Tapes'], ['Cà Phê Trứng Lúc 2 Giờ Sáng', 'Lo-fi Hàng Bạc'],
      ['Chiều Hồ Gươm', 'Mây Trắng Beats'], ['Gác Mái Phố Hàng Mã', 'Đêm Dài'],
      ['Ga Long Biên Lúc Năm Giờ', 'Sương Sớm']] },
  { id: 'vpop', vi: 'V-Pop Sôi Động FM', en: 'Upbeat V-Pop FM', freq: '102.5', color: '#ff5fa2', bpm: 122,
    songs: [['Phóng Xe Qua Cầu', 'Ngọc Lan Trẻ'], ['Đêm Nay Mình Quẩy', 'Nhóm Phố Đi Bộ'],
      ['Yêu Em Như Xe Máy Yêu Đường', 'Bảo Tùng'], ['Hà Nội Không Ngủ', 'Mai Linh & DJ Hồ Tây'],
      ['Bùng Nổ Tối Thứ Bảy', 'Quân Long']] },
  { id: 'catru', vi: 'Ca Trù & Chèo Cổ', en: 'Ca trù & classic chèo', freq: '88.0', color: '#e6b85c', bpm: 72,
    songs: [['Hát Nói — Hồng Hồng Tuyết Tuyết (phỏng tác)', 'Giáo phường Thăng Long'],
      ['Gõ Phách Đêm Rằm', 'Đào nương Hà Thành'], ['Lưu Thủy Đàn Đáy', 'Kép đàn phố Hàng Bạc'],
      ['Chèo Sân Đình', 'Phường chèo làng Kim'], ['Sáo Diều Trên Đê', 'Nghệ nhân vô danh']] },
  { id: 'traffic', vi: 'Tin Giao Thông FM', en: 'Traffic News FM', freq: '91.0', color: '#ffcc33', bpm: 100,
    songs: [['Bản tin giao thông trực tiếp', 'Phát thanh viên Thu Hà'],
      ['Điểm nóng giao thông', 'Phóng viên Minh Đức']] },
  { id: 'off', vi: 'Tắt', en: 'Off', freq: '—', color: '#888888', bpm: 60, songs: [['', '']] },
];
const SONG_BARS = 32;
// harmony tables (MIDI): lo-fi Fmaj7-Em7-Dm7-Cmaj7, pop vi-IV-I-V (Am F C G)
const LOFI_CH = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
const LOFI_ROOT = [41, 40, 38, 36];
const POP_CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const POP_ROOT = [45, 41, 48, 43];
const PHACH = [1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0];   // ca trù clapper figure per 16th
const JINGLE = [72, 76, 79, 84, 79, 84, 88, -1, 84, -1, 79, -1, -1, -1, -1, -1];            // bars per "song" before the now-playing title changes

// Album cover per station, drawn inline (no images): the corner card and the
// settings panel share this art (settings.js imports it). Spins only when the
// owning element carries .on/.rst-on (see the injected style below).
export function coverArt(id, color, px) {
  const p = px || 64;
  const disc = (x, y, r) => '<g class="st-disc"><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#0b0d14" stroke="#3a4158"/>' +
    '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.62).toFixed(1) + '" fill="none" stroke="#20263a"/>' +
    '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.34).toFixed(1) + '" fill="' + color + '"/><circle cx="' + x + '" cy="' + y + '" r="1.6" fill="#0b0d14"/></g>';
  let art;
  if (id === 'lofi') art =   // rainy window + coffee cup
    '<rect x="6" y="6" width="28" height="32" rx="3" fill="#182036" stroke="#39415a"/><path d="M20 6v32M6 22h28" stroke="#39415a"/>' +
    '<path d="M10 10l4 6M17 9l4 6M24 10l4 6M10 26l4 6M17 25l4 6M24 26l4 6" stroke="#7f8db0" stroke-opacity=".7"/>' +
    '<rect x="9" y="44" width="18" height="12" rx="2" fill="' + color + '"/><path d="M27 46h3a4 4 0 0 1 0 8h-3" fill="none" stroke="' + color + '"/>' +
    '<path d="M14 40c2-3-2-5 0-8M21 40c2-3-2-5 0-8" stroke="#cfd6ea" stroke-opacity=".6" fill="none"/>' + disc(47, 20, 12);
  else if (id === 'vpop') art =   // speaker + pink stage lights
    '<path d="M22 3L12 26h20zM46 3L36 26h20z" fill="' + color + '" opacity=".3"/>' +
    '<rect x="8" y="22" width="32" height="36" rx="4" fill="#182036" stroke="#39415a"/>' +
    '<circle cx="24" cy="33" r="4" fill="#0b0d14" stroke="' + color + '"/>' +
    '<circle cx="24" cy="47" r="8" fill="#0b0d14" stroke="' + color + '"/><circle cx="24" cy="47" r="3" fill="' + color + '"/>' + disc(49, 40, 12);
  else if (id === 'catru') art =   // đàn đáy + phách
    '<circle cx="22" cy="44" r="11" fill="#241a10" stroke="' + color + '"/><circle cx="22" cy="44" r="3.5" fill="#0b0d14"/>' +
    '<rect x="20" y="8" width="4" height="28" fill="#3a2c1a" stroke="#57452c"/><path d="M21 10v30M23 10v30" stroke="#c9b280" stroke-opacity=".7"/>' +
    '<rect x="40" y="10" width="3.5" height="24" rx="1.5" fill="' + color + '" transform="rotate(16 42 22)"/>' +
    '<rect x="46" y="10" width="3.5" height="24" rx="1.5" fill="#c9b280" transform="rotate(-12 48 22)"/>' + disc(46, 48, 11);
  else if (id === 'traffic') art =   // traffic light + microphone
    '<rect x="12" y="8" width="18" height="40" rx="4" fill="#182036" stroke="#39415a"/>' +
    '<circle cx="21" cy="17" r="4.5" fill="#ff4747"/><circle cx="21" cy="28" r="4.5" fill="#ffcc33"/><circle cx="21" cy="39" r="4.5" fill="#35d07f"/>' +
    '<ellipse cx="45" cy="18" rx="5" ry="7" fill="#cfd6ea"/><path d="M39 18a6 6 0 0 0 12 0M45 25v9M40 36h10" stroke="#cfd6ea" fill="none"/>' + disc(46, 50, 10);
  else art = disc(32, 32, 14) + '<path d="M22 22l20 20" stroke="#ff4747" stroke-width="3"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="' + p + '" height="' + p + '">' +
    '<rect x="1" y="1" width="62" height="62" rx="10" fill="#10141f" stroke="' + color + '" stroke-opacity=".35"/>' + art + '</svg>';
}

export function create(ctx) {
  const gs = ctx.state;
  let idx = 0;
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s.station === 'string') {
      const i = STATIONS.findIndex((x) => x.id === s.station);
      if (i >= 0) idx = i;
    }
  } catch { /* fresh */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ station: STATIONS[idx].id })); } catch { /* private */ } };

  // ---- audio graph: voices -> station gain -> bus (volume/mute) -> duck -> master ----
  let ac = null, bus = null, duckG = null, noiseBuf = null, crackleBuf = null;
  let run = null;                // active station runner
  let wasRiding = false, hornUntil = 0, duckTarget = 1, busTarget = -1;
  const dbg = { hornDucks: 0, notes: 0, starts: 0, stops: 0, reports: 0, lastReport: null, cards: 0 };
  const ksCache = new Map();

  function graph() {
    if (ac) return true;
    const A = ctx.audio;
    if (!A || !A.context || !A.master) return false;
    ac = A.context;
    duckG = ac.createGain(); duckG.gain.value = 1; duckG.connect(A.master);
    bus = ac.createGain(); bus.gain.value = 0; bus.connect(duckG);
    // shared buffers: 1 s white noise, 2 s vinyl crackle (sparse clicks + hiss)
    const sr = ac.sampleRate;
    noiseBuf = ac.createBuffer(1, sr, sr);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    crackleBuf = ac.createBuffer(1, sr * 2, sr);
    const cd = crackleBuf.getChannelData(0);
    for (let i = 0; i < cd.length; i++) {
      cd[i] = (Math.random() * 2 - 1) * 0.012;
      if (Math.random() < 0.0006) cd[i] += (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.5);
    }
    return true;
  }

  // ---- instruments (all one-shots connect to `out`, the station gain) ----
  function env(out, t, vol, a, d) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.exponentialRampToValueAtTime(0.0008, t + a + d);
    g.connect(out);
    return g;
  }
  function tone(out, t, f, dur, vol, type, lp, a) {
    const o = ac.createOscillator(); o.type = type || 'triangle'; o.frequency.value = f;
    const g = env(out, t, vol, a || 0.01, dur);
    if (lp) {
      const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp;
      o.connect(l); l.connect(g);
    } else o.connect(g);
    o.start(t); o.stop(t + (a || 0.01) + dur + 0.05);
    dbg.notes++;
  }
  // Rhodes-ish electric piano: 2-op FM with a decaying modulation index
  function epiano(out, t, f, dur, vol) {
    const c = ac.createOscillator(); c.type = 'sine'; c.frequency.value = f;
    const m = ac.createOscillator(); m.type = 'sine'; m.frequency.value = f;
    const mg = ac.createGain();
    mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.5);
    m.connect(mg); mg.connect(c.frequency);
    const g = env(out, t, vol, 0.008, dur);
    c.connect(g);
    c.start(t); m.start(t); c.stop(t + dur + 0.05); m.stop(t + dur + 0.05);
    dbg.notes++;
  }
  function pad(out, t, notes, dur, vol, type, lp) {
    const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp || 1200;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dur);
    l.connect(g); g.connect(out);
    for (const n of notes) for (const det of [-6, 6]) {
      const o = ac.createOscillator(); o.type = type || 'sawtooth';
      o.frequency.value = mtof(n); o.detune.value = det;
      o.connect(l); o.start(t); o.stop(t + dur + 0.05);
    }
    dbg.notes++;
  }
  function noiseHit(out, t, vol, ftype, f, q, dur) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const b = ac.createBiquadFilter(); b.type = ftype; b.frequency.value = f; b.Q.value = q || 0.8;
    const g = env(out, t, vol, 0.002, dur);
    s.connect(b); b.connect(g);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    dbg.notes++;
  }
  function kick(out, t, vol) {
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = env(out, t, vol, 0.003, 0.22);
    o.connect(g); o.start(t); o.stop(t + 0.3);
    dbg.notes++;
  }
  const snare = (out, t, vol) => { noiseHit(out, t, vol, 'bandpass', 1900, 0.7, 0.16); tone(out, t, 185, 0.08, vol * 0.5, 'triangle'); };
  const hat = (out, t, vol, open) => noiseHit(out, t, vol, 'highpass', 7800, 0.7, open ? 0.14 : 0.035);
  // Karplus-Strong plucked string (đàn đáy-like), cached per MIDI note
  function ksBuf(note) {
    let b = ksCache.get(note);
    if (b) return b;
    const sr = ac.sampleRate, n = Math.floor(sr * 1.8), p = Math.max(2, Math.round(sr / mtof(note)));
    b = ac.createBuffer(1, n, sr);
    const d = b.getChannelData(0), ring = new Float32Array(p);
    let prev = 0;
    for (let i = 0; i < p; i++) { prev = prev * 0.5 + (Math.random() * 2 - 1) * 0.5; ring[i] = prev; }
    for (let i = 0, k = 0; i < n; i++) {
      const nx = k + 1 === p ? 0 : k + 1, v = ring[k];
      d[i] = v; ring[k] = (v + ring[nx]) * 0.4985; k = nx;
    }
    ksCache.set(note, b);
    return b;
  }
  function pluck(out, t, note, vol, bend) {
    const s = ac.createBufferSource(); s.buffer = ksBuf(note);
    if (bend) {   // "nhấn": slide up ~a semitone and back, the đàn đáy ornament
      s.playbackRate.setValueAtTime(1, t);
      s.playbackRate.setTargetAtTime(1.06, t + 0.16, 0.05);
      s.playbackRate.setTargetAtTime(1, t + 0.5, 0.08);
    }
    const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 2600;
    const g = ac.createGain(); g.gain.value = vol;
    s.connect(l); l.connect(g); g.connect(out);
    s.start(t); s.stop(t + 1.8);
    dbg.notes++;
  }
  // phách: bamboo clapper — hard "chát" (accent) vs soft "tom"
  function phach(out, t, hard) {
    noiseHit(out, t, hard ? 0.3 : 0.14, 'bandpass', hard ? 3100 : 2200, 6, hard ? 0.05 : 0.035);
    tone(out, t, hard ? 1650 : 1250, 0.04, hard ? 0.12 : 0.06, 'sine');
  }
  function trongChau(out, t, vol) {   // ca trù "trống chầu" judge drum
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(95, t + 0.2);
    const g = env(out, t, vol, 0.004, 0.42);
    o.connect(g); o.start(t); o.stop(t + 0.5);
    dbg.notes++;
  }
  // sáo trúc: sine + vibrato + breath noise
  function sao(out, t, note, dur, vol) {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(note);
    const lfo = ac.createOscillator(); lfo.frequency.value = 5.2;
    const lg = ac.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(mtof(note) * 0.012, t + dur * 0.5);
    lfo.connect(lg); lg.connect(o.frequency);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.12);
    g.gain.setValueAtTime(vol, t + dur * 0.75); g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(out); o.connect(g);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    noiseHit(out, t, vol * 0.25, 'bandpass', mtof(note) * 2, 3, dur * 0.6);
  }
  // speech-like syllable: buzzy source through two vowel formants, with a
  // Vietnamese-style tone contour (flat, rising, falling, dipping, broken)
  const VOWELS = [[800, 1200], [500, 1900], [300, 2300], [500, 900], [330, 800], [560, 1350]];
  const CONTOURS = [[1, 1], [0.95, 1.18], [1.12, 0.86], [1, 0.84, 1.02], [0.95, 0.8, 1.2], [0.9, 0.75]];
  function syllable(out, t, dur, f0, rnd) {
    const v = VOWELS[Math.floor(rnd() * VOWELS.length)], c = CONTOURS[Math.floor(rnd() * CONTOURS.length)];
    const o = ac.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * c[0], t);
    for (let i = 1; i < c.length; i++) o.frequency.linearRampToValueAtTime(f0 * c[i], t + dur * i / (c.length - 1));
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.02);
    g.gain.setValueAtTime(0.16, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(out);
    for (let i = 0; i < 2; i++) {
      const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = v[i]; b.Q.value = 7;
      const bg = ac.createGain(); bg.gain.value = i ? 0.6 : 1;
      o.connect(b); b.connect(bg); bg.connect(g);
    }
    o.start(t); o.stop(t + dur + 0.05);
    dbg.notes++;
  }

  // ---- per-song material: a seeded 2-bar motif over the station's scale ----
  function motif(rnd, len, density) {
    const m = new Array(32).fill(-1);
    let p = Math.floor(len / 2);
    for (let s = 0; s < 32; s++) {
      const pr = s % 4 === 0 ? density : s % 2 === 0 ? density * 0.6 : density * 0.18;
      if (rnd() < pr) {
        p = Math.max(0, Math.min(len - 1, p + Math.floor(rnd() * 5) - 2));
        m[s] = p;
      }
    }
    return m;
  }

  // ---- station patterns: step(R, s, t) for 16th-note s within the song ----
  const PATTERNS = {
    lofi: {
      swing: 0.3,
      init(R) {
        R.key = [0, 2, -3, 5, -2][R.song % 5];
        R.scale = [60, 62, 64, 67, 69, 72, 74, 76].map((n) => n + R.key);
        R.mot = motif(R.rnd, R.scale.length, 0.42);
        R.mot2 = motif(R.rnd, R.scale.length, 0.35);
        const c = ac.createBufferSource(); c.buffer = crackleBuf; c.loop = true;
        const cg = ac.createGain(); cg.gain.value = 0.9; c.connect(cg); cg.connect(R.sg);
        c.start(); R.loops.push(c);
      },
      step(R, s, t) {
        const bar = (s >> 4) & 3, st = s & 15, k = R.key;
        const CH = LOFI_CH, ROOT = LOFI_ROOT;
        if (st === 0) for (const n of CH[bar]) epiano(R.sg, t + R.rnd() * 0.02, mtof(n + k), 1.6, 0.05);
        if (st === 10) for (const n of CH[bar]) epiano(R.sg, t, mtof(n + k + 12), 0.6, 0.02);
        if (st === 0 || st === 10) tone(R.sg, t, mtof(ROOT[bar] + k), 0.5, 0.2, 'sine', 0, 0.02);
        if (st === 0 || st === 7 || (st === 10 && bar & 1)) kick(R.sg, t, 0.36);
        if (st === 4 || st === 12) snare(R.sg, t, 0.12);
        if (st % 2 === 0) hat(R.sg, t, st % 4 === 2 ? 0.05 : 0.03);
        const sec = (s >> 6) & 1;             // alternate motifs every 4 bars
        const m = (sec ? R.mot2 : R.mot)[s & 31];
        if (m >= 0 && bar !== 3) tone(R.sg, t, mtof(R.scale[m]), 0.35, 0.07, 'triangle', 1800, 0.02);
      },
    },
    vpop: {
      swing: 0,
      init(R) {
        R.key = [0, 2, -2, 3, 5][R.song % 5];
        R.scale = [69, 72, 74, 76, 79, 81, 84].map((n) => n + R.key);
        R.hook = motif(R.rnd, R.scale.length, 0.6);
      },
      step(R, s, t) {
        const bar = (s >> 4) & 3, st = s & 15, k = R.key;
        const chorus = ((s >> 6) & 3) >= 2;     // bars 8..15 of each 16 = chorus
        const CH = POP_CH, ROOT = POP_ROOT;
        const spb = 60 / R.def.bpm;
        if (st % 4 === 0) kick(R.sg, t, 0.42);
        if (st === 4 || st === 12) { snare(R.sg, t, 0.15); noiseHit(R.sg, t + 0.01, 0.1, 'bandpass', 1200, 1.2, 0.09); }
        if (st % 4 === 2) hat(R.sg, t, 0.07, true); else if (chorus) hat(R.sg, t, 0.025);
        if (st % 4 === 2 || (chorus && st % 2 === 0 && st % 4 !== 0))
          tone(R.sg, t, mtof(ROOT[bar] + k - 12), 0.16, 0.16, 'sawtooth', 420);
        if (st === 0) pad(R.sg, t, CH[bar].map((n) => n + k), spb * 4, chorus ? 0.03 : 0.022, 'sawtooth', chorus ? 2200 : 1300);
        if (chorus || st % 2 === 0) {
          const n = CH[bar][(st >> (chorus ? 0 : 1)) % 3] + k + 12;
          tone(R.sg, t, mtof(n), 0.09, 0.03, 'square', 2400);
        }
        const m = R.hook[s & 31];
        if (m >= 0 && (chorus || bar < 2)) tone(R.sg, t, mtof(R.scale[m]), 0.22, 0.06, 'sawtooth', 2600, 0.01);
      },
    },
    catru: {
      swing: 0.12,
      init(R) {
        R.key = [0, 2, -2, -5, 3][R.song % 5];
        R.scale = [48, 50, 53, 55, 57, 60, 62, 65, 67].map((n) => n + R.key); // hơi Bắc pentatonic
        R.mot = motif(R.rnd, R.scale.length, 0.5);
        R.flute = motif(R.rnd, 5, 0.3);
      },
      step(R, s, t) {
        const bar = (s >> 4) & 3, st = s & 15;
        // phách: dense "rộn" figure, accents on the beat
        if (PHACH[st]) phach(R.sg, t, st === 0 || st === 8);
        if (st === 0 && (bar & 1) === 0) trongChau(R.sg, t, 0.3);
        if (st === 12 && bar === 3) trongChau(R.sg, t, 0.18);
        const m = R.mot[s & 31];
        if (m >= 0 && st % 2 === 0) pluck(R.sg, t, R.scale[m], 0.5, R.rnd() < 0.3);
        if (st === 0 && bar === 0) pluck(R.sg, t, R.scale[0] - 12, 0.4, false);   // low drone string
        // sáo phrase in the second half of every 8 bars
        if (((s >> 6) & 1) && st % 8 === 0) {
          const f = R.flute[(s >> 3) & 31];
          if (f >= 0) sao(R.sg, t, R.scale[f + 4] + 12, 60 / R.def.bpm * 1.8, 0.05);
        }
      },
    },
    traffic: {
      swing: 0,
      init(R) { R.f0 = R.song % 2 ? 125 : 205; },   // male / female presenter
      step(R, s, t) {
        const cyc = s % 128, bar = cyc >> 4, st = cyc & 15;
        if (bar === 0) {          // station jingle: rising chime + "ding-dong"
          const J = JINGLE;
          if (J[st] > 0) epiano(R.sg, t, mtof(J[st]), 0.8, 0.07);
          if (st === 0) pad(R.sg, t, [60, 64, 67, 72], 2.4, 0.02, 'triangle', 2000);
          if (st === 0) report(R);
          return;
        }
        if (st === 0 && (bar & 1)) pad(R.sg, t, [48, 55, 64], 4.8, 0.012, 'triangle', 900);
        if (st % 4 === 0) noiseHit(R.sg, t, 0.025, 'highpass', 6000, 0.7, 0.02);   // news clock tick
        // reading: phrases of 6..10 syllables with short pauses
        if (st === 0) R.phrase = 6 + Math.floor(R.rnd() * 5);
        if (R.phrase > 0 && st % 2 === 0 && R.rnd() < 0.92) {
          R.phrase--;
          const dur = (60 / R.def.bpm / 4) * (1.4 + R.rnd() * 0.5);
          syllable(R.sg, t, dur, R.f0 * (1 - 0.06 * (st / 16)), R.rnd);
        }
      },
    },
  };

  // ---- live traffic report built from real game state ----
  function area(x, z) {
    if (x > 900 && x < 1420 && Math.abs(z + 160) < 40) return ['cầu Long Biên', 'Long Bien bridge'];
    if (x > 320 && x < 878 && z > -618 && z < -60) return ['khu phố cổ', 'the Old Quarter'];
    if ((x / 300) ** 2 + (z / 260) ** 2 < 1) return ['khu hồ Hoàn Kiếm', 'Hoan Kiem lake'];
    if (Math.hypot(x + 560, z + 620) < 520) return ['khu hồ Tây', 'the West Lake area'];
    if (x > 1320) return ['bờ đông sông Hồng', 'the east bank'];
    return ['nội thành', 'downtown'];
  }
  let lastRepKey = '';
  function report(R) {
    if (!R.live) return;
    const ps = ctx.player && ctx.player.state;
    if (!ps) return;
    const [aVi, aEn] = area(ps.x, ps.z);
    const hrs = (6 + gs.dayT * 24) % 24;
    const W = ctx.weather;
    const c = [];
    const stars = ctx.police ? ctx.police.stars || 0 : 0;
    if (stars > 0) c.push(['police', `Cảnh sát đang truy đuổi một xe gần ${aVi} — ${stars} sao!`, `Police chasing a vehicle near ${aEn} — ${stars} star(s)!`]);
    if (W && W.isRaining && W.isRaining()) c.push(['rain', `Mưa lớn ở ${aVi}, đường trơn trượt — bà con giảm tốc độ!`, `Heavy rain near ${aEn}, slippery roads — slow down!`]);
    else if (W && W.wetness && W.wetness() > 0.3) c.push(['wet', 'Mặt đường còn ướt sau mưa, chú ý phanh sớm.', 'Roads still wet after the rain — brake early.']);
    const kmh = Math.round(Math.abs((ps.vehicle && ps.vehicle.state.speed) || 0) * 3.6);
    if (kmh > 60) c.push(['speed', `Một tài xế đang chạy ${kmh} km/h ở ${aVi} — xin đừng là bạn!`, `Someone is doing ${kmh} km/h near ${aEn} — hopefully not you!`]);
    if ((hrs >= 7 && hrs < 9) || (hrs >= 17 && hrs < 19.5)) c.push(['rush', `Giờ cao điểm: ùn tắc ở ${aVi}, xe máy len lỏi khắp nơi.`, `Rush hour: congestion near ${aEn}, scooters everywhere.`]);
    if (ctx.night > 0.5) c.push(['night', 'Đêm khuya, nhớ bật đèn và đội mũ bảo hiểm khi ra đường.', 'Late night — lights on and wear a helmet.']);
    if (!ps.helmet) c.push(['helmet', 'Nhắc nhở: đội mũ bảo hiểm giảm 40% chấn thương khi va chạm!', 'Reminder: a helmet cuts crash injuries by 40%!']);
    c.push(['area', `Giao thông ở ${aVi} hiện tương đối thông thoáng.`, `Traffic near ${aEn} is flowing smoothly right now.`]);
    let pick = c.find((x) => x[0] !== lastRepKey) || c[0];
    if (pick[0] === 'police') pick = c[0];           // a chase always leads the bulletin
    lastRepKey = pick[0];
    dbg.reports++; dbg.lastReport = pick[0];
    if (ctx.hud && ctx.hud.toast) ctx.hud.toast('📻 ' + pick[1], pick[2], '#ffcc33');
  }

  // ---- station runner lifecycle ----
  let songCounter = Math.floor(Math.random() * 5);
  function startStation() {
    const def = STATIONS[idx];
    if (def.id === 'off' || !graph()) return;
    const sg = ac.createGain();
    sg.gain.setValueAtTime(0, ac.currentTime);
    sg.gain.linearRampToValueAtTime(1, ac.currentTime + 0.6);
    sg.connect(bus);
    run = { def, P: PATTERNS[def.id], sg, loops: [], step: 0, nextT: ac.currentTime + 0.08,
      song: songCounter++, rnd: null, live: true, timer: 0 };
    newSong(run, false);
    run.timer = setInterval(tick, TICK_MS);
    dbg.starts++;
    showCard();
  }
  function newSong(R, card) {
    R.rnd = mulberry(R.song * 7919 + R.def.id.length * 131);
    for (const l of R.loops) { try { l.stop(); } catch { /* done */ } }
    R.loops = [];
    R.P.init(R);
    if (card) showCard();
  }
  function stopStation() {
    if (!run) return;
    const R = run; run = null;
    R.live = false;
    clearInterval(R.timer);
    const t = ac.currentTime;
    R.sg.gain.cancelScheduledValues(t);
    R.sg.gain.setValueAtTime(R.sg.gain.value, t);
    R.sg.gain.linearRampToValueAtTime(0, t + 0.3);
    for (const l of R.loops) { try { l.stop(t + 0.35); } catch { /* done */ } }
    setTimeout(() => { try { R.sg.disconnect(); } catch { /* gone */ } }, 1200);
    dbg.stops++;
  }
  function tick() {
    const R = run;
    if (!R || !ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    if (R.nextT < now - 0.1) R.nextT = now + 0.05;      // timer was throttled: skip, don't burst
    const STEP = 60 / R.def.bpm / 4;
    while (R.nextT < now + LOOKAHEAD) {
      const sw = (R.step & 1) ? STEP * R.P.swing : 0;
      R.P.step(R, R.step, R.nextT + sw);
      R.nextT += STEP;
      R.step++;
      if (R.step % (SONG_BARS * 16) === 0) { R.song = songCounter++; newSong(R, true); }
    }
  }

  // ---- on-screen station card ----
  // LOI #57 (GOPY D 2026-12-22): the FM card moves from bottom-left to the
  // right side, under the minimap (which ends ≈204px) — bottom-left now hosts
  // the always-visible Phây board, and #sh-phay (bottom-right) starts ≈164px
  // from the bottom, so the 214px anchor clears both at every QA resolution.
  const card = document.createElement('div');
  card.style.cssText = 'position:fixed;top:214px;right:14px;z-index:45;pointer-events:none;opacity:0;' +
    'transform:translateY(10px);transition:opacity .45s,transform .45s;min-width:220px;max-width:min(340px,80vw);' +
    'padding:9px 14px 10px;border-radius:12px;background:rgba(10,12,20,.78);backdrop-filter:blur(6px);' +
    'border-left:4px solid #b59cff;color:#eee;font:500 12px/1.35 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45)';
  document.body.appendChild(card);
  // cover art needs a transform box to spin; CSS only, no rAF anywhere
  const cardCss = document.createElement('style');
  cardCss.textContent = '.st-disc{transform-box:fill-box;transform-origin:center}' +
    '@keyframes st-spin{to{transform:rotate(1turn)}}' +
    '.rst-on .st-disc{animation:st-spin 3.5s linear infinite}';
  document.head.appendChild(cardCss);
  let cardT = 0;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function nowPlaying() {
    const def = STATIONS[idx];
    if (def.id === 'off') return { title: '', artist: '' };
    const s = def.songs[((run && run.def === def ? run.song : songCounter) % def.songs.length + def.songs.length) % def.songs.length];
    return { title: s[0], artist: s[1] };
  }
  function showCard() {
    if (storyPanelUp()) { card.style.opacity = '0'; card.style.transform = 'translateY(10px)'; cardT = 0; return; }
    const def = STATIONS[idx], np = nowPlaying();
    card.style.borderLeftColor = def.color;
    // same album cover as the settings panel; disc spins while a station is on
    const cov = '<span style="flex:0 0 auto;display:inline-flex">' + coverArt(def.id, def.color, 46) + '</span>';
    card.innerHTML = def.id === 'off'
      // LOI #25: always-visible chrome card — 📻 rendered as a tofu box in QA
      ? '<div style="display:flex;gap:10px;align-items:center">' + cov +
        '<div><div style="font-size:10px;letter-spacing:2px;opacity:.6">RADIO</div><div style="font-size:16px;font-weight:800">Tắt radio</div><div style="opacity:.6;font-size:11px">Radio off — Q để bật</div></div></div>'
      : '<div style="display:flex;gap:10px;align-items:center">' + cov +
        `<div style="min-width:0"><div style="font-size:10px;letter-spacing:2px;opacity:.65">FM ${esc(def.freq)}</div>` +
        `<div style="font-size:16px;font-weight:800;color:${def.color}">${esc(def.vi)}</div>` +
        `<div style="opacity:.6;font-size:10.5px;margin-bottom:3px">${esc(def.en)}</div>` +
        `<div>♪ ${esc(np.title)}</div><div style="opacity:.7;font-size:11px">${esc(np.artist)}</div></div></div>`;
    card.classList.toggle('rst-on', def.id !== 'off');
    card.style.opacity = '1'; card.style.transform = 'none';
    cardT = 4.5;
    dbg.cards++;
  }

  function setStation(i, quiet) {
    const n = STATIONS.length;
    idx = ((i % n) + n) % n;
    save();
    if (run) stopStation();
    if (riding()) { if (STATIONS[idx].id !== 'off') startStation(); else if (!quiet) showCard(); }
    else if (!quiet && ctx.hud && ctx.hud.toast)
      ctx.hud.toast('📻 ' + STATIONS[idx].vi + ' — sẽ phát khi lên xe', STATIONS[idx].en + ' — plays when you ride', STATIONS[idx].color);
  }

  const riding = () => {
    const ps = ctx.player && ctx.player.state;
    return !!(gs.started && ps && !ps.onFoot && ps.vehicle && !ps.dead);
  };
  const menuOpen = () => gs.paused || !!(ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) ||
    !!(ctx.mmenu && ctx.mmenu.isOpen);
  // LOI #20: the story objective panel owns the bottom-left corner while it is up
  // (idle hint, active or post phase); the station card lives in the same corner
  // and would pop over it on every song change, so keep the card hidden meanwhile.
  const storyPanelUp = () => {
    try {
      const i = ctx.story && ctx.story.debug && ctx.story.debug.info();
      if (!i) return false;
      if (i.phase === 'active' || i.phase === 'post') return true;
      return !!(i.phase === 'idle' && i.giver && i.giverPos);
    } catch { return false; }
  };

  // keep playback in step with the game: start on mount, stop on dismount/death
  function sync() {
    if (!graph()) return;
    const r = riding();
    if (r && !wasRiding && !run && STATIONS[idx].id !== 'off') startStation();
    else if (!r && run) stopStation();
    wasRiding = r;
    const now = ac.currentTime;
    const setg = (ctx.addons || []).find((x) => x && x.id === 'settings');
    const dt = setg && setg.isOpen ? 1   // choosing a station in the settings: let it be heard
      : menuOpen() ? 0.15 : (performance.now() < hornUntil ? 0.25 : 1);
    if (dt !== duckTarget) { duckTarget = dt; duckG.gain.setTargetAtTime(dt, now, 0.06); }
    const bt = gs.muted ? 0 : BASE_VOL * userVol * (talking ? 0.25 : 1);
    if (bt !== busTarget) { busTarget = bt; bus.gain.setTargetAtTime(bt, now, 0.05); }
  }

  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };

  let userVol = 1, talking = false;   // talking: a character is speaking, keep the radio low
  return {
    id: 'radio',
    helpTitle: ['Radio', 'Radio'],
    help: [
      { key: 'Q', vi: 'Đổi kênh radio khi đi xe (có kênh Tắt)', en: 'Next radio station while riding (includes Off)' },
    ],
    stations: STATIONS,
    // Music volume from the settings panel (0..1), applied on the next update.
    get vol() { return userVol; },
    duckVoice(on) { talking = !!on; },
    setVolume(v) { if (Number.isFinite(v)) userVol = Math.min(1, Math.max(0, v)); },
    get index() { return idx; },
    get station() { return STATIONS[idx]; },
    get playing() { return !!run; },
    get nowPlaying() { return nowPlaying(); },
    setStation,
    next() { setStation(idx + 1); },
    debug() {
      return { idx, id: STATIONS[idx].id, playing: !!run, runId: run ? run.def.id : null, riding: riding(),
        notes: dbg.notes, starts: dbg.starts, stops: dbg.stops, reports: dbg.reports, lastReport: dbg.lastReport,
        cards: dbg.cards, hornDucks: dbg.hornDucks, duck: duckTarget, bus: busTarget, hasGraph: !!ac,
        sameCtx: !!(ac && ctx.audio && ac === ctx.audio.context), acState: ac ? ac.state : null,
        loops: run ? run.loops.length : 0, ks: ksCache.size, song: run ? run.song : null };
    },
    key(e) {
      // any key is a user gesture: wake a context the browser kept suspended
      if (ac && ac.state === 'suspended') { try { ac.resume(); } catch { /* ignore */ } }
      if (e.code === 'KeyH' && riding()) { hornUntil = performance.now() + 900; dbg.hornDucks++; sync(); }   // duck, don't consume
      if (e.code !== 'KeyQ' || e.repeat || typing(e)) return false;
      if (!gs.started || menuOpen()) return false;
      // Yield Q to the story addon when a mission-giver prompt is up (story loads last).
      // Checked before the riding branch: nearGiver can be true while riding slowly.
      if (ctx.story && ctx.story.nearGiver && ctx.story.nearGiver()) return false;
      if (!riding()) {
        if (ctx.hud && ctx.hud.toast) ctx.hud.toast('Chưa có ai để nói chuyện ở đây (đang đi xe thì Q đổi đài radio)',
          'Nobody to talk to here (while riding, Q changes the radio station)', '#9ad0ff');
        return true;
      }
      setStation(idx + 1);
      return true;
    },
    start() { sync(); },
    update() { sync(); },
    frame(dt) {
      sync();
      if (cardT > 0) {
        cardT -= dt;
        const intro = document.getElementById('st-intro');   // never over the opening scenes
        if (intro && intro.style.display === 'flex') cardT = 0;
        if (cardT <= 0) { card.style.opacity = '0'; card.style.transform = 'translateY(10px)'; }
      } else if (storyPanelUp() && card.style.opacity !== '0') {
        // the story panel took the corner while the card was still up (LOI #20)
        card.style.opacity = '0'; card.style.transform = 'translateY(10px)';
      }
    },
  };
}
