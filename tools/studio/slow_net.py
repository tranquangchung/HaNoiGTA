"""LOI #39(e): slow/flaky-network load test for the game loader.

Serves this repo with injected faults — 200 ms delay per file, 2% of requests
answer 522, 1% hang (hold 6 s, then close with no response, which is the
retryable form of "treo"; a truly infinite hang cannot be retried from import(),
so the client-side stall watchdog + browser network timeout are its safety
net) — then drives the real game in Chromium through N cold loads and
requires window.ready every time.

  python3 tools/studio/slow_net.py            # 10 runs — the LOI gate
Env: CHROME (binary), RUNS (default 10), SEED (default 33; run i uses SEED+i),
     TIMEOUT (s until window.ready, default 150), OUT (dir for logs),
     RATE_522 / RATE_HANG (self-test overrides, default 0.02 / 0.01).

No external network: the server binds 127.0.0.1, Chromium runs with
--no-proxy-server and --host-resolver-rules='EXCLUDE 127.0.0.1,EXCLUDE
localhost,MAP * ~NOTFOUND' — plain 'MAP * ~NOTFOUND' also blocks the literal
127.0.0.1 in this Chromium build (verified: ERR_NAME_NOT_RESOLVED on the test
server), so loopback must be EXCLUDED first; external hosts still fail to
resolve. Modeled on tools/studio/play.py (same CH resolution, same Chromium
flags, same CDP-over-aiohttp pattern).
"""
import asyncio, functools, glob, http.server, json, os, random, shutil
import socketserver, subprocess, sys, tempfile, threading, time

import aiohttp

ROOT = os.environ.get('SLOWNET_ROOT') or os.path.abspath(
    os.path.join(os.path.dirname(__file__), '..', '..'))
CH = os.environ.get('CHROME') or (sorted(glob.glob(os.path.expanduser('~/.cache/ms-playwright/chromium-*/chrome-linux/chrome'))) or ['chromium'])[-1]
OUT = os.environ.get('OUT') or tempfile.mkdtemp(prefix='slownet-')
os.makedirs(OUT, exist_ok=True)
RUNS = int(os.environ.get('RUNS', '10'))
SEED0 = int(os.environ.get('SEED', '33'))
TMO = float(os.environ.get('TIMEOUT', '150'))
RATE_522 = float(os.environ.get('RATE_522', '0.02'))
RATE_HANG = float(os.environ.get('RATE_HANG', '0.01'))
DELAY = 0.2          # LOI #39(e): 200 ms per file
HOLD = float(os.environ.get('SLOWNET_HOLD', '6.0'))   # hang injection: hold then abort (retryable); SLOWNET_HOLD overrides for long-hang stress runs


class Inj(http.server.SimpleHTTPRequestHandler):
    """Static file server with per-request fault injection."""

    def log_message(self, *a):
        pass

    def do_GET(self):
        path = self.path.split('?')[0]
        time.sleep(DELAY)
        with self.server.rlock:
            roll = self.server.rng.random()
        if roll < RATE_522:
            self.server.record('INJ522', path)
            self.send_response(522)
            self.send_header('Content-Length', '0')
            self.end_headers()
            return
        if roll < RATE_522 + RATE_HANG:
            self.server.record('INJHANG', path)
            time.sleep(HOLD)
            self.close_connection = True
            try:
                self.wfile.close()
            except Exception:
                pass
            return
        self.server.record('OK', path)
        super().do_GET()


