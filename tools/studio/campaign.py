"""campaign.py — seamless full-story run (Q1B item 4).

From a BLANK save: prison-cell intro → missions 1→50 in order → the ending
cinematic, in ONE play.py session. After every mission the harness samples leak
metrics (scene object count, renderer geometries/textures/programs, DOM nodes,
addon count, JS heap, localStorage bytes) — they must not creep upward.

Missions are played with real keys (PILOT: dialog Enters, real CDP keys for
card/pause); as scene setup the player + scooter are teleported to a road node
45-140m from the giver and PILOT rides over to talk — the exact mission.py
precedent that wins 50/50 in the QA rounds. A mission the autopilot cannot win
inside its budget is finished with debug.complete and counted ASSISTED — the
campaign still has to reach the ending and stay leak-free, which is what this
item measures.

The run may be SPLIT across play.py invocations through the REAL save (Q1B
allows it): every mission writes the game's own localStorage save to CAMSAVE
(default /tmp/hanoi_campaign_save.json); the next run seeds that exact save and
continues. CAM_FRESH=1 forces a blank start, CAM_BUDGET=<s> caps the mission
phase (default 1500), CAM_PER=<s> caps ONE MISSION in wall seconds (default
180 — the sim runs ~8× faster than wall, so this also bounds long missions;
ch6m26 ~157s sim, ch10m50 ~114s sim, ch7m31 ~200s sim need it),
CAMSAVE=<path> moves the checkpoint file.

Run:  timeout 240 python3 tools/studio/play.py tools/studio/campaign.py
Env:  GAME (url), OUT (screenshots), CAM_FRESH, CAM_BUDGET, CAM_PER, CAMSAVE.
"""
import json, math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # H, patched, snap — importing patched marks this module self-navigating

URL = os.environ['GAME']
SAVEF = os.environ.get('CAMSAVE', '/tmp/hanoi_campaign_save.json')
FRESH = os.environ.get('CAM_FRESH') == '1'
BUDGET = float(os.environ.get('CAM_BUDGET', '1500'))
PER = float(os.environ.get('CAM_PER', '180'))
FOOT = {'ch4m20'}        # market run: on foot only (mission.py precedent)
ALL_IDS = "JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)))"
PLACE = """(()=>{const q=GH.story.debug.info();if(q.phase!=='idle'||!q.giverPos)return 'no';
  // mission.py precedent: start on a road node 45-260m from the giver (nearest first)
  // with the scooter, then let PILOT.play ride over and talk — the harness pattern
  // that wins 50/50 in the QA rounds. Teleporting ON FOOT next to the giver instead
  // strands the scooter and every drive mission dies on its timer.
  // GOTCHA (smoke 2026-12-21): the node filter needs the GIVER coords — info()
  // itself has no player x/z, so `info().x` is undefined → NaN distances → no
  // node in range → 'no' forever. mission.py reads info().giverPos for this.
  const g=q.giverPos,R=GH.city.roads,n=R.nodes.filter(n=>{const d=Math.hypot(n.x-g.x,n.z-g.z);return d>45&&d<260})
    .sort((a,b)=>Math.hypot(a.x-g.x,a.z-g.z)-Math.hypot(b.x-g.x,b.z-g.z))[0];
  if(!n)return 'no';
  const v=GH.player.state.vehicle;
  if(v){v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;}
  // a mission can end on foot beside the scooter: bring it along, or the pilot walks
  // a straight line back to it across the lake for the rest of the budget
  else{const w=GH.startVehicle;if(w){w.state.x=n.x+1.2;w.state.z=n.z;w.state.speed=0;w.state.vx=w.state.vz=0;}}
  GH.player.state.x=n.x;GH.player.state.z=n.z;
  for(let i=0;i<25;i++)__step(1/60);return 'placed';})()"""
