#!/usr/bin/env node
// mp_server.js — zero-dependency multiplayer relay for "Phố Hà Nội: Ride or Die".
// RFC 6455 WebSocket (handshake + framing) implemented on top of `http` + `crypto`,
// plus an optional static file server for the game so ONE process hosts everything.
//
//   MP_PORT   listen port            (default 8787)
//   MP_HOST   bind address           (default 0.0.0.0)
//   MP_STATIC 0 disables static files (default on, serves the repo root)
//
// Protocol (JSON text frames). Client -> server:
//   {t:'hello', room, name}                 first message, joins a room
//   {t:'s', p:[x,y,z,heading,speed], f, v, a, d, [k, c, pc, m]}   own state, ~15 Hz
//     optional (protocol 2): k look 'minh'|'lan'|'', c vehicle colour index 0..15,
//     pc garage paint 0xRRGGBB (0 = stock), m ride mode ''|'metro'|'boat:swan'|'boat:canoe'|'grab'|'hidden'
//   {t:'chat', m}                            chat line
//   {t:'ev', e:'honk'|'race'|'bust'|'racewin'}   one-shot event (bust/racewin: protocol 2)
// Server -> client:
//   {t:'welcome', id, room, max, caps, players:[{id,name}]}   caps = protocol level (2)
//   {t:'full', max} (then close 4001)
//   {t:'join', id, name} / {t:'leave', id}
//   {t:'snap', ts, p:[[id,x,y,z,h,sp,f,v,a,d,dt], ...]}  room state at TICK_HZ
//     (dt = server receive time of that state minus ts, ms, for jitter-free interpolation)
//     protocol-2 senders get 4 more entries after dt: [..., dt, k, c, pc, m]; old
//     clients read indices 0..10 only, so both generations share a room.
//   {t:'chat', id, name, m} / {t:'ev', id, e}
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.MP_PORT || '8787', 10);
const HOST = process.env.MP_HOST || '0.0.0.0';
const STATIC = process.env.MP_STATIC !== '0';
const ROOT = path.resolve(__dirname, '..');

const MAX_PER_ROOM = 16;
const MAX_ROOMS = 256;
const MAX_CONN = 1024;
const MAX_MSG = 2048;           // bytes, whole (reassembled) message
const TICK_HZ = 15;
const HEARTBEAT_MS = Math.max(100, parseInt(process.env.MP_HEARTBEAT_MS || '10000', 10)); // 2 missed -> drop
const HELLO_TIMEOUT_MS = 10000;
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const VEH_TYPES = new Set(['scooter', 'motor', 'car', 'cyclo', 'bus']);
const ANIMS = new Set(['stand', 'walk', 'jog', 'run', 'drive']);
const EVENTS = new Set(['honk', 'race', 'bust', 'racewin']);
const LOOKS = new Set(['', 'minh', 'lan']);
const MODES = new Set(['', 'metro', 'boat:swan', 'boat:canoe', 'grab', 'hidden']);
const CAPS = 2;

const log = (...a) => console.log(new Date().toISOString(), ...a);

// ---------------------------------------------------------------- framing
function encodeFrame(opcode, payload) {
  const len = payload.length;
  let head;
  if (len < 126) {
    head = Buffer.alloc(2); head[1] = len;
  } else if (len < 65536) {
    head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10); head[1] = 127;
    head.writeUInt32BE(Math.floor(len / 0x100000000), 2);
    head.writeUInt32BE(len >>> 0, 6);
  }
  head[0] = 0x80 | opcode;     // FIN + opcode, server frames are never masked
  return Buffer.concat([head, payload]);
}