class Srv(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True

    def handle_error(self, *a):
        pass  # the browser aborting a hung download is not a failure

    def record(self, kind, path):
        with self.llock:
            self.log.append((kind, path, time.time()))

    def init_counts(self, seed):
        self.rng = random.Random(seed)
        self.llock = threading.Lock()
        self.rlock = threading.Lock()
        self.log = []


class Game:
    """Minimal CDP page wrapper (play.py shape): js() + until()."""

    def __init__(s):
        s.n = 0; s.wait = {}; s.logs = []

    async def send(s, m, **p):
        s.n += 1
        f = asyncio.get_event_loop().create_future()
        s.wait[s.n] = f
        await s.ws.send_json({'id': s.n, 'method': m, 'params': p})
        return await asyncio.wait_for(f, 90)

    async def pump(s):
        async for msg in s.ws:
            d = json.loads(msg.data)
            if 'id' in d:
                f = s.wait.pop(d['id'], None)
                if f and not f.done():
                    f.set_result(d.get('result', d))
            elif d['method'] == 'Runtime.consoleAPICalled' and d['params']['type'] in ('error', 'warning'):
                s.logs.append(d['params']['type'] + ' ' + ' '.join(
                    str(a.get('value', a.get('description', ''))) for a in d['params']['args'])[:300])
            elif d['method'] == 'Runtime.exceptionThrown':
                e = d['params']['exceptionDetails']
                s.logs.append('EXC ' + (e.get('exception', {}).get('description') or e['text'])[:400])
            elif d['method'] == 'Network.loadingFailed':
                p = d['params']
                s.logs.append('LOADFAIL %s %s' % (p.get('errorText', '?'), str(p.get('type', ''))[:20]))

    async def js(s, code):
        r = await s.send('Runtime.evaluate', expression=code, awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in r:
            return 'JSERR ' + json.dumps(r['exceptionDetails'].get('exception', {}).get('description', ''))[:400]
        return r.get('result', {}).get('value')

    async def until(s, code, t=60, step=0.5):
        end = time.time() + t
        while time.time() < end:
            v = await s.js(code)
            if v and not str(v).startswith('JSERR'):
                return v
            await asyncio.sleep(step)
        return None


ERR_POLL = ("(function(){var e=document.getElementById('load-err');"
            "if(e&&e.style.display==='block'){"
            "var m=document.getElementById('load-msg');return (m&&m.textContent)||'fail';}"
            "return '';})()")


async def one_run(i):
    seed = SEED0 + i
    srv = Srv(('127.0.0.1', 0), functools.partial(Inj, directory=ROOT))
    srv.init_counts(seed)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    port = srv.server_address[1]
    url = 'http://127.0.0.1:%d/index.html' % port
    prof = tempfile.mkdtemp(prefix='prof%d-' % i, dir=OUT)
    t0 = time.time()
    pr = subprocess.Popen([CH, '--headless=new', '--no-sandbox',
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        '--disable-dev-shm-usage', '--no-first-run', '--mute-audio',
        '--window-size=1280,800', '--remote-debugging-port=0', '--no-proxy-server',
        '--host-resolver-rules=EXCLUDE 127.0.0.1,EXCLUDE localhost,MAP * ~NOTFOUND',
        '--user-data-dir=' + prof, 'about:blank'],
        stdout=subprocess.DEVNULL, stderr=open(prof + '.err', 'w'),
        env={**os.environ, 'CUDA_VISIBLE_DEVICES': ''})
    ok = False; why = ''; ready_s = None; g = None
    try:
        dport = None
        for _ in range(60):
            try:
                dport = open(prof + '/DevToolsActivePort').read().split()[0]
                break
            except Exception:
                await asyncio.sleep(0.25)
        if dport is None:
            why = 'no DevToolsActivePort'
            return ok, why, ready_s, {}, srv.log, []
        async with aiohttp.ClientSession(trust_env=False) as S:
            async with S.get('http://127.0.0.1:%s/json' % dport) as r:
                tabs = await r.json()
            g = Game()
            g.ws = await S.ws_connect([t for t in tabs if t['type'] == 'page'][0]['webSocketDebuggerUrl'], max_msg_size=0)
            task = asyncio.create_task(g.pump())
            try:
                for m in ('Page', 'Runtime', 'Network'):
                    await g.send(m + '.enable')
                await g.send('Network.setCacheDisabled', cacheDisabled=True)
                nav = await g.send('Page.navigate', url=url)
                if isinstance(nav, dict) and nav.get('errorText'):
                    print('  navigate errorText: %s' % nav['errorText'], flush=True)
                end = time.time() + TMO
                while time.time() < end:
                    v = await g.js('window.ready===true')
                    if v is True:
                        ok = True
                        ready_s = time.time() - t0
                        break
                    e = await g.js(ERR_POLL)
                    if e and not str(e).startswith('JSERR'):
                        why = 'loader fail screen: ' + str(e)[:200]
                        break
                    await asyncio.sleep(1.0)
                if ok:
                    # Q1C: missions became a core module — ready implies GH.missions
                    mv = await g.js('!!(window.GH && window.GH.missions)')
                    if mv is not True:
                        ok = False
                        why = 'GH.missions missing after ready'
                if not ok and not why:
                    why = 'timeout %gs waiting window.ready' % TMO
                    h = await g.js('location.href + " | " + document.readyState')
                    print('  final location: %s' % h, flush=True)
            finally:
                task.cancel()
    finally:
        pr.terminate()
        try:
            pr.wait(10)
        except Exception:
            pr.kill()
        srv.shutdown()
        srv.server_close()
    return ok, why, ready_s, None, srv.log, (g.logs if g else [])


def stats(log):
    kinds = {}
    fails = {}
    oks = {}
    for kind, path, _t in log:
        kinds[kind] = kinds.get(kind, 0) + 1
        if kind == 'OK':
            oks[path] = oks.get(path, 0) + 1
        else:
            fails[path] = fails.get(path, 0) + 1
    retried = [p for p in fails if p in oks]
    return kinds, sorted(retried), len(oks)


async def main():
    print('slow_net: %d runs, seed0=%d, rates 522=%g hang=%g, delay=%gs, timeout=%gs'
          % (RUNS, SEED0, RATE_522, RATE_HANG, DELAY, TMO), flush=True)
    npass = 0
    tot_retried = 0
    for i in range(1, RUNS + 1):
        ok, why, ready_s, _x, log, clogs = await one_run(i)
        kinds, retried, uniq = stats(log)
        retry_warns = [l for l in clogs if 'retry' in l or 'thử lại' in l]
        # Q1C: a 'module missing' warn means mod() exhausted all retries — the
        # run must fail even if window.ready became true (degraded core).
        miss = [l for l in clogs if 'module missing' in l]
        if ok and miss:
            ok = False
            why = 'module missing despite ready: ' + miss[0][:120]
        if ok:
            npass += 1
        tot_retried += len(retried)
        print('RUN %d: %s ready=%s files=%d 522=%d hang=%d retry-recovered=%d client-retry-logs=%d %s'
              % (i, 'PASS' if ok else 'FAIL',
                 ('%.1fs' % ready_s) if ready_s else '-',
                 uniq, kinds.get('INJ522', 0), kinds.get('INJHANG', 0),
                 len(retried), len(retry_warns), why), flush=True)
        if retried:
            print('  recovered paths: %s' % ', '.join(retried[:8]), flush=True)
        for l in list(dict.fromkeys(clogs))[:5]:
            print('  console: %s' % l[:200], flush=True)
    print('SLOWNET PASS %d/%d (retry-recovered total %d)' % (npass, RUNS, tot_retried), flush=True)
    if tot_retried == 0:
        print('WARNING: no injected failure was ever recovered — rates may be 0 '
              'or retries not exercised; check RATE_* and SEED.', flush=True)
    sys.exit(0 if npass == RUNS else 1)


if __name__ == '__main__':
    asyncio.run(main())