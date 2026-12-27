# GOPY.md muc D/E (my phan Q5) — automated verification of cosmetic items:
#   P1 item 2: 'move' hint shows the walking variant on foot ('đi bộ'), switches
#        to the driving variant ('lái xe') while riding, switches back on dismount.
#   P2 item 1: while the BỊ BẮT overlay (#sh-bust) is up, #tp-tip is hidden and
#        the hint clock pauses; Enter skips the overlay and the tip returns.
#   P3 item 3: dest mark (#st-dest) never overlaps the traffic-light chip band
#        (#rl-chip ∪ #sh-toasts) nor the tip box (#tp-tip) at any visible sample.
#        Positive control: raw projection of the dest anchor hits the band →
#        rendered label is clamped to band.bottom+46 (never intersecting);
#        achievement popup (#ach .pn) open → label hidden, closed → label back.
#        Negative control: low camera pitch → anchor outside every band → label
#        rendered at its raw position (clamp does not misfire).
#   P4 item 4: L-menu .mm-panel has the dark thin scrollbar (scrollbar-width
#        thin, scrollbar-color rgb(74,80,96) ...) — committed in 2d1abb08.
#   H  no uncaught exceptions for the whole run.
# Method: rAF stays frozen (window.__run=false, bust58 pattern). Sim advances via
# batched __step(1/60) tasks; camera/DOM settle via repeated __render() calls
# with wall-clock gaps (dt clamped to 0.1 s in frame()). GL is stubbed for the
# whole run (GLOFF: renderer.render no-op + post.enabled=false — a nogl frame
# costs 0.033 s vs 0.468 s with GL, measured by the diagnostic probe); shot()
# re-enables GL for one real frame before each capture. Every rect read + raw
# projection happens in ONE JS task (probe-load-resistance rule). The raw
# projection re-derives the label anchor with the exact story.js math
# (destV.set(destX, groundY+4.2, destZ); v.project(camera)) via
# GH.camera.position.constructor — no window.THREE needed.
# Run-2 fixes (validated by /tmp/qa/polish_probe.py):
#   * P1: the player SPAWNS MOUNTED next to the ch1 giver; story promptTick()
#     shows #st-prompt (a tips BUSY id) once the scooter rolls to a stop within
#     15 m → the hint clock froze (run 1: playT 2.8) and #tp-tip was never
#     created (el is lazy — only showTip calls ensureEl). P1 now dismounts,
#     teleports 30 m away, then waits (chunked steps) for playT≥4.3 (move hint
#     fires at=4) with no BUSY overlay open. Intro/card DOM hides are wall-clock
#     setTimeouts → renderN() turns the event loop so they fire. Mounting uses
#     the teleport-adjacent tapE branch: PILOT.mount's far-vehicle branch holds
#     ArrowUp, and the move hint's dismiss codes are WASD/arrows only.
#   * P3: PLACE also sets camera.dist (orbit damp target 4.4/5.4) and sample()
#     settles the camera (render until anchor NDC + camera pos are stable)
#     before reading; run-1's off-screen raw (631,−1330) was an unsettled
#     camera, not elevation (probe: dest groundY == player groundY == 0).
# Run-3 fix (validated by /tmp/qa/polish_probe2.py → polish_probe2.txt):
#   * P3c (run 2: 18/19 — 7 band clamps printed, counter kept 0): PLACE parks
#     the player on the FAR side of the dest from the pole, so player→pole =
#     D + pd, and the old gap=|pd−D|≤28 filter never produced a pair inside
#     the 45 m chip range (HUD_R2) → the chip was null in every scan-B sample
#     and the band was the leftover mission-start toast (bottom 152). CHIPPAIRS
#     now keeps D+pd≤44 only; scan B stubs hud.toast + drains #sh-toasts so the
#     band is the chip alone, and sweeps pitch 0.30/0.33/0.36 (probe2: chip
#     [64, 93.5] at D=22 pd=5.8, raw ly 82–113 → clamp el.b=140, ≥2 geoms).
# Run-4 fix (probe3 /tmp/qa/polish_probe3.txt): run 3 was 19/19 but the two
#   panel screenshots did not match the check that ordered them (muc3_ach.jpg
#   showed the journal, muc4_menu.jpg the popup). probe3: #mm-root is created
#   lazily by the first KeyL; the journal (z60) paints over the popup (z45) and
#   KeyL also closes the popup. Now each panel shot is preceded by a
#   mutual-exclusion guard + a PSTATE re-read (2 extra checks), and shot() logs
#   the ach/mm state pre/post capture so image ↔ state is tied in the log.
# Screenshots (OUT): gopy_muc2_walk, gopy_muc2_riding, gopy_muc1_bust,
#                    gopy_muc3_chip, gopy_muc3_ach, gopy_muc4_menu
# Run: OUT=/tmp/qa/polish SIZE=1280,660 timeout 900 python3 tools/studio/play.py tools/studio/polish_gopy_test.py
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

