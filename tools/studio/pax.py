"""LOI #56 (GOPY C "Khách phải lên xe thật") automated test for the shared pax system.

Part A — spawn/cleanup sweep: every wired passenger mission must spawn its pax
  at init (exact count, all waiting at the pickup point, grounded, real
  character rigs — custom visuals excepted — and in the scene graph), and
  debug.fail() must dispose every one of them (registry empty).
Part B — ch4m19 full cycle: board (walk + climb + seat behind the driver in
  slot order), ride a turning run (pax stay attached, zero anchor drift),
  alight/reboard through the mission gate, and every GOPY exit path:
  dismount (vehicle gone), player left off the bike > offMax (25 s), death,
  bust. After any exit no pax may remain in 'seat'; cleanup leaves 0.

Run:  python3 tools/studio/play.py tools/studio/pax.py        (log: tee /tmp/qa/pax.txt)
Needs the window.__pax() hook injected by lib.py patched().
"""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

MIDS = [('ch1m2', 1), ('ch1m5', 5), ('ch3m11', 1), ('ch3m15', 1), ('ch4m19', 3),
        ('ch8m37', 1), ('ch8m39', 1), ('ch10m47', 2), ('ch10m48', 2)]

HELPERS = r"""
window.PAXT = {
  gy(x,z){ try { return (GH.city && GH.city.groundY && GH.city.groundY(x,z)) || 0; } catch(e){ return 0; } },
  info(){
    const P = window.__pax(), s = GH.player.state, v = s.vehicle;
    return { riding: !s.onFoot && !!v, onFoot: !!s.onFoot, dead: !!s.dead,
      count: P.length, bust: (GH.police && GH.police.bustedCount) || 0,
      phase: GH.story.debug.info().phase,
      pax: P.map(p => {
        const ad = (p.body && p._sl) ? Math.hypot(p.grp.position.x - p._sl.x, p.grp.position.y - p._sl.y, p.grp.position.z - p._sl.z) : null;
        return { st: p.st, name: p.name || '', slot: p.slot == null ? -1 : p.slot, custom: !!p.custom, rig: !!p.char,
          onBody: !!(p.body && p.grp.parent === p.body),
          body0: !!(p.body && p.veh && p.veh.group && p.body === p.veh.group.children[0]),
          anchorD: ad == null ? null : +ad.toFixed(4), slz: p._sl ? +p._sl.z.toFixed(3) : null,
          ground: Math.abs(p.grp.position.y - window.PAXT.gy(p.grp.position.x, p.grp.position.z)) < 0.01,
          inScene: !!p.grp.parent };
      }) };
  },
  step(sec){ const n = Math.max(1, Math.round(sec*60)); for (let i=0;i<n;i++) __step(1/60); },
  tp(x,z){ const s = GH.player.state, v = s.vehicle, y = window.PAXT.gy(x,z);
    if (v) { v.state.x = x; v.state.z = z; v.state.speed = 0; v.state.vx = 0; v.state.vz = 0;
      if (v.group) { v.group.position.x = x; v.group.position.z = z; v.group.position.y = y; } }
    s.x = x; s.z = z; if (s.onFoot) s.y = y; },
  seatAll(){ return window.__pax().every(p => p.st === 'seat'); },
  seatN(){ return window.__pax().filter(p => p.st === 'seat').length; },
  hold(code, on){ dispatchEvent(new KeyboardEvent(on?'keydown':'keyup', {code:code, key:code.slice(-1).toLowerCase(), bubbles:true})); },
  mount(tries){ for (let i=0;i<(tries||8);i++){ const s=GH.player.state; if(!s.onFoot&&s.vehicle) return true;
    window.PAXT.hold('KeyE',true); window.PAXT.step(0.2); window.PAXT.hold('KeyE',false); window.PAXT.step(0.2); }
    const s=GH.player.state; return !s.onFoot && !!s.vehicle; },
  waitSeat(maxSec){ for (let i=0;i<Math.round((maxSec||10)*60);i++){ window.PAXT.step(1/60); if (window.PAXT.seatAll()) return true; } return window.PAXT.seatAll(); },
  wrap(a){ while(a>Math.PI)a-=2*Math.PI; while(a<-Math.PI)a+=2*Math.PI; return a; },
  stop(maxSec){ const v=GH.player.state.vehicle; if(!v) return -1;
    window.PAXT.hold('Space',true);
    for(let i=0;i<Math.round((maxSec||4)*60);i++){ window.PAXT.step(1/60); if(v.state.speed<1) break; }
    window.PAXT.hold('Space',false); window.PAXT.step(0.1); return +v.state.speed.toFixed(2); },
};
'paxt-ok'
"""

