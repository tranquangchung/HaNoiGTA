// voice.js — spoken dialogue. Every line was generated ahead of time (synthetic
// character voices, checked by speech recognition) and sits in assets/voice as
// <id>.mp3; id = FNV-1a hash of "speaker|text". A line without a file is just read.
import { VOICE_IDS } from './voice_data.js';

const HAVE = new Set(VOICE_IDS.split(' '));
const CACHE_MAX = 16;                                   // decoded lines kept for fast Enter presses
export function voiceId(sp, vi) {
  const s = (sp || '') + '|' + (vi || '');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h = Math.imul(h ^ (c & 255), 0x01000193) >>> 0;
    h = Math.imul(h ^ (c >> 8), 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function create(ctx) {
  let vol = 1, cur = null, seq = 0;
  const cache = new Map();                  // id -> entry {a, ready, tries}; survives stop()
  const root = new URL('assets/voice/', typeof document !== 'undefined' ? document.baseURI : 'http://x/').href;
  function duck(on) { const r = (ctx.addons || []).find((x) => x && x.id === 'radio'); if (r && r.duckVoice) r.duckVoice(on); }
  function make(id, tries) {
    const e = { id, a: new Audio(root + id + '.mp3?2')   /* ?n: raise it when a line is recorded again, browsers keep the old file for days */, ready: false, tries: tries || 0 };
    e.a.preload = 'auto';
    e.a.addEventListener('canplaythrough', () => { e.ready = true; });
    e.a.addEventListener('ended', () => { if (cur && cur.e === e) api.stop(); });
    e.a.addEventListener('error', () => {
      if (e.tries < 1) { const n = make(id, e.tries + 1); cache.set(id, n); n.a.load(); }   // one retry
      else if (cache.get(id) === e) cache.delete(id);
    });
    return e;
  }
  function get(id) {
    let e = cache.get(id);
    if (e) return e;
    e = make(id, 0);
    cache.set(id, e);
    while (cache.size > CACHE_MAX) {        // drop the oldest line nobody is playing
      let victim = null;
      for (const k of cache.keys()) { if (!(cur && cur.e === cache.get(k))) { victim = k; break; } }
      if (victim === null) break;
      cache.get(victim).a.pause(); cache.delete(victim);
    }
    return e;
  }
  function play(e, my) {
    if (!cur || cur.my !== my) return;      // advanced past this line — never play it late
    try { e.a.currentTime = 0; } catch (err) { /* seek before load: ignore */ }
    duck(true); api.last = e.id;
    const p = e.a.play();
    if (p && p.catch) p.catch(() => { if (cur && cur.my === my) api.stop(); });   // no click on the page yet
  }
  const api = {
    id: 'voice',
    last: '',                                   // id of the line playing now (tests)
    has: (sp, vi) => HAVE.has(voiceId(sp, vi)),
    say(sp, vi) {
      api.stop();
      const id = voiceId(sp, vi);
      if (typeof Audio === 'undefined' || !HAVE.has(id) || vol <= 0 || (ctx.audio && ctx.audio.muted)) return false;
      const e = get(id);
      const my = ++seq; cur = { e, my };
      e.a.volume = vol;
      if (e.ready) play(e, my);
      else e.a.addEventListener('canplaythrough', () => play(e, my), { once: true });   // slow net: play when it lands
      return true;
    },
    // fetch the following line(s) early so they start at once
    prepare(sp, vi) {
      const id = voiceId(sp, vi);
      if (typeof Audio === 'undefined' || !HAVE.has(id) || vol <= 0) return;
      get(id);
    },
    prepareAll(lines) {
      if (!lines) return;
      for (const L of lines) {
        const vi = L && L.vi != null ? L.vi : (typeof L === 'string' ? L : '');
        if (vi) api.prepare(L && L.sp, vi);
      }
    },
    stop() {
      if (!cur) return;
      const e = cur.e; cur = null; api.last = '';
      e.a.pause(); duck(false);
    },
    setVolume(v) { vol = Math.min(1, Math.max(0, +v || 0)); if (cur) { if (vol > 0) cur.e.a.volume = vol; else api.stop(); } },
    update() { if (cur && ctx.audio && ctx.audio.muted) api.stop(); },
  };
  ctx.voice = api;
  return api;
}