# LOI #66 (quyết định Q6 23/12): objs đếm theo nhóm cha cấp 1 của scene và LOẠI
# các nhóm world-streaming (EXCL_GROUPS). Sự kiện streaming cỡ +170 (population
# city/crowd) rơi vào nhiệm vụ KHÁC nhau mỗi run và có thể sống lâu hơn cap cửa
# sổ 360s ⇒ min-vs-fixed-base không absorb nổi (ver51 sạch: m49 min vẫn +174
# qua hết cap, rc=1 vì variance ambient). leak = residue trong nhóm còn lại;
# objsAll giữ tổng thô và parts giữ bản đồ từng nhóm để chẩn đoán. PROOF
# (CAM_PROOF_OBJS) add mesh con TRỰC TIẾP của GH.scene, không tên ⇒ rơi vào
# bucket '~Mesh' — không bao giờ nằm trong EXCL_GROUPS ⇒ counter-test vẫn hiệu lực.
# Vòng 2 (quyết định Q6 23/12, sau ver53): thêm 'life' và 'festival-trungthu' —
# cả hai là world pool có chặn theo thiết kế, không phải leak:
#   life (src/addons/life.js:40 root.name='life'): visual khách hàng bánh mì được
#   POOL — getCust = custPool.pop() || newCustVisual() (:585), releaseCust =
#   visible=false + push lại pool (:589), đồng thời bị chặn bởi TUNE.jobMaxCust=3
#   (life_data.js:21, :626) ⇒ kích thước pool = peak đồng thời, có chặn; tên trộm
#   chó = MỘT rig build lazy một lần (buildThief ~:700-720), endThief chỉ
#   visible=false giữ lại dùng; hình cổ vũ (cheer) = build lazy một lần (:717-739).
#   festival-trungthu (src/addons/festival.js:237): bag trang trí đèn Trung Thu
#   Old Quarter (star instanced + wire), theo district, biến mất khi rời khu.
# Bằng chứng ver53 (clean trên cd8336e9, /tmp/qa/q666_ver53.txt): OBJGRP m47
# "festival-trungthu +270, life +230"; life phẳng +230 qua cửa sổ m48-m50
# (min 3152/3152/3143 vs base 2926 = plateau một phát, heap PASS); trừ
# life+festival khỏi min → 2922/2922/2922/2913 quanh base 2926, tất cả trong tol
# 120 ⇒ sau khi loại, kỳ vọng RC=0. KHÔNG loại trước traffic/nails/bia-hoi
# (chỉ thị Q6): sau này nếu tăng thì OBJGRP gọi tên, xử lý lượt đó rồi mới tính.
EXCL_GROUPS = ['city', 'crowd', 'life', 'festival-trungthu']
LEAKJS = ("""((EX)=>{let n=1,x=0;const parts={};
  for(const ch of GH.scene.children){let c=0;ch.traverse(()=>c++);
    const k=ch.name?ch.name:'~'+ch.type;parts[k]=(parts[k]||0)+c;
    if(EX.indexOf(k)>=0)x+=c;else n+=c;}
  const ri=GH.renderer&&GH.renderer.info;
  let ls=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);
    if(k&&k.indexOf('hanoi36')===0)ls+=k.length+(localStorage.getItem(k)||'').length;}}catch(e){}
  return JSON.stringify({objs:n,objsAll:n+x,parts:parts,geo:ri?ri.memory.geometries:-1,
    tex:ri?ri.memory.textures:-1,prog:ri&&ri.programs?ri.programs.length:-1,
    dom:document.getElementsByTagName('*').length,addons:GH.addons.length,
    heap:(performance.memory&&performance.memory.usedJSHeapSize)||-1,ls:ls});})(%s)"""
          % json.dumps(EXCL_GROUPS))
# LOI #66 counter-test: clone N plain meshes sharing the first Mesh found in the
# scene (constructor reuse => no new geometry/texture => only objs moves), parked
# far below the map so nothing renders or despawns them. They persist for the
# whole session: every mission sample stays >= +N over base and creep() must FAIL.
# Clones là con trực tiếp của GH.scene ⇒ nhóm '~Mesh' — ngoài EXCL_GROUPS nên
# objs injected luôn được tính (ver52: +448 ≈ 3×150, FAIL đúng thiết kế).
PROOFJS = """((n)=>{let p=null;GH.scene.traverse(o=>{if(!p&&o.type==='Mesh'&&o.geometry&&o.material)p=o});
  if(!p)return -1;for(let i=0;i<n;i++){const m=new p.constructor(p.geometry,p.material);
  m.position.set(9000+i,-60,9000);GH.scene.add(m);}return n})(%d)"""