# GL stub: frame() renders through renderer.render when post is disabled; stubbing
# it (plus post.enabled=false) makes nogl frames 14× cheaper. __captureRaw talks to
# the GL context directly and is unaffected.
GLOFF = ("(()=>{if(GH.post){GH.post.__we=GH.post.enabled;GH.post.enabled=false;}"
         "if(GH.renderer){GH.renderer.__rr=GH.renderer.render;GH.renderer.render=function(){;}}return 1;})()")
GLON = ("(()=>{if(GH.renderer&&GH.renderer.__rr){GH.renderer.render=GH.renderer.__rr;delete GH.renderer.__rr;}"
        "if(GH.post&&('__we' in GH.post)){GH.post.enabled=GH.post.__we;delete GH.post.__we;}return 1;})()")

async def renderN(g, n=8):
    """n real frames with wall-clock gaps: camera lookCur lerp + rx/rz interp +
    addon.frame (story destTick/showDestLabel, redlight chip) all advance, and the
    gaps turn the event loop so wall-clock DOM timers (intro/card hides) fire."""
    for _ in range(n):
        await g.js('window.__render();1')
        await asyncio.sleep(0.03)

PSTATE = """(()=>{const a=document.getElementById('ach'),m=document.getElementById('mm-root');
  return {ach:a?getComputedStyle(a).display:'NOEL',mm:m?getComputedStyle(m).display:'NOEL'};})()"""

async def shot(g, name):
    """One real GL frame (the canvas otherwise keeps the last painted one),
    capture, then re-stub GL. Prints the ach/mm panel state around the capture
    so every image can be tied to the DOM state at capture time (run 3 shipped
    two images whose panel did not match the check that ordered them)."""
    print('SHOT %s pre=%s' % (name, await J(g, PSTATE, 'SHP')), flush=True)
    await g.js(GLON)
    await g.js('window.__render();1')
    await asyncio.sleep(0.05)
    await g.shot(name)
    print('SHOT %s post=%s' % (name, await J(g, PSTATE, 'SHP')), flush=True)
    await g.js(GLOFF)

# ---- toast control for the chip scan (probe2) ----
# The mission-start toast (story.js:1520, ~3.7 s life) plus any re-fired hint
# toasts keep #sh-toasts alive; the band rect is the union, so a toast below
# the chip masks the chip clamp. TSTUB silences new toasts (story.js and
# redlight.js read ctx.hud.toast at call time), DRAIN clears the stack.
TSTUB = "(()=>{if(GH.hud&&!GH.hud.__t){GH.hud.__t=GH.hud.toast;GH.hud.toast=function(){};}return 1;})()"
TSTR = "(()=>{if(GH.hud&&GH.hud.__t){GH.hud.toast=GH.hud.__t;delete GH.hud.__t;}return 1;})()"
DRAIN = ("(()=>{const tb=document.getElementById('sh-toasts');"
         "if(tb)tb.innerHTML='';return tb?tb.children.length:-1;})()")
TOASTN = "(()=>{const tb=document.getElementById('sh-toasts');return tb?tb.children.length:-1;})()"

async def drain_toasts(g, tries=8):
    for _ in range(tries):
        await g.js(DRAIN); await step(g, 6); await renderN(g, 1)
        if await J(g, TOASTN, 'DR') == 0: return True
    return False

