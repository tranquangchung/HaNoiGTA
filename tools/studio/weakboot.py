"""weakboot.py - code111: first visit on a weak card (SwiftShader here) must boot
at Low without saving anything; a saved player choice must win over detection."""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
N = [0, 0]
def ck(name, ok, got=''):
    N[0] += 1; N[1] += bool(ok); print('PASS' if ok else 'FAIL', name, got, flush=True)

async def run(g):
    await patched(g, os.environ['GAME'])
    r = await g.js("JSON.stringify([GH.addons.find(a=>a.id==='perf').quality, localStorage.getItem('hanoi36_gfx')])")
    ck('weak GPU first visit: boots at Low, saves nothing', r == '["low",null]', r)
    await g.js("localStorage.setItem('hanoi36_gfx','high');1")
    await g.send('Page.navigate', url=os.environ['GAME'])
    await asyncio.sleep(1); await g.until('window.ready===true', 90)
    r = await g.js("GH.addons.find(a=>a.id==='perf').quality")
    ck('saved choice High beats weak-GPU detection', r == 'high', r)
    ck('no exceptions', not [l for l in g.logs if l.startswith('EXC')], g.logs[:2])
    print('== weakboot: %d/%d %s' % (N[1], N[0], 'PASS' if N[0] == N[1] else 'FAIL'))