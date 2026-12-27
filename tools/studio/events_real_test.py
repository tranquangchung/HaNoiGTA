# VIEC code57 #1: street events, the real thing — every kind spawns 10x at 10
# different street spots, must appear 40-160 m away, be completable, pay the
# stated reward and clean itself up. Plus the 220 m walk-away and the timeout.
# Env EVK selects kinds (default: crash stalled snatch). Screenshot at 15 m.
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};"
       "window.__chu=[];new MutationObserver(L=>{for(const m of L)for(const e of m.addedNodes)"
       "if(e.classList&&e.classList.contains('sh-toast'))setTimeout(()=>__chu.push(e.innerText.split('\\n')[0]),0)}"
       ").observe(document.body,{childList:true,subtree:true});"
       # capture at the hud.toast() call itself — the DOM observer misses queued toasts
       "window.__last=[];{const t=GH.hud.toast.bind(GH.hud);GH.hud.toast=(vi,en,c,o)=>{__last.push(vi);return t(vi,en,c,o)}}")

SPOTS = [[505, -200], [599, -184], [475, -246], [723, -432], [413, -122],
         [351, -308], [537, -370], [540, -420], [-246, -888], [661, -556]]
FAR = [-246, -888]         # ~1 km from SPOTS[0]: far past the 220 m line
TIMEOUT = {'snatch': 150, 'crash': 90, 'stalled': 120}
REWARD = {'snatch': 60000, 'crash': 50000, 'stalled': 40000}

def SPAWN(k, x, z):
    return ("(()=>{const s=GH.player.state;GH.player.teleport(%d,%d,0);"
            "for(let i=0;i<6;i++)__step(1/60);const e=GH.events.debugSpawn('%s');"
            "if(!e)return 'NULL';"
            "return JSON.stringify({d:Math.round(Math.hypot(e.mx-s.x,e.mz-s.z))})})()" % (x, z, k))

# completion: drive the event through GH.events.update() only (no rendering)
FIN = {
 'crash': ("(()=>{const s=GH.player.state,m0=s.money||0;const e=GH.events.active;if(!e)return 'NOEV';"
           "s.x=e.x;s.z=e.z;s.speed=0;for(let i=0;i<330;i++)GH.events.update(1/60);"
           "return JSON.stringify({act:!!GH.events.active,dm:(s.money||0)-m0})})()"),
 'stalled': ("(()=>{const s=GH.player.state,m0=s.money||0;const e=GH.events.active;if(!e)return 'NOEV';"
             "s.x=e.x;s.z=e.z;s.speed=0;for(let i=0;i<270;i++)GH.events.update(1/60);"
             "return JSON.stringify({act:!!GH.events.active,dm:(s.money||0)-m0})})()"),
 'snatch': ("(()=>{const s=GH.player.state,m0=s.money||0;let e=GH.events.active;if(!e)return 'NOEV';"
            # the intro leaves the player in a car; a real chaser gets out first
            "if(s.vehicle){PILOT.tap('KeyE');for(let i=0;i<4;i++)__step(1/60);}"
            "if(e.phase==='flee'){s.x=e.thief.x;s.z=e.thief.z;s.attackT=.5;"
            "GH.events.update(1/60);e=GH.events.active;"
            "if(!e)return JSON.stringify({act:false,dm:(s.money||0)-m0,gone:true});}"
            # walk the phases: one update each; the bag lands within reach of the
            # thief so 'down' can flip straight to 'carry' on the same tick
            "for(let k=0;k<3&&e;k++){"
            "if(e.phase==='down'){s.x=e.bag.x;s.z=e.bag.z;GH.events.update(1/60);e=GH.events.active;}"
            "else if(e.phase==='carry'){s.x=e.victim.x;s.z=e.victim.z;GH.events.update(1/60);e=GH.events.active;}"
            "else break}"
            "return JSON.stringify({act:!!GH.events.active,dm:(s.money||0)-m0,"
            "phase:e&&e.phase})})()"),
}