T0 = time.time()
ALL = []
R = []          # (name, ok)
LEAK = []       # (tag, metrics)
# LOI #66 (quyết định 23/12): creep() tolerances — GIỮ NGUYÊN 120/300/300.
# leak(win=True) tái dùng TOL['objs'] làm ngưỡng cửa sổ objs sau nhiệm vụ.
TOL = {'objs': 120, 'geo': 300, 'tex': 300, 'prog': 60, 'dom': 80, 'ls': 40000}
# Phép thử chứng minh LOI #66: CAM_PROOF_OBJS=N giữ lại N mesh vĩnh viễn sau
# mỗi nhiệm vụ — creep() vẫn phải báo FAIL objs (cửa sổ min không lọc được
# vật bền vững). Mặc định 0 = tắt.
PROOF = int(os.environ.get('CAM_PROOF_OBJS', '0'))
WON = ASSIST = 0

def res(name, ok, note=''):
    R.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + ((' — ' + str(note)) if note else '')
          + ' [t+%ds]' % (time.time() - T0), flush=True)

async def J(g, code):
    v = await g.js(code)
    try: return json.loads(v)
    except Exception: return v

async def step(g, n=30): await g.js('for(let i=0;i<%d;i++)__step(1/60);1' % n)

async def info(g): return json.loads(await g.js('JSON.stringify(GH.story.debug.info())'))

async def leak(g, tag, win=False, pre=None):
    """One scene/GPU sample. pre= hands warm()'s settled plateau sample over as
    the base (LOI #66 follow-up) so the base is not re-sampled at a transient
    moment. win=True on post-mission samples (LOI #66): live
    open-world traffic — a nail-scatterer job (scooter + driver rig, escapes at
    JOB_TIME=75s), changing traffic/pedestrian density — moves objs by hundreds
    of nodes and is NOT a leak. If the first sample is already within objs
    tolerance of base it is recorded as-is (quiet world, nothing to exclude).
    Otherwise the world keeps stepping — unpaused, story idle, so the game's own
    event clocks run — in 0.5s chunks and the LOWEST-objs sample is recorded,
    exiting as soon as it is within tolerance. The 360s cap bounds every event
    clock: a fresh job can spawn at most cdT 22s + ambT 165s into the window and
    lives JOB_TIME=75s; a stall biz lasts BIZ_TIME=45s; nail strips are pooled
    (visibility-toggled, zero obj cost). objs here is already the group-filtered
    residue (EXCL_GROUPS, Q6 ruling 23/12): world-streaming groups leave the
    count entirely, so their churn no longer needs absorbing. Persistent growth
    in the RESIDUE groups is NOT filtered — it never comes down within the cap,
    so creep() still fails on it (CAM_PROOF_OBJS proves exactly that). creep()'s
    tolerances are untouched: the window only decides WHICH sample is recorded.
    The OBJWIN line makes every windowed sample greppable in the run log; a
    cap-hit also prints OBJGRP (per-group delta vs base) for the next iteration."""
    m = pre if pre is not None else json.loads(await g.js(LEAKJS))
    if win and LEAK:
        b = LEAK[0][1].get('objs', -1)
        if b > 0 and m['objs'] > b + TOL['objs']:
            first, first_all, best, n = m['objs'], m.get('objsAll', -1), m, 0
            while n < 720 and best['objs'] > b + TOL['objs']:
                await step(g, 30)
                n += 1
                m2 = json.loads(await g.js(LEAKJS))
                if m2['objs'] < best['objs']: best = m2
            clean = best['objs'] <= b + TOL['objs']
            print('OBJWIN %s objs %s→min %s (objsAll %s→%s) qua %s mẫu 0.5s (%.0fs sim) — %s'
                  % (tag, first, best['objs'], first_all, best.get('objsAll', -1),
                     n + 1, (n + 1) * 0.5,
                     'đã về trong dung sai' if clean else
                     'VẪN CAO sau cap — ghi mức thấp nhất'), flush=True)
            if not clean:   # LOI #66: nhóm nào còn tăng sau cap — chẩn đoán lớp sau
                bp, mp = LEAK[0][1].get('parts', {}), best.get('parts', {})
                d = sorted(((mp.get(k, 0) - bp.get(k, 0), k) for k in set(bp) | set(mp)),
                           reverse=True)
                print('OBJGRP %s Δ nhóm so với base (top tăng): %s'
                      % (tag, ', '.join('%s %+d' % (k, v) for v, k in d[:6] if v > 0)
                         or '(không nhóm nào tăng)'), flush=True)
            m = best
    LEAK.append((tag, m))
    return m