# ---- bust58 strings (verbatim — proven on the same harness) ----
BUSTSETUP = """(function(stars, cap){
  var ps = GH.player.state;
  ps.bustHold = 0;
  GH.police.heatCap = cap;
  GH.police.addHeat(stars);
  var c = GH.police.spawnChaser(ps.x + 0.5, ps.z + 0.5);
  c.mode = 'run'; c.mt = 1; c.x = ps.x + 0.5; c.z = ps.z + 0.5;
  return {stars: GH.police.stars, heat: GH.police.heat};
})"""

BUSTCAP = """(()=>{const lid=GH.police.lastBust?GH.police.lastBust.id:-1;
  for(let k=0;k<600;k++){__step(1/60);
    const lb=GH.police.lastBust;
    if(lb&&lb.id!==lid){GH.hud.update(GH.player.state,GH.missions,null);
      return {fired:true,frames:k,disp:getComputedStyle(document.getElementById('sh-bust')).display,
        txt:document.getElementById('sh-bust').textContent.slice(0,200)};}}
  return {fired:false,frames:600,disp:'?',txt:''};})()"""

REFRESH = ('GH.police.lastBust&&(GH.police.lastBust.at=Date.now());'
           'GH.hud.update(GH.player.state,GH.missions,null);1')

TIP = """(()=>{const e=document.getElementById('tp-tip');
  return e?{disp:getComputedStyle(e).display,txt:(e.querySelector('.vi')||e).textContent}:null;})()"""

TIPS_PLAYT = "(()=>{const t=GH.addons.find(a=>a.id==='tips');return t?t.debug.playT:-1;})()"

# playT + open BUSY overlays in one read — the P1 wait loop needs both (the tips
# busy cache lags the DOM by ≤0.2 s of sim, so playT alone can be stale).
WAITCHK = """(()=>{const t=GH.addons.find(a=>a.id==='tips');
  const ids=['st-intro','st-card','st-dlg','st-prompt','st-cue','mm-root','hp-ov','sh-bigmap','sh-bust'];
  const open=ids.filter(id=>{const n=document.getElementById(id);
    return n&&getComputedStyle(n).display!=='none';});
  return {t:t?+t.debug.playT.toFixed(2):-1,open:open};})()"""

MOVEAWAY = "(()=>{GH.player.teleport(GH.player.state.x+30,GH.player.state.z,GH.player.state.heading||0);return 1;})()"

async def tipRead(g, tag, tries=2):
    """Read #tp-tip; if it is not visible yet, advance sim + frames once more and
    re-read (the tips busy cache refreshes every 0.2 s of sim)."""
    t = None
    for _ in range(tries):
        t = await J(g, TIP, tag)
        if t and t['disp'] == 'block': return t
        await step(g, 30); await renderN(g, 2)
    return t

# One-task zone read for the dest-mark scan: visible rects of every fixed UI zone
# the label must avoid + the raw anchor projection (story.js math mirrored).
SAMPLE = """(()=>{
  const qEl=(n)=>{if(!n)return null;const s=getComputedStyle(n);
    if(s.display==='none'||s.visibility==='hidden')return null;
    const r=n.getBoundingClientRect();
    return (r.width>1&&r.height>1)?{l:r.left,t:r.top,r:r.right,b:r.bottom}:null;};
  const q=(id)=>qEl(document.getElementById(id));
  const tb=document.getElementById('sh-toasts');
  const info=GH.story.debug.info();const d=info.dest;
  const ac=document.getElementById('ach');
  const out={phase:info.phase,dest:d?{x:d.x,z:d.z,d:d.d,inView:d.inView}:null,
    chip:q('rl-chip'),toast:(tb&&tb.children.length)?qEl(tb):null,
    tip:q('tp-tip'),el:q('st-dest'),pn:null};
  if(ac&&getComputedStyle(ac).display!=='none')out.pn=qEl(ac.querySelector('.pn'));
  if(d&&GH.camera){try{
    const V=GH.camera.position.constructor;
    const gy=(GH.city&&GH.city.groundY)?(GH.city.groundY(d.x,d.z)||0):0;
    const v=new V(d.x,gy+4.2,d.z);
    GH.camera.updateMatrixWorld();v.project(GH.camera);
    out.rawLx=(v.x*.5+.5)*innerWidth;out.rawLy=(-v.y*.5+.5)*innerHeight;
  }catch(e){out.rawErr=String(e).slice(0,80);}}
  return out;})()"""

