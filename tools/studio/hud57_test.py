# LOI #57 (GOPY D) verification: always-visible Facebook board bottom-left, mission
# board moved into the top-left cluster (below TIỀN/NÓNG/MÁU/THỂ LỰC), story
# objective panel #st-panel docked under the cluster instead of the corner,
# radio card moved off the bottom-left. Coverage:
#   A) board geometry at 1280x660: fixed frame left:12 bottom:14, 300-340 px
#      wide, <=200 px tall, FACEBOOK header + follower count, rows rendered.
#   B) GH.feed.post lands as the FIRST row (newest first, slide-in class),
#      board holds the 4 nearest posts without exceeding the frame.
#   C) story panel hidden once all 50 missions are done (grap_tut one-shot talk
#      silenced); a REAL story mission (ch1m1) + a Grap order dock in their
#      places — odd jobs are gone (40_missions DEFS empty, VIEC code43 B).
#   D) story mission RUNNING: board stays visible (gameplay), #st-panel docked
#      under the cluster, free board hidden — one objective panel at a time.
#   E) pairwise overlap sweep (<=2px tolerance) among ALL visible HUD panels incl.
#      #grapOffer at 1280x660 / 1366x768 / 1920x1080, idle AND story+grap states.
#   F) board hides for pause / shop / big map and returns after each.
#   G) board still visible while driving (mounted, speedo live).
#   H) no uncaught exceptions for the whole run.
# Screenshots (OUT): feed_idle/feed_story/feed_driving_1280x660,
# mission2_1280x660 (C, taxi), mission_1280x660 (E, train), feed/mission per size.
# Run: OUT=/tmp/qa/h57 SIZE=1280,660 timeout 300 python3 tools/studio/play.py tools/studio/hud57_test.py
import asyncio, json, os, sys, time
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

