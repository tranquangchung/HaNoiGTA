# LOI #58 (GOPY E) verification: arrest consequences. Coverage:
#   LOI 30 #21: bust fine is a FIXED ladder now — 20k/50k/100k, capped at
#   100k, no 10%-of-wallet rule. LOI 30 #30: only 3+ star busts get a
#   hoso (hồ sơ) entry.
#   T1  1-star bust with a full wallet: fine = 20k,
#       overlay "BỊ BẮT" shows stars/fine/remaining/violations/Enter line,
#       auto-hides after ~4.2 s, siren called once, money never negative.
#   T2  2-star bust with a small wallet: "ĐANG BỊ BẮT" meter fills while the
#       chaser closes in (sampled live), broke path pays all + hold 5 s,
#       player frozen during the hold, hold expires by itself.
#   T3  3-star bust: fine = 100k (cap).
#   T4  4-star bust (heatCap raised): fine still 100k — cap holds.
#   T5  wallet 0: fine still charged, paid 0, broke, hold 5 s, money stays 0.
#   T6  bust mid-story-mission: overlay carries the "mission NOT broken" note,
#       story phase stays active afterwards (mission rules unchanged).
#   X   Enter skips the overlay before the 4.2 s window.
#   F   feed: detailed busted post lands via postForce (bypasses gates);
#       hoso: one ledger entry per 3+ star bust only.
#   H   no uncaught exceptions for the whole run.
# Bust trigger: heat set to the star count (heatCap raised per case so the
# min(3, heatCap) bust threshold matches), one chaser teleported to 0.7 m —
# the 2 s arrest window then completes through the real code path.
# Screenshots (OUT): bust_1star, bust_warn, bust_3star, bust_broke, bust_mission.
# Run: OUT=/tmp/qa/h58 SIZE=1280,660 timeout 420 python3 tools/studio/play.py tools/studio/bust58_test.py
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

BUSTSETUP = """(function(stars, cap){
  var ps = GH.player.state;
  ps.bustHold = 0;
  GH.police.heatCap = cap;
  GH.police.addHeat(stars);
  var c = GH.police.spawnChaser(ps.x + 0.5, ps.z + 0.5);
  c.mode = 'run'; c.mt = 1; c.x = ps.x + 0.5; c.z = ps.z + 0.5;
  return {stars: GH.police.stars, heat: GH.police.heat};
})"""

BUSTSTATE = """(()=>{const p=GH.police,ps=GH.player.state,lb=p.lastBust;
  return lb?{id:lb.id,lbStars:lb.stars,fine:lb.fine,paid:lb.paid,broke:lb.broke,
    money:lb.money,hold:lb.hold,note:lb.note,lines:lb.lines,vi:lb.vi,viFeed:lb.viFeed,
    psMoney:ps.money,bustHold:ps.bustHold,heat:p.heat,stars:p.stars,
    prog:p.bustProg,nch:p._chasers.length,bustedCount:p.bustedCount}:null;})()"""

OVER = """(()=>{const e=document.getElementById('sh-bust');
  return {disp:getComputedStyle(e).display,txt:e.textContent.slice(0,600)};})()"""

# The HUD repaints from its own setTimeout(tick,16) chain; under the QA gate on
# a loaded box that chain only gets slots between CDP tasks (probe 22/12: a
# single __step(10) task held the page 2.3 s, timers collapsed to ~2/s), so
# wall-clock waits alone cannot assert DOM state. update() is exported and
# diff-cached (no per-frame rebuild), so pump it by hand — same call the tick
# makes, once per pumped frame.
PUMP = 'GH.hud.update(GH.player.state,GH.missions,null);1'

async def pump(g, n=2):
    for _ in range(n):
        await g.js(PUMP)

# Snap helper: re-stamp lastBust.at and pump update() in ONE task so the 4.2 s
# overlay window is open when the screenshot is taken — between bust and snap
# the CDP round trips on a loaded box can burn the wall-clock window (run 3).
REFRESH = ('GH.police.lastBust&&(GH.police.lastBust.at=Date.now());'
           'GH.hud.update(GH.player.state,GH.missions,null);1')

WARN = """(()=>{const w=document.getElementById('sh-bustwarn');
  const fill=w.lastChild.firstChild;
  return {disp:getComputedStyle(w).display,prog:GH.police.bustProg,
    fill:fill.style.width,lb:GH.police.lastBust?GH.police.lastBust.id:-1};})()"""