PLACE = ('(()=>{const inf=GH.story.debug.info();const d=inf.dest;if(!d)return null;'
         'const D=%f,a=%f;'
         'GH.player.teleport(d.x-Math.sin(a)*D,d.z-Math.cos(a)*D,a);'
         'const c=GH.player.camera;c.yaw=a;c.pitch=%f;'
         'c.dist=(GH.player.state.vehicle?5.4:4.4);'
         'return {dx:d.x,dz:d.z,D:D,a:a};})()')

# Light poles near the dest that can carry the chip (traffic lightsAt filter).
# PLACE parks the player on the OPPOSITE side of the dest from the pole
# (d − sin(a)·D), so player→pole = D + pd; the countdown chip shows only
# inside HUD_R2 = 45 m (redlight.js:24) → keep D + pd ≤ 44 only. Run 2 used
# gap=|pd−D|≤28, which never put the player in range — the chip was null in
# every scan-B sample. Probe2 (/tmp/qa/polish_probe2.txt): the pd=5.8 pole
# gives chip rect [64, 93.5] at D=22, raw ly 82–113 → clamps at pitch .30–.36.
CHIPPAIRS = """(()=>{const d=GH.story.debug.info().dest;if(!d)return null;
  const tr=GH.traffic;const out=[];
  const poles=(GH.city.lightsPoles||[]).filter(p=>p&&isFinite(p.x)&&isFinite(p.z)
    &&(!tr||typeof tr.lightsAt!=='function'||!!tr.lightsAt(p.x,p.z,0.6)));
  for(const p of poles){const pd=Math.hypot(p.x-d.x,p.z-d.z);if(pd>40)continue;
    const a=Math.atan2(p.x-d.x,p.z-d.z);
    for(const D of [22,26,30,34,38]){if(D+pd>44)continue;
      out.push({a:a,D:D,pd:+pd.toFixed(1)});}}
  out.sort((u,v)=>u.pd-v.pd||u.D-v.D);return out.slice(0,8);})()"""

# Anchor projection + camera pos after one render — settle() iterates this until
# the values stop moving (orbit dist damp, lookCur lerp, occlusion clamps).
ANCH = """(()=>{window.__render();const inf=GH.story.debug.info();const d=inf.dest;if(!d)return null;
  const V=GH.camera.position.constructor;const gy=(GH.city&&GH.city.groundY)?(GH.city.groundY(d.x,d.z)||0):0;
  const v=new V(d.x,gy+4.2,d.z);GH.camera.updateMatrixWorld();v.project(GH.camera);
  const c=GH.camera.position;
  return [+(v.x).toFixed(4),+(v.y).toFixed(4),+(c.x).toFixed(2),+(c.y).toFixed(2),+(c.z).toFixed(2)];})()"""

async def settle(g, maxK=30, eps=0.002):
    """Render until the dest anchor NDC + camera pos are stable. Returns (k, last)."""
    prev = None; stable = 0; last = None
    for k in range(maxK):
        a = await J(g, ANCH, 'AN')
        if a is None: return (k, None)
        last = a
        if prev and max(abs(x - y) for x, y in zip(a, prev)) < eps:
            stable += 1
            if stable >= 3: return (k, last)
        else:
            stable = 0
        prev = a
        await asyncio.sleep(0.03)
    return (maxK, last)

def hit(r, lx, ly, HW=90, LH=42):
    """story.js hit(): anchor point vs rect expanded by the label's fixed box."""
    return bool(r) and lx + HW > r['l'] and lx - HW < r['r'] and ly > r['t'] and ly - LH < r['b']

def inter(a, b):
    return bool(a) and bool(b) and a['l'] < b['r'] and a['r'] > b['l'] and a['t'] < b['b'] and a['b'] > b['t']

def ubox(*rs):
    rs = [r for r in rs if r]
    if not rs: return None
    return {'l': min(r['l'] for r in rs), 't': min(r['t'] for r in rs),
            'r': max(r['r'] for r in rs), 'b': max(r['b'] for r in rs)}

