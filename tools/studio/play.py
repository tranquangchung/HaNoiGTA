"""Headless playtest driver: serves this repo, opens the game in Chromium (software GL, no GPU) and runs a scenario.
  python3 tools/studio/play.py tools/studio/perf.py              # CPU ms per system + draw calls / triangles
  MID=ch1m1 python3 tools/studio/play.py tools/studio/mission.py # an autopilot plays one story mission with real keys
  BAD=1 MID=... mission.py                                       # same mission played carelessly: it should lose
Env: CHROME (binary), OUT (dir for screenshots and profiles, default a temp dir), WALL (s), MAX (cruise m/s)."""
import asyncio, base64, json, os, subprocess, sys, tempfile, importlib.util, time
import glob, socketserver, threading, http.server, functools, shutil
import aiohttp

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CH = os.environ.get('CHROME') or (sorted(glob.glob(os.path.expanduser('~/.cache/ms-playwright/chromium-*/chrome-linux/chrome'))) or ['chromium'])[-1]
OUT = os.environ.get('OUT') or tempfile.mkdtemp(prefix='studio-')
os.makedirs(OUT, exist_ok=True); os.environ['OUT'] = OUT

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Srv(socketserver.ThreadingMixIn, http.server.HTTPServer): 
    daemon_threads = True
    def handle_error(self, *a): pass   # the browser closing mid-download is not a failure
if not os.environ.get('GAME'):
    srv = Srv(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    os.environ['GAME'] = 'http://127.0.0.1:%d/index.html' % srv.server_address[1]
URL = os.environ['GAME']

class Game:
    def __init__(s): s.n = 0; s.wait = {}; s.logs = []; s.fq = asyncio.Queue()
    async def send(s, m, **p):
        s.n += 1; f = asyncio.get_event_loop().create_future(); s.wait[s.n] = f
        await s.ws.send_json({'id': s.n, 'method': m, 'params': p})
        return await asyncio.wait_for(f, 90)
    async def pump(s):
        async for msg in s.ws:
            d = json.loads(msg.data)
            if 'id' in d:
                f = s.wait.pop(d['id'], None)
                if f and not f.done(): f.set_result(d.get('result', d))
            elif d['method'] == 'Fetch.requestPaused': s.fq.put_nowait(d['params'])
            elif d['method'] == 'Runtime.exceptionThrown':
                e = d['params']['exceptionDetails']; s.logs.append('EXC ' + (e.get('exception', {}).get('description') or e['text'])[:400])
            elif d['method'] == 'Runtime.consoleAPICalled' and d['params']['type'] in ('error', 'warning'):
                s.logs.append(d['params']['type'] + ' ' + ' '.join(str(a.get('value', a.get('description', ''))) for a in d['params']['args'])[:300])
            elif d['method'] == 'Network.responseReceived' and d['params']['response']['status'] >= 400:
                s.logs.append('HTTP %s %s' % (d['params']['response']['status'], d['params']['response']['url']))
    async def js(s, code):
        r = await s.send('Runtime.evaluate', expression=code, awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in r: return 'JSERR ' + json.dumps(r['exceptionDetails'].get('exception', {}).get('description', ''))[:400]
        return r.get('result', {}).get('value')
    async def down(s, code): await s.send('Input.dispatchKeyEvent', type='keyDown', code=code, key=code.replace('Key', '').replace('Digit', ''))
    async def up(s, code): await s.send('Input.dispatchKeyEvent', type='keyUp', code=code, key=code.replace('Key', '').replace('Digit', ''))
    async def key(s, code, hold=0.06): await s.down(code); await asyncio.sleep(hold); await s.up(code)
    async def shot(s, name):
        r = await s.send('Page.captureScreenshot', format='jpeg', quality=70)
        open(f'{OUT}/{name}.jpg', 'wb').write(base64.b64decode(r['data']))
    async def until(s, code, t=60, step=0.5):
        end = time.time() + t
        while time.time() < end:
            v = await s.js(code)
            if v and not str(v).startswith('JSERR'): return v
            await asyncio.sleep(step)
        return None

async def main():
    spec = importlib.util.spec_from_file_location('sc', sys.argv[1]); sc = importlib.util.module_from_spec(spec); spec.loader.exec_module(sc)
    q = sys.argv[2] if len(sys.argv) > 2 else ''
    prof = tempfile.mkdtemp(prefix='prof', dir=OUT)
    pr = subprocess.Popen([CH, '--headless=new', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        '--disable-dev-shm-usage', '--no-first-run', '--mute-audio', '--window-size=' + os.environ.get('SIZE', '1280,800'), '--remote-debugging-port=0', '--no-proxy-server',
        '--user-data-dir=' + prof, 'about:blank'], stdout=subprocess.DEVNULL, stderr=open(prof + '.err', 'w'),
        env={**os.environ, 'CUDA_VISIBLE_DEVICES': ''})
    try:
        for _ in range(60):
            try: port = open(prof + '/DevToolsActivePort').read().split()[0]; break
            except Exception: await asyncio.sleep(0.25)
        async with aiohttp.ClientSession(trust_env=False) as S:
            async with S.get(f'http://127.0.0.1:{port}/json') as r: tabs = await r.json()
            g = Game()
            g.ws = await S.ws_connect([t for t in tabs if t['type'] == 'page'][0]['webSocketDebuggerUrl'], max_msg_size=0)
            task = asyncio.create_task(g.pump())
            for m in ('Page', 'Runtime', 'Network'): await g.send(m + '.enable')
            await g.send('Network.setCacheDisabled', cacheDisabled=True)
            # The software renderer here counts as a weak card, which would boot every test
            # at Low. Tests keep the normal Auto picture unless GFX names a level; GFX=none = first visit.
            gfx = os.environ.get('GFX', 'auto')
            if gfx != 'none': await g.send('Page.addScriptToEvaluateOnNewDocument', source="try{if(!localStorage.getItem('hanoi36_gfx'))localStorage.setItem('hanoi36_gfx','%s')}catch(e){}" % gfx)
            if not hasattr(sc, 'patched'):
                await g.send('Page.navigate', url=URL + q); print('ready', await g.until('window.ready===true', 90), flush=True)
            try: await sc.run(g)
            finally:
                print('--- console'); [print(l) for l in list(dict.fromkeys(g.logs))[:25]]
            task.cancel()
    finally:
        pr.terminate(); pr.wait(10); shutil.rmtree(prof, ignore_errors=True); print('screenshots:', OUT)
asyncio.run(main())