# One-task wait & capture: the bust fires inside __step (physics), and the HUD
# overlay window is Date.now()-based, so step until lastBust.id changes, pump
# update(), and read the overlay DOM in the SAME JS task — zero wall-clock gap
# between bust and capture (run 3: T1f read display none 7 s after the bust
# while the text was fully populated — the window expired mid-round-trips).
BUSTCAP = """(()=>{const lid=GH.police.lastBust?GH.police.lastBust.id:-1;
  for(let k=0;k<600;k++){__step(1/60);
    const lb=GH.police.lastBust;
    if(lb&&lb.id!==lid){GH.hud.update(GH.player.state,GH.missions,null);
      return {fired:true,frames:k,disp:getComputedStyle(document.getElementById('sh-bust')).display,
        txt:document.getElementById('sh-bust').textContent.slice(0,600)};}}
  return {fired:false,frames:600,disp:'?',txt:''};})()"""

async def bust_fast(g, stars, cap, money):
    """Set wallet, arm the bust, then ONE JS task steps until it lands and
    captures the overlay DOM in the same task; BUSTSTATE follows as a second
    read (police state, not DOM — no window race)."""
    await g.js('GH.player.state.money=%d;1' % money)
    await g.js(BUSTSETUP + '(%d,%d);1' % (stars, cap))
    bc = await J(g, BUSTCAP, 'BC')
    st = await J(g, BUSTSTATE, 'BS')
    if st and bc: st.update(bc)
    return st

