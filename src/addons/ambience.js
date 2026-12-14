// ambience.js — positional city soundscape, 100% synthesized with Web Audio (no files).
// Layers are mixed by location (LAYOUT / pois / roads), clock hour and rain:
//   beds   (looping, non-spatial): traffic drone, chatter murmur, wok sizzle, wind,
//          rain hiss, rain on tin awnings, cicadas, crickets
//   voices (one-shot, PannerNode around the camera, pooled, capped):
//          horn chorus, vendor calls (formant "voice-like" phrases), bowl clinks,
//          birds, frogs, awning drips, distant thunder, morning loudspeaker
// A generated impulse feeds a convolver that gets wetter in narrow Old Quarter
// streets; a low-pass closes in under the Long Bien deck.
// Uses ctx.audio.context/master when exposed, else its own AudioContext, created on the first
// user gesture (start() runs from the title click). Follows the game mute (N) via
// ctx.audio.muted, goes quiet while paused. No keys. Volume saved in hanoi36_ambience.
const SAVE_KEY = 'hanoi36_ambience';
const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// hourly curves (index = clock hour 0..23), sampled with linear interpolation
const TRAFFIC_H = [.25, .18, .1, .07, .1, .3, .6, .95, 1, .85, .7, .7, .65, .6, .65, .7, .8, .95, 1, .9, .75, .6, .45, .35];
const LIFE_H = [.25, .15, .08, .05, .1, .4, .8, .9, .8, .6, .55, .7, .75, .55, .5, .55, .65, .8, .95, 1, 1, .85, .6, .4];
const MEAL_H = [.2, .1, 0, 0, 0, .3, .9, 1, .7, .3, .3, .8, 1, .6, .2, .2, .4, .8, 1, 1, .8, .5, .4, .3];
const BIRD_H = [0, 0, 0, 0, .15, .7, 1, .8, .45, .3, .25, .2, .15, .15, .2, .25, .35, .4, .15, 0, 0, 0, 0, 0];
const CICADA_H = [0, 0, 0, 0, 0, 0, 0, 0, .05, .2, .45, .7, .9, 1, 1, .9, .6, .25, 0, 0, 0, 0, 0, 0];
const NIGHT_H = [1, 1, 1, 1, .8, .35, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .15, .6, .9, 1, 1, 1];
// PK15: temple-bell session rate by hour — dawn + evening practice bells, quiet midday, silent night
const BELL_H = [0, 0, 0, 0, 0.3, .8, 1, .6, .3, .2, .2, .25, .3, .3, .25, .25, .4, .7, 1, .5, .1, 0, 0, 0];
// PK15: fallback bell sources (only when nav data has no pois) — real landmarks,
// coords + names taken from nav.json (OSM-derived) of play-v9, not invented.
const FALLBACK_BELLS = [
  { kind: 'place_of_worship', name: 'Chùa Lý Triều Quốc Sư', x: -345.8, z: -78.5 },
  { kind: 'place_of_worship', name: 'Đền Hàng Bạc', x: -116.6, z: -588.8 },
  { kind: 'place_of_worship', name: 'Đình Cổ Vũ', x: -269.9, z: -315.7 },
  { kind: 'place_of_worship', name: 'Đền Trung Hạ', x: 144.3, z: -615.4 },
  { kind: 'place_of_worship', name: 'Đền Hội Thống', x: -53.2, z: -969.7 },
  { kind: 'place_of_worship', name: 'Chùa Tràng An', x: -181.7, z: 1214.1 },
];
function curve(tab, h) {
  const i = Math.floor(h) % 24, f = h - Math.floor(h);
  return tab[i] + (tab[(i + 1) % 24] - tab[i]) * f;
}
// vowel formants (F1, F2) for the synthetic vendor / loudspeaker "speech"
const VOWELS = [[800, 1200], [500, 900], [300, 2300], [500, 1400], [320, 800], [600, 1700]];
const BED_MAX = { traffic: 0.22, chatter: 0.16, sizzle: 0.07, wind: 0.12, rain: 0.3, tin: 0.12, cicada: 0.05, cricket: 0.025 };