JS_A = r"""(()=>{const id=@MID@;const ok=GH.story.debug.start(id);const s=window.PAXT.info();GH.story.debug.fail();const after=window.__pax().length;return JSON.stringify({id,ok,s,after})})()"""
JS_B0 = r"""(()=>{const id=@MID@;const ok=GH.story.debug.start(id);const P=window.__pax();if(!P.length)return JSON.stringify({ok,err:'nopax'});window.PAXT.tp(P[0].grp.position.x,P[0].grp.position.z);return JSON.stringify({ok,count:P.length,at:[Math.round(P[0].grp.position.x),Math.round(P[0].grp.position.z)]})})()"""
JS_BOARD = r"""(()=>{const seated=window.PAXT.waitSeat(15);const s=window.PAXT.info();return JSON.stringify({seated,s})})()"""
JS_SPIN = r"""(()=>{const v=GH.player.state.vehicle;const h0=v.state.heading;const x0=v.state.x,z0=v.state.z;
window.PAXT.hold('KeyW',true);window.PAXT.hold('KeyA',true);window.PAXT.step(2.5);
window.PAXT.hold('KeyW',false);window.PAXT.hold('KeyA',false);window.PAXT.step(0.5);
const s=window.PAXT.info();const moved=Math.hypot(v.state.x-x0,v.state.z-z0);const dh=Math.abs(window.PAXT.wrap(v.state.heading-h0));
return JSON.stringify({moved:+moved.toFixed(1),dh:+dh.toFixed(2),crashed:!(GH.player.state.onFoot===false&&GH.player.state.vehicle),s})})()"""
JS_ALIGHT = r"""(()=>{const sp=window.PAXT.stop(4);const P=window.__pax();const p=P[0];p.alight({});
const im={st:p.st,onBody:!!(p.body&&p.grp.parent===p.body)};
window.PAXT.step(0.4);const w={st:p.st,onBody:!!(p.body&&p.grp.parent===p.body),inScene:!!p.grp.parent};
const re=window.PAXT.waitSeat(10);const s=window.PAXT.info();
return JSON.stringify({sp,im,w,re,s})})()"""
JS_DISMOUNT = r"""(()=>{window.PAXT.hold('KeyE',true);window.PAXT.step(0.3);window.PAXT.hold('KeyE',false);window.PAXT.step(1.0);
const s=window.PAXT.info();return JSON.stringify(s)})()"""
JS_OFFMAX = r"""(()=>{const r={};r.riding=window.PAXT.mount();r.seated=window.PAXT.waitSeat(10);
if(r.riding&&r.seated){GH.player.state.onFoot=true;window.PAXT.step(27);r.offmax=window.PAXT.info();GH.player.state.onFoot=false;}
return JSON.stringify(r)})()"""
JS_DEATH = r"""(()=>{GH.player.state.dead=true;window.PAXT.step(0.4);const s=window.PAXT.info();GH.player.state.dead=false;GH.player.state.health=100;return JSON.stringify(s)})()"""
JS_BUST = r"""(()=>{GH.police.bustedCount=(GH.police.bustedCount||0)+1;window.PAXT.step(0.3);const s=window.PAXT.info();return JSON.stringify(s)})()"""
JS_CLEAN = r"""(()=>{GH.story.debug.fail();return JSON.stringify({count:window.__pax().length})})()"""