async def sample(g, a, D, pitch, toast=False):
    """Place the player D m from the dest facing it, settle the camera, read.
    step(24) = 0.4 s of sim > the 0.3 s zone cache → the clamp uses rects read
    AFTER the toast appeared and the chip parked below it."""
    pl = await J(g, PLACE % (D, a, pitch), 'PL')
    if not pl:
        await g.js("GH.story.debug.start('ch1m1');1"); await renderN(g, 4)
        pl = await J(g, PLACE % (D, a, pitch), 'PL2')
        if not pl: return None
    if toast:
        await g.js("GH.hud.toast('Kiểm tra dải UI trên','band check','#ffd166');1")
    await step(g, 24)
    k, _ = await settle(g)
    s = await J(g, SAMPLE, 'SM')
    if s: s['_D'], s['_a'], s['_pitch'], s['_k'] = D, a, pitch, k
    return s

def classify(s):
    """→ (kind, note). kind ∈ clamp/free/viol/hidden/none."""
    if not s or s.get('rawLx') is None or not s['dest']: return 'none', ''
    band = ubox(s['chip'], s['toast'])
    lx, ly = s['rawLx'], s['rawLy']
    el, pn = s['el'], s['pn']
    if pn and hit(pn, lx, ly):
        return ('hidden', 'ach') if el is None else ('viol', 'ach open but label visible')
    if el is None: return 'hidden', 'label not in view'
    if inter(el, band) or inter(el, s['tip']): return 'viol', 'overlap rendered'
    raw_hits_band = hit(band, lx, ly)
    raw_hits_tip = hit(s['tip'], lx, ly)
    if raw_hits_band:
        want = band['b'] + 46
        return ('clamp', 'band b=%.0f el.b=%.0f raw=(%.0f,%.0f)' % (band['b'], el['b'], lx, ly)) \
            if abs(el['b'] - want) <= 2.5 else ('viol', 'clamp wrong %.0f vs %.0f' % (el['b'], want))
    if raw_hits_tip:
        return ('clamp', 'tip clamp') if abs(el['b'] - (s['tip']['t'] - 4)) <= 2.5 else ('viol', 'tip clamp wrong')
    return ('free', 'el.b=%.0f raw=%.0f' % (el['b'], ly)) if abs(el['b'] - ly) <= 3 else ('viol', 'raw drift %.0f vs %.0f' % (el['b'], ly))