// Incremental frame parser. Calls onFrame(fin, opcode, payload) or onError(code, reason).
// Lengths are checked from the header BEFORE any payload is buffered.
class FrameParser {
  constructor(onFrame, onError) {
    this.buf = Buffer.alloc(0);
    this.onFrame = onFrame; this.onError = onError;
    this.dead = false;
  }
  push(chunk) {
    if (this.dead) return;
    this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk;
    while (!this.dead) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = (b[0] & 0x80) !== 0;
      const rsv = b[0] & 0x70;
      const op = b[0] & 0x0f;
      const masked = (b[1] & 0x80) !== 0;
      let len = b[1] & 0x7f;
      let off = 2;
      if (rsv) return this.fail(1002, 'reserved bits set');
      if (!masked) return this.fail(1002, 'client frame not masked');
      if (op >= 0x8) {
        if (!fin) return this.fail(1002, 'fragmented control frame');
        if (len > 125) return this.fail(1002, 'control frame too long');
      }
      if (len === 126) {
        if (b.length < 4) return;
        len = b.readUInt16BE(2); off = 4;
      } else if (len === 127) {
        if (b.length < 10) return;
        const hi = b.readUInt32BE(2), lo = b.readUInt32BE(6);
        if (hi !== 0 || lo > MAX_MSG) return this.fail(1009, 'message too big');
        len = lo; off = 10;
      }
      if (len > MAX_MSG) return this.fail(1009, 'message too big');
      if (b.length < off + 4 + len) return;
      const mask = b.subarray(off, off + 4);
      const payload = Buffer.from(b.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < len; i++) payload[i] ^= mask[i & 3];
      this.buf = b.subarray(off + 4 + len);
      this.onFrame(fin, op, payload);
    }
  }
  fail(code, reason) { this.dead = true; this.buf = Buffer.alloc(0); this.onError(code, reason); }
}

// ---------------------------------------------------------------- connection
let nextId = 1;
let connCount = 0;
const rooms = new Map();         // code -> { code, players: Map(id -> Conn) }