def SHOT15(k):
    # stand 15 m from the marker with a clear line of sight: try 12 directions
    # around the event, keep the best where player, midpoint and the camera
    # point (~5 m behind the player, the follow cam) are free of colliders —
    # a cam parked inside a building renders black
    return ("(()=>{const s=GH.player.state,e=GH.events.active;if(!e)return 'NOEV';"
            "const free=(x,z,r)=>!(GH.city.waterAt&&GH.city.waterAt(x,z))"
            "&&!(GH.city.colliders&&GH.city.colliders.query(x,z,r).length);"
            "let bx=0,bz=0,bs=-1;"
            "for(let i=0;i<12;i++){const a=i/12*2*Math.PI,ux=Math.cos(a),uz=Math.sin(a);"
            "const px=e.mx+ux*15,pz=e.mz+uz*15,cx=e.mx+ux*20,cz=e.mz+uz*20;"
            "const sc=(free(px,pz,1.6)?2:0)+(free((e.mx+cx)/2,(e.mz+cz)/2,1.6)?2:0)"
            "+(free(cx,cz,2.4)?3:0);"
            "if(sc>bs){bs=sc;bx=ux;bz=uz;if(sc===7)break}}"
            "GH.player.teleport(e.mx+bx*15,e.mz+bz*15,Math.atan2(-bx,-bz));"
            # the orbit cam keeps its old yaw on a standing vehicle (the follow
            # only damp-locks while driving), so point it by hand and snap the
            # boom; ~1.2 s of frames settle the render anchor
            "GH.player.camera.yaw=Math.atan2(-bx,-bz);GH.player.camera.snap=true;"
            "for(let i=0;i<70;i++)__step(1/60);"
            "return JSON.stringify({d:Math.round(Math.hypot(GH.player.state.x-e.mx,"
            "GH.player.state.z-e.mz)),sc:bs})})()")

CLEAN = ("(()=>{for(const id of ['sh-toasts','sh-toasts-corner']){"
         "const b=document.getElementById(id);if(b)b.textContent=''}return 1})()")

def CANCEL(k, x, z):
    # spawn, then jump ~900 m away: >220 m must remove the event by itself
    return ("(()=>{if(GH.events.active)GH.events.cancel();"
            "GH.player.teleport(%d,%d,0);for(let i=0;i<6;i++)__step(1/60);"
            "if(!GH.events.debugSpawn('%s'))return 'NULL';"
            # stats is a live object: snapshot the numbers, not the reference
            "const c0=GH.events.stats.cancelled,f0=GH.events.stats.failed;"
            "GH.player.teleport(%d,%d,0);"
            "for(let i=0;i<3;i++)GH.events.update(1/60);"
            "return JSON.stringify({act:!!GH.events.active,"
            "gone:(GH.events.stats.cancelled-c0)+(GH.events.stats.failed-f0),"
            "chu:__chu.splice(0).join(' | ')})})()" % (SPOTS[0][0], SPOTS[0][1], k, FAR[0], FAR[1]))

def TO(k):
    # run the clock out: the event must self-remove (toast read separately —
    # the MutationObserver pushes on a setTimeout, i.e. after this evaluate)
    return ("(()=>{if(GH.events.active)GH.events.cancel();"
            # empty the on-screen toast stack or the new toast goes to the queue
            # and is never inserted into the DOM (observer would miss it)
            "if(!GH.events.debugSpawn('%s'))return 'NULL';__last.splice(0);"
            "GH.events.debugAge(%d+2);GH.events.update(1/60);"
            "return JSON.stringify({r:GH.events.active?'ALIVE':'GONE',chu:__last.join(' | ')})})()" % (k, TIMEOUT[k]))

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    kinds = (os.environ.get('EVK') or 'crash stalled snatch').split()
    fails = 0
    for k in kinds:
        good = 0
        for i, (x, z) in enumerate(SPOTS):
            r = await g.js(SPAWN(k, x, z)); await asyncio.sleep(.05)
            try: d = json.loads(r)['d']; spawn_ok = 37 <= d <= 163
            except Exception: d, spawn_ok = r, False
            if i == 0 and spawn_ok:            # one photo per kind, 15 m away
                # wait out the old toasts (longest lives ~8 s) so the frame
                # shows the event, not leftover news, then empty the stack
                print('SHOT', k, await g.js(SHOT15(k)), flush=True)
                await asyncio.sleep(8.6); await g.js(CLEAN)
                await snap(g, 'ev_' + k)
            f = await g.js(FIN[k]); await asyncio.sleep(.05)
            try:
                fj = json.loads(f); done_ok = (not fj.get('act')) and fj.get('dm') == REWARD[k]
            except Exception: done_ok = False
            ok = spawn_ok and done_ok and not str(f).startswith(('JSERR', 'NOEV', 'STUCK', 'EARLY'))
            good += ok; fails += (not ok)
            if not ok: print('FAIL', k, i, d, f, flush=True)
        # walk-away past 220 m and the timeout, once per kind
        c = await g.js(CANCEL(k, x, z)); await asyncio.sleep(.05)
        t = await g.js(TO(k)); await asyncio.sleep(.05)
        try:
            cj = json.loads(c); tj = json.loads(t)
            cok = (not cj['act']) and cj['gone'] == 1
            tok = tj['r'] == 'GONE' and 'hết thời gian' in tj['chu']
        except Exception: cok = tok = False
        good += cok + tok; fails += (not cok) + (not tok)
        if not cok: print('FAIL220', k, c, flush=True)
        if not tok: print('FAILTO', k, t, chu, flush=True)
        print('%s: %d/%d ok' % (k, good, len(SPOTS) + 2), flush=True)
    print('TONG: %d loi' % fails)