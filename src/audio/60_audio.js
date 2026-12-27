// 60_audio.js — 100% Web Audio, no files. createAudio() -> audio.
// All nodes are created lazily inside start() (first user gesture) — no
// top-level side effects, nothing touches AudioContext at import time.

export function createAudio() {
  let ac = null;
  let master = null, sfxBus = null, musicBus = null, ambBus = null;
  let started = false;
  let _muted = false;
  let noiseBuf = null;

  const ENGINE_P = {
    scooter: { f0: 62, sub: 0.5, nf: 900, wave: 'sawtooth', q: 1.1, v: 16 },
    motor:   { f0: 88, sub: 0.5, nf: 1100, wave: 'sawtooth', q: 1.2, v: 22 },
    car:     { f0: 46, sub: 0.5, nf: 620, wave: 'sawtooth', q: 0.9, v: 19 },
    cyclo:   { f0: 36, sub: 0.5, nf: 420, wave: 'square', q: 0.8, v: 6.5 },
    bus:     { f0: 40, sub: 0.5, nf: 500, wave: 'sawtooth', q: 0.9, v: 11 },
  };
  let eng = null;        // engine node bundle
  let engType = null;
  let amb = null;        // ambience bundle
  let honkTimer = null;
  let mus = null;        // music sequencer state

  const now = () => ac.currentTime;
  function mkGain(v, dest) {
    const g = ac.createGain();
    g.gain.value = v;
    g.connect(dest || sfxBus);
    return g;
  }
  function noise(seconds) {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(ac.sampleRate * (seconds || 2));
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }
  function noiseSrc(loop) {
    const s = ac.createBufferSource();
    s.buffer = noise(2);
    s.loop = !!loop;
    return s;
  }
  function duck(depth, hold) {
    if (!musicBus) return;
    const t = now();
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setTargetAtTime(depth, t, 0.03);
    musicBus.gain.setTargetAtTime(0.5, t + hold, 0.25);
  }

  function start() {
    if (started) {
      if (ac && ac.state === 'suspended') ac.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = _muted ? 0 : 0.9 * vol.master;
    master.connect(ac.destination);
    sfxBus = mkGain(1.0 * vol.sfx, master);
    musicBus = mkGain(0.5 * vol.music, master);
    ambBus = mkGain(0.85 * vol.sfx, master);
    started = true;
    if (ac.state === 'suspended') ac.resume();
    if (wantMusic) music(true);
  }

  // ---- engine ----
  function engine(type, speed, throttle) {
    if (!started) return;
    const P = ENGINE_P[type] || ENGINE_P.scooter;
    if (!eng) {
      const g = mkGain(0.0);
      const osc = ac.createOscillator();
      osc.type = P.wave;
      const oscG = mkGain(0.5, g);
      const sub = ac.createOscillator();
      sub.type = 'sine';
      const subG = mkGain(0.6, g);
      const nz = noiseSrc(true);
      const nf = ac.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = P.nf;
      nf.Q.value = P.q;
      const nzG = mkGain(0.16, g);
      osc.connect(oscG); sub.connect(subG); nz.connect(nf); nf.connect(nzG);
      osc.start(); sub.start(); nz.start();
      eng = { off: false, at: undefined, g, osc, oscG, sub, subG, nz, nf, nzG };
    }
    if (type !== engType) {
      engType = type; eng.off = false; eng.at = undefined;
      eng.osc.type = P.wave;
      eng.nf.frequency.setTargetAtTime(P.nf, now(), 0.1);
      eng.nf.Q.setTargetAtTime(P.q, now(), 0.1);
    }
    // called every physics step; the ramps below last 50-80 ms, so 25 updates a
    // second sound the same and spare the audio thread hundreds of events
    const t = now();
    if (eng.at !== undefined && t - eng.at < 0.04 && t >= eng.at) return;
    eng.at = t;
    const sp = clamp01(Math.abs(speed) / P.v);
    const th = clamp01(throttle || 0);
    const f = P.f0 * (1 + sp * 2.4) + th * 10 + Math.sin(t * 31) * 1.2;
    eng.osc.frequency.setTargetAtTime(f, t, 0.05);
    eng.sub.frequency.setTargetAtTime(f * P.sub, t, 0.05);
    eng.nf.frequency.setTargetAtTime(P.nf * (1 + sp * 1.6), t, 0.08);
    const vol = 0.05 + sp * 0.16 + th * 0.07;
    eng.g.gain.setTargetAtTime(vol, t, 0.07);
    eng.nzG.gain.setTargetAtTime(0.05 + sp * 0.2, t, 0.08);
  }
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function stopEngine() {
    if (!eng || eng.off) return;
    eng.off = true; eng.at = undefined;
    eng.g.gain.setTargetAtTime(0, now(), 0.12);
    engType = null;
  }

  // ---- horns ----
  const HORNS = {
    scooter: { f1: 760, f2: 600, dur: 0.085, gap: 0.02, n: 2, wave: 'square', vol: 0.16 },
    car:     { f1: 430, f2: 340, dur: 0.16, gap: 0.05, n: 2, wave: 'square', vol: 0.2 },
    bus:     { f1: 215, f2: 172, dur: 0.42, gap: 0.08, n: 1, wave: 'sawtooth', vol: 0.24 },
  };
  function horn(kind, volMul) {
    if (!started) return;
    const H = HORNS[kind] || HORNS.scooter;
    const vm = (volMul != null ? volMul : 1) * H.vol;
    duck(0.22, H.dur * H.n + 0.15);
    let t = now() + 0.01;
    for (let i = 0; i < H.n; i++) {
      beep(t, H.f1, H.dur, vm, H.wave);
      beep(t + H.dur + H.gap, H.f2, H.dur, vm * 0.9, H.wave);
      t += (H.dur + H.gap) * 2 + 0.06;
    }
  }
  function beep(t, freq, dur, vol, wave) {
    const o = ac.createOscillator();
    o.type = wave || 'square';
    o.frequency.value = freq;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq * 3.2;
    const g = mkGain(0);
    o.connect(f); f.connect(g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  // player horn (batch 2026-12-09): one-shot two-tone scooter beep, honk() for
  // the player's own vehicle (traffic honks back via honkCb in 25_traffic).
  function honk() {
    if (!started || !ac || _muted) return;
    const t = now() + 0.01;
    const dur = 0.35;
    const g = mkGain(0);            // -> sfxBus, same as beep()
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1400;
    f.connect(g);
    for (const fr of [311, 392]) {  // two-tone scooter horn
      const o = ac.createOscillator();
      o.type = 'square';
      o.frequency.value = fr;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.03);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.012);        // fast attack
    g.gain.setValueAtTime(0.12, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);    // exponential decay
  }

  // ---- train bell: metallic strike pattern ----
  function bell() {
    if (!started) return;
    duck(0.25, 1.3);
    const t0 = now() + 0.02;
    for (let i = 0; i < 3; i++) strike(t0 + i * 0.3);
    strike(t0 + 1.35, 0.7);
  }
  function strike(t, volMul) {
    const vm = 0.2 * (volMul || 1);
    const parts = [1, 2.76, 5.43, 8.9];
    const f0 = 1180;
    for (let i = 0; i < parts.length; i++) {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = f0 * parts[i] * (1 + (Math.random() - 0.5) * 0.01);
      const g = mkGain(0);
      o.connect(g);
      const dec = 0.5 / (1 + i * 0.9);
      g.gain.setValueAtTime(vm / (1 + i * 1.6), t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dec);
      o.start(t);
      o.stop(t + dec + 0.05);
    }
    // click transient
    const nz = noiseSrc(false);
    const hf = ac.createBiquadFilter();
    hf.type = 'highpass';
    hf.frequency.value = 2600;
    const ng = mkGain(0);
    nz.connect(hf); hf.connect(ng);
    ng.gain.setValueAtTime(vm * 0.5, t);
    ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.03);
    nz.start(t);
    nz.stop(t + 0.06);
  }

  // ---- ambience: looped filtered noise (traffic/crowd) + sparse honk bed ----
  function ambience(level) {
    if (!started) return;
    if (!amb) {
      const nz = noiseSrc(true);
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 130;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 560;
      const g = mkGain(0.0, ambBus);
      nz.connect(hp); hp.connect(lp); lp.connect(g);
      nz.start();
      // crowd murmur band with a slow tremolo
      const nz2 = noiseSrc(true);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.6;
      const g2 = mkGain(0.0, ambBus);
      const lfo = ac.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.13;
      const lfoG = mkGain(0.012, g2.gain);
      lfo.connect(lfoG);
      lfo.start();
      nz2.connect(bp); bp.connect(g2);
      nz2.start();
      amb = { g, g2, level: 0 };
      honkLoop();
    }
    amb.level = clamp01(level || 0);
    const t = now();
    amb.g.gain.setTargetAtTime(0.012 + amb.level * 0.085, t, 0.5);
    amb.g2.gain.setTargetAtTime(0.004 + amb.level * 0.022, t, 0.7);
  }
  function honkLoop() {
    if (honkTimer) clearTimeout(honkTimer);
    const loop = () => {
      if (!started || !ac) return;
      honkTimer = setTimeout(loop, 2400 + Math.random() * 6200);
      if (!amb) return;
      const act = 0.2 + amb.level * 0.65;
      if (Math.random() > act) return;
      distantHonk();
    };
    loop();
  }
  function distantHonk() {
    const kinds = ['scooter', 'scooter', 'car', 'bus'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const H = HORNS[kind];
    const t = now() + 0.02;
    const vol = 0.02 + Math.random() * 0.035;
    const o = ac.createOscillator();
    o.type = H.wave;
    o.frequency.value = H.f1 * (0.94 + Math.random() * 0.12);
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 850;
    const g = mkGain(0);
    let out = g;
    if (ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = Math.random() * 1.6 - 0.8;
      g.connect(p);
      out = p;
    }
    out.connect(ambBus);
    o.connect(f); f.connect(g);
    const dur = H.dur * (H.n + 1) + 0.1;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // ---- original soundtrack: 112 bpm step sequencer, Am pentatonic ----
  const BPM = 112;
  const STEP = 60 / BPM / 4;                 // 16th note ≈ 0.134 s
  const NOTE = {
    F2: 87.31, G2: 98.0, A2: 110.0, C3: 130.81,
    A3: 220.0, C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0,
    A4: 440.0, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0,
  };
  const BASSROOT = [110.0, 110.0, 87.31, 98.0];  // Am Am F G
  const MEL = (
    'A4 . C5 . E5 . D5 C5 D5 . E5 . G5 - . . ' +
    'A5 . G5 . E5 D5 E5 . C5 . D5 - . . . . ' +
    'E5 . G5 . A5 . G5 E5 D5 . C5 . D5 . . ' +
    'C5 . A4 . C5 D5 E5 - . . D5 . . . . .'
  ).split(' ');
  let wantMusic = false;

  function music(on) {
    wantMusic = !!on;
    if (!started) return;
    if (on && !mus) {
      mus = { step: 0, nextT: now() + 0.08, timer: setInterval(seqTick, 28) };
    } else if (!on && mus) {
      clearInterval(mus.timer);
      mus = null;
    }
  }
  function seqTick() {
    if (!mus || !ac) return;
    while (mus.nextT < now() + 0.14) {
      scheduleStep(mus.step, mus.nextT);
      mus.nextT += STEP;
      mus.step = (mus.step + 1) % 64;
    }
  }
  function scheduleStep(s, t) {
    const bar = (s >> 4) & 3;
    const st = s & 15;
    if (st % 4 === 0) kick(t, 0.5);
    if (st === 14 && (bar & 1)) kick(t, 0.32);
    hat(t, st % 4 === 2 ? 0.075 : 0.035);
    if (st === 0 || st === 3 || st === 6 || st === 10 || st === 12) {
      bassNote(t, BASSROOT[bar] * (st === 10 ? 1.498 : 1));
    }
    const tok = MEL[s];
    if (tok && tok !== '.' && tok !== '-') {
      const f = NOTE[tok];
      if (f) {
        if (st === 0) mel(t - STEP * 0.5, f * 1.5, 0.05, 0.06); // grace note
        mel(t, f, 0.24, 0.12);
      }
    }
  }
  function kick(t, vol) {
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(145, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.1);
    const g = mkGain(0, musicBus);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.2);
  }
  function hat(t, vol) {
    const nz = noiseSrc(false);
    const hf = ac.createBiquadFilter();
    hf.type = 'highpass';
    hf.frequency.value = 7600;
    const g = mkGain(0, musicBus);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.04);
    nz.connect(hf); hf.connect(g);
    nz.start(t);
    nz.stop(t + 0.06);
  }
  function bassNote(t, f) {
    const o = ac.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const g = mkGain(0, musicBus);
    g.gain.setValueAtTime(0.17, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    o.connect(lp); lp.connect(g);
    o.start(t);
    o.stop(t + 0.22);
  }
  function mel(t, f, dur, vol) {
    if (t < now()) t = now();
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const o2 = ac.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = f * 1.005; // slight detune shimmer
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    const g = mkGain(0, musicBus);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.setValueAtTime(vol, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(lp); o2.connect(lp); lp.connect(g);
    o.start(t); o2.start(t);
    o.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
  }

  // ---- impact / crash (procedural; IMPACT SOUNDS ONLY per gate-1 scope) ----
  // kind: 'wall'|'prop'|'vehicle'|'ped'. speed (m/s) drives loudness + body.
  let lastImpactT = -1;
  function impact(kind, speed) {
    if (!started) return;
    const t = now();
    if (t - lastImpactT < 0.05) return;     // de-spam (a slide can hit twice/frame)
    lastImpactT = t;
    const sp = clamp01((speed || 0) / 22);
    const vol = 0.12 + sp * 0.5;
    const hard = kind === 'vehicle' || kind === 'wall';
    // low thump body
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(hard ? 150 : 110, t);
    o.frequency.exponentialRampToValueAtTime(hard ? 48 : 40, t + 0.16);
    const g = mkGain(0);
    o.connect(g);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + (hard ? 0.26 : 0.18));
    o.start(t); o.stop(t + 0.3);
    // noise burst (crunch / scrape)
    const nz = noiseSrc(false);
    const bp = ac.createBiquadFilter();
    bp.type = kind === 'prop' ? 'bandpass' : 'lowpass';
    bp.frequency.value = kind === 'ped' ? 700 : (hard ? 1400 : 900);
    bp.Q.value = kind === 'prop' ? 1.2 : 0.7;
    const ng = mkGain(0);
    nz.connect(bp); bp.connect(ng);
    ng.gain.setValueAtTime(vol * (hard ? 0.8 : 0.5), t);
    ng.gain.exponentialRampToValueAtTime(0.0008, t + (hard ? 0.2 : 0.13));
    nz.start(t); nz.stop(t + 0.24);
    if (hard && sp > 0.25) strike(t + 0.01, 0.5 + sp * 0.7);   // metallic clang
    if (kind === 'ped') beep(t + 0.02, 620, 0.12, vol * 0.5, 'triangle'); // cry
    duck(0.3, 0.3);
  }

  function setMuted(m) {
    _muted = !!m;
    applyVolumes();
  }
  // player volume settings (addons/settings.js): 0..1 per bus, multiplied
  // onto the stock bus levels; ambience follows the SFX slider
  const vol = { master: 1, music: 1, sfx: 1 };
  function applyVolumes() {
    if (!ac || !master) return;
    const t = now();
    master.gain.setTargetAtTime(_muted ? 0 : 0.9 * vol.master, t, 0.03);
    sfxBus.gain.setTargetAtTime(1.0 * vol.sfx, t, 0.03);
    ambBus.gain.setTargetAtTime(0.85 * vol.sfx, t, 0.03);
    musicBus.gain.setTargetAtTime(0.5 * vol.music, t, 0.03);
  }
  function setVolume(bus, v) {
    if (!(bus in vol)) return;
    vol[bus] = clamp01(+v || 0);
    applyVolumes();
  }

  // GOPY E (#58): arrest siren — two-tone square-wave wail in alternating
  // pairs (720/520 Hz), ducking the mix so it cuts through. volMul lets the
  // caller sit it under a busier mix; muted audio stays silent.
  function siren(volMul) {
    if (!ac || _muted) return;
    const vm = volMul == null ? 1 : volMul;
    const t0 = ac.currentTime + 0.01;
    duck(0.55, 1.5);
    for (let i = 0; i < 5; i++) {
      const tp = t0 + i * 0.34;
      beep(tp, 720, 0.16, 0.11 * vm, 'square');
      beep(tp + 0.17, 520, 0.16, 0.10 * vm, 'square');
    }
  }

  return {
    start, engine, stopEngine, horn, honk, bell, ambience, music, setMuted, impact, setVolume, siren,
    get volumes() { return { ...vol }; },
    get muted() { return _muted; },
    get running() { return started; },
    // shared graph for addons (radio): one AudioContext, routed through master
    // so the N mute toggle applies to everything
    get context() { return ac; },
    get master() { return master; },
  };
}