class Conn {
  constructor(socket) {
    this.socket = socket;
    this.id = 0; this.room = null; this.name = '';
    this.state = null; this.dirty = false;
    this.alive = true; this.missed = 0;
    this.closed = false;
    this.frag = null; this.fragOp = 0; this.fragLen = 0;
    // token buckets: generic messages and chat
    this.tok = 40; this.tokT = Date.now();
    this.chatTok = 5; this.chatT = Date.now();
    this.strikes = 0;
    this.parser = new FrameParser((fin, op, p) => this.onFrame(fin, op, p),
      (code, reason) => this.close(code, reason));
    socket.setNoDelay(true);
    socket.on('data', (d) => { try { this.parser.push(d); } catch (e) { this.close(1011, 'internal'); } });
    socket.on('error', () => this.destroy());
    socket.on('close', () => this.destroy());
    socket.on('end', () => this.destroy());   // http sockets are half-open by default
    this.helloTimer = setTimeout(() => { if (!this.room) this.close(1008, 'no hello'); }, HELLO_TIMEOUT_MS);
  }
  send(obj) {
    if (this.closed) return;
    this.sendRaw(encodeFrame(0x1, Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj))));
  }
  sendRaw(frame) {
    if (this.closed || this.socket.destroyed) return;
    // slow consumer protection: never let a stuck client buffer megabytes
    if (this.socket.writableLength > 256 * 1024) { this.destroy(); return; }
    try { this.socket.write(frame); } catch (e) { this.destroy(); }
  }
  close(code, reason) {
    if (this.closed) return;
    const r = Buffer.from(String(reason || '').slice(0, 100));
    const p = Buffer.alloc(2 + r.length);
    p.writeUInt16BE(code || 1000, 0); r.copy(p, 2);
    try { this.socket.write(encodeFrame(0x8, p)); } catch (e) { /* gone */ }
    this.closed = true;
    try { this.socket.end(); } catch (e) { /* gone */ }
    setTimeout(() => this.socket.destroy(), 1000).unref();
    this.leave();
  }
  destroy() {
    this.closed = true;
    try { this.socket.destroy(); } catch (e) { /* gone */ }
    this.leave();
  }
  leave() {
    clearTimeout(this.helloTimer);
    if (this.counted) { this.counted = false; connCount--; }
    const room = this.room;
    if (!room) return;
    this.room = null;
    room.players.delete(this.id);
    if (room.players.size === 0) rooms.delete(room.code);
    else broadcast(room, { t: 'leave', id: this.id });
    log(`leave  #${this.id} "${this.name}" room=${room.code} (${room.players.size} left)`);
  }
  onFrame(fin, op, payload) {
    if (op === 0x9) { this.sendRaw(encodeFrame(0xA, payload)); return; }    // ping -> pong
    if (op === 0xA) { this.alive = true; this.missed = 0; return; }           // pong
    if (op === 0x8) { this.close(1000, 'bye'); return; }
    if (op === 0x0) {                                                          // continuation
      if (!this.frag) return this.close(1002, 'unexpected continuation');
      this.fragLen += payload.length;
      if (this.fragLen > MAX_MSG) return this.close(1009, 'message too big');
      this.frag.push(payload);
      if (!fin) return;
      const whole = Buffer.concat(this.frag);
      const wop = this.fragOp;
      this.frag = null;
      return this.onMessage(wop, whole);
    }
    if (op !== 0x1 && op !== 0x2) return this.close(1002, 'bad opcode');
    if (this.frag) return this.close(1002, 'interleaved data frame');
    if (!fin) { this.frag = [payload]; this.fragOp = op; this.fragLen = payload.length; return; }
    this.onMessage(op, payload);
  }
  rate(isChat) {
    const now = Date.now();
    this.tok = Math.min(40, this.tok + (now - this.tokT) * 0.03);   // 30 msg/s sustained
    this.tokT = now;
    if (this.tok < 1) return false;
    this.tok -= 1;
    if (isChat) {
      this.chatTok = Math.min(5, this.chatTok + (now - this.chatT) * 0.001);  // 1 line/s
      this.chatT = now;
      if (this.chatTok < 1) return false;
      this.chatTok -= 1;
    }
    return true;
  }
  strike() { if (++this.strikes > 200) this.close(1008, 'abuse'); }
  onMessage(op, payload) {
    this.alive = true;
    if (op !== 0x1) return this.strike();               // binary is not part of the protocol
    let msg;
    try { msg = JSON.parse(payload.toString('utf8')); } catch (e) { return this.strike(); }
    if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return this.strike();
    if (!this.rate(msg.t === 'chat')) return this.strike();
    if (!this.room) {
      if (msg.t === 'hello') this.hello(msg);
      return;
    }
    if (msg.t === 's') this.onState(msg);
    else if (msg.t === 'chat') {
      const m = cleanText(msg.m, 140);
      if (m) broadcast(this.room, { t: 'chat', id: this.id, name: this.name, m });
    } else if (msg.t === 'ev') {
      if (!EVENTS.has(msg.e)) return;
      if (msg.e === 'bust' || msg.e === 'racewin') {      // co-op bounty: at most one per kind per 30 s
        const now = Date.now(), k = 'b_' + msg.e;
        if (this[k] && now - this[k] < 30000) return;
        this[k] = now;
      }
      broadcast(this.room, { t: 'ev', id: this.id, e: msg.e }, this);
    } else this.strike();
  }
  hello(msg) {
    const code = typeof msg.room === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(msg.room)
      ? msg.room.toLowerCase() : null;
    if (!code) return this.close(4002, 'bad room');
    let room = rooms.get(code);
    if (!room) {
      if (rooms.size >= MAX_ROOMS) return this.close(4003, 'server full');
      room = { code, players: new Map() };
      rooms.set(code, room);
    }
    if (room.players.size >= MAX_PER_ROOM) {
      this.send({ t: 'full', max: MAX_PER_ROOM });
      return this.close(4001, 'room full');
    }
    clearTimeout(this.helloTimer);
    this.id = nextId++;
    this.name = cleanText(msg.name, 16) || ('Khach' + this.id);
    const players = [];
    for (const c of room.players.values()) players.push({ id: c.id, name: c.name });
    this.room = room;
    room.players.set(this.id, this);
    this.send({ t: 'welcome', id: this.id, room: code, max: MAX_PER_ROOM, caps: CAPS, players });
    broadcast(room, { t: 'join', id: this.id, name: this.name }, this);
    log(`join   #${this.id} "${this.name}" room=${code} (${room.players.size}/${MAX_PER_ROOM})`);
  }
  onState(msg) {
    const p = msg.p;
    if (!Array.isArray(p) || p.length !== 5) return this.strike();
    for (let i = 0; i < 5; i++) {
      if (typeof p[i] !== 'number' || !isFinite(p[i]) || Math.abs(p[i]) > 1e5) return this.strike();
    }
    const v = VEH_TYPES.has(msg.v) ? msg.v : '';
    const a = ANIMS.has(msg.a) ? msg.a : 'stand';
    this.state = [this.id, r2(p[0]), r2(p[1]), r2(p[2]), r3(p[3]), r2(p[4]),
      msg.f ? 1 : 0, v, a, msg.d ? 1 : 0];
    // protocol-2 extras: any of them present -> this player sends the long row
    if ('k' in msg || 'c' in msg || 'pc' in msg || 'm' in msg) {
      const c = Number.isInteger(msg.c) && msg.c >= 0 && msg.c < 16 ? msg.c : 0;
      const pc = Number.isInteger(msg.pc) && msg.pc > 0 && msg.pc <= 0xffffff ? msg.pc : 0;
      this.ext = [LOOKS.has(msg.k) ? msg.k : '', c, pc, MODES.has(msg.m) ? msg.m : ''];
    } else this.ext = null;
    this.recvT = Date.now();
    this.dirty = true;
  }
}