WARM_STEP = 225   # m — grid spacing; at y=400 the frustum ground footprint is ~480m tall, so consecutive points overlap
WARM_CHUNK = 20   # grid points per g.js call — keeps each synchronous render task far under the CDP 90s timeout

async def warm(g):
    """LOI #66: warm the GPU before the base sample is taken. three.js uploads a
    geometry/texture on first frustum entry (all content is built at load — there
    is no lazy build), so the t+9s base at spawn only counts what happened to be
    in view at spawn; the first mission into a district then "leaks" the
    district's one-time upload (~+800 geo / ~+600 tex) before plateauing. Sweep
    an overhead camera over the whole map so renderer.info.memory reflects the
    steady state before leak('base') — measurement correctness only: creep() and
    every gate number (tolerances, streaks, heap multiplier) are untouched.
    The camera alone moves (freeCam override + __render hook); the player is
    never teleported, so no giver-proximity trigger fires. The WARM diagnostic
    line is print-only and never enters LEAK — LEAK[0] must stay the 'base'
    sample creep() compares against."""
    if not await J(g, 'typeof window.__render==="function"'):
        res('warm base (hook __render)', False, 'thiếu hook __render — không warm được GPU')
        return
    pts = await J(g, """(()=>{const R=GH.city&&GH.city.roads;if(!R||!R.nodes||R.nodes.length<8)return -1;
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
      for(const n of R.nodes){if(n.x<x0)x0=n.x;if(n.x>x1)x1=n.x;if(n.z<z0)z0=n.z;if(n.z>z1)z1=n.z;}
      const out=[];for(let x=x0-300;x<=x1+300;x+=%d)for(let z=z0-300;z<=z1+300;z+=%d)
        out.push([Math.round(x),Math.round(z)]);
      window.__warmPts=out;window.__warmI=0;return out.length})()""" % (WARM_STEP, WARM_STEP))
    if not isinstance(pts, int) or pts < 1:
        res('warm base (grid road nodes)', False, 'không đọc được road nodes — không warm được GPU')
        return
    m0 = json.loads(await g.js(LEAKJS))
    done = 0
    while done < pts:
        done = await J(g, """(()=>{let i=0;const pts=window.__warmPts;
      while(window.__warmI<pts.length&&i<%d){const p=pts[window.__warmI++];
        GH.freeCam={p:[p[0],400,p[1]+30],l:[p[0],0,p[1]]};
        __render();__render();i++}
      return window.__warmI})()""" % WARM_CHUNK)
    await g.js('GH.freeCam=null;for(let i=0;i<3;i++)__render();1')
    m2 = json.loads(await g.js(LEAKJS))
    # CharRenderer keeps ~40 skinned rigs attached to the NEAREST walkers to the
    # camera (35_chars.js select(), re-picked on a 0.2 s sim tick) — an overhead
    # sweep detaches them all, so objs sits ~3000 nodes low right after the
    # restore. Settle under the player camera first: without this the base is
    # artificially low and every mission reads as an objs leak.
    await step(g, 120)
    m1 = json.loads(await g.js(LEAKJS))
    print('WARM pts=%s geo %s→%s tex %s→%s prog %s→%s objs %s→%s→%s heap %.0fMB→%.0fMB→%.0fMB'
          % (pts, m0['geo'], m1['geo'], m0['tex'], m1['tex'], m0['prog'], m1['prog'],
             m0['objs'], m2['objs'], m1['objs'],
             m0['heap'] / 1e6, m2['heap'] / 1e6, m1['heap'] / 1e6), flush=True)
    # LOI #66 (23/12 follow-up): ambient fill-in ramp. The open-world population
    # keeps growing for minutes of sim after boot — traffic/ped spawners push
    # objs up ~+300-400 nodes over the first ~5 sim-minutes (23/12 clean run:
    # objs 7100 at this settle, but the first mission's sample ~2 sim-minutes
    # later reads 7486; Q3's cold probe shows the same ramp — base 6977 at t+9s
    # vs m50 8118 later). A base sampled mid-ramp undercounts the steady state,
    # so every mission reads as objs "growth" (+476 in that run; m46's min alone
    # +298 over base). Settle to the plateau: step 360 s of sim in 10 s chunks
    # (logging every 30 s), then record the quietest of the last 9 samples (90 s
    # tail — shaves transient spikes without reaching back into the ramp).
    # Measurement correctness only: TOL, streak rules, the heap multiplier and
    # creep() are untouched, and CAM_PROOF_OBJS=150 still fails — kept meshes
    # never come down within the settle, so the base cannot absorb them.
    hist = []
    for k in range(36):
        await step(g, 600)
        mk = json.loads(await g.js(LEAKJS))
        hist.append(mk)
        if k % 3 == 2:
            print('SETTLE t+%ds objs %s geo %s heap %.0fMB'
                  % ((k + 1) * 10, mk['objs'], mk['geo'], mk['heap'] / 1e6), flush=True)
    m1 = min(hist[-9:], key=lambda s: s['objs'])
    print('SETTLE base objs %s→%s (objsAll %s→%s, min of last 9 of 36 samples, plateau)'
          % (hist[0]['objs'], m1['objs'], hist[0].get('objsAll', -1), m1.get('objsAll', -1)),
          flush=True)
    return m1

