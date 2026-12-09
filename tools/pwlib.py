"""pwlib.py — shared playwright (python) launch + server helpers.

node here is v16 (playwright-core needs >=20), so all browser tooling uses the
preinstalled Python playwright 1.65.3 + chromium-1255. GPU farm env when present.
"""
import functools
import http.server
import os
import random
import socket
import socketserver
import subprocess
import tempfile
import threading

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
def _find_chrome():
    """GAME_CHROME env wins; else the first Playwright Chromium under ~/.cache/ms-playwright."""
    if os.environ.get('GAME_CHROME'):
        return os.environ['GAME_CHROME']
    import glob
    base = os.path.expanduser('~/.cache/ms-playwright')
    for sub in ('chrome-linux64/chrome', 'chrome-linux/chrome'):
        hits = sorted(glob.glob(os.path.join(base, 'chromium-*', sub)))
        if hits:
            return hits[-1]
    return 'chromium'


CHROME = _find_chrome()
# GPU rendering: GAME_GPU_LIBS = folder with the matching libGL/Vulkan driver libs (optional)
FARM_ENV = {**os.environ, 'RENDER_ANGLE': 'vulkan'}
if os.environ.get('GAME_GPU_LIBS'):
    FARM_ENV['LD_LIBRARY_PATH'] = os.environ['GAME_GPU_LIBS']


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):  # noqa: D102
        pass


def serve():
    """Static server on a random 4xxxx port. Returns (port, shutdown_fn)."""
    handler = functools.partial(_Quiet, directory=ROOT)
    last = None
    for _ in range(80):
        port = random.randint(40000, 48999)
        try:
            httpd = socketserver.ThreadingTCPServer(('127.0.0.1', port), handler)
        except OSError as e:            # port taken (stale servers on box): retry
            last = e
            continue
        httpd.allow_reuse_address = True
        t = threading.Thread(target=httpd.serve_forever, daemon=True)
        t.start()
        return port, httpd.shutdown
    raise last


def launch(p, w=1280, h=720):
    """p = sync_playwright context manager's playwright object. Tries GPU farm
    env first, falls back to plain headless. Returns (browser, page)."""
    args = ['--no-sandbox', '--disable-dev-shm-usage', f'--window-size={w},{h}']
    last = None
    for env in (FARM_ENV, None):
        try:
            browser = p.chromium.launch(executable_path=CHROME, headless=True,
                                        env=env, args=args)
            page = browser.new_page(viewport={'width': w, 'height': h})
            page.on('console', lambda m: _log(m.type, m.text))
            page.on('pageerror', lambda e: print('  [pageerror]', str(e)[:300]))
            return browser, page
        except Exception as e:  # noqa: BLE001
            last = e
            print('  launch failed, trying fallback:', str(e).split('\n')[0][:160])
    raise RuntimeError(f'chrome launch failed: {last}')


def _log(kind, text):
    if kind == 'error' or '[main]' in text:
        print('  [page]', text[:200])


def open_game(page, port, query='?demo=1', need_city=True, ready_ms=90000):
    page.goto(f'http://127.0.0.1:{port}/index.html{query}',
              wait_until='load', timeout=60000)
    # ready_ms raised by callers on loaded hosts: boot builds the city, loads
    # the CC0 char lib and compiles shaders — minutes under loadavg 20+
    page.wait_for_function('window.ready === true', timeout=ready_ms)
    if need_city:
        page.wait_for_function('window.GH && window.GH.city', timeout=60000)


def loadavg():
    try:
        with open('/proc/loadavg') as f:
            return float(f.read().split()[0])
    except OSError:
        return 0.0


if __name__ == '__main__':
    print('loadavg', loadavg())
    port, shutdown = serve()
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser, page = launch(p, 640, 360)
        try:
            open_game(page, port, query='', need_city=False)
            info = page.evaluate('''() => {
              const GH = window.GH || {};
              return {city: !!GH.city, traffic: !!GH.traffic, weather: !!GH.weather,
                      player: !!GH.player, police: !!GH.police, missions: !!GH.missions,
                      hud: !!GH.hud, audio: !!GH.audio, veh: !!GH.vehicleTypes};
            }''')
            print('modules:', info)
            page.screenshot(path=os.path.join(tempfile.gettempdir(), 'hanoi_smoke.png'))
            print('smoke ok')
        finally:
            browser.close()
    shutdown()