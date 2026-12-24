# LOI #31 proof: playable Lan (addons/duo.js) is gone — Minh is the only character.
# B  fresh browser (boot 1): nothing duo-ish — no hanoi36_duo, no GH.duo, no duo addon.
# A  old duo-era save, Lan active (boot 2): wallets merge into Minh ONCE
#    (50000 main + 100000 inactive = 150000), hanoi36_duo deleted, Minh's saved
#    spot/health replayed at start, KeyC does nothing.
# Then IN-PAGE via the boot-time loadSave() hook (no more boots):
# A2 re-run after merge -> money stays 150000 (merge never repeats, key stays gone)
# C1 corrupt duo '{oops' -> key dropped, money 777 kept
# C2 chars-less duo '{"v":1}' -> key dropped, money 888 kept
# D  duo save with NO main save -> merged wallets still land (100000+50000=150000)
# Run: OUT=/tmp/q31 timeout 90 python3 -u tools/studio/play.py tools/studio/q31_duosave.py
import asyncio, base64, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
T0 = time.time()
def el(): return 't=%.0fs ' % (time.time() - T0)
N = [0, 0]
def ck(name, ok, extra=''):
    N[0 if ok else 1] += 1
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:160] if extra else ''), flush=True)

MINH = {'x': 601.5, 'z': -342.25, 'heading': 1.25, 'health': 64, 'money': 100000, 'riding': False, 'vType': 'scooter'}
LAN = {'x': 100.0, 'z': 100.0, 'heading': 0.0, 'health': 88, 'money': 50000, 'riding': False, 'vType': 'scooter'}
MINH2 = {'x': -52.5, 'z': 210.75, 'heading': 0.5, 'health': 100, 'money': 100000, 'riding': False, 'vType': 'scooter'}

async def patched(g, url):
    """lib.patched + window.__loadSave hook so migration can be re-run in-page"""
    await g.send('Fetch.enable', patterns=[{'urlPattern': '*src/main.js*', 'requestStage': 'Response'}, {'urlPattern': '*addons/story.js*', 'requestStage': 'Response'}])
    async def pump():
        while True:
            d = await g.fq.get(); rid = d['requestId']
            b = await g.send('Fetch.getResponseBody', requestId=rid)
            t = base64.b64decode(b['body']).decode() if b.get('base64Encoded') else b['body']
            if 'main.js' in d['request']['url']:
                t += '\nwindow.__step=step;window.__render=()=>{ctx.zoom=ctx.zoom;frame(performance.now());};window.__loadSave=loadSave;'
            else:
                assert 'ctx.story = api;' in t
                t = t.replace('ctx.story = api;', 'ctx.story = api; window.__cur=()=>cur;', 1)
            await g.send('Fetch.fulfillRequest', requestId=rid, responseCode=200, responseHeaders=[{'name': 'Content-Type', 'value': 'text/javascript'}], body=base64.b64encode(t.encode()).decode())
    asyncio.create_task(pump())
    await g.send('Page.addScriptToEvaluateOnNewDocument', source='(()=>{const r=window.requestAnimationFrame.bind(window);window.__run=true;const q=[];window.requestAnimationFrame=(f)=>{if(window.__run)return r(f);q.length=0;q.push(f);return 0;};window.__one=()=>{const f=q.pop();if(f)f(performance.now());};})();')
    await g.send('Page.navigate', url=url)
    assert await g.until('window.ready===true', 80), 'boot timeout'
    await g.js(open(os.path.dirname(os.path.abspath(__file__)) + '/pilot.js').read())

def seed(save=None, duo=None):
    js = 'localStorage.clear(); '
    if save is not None:
        js += 'localStorage.setItem("hanoi36_save", %s); ' % json.dumps(json.dumps(save))
    if duo is not None:
        raw = duo if isinstance(duo, str) else json.dumps(duo)
        js += 'localStorage.setItem("hanoi36_duo", %s); ' % json.dumps(raw)
    return js + 'void 0;'

async def st(g):
    r = await g.js('''JSON.stringify({
      x:GH.player.state.x, z:GH.player.state.z, hp:GH.player.state.health, m:GH.player.state.money,
      duo:localStorage.getItem("hanoi36_duo"), sv:JSON.parse(localStorage.getItem("hanoi36_save")||"null"),
      duoAdd:GH.addons.some(function(a){return a.id==="duo";}), ghDuo:!!GH.duo})''')
    assert not str(r).startswith('JSERR'), r
    return json.loads(r)