async def unpause(g):
    """Real-key unpause — a batch that ends inside a dialog leaves paused=true
    (openTalk pauses, dlgClose restores), and addon keys bail while paused."""
    for _ in range(3):
        if not await J(g, 'GH.state.paused===true'): return True
        await g.key('Escape', 0.04); await step(g, 5)
    return not await J(g, 'GH.state.paused===true')

async def settle(g, tries=40):
    """Real keys through talk/post/card overlays until idle. A mission QUESTION
    dialog (choices open) is left alone: PILOT.play answers it with the policy
    pick — blind Digit1s here answered live/home questions before the policy
    could (LOI #22/#23 class of wrong answers)."""
    for i in range(tries):
        f = await info(g)
        if f['phase'] == 'idle': return f
        if f['phase'] in ('talk', 'post'):
            dlg = await J(g, '(()=>{const u=PILOT.ui();if(!u||!u.dlg)return"none";'
                             'return (u.dlg.ch&&u.dlg.ch.length)?"choice":"cap"})()')
            if dlg == 'choice': return f            # question — PILOT.play + window.O.pick
            await g.key('Enter', 0.025)
            if dlg == 'none' and i % 7 == 6: await g.js('PILOT.tap("Digit1");1')   # hidden-dialog fallback
        elif f['phase'] == 'card':
            await g.key('Enter', 0.03)
        elif f['phase'] == 'intro':
            await g.js('PILOT.frames(0.5);PILOT.tap("Enter");1')
        await step(g, 4)
    return await info(g)

async def checkpoint(g):
    """Persist the game's OWN save (localStorage) so a later run resumes exactly."""
    sv = await g.js("localStorage.getItem('hanoi36_story')")
    ms = await g.js("localStorage.getItem('hanoi36_save')")
    if sv:
        with open(SAVEF, 'w') as f:
            f.write(json.dumps({'story': sv, 'save': ms}))

async def seed(g):
    ck = json.load(open(SAVEF))
    parts = ["localStorage.setItem('hanoi36_story',%s)" % json.dumps(ck['story'])]
    if ck.get('save'): parts.append("localStorage.setItem('hanoi36_save',%s)" % json.dumps(ck['save']))
    await g.send('Page.addScriptToEvaluateOnNewDocument',
                 source='(()=>{try{%s}catch(e){}})()' % ';'.join(parts))