# visible-panel rects; pairwise intersection >2px on both axes = overlap
SWEEP = """(()=>{
  const ids=['sh-money','sh-clock','sh-heat','sh-health','sh-stamina','sh-race','sh-mission',
             'st-panel','sh-feed','sh-toasts','sh-toasts-corner','sh-mapwrap','sh-spdwrap','sh-phay',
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

FEEDGEOM = """(()=>{const e=document.getElementById('sh-feed');if(!e)return null;
  const r=e.getBoundingClientRect(),cs=getComputedStyle(e);
  return {disp:cs.display,l:r.left,t:r.top,b:r.bottom,w:r.width,h:r.height,ih:innerHeight,
    rows:e.querySelectorAll('.rw').length,
    hd:(e.querySelector('.hd')||{}).textContent||'',fol:(e.querySelector('.fol')||{}).textContent||''};})()"""

# mission board state: rect + cluster membership + bars + texts
MISGEO = """(()=>{const e=document.getElementById('sh-mission');if(!e)return null;
  const r=e.getBoundingClientRect(),cs=getComputedStyle(e);
  const tl=document.querySelector('.sh-tl');
  const stam=document.getElementById('sh-stamina').getBoundingClientRect();
  const bar=document.getElementById('sh-m-bar').getBoundingClientRect();
  return {disp:cs.display,inTl:e.parentElement===tl,t:r.top,l:r.left,w:r.width,h:r.height,
    stamB:stam.bottom,barH:bar.height,fillW:document.getElementById('sh-m-fill').style.width,
    vi:(document.getElementById('sh-m-vi')||{}).textContent||'',
    en:(document.getElementById('sh-m-en')||{}).textContent||''};})()"""

# story panel dock state + free-board visibility
STGEO = """(()=>{const p=document.getElementById('st-panel');if(!p)return null;
  const r=p.getBoundingClientRect(),cs=getComputedStyle(p);
  const tl=document.querySelector('.sh-tl').getBoundingClientRect();
  return {disp:cs.display,t:r.top,l:r.left,b:r.bottom,tlB:tl.bottom,
    mDisp:getComputedStyle(document.getElementById('sh-mission')).display};})()"""

FEEDDISP = "getComputedStyle(document.getElementById('sh-feed')).display"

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
    # feed.js is a dynamic import that lands AFTER window.ready — under load its
    # arrival jitters by seconds (run 2 saw the board at t+18, run 3 not until
    # t+24). Wait for the addon instead of assuming it.
    born = False
    for _ in range(50):
        if (await J(g, FEEDDISP, 'WB')) == 'block': born = True; break
        await asyncio.sleep(.3)
    ck('A0b feed board appears after boot', born)
    await frames(g)                        # story.frame reveals #st-panel (giver hint)
    await asyncio.sleep(.4)                # HUD self-tick docks it + renders the board
    # GOPY (Q5) mục 5: bản đóng gói (GAME=url) không phục vụ /src — import module
    # đó 404 => ids=None => 8 mục sau trượt. Liệt kê nhiệm vụ ngay trong trang bằng
    # debug API (chạy giống nhau trên src lẫn bundle): load done=[] đọc next,
    # accumulate, lặp tới khi hết nhiệm vụ. Không phụ thuộc cấu trúc module.
    # ending:true trong từng lần load là bắt buộc: done đủ 50 mà thiếu cờ này thì
    # story.frame bắn maybeEnding() (story.js:2418) — ending cinematic chiếm
    # màn hình và ẩn bảng Facebook, làm hỏng cả chạy sau đó (đo 23/12: 38/49).
    ids = await J(g, "(()=>{const done=[];for(let i=0;i<80;i++){GH.story.debug.load({introSeen:true,ending:true,done:done.slice()});"
                     "const nx=GH.story.debug.info().next;if(!nx||done.indexOf(nx)>=0)break;done.push(nx);}return done;})()", 'IDS')
    ck('A0 story mission list readable', isinstance(ids, list) and len(ids) >= 20,
       len(ids) if isinstance(ids, list) else ids)

    # ---- A) board geometry, bottom-left corner ----
    print('boot probe: phase=%s phayBusy=%s feedDisp=%s' % (
        await J(g, 'GH.story.debug.info().phase', 'PH'),
        await J(g, '!!(GH.phay&&GH.phay.busy&&GH.phay.busy())', 'PB'),
        await J(g, FEEDDISP, 'FD')), flush=True)
    fg = await J(g, FEEDGEOM, 'FEEDGEOM')
    ck('A1 board visible bottom-left (12px / 14px margins)',
       fg and fg['disp'] == 'block' and abs(fg['l'] - 12) <= 2 and abs(fg['ih'] - fg['b'] - 14) <= 3,
       fg and {k: round(fg[k], 1) for k in ('l', 'b', 'ih')})
    ck('A2 board width 300-340px', fg and 300 <= fg['w'] <= 340, fg and round(fg['w']))
    ck('A3 FACEBOOK header + follower count', fg and 'FACEBOOK' in fg['hd'] and 'người theo dõi' in fg['fol'],
       fg and (fg['hd'][:24], fg['fol'][:44]))
    ck('A4 at least one live row', fg and fg['rows'] >= 1, fg and fg['rows'])
    await sweep(g, 'A5 idle-giver overlap')   # story giver panel docked, not in the corner
    await snap(g, 'feed_idle_1280x660')

    # ---- B) new posts slide in as the first rows ----
    # VIEC: the three posts must differ in WORDS, not just digits — feed.js sig()
    # collapses \d+ to '#' so near-identical sentences are rejected as repeats
    # (25-post no-repeat rule). One tag per post: TAG_GAP=3000 ms per tag,
    # GLOBAL_GAP=400 ms overall.
    BPOSTS = (
        ('Q5B57 một — tô phở bò đầy đặn, ăn là hết mệt', 'Q5B57 test post one', 'q5t0'),
        ('Q5B57 hai — mưa tới sớm, cả con phố trơn trượt', 'Q5B57 test post two', 'q5t1'),
        ('Q5B57 ba — chiều hoàng hôn đẹp lắm, chụp một tấm', 'Q5B57 test post three', 'q5t2'),
    )
    for k, (vi, en, tag) in enumerate(BPOSTS):
        r = await J(g, 'GH.feed.post(%s, %s, %s)' % (json.dumps(vi), json.dumps(en), json.dumps(tag)), 'POST%d' % k)
        ck('B%d post accepted' % (k + 1), r is not None, r)
        await asyncio.sleep(.6)
    await step(g, 6); await asyncio.sleep(.3)
    first = await J(g, "(()=>{const e=document.querySelector('#sh-feed .rw .tx');return e?e.textContent:null})()", 'FIRSTTX')
    ck('B4 newest post is the first row', first and 'hoàng hôn' in first, first)
    fg = await J(g, FEEDGEOM, 'FEEDGEOM2')
    ck('B5 board holds 3+ whole rows inside <=190px frame', fg and fg['rows'] >= 3 and 130 <= fg['h'] <= 190,
       fg and (fg['rows'], round(fg['h'])))
    await asyncio.sleep(4.2)               # let the bottom-right Facebook toast expire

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

    # ---- D) story mission running: board stays, #st-panel docks ----
    await g.js('GH.story.debug.reset();1'); await step(g, 20); await frames(g)
    ok = await J(g, "GH.story.debug.start('ch1m1')", 'DSTART')
    ck('D0 story ch1m1 started', ok is True, ok)
    await g.js('for(let k=0;k<180;k++){PILOT.uiTick(()=>0);__step(1/60);}1')
    await frames(g)
    await asyncio.sleep(.4)
    i = json.loads(await g.js('JSON.stringify(GH.story.debug.info())'))
    ck('D1 phase active', isinstance(i, dict) and i.get('phase') == 'active', i and i.get('phase'))
    fg = await J(g, FEEDGEOM, 'FEEDGEOM_D')
    ck('D2 board VISIBLE during story mission', fg and fg['disp'] == 'block', fg and fg['disp'])
    st = await J(g, STGEO, 'STGEO_D')
    ck('D3 #st-panel docked under the cluster', st and st['disp'] != 'none'
       and st['t'] >= st['tlB'] + 2 and st['l'] <= 16,
       st and (st['disp'], round(st['t']), round(st['tlB']), round(st['l'])))
    ck('D4 free board yields while story panel shows', st and st['mDisp'] == 'none', st and st['mDisp'])
    await sweep(g, 'D5 story-active overlap')
    await snap(g, 'feed_story_1280x660')
    await g.js('GH.story.debug.reset();1'); await step(g, 40); await frames(g); await asyncio.sleep(.3)

    # ---- E) overlap sweep at all three resolutions, idle + story/Grap states ----
    # VIEC: old odd-job ids (1..4) are gone; each size now runs a REAL story
    # mission + a Grap order — same position/no-overlap conditions.
    for w, hgt, mid in ((1280, 660, 'ch1m1'), (1366, 768, 'ch1m2'), (1920, 1080, 'ch1m5')):
        await metrics(g, w, hgt)
        fg = await J(g, FEEDGEOM, 'FEEDGEOM_%d' % w)
        ck('E %dx%d board bottom-left' % (w, hgt),
           fg and fg['disp'] == 'block' and abs(fg['l'] - 12) <= 2
           and abs(fg['ih'] - fg['b'] - 14) <= 3 and 300 <= fg['w'] <= 340,
           fg and (round(fg['l']), round(fg['ih'] - fg['b']), round(fg['w'])))
        # Grap offer FIRST (idle): giver story panel + offer box coexist here —
        # the idle sweep then checks they never overlap at this size.
        await g.js("GH.gig.debug.make('hang');1")
        await step(g, 4); await frames(g); await asyncio.sleep(.25)
        gp0 = await J(g, GRAPGEO, 'GRAP0_%d' % w)
        await sweep(g, 'E %dx%d idle' % (w, hgt))
        await snap(g, 'feed_%dx%d' % (w, hgt))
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

    # ---- F) hides for pause / shop / big map, returns after ----
    await metrics(g, 1280, 660)
    await g.key('Escape', .04); await asyncio.sleep(.35)
    ck('F1 hidden while paused', (await J(g, FEEDDISP, 'F1')) == 'none')
    await g.key('Escape', .04); await asyncio.sleep(.35)
    ck('F2 visible again after unpause', (await J(g, FEEDDISP, 'F2')) == 'block')
    await g.js('GH.hud.shopOpen([],null);1'); await asyncio.sleep(.35)
    ck('F3 hidden while shop open', (await J(g, FEEDDISP, 'F3')) == 'none')
    await g.js('GH.hud.shopClose();1'); await asyncio.sleep(.35)
    ck('F4 visible after shop close', (await J(g, FEEDDISP, 'F4')) == 'block')
    await g.js('GH.hud.toggleBigMap(true);1'); await asyncio.sleep(.35)
    ck('F5 hidden while big map open', (await J(g, FEEDDISP, 'F5')) == 'none')
    await g.js('GH.hud.toggleBigMap(false);1'); await asyncio.sleep(.35)
    ck('F6 visible after big map close', (await J(g, FEEDDISP, 'F6')) == 'block'
       and (await J(g, 'GH.hud.bigMapOpen', 'F6b')) is False)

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
    fg = await J(g, FEEDGEOM, 'FEEDGEOM_G')
    ck('G2 board visible while driving', fg and fg['disp'] == 'block', fg and fg['disp'])
    await sweep(g, 'G3 driving overlap')
    await snap(g, 'feed_driving_1280x660')
    await g.js('PILOT.tapE();1'); await step(g, 20)

    # ---- H) clean run ----
    new = [l for l in g.logs[mark:] if l.startswith('EXC')]
    ck('H no uncaught exceptions', not new, new[:2])

    nfail = sum(1 for _, ok in R if not ok)
    print('== hud57: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: sys.exit(1)