const r2 = (x) => Math.round(x * 100) / 100;
const r3 = (x) => Math.round(x * 1000) / 1000;
function cleanText(s, max) {
  if (typeof s !== 'string') return '';
  // drop control chars and bidi overrides, collapse whitespace
  return s.replace(/[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/g, '')
    .replace(/\s+/g, ' ').trim().slice(0, max);
}
function broadcast(room, obj, except) {
  const frame = encodeFrame(0x1, Buffer.from(JSON.stringify(obj)));
  for (const c of room.players.values()) if (c !== except) c.sendRaw(frame);
}

// state relay tick: one snapshot per room with every player that moved since last tick
setInterval(() => {
  const ts = Date.now();
  for (const room of rooms.values()) {
    const p = [];
    for (const c of room.players.values()) {
      if (!c.dirty || !c.state) continue;
      p.push(c.ext ? c.state.concat([c.recvT - ts], c.ext) : c.state.concat([c.recvT - ts]));
      c.dirty = false;
    }
    if (p.length) broadcast(room, { t: 'snap', ts, p });
  }
}, Math.round(1000 / TICK_HZ));

// heartbeat: ping everyone; two silent intervals in a row -> dead socket
const allConns = new Set();
setInterval(() => {
  for (const c of allConns) {
    if (c.closed) { allConns.delete(c); continue; }
    if (!c.alive) { if (++c.missed >= 2) { c.destroy(); allConns.delete(c); continue; } }
    c.alive = false;
    c.sendRaw(encodeFrame(0x9, Buffer.alloc(0)));
  }
}, HEARTBEAT_MS);

// ---------------------------------------------------------------- http + static
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.hdr': 'application/octet-stream', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
};

function serveStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
  let p;
  try { p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]); }
  catch (e) { res.writeHead(400); res.end(); return; }
  if (p.indexOf('\0') >= 0) { res.writeHead(400); res.end(); return; }
  if (p === '/' || p === '') p = '/index.html';
  const file = path.resolve(ROOT, '.' + path.posix.normalize('/' + p));
  const rel = path.relative(ROOT, file);
  // inside the root, no dotfiles/dirs (.git), no node_modules, no server/ sources
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) ||
      rel.split(path.sep).some((s) => s.startsWith('.') || s === 'node_modules') ||
      rel.split(path.sep)[0] === 'server') {
    res.writeHead(403); res.end(); return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('not found'); return; }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (rel === 'index.html') {
      // mark the page as served by mp_server so the client connects same-origin
      fs.readFile(file, 'utf8', (e2, html) => {
        if (e2) { res.writeHead(500); res.end(); return; }
        html = html.replace(/<head>/i, '<head>\n<meta name="hanoi-mp" content="same-origin">');
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
        res.end(req.method === 'HEAD' ? undefined : html);
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  if (req.url === '/mp/health') {
    let players = 0;
    for (const r of rooms.values()) players += r.players.size;
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players, max: MAX_PER_ROOM }));
    return;
  }
  if (STATIC) serveStatic(req, res);
  else { res.writeHead(404); res.end(); }
});

server.on('upgrade', (req, socket, head) => {
  socket.on('error', () => socket.destroy());
  const key = req.headers['sec-websocket-key'];
  const upg = String(req.headers.upgrade || '').toLowerCase();
  const ver = req.headers['sec-websocket-version'];
  let keyOk = false;
  try { keyOk = typeof key === 'string' && Buffer.from(key, 'base64').length === 16; } catch (e) { /* bad */ }
  if (req.method !== 'GET' || upg !== 'websocket' || !keyOk || ver !== '13') {
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    return;
  }
  if (connCount >= MAX_CONN) {
    socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
    return;
  }
  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
    `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const c = new Conn(socket);
  c.counted = true; connCount++;
  allConns.add(c);
  if (head && head.length) c.parser.push(head);
});
server.on('clientError', (err, socket) => { try { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); } catch (e) { /* gone */ } });

// a relay must never die on a single bad input
process.on('uncaughtException', (e) => log('uncaught', e && e.stack || e));

server.listen(PORT, HOST, () => {
  log(`mp_server listening on ${HOST}:${PORT}` + (STATIC ? ` (static: ${ROOT})` : ''));
});