CLEAR = """(()=>{try{const d=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);
  if(k&&k.indexOf('hanoi36')===0)d.push(k);}for(const k of d)localStorage.removeItem(k);}catch(e){}})()"""

def creep():
    """Memory/scene-object metrics must not increase over the campaign.
    Post-mission objs samples are min-windowed by leak(win=True) (LOI #66) —
    the tolerances and streak rules below are UNCHANGED per the 23/12 call."""
    bad = []
    base = LEAK[0][1]
    for k, t in TOL.items():
        if base.get(k, -1) < 0: continue
        run, streak, worst = base[k], 0, 0
        for _, m in LEAK[1:]:
            if m[k] > run: streak += 1; run = m[k]
            else: streak = 0
            worst = max(worst, streak)
        if run - base[k] > t or (k in ('objs', 'geo', 'tex', 'prog') and worst >= 18):
            bad.append('%s %s→%s (+%s, streak %s)' % (k, base[k], run, run - base[k], worst))
    h = [m.get('heap', -1) for _, m in LEAK]
    if base.get('heap', -1) > 0 and max(h) > base['heap'] * 1.6 + 24e6:
        bad.append('heap %.0fMB→%.0fMB' % (base['heap'] / 1e6, max(h) / 1e6))
    return bad

# ---------------------------------------------------------------- mission play
async def play_mid(g, mid):
    """One mission: giver talk via real keys + PILOT.play batches; fall back to
    debug.complete (ASSISTED) when the autopilot cannot win within PER seconds."""
    global WON, ASSIST
    mark = len(g.logs)
    f = await settle(g)
    await unpause(g)
    await g.js('GH.police.setHeat(0);GH.player.state.health=100;1')
    if f['next'] != mid:
        res(mid, False, 'order broken: next=%s want %s (phase %s)' % (f['next'], mid, f['phase']))
        return False
    # Persistent mission options (mission.py pattern): the SAME object every batch,
    # so a policy's window.O.pick reaches PILOT.play's o.pick (ch2_ghenhe/goat,
    # ch5_home, ch6_live) and per-mission state (ch6_timem o.leg/o.lx) survives
    # between calls. A fresh literal per batch reset both → random picks.
    await g.js('window.O={id:%s,T:900,wallMs:%d,max:13,foot:%s,bad:false};PILOT.trace.length=0;1'
               % (json.dumps(mid), int(PER * 1000), 'true' if mid in FOOT else 'false'))
    how, note, t_m = None, '', time.time()
    while time.time() - t_m < PER:
        f = await info(g)
        if mid in f['done']: how, note = 'WON', note or 'already done'; break
        cur = await J(g, '(()=>{const c=window.__cur&&window.__cur();return !!(c&&c.def)})()')
        if cur:
            pass                       # mission active or dialog open — play drives/answers
        elif f['phase'] != 'idle':
            f = await settle(g, 15)    # intro / card / fail cap before the giver
            if mid in f['done']: how, note = 'WON', note or 'done during settle'; break
            if f['phase'] == 'idle':   # settled to the giver — place & ride over
                pl = await g.js(PLACE)
                if pl == 'no': await step(g, 90); continue
            # still 'talk' with a question open: fall through — play answers it
        else:
            pl = await g.js(PLACE)     # road-node start, mission.py precedent
            if pl == 'no':             # giver not spawned yet
                await step(g, 90); continue
        r = await g.js('PILOT.play(window.O)')
        if not isinstance(r, dict):
            note = 'play JSERR: %s' % str(r)[:90]; break
        sim = r.get('sim', 0)
        if r.get('r') == 'WON': how, note = 'WON', 'sim %.0fs' % sim; break
        if r.get('r') == 'FAILED':
            tail = await g.js('(PILOT.trace||[]).slice(-3).join(" ~ ").slice(0,220)')
            note = 'FAILED (sim %.0fs) %s; retrying' % (sim, tail)
            await g.js('PILOT.trace.length=0;1')
            await unpause(g); await settle(g, 12); continue
        if r.get('r') == 'UILOOP':
            note = 'UILOOP sim %.0fs' % sim; break
        note = note or ('autopilot %s' % r.get('r'))   # MORE/TIMEOUT: keep batching
    if how is None:
        tail = await g.js('(PILOT.trace||[]).slice(-3).join(" ~ ").slice(0,220)')
        await g.js('GH.story.debug.complete(%s);1' % json.dumps(mid))
        ASSIST += 1
        how, note = 'ASSISTED', (note or 'no progress') + ' → debug.complete; trace: %s' % (tail or '-')
    else:
        WON += 1
    f = await settle(g, 30)                    # win dialog / phây / chapter card
    await unpause(g)
    await step(g, 20)
    if PROOF > 0:
        pr = await g.js(PROOFJS % PROOF)
        print('PROOF +%s mesh bền vững trước leak(%s) [t+%ds]' % (pr, mid, time.time() - T0), flush=True)
    await leak(g, mid, win=True)
    e = [l for l in g.logs[mark:] if l.startswith('EXC')]
    ok = f['phase'] in ('idle', 'card') and mid in f['done'] and not e
    res('%s %s' % (mid, how), ok, (note + ' | ' if note else '') + ('EXC: ' + e[0][:120] if e else '')
        + 'phase %s' % f['phase'])
    return ok