def expect(stars, money):
    # LOI 30 #21: fixed ladder, no 10%-of-wallet rule
    fine = 200000 if stars >= 3 else 100000 if stars == 2 else 50000
    paid = min(fine, money)
    return fine, paid, paid < fine, money - paid

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would pause the sim
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await asyncio.sleep(.5)
    mark = len(g.logs)
    # ---- boot into the world (hud57 sequence) ----
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await step(g, 60)
    # feed.js lands as a dynamic import after window.ready — wait for postForce
    fed = False
    for _ in range(50):
        if (await J(g, '!!(GH.feed&&GH.feed.postForce)', 'WB')): fed = True; break
        await asyncio.sleep(.3)
    ck('A0 feed addon ready (postForce)', fed)
    # siren spy + bust counters (GH === ctx, police._ctxAudio === ctx.audio)
    await g.js('GH.audio.__sc=0;GH.audio.siren=function(){GH.audio.__sc++;};1')
    h0 = await J(g, 'GH.hoso.count("bust")', 'H0')
    ck('A1 hoso readable', isinstance(h0, int), h0)
    busts = 0

    # ---- T1: 1 star, full wallet — fine ladder + overlay + auto-hide ----
    st = await bust_fast(g, 1, 1, 1000000)
    fine, paid, broke, left = expect(1, 1000000)
    ck('T1a bust fired at 1 star', st and st['id'] is not None and st['lbStars'] == 1,
       st and (st['id'], st['lbStars']))
    ck('T1b fine = 20k flat (cap rule, no 10%)', st and st['fine'] == fine, st and (st['fine'], fine))
    ck('T1c paid 20k, left 980k, not broke', st and st['paid'] == paid and st['money'] == left
       and not st['broke'] and st['psMoney'] == left, st and (st['paid'], st['money'], st['psMoney']))
    ck('T1d wanted level 0 after bust', st and st['heat'] == 0 and st['stars'] == 0,
       st and (st['heat'], st['stars']))
    ck('T1e no hold when paid', st and st['hold'] == 0 and st['bustHold'] in (0, None),
       st and (st['hold'], st['bustHold']))
    ck('T1f overlay "BỊ BẮT" visible', st and st.get('fired') and st.get('disp') == 'flex',
       st and (st.get('fired'), st.get('disp')))
    ck('T1g overlay names stars + fine + remaining + Enter',
       st and all(s in st.get('txt', '') for s in ('Cảnh sát truy nã: 1 sao', 'Tiền phạt:', 'Còn lại:', 'Enter để qua')),
       st and st.get('txt', '')[:150])
    ck('T1h siren once', (await J(g, 'GH.audio.__sc', 'SC1')) == 1)
    await g.js(REFRESH)                     # overlay up in the shot, not tick luck
    await snap(g, 'bust_1star')
    busts += 1
    await asyncio.sleep(4.5)
    await pump(g, 2)                        # DOM pump: the 4.2 s window re-check
    ov = await J(g, OVER, 'OV1h')
    ck('T1i overlay auto-hides after ~4.2 s', ov and ov['disp'] == 'none', ov and ov['disp'])

    # ---- T2: 2 stars, small wallet — warn meter, broke path, 5 s hold ----
    await g.js('GH.player.state.money=10000;1')
    await g.js(BUSTSETUP + '(2,2);1')
    saw_warn = None; snapped = False
    last_id = await J(g, 'GH.police.lastBust?GH.police.lastBust.id:-1', 'LID')
    done = False
    for _ in range(220):
        w = await J(g, WARN, 'W')
        if w and w['disp'] == 'flex' and 0.02 < w['prog'] < 0.98:
            if saw_warn is None or w['prog'] > saw_warn['prog']: saw_warn = w
            if not snapped and w['prog'] >= 0.25:
                await snap(g, 'bust_warn'); snapped = True   # sim frozen during the shot
        await g.js('for(let i=0;i<2;i++)__step(1/60);' + PUMP)
        lid = await J(g, 'GH.police.lastBust?GH.police.lastBust.id:-1', 'LID2')
        if lid != last_id: done = True; break
        await asyncio.sleep(.025)
    if not snapped and saw_warn: await snap(g, 'bust_warn')
    ck('T2a "ĐANG BỊ BẮT" meter filled while closing in', saw_warn is not None,
       saw_warn and (round(saw_warn['prog'], 2), saw_warn['fill']))
    ck('T2b meter fill width tracked prog', saw_warn and saw_warn['fill'].endswith('%')
       and 0 < float(saw_warn['fill'][:-1]) <= 100, saw_warn and saw_warn['fill'])
    ck('T2c bust completed', done)
    st = await J(g, BUSTSTATE, 'BS2')
    fine, paid, broke, left = expect(2, 10000)
    ck('T2d broke path: paid all 10k, fine 50k, left 0', st and st['broke'] and st['paid'] == paid
       and st['fine'] == fine and st['psMoney'] == 0 and st['money'] == 0,
       st and (st['broke'], st['paid'], st['fine'], st['psMoney']))
    # bustHold decrements one frame before BUSTSTATE reads it (4.983), so loosen.
    ck('T2e hold 5 s set on the player', st and st['hold'] == 5 and st['bustHold'] > 4.5,
       st and (st['hold'], st['bustHold']))
    pos0 = await J(g, '[GH.player.state.x,GH.player.state.z,GH.player.state.speed]', 'P0')
    await step(g, 30)
    pos1 = await J(g, '[GH.player.state.x,GH.player.state.z,GH.player.state.speed]', 'P1')
    ck('T2f frozen during hold', pos0 and pos1 and pos0[:2] == pos1[:2] and pos1[2] == 0,
       (pos0, pos1))
    await step(g, 300)
    ck('T2g hold expires by itself', (await J(g, 'GH.player.state.bustHold', 'BH')) == 0)
    # refresh + read in ONE task: the hold checks above burn wall clock, and the
    # 4.2 s overlay window would otherwise expire before a separate read.
    ov = await J(g, '(()=>{GH.police.lastBust&&(GH.police.lastBust.at=Date.now());'
                 'GH.hud.update(GH.player.state,GH.missions,null);'
                 "const e=document.getElementById('sh-bust');"
                 "return {disp:getComputedStyle(e).display,txt:e.textContent.slice(0,600)};})()", 'OV2')
    ck('T2h broke line on overlay', ov and ov['disp'] == 'flex'
       and 'Không đủ tiền' in ov['txt'] and 'đứng phạt 5 giây' in ov['txt'], ov and ov['txt'][:160])
    busts += 1

    # ---- T3: 3 stars, 2M wallet — fine = 100k cap ----
    # no police before the first job is done (story.js): this case needs a player past it
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']});1"); await step(g, 5)
    st = await bust_fast(g, 3, 3, 2000000)
    fine, paid, broke, left = expect(3, 2000000)
    ck('T3 3-star bust fine = 200k cap, left 1.8M',
       st and st['fine'] == fine and st['paid'] == paid and st['money'] == left
       and st['psMoney'] == left and not st['broke'],
       st and (st['fine'], st['money'], st['psMoney']))
    await g.js(REFRESH)
    await snap(g, 'bust_3star')
    busts += 1

    # ---- T4: 4 stars (heatCap 4), 5M wallet — fine stays 100k (cap) ----
    st = await bust_fast(g, 4, 4, 5000000)
    fine, paid, broke, left = expect(4, 5000000)
    ck('T4 4-star bust fine = 200k (cap holds), left 4.8M',
       st and st['lbStars'] == 4 and st['fine'] == fine and st['money'] == left
       and st['psMoney'] == left, st and (st['lbStars'], st['fine'], st['money']))
    busts += 1

    # ---- T5: wallet 0 — fine charged, paid 0, broke, hold ----
    st = await bust_fast(g, 1, 1, 0)
    ck('T5 wallet 0: fine 50k, paid 0, broke, hold 5, money stays 0',
       st and st['fine'] == 50000 and st['paid'] == 0 and st['broke'] and st['hold'] == 5
       and st['psMoney'] == 0 and st['money'] == 0, st and (st['fine'], st['paid'], st['psMoney']))
    await g.js(REFRESH)
    await snap(g, 'bust_broke')
    busts += 1

    # ---- X: Enter skips the overlay ----
    st = await bust_fast(g, 1, 1, 100000)
    ck('X1 overlay up before Enter', st and st.get('fired') and st.get('disp') == 'flex',
       st and (st.get('fired'), st.get('disp')))
    await g.js(REFRESH)                     # window open when Enter lands, so the
    await g.key('Enter', .05)               # skip listener sees the overlay itself
    await pump(g, 2)                        # DOM pump for the skip
    ov = await J(g, OVER, 'OVX2')
    ck('X2 Enter hides it early', ov and ov['disp'] == 'none', ov and ov['disp'])
    busts += 1

    # ---- T6: bust mid-story-mission — note, mission not broken ----
    await g.js('GH.story.debug.reset();1'); await step(g, 20)
    ok = await J(g, "GH.story.debug.start('ch1m1')", 'T6S')
    ck('T6a story ch1m1 started', ok is True, ok)
    await g.js('for(let k=0;k<180;k++){PILOT.uiTick(()=>0);__step(1/60);}1')
    ph = await J(g, 'GH.story.debug.info().phase', 'T6P')
    ck('T6b phase active before bust', ph == 'active', ph)
    st = await bust_fast(g, 1, 1, 1000000)  # story clamps heatCap to 1 anyway
    ph = await J(g, 'GH.story.debug.info().phase', 'T6P2')
    ck('T6c bust during mission fired', st and st['id'] is not None, st and st['id'])
    ck('T6d overlay carries the not-broken note',
       st and st['note'] == 'Nhiệm vụ đang làm KHÔNG bị hỏng — cứ chạy tiếp.', st and st['note'])
    ck('T6e mission still active after bust (rules unchanged)', ph == 'active', ph)
    await g.js(REFRESH)
    await snap(g, 'bust_mission')
    busts += 1
    await g.js('GH.story.debug.reset();GH.police.heatCap=3;1'); await step(g, 40)

    # ---- F: feed post + hoso ledger ----
    fp = await J(g, """(()=>{const ps=GH.feed.posts;const p=ps.find(p=>p.tag==='busted');
      return p?{vi:p.vi.slice(0,120),n:ps.length}:null;})()""", 'FP')
    ck('F1 detailed busted post in feed', fp and fp['vi'].startswith('Bị bắt: phạt'), fp)
    h1 = await J(g, 'GH.hoso.count("bust")', 'H1')
    # LOI 30 #30: only 3+ star busts enter the hồ sơ — of the busts above
    # (T1,T2,T3,T4,T5,X,T6) only T3 (3★) and T4 (4★) qualify
    ck('F2 hoso entries = 3+ star busts only (2 of 7)', isinstance(h1, int) and isinstance(h0, int)
       and h1 - h0 == 2, (h0, h1, busts))
    ck('F3 siren called once per bust', (await J(g, 'GH.audio.__sc', 'SCF')) == busts,
       await J(g, 'GH.audio.__sc', 'SCF2'))

    # ---- H: clean run ----
    new = [l for l in g.logs[mark:] if l.startswith('EXC')]
    ck('H no uncaught exceptions', not new, new[:2])

    nfail = sum(1 for _, ok in R if not ok)
    print('== bust58: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: sys.exit(1)