export function create(ctx) {
  let ac = null, out = null, comp = null, dryBus = null, sendBus = null, occl = null, wetG = null;
  let bedBus = null, voiceBus = null, noiseBuf = null, brownBuf = null;
  let ok = false, failed = false;
  let vol = 0.8;
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && typeof s.vol === 'number') vol = clamp01(s.vol); } catch { /* private mode */ }
  const cap = ctx.lowfx ? 8 : 12;
  const beds = {};
  const slots = [];
  let simT = 0, mixAcc = 0, peakVoices = 0, nodes = 0, spawned = 0, dropped = 0, bells = 0;
  let announced = false;
  let rng = 0x9e3779b9 >>> 0;
  const rnd = () => { rng ^= rng << 13; rng >>>= 0; rng ^= rng >>> 17; rng ^= rng << 5; rng >>>= 0; return rng / 4294967296; };
  const range = (a, b) => a + (b - a) * rnd();

  // ---- live mix state (read by tests / debug via stats()) ----
  const env = { hour: 0, oq: 0, modern: 0, road: 0, food: 0, water: 0, green: 0, rain: 0, under: 0, wx: 0, wz: 0, waterX: 0, waterZ: 0,
    temple: 0, templeX: 0, templeZ: 0 };  // PK15: nearest place_of_worship (bell audibility + strike direction)
  const mix = { traffic: 0, chatter: 0, sizzle: 0, wind: 0, rain: 0, tin: 0, cicada: 0, cricket: 0,
    horn: 0, vendor: 0, clink: 0, bird: 0, frog: 0, drip: 0, thunder: 0, bell: 0, wet: 0, lp: 20000, out: 0 };

  // ---------------- graph ----------------
  function mk(kind) { nodes++; return ac[kind](); }
  function makeNoise(brown) {
    const len = ac.sampleRate * 3, b = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
      }
    }
    return b;
  }
  function makeImpulse(sec) {
    const len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // dense decaying noise + a few early "facade" reflections
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * (i < 600 ? i / 600 : 1);
      }
      for (let k = 0; k < 6; k++) {
        const at = Math.floor(ac.sampleRate * (0.012 + 0.018 * k + 0.004 * c));
        if (at < len) d[at] += (k % 2 ? -1 : 1) * 0.5 / (k + 1);
      }
    }
    return b;
  }
  function loopSrc(buf) {
    const s = mk('createBufferSource'); s.buffer = buf; s.loop = true;
    s.start(0, Math.random() * 2.5);
    return s;
  }
  function filt(type, f, q) { const b = mk('createBiquadFilter'); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
  function gain(v) { const g = mk('createGain'); g.gain.value = v; return g; }
  function lfo(type, f, depth, param) {
    const o = mk('createOscillator'); o.type = type; o.frequency.value = f;
    const d = gain(depth); o.connect(d); d.connect(param); o.start();
    return o;
  }
  function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }

  function buildBeds() {
    const bed = (name) => { const g = gain(0); g.connect(bedBus); beds[name] = g; return g; };
    // traffic: brown rumble + detuned "engine swarm" + tyre hiss
    { const g = bed('traffic');
      chain(loopSrc(brownBuf), filt('lowpass', 260, 0.5), gain(0.9), g);
      const lp = filt('lowpass', 340, 1.2), eg = gain(0.05); chain(lp, eg, g);
      for (const f of [92, 101, 117, 133, 148]) {
        const o = mk('createOscillator'); o.type = 'sawtooth'; o.frequency.value = f; o.start(); o.connect(lp);
        lfo('sine', 0.05 + rnd() * 0.1, f * 0.06, o.frequency);
      }
      lfo('sine', 0.07, 120, lp.frequency);
      chain(loopSrc(noiseBuf), filt('bandpass', 900, 0.8), gain(0.12), g); }
    // chatter: three formant-band noise voices with incommensurate syllable LFOs
    { const g = bed('chatter');
      for (const [f, q, r] of [[520, 3, 4.3], [1150, 4, 5.7], [2300, 5, 3.1], [800, 3, 6.6]]) {
        const a = gain(0.5); chain(loopSrc(noiseBuf), filt('bandpass', f, q), a, g);
        lfo('sine', r, 0.5, a.gain); lfo('sine', r * 0.137, 0.2, a.gain);
      } }
    // wok sizzle: bright crackle
    { const g = bed('sizzle'), a = gain(0.6);
      chain(loopSrc(noiseBuf), filt('highpass', 3600, 0.7), a, g);
      lfo('sawtooth', 13, 0.35, a.gain); lfo('square', 7.3, 0.2, a.gain); }
    // wind: slow swelling band of brown noise
    { const g = bed('wind'), bp = filt('bandpass', 380, 0.7), a = gain(0.7);
      chain(loopSrc(brownBuf), bp, a, g);
      lfo('sine', 0.09, 160, bp.frequency); lfo('sine', 0.13, 0.3, a.gain); }
    // rain hiss: broadband + a low "splash" band
    { const g = bed('rain');
      chain(loopSrc(noiseBuf), filt('highpass', 900, 0.5), filt('lowpass', 7500, 0.5), gain(0.8), g);
      chain(loopSrc(brownBuf), filt('bandpass', 420, 0.8), gain(0.6), g); }
    // rain on tin awnings: resonant metallic band with irregular patter
    { const g = bed('tin'), a = gain(0.5);
      chain(loopSrc(noiseBuf), filt('bandpass', 2600, 2.5), a, g);
      chain(loopSrc(noiseBuf), filt('bandpass', 4100, 6), gain(0.6), a);
      lfo('sine', 11, 0.25, a.gain); lfo('sine', 17.3, 0.2, a.gain); }
    // cicadas: narrow high band buzzed at ~40 Hz with slow swells
    { const g = bed('cicada'), a = gain(0.5), s = gain(0.6);
      chain(loopSrc(noiseBuf), filt('bandpass', 5200, 7), a, s, g);
      chain(loopSrc(noiseBuf), filt('bandpass', 6100, 9), gain(0.6), a);
      lfo('sawtooth', 41, 0.45, a.gain); lfo('sine', 0.11, 0.4, s.gain); }
    // crickets: pulsed sines (pulse rate x chirp groups)
    { const g = bed('cricket');
      for (const [f, p, c] of [[4300, 18, 0.8], [4750, 23, 1.15], [3900, 15, 0.55]]) {
        const o = mk('createOscillator'); o.type = 'sine'; o.frequency.value = f; o.start();
        const a = gain(0.5), b = gain(0.5); chain(o, a, b, g);
        lfo('square', p, 0.5, a.gain); lfo('square', c, 0.5, b.gain);
      } }
  }

  function buildSlots() {
    for (let i = 0; i < cap; i++) {
      const p = mk('createPanner');
      p.panningModel = 'equalpower'; p.distanceModel = 'inverse';
      p.refDistance = 8; p.maxDistance = 3000; p.rolloffFactor = 1;
      const e = gain(0);
      e.connect(p); p.connect(voiceBus);
      slots.push({ busy: false, end: 0, prio: 0, kind: '', env: e, pan: p, srcs: [], nodes: [] });
    }
  }

  function init() {
    if (ok || failed) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { failed = true; return; }
    try {
      // share the game's AudioContext + master bus when 60_audio exposes them, so
      // master volume and mute apply; otherwise run a private context
      const A = ctx.audio;
      ac = (A && A.context) ? A.context : new AC();
      noiseBuf = makeNoise(false); brownBuf = makeNoise(true);
      out = gain(0); comp = mk('createDynamicsCompressor');
      comp.threshold.value = -14; comp.ratio.value = 4;
      out.connect(comp); comp.connect((A && A.context === ac && A.master) ? A.master : ac.destination);
      occl = filt('lowpass', 20000, 0.5); occl.connect(out);
      dryBus = gain(1); dryBus.connect(occl);
      sendBus = gain(0.1);
      const conv = mk('createConvolver'); conv.buffer = makeImpulse(ctx.lowfx ? 1.2 : 2.2);
      wetG = gain(0.8); chain(sendBus, conv, wetG, occl);
      bedBus = gain(1); bedBus.connect(dryBus); bedBus.connect(sendBus);
      voiceBus = gain(1); voiceBus.connect(dryBus); voiceBus.connect(sendBus);
      buildBeds(); buildSlots();
      ok = true;
    } catch (e) {
      console.warn('[ambience] off:', e.message); failed = true;
    }
  }
  function resume() { if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); }

  // ---------------- voices ----------------
  function release(s) {
    for (let i = 0; i < s.srcs.length; i++) { try { s.srcs[i].stop(); } catch { /* not started */ } }
    for (let i = 0; i < s.nodes.length; i++) { s.nodes[i].disconnect(); nodes--; }
    s.srcs.length = 0; s.nodes.length = 0;
    s.env.gain.cancelScheduledValues(0); s.env.gain.value = 0;
    s.busy = false;
  }
  function acquire(prio) {
    let steal = null;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.busy) return s;
      if (s.prio < prio && (!steal || s.end < steal.end)) steal = s;
    }
    if (steal) { release(steal); return steal; }
    return null;
  }
  // place a voice at listener + (angle, dist) and reserve it for dur seconds
  function voice(kind, prio, dur, ang, dist, y, ref) {
    const s = acquire(prio);
    if (!s) { dropped++; return null; }
    s.busy = true; s.kind = kind; s.prio = prio; s.end = simT + dur + 0.1;
    const p = s.pan;
    p.panningModel = hrtf() ? 'HRTF' : 'equalpower';
    p.refDistance = ref;
    const px = env.wx + Math.cos(ang) * dist, pz = env.wz + Math.sin(ang) * dist;
    if (p.positionX) { p.positionX.value = px; p.positionY.value = y; p.positionZ.value = pz; }
    else p.setPosition(px, y, pz);
    spawned++;
    let n = 0; for (const t of slots) if (t.busy) n++;
    if (n > peakVoices) peakVoices = n;
    return s;
  }
  function vOsc(s, type, f, t0, t1) {
    const o = mk('createOscillator'); o.type = type; o.frequency.setValueAtTime(f, t0);
    o.start(t0); o.stop(t1); s.srcs.push(o); s.nodes.push(o); return o;
  }
  function vNoise(s, t0, t1) {
    const o = mk('createBufferSource'); o.buffer = noiseBuf; o.loop = true;
    o.start(t0, Math.random() * 2); o.stop(t1); s.srcs.push(o); s.nodes.push(o); return o;
  }
  function vFilt(s, type, f, q) { const b = filt(type, f, q); s.nodes.push(b); return b; }
  function vGain(s, v) { const g = gain(v); s.nodes.push(g); return g; }
  function hrtf() {
    if (ctx.lowfx) return false;
    const p = ctx.addons && ctx.addons.find((a) => a.id === 'perf');
    return !!(p && p.quality === 'high');
  }

  // horn chorus: 1..3 beeps of a random pitch family (scooter / car / truck)
  function sHorn() {
    const fam = rnd(), f = fam < 0.65 ? range(520, 820) : fam < 0.92 ? range(330, 470) : range(190, 250);
    const n = 1 + Math.floor(rnd() * 3), bd = fam < 0.65 ? range(0.07, 0.14) : range(0.14, 0.4);
    const dur = n * (bd + 0.08);
    const s = voice('horn', 1, dur, rnd() * TAU, range(18, 90), 1.2, 10); if (!s) return;
    const t = ac.currentTime + 0.02, g = s.env.gain, v = range(0.25, 0.6);
    const lp = vFilt(s, 'lowpass', f * 3, 0.8); lp.connect(s.env);
    vOsc(s, 'square', f, t, t + dur).connect(lp);
    if (fam >= 0.65) vOsc(s, 'square', f * 1.26, t, t + dur).connect(lp);
    g.setValueAtTime(0, t);
    for (let i = 0; i < n; i++) {
      const a = t + i * (bd + 0.08);
      g.setValueAtTime(0, a); g.linearRampToValueAtTime(v, a + 0.01);
      g.setValueAtTime(v, a + bd); g.linearRampToValueAtTime(0, a + bd + 0.02);
    }
  }
  // formant "speech": a sung, tonal phrase through two vowel band-passes
  function speak(s, t, syl, f0, dst, rate) {
    const src = vOsc(s, 'sawtooth', f0, t, t + syl * rate + 0.2);
    const f1 = vFilt(s, 'bandpass', 600, 7), f2 = vFilt(s, 'bandpass', 1300, 9);
    src.connect(f1); src.connect(f2); f1.connect(dst); f2.connect(dst);
    const g = dst.gain;
    g.setValueAtTime(0, t);
    for (let i = 0; i < syl; i++) {
      const a = t + i * rate, vw = VOWELS[Math.floor(rnd() * VOWELS.length)];
      const tone = rnd();     // Vietnamese-ish tones: level, rising, falling, dipping
      const p0 = f0 * (tone < 0.3 ? 1 : tone < 0.55 ? 0.92 : tone < 0.8 ? 1.15 : 1.02);
      const p1 = f0 * (tone < 0.3 ? 1 : tone < 0.55 ? 1.25 : tone < 0.8 ? 0.85 : 0.88);
      src.frequency.setValueAtTime(p0, a); src.frequency.linearRampToValueAtTime(p1, a + rate * 0.85);
      f1.frequency.setValueAtTime(vw[0], a); f2.frequency.setValueAtTime(vw[1], a);
      const last = i === syl - 1, hold = last ? rate * 1.8 : rate * 0.7;
      g.linearRampToValueAtTime(3.2, a + 0.03); g.setValueAtTime(3.2, a + hold);
      g.linearRampToValueAtTime(last ? 0 : 0.4, a + hold + 0.05);
    }
    return t + syl * rate + rate * 1.2;
  }
  function sVendor() {
    const syl = 3 + Math.floor(rnd() * 4), rate = range(0.2, 0.3);
    const s = voice('vendor', 1, syl * rate + 0.7, rnd() * TAU, range(8, 35), 1.5, 6); if (!s) return;
    const g = vGain(s, 0); g.connect(s.env);
    s.env.gain.value = 0.11;
    speak(s, ac.currentTime + 0.03, syl, range(210, 300), g, rate);
  }
  function sAnnounce() {
    const s = voice('announce', 3, 7, rnd() * TAU, range(60, 120), 9, 40); if (!s) return;
    const t = ac.currentTime + 0.05;
    s.env.gain.value = 0.25;
    // speaker horn: band-limited, slightly driven
    const bp = vFilt(s, 'bandpass', 1500, 0.9); bp.connect(s.env);
    const ch = vGain(s, 0); ch.connect(bp);
    const notes = [784, 659, 523];
    for (let i = 0; i < 3; i++) {
      const a = t + i * 0.45;
      vOsc(s, 'triangle', notes[i], a, a + 0.9).connect(ch);
      ch.gain.setValueAtTime(0.9, a); ch.gain.exponentialRampToValueAtTime(0.02, a + 0.42);
    }
    ch.gain.linearRampToValueAtTime(0, t + 1.5);
    const sp = vGain(s, 0); sp.connect(bp);
    speak(s, t + 1.6, 10, range(130, 160), sp, 0.2);
  }
  function sClink() {
    const s = voice('clink', 0, 0.6, rnd() * TAU, range(3, 15), 1, 3); if (!s) return;
    const t = ac.currentTime + 0.01, n = 1 + Math.floor(rnd() * 2);
    s.env.gain.value = 1;
    for (let k = 0; k < n; k++) {
      const a = t + k * range(0.08, 0.2), g = vGain(s, 0); g.connect(s.env);
      const base = range(1800, 2600);
      vOsc(s, 'sine', base, a, a + 0.45).connect(g);
      vOsc(s, 'sine', base * 2.76, a, a + 0.45).connect(g);
      g.gain.setValueAtTime(0.12, a); g.gain.exponentialRampToValueAtTime(0.001, a + 0.4);
    }
  }
  function sBird() {
    const s = voice('bird', 0, 1.6, rnd() * TAU, range(10, 45), range(5, 12), 6); if (!s) return;
    const t = ac.currentTime + 0.02, kind = rnd(), n = 3 + Math.floor(rnd() * 6);
    const o = vOsc(s, 'sine', 3000, t, t + 1.6), g = s.env.gain, hi = range(2800, 4600);
    o.connect(s.env); g.setValueAtTime(0, t);
    for (let i = 0; i < n; i++) {
      const a = t + i * (kind < 0.5 ? 0.075 : 0.16), d = kind < 0.5 ? 0.05 : 0.11;
      o.frequency.setValueAtTime(kind < 0.5 ? hi : hi * 0.7, a);
      o.frequency.exponentialRampToValueAtTime(kind < 0.5 ? hi * 0.8 : hi * 1.25, a + d);
      g.setValueAtTime(0, a); g.linearRampToValueAtTime(0.09, a + 0.01); g.linearRampToValueAtTime(0, a + d);
    }
  }
  function sFrog() {
    // toward the nearest water edge when known
    const dx = env.waterX - env.wx, dz = env.waterZ - env.wz, d = Math.hypot(dx, dz);
    const ang = d > 1 ? Math.atan2(dz, dx) + range(-0.7, 0.7) : rnd() * TAU;
    const s = voice('frog', 0, 1.4, ang, Math.max(6, Math.min(70, d + range(-5, 15))), 0.3, 6); if (!s) return;
    const t = ac.currentTime + 0.02, f = range(140, 260), bp = vFilt(s, 'bandpass', f * 2.6, 3);
    vOsc(s, 'sawtooth', f, t, t + 1.4).connect(bp); bp.connect(s.env);
    const g = s.env.gain, reps = 1 + Math.floor(rnd() * 3), pul = 6 + Math.floor(rnd() * 5);
    g.setValueAtTime(0, t);
    for (let r = 0; r < reps; r++) for (let i = 0; i < pul; i++) {
      const a = t + r * 0.42 + i * 0.03;
      g.setValueAtTime(0.35, a); g.setValueAtTime(0, a + 0.018);
    }
  }
  function sDrip() {
    const s = voice('drip', 0, 0.2, rnd() * TAU, range(2, 10), range(2.5, 4), 2); if (!s) return;
    const t = ac.currentTime + 0.01, f = range(1800, 4200);
    const o = vOsc(s, 'sine', f, t, t + 0.18); o.connect(s.env);
    o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.12);
    s.env.gain.setValueAtTime(0.1, t); s.env.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  }
  function sThunder() {
    const dist = range(700, 2400), delay = dist / 343 * 0.25;   // compressed delay so it lands in-shower
    const len = range(4, 7);
    const s = voice('thunder', 2, delay + len, rnd() * TAU, dist, 200, dist * 0.9); if (!s) return;
    const t = ac.currentTime + delay, lp = vFilt(s, 'lowpass', 900, 0.7);
    vNoise(s, t, t + len).connect(lp); lp.connect(s.env);
    lp.frequency.setValueAtTime(dist < 1200 ? 1400 : 700, t); lp.frequency.exponentialRampToValueAtTime(120, t + len * 0.6);
    const g = s.env.gain;
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(0.9, t + 0.25);
    g.linearRampToValueAtTime(0.4, t + 1); g.linearRampToValueAtTime(0.8, t + 1.6);
    g.exponentialRampToValueAtTime(0.001, t + len);
  }
  // PK15: temple / pagoda bell — bronze strike: inharmonic partials with long decay +
  // short bandpassed noise transient, 1-3 strikes per session, placed AT the nearest
  // real place_of_worship (distance falloff handled by the existing PannerNode pool).
  function sBell() {
    const dx = env.templeX - env.wx, dz = env.templeZ - env.wz, dist = Math.hypot(dx, dz);
    if (dist > 220) return;                              // beyond audibility gate
    const big = dist < 110 || rnd() < 0.4;               // pagoda bell vs small shrine bell
    const f0 = big ? range(96, 150) : range(220, 330);
    const n = 1 + Math.floor(rnd() * 3);
    const decay = big ? range(5.5, 8) : range(2.8, 4.5);
    const dur = (n - 1) * 2.2 + decay * 0.9;
    const s = voice('bell', 1, dur, Math.atan2(dz, dx), dist, big ? 7 : 4, big ? 16 : 10); if (!s) return;
    const t0 = ac.currentTime + 0.02;
    s.env.gain.value = 1;                                // slot reuse leaves gain 0 — set it
    const parts = big ? [[1, .5], [2, .25], [2.4, .18], [3, .12], [4.2, .07], [5.4, .04]]
                      : [[1, .4], [2.7, .18], [4.1, .09]];
    for (let k = 0; k < n; k++) {
      const t = t0 + k * range(1.7, 2.2);
      for (const [m, a] of parts) {
        const dec = decay / (0.5 + m * 0.45);
        const pg = vGain(s, 0);
        vOsc(s, 'sine', f0 * m, t, t + dec + 0.05).connect(pg);
        pg.connect(s.env);
        pg.gain.setValueAtTime(a, t);
        pg.gain.exponentialRampToValueAtTime(0.0004, t + dec);
      }
      const ng = vGain(s, 0);                            // strike transient
      chain(vNoise(s, t, t + 0.04), vFilt(s, 'bandpass', f0 * 8, 1.1), ng, s.env);
      ng.gain.setValueAtTime(0.5, t);
      ng.gain.exponentialRampToValueAtTime(0.0004, t + 0.04);
    }
    bells++;
  }

  // ---------------- environment analysis ----------------
  const foodPts = [];
  function collectFood() {
    foodPts.length = 0;
    const add = (a) => { if (a) for (const p of a) if (p && typeof p.x === 'number') foodPts.push(p); };
    add(ctx.traffic && ctx.traffic.vendors);
    const P = ctx.city && ctx.city.pois;
    if (P) { add(P.marketSpots); add(P.stoolSpots); add(P.trainCafes); }
  }
  // PK15: bell sources = real OSM places_of_worship from nav data (lazy, built once);
  // FALLBACK_BELLS only if the map carries no pois at all.
  let bellSrc = null;
  function worship() {
    if (bellSrc) return bellSrc;
    const all = (ctx.city && ctx.city.poisAll) || [], out = [];
    for (const p of all) {
      if (p && p.kind === 'place_of_worship' && Number.isFinite(p.x) && Number.isFinite(p.z)) out.push(p);
    }
    bellSrc = out.length ? out : FALLBACK_BELLS;
    return bellSrc;
  }
  // distance outside an ellipse (0 inside) + nearest shore point into env.waterX/Z
  let bestW = 1e9;
  function ellipse(x, z, cx, cz, rx, rz) {
    const dx = x - cx, dz = z - cz, k = Math.hypot(dx / rx, dz / rz) || 1e-6;
    const r = Math.hypot(dx, dz), d = k > 1 ? r * (1 - 1 / k) : 0;
    if (d < bestW) { bestW = d; env.waterX = cx + dx / k; env.waterZ = cz + dz / k; }
    return d;
  }
  function rect(x, z, R, soft) {
    const s = Math.min(x - R.x0, R.x1 - x, z - R.z0, R.z1 - z);
    return clamp01((s + soft) / (2 * soft));
  }
  function analyse() {
    const ps = ctx.player && ctx.player.state;
    const cam = ctx.camera;
    const x = ps ? ps.x : cam.position.x, z = ps ? ps.z : cam.position.z, y = ps ? (ps.y || 0) : 0;
    env.wx = x; env.wz = z;
    const st = ctx.state || {};
    env.hour = (6 + (st.dayT || 0) * 24) % 24;
    const P = (ctx.city && ctx.city.pois) || {};
    // V9FIX: anchor the OQ zone to the city's own oqCenter — the hard-coded hand-city
    // rect left env.oq≡0 across the whole OSM Old Quarter (pho_co lives at -376,-392).
    // Hand-city oqCenter (599,-339) reproduces the old rect exactly (±279).
    const oc = (P.oqCenter && Number.isFinite(P.oqCenter.x) && Number.isFinite(P.oqCenter.z)) ? P.oqCenter : { x: 599, z: -339 };
    env.oq = rect(x, z, { x0: oc.x - 279, x1: oc.x + 279, z0: oc.z - 279, z1: oc.z + 279 }, 30);
    env.modern = rect(x, z, { x0: 380, x1: 980, z0: 420, z1: 980 }, 40);
    // water: Hoan Kiem, West Lake, Red River band
    bestW = 1e9;
    ellipse(x, z, 0, 0, 250, 210);
    const tl = P.tayLake || { x: -560, z: -620, rx: 400, rz: 330 };
    ellipse(x, z, tl.x, tl.z, tl.rx, tl.rz);
    const dr = x < 980 ? 980 - x : x > 1320 ? x - 1320 : 0;
    if (dr < bestW) { bestW = dr; env.waterX = x < 980 ? 980 : x > 1320 ? 1320 : x; env.waterZ = z; }
    env.water = clamp01(1 - bestW / 140);
    const bd = P.baDinh || { x: -620, z: 120 };
    const park = clamp01(1 - (Math.hypot(x - bd.x, z - bd.z) - 130) / 120);
    env.green = Math.max(0.25, env.water * 0.9, park, env.oq * 0.35);
    // busiest road nearby
    env.road = 0;
    const R = ctx.city && ctx.city.roads;
    if (R && R.nearest) {
      const n = R.nearest(x, z), e = n && n.edge;
      if (e) {
        const a = R.nodes[e.a], b = R.nodes[e.b];
        const px = a.x + (b.x - a.x) * n.t, pz = a.z + (b.z - a.z) * n.t;
        const d = Math.hypot(px - x, pz - z);
        env.road = clamp01(1 - d / 70) * clamp01(((e.w || 5) - 1.5) / 5);
      }
    }
    // food stalls
    if (!foodPts.length) collectFood();
    let fd = 1e9;
    for (let i = 0; i < foodPts.length; i++) {
      const p = foodPts[i], d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
      if (d < fd) fd = d;
    }
    env.food = clamp01(1 - Math.sqrt(fd) / 45);
    // PK15: nearest place_of_worship -> bell audibility (160 m) + strike direction
    const ws = worship();
    let td = 1e9, tw = null;
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i], dx = w.x - x, dz = w.z - z, d2 = dx * dx + dz * dz;
      if (d2 < td) { td = d2; tw = w; }
    }
    env.temple = tw ? clamp01(1 - Math.sqrt(td) / 160) : 0;
    if (tw) { env.templeX = tw.x; env.templeZ = tw.z; }
    env.rain = ctx.weather ? clamp01(ctx.weather.intensity || 0) : 0;
    // under the Long Bien deck (y 9) while at ground level -> occluded
    const lb = P.longBien;
    env.under = lb && x > lb.x0 && x < lb.x1 && Math.abs(z - lb.z) < 9 && y < 4 ? 1 : 0;
  }

  function computeMix() {
    const h = env.hour, rain = env.rain, oq = env.oq;
    const tr = curve(TRAFFIC_H, h), life = curve(LIFE_H, h), meal = curve(MEAL_H, h);
    const night = curve(NIGHT_H, h), dry = 1 - rain;
    mix.traffic = tr * (0.3 + 0.7 * Math.max(env.road, oq * 0.6, env.modern * 0.7)) * (1 - 0.25 * env.water) * (1 - 0.15 * rain);
    mix.chatter = Math.max(oq * life, env.food * 0.7 * life) * (1 - 0.6 * rain);
    mix.sizzle = env.food * meal * (1 - 0.5 * rain);
    mix.wind = clamp01(0.12 + 0.45 * env.water + 0.4 * rain + 0.2 * (1 - oq) * (1 - env.modern));
    mix.rain = rain;
    mix.tin = rain * Math.max(oq, env.modern * 0.5, env.food * 0.8);
    mix.cicada = curve(CICADA_H, h) * dry * (0.3 + 0.7 * env.green) * (1 - 0.5 * env.modern);
    mix.cricket = night * (0.3 + 0.7 * env.green) * (1 - 0.6 * rain) * (1 - 0.5 * oq);
    // event rates (per second)
    mix.horn = tr * (0.15 + 1.4 * Math.max(env.road, oq * 0.8, env.modern * 0.6)) * (1 - 0.3 * env.water);
    mix.vendor = oq * life * 0.12 * (1 - 0.7 * rain) + env.food * life * 0.05 * dry;
    mix.clink = env.food * meal * 0.6;
    mix.bird = curve(BIRD_H, h) * env.green * 1.4 * (1 - 0.8 * rain);
    mix.frog = night * env.water * (0.5 + rain) * 0.6;
    mix.drip = mix.tin * 3;
    mix.thunder = rain > 0.5 ? (rain - 0.5) * 0.12 : 0;
    mix.bell = env.temple * curve(BELL_H, h) * 0.04 * (1 - 0.5 * rain);   // PK15
    // reverb + occlusion
    mix.wet = clamp01(0.06 + 0.4 * oq + 0.18 * env.modern - 0.04 * env.water);
    mix.lp = env.under ? 900 : rain > 0.4 ? 9000 : 20000;
    const st = ctx.state || {};
    const muted = (ctx.audio && ctx.audio.muted) || st.muted;
    mix.out = !st.started || muted ? 0 : vol * (st.paused ? 0.15 : 1);
  }

  function applyMix() {
    const t = ac.currentTime;
    // V9FIX: setTargetAtTime throws TypeError on non-finite input — guard every param
    for (const k in beds) {
      const v = mix[k] * BED_MAX[k];
      beds[k].gain.setTargetAtTime(Number.isFinite(v) ? v : 0, t, 0.8);
    }
    sendBus.gain.setTargetAtTime(Number.isFinite(mix.wet) ? mix.wet : 0.06, t, 0.5);
    occl.frequency.setTargetAtTime(Number.isFinite(mix.lp) ? mix.lp : 20000, t, 0.3);
    out.gain.setTargetAtTime(Number.isFinite(mix.out) ? mix.out : 0, t, mix.out === 0 ? 0.03 : 0.4);
  }

  function events(dt) {
    if (mix.out === 0) return;
    if (rnd() < mix.horn * dt) sHorn();
    if (rnd() < mix.vendor * dt) sVendor();
    if (rnd() < mix.clink * dt) sClink();
    if (rnd() < mix.bird * dt) sBird();
    if (rnd() < mix.frog * dt) sFrog();
    if (rnd() < mix.drip * dt) sDrip();
    if (rnd() < mix.thunder * dt) sThunder();
    if (rnd() < mix.bell * dt) sBell();
    // morning loudspeaker (once per game day, 6:00-7:00, in town)
    if (env.hour < 6 || env.hour >= 8) announced = false;
    else if (!announced && env.hour < 7 && Math.max(env.oq, env.food) > 0.3) { announced = true; sAnnounce(); }
  }

  // ---------------- listener ----------------
  function listener() {
    const L = ac.listener, cam = ctx.camera; if (!cam) return;
    const e = cam.matrixWorld.elements, p = cam.position;
    if (L.positionX) {
      L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z;
      L.forwardX.value = -e[8]; L.forwardY.value = -e[9]; L.forwardZ.value = -e[10];
      L.upX.value = e[4]; L.upY.value = e[5]; L.upZ.value = e[6];
    } else {
      L.setPosition(p.x, p.y, p.z);
      L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
    }
  }

  function tick(dt) {
    analyse(); computeMix(); applyMix(); events(dt);
  }
  function reap() {
    for (let i = 0; i < slots.length; i++) if (slots[i].busy && simT >= slots[i].end) release(slots[i]);
  }

  const MIX_DT = 0.2;
  const hooks = {
    id: 'ambience',
    help: [
      ['Âm thanh phố: tự động theo vị trí, giờ và mưa', 'City soundscape follows place, hour and rain'],
      ['N: tắt/bật tiếng (cả âm thanh phố)', 'N: mute / unmute (includes the soundscape)'],
      ['Chuông đền/chùa vang theo khoảng cách (nguồn OSM thật)', 'Temple and pagoda bells ring with distance (real OSM sources)'],
    ],
    start() {
      init();
      resume();
      if (ok && !hooks._gesture) {
        hooks._gesture = true;
        const r = () => resume();
        window.addEventListener('pointerdown', r, { passive: true });
        window.addEventListener('keydown', r);
      }
    },
    key() { if (ac) resume(); return false; },
    update(h) {
      if (!ok) return;
      simT += h;
      reap();
      mixAcc += h;
      if (mixAcc >= MIX_DT) { tick(mixAcc); mixAcc = 0; }
    },
    frame() {
      if (!ok) return;
      listener();
      // keep fading to silence while paused (update() does not run then)
      if (ctx.state && (ctx.state.paused || !ctx.state.started)) { computeMix(); out.gain.setTargetAtTime(mix.out, ac.currentTime, 0.05); }
    },
    // settings hook: 0..1, persisted
    setVolume(v) {
      vol = clamp01(+v || 0);
      try { localStorage.setItem(SAVE_KEY, JSON.stringify({ vol })); } catch { /* private mode */ }
      if (ok) { computeMix(); applyMix(); }
    },
    get volume() { return vol; },
    stats() {
      let v = 0; for (const s of slots) if (s.busy) v++;
      const g = {};
      for (const k in beds) g[k] = beds[k].gain.value;
      return { ok, state: ac && ac.state, cap, voices: v, peakVoices, nodes, spawned, dropped, bells,
        env: { ...env }, mix: { ...mix }, gains: g, out: out ? out.gain.value : 0,
        wet: sendBus ? sendBus.gain.value : 0, lp: occl ? occl.frequency.value : 0 };
    },
  };
  return hooks;
}