# ---------------------------------------------------------------- ending
async def play_ending(g):
    seen, t_e = [], time.time()
    i = await J(g, "JSON.stringify(GH.storyEnding.debug.info())")
    if not isinstance(i, dict) or not i.get('active'):
        for _ in range(20):                    # maybeEnding fires on the last succeed
            await step(g, 30)
            i = await J(g, "JSON.stringify(GH.storyEnding.debug.info())")
            if isinstance(i, dict) and i.get('active'): break
    while time.time() - t_e < 90:
        i = await J(g, "JSON.stringify(GH.storyEnding.debug.info())")
        if not isinstance(i, dict) or not i.get('active'): break
        if i.get('stage') not in seen:
            seen.append(i.get('stage'))
            await snap(g, 'camp_end_%02d_%s' % (len(seen), i.get('stage')))
            if i.get('kind') == 'credits':     # the Facebook wall scrolls itself
                for _ in range(10):
                    await g.js('for(let k=0;k<180;k++)PILOT.frames(1/30);1')
                    i2 = await J(g, "JSON.stringify(GH.storyEnding.debug.info())")
                    if not (isinstance(i2, dict) and i2.get('active')): break
                continue
        await g.key('Enter', 0.03)
        await step(g, 3)
    fin = await J(g, "JSON.stringify(GH.storyEnding.debug.info())")
    sv = await info(g)
    dom = await J(g, "JSON.stringify({disp:(document.querySelector('#se-root')||{style:{}}).style.display,"
                     "paused:GH.state.paused,active:GH.storyEnding.active})")
    await g.js('GH.police.setHeat(0);GH.player.state.health=100;1')
    p0 = json.loads(await g.js('JSON.stringify(PILOT.pos())'))
    await g.js("PILOT.hold('ArrowUp',true);for(let i=0;i<120;i++)__step(1/60);PILOT.hold('ArrowUp',false);void 0")
    p1 = json.loads(await g.js('JSON.stringify(PILOT.pos())'))
    moved = math.hypot(p1['x'] - p0['x'], p1['z'] - p0['z'])
    await leak(g, 'after-ending', win=True)
    await snap(g, 'camp_end_99_freeroam')
    ok = (isinstance(fin, dict) and fin.get('done') and not fin.get('active')
          and not fin.get('skipped') and sv['ending'] is True
          and dom['disp'] == 'none' and not dom['paused'] and not dom['active']
          and moved > 1.0)
    res('cảnh kết 1→50', ok, 'stages %s, free-roam %.1fm, save.ending=%s overlay=%s paused=%s'
        % (seen, moved, sv['ending'], dom['disp'], dom['paused']))