async def run(g):
    await patched(g, os.environ.get('GAME'))
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await asyncio.sleep(.5)
    await g.js(GLOFF)
    mark = len(g.logs)
    # ---- boot into the world (bust58 sequence, rAF frozen) ----
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await step(g, 60)
    a0 = await J(g, "!!(GH.addons.find(a=>a.id==='tips')&&GH.addons.find(a=>a.id==='achieve'))", 'A0')
    ck('A0 tips+achieve addons reachable via GH.addons', a0 is True, a0)

    # ---- P1 item 2: move hint walk/ride variants ----
    # The player SPAWNS MOUNTED next to the ch1 giver; promptTick shows #st-prompt
    # (tips BUSY) once the scooter rolls to a stop within 15 m → run 1 froze at
    # playT 2.8 with no #tp-tip. Dismount, move 30 m away, wait for playT≥4.3.
    await g.js('PILOT.tapE();1'); await step(g, 6)
    await g.js(MOVEAWAY); await step(g, 24); await renderN(g, 4)
    w = None
    for i in range(14):
        await step(g, 30)
        w = await J(g, WAITCHK, 'WT')
        if w and w['t'] >= 4.3 and not w['open']: break
        if i in (3, 7, 11): await renderN(g, 2)
    tip = await tipRead(g, 'T1')
    ck('P1a move hint shows walking variant on foot',
       tip and tip['disp'] == 'block' and 'đi bộ' in tip['txt'], (tip, w))
    await shot(g, 'gopy_muc2_walk')
    # Mount through the teleport-adjacent tapE branch (re-teleport inside the retry
    # loop so PILOT.mount never takes its far-vehicle ArrowUp branch — ArrowUp would
    # dismiss the move hint, whose codes are WASD/arrows only).
    mounted = False
    for _ in range(6):
        mounted = await J(g, '!!(GH.player.state.vehicle&&!GH.player.state.onFoot)', 'GM')
        if mounted: break
        await g.js('''(()=>{const v=GH.startVehicle;if(v&&!GH.player.state.dead){
          GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<6;i++)__step(1/60);}})()''')
        await g.js('PILOT.mount();1'); await step(g, 30)
    ck('P1b mounted the start scooter', mounted)
    # Back 30 m away (mounted) so any spawn-area giver prompt cannot mask the read;
    # tips.update live-swaps curRide on mount, so the text is already the ride one.
    await g.js(MOVEAWAY); await step(g, 24); await renderN(g, 4)
    tip = await tipRead(g, 'T2')
    ck('P1c hint switches to driving variant while riding',
       tip and tip['disp'] == 'block' and 'lái xe' in tip['txt'], tip)
    await shot(g, 'gopy_muc2_riding')
    await g.js('PILOT.tapE();1'); await step(g, 20)
    tip = await tipRead(g, 'T3')
    ck('P1d hint back to walking variant after dismount',
       tip and tip['disp'] == 'block' and 'đi bộ' in tip['txt'], tip)

    # ---- P2 item 1: BỊ BẮT overlay hides the tip + pauses its clock ----
    await g.js('GH.player.state.money=1000000;1')
    await g.js(BUSTSETUP + '(1,1);1')
    bc = await J(g, BUSTCAP, 'BC')
    ck('P2a bust fired, BỊ BẮT overlay open', bc and bc['fired'] and bc['disp'] != 'none',
       bc and (bc['fired'], bc['disp']))
    # REFRESH re-anchors lastBust.at so the overlay's ~4.2 s wall auto-hide
    # cannot cut the reads below short (bust58 pattern).
    await g.js(REFRESH)
    await step(g, 30)                        # busy cache (0.2 s) notices sh-bust
    ta = await J(g, TIPS_PLAYT, 'TA')
    await step(g, 60)
    tb = await J(g, TIPS_PLAYT, 'TB')
    tip = await J(g, TIP, 'T4')
    ck('P2b tip hidden while BỊ BẮT overlay is up', tip and tip['disp'] == 'none', tip)
    ck('P2c hint clock paused during overlay',
       ta is not None and tb is not None and abs(tb - ta) < 0.005, (ta, tb))
    await shot(g, 'gopy_muc1_bust')
    await g.js("PILOT.tap('Enter');1"); await step(g, 30)
    tip = await tipRead(g, 'T5')
    ck('P2d tip returns after Enter skips the overlay',
       tip and tip['disp'] == 'block' and 'đi bộ' in tip['txt'], tip)

    # ---- P3 item 3: dest mark vs chip/toast band, tip box, achievement popup ----
    # retire any chaser left by P2 so no second bust can interrupt the scans
    await g.js('GH.police.clear();1')
    await g.js("GH.story.debug.start('ch1m1');1"); await renderN(g, 4)
    st = await J(g, 'GH.story.debug.info().cur', 'ST')
    ck('P3a ch1m1 active with a dest', st == 'ch1m1', st)
    kinds = {'clamp': 0, 'free': 0, 'viol': 0, 'hidden': 0, 'none': 0}
    notes = []
    shot_chip = False
    lastB = None   # first chip-clamp geometry (a, D, pitch) with a rendered label
    # Scan A: pitch 0.32 (default), toast up → band = union(toast, parked chip).
    # Probe-validated clamps at D∈{30,45,100} a=0.7 (raw ly≈117 → pushed to
    # band.bottom+46); far distances first — they project closest to the horizon.
    clampA = 0
    for D in (70, 45, 30, 22, 16, 12):
        for a in (0.7, 2.4, 4.0, 5.5):
            s = await sample(g, a, D, 0.32, toast=True)
            k, note = classify(s)
            kinds[k] += 1
            print('A D=%d a=%.1f k=%s %s' % (D, a, k, note[:90]), flush=True)
            if k == 'clamp':
                clampA += 1
                if clampA >= 3: break
            elif k == 'viol': notes.append(('A', D, a, note, s))
        if clampA >= 3: break
    ck('P3b toast-band clamp positive control (≥3 samples)', clampA >= 3,
       (clampA, notes[:2]))
    # Scan B: chip-band clamp positive control. Toasts stubbed + drained so the
    # band rect is the chip ALONE (run 2: the mission-start toast kept the band
    # at b=152 and the chip was null everywhere — player→pole = D+pd, out of
    # the 45 m chip range for every old pair). Pitch sweep inside the probe2
    # window (chip [64, 93.5], raw ly 82–113 → clamp el.b = 140). Fallback if
    # no pole is in chip range: toast band at pitch 0.40 — same clamp path.
    pairs = await J(g, CHIPPAIRS, 'CP') or []
    clampB = 0
    await g.js(TSTUB)
    await drain_toasts(g)
    for p in pairs:
        for pitch in (0.30, 0.33, 0.36):
            s = await sample(g, p['a'], p['D'], pitch, toast=False)
            k, note = classify(s)
            kinds[k] += 1
            print('B a=%.2f D=%d p=%.2f pd=%s k=%s %s chip=%s toast=%s' % (
                p['a'], p['D'], pitch, p['pd'], k, note[:70],
                json.dumps(s and s.get('chip')), json.dumps(s and s.get('toast'))),
                flush=True)
            if k == 'clamp' and s and s['chip'] and not s['toast']:
                clampB += 1
                if lastB is None and s['el']: lastB = (p['a'], p['D'], pitch)
                if not shot_chip and clampB >= 1:
                    await shot(g, 'gopy_muc3_chip'); shot_chip = True
                if clampB >= 2: break
            elif k == 'viol': notes.append(('B', p, note, s))
        if clampB >= 2: break
    await g.js(TSTR)
    if clampB < 2:   # no pole in chip range (or misses) — fall back to toast band
        for D in (16, 22, 30):
            for a in (0.7, 2.4):
                s = await sample(g, a, D, 0.40, toast=True)
                k, note = classify(s)
                kinds[k] += 1
                print('B2 D=%d a=%.1f k=%s %s' % (D, a, k, note[:90]), flush=True)
                if k == 'clamp':
                    clampB += 1
                    if not shot_chip:
                        await shot(g, 'gopy_muc3_chip'); shot_chip = True
                    if clampB >= 2: break
                elif k == 'viol': notes.append(('B2', D, a, note, s))
            if clampB >= 2: break
    ck('P3c chip-band clamp positive control (≥2 samples)', clampB >= 2,
       (clampB, len(pairs), notes[:2]))
    # Scan C: negative control — pitch 0.18 puts the anchor below every band
    # (probe: a=4.0 D=45 raw ly≈195 vs band bottom ≤ ~152 with a parked toast) →
    # label renders at its raw position (clamp must NOT misfire).
    freeC = 0
    for (a, D) in ((0.7, 70), (0.7, 30), (4.0, 45)):
        s = await sample(g, a, D, 0.18, toast=True)
        k, note = classify(s)
        kinds[k] += 1
        print('C a=%.1f D=%d k=%s %s' % (a, D, k, note[:90]), flush=True)
        if k == 'free': freeC += 1
        elif k == 'viol': notes.append(('C', D, a, note, s))
    ck('P3d negative control: raw placement when outside bands (≥1)', freeC >= 1,
       (freeC, notes[:2]))
    # Achievement popup: open it, then search geometries until the raw anchor
    # lands inside .pn (story hides the label via the ach zone; classify mirrors
    # that). lastB first (probe-validated on-screen), then the validated list.
    achg = None
    await g.js("GH.addons.find(a=>a.id==='achieve').setOpen(true);1")
    await renderN(g, 6); await asyncio.sleep(0.4)   # .pn max-height transition
    pn0 = await J(g, """(()=>{const ac=document.getElementById('ach');
      if(!ac||getComputedStyle(ac).display==='none')return null;
      const p=ac.querySelector('.pn');if(!p)return null;const r=p.getBoundingClientRect();
      return [Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)];})()""", 'PN')
    geoms = ([lastB] if lastB else []) + [(0.7, 45, 0.32), (4.0, 45, 0.18),
                                          (0.7, 45, 0.10), (0.7, 30, 0.40), (2.4, 45, 0.32)]
    seen = set()
    for (a, D, pch) in geoms:
        if (a, D, pch) in seen: continue
        seen.add((a, D, pch))
        s = await sample(g, a, D, pch, toast=True)
        k, note = classify(s)
        kinds[k] += 1
        print('E try a=%.2f D=%d p=%.2f k=%s note=%s pn=%s raw=(%s,%s)'
              % (a, D, pch, k, note[:60], pn0, s and s.get('rawLx'), s and s.get('rawLy')), flush=True)
        if k == 'hidden' and note == 'ach':
            achg = (a, D, pch); break
        if k == 'viol': notes.append(('E', a, D, note, s))
    ck('P3e achievement popup hides the label (raw anchor inside popup)',
       achg is not None, (achg, pn0))
    # Shot-evidence guard (probe3): #mm-root is created lazily by the first
    # KeyL and the journal (z60) paints over the popup (z45); KeyL also closes
    # the popup. Force mutual exclusion so the image shows the panel the check
    # just measured: journal closed, popup open.
    await g.js("(()=>{const m=document.getElementById('mm-root');"
               "if(m&&getComputedStyle(m).display!=='none')PILOT.tap('KeyL');return 1;})()")
    await asyncio.sleep(0.3)
    await g.js("GH.addons.find(a=>a.id==='achieve').setOpen(true);1")
    await renderN(g, 4); await asyncio.sleep(0.3)
    ev3 = await J(g, PSTATE, 'EV3')
    ck('P3e shot evidence: achieve open, journal closed',
       ev3 and ev3['ach'] == 'flex' and ev3['mm'] in ('none', 'NOEL'), ev3)
    await shot(g, 'gopy_muc3_ach')
    await g.js("GH.addons.find(a=>a.id==='achieve').setOpen(false);1")
    await renderN(g, 4); await asyncio.sleep(0.3)
    fa, fD, fp = achg if achg else (0.7, 45, 0.32)
    s2 = await sample(g, fa, fD, fp, toast=True)
    k2, note2 = classify(s2)
    kinds[k2] += 1
    print('F a=%.2f D=%d p=%.2f k=%s %s' % (fa, fD, fp, k2, note2[:90]), flush=True)
    ck('P3f label returns when the popup closes', k2 in ('clamp', 'free'), (k2, note2))
    ck('P3g zero overlap violations across all samples', kinds['viol'] == 0,
       (kinds, notes[:3]))
    if not shot_chip:
        await shot(g, 'gopy_muc3_chip')   # still capture the band state for review

    # ---- P4 item 4: L-menu dark thin scrollbar ----
    await g.js("PILOT.tap('KeyL');1"); await asyncio.sleep(0.4)
    mm = await J(g, """(()=>{const r=document.getElementById('mm-root');
      const p=document.querySelector('.mm-panel');
      if(!r||!p)return null;const s=getComputedStyle(p);
      return {root:getComputedStyle(r).display,sw:s.scrollbarWidth,sc:s.scrollbarColor,
              h:p.getBoundingClientRect().height};})()""", 'MM')
    ck('P4a L-menu opens with dark thin scrollbar',
       mm and mm['root'] != 'none' and '74, 80, 96' in (mm['sc'] or '') and mm['sw'] == 'thin', mm)
    # Shot-evidence guard: the image must show the journal P4a just measured —
    # popup closed (setOpen(false) above already), journal re-tapped if needed.
    await g.js("GH.addons.find(a=>a.id==='achieve').setOpen(false);1")
    ev4 = await J(g, """(()=>{const m=document.getElementById('mm-root');
      return m?getComputedStyle(m).display:'NOEL';})()""", 'EV4')
    if ev4 != 'flex':
        await g.js("PILOT.tap('KeyL');1"); await asyncio.sleep(0.4)
    await renderN(g, 4); await asyncio.sleep(0.2)
    ev4b = await J(g, PSTATE, 'EV4C')
    ck('P4 shot evidence: journal open, achieve closed',
       ev4b and ev4b['mm'] == 'flex' and ev4b['ach'] == 'none', ev4b)
    await shot(g, 'gopy_muc4_menu')
    await g.js("PILOT.tap('KeyL');1"); await asyncio.sleep(0.3)
    mm2 = await J(g, "getComputedStyle(document.getElementById('mm-root')).display", 'MM2')
    ck('P4b KeyL closes the menu again', mm2 == 'none', mm2)

    # ---- H: clean run ----
    new = [l for l in g.logs[mark:] if l.startswith('EXC')]
    ck('H no uncaught exceptions', not new, new[:2])

    nfail = sum(1 for _, ok in R if not ok)
    print('== polish_gopy: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: sys.exit(1)