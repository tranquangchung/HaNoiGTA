// voice.js — spoken dialogue. Every line was generated ahead of time (synthetic
// character voices, checked by speech recognition) and sits in assets/voice as
// <id>.mp3; id = FNV-1a hash of "speaker|text". A line without a file is just read.
import { VOICE_IDS } from './voice_data.js';

const HAVE = new Set(VOICE_IDS.split(' '));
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
  let vol = 1, cur = null, next = null;
  const root = new URL('assets/voice/', typeof document !== 'undefined' ? document.baseURI : 'http://x/').href;
  function load(id) {
    if (next && next.id === id) { const n = next; next = null; return n; }
    const a = new Audio(root + id + '.mp3');
    a.preload = 'auto';
    return { id, a };
  }
  function duck(on) { const r = (ctx.addons || []).find((x) => x && x.id === 'radio'); if (r && r.duckVoice) r.duckVoice(on); }
  const api = {
    id: 'voice',
    last: '',                                   // id of the line playing now (tests)
    has: (sp, vi) => HAVE.has(voiceId(sp, vi)),
    say(sp, vi) {
      api.stop();
      const id = voiceId(sp, vi);
      if (typeof Audio === 'undefined' || !HAVE.has(id) || vol <= 0 || (ctx.audio && ctx.audio.muted)) return false;
      cur = load(id);
      const me = cur;
      me.a.volume = vol;
      me.a.onended = me.a.onerror = () => { if (cur === me) api.stop(); };
      duck(true); api.last = id;
      const p = me.a.play();
      if (p && p.catch) p.catch(() => { if (cur === me) api.stop(); });   // no click on the page yet
      return true;
    },
    // fetch the following line early so it starts at once
    prepare(sp, vi) {
      const id = voiceId(sp, vi);
      if (typeof Audio === 'undefined' || !HAVE.has(id) || vol <= 0 || (next && next.id === id)) return;
      next = null; next = load(id);
    },
    stop() {
      if (!cur) return;
      const a = cur.a; cur = null; api.last = '';
      a.onended = a.onerror = null;
      a.pause(); duck(false);
    },
    setVolume(v) { vol = Math.min(1, Math.max(0, +v || 0)); if (cur) { if (vol > 0) cur.a.volume = vol; else api.stop(); } },
    update() { if (cur && ctx.audio && ctx.audio.muted) api.stop(); },
  };
  ctx.voice = api;
  return api;
}