async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    print('helpers', await g.js(HELPERS))
    fails = []
    def bad(m): fails.append(m); print('BAD', m)
    async def js(code, tag):
        r = await g.js(code)
        if not isinstance(r, str) or not r.startswith('{'):
            bad(tag + ' JSERR ' + str(r)[:200]); return None
        return json.loads(r)

    # ---- Part A: spawn/cleanup sweep over every wired passenger mission ----
    for mid, n in MIDS:
        r = await js(JS_A.replace('@MID@', json.dumps(mid)), 'A:' + mid)
        if r is None: continue
        s = r['s']; P = s['pax']
        ck = {'start': r['ok'] is True, 'count': s['count'] == n,
              'wait': all(p['st'] == 'wait' for p in P),
              'rig': all(p['rig'] or p['custom'] for p in P),
              'ground': all(p['ground'] for p in P),
              'scene': all(p['inScene'] for p in P),
              'cleanup': r['after'] == 0}
        bads = [k for k, v in ck.items() if not v]
        print('A', mid, 'want', n, json.dumps(ck), 'OK' if not bads else 'BAD ' + ','.join(bads))
        if bads: bad('A:' + mid + ':' + ','.join(bads) + ' ' + json.dumps(s)[:400])

    # ---- Part B: ch4m19 full boarding cycle ----
    r = await js(JS_B0.replace('@MID@', '"ch4m19"'), 'B0')
    if r is None or r.get('err') or not r['ok']:
        bad('B0 ' + str(r)[:200]); print('FAIL pax', '; '.join(fails)); return
    print('B0 ch4m19 started, 3 pax at', r['at'])

    r = await js("(()=>{const riding=window.PAXT.mount();return JSON.stringify({riding})})()", 'B1')
    if not (r and r['riding']): bad('B1 mount failed ' + str(r)[:120]); print('FAIL pax', '; '.join(fails)); return
    print('B1 mounted')

    r = await js(JS_BOARD, 'B2')
    if not (r and r['seated']): bad('B2 board failed ' + str(r)[:400]); print('FAIL pax', '; '.join(fails)); return
    s = r['s']; P = s['pax']
    slots = sorted(P, key=lambda p: p['slot'])
    zs = [p['slz'] for p in slots]
    ck = {'count': s['count'] == 3, 'seat': all(p['st'] == 'seat' for p in P),
          'onBody': all(p['onBody'] for p in P), 'body0': all(p['body0'] for p in P),
          'anchor': all(p['anchorD'] is not None and p['anchorD'] < 0.001 for p in P),
          'rig': all(p['rig'] for p in P),
          'slots': [p['slot'] for p in slots] == [0, 1, 2],
          'zorder': len(zs) == 3 and zs[0] > zs[1] > zs[2] and (zs[0] - zs[1]) >= 0.39 and (zs[1] - zs[2]) >= 0.39}
    bads = [k for k, v in ck.items() if not v]
    print('B2 seated', json.dumps(ck), 'slots', [p['slot'] for p in slots], 'slz', zs)
    if bads: bad('B2:' + ','.join(bads) + ' ' + json.dumps(s)[:400])

    r = await js(JS_SPIN, 'B3')
    if r:
        s = r['s']
        if r['crashed']:
            # crash dismount: pax must alight immediately (exit-path behaviour), not stay on the bike
            print('B3 CRASH-DISMOUNT — checking pax alighted, remounting')
            if any(p['st'] == 'seat' for p in s['pax']): bad('B3 crash left pax seated ' + json.dumps(s)[:300])
            riding = await js("(()=>{const riding=window.PAXT.mount();return JSON.stringify({riding})})()", 'B3m')
            if not (riding and riding['riding']): bad('B3 remount failed'); print('FAIL pax', '; '.join(fails)); return
            rr = await js(JS_BOARD, 'B3b')
            if not (rr and rr['seated']): bad('B3 reboard failed ' + str(rr)[:300])
        else:
            ck = {'moved': r['moved'] > 3, 'turned': r['dh'] > 0.2,
                  'seat': all(p['st'] == 'seat' for p in s['pax']),
                  'onBody': all(p['onBody'] for p in s['pax']),
                  'anchor': all(p['anchorD'] is not None and p['anchorD'] < 0.05 for p in s['pax'])}
            bads = [k for k, v in ck.items() if not v]
            print('B3 spin moved', r['moved'], 'dh', r['dh'], json.dumps(ck))
            if bads: bad('B3:' + ','.join(bads) + ' ' + json.dumps(s)[:400])
    else: bad('B3 spin no result')

    r = await js(JS_ALIGHT, 'B4')
    if r:
        ck = {'braked': 0 <= r['sp'] < 4,
              'off-now': r['im']['st'] == 'off' and not r['im']['onBody'],
              'walking': r['w']['st'] != 'seat' and not r['w']['onBody'],
              'visible': r['w']['inScene'] is True,
              'reboard': r['re'] is True and all(p['st'] == 'seat' and p['onBody'] for p in r['s']['pax'])}
        bads = [k for k, v in ck.items() if not v]
        print('B4 alight/reboard sp', r['sp'], r['im']['st'], '->', r['w']['st'], '-> re', r['re'], json.dumps(ck))
        if bads: bad('B4:' + ','.join(bads) + ' ' + json.dumps(r)[:400])
    else: bad('B4 alight no result')

    r = await js(JS_DISMOUNT, 'B5')
    if r:
        ck = {'dismounted': r['riding'] is False, 'no-seat': all(p['st'] != 'seat' for p in r['pax'])}
        bads = [k for k, v in ck.items() if not v]
        print('B5 dismount', json.dumps(ck), [p['st'] for p in r['pax']])
        if bads: bad('B5:' + ','.join(bads) + ' ' + json.dumps(r)[:300])
    else: bad('B5 dismount no result')

    r = await js(JS_OFFMAX, 'B6')
    if r:
        if not (r.get('riding') and r.get('seated')):
            bad('B6 remount/reboard failed ' + str(r)[:200])
        else:
            om = r['offmax']; ck = {'no-seat': all(p['st'] != 'seat' for p in om['pax'])}
            bads = [k for k, v in ck.items() if not v]
            print('B6 offMax 27s', json.dumps(ck), [p['st'] for p in om['pax']])
            if bads: bad('B6:' + ','.join(bads) + ' ' + json.dumps(om)[:300])
    else: bad('B6 offmax no result')

    # re-seat through the gate for the death/bust exits
    r = await js(JS_BOARD, 'B7')
    if not (r and r['seated']): bad('B7 reseat failed ' + str(r)[:200])

    r = await js(JS_DEATH, 'B8')
    if r:
        ok = r['count'] == 0 or all(p['st'] != 'seat' for p in r['pax'])
        print('B8 death', 'OK' if ok else 'BAD', 'count', r['count'], [p['st'] for p in r['pax']], 'phase', r['phase'])
        if not ok: bad('B8 death left pax seated ' + json.dumps(r)[:300])
    else: bad('B8 death no result')

    # re-seat again (mission may have survived death) for the bust exit
    r = await js("(()=>{const c=!!window.__cur();if(!c)return JSON.stringify({skip:true});const ok=window.PAXT.waitSeat(10);return JSON.stringify({ok,count:window.__pax().length})})()", 'B9')
    if r and not r.get('skip'):
        if not r['ok']: bad('B9 reseat for bust failed ' + str(r)[:200])
        r = await js(JS_BUST, 'B9b')
        if r:
            ok = r['count'] == 0 or all(p['st'] != 'seat' for p in r['pax'])
            print('B9 bust', 'OK' if ok else 'BAD', 'count', r['count'], [p['st'] for p in r['pax']], 'phase', r['phase'])
            if not ok: bad('B9 bust left pax seated ' + json.dumps(r)[:300])
        else: bad('B9 bust no result')
    elif r and r.get('skip'):
        print('B9 bust skipped — mission already ended by death exit (pax registry empty is itself the pass condition)')

    r = await js(JS_CLEAN, 'B10')
    if r:
        print('B10 cleanup', r)
        if r['count'] != 0: bad('B10 cleanup left ' + str(r['count']) + ' pax')
    else: bad('B10 cleanup no result')

    print('FAIL pax ' + '; '.join(fails) if fails else 'PASS pax')