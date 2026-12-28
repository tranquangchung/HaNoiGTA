# LOI #57 (GOPY D) verification — UPDATED (VIEC code91) for the always-visible
# phone: the old bottom-left #sh-feed Facebook board is GONE; phone.js docks a
# compact phone in its place (#ph-root: fixed left:14 bottom:14, 176px wide,
# 150px tall under the max-height:700 media query). Coverage:
#   A) dock geometry at 1280x660: fixed frame left:14 bottom:14, ~176 px wide,
#      compact height, clock + newest-post row + app icons rendered.
#   B) GH.feed.post lands as the dock's newest-post row (dock re-renders at
#      once), dock stays compact inside the frame.
#   C) story panel hidden once all 50 missions are done (grap_tut one-shot talk
#      silenced); a REAL story mission (ch1m1) + a Grap order dock in their
#      places — odd jobs are gone (40_missions DEFS empty, VIEC code43 B).
#   D) story mission RUNNING: dock stays visible (gameplay), #st-panel docked
#      under the cluster, free board hidden — one objective panel at a time.
#   E) pairwise overlap sweep (<=2px tolerance) among ALL visible HUD panels
#      incl. #ph-root and #grapOffer at 1280x660 / 1366x768 / 1920x1080, idle
#      AND story+grap states — the dock never covers mission board, map,
#      speedometer or toasts at any measured size.
#   F) dock hides for pause / shop / big map / story TALK and returns after
#      each (ẩn/hiện đúng lúc hội thoại).
#   G) dock still visible while driving (mounted, speedo live).
#   H) no uncaught exceptions for the whole run.
# 49 checks. Screenshots (OUT): phone_idle / phone_story / phone_driving
# _1280x660, mission2_1280x660 (C, taxi), mission_1280x660 (E, train),
# phone/mission per size.
# Run: SIZE=1280,660 OUT=../anh timeout 200 python3 tools/studio/play.py tools/studio/hud57_test.py
import asyncio, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # patched, snap — importing patched marks this module self-navigating

R = []
T0 = time.time()

def ck(name, ok, extra=''):
    ok = bool(ok)
    R.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:200] if extra else '')
          + ' [t+%ds]' % (time.time() - T0), flush=True)

async def J(g, js, tag):
    raw = await g.js(js)
    if raw is None or (isinstance(raw, str) and raw.startswith('JSERR')):
        print(tag, 'JSERR', str(raw)[:300], flush=True); return None
    if isinstance(raw, str) and raw and raw[0] in '{[':
        try: return json.loads(raw)
        except Exception: pass
    return raw

async def step(g, n=30): await g.js('for(let i=0;i<%d;i++)__step(1/60);1' % n)

# story.js panelTick (which shows/hides #st-panel) runs ONLY inside story.frame,
# which __step does not call — after any load/reset/start, drain frames so the
# panel DOM matches state (run 1: C0 saw a stale 'block', D3 a stale 'none').
async def frames(g, n=6):
    await g.js('for(let k=0;k<%d;k++)PILOT.frames(0.5);1' % n)
    await asyncio.sleep(.1)

async def metrics(g, w, h):
    await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
    await asyncio.sleep(.5)
    await g.js('window.__one();window.__one();1')
    await asyncio.sleep(.25)

# visible-panel rects; pairwise intersection >2px on both axes = overlap.
# VIEC code91: #sh-feed/#sh-phay are gone — #ph-root (the docked phone) takes
# the board's slot in the list; everything else is unchanged.
SWEEP = """(()=>{
  const ids=['sh-money','sh-clock','sh-heat','sh-health','sh-stamina','sh-race','sh-mission',
             'st-panel','ph-root','sh-toasts','sh-toasts-corner','sh-mapwrap','sh-spdwrap',
             'grapOffer'];
  const rr={};
  const put=(k,e)=>{if(!e)return;const r=e.getBoundingClientRect();
    if(r.width>1&&r.height>1)rr[k]={l:r.left,t:r.top,r:r.right,b:r.bottom};};
  for(const id of ids)put(id,document.getElementById(id));
  put('sh-tr',document.querySelector('.sh-tr'));
  const ks=Object.keys(rr),hits=[];
  for(let i=0;i<ks.length;i++)for(let j=i+1;j<ks.length;j++){
    const a=rr[ks[i]],b=rr[ks[j]];
    const w=Math.min(a.r,b.r)-Math.max(a.l,b.l),h=Math.min(a.b,b.b)-Math.max(a.t,b.t);
    if(w>2&&h>2)hits.push(ks[i]+'x'+ks[j]+':'+Math.round(w)+'x'+Math.round(h));}
  return {vis:ks,hits};})()"""

