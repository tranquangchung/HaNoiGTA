"""q27_stuck.py — LOI #27 dynamic evidence probe (R17/R18 STUCK census).
Static analysis left three mechanisms; this probe confirms the two dynamic ones:
  MODE=train : teleport the bike onto the Long Bien deck centre (1200,-160,y9)
               and step sim until the centre-railway train passes -> expect
               health 0 with GH.state.impact.kind==='train' (ch4m19 @1285.3,-160
               deterministic death across R7->R18; STUCK is the death-freeze
               artifact, 'by' empty because trains are not city.colliders).
  MODE=pin   : park the bike mid-lane (default 506.6,-109.5 = ch8m39 R18 STUCK
               coord), hold throttle via PILOT.drive, and per 0.5 s sim chunk
               record speed + GH.state.impact + the traffic-stream positions
               within 18 m (honkAt -> honkHook dump). If stream vehicles sit
               ~1 m from a throttling player with speed stuck near 0, gate-1
               hard collision (25_traffic.js) is the empty-'by' pin.
  MODE=drive : free-roam corridor (506,-280)->(506,-60) with the same sampler
               + PILOT.st.crashes (STUCK counter) -> mission-like episode.
Run: MODE=train OUT=/tmp/q27 timeout 90 python3 -u tools/studio/play.py tools/studio/q27_stuck.py
Env: CX/CZ park point (pin), TZ0/TZ1 corridor ends (drive), SECS sim seconds.
"""
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

MODE = os.environ.get('MODE', 'train')
CX = float(os.environ.get('CX', 506.6)); CZ = float(os.environ.get('CZ', -109.5))
TZ0 = float(os.environ.get('TZ0', -280)); TZ1 = float(os.environ.get('TZ1', -60))
SECS = float(os.environ.get('SECS', 25))
T0 = time.time()
def el(): return 't=%.0fs ' % (time.time() - T0)

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true}); void 0")
    # read-only traffic-stream position dump: honkAt(x,z,r) -> honkHook cb per vehicle
    await g.js("window.__hk=[];GH.traffic.honkHook((k,x,z)=>{window.__hk.push([k,+x.toFixed(1),+z.toFixed(1)]);});1")

    async def tele(x, z, y=None):
        js = ("(()=>{try{const p=GH.player.state,v=p.vehicle;if(!v)return 'NOVEH';"
              "v.state.x=%s;v.state.z=%s;v.state.speed=0;v.state.vx=0;v.state.vz=0;p.x=%s;p.z=%s;"
              % (x, z, x, z))
        if y is not None: js += "v.state.y=%s;p.y=%s;" % (y, y)
        return await g.js(js + "return 'OK';}catch(e){return 'ERR '+e.message;}})()")

    async def samp():
        return json.loads(await g.js("JSON.stringify({x:+GH.player.state.x.toFixed(1),z:+GH.player.state.z.toFixed(1),"
            "y:+GH.player.state.y.toFixed(1),s:+(GH.player.state.vehicle?GH.player.state.vehicle.state.speed:0).toFixed(2),"
            "hp:GH.player.state.health|0,imp:GH.state.impact?[GH.state.impact.kind,+GH.state.impact.speed.toFixed(1)]:null,"
            "cr:PILOT.st.crashes|0})"))

    async def chunk(n=30):
        await g.js("for(let i=0;i<%d;i++)__step(1/60);1" % n)

    async def dump(px, pz):
        await g.js("window.__hk.length=0;GH.traffic.honkAt(%s,%s,30);1" % (px, pz))
        hk = json.loads(await g.js("JSON.stringify(window.__hk)"))
        ped = json.loads(await g.js("(()=>{const P=GH.traffic.peds||[];return JSON.stringify(P.filter(p=>p&&Math.hypot((p.x||0)-(%s),(p.z||0)-(%s))<15).map(p=>[+(p.x||0).toFixed(1),+(p.z||0).toFixed(1)]).slice(0,6));})()" % (px, pz)))
        lt = await g.js("(()=>{try{return JSON.stringify(GH.traffic.lightsAt(%s,%s)||null);}catch(e){return 'ERR';}})()" % (px, pz))
        return hk, ped, lt

    if MODE == 'train':
        print(await tele(1200, -160, 9.1))
        for i in range(96):                      # 48 s sim covers pass 1 (off 18, dur 16)
            await chunk()
            s = await samp()
            ts = json.loads(await g.js("JSON.stringify(GH.traffic.trainState())"))
            if i % 4 == 0 or s['hp'] < 100 or (ts.get('active') and abs(ts['x'] - 1200) < 80):
                print(el(), 'sim=%.1f' % (i * .5), json.dumps(s), 'train=' + json.dumps(ts))
            if s['hp'] < 100:
                print(el(), 'DEATH on deck:', json.dumps(s)); return
        print(el(), 'NO DEATH in 48 s sim — lethality hypothesis wrong')
        return

    # pin / drive: throttle-hold sampler with traffic dump on slow episodes
    if MODE == 'drive':
        print(await tele(506, TZ0))
    else:
        print(await tele(CX, CZ))
    speeds, imps, snaps, lastcr = [], {}, [], 0
    for i in range(int(SECS * 2)):
        await g.js("PILOT.drive({x:506,z:%s},13,2)" % TZ1)
        await chunk()
        s = await samp()
        speeds.append(s['s'])
        if s['imp']: imps[s['imp'][0]] = imps.get(s['imp'][0], 0) + 1
        if s['cr'] != lastcr:
            print(el(), 'STUCK@', json.dumps(s)); lastcr = s['cr']
        if s['s'] < 3 and len(snaps) < 6:
            hk, ped, lt = await dump(s['x'], s['z'])
            near = min([__import__('math').hypot(v[1] - s['x'], v[2] - s['z']) for v in hk], default=99)
            snaps.append({'x': s['x'], 'z': s['z'], 's': s['s'], 'imp': s['imp'], 'cr': s['cr'],
                          'peds15': ped, 'lights': lt, 'nearestStream': round(near, 2), 'stream30': hk[:6]})
        if i % 10 == 0:
            print(el(), 'sim=%.1f' % (i * .5), json.dumps(s))
    print(el(), 'SUMMARY mode=%s sim=%.1fs min_s=%.2f max_s=%.2f mean_s=%.2f stuck_chunks=%d impacts=%s'
          % (MODE, SECS, min(speeds), max(speeds), sum(speeds) / len(speeds), sum(1 for v in speeds if v < .6), json.dumps(imps)))
    for sn in snaps: print('SLOW@', json.dumps(sn, ensure_ascii=False))