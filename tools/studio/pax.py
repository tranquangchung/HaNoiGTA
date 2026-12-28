"""LOI #56 (GOPY C "Khách phải lên xe thật") automated test for the shared pax system.

Part A — spawn/cleanup sweep: every wired passenger mission must spawn its pax
  at init (exact count, all waiting at the pickup point, grounded, real
  character rigs — custom visuals excepted — and in the scene graph), and
  debug.fail() must dispose every one of them (registry empty).
Part B — ch4m19 full cycle: board (walk + climb + seat — grandma/mom tandem
  behind the driver, little brother IN FRONT per GOPY 23/12), ride a turning
  run (pax stay attached, zero anchor drift), alight/reboard through the
  mission gate, and every GOPY exit path: dismount (vehicle gone), player left
  off the bike > offMax (25 s), death, bust. After any exit no pax may remain
  in 'seat'; cleanup leaves 0. B1cam: right after mounting the camera must sit
  BEHIND the vehicle (attachVehicle sets yaw = heading, GOPY 23/12) — geometry
  check + paxcam-mount.jpg.
Part C — side-view photo for every passenger mission: paxside-<mid>.jpg in $OUT,
  camera parked on the vehicle's RIGHT side (yaw = heading + pi/2, the side
  pax board from). GOPY rule: each shot self-viewed; ch4m19 must show all 3
  riders touching their seats (no one floating off the tail).

Run:  OUT=/tmp/qa/paxshots python3 tools/studio/play.py tools/studio/pax.py
      (log: tee /tmp/qa/pax.txt — OUT required, photos land in $OUT)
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
          front: !!p.front, vhz: (p.veh && p.veh.dims && p.veh.dims.hz) || null,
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
  waitSeat(maxSec){ for (let i=0;i<Math.round((maxSec||10)*60);i++){ if (i%15===0 && GH.story.debug.info().phase==='talk') window.PAXT.clearTalk(12); window.PAXT.step(1/60); if (window.PAXT.seatAll()) return true; } return window.PAXT.seatAll(); },
  tapEnter(){ window.PAXT.hold('Enter',true); window.PAXT.hold('Enter',false); },
  // Dialog-gated boarding only advances on Enter (ch8m39: intro talk, then the
  // ownerMeet talk before startFlee boards the dog); chain missions seat ONE
  // customer at a time (ch1m5 taxi_chain5), so the photo gate is seatN() >= n.
  waitN(n,maxSec){ for (let i=0;i<Math.round((maxSec||12)*4);i++){
    const ph = GH.story.debug.info().phase;
    if (ph === 'talk' || ph === 'meet') window.PAXT.tapEnter();
    window.PAXT.step(0.25);
    if (window.PAXT.seatN() >= n) return true; }
    return window.PAXT.seatN() >= n; },
  // An open talk PAUSES the sim (openTalk sets state.paused), and irpApply only
  // runs unpaused — so state.rx/rz keep a stale anchor and camera.update orbits
  // the old position (probe 23/12: paxside-ch1m2 shot an empty street 300m
  // away). Choice dialogs (taxi_map legs) are not Enter-closable either: they
  // need Digit1-3. clearTalk drains both before any photo is taken.
  clearTalk(n){ for (let i=0;i<(n||10);i++){
    if (GH.story.debug.info().phase !== 'talk') return true;
    window.PAXT.tapEnter();
    window.PAXT.hold('Digit1',true); window.PAXT.hold('Digit1',false);
    window.PAXT.step(0.25); }
    return GH.story.debug.info().phase !== 'talk'; },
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
# Part C board gate: waitN taps Enter through talk/meet dialogs (ch8m39 dog)
# and accepts seatN() >= NEED (ch1m5 taxi_chain5 seats ONE customer at a time,
# so its photo gate is 1, not 5).
JS_BOARD2 = r"""(()=>{const seated=window.PAXT.waitN(@NEED@,15);const s=window.PAXT.info();return JSON.stringify({seated,s})})()"""
JS_SPIN = r"""(()=>{const v=GH.player.state.vehicle;const h0=v.state.heading;const x0=v.state.x,z0=v.state.z;
window.PAXT.hold('ArrowUp',true);window.PAXT.hold('ArrowLeft',true);window.PAXT.step(2.5);
window.PAXT.hold('ArrowUp',false);window.PAXT.hold('ArrowLeft',false);window.PAXT.step(0.5);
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
# Part C: start mission, park the player AND their scooter (GH.startVehicle,
# the one spawned at startGame) right next to the pickup pax so KeyE mounts it.
JS_C0 = r"""(()=>{const id=@MID@;const ok=GH.story.debug.start(id);const P=window.__pax();if(!P.length)return JSON.stringify({ok,err:'nopax'});
const px=P[0].grp.position.x,pz=P[0].grp.position.z;window.PAXT.tp(px,pz);
const v=GH.startVehicle,s=GH.player.state;
if(v&&s.onFoot){v.state.x=px+1.0;v.state.z=pz;v.state.speed=0;v.state.vx=0;v.state.vz=0;v.state.heading=0;
const y=window.PAXT.gy(px+1.0,pz);if(v.group){v.group.position.x=px+1.0;v.group.position.z=pz;v.group.position.y=y;v.group.rotation.y=0;}}
return JSON.stringify({ok,count:P.length,at:[Math.round(px),Math.round(pz)],veh:!!v})})()"""
JS_C1 = r"""(()=>{const riding=window.PAXT.mount();return JSON.stringify({riding})})()"""
# Side-view camera: orbit offset is -(sin yaw*cp, sp, cos yaw*cp)*dist, so
# yaw = heading + pi/2 parks the camera on the vehicle's right side (the side
# pax board from, bp: rx=-cos hd, rz=sin hd). Rig fields live on player.camera
# (main.js:877); the THREE camera position lands after the next frame() update.
JS_CSIDE = r"""(()=>{const v=GH.player.state.vehicle;if(!v)return JSON.stringify({err:'noveh'});
const c=GH.player.camera;c.yaw=v.state.heading+Math.PI/2;c.pitch=0.2;c.dist=5.4;c.snap=true;
return JSON.stringify({ok:true})})()"""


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
    # __one() is a no-op here: the rAF queue is empty because PILOT.frames drives
    # physics through __step/__render, never through the gated rAF (probe
    # 23/12: six __one() calls left rx/rz frozen at the spawn anchor). Whole
    # frames therefore come from window.__render() (direct frame() call,
    # lib.py patch); the real sleeps give each frame a non-zero dt so the
    # camera anchor/look smoothing converges before we measure or shoot.
    async def settle(n=4, dt=0.12):
        for _ in range(n):
            await g.js('window.__render()')
            await asyncio.sleep(dt)

    # PAX_PART splits the slow run over browsers: 'ab' = parts A+B only,
    # 'i/n' = part C for every n-th mission; unset = everything in one page.
    part = os.environ.get('PAX_PART', '')
    ci, cn = map(int, part.split('/')) if '/' in part else (0, 1)
    async def part_ab():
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

        # The game starts already riding, so mount() alone never mounts anything.
        # Get off, look the wrong way, get on: that is the case B1cam checks.
        r = await js("(()=>{const P=window.PAXT,s=GH.player.state;if(!s.onFoot){P.stop(4);P.hold('KeyE',true);P.step(.2);P.hold('KeyE',false);P.step(.2)}"
                     "const off=!!s.onFoot;GH.player.camera.yaw+=2.5;const riding=off&&P.mount();return JSON.stringify({off,riding})})()", 'B1')
        if not (r and r['riding']): bad('B1 mount failed ' + str(r)[:120]); print('FAIL pax', '; '.join(fails)); return
        print('B1 mounted')

        # B1cam: right after mounting the camera must sit BEHIND the vehicle (GOPY
        # 23/12: ~1s from behind so the pax are visible; attachVehicle now snaps
        # yaw = heading). PAXT.step drives __step (physics only) — the camera
        # update lives in frame() (main.js:878). Settle with window.__render():
        # the old __one() pump is a no-op here (empty rAF queue, probe 23/12) and
        # left rx/rz at the spawn anchor, measuring a camera 318m away.
        await settle()
        r = await js("(()=>{const v=GH.player.state.vehicle,p=v.state,c=GH.camera,h=p.heading;"
                     "const dx=c.position.x-p.x,dz=c.position.z-p.z;"
                     "return JSON.stringify({fwd:+(dx*Math.sin(h)+dz*Math.cos(h)).toFixed(2),side:+(-dx*Math.cos(h)+dz*Math.sin(h)).toFixed(2)})})()", 'B1cam')
        if r:
            ck = {'behind': r['fwd'] < -1.0, 'near-axis': abs(r['side']) < 2.5}
            bads = [k for k, v in ck.items() if not v]
            print('B1cam', 'fwd', r['fwd'], 'side', r['side'], json.dumps(ck))
            if bads: bad('B1cam:' + ','.join(bads) + ' ' + json.dumps(r))
        else: bad('B1cam no result')
        await snap(g, 'paxcam-mount')

        r = await js(JS_BOARD, 'B2')
        if not (r and r['seated']): bad('B2 board failed ' + str(r)[:400]); print('FAIL pax', '; '.join(fails)); return
        s = r['s']; P = s['pax']
        slots = sorted(P, key=lambda p: p['slot'])
        byname = {p['name']: p for p in P}
        zB, zM, zE = byname['Bà']['slz'], byname['Mẹ']['slz'], byname['Em trai']['slz']
        vhz = next((p['vhz'] for p in P if p['vhz']), None)
        # GOPY 23/12 seating: Em trai front:true sits AHEAD of the driver anchor
        # (largest slz); Bà/Mẹ stay tandem behind. 'no-float' is the counter-proof
        # for the old bug (slot 2 parked Em at z -1.34, floating past the scooter
        # tail hz 0.82): every anchor must stay within hz + 0.15 of the body.
        ck = {'count': s['count'] == 3, 'seat': all(p['st'] == 'seat' for p in P),
              'onBody': all(p['onBody'] for p in P), 'body0': all(p['body0'] for p in P),
              'anchor': all(p['anchorD'] is not None and p['anchorD'] < 0.001 for p in P),
              'rig': all(p['rig'] for p in P),
              'slots': [p['slot'] for p in slots] == [0, 1, 2],
              'front': byname['Em trai']['front'] is True and zE > zB > zM,
              'rear-gap': (zB - zM) >= 0.39,
              'no-float': vhz is not None and all(abs(p['slz']) <= vhz + 0.15 for p in P)}
        bads = [k for k, v in ck.items() if not v]
        print('B2 seated', json.dumps(ck), 'slots', [p['slot'] for p in slots],
              'slz', {p['name']: p['slz'] for p in P}, 'vhz', vhz)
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

        return True

    if '/' not in part:
        if not await part_ab(): return   # part_ab printed its own FAIL line
    if part == 'ab':
        print('FAIL pax ' + '; '.join(fails) if fails else 'PASS pax'); return

    # ---- Part C: side-view photo for every passenger mission (GOPY 23/12) ----
    # Photos land in $OUT/paxside-<mid>.jpg; each must be self-viewed. ch4m19
    # is the acceptance shot: all 3 riders touching their seats (Bà/Mẹ tandem
    # behind the driver, Em trai up front). settle() drives whole frames via
    # window.__render() so the side-view rig actually lands before the shot.
    for mid, n in MIDS[ci::cn]:
        r = await js(JS_C0.replace('@MID@', json.dumps(mid)), 'C0:' + mid)
        if r is None or r.get('err') or not r['ok']:
            bad('C0:' + mid + ' ' + str(r)[:200]); continue
        r = await js(JS_C1, 'C1:' + mid)
        if not (r and r['riding']):
            bad('C1:' + mid + ' mount failed ' + str(r)[:120]); continue
        need = 1 if mid == 'ch1m5' else n
        r = await js(JS_BOARD2.replace('@NEED@', str(need)), 'C2:' + mid)
        if not (r and r['seated']):
            bad('C2:' + mid + ' board failed ' + str(r)[:200]); continue
        # Drain any story dialog before the photo: an open talk pauses the sim,
        # which freezes state.rx/rz at a stale anchor and points the camera at
        # an empty street (ch1m2). settle() below then runs unpaused frames so
        # the anchor and the side rig converge.
        ct = await js("(()=>{const ok=window.PAXT.clearTalk(10);return JSON.stringify({ok,phase:GH.story.debug.info().phase})})()", 'C2t:' + mid)
        if not (ct and ct['ok']):
            bad('C2t:' + mid + ' dialog stuck ' + str(ct)[:120]); continue
        seated = sum(1 for p in r['s']['pax'] if p['st'] == 'seat')
        r = await js(JS_CSIDE, 'C3:' + mid)
        if not (r and r.get('ok')):
            bad('C3:' + mid + ' camera ' + str(r)[:120]); continue
        # Longer settle than B1cam: missions whose last talk just closed leave
        # the camera at the talk close-up, and the side rig only lerps out from
        # there (~2s of frames). 4 frames caught ch8m37 mid-transition inside
        # the driver torso; 12 x 0.15 lets the rig land on its true side.
        await settle(12, 0.15)
        await snap(g, 'paxside-' + mid)
        r = await js(JS_CLEAN, 'C4:' + mid)
        if not r or r['count'] != 0: bad('C4:' + mid + ' cleanup ' + str(r)[:120])
        print('C', mid, 'seated', seated, '/', n, '-> paxside-' + mid + '.jpg')

    print('FAIL pax ' + '; '.join(fails) if fails else 'PASS pax')