# phone dock state: frame rect + dock class + clock + newest-post row + icons
PHONEGEOM = """(()=>{const e=document.getElementById('ph-root');if(!e)return null;
  const f=e.querySelector('.ph-frame'),r=(f||e).getBoundingClientRect();
  return {disp:getComputedStyle(e).display,dock:e.classList.contains('dock'),
    l:r.left,t:r.top,b:r.bottom,w:r.width,h:r.height,ih:innerHeight,
    clock:(e.querySelector('.ph-dclock')||{}).textContent||'',
    post:(e.querySelector('.ph-dpost .tx')||{}).textContent||'',
    icons:e.querySelectorAll('.ph-dicons span').length};})()"""

# story panel dock state + free-board visibility
STGEO = """(()=>{const p=document.getElementById('st-panel');if(!p)return null;
  const r=p.getBoundingClientRect(),cs=getComputedStyle(p);
  const tl=document.querySelector('.sh-tl').getBoundingClientRect();
  return {disp:cs.display,t:r.top,l:r.left,b:r.bottom,tlB:tl.bottom,
    mDisp:getComputedStyle(document.getElementById('sh-mission')).display};})()"""

PHDISP = "getComputedStyle(document.getElementById('ph-root')).display"
# one-shot probe of every blocked() input + the dock display (F-section debug)
PSTATE = """(()=>{try{return JSON.stringify({p:GH.state.paused,s:GH.state.started,
  shop:GH.hud.shopIsOpen(),bm:!!GH.hud.bigMapOpen,mm:!!(GH.mmenu&&GH.mmenu.isOpen),
  ph:GH.story.debug.info().phase,pb:!!(GH.phay&&GH.phay.busy&&GH.phay.busy()),
  disp:getComputedStyle(document.getElementById('ph-root')).display})}
  catch(e){return 'ERR:'+e.message}})()"""

# Grap offer box geometry + text (VIEC: order frame must sit on screen, not cover text)
GRAPGEO = """(()=>{const e=document.getElementById('grapOffer');if(!e)return null;
  const r=e.getBoundingClientRect();
  return {disp:getComputedStyle(e).display,l:r.left,t:r.top,r:r.right,b:r.bottom,
    iw:innerWidth,ih:innerHeight,tx:(e.textContent||'').slice(0,90)};})()"""

async def grap_off(g):
    # let the 12s offer window lapse (gig.js OFFER_T) so the box does not leak
    # into the next section's sweep; toIdle() hides it
    await step(g, 800); await frames(g)

async def sweep(g, tag):
    sw = await J(g, SWEEP, tag)
    if not isinstance(sw, dict):
        ck(tag + ' sweep readable', False, sw); return
    ck(tag + ' no panel overlaps', not sw['hits'], sw['hits'] or ('vis=' + ','.join(sw['vis'])))

async def load_all_done(g, ids):
    await g.js('GH.story.debug.load({introSeen:true,done:%s,ending:true});1' % json.dumps(ids))
    await step(g, 40); await frames(g); await asyncio.sleep(.3)
    # safety: a talk (phase='talk') deliberately keeps #st-panel on screen
    # (story.js panelTick). Esc closes any unclosable talk box.
    for _ in range(4):
        if (await J(g, "GH.story.debug.info().phase", 'DT')) != 'talk': break
        await g.key('Escape', .04); await asyncio.sleep(.2)
    await step(g, 10); await frames(g); await asyncio.sleep(.2)