async def run(g):
    await patched(g, os.environ['GAME'])
    print(el() + 'boot1 ready', flush=True)
    # ---- B: fresh browser — nothing duo-ish exists ----
    b0 = await st(g)   # 50_hud.js may write {lang,muted} prefs to the shared key at boot — fine
    ck('B fresh boot: no duo key, no GH.duo, no duo addon, no money invented',
       b0['duo'] is None and b0['ghDuo'] is False and b0['duoAdd'] is False
       and 'money' not in (b0['sv'] or {}), b0)
    # ---- A: seed an old duo-era save (Lan active), then real reload ----
    await g.js(seed({'money': 50000, 'done': [], 'lang': 'vi'},
                    {'v': 1, 'active': 'lan', 'chars': {'minh': MINH, 'lan': LAN}}))
    await g.send('Page.navigate', url=os.environ['GAME'])
    assert await g.until('window.ready===true', 80), 'boot2 timeout'
    print(el() + 'boot2 ready (migration ran at boot)', flush=True)
    a = await st(g)
    ck('A duo key deleted at boot', a['duo'] is None, a['duo'])
    ck('A wallets merged once into main save: 150000', (a['sv'] or {}).get('money') == 150000, a['sv'])
    ck('A state money = 150000 (active wallet not double-counted)', a['m'] == 150000, a['m'])
    ck('A no duo addon, GH.duo gone', a['duoAdd'] is False and a['ghDuo'] is False, a)
    # gate + ghStart + hp read in ONE sync eval: a pending rAF frame (or passive
    # regen, +2.5 hp/s) would otherwise blur the replayed 64 before we read it
    hp0 = json.loads(await g.js('(()=>{window.__run=false; ghStart(); return JSON.stringify({hp:GH.player.state.health});})()'))
    p = json.loads(await g.js('(()=>{for(let i=0;i<30;i++)__step(1/60);const s=GH.player.state;return JSON.stringify({x:s.x,z:s.z});})()'))
    ck('A starts at Minh saved spot (601.5,-342.25), not Lan (100,100)',
       abs(p['x'] - 601.5) < 0.5 and abs(p['z'] + 342.25) < 0.5, p)
    ck('A Minh health 64 replayed (not 100, not Lan 88)', hp0['hp'] == 64, hp0)
    b4 = json.loads(await g.js('JSON.stringify({x:GH.player.state.x,z:GH.player.state.z,h:GH.player.state.heading,m:GH.player.state.money})'))
    await g.key('KeyC'); await g.js('for(let i=0;i<60;i++)__step(1/60)')
    aft = json.loads(await g.js('JSON.stringify({x:GH.player.state.x,z:GH.player.state.z,h:GH.player.state.heading,m:GH.player.state.money,ghDuo:!!GH.duo})'))
    ck('A KeyC dead: nothing moves, no character switch',
       abs(aft['x'] - b4['x']) < 0.01 and abs(aft['z'] - b4['z']) < 0.01
       and aft['m'] == b4['m'] and abs(aft['h'] - b4['h']) < 0.01 and aft['ghDuo'] is False, (b4, aft))
    # ---- in-page re-runs of the SAME boot-time loadSave() (no more boots) ----
    await g.js('window.__loadSave(); void 0')
    a2 = await st(g)
    ck('A2 loadSave re-run: money stays 150000, duo key stays gone',
       (a2['sv'] or {}).get('money') == 150000 and a2['m'] == 150000 and a2['duo'] is None, a2)
    await g.js(seed({'money': 777, 'lang': 'vi'}, '{oops not json') + 'window.__loadSave(); void 0')
    c1 = await st(g)
    ck('C1 corrupt duo dropped, money 777 kept',
       c1['duo'] is None and c1['m'] == 777 and (c1['sv'] or {}).get('money') == 777, c1)
    await g.js(seed({'money': 888, 'lang': 'vi'}, '{"v":1}') + 'window.__loadSave(); void 0')
    c2 = await st(g)
    ck('C2 chars-less duo dropped, money 888 kept',
       c2['duo'] is None and c2['m'] == 888 and (c2['sv'] or {}).get('money') == 888, c2)
    await g.js(seed(None, {'v': 1, 'active': 'minh', 'chars': {'minh': MINH2, 'lan': LAN}}) + 'window.__loadSave(); void 0')
    d0 = await st(g)
    ck('D no main save: merged wallets still land (100000+50000)',
       d0['m'] == 150000 and (d0['sv'] or {}).get('money') == 150000 and d0['duo'] is None, d0)
    await g.shot('q31_end')
    print(el() + 'q31_duosave done: pass=%d fail=%d' % (N[0], N[1]), flush=True)