# ---------------------------------------------------------------- driver
async def run(g):
    global ALL
    resumed = (not FRESH) and os.path.exists(SAVEF)
    await (seed(g) if resumed else g.send('Page.addScriptToEvaluateOnNewDocument', source=CLEAR))
    await patched(g, URL)
    ALL = json.loads(await g.js(ALL_IDS))
    await g.js('window.__run=false;if(window.ghStart)ghStart();1')
    await step(g, 40)
    f = await info(g)
    if resumed:
        res('nối tiếp save thật', bool(f['done']) or f['ending'] is True,
            'done=%s next=%s ending=%s (checkpoint %s)' % (len(f['done']), f['next'], f['ending'], SAVEF))
    else:
        vis = await J(g, "(()=>{const e=document.getElementById('st-intro');"
                         "return e?getComputedStyle(e).display+'/'+(document.getElementById('st-in-place')||{}).textContent:'gone'})()")
        res('save trắng → màn phòng giam', f['phase'] == 'intro' and str(vis).startswith('flex/Phòng giam'),
            'phase=%s #st-intro=%s' % (f['phase'], vis))
        await snap(g, 'camp_00_prison')
        for _ in range(30):
            if f['phase'] != 'intro': break
            await g.js('PILOT.frames(0.5);PILOT.tap("Enter");1'); await step(g, 5)
            f = await info(g)
        res('intro kết thúc', f['phase'] != 'intro' and f['introSeen'] is True, 'phase=%s introSeen=%s' % (f['phase'], f['introSeen']))
    await step(g, 90)                          # wait for the first giver to spawn
    base = await warm(g)                       # LOI #66: warm GPU + settle the ambient ramp before the base sample
    await leak(g, 'base', pre=base)
    cards0 = len(f.get('cardSeen') or [])
    n = len(ALL)
    for mid in ALL:
        f = await info(g)
        if mid in f['done']: continue
        if time.time() - T0 > BUDGET:
            await checkpoint(g)
            done = len((await info(g))['done'])
            print('CHECKPOINT %d/%d saved to %s — chạy lại campaign.py để tiếp' % (done, n, SAVEF), flush=True)
            print('CAMPAIGN SPLIT (không phải lỗi) — save thật đã lưu', flush=True)
            return
        if not await play_mid(g, mid):
            await checkpoint(g)
            if sum(1 for _, ok in R if not ok): sys.exit(1)
            return
        f = await info(g)
        if len(f.get('cardSeen') or []) > cards0:
            cards0 = len(f['cardSeen'])
            await snap(g, 'camp_card_%d' % cards0)
        await checkpoint(g)
    fin = await info(g)
    if fin['ending'] is True and not await J(g, "GH.storyEnding.debug.info().active===true"):
        res('cảnh kết đã chạy', fin['done'] and len(fin['done']) == n,
            'save.ending=true — kết chạy ở phiên trước (save thật nối tiếp)')
    else:
        await play_ending(g)
    bad = creep()
    res('không tràn bộ nhớ/object', not bad,
        ('; '.join(bad) if bad else '%d mẫu: ' % len(LEAK)) + (
        '' if bad else 'objs %s→%s geo %s→%s dom %s→%s heap %s→%sMB'
        % (LEAK[0][1]['objs'], LEAK[-1][1]['objs'], LEAK[0][1]['geo'], LEAK[-1][1]['geo'],
           LEAK[0][1]['dom'], LEAK[-1][1]['dom'],
           round(LEAK[0][1]['heap'] / 1e6), round(LEAK[-1][1]['heap'] / 1e6))))
    await checkpoint(g)
    nok = sum(1 for _, ok in R if ok)
    print('---')
    if nok == len(R) and len(fin['done']) == n:
        print('CAMPAIGN PASS — %d/%d nhiệm vụ (WON %d, ASSISTED %d) + kết, %d mẫu chống tràn, %.0fs'
              % (n, n, WON, ASSIST, len(LEAK), time.time() - T0), flush=True)
    else:
        print('CAMPAIGN INCOMPLETE — %d/%d pass' % (nok, len(R)), flush=True)
        sys.exit(1)