async def run(g):
    await patched(g, os.environ['GAME'])
    await metrics(g, 1280, 660)
    mark = len(g.logs)
    # grap_tut.js (one-shot Grap tutorial) opens a 3-line talk the moment ch1m1
    # enters done — the ids loop below would trip it and phase='talk' keeps
    # #st-panel visible, breaking C0. Mark it seen: unrelated to what this test
    # measures (hud57 checks panel LAYOUT, not the tutorial).
    await g.js("try{localStorage.setItem('hn_c46_gaptut','1')}catch(e){};1")
    # ---- boot into the world (q2_loi40 sequence) ----
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await step(g, 60)                      # feed welcome seed + world settle
    # phone.js is a dynamic import that lands AFTER window.ready — wait for the
    # dock to appear instead of assuming it (old board waited the same way).
    born = False
    for _ in range(50):
        await step(g, 1); await frames(g)  # the dock shows itself in its own frame hook: keep the game ticking
        if (await J(g, PHDISP, 'WB')) == 'block': born = True; break
        await asyncio.sleep(.3)
    ck('A0b phone dock appears after boot', born)
    await frames(g)                        # story.frame reveals #st-panel (giver hint)
    await asyncio.sleep(.4)                # HUD self-tick docks it + renders the dock
    # GOPY (Q5) mục 5: the bundle (GAME=url) does not serve /src — list missions
    # in-page via the debug API (same on src and bundle): load done=[] reads
    # next, accumulate, repeat until empty. ending:true per load is REQUIRED:
    # 50 done without it fires maybeEnding() (story.js:2418) and the ending
    # cinematic takes the screen (23/12 run: 38/49).
    ids = await J(g, "(()=>{const done=[];for(let i=0;i<80;i++){GH.story.debug.load({introSeen:true,ending:true,done:done.slice()});"
                     "const nx=GH.story.debug.info().next;if(!nx||done.indexOf(nx)>=0)break;done.push(nx);}return done;})()", 'IDS')
    ck('A0 story mission list readable', isinstance(ids, list) and len(ids) >= 20,
       len(ids) if isinstance(ids, list) else ids)

    # ---- A) dock geometry, bottom-left corner ----
    print('boot probe: phase=%s phayBusy=%s phDisp=%s' % (
        await J(g, 'GH.story.debug.info().phase', 'PH'),
        await J(g, '!!(GH.phay&&GH.phay.busy&&GH.phay.busy())', 'PB'),
        await J(g, PHDISP, 'PD')), flush=True)
    pg = await J(g, PHONEGEOM, 'PHONEGEOM')
    ck('A1 dock visible bottom-left (14px / 14px margins)',
       pg and pg['disp'] == 'block' and pg['dock'] and abs(pg['l'] - 14) <= 2 and abs(pg['ih'] - pg['b'] - 14) <= 3,
       pg and {k: round(pg[k], 1) for k in ('l', 'b', 'ih')})
    ck('A2 dock compact: 176px wide, <=170px tall at 660p', pg and 170 <= pg['w'] <= 190 and pg['h'] <= 170,
       pg and (round(pg['w']), round(pg['h'])))
    ck('A3 dock clock + 6 app icons', pg and bool(re.match(r'\d{2}:\d{2}', pg['clock'])) and pg['icons'] >= 6,
       pg and (pg['clock'], pg['icons']))
    ck('A4 at least one live post row', pg and (pg['post'] or '').strip() != '', pg and pg['post'][:60])
    await sweep(g, 'A5 idle-giver overlap')   # story giver panel docked, dock in the corner
    await snap(g, 'phone_idle_1280x660')

    # ---- B) new posts land as the dock's newest-post row ----
    # VIEC: the three posts must differ in WORDS, not just digits — feed.js sig()
    # collapses \d+ to '#' so near-identical sentences are rejected as repeats
    # (25-post no-repeat rule). One tag per post: TAG_GAP=3000 ms per tag,
    # GLOBAL_GAP=400 ms overall. The dock re-renders at once via feed.onPost.
    BPOSTS = (
        ('Q5B57 một — tô phở bò đầy đặn, ăn là hết mệt', 'Q5B57 test post one', 'q5t0'),
        ('Q5B57 hai — mưa tới sớm, cả con phố trơn trượt', 'Q5B57 test post two', 'q5t1'),
        ('Q5B57 ba — chiều hoàng hôn đẹp lắm, chụp một tấm', 'Q5B57 test post three', 'q5t2'),
    )
    rs = []
    for k, (vi, en, tag) in enumerate(BPOSTS):
        rs.append(await J(g, 'GH.feed.post(%s, %s, %s)' % (json.dumps(vi), json.dumps(en), json.dumps(tag)), 'POST%d' % k))
        await asyncio.sleep(.6)
    ck('B1 all 3 test posts accepted', all(r is not None for r in rs), rs)
    await step(g, 6); await asyncio.sleep(.3)
    first = await J(g, "(()=>{const e=document.querySelector('#ph-root .ph-dpost .tx');return e?e.textContent:null})()", 'FIRSTTX')
    ck('B2 newest post is the dock row', first and 'hoàng hôn' in first, first)
    pg = await J(g, PHONEGEOM, 'PHONEGEOM2')
    ck('B3 dock still compact inside the frame after posting',
       pg and pg['disp'] == 'block' and 170 <= pg['w'] <= 190 and pg['h'] <= 170
       and abs(pg['ih'] - pg['b'] - 14) <= 4,
       pg and (round(pg['w']), round(pg['h']), round(pg['ih'] - pg['b'])))

    # ---- C) all-50-done hides the story panel; real mission + Grap order ----
    # VIEC: odd jobs are gone — GH.missions.start(n) always fails now. The live
    # objective panel is the story panel, side income is the Grap offer box.
    # Game rule (gig.js:563): an ACTIVE story mission swallows a pending offer —
    # C1 measures the box in free roam, C4 verifies the swallow.
    await load_all_done(g, ids)            # story yields the corner (no giver)
    st = await J(g, STGEO, 'STGEO_C')
    ck('C0 story panel hidden in free roam', st and st['disp'] == 'none', st and st['disp'])
    await g.js("GH.gig.debug.make('ong');1")
    await step(g, 4); await frames(g); await asyncio.sleep(.25)
    gp = await J(g, GRAPGEO, 'GRAP_C')
    ck('C1 Grap order box visible in free roam, fare text, inside viewport',
       gp and gp['disp'] == 'block' and 'Đơn Grap' in gp['tx']
       and gp['r'] <= gp['iw'] + 1 and gp['t'] >= 0 and gp['b'] <= gp['ih'] + 1,
       gp and (gp['disp'], gp['tx'][:50], round(gp['r']), round(gp['iw'])))
    ok = await J(g, "GH.story.debug.start('ch1m1')", 'CSTART')
    ck('C2 story mission ch1m1 started', ok is True, ok)
    await step(g, 20); await frames(g); await asyncio.sleep(.35)
    st = await J(g, STGEO, 'STGEO_C2')
    ck('C3 story panel docked under cluster; free board yields',
       st and st['disp'] != 'none' and st['t'] >= st['tlB'] - 2 and st['l'] <= 16
       and st['mDisp'] == 'none',
       st and (st['disp'], round(st['t']), round(st['tlB']), round(st['l']), st['mDisp']))
    gp2 = await J(g, GRAPGEO, 'GRAP_C2')
    ck('C4 active story swallows the pending offer (gig.js:563)',
       gp2 and gp2['disp'] == 'none', gp2 and gp2['disp'])
    await sweep(g, 'C5 mission-state overlap')
    await snap(g, 'mission2_1280x660')     # story panel docked, 1280x660
    await g.js('GH.story.debug.reset();1'); await step(g, 20); await frames(g)
    await grap_off(g)

    # ---- D) story mission running: dock stays, #st-panel docks ----
    await g.js('GH.story.debug.reset();1'); await step(g, 20); await frames(g)
    ok = await J(g, "GH.story.debug.start('ch1m1')", 'DSTART')
    ck('D0 story ch1m1 started', ok is True, ok)
    await g.js('for(let k=0;k<180;k++){PILOT.uiTick(()=>0);__step(1/60);}1')
    await frames(g)
    await asyncio.sleep(.4)
    i = json.loads(await g.js('JSON.stringify(GH.story.debug.info())'))
    ck('D1 phase active', isinstance(i, dict) and i.get('phase') == 'active', i and i.get('phase'))
    pg = await J(g, PHONEGEOM, 'PHONEGEOM_D')
    ck('D2 dock VISIBLE during story mission (phase active, not a dialog)',
       pg and pg['disp'] == 'block', pg and pg['disp'])
    st = await J(g, STGEO, 'STGEO_D')
    ck('D3 #st-panel docked under the cluster', st and st['disp'] != 'none'
       and st['t'] >= st['tlB'] + 2 and st['l'] <= 16,
       st and (st['disp'], round(st['t']), round(st['tlB']), round(st['l'])))
    ck('D4 free board yields while story panel shows', st and st['mDisp'] == 'none', st and st['mDisp'])
    await sweep(g, 'D5 story-active overlap')
    await snap(g, 'phone_story_1280x660')
    await g.js('GH.story.debug.reset();1'); await step(g, 40); await frames(g); await asyncio.sleep(.3)

    # ---- E) overlap sweep at all three resolutions, idle + story/Grap states ----
    # VIEC: old odd-job ids (1..4) are gone; each size now runs a REAL story
    # mission + a Grap order — same position/no-overlap conditions.
    for w, hgt, mid in ((1280, 660, 'ch1m1'), (1366, 768, 'ch1m2'), (1920, 1080, 'ch1m5')):
        await metrics(g, w, hgt)
        pg = await J(g, PHONEGEOM, 'PHONEGEOM_%d' % w)
        ck('E %dx%d dock bottom-left, compact' % (w, hgt),
           pg and pg['disp'] == 'block' and pg['dock'] and abs(pg['l'] - 14) <= 2
           and abs(pg['ih'] - pg['b'] - 14) <= 3 and 170 <= pg['w'] <= 190,
           pg and (round(pg['l']), round(pg['ih'] - pg['b']), round(pg['w'])))
        # Grap offer FIRST (idle): giver story panel + offer box coexist here —
        # the idle sweep then checks they never overlap at this size.
        await g.js("GH.gig.debug.make('hang');1")
        await step(g, 4); await frames(g); await asyncio.sleep(.25)
        gp0 = await J(g, GRAPGEO, 'GRAP0_%d' % w)
        await sweep(g, 'E %dx%d idle' % (w, hgt))
        await snap(g, 'phone_%dx%d' % (w, hgt))
        ok = await J(g, 'GH.story.debug.start(%s)' % json.dumps(mid), 'MSTART%s' % mid)
        await step(g, 20); await frames(g); await asyncio.sleep(.35)
        st = await J(g, STGEO, 'STGEOE%d' % w)
        gp1 = await J(g, GRAPGEO, 'GRAP1_%d' % w)
        ph = await J(g, 'GH.story.debug.info().phase', 'PE%d' % w)
        ck('E %dx%d story %s started, offer box was on screen' % (w, hgt, mid),
           ok is True and ph == 'active' and gp0 and gp0['disp'] == 'block'
           and gp0['r'] <= gp0['iw'] + 1 and gp0['t'] >= 0 and gp0['b'] <= gp0['ih'] + 1,
           (ok, ph, gp0 and (gp0['disp'], round(gp0['r']), round(gp0['iw']))))
        ck('E %dx%d story panel docked; pending offer swallowed' % (w, hgt),
           st and st['disp'] != 'none' and st['t'] >= st['tlB'] - 2 and st['l'] <= 16
           and st['mDisp'] == 'none' and gp1 and gp1['disp'] == 'none',
           st and (st['disp'], round(st['t']), round(st['tlB']), st['mDisp'], gp1 and gp1['disp']))
        await sweep(g, 'E %dx%d mission' % (w, hgt))
        await snap(g, 'mission_%dx%d' % (w, hgt))
        await g.js('GH.story.debug.reset();1'); await step(g, 40); await frames(g)
        await grap_off(g)
        await asyncio.sleep(.3)

    # ---- F) hides for pause / shop / big map / story talk, returns after ----
    await metrics(g, 1280, 660)
    # __run=false freezes rAF: phone.js hides the dock in frame(), so every
    # state change here must be followed by driven frames (like F7's talk).
    await g.key('Escape', .04); await asyncio.sleep(.2)
    await frames(g, 2)
    ck('F1 hidden while paused', (await J(g, PHDISP, 'F1')) == 'none',
       await J(g, PSTATE, 'F1s'))
    await g.key('Escape', .04); await asyncio.sleep(.2)
    await frames(g, 2)
    ck('F2 dock back after unpause', (await J(g, PHDISP, 'F2')) == 'block'
       and (await J(g, "document.getElementById('ph-root').classList.contains('dock')", 'F2b')) is True)
    await g.js('GH.hud.shopOpen([],null);1'); await asyncio.sleep(.2)
    await frames(g, 2)
    ck('F3 hidden while shop open', (await J(g, PHDISP, 'F3')) == 'none',
       await J(g, PSTATE, 'F3s'))
    await g.js('GH.hud.shopClose();1'); await asyncio.sleep(.2)
    await frames(g, 2)
    ck('F4 dock back after shop close', (await J(g, PHDISP, 'F4')) == 'block')
    await g.js('GH.hud.toggleBigMap(true);1'); await asyncio.sleep(.2)
    await frames(g, 2)
    ck('F5 hidden while big map open', (await J(g, PHDISP, 'F5')) == 'none',
       await J(g, PSTATE, 'F5s'))
    await g.js('GH.hud.toggleBigMap(false);1'); await asyncio.sleep(.2)
    await frames(g, 2)
    ck('F6 dock back after big map close', (await J(g, PHDISP, 'F6')) == 'block'
       and (await J(g, 'GH.hud.bigMapOpen', 'F6b')) is False)
    # VIEC: ẩn/hiện đúng lúc hội thoại — a story talk (phase='talk', phone.js
    # blocked()) hides the dock; closing the talk brings it back.
    await g.js("(()=>{GH.story.talk([{sp:'Cô Lụa',vi:'Test thoại hud57 — điện thoại ẩn'}]);PILOT.frames(0.6);1})()")
    await asyncio.sleep(.2)
    pht = await J(g, PHDISP, 'F7'); phs = await J(g, "GH.story.debug.info().phase", 'F7b')
    ck('F7 dock hidden during story talk', pht == 'none' and phs == 'talk', (pht, phs))
    await g.key('Enter', .04); await asyncio.sleep(.2)   # finish the line
    await g.key('Enter', .04); await asyncio.sleep(.2)   # close the talk
    await frames(g); await asyncio.sleep(.2)
    ph2 = await J(g, PHDISP, 'F8')
    ck('F8 dock returns after the talk ends', ph2 == 'block'
       and (await J(g, "GH.story.debug.info().phase", 'F8b')) != 'talk', (ph2,))

    # ---- G) still visible while driving ----
    mounted = False
    await g.js('''(()=>{const v=GH.startVehicle;if(v&&!GH.player.state.vehicle&&!GH.player.state.dead){
      GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}})()''')
    for _ in range(8):
        mounted = await J(g, '!!(GH.player.state.vehicle&&!GH.player.state.onFoot)', 'GM')
        if mounted: break
        await g.js('PILOT.mount();1'); await step(g, 60)
    ck('G1 mounted the start scooter', mounted)
    await asyncio.sleep(.4)
    pg = await J(g, PHONEGEOM, 'PHONEGEOM_G')
    ck('G2 dock visible while driving', pg and pg['disp'] == 'block', pg and pg['disp'])
    await sweep(g, 'G3 driving overlap')
    await snap(g, 'phone_driving_1280x660')
    await g.js('PILOT.tapE();1'); await step(g, 20)

    # ---- H) clean run ----
    new = [l for l in g.logs[mark:] if l.startswith('EXC')]
    ck('H no uncaught exceptions', not new, new[:2])

    nfail = sum(1 for _, ok in R if not ok)
    print('== hud57: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: sys.exit(1)