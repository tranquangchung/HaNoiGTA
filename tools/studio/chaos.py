"""chaos.py — deliberately break the game, then prove it still plays (Q1B item 1).

Situations (Q1B.md): die mid-mission, get busted mid-mission, run out of fuel,
Esc/L/M/R/T/phone mid-mission AND mid-dialog, Enter mashing, abandoning the
vehicle and walking away, falling in water, reloading the page mid-mission,
corrupt localStorage, blocked localStorage, old save. After every situation the
game must still be playable and a mission still obtainable; real keys only
(PILOT + CDP Input), no game-state writes except the deliberate breakage.

Run:  timeout 240 python3 tools/studio/play.py tools/studio/chaos.py
Env:  GAME (url), OUT (screenshots). Prints PASS/FAIL per situation.
"""
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # H, patched, snap — importing patched marks this module self-navigating

URL = os.environ['GAME']
MID = 'ch1m1'      # bread mission: beacon-driven, default policy, consumes no keys
RMID = ''          # reload scenario id (ALL[2]), set in run()
ALL = []          # all mission ids, filled in run()
R = []            # (name, ok) results
T0 = time.time()
BIG = "(()=>{const e=document.getElementById('sh-bigmap');return e?getComputedStyle(e).display:'gone'})()"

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

def exc(g, mark):
    """No uncaught exceptions and no addon silently disabled since mark."""
    e = [l for l in g.logs[mark:] if l.startswith('EXC')]
    off = [l for l in g.logs[mark:] if 'addon off' in l]
    return (not e and not off), ((e or off)[0][:140] if (e or off) else '')

async def ghstart(g):
    await g.js('window.__run=false;if(window.ghStart)ghStart();1')
    for _ in range(40):
        f = await info(g)
        if f['phase'] != 'intro': return f
        await g.js('PILOT.frames(0.5);PILOT.tap("Enter");1')
        await step(g, 5)
    return await info(g)

async def settle(g):
    """Dismiss intro/card overlays with real keys until idle/talk/active."""
    for _ in range(12):
        f = await info(g)
        if f['phase'] in ('idle', 'talk', 'active'): return f
        if f['phase'] == 'intro': await g.js('PILOT.frames(0.5);PILOT.tap("Enter");1')
        elif f['phase'] == 'card': await g.key('Enter', 0.03)
        await step(g, 8)
    return await info(g)

async def unpause(g):
    """Real-key unpause. debug.reset does NOT clear `paused`, and Esc during an
    active mission toggles the pause menu — never contaminate later scenarios."""
    for _ in range(3):
        if not await J(g, 'GH.state.paused===true'): return True
        await g.key('Escape', 0.04)
        await step(g, 5)
    return not await J(g, 'GH.state.paused===true')

async def mount_scooter(g):
    """Scene setup + real-key mount: stand next to the parked start vehicle
    (earlier scenarios teleport the player elsewhere), then mount with real
    keys — PILOT.mount has no distance cap of its own."""
    await g.js('''(()=>{const v=GH.startVehicle;if(v&&!GH.player.state.vehicle&&!GH.player.state.dead){
      GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}})()''')
    for _ in range(8):
        if await J(g, '!!(GH.player.state.vehicle&&!GH.player.state.onFoot)'): return True
        await g.js('PILOT.mount();1')
        await step(g, 60)
    return await J(g, '!!(GH.player.state.vehicle&&!GH.player.state.onFoot)')

async def base(g, done):
    """Known story baseline: save reset with `done` missions already completed.
    Also calms the world so scenarios stay isolated — the previous scenario's
    play batches can leave the player riding, damaged, or wanted (a 3-star
    chaser ramming a moving scooter pinballed it into walls and drained hp in
    one run, poisoning the next scenario)."""
    await g.js('GH.story.debug.reset();GH.story.debug.load({introSeen:true,done:%s});1' % json.dumps(done))
    await step(g, 40)
    await unpause(g)
    if await J(g, '!!(GH.player.state.vehicle&&!GH.player.state.onFoot)'):
        await g.js('PILOT.tapE();1'); await step(g, 20)
    await g.js('GH.police.setHeat(0);GH.player.state.health=100;1')
    await step(g, 5)
    return await info(g)

async def start_mid(g):
    await base(g, ALL[:ALL.index(MID)])
    await g.js('GH.story.debug.start("%s");1' % MID)
    await step(g, 10)
    return await settle(g)

async def near_giver(g):
    """Scene setup (mission.py precedent): stand the player next to the giver."""
    r = await g.js('''(()=>{const f=GH.story.debug.info();if(f.phase!=='idle'||!f.giverPos)return 'no';
      if(GH.player.state.vehicle&&!GH.player.state.onFoot)PILOT.tapE();
      GH.player.teleport(f.giverPos.x+2.2,f.giverPos.z+2.2,0);
      for(let i=0;i<25;i++)__step(1/60);return String(GH.story.debug.info().nearGiver);})()''')
    return r == 'true'

async def play_check(g, budget=14, wall=4000, mid=None):
    """Still playable + still obtainable a mission? Real-key PILOT.play batches.
    Mission still active → drive it a bit (proves it plays on). Otherwise
    (re-)obtain: drive to the giver, talk, mission goes active — or is won."""
    await unpause(g)
    t_end = time.time() + budget
    f = await info(g)
    if f['phase'] == 'active':
        await g.js('PILOT.play({id:%s,T:900,wallMs:%d,max:12,pick:null});1' % (json.dumps(f['cur']), wall))
        f = await info(g)
        if f['phase'] in ('active', 'talk'): return True, 'still plays %s' % (f['cur'] or '?')
        if f['phase'] == 'idle' and f['cur'] in f['done']: return True, 'won %s' % f['cur']
        # mission lost during the probe → fall through and re-obtain
    # Batches accumulate progress, so the same mission may be retried each pass.
    while time.time() < t_end:
        f = await info(g)
        if f['phase'] == 'active': return True, 'obtained %s' % (f['cur'] or '?')
        want = mid if (mid and mid not in f['done']) else f['next']
        if not want: return False, 'phase %s, no mission' % f['phase']
        if want in f['done']: return True, 'won %s' % want
        await g.js('PILOT.play({id:%s,T:900,wallMs:%d,max:12,pick:null});1' % (json.dumps(want), wall))
        f2 = await info(g)
        if f2['phase'] == 'active': return True, 'obtained %s' % (f2['cur'] or want)
        if f2['phase'] == 'idle' and want in f2['done']: return True, 'won %s' % want
    return False, 'budget out (want %s, phase %s)' % (f.get('next') or '?', f['phase'])

# ---------------------------------------------------------------- scenario 1
async def s_die(g):
    mark = len(g.logs)
    f = await start_mid(g)
    if f['phase'] != 'active':
        res('chết giữa nhiệm vụ', False, 'mission not active: %s' % f['phase']); return
    d0 = await J(g, 'GH.state.deaths||0')
    await g.js('GH.player.state.health=0;1')          # the breakage
    await step(g, 320)                                 # death freeze (2 s) + wake
    d = json.loads(await g.js('JSON.stringify({dead:!!GH.player.state.dead,hp:GH.player.state.health,deaths:GH.state.deaths||0,'
                              'x:GH.player.state.x,z:GH.player.state.z,hx:(GH.hosp&&GH.hosp.x)||292,hz:(GH.hosp&&GH.hosp.z)||60})'))
    okc, err = exc(g, mark)
    f = await info(g)
    # code56 VIEC#3 — luật mới (30_player.js, VIEC code48 #4): chết giữa nhiệm
    # vụ → nhiệm vụ DỪNG (giveUp → idle, không còn "survived = active"), tỉnh
    # ở cổng bệnh viện với máu 60, nhận lại được ngay (không có hạ nhiệt).
    alive = (not d['dead']) and abs(d['hp'] - 60) < 2 and d['deaths'] > d0
    dist_h = ((d['x'] - d['hx']) ** 2 + (d['z'] - d['hz']) ** 2) ** 0.5
    at_hosp = dist_h < 8
    stopped = f['phase'] == 'idle'
    # "nhận lại được ngay": đứng cạnh người giao (scene setup như mission.py),
    # phím Q thật → hộp thoại/nhiệm vụ mở lại ngay.
    re_ok = False
    if stopped and await near_giver(g):
        await g.js('PILOT.tap("KeyQ");1'); await step(g, 10)
        f2 = await info(g)
        re_ok = f2['phase'] in ('active', 'talk')
    res('chết giữa nhiệm vụ', alive and at_hosp and stopped and re_ok and okc,
        'deaths %s→%s hp %s, tỉnh tại (%s,%s) cách cổng viện %.1fm, nhiệm vụ %s, nhận lại %s %s'
        % (d0, d['deaths'], d['hp'], round(d['x']), round(d['z']), dist_h, f['phase'], re_ok, err))
    await snap(g, 'chaos-die')

# ---------------------------------------------------------------- scenario 2
async def s_bust(g):
    mark = len(g.logs)
    f = await start_mid(g)
    if f['phase'] != 'active':
        res('bắt giữa nhiệm vụ', False, 'mission not active: %s' % f['phase']); return
    # Stay on foot: base() dismounted the player, and a STATIONARY pedestrian
    # is the reliable bust geometry — the chaser's hover-creep (34_police.js
    # "bust hover") completes the 2 s <1.2 m window once distH < 1.4, with no
    # ram (c.speed ≤ 3 while creeping). A riding player gets shoved by rams
    # (d<1.5, speed>3) and can pinball into walls: minDist never settles
    # < 1.2, bustT decays, hp drains — seen once, fixed here.
    # code56 VIEC#3 — luật mới (34_police.js header, LOI #50): nhiệm vụ truyện
    # chỉ cho heat tới 1 sao (ch1m1 riêng là 0) ⇒ ngưỡng BUST giữa nhiệm vụ là
    # 1 sao: flash, phạt, respawn tại nút đường gần nhất — KHÔNG giải về đồn,
    # và nhiệm vụ đang làm KHÔNG bị hỏng ("cứ chạy tiếp"). Bài cũ ép
    # heatCap=3/heat=3 (luật cũ): heat tự nguội xuống 2 sao trong ~14 s nên
    # không bao giờ bust — chaos.log FAIL. Giờ giữ đúng nhịp sao của nhiệm vụ.
    await g.js('GH.police.heatCap=1;GH.police.chaseGate=null;GH.player.state.money=1000000;GH.police.setHeat(1);'
               'GH.police.spawnChaser(GH.player.state.x+2.5,GH.player.state.z+2.5);1')  # the breakage
    bc0 = await J(g, 'GH.police.bustedCount||0')
    busted = False
    dmin = 99.0
    for _ in range(24):
        await g.js('GH.police.setHeat(1);1')            # topping: đứng yên → heat nguội 0.035/s
        await step(g, 60)
        if await J(g, 'GH.police.bustedCount||0') > bc0: busted = True; break
        # scene setup: nếu xe cảnh sát kẹt xa >8 m thì đặt một cái mới gần player
        dmin = await J(g, '''(()=>{const p=GH.player.state,cs=GH.police._chasers||[];let m=1e9;
          for(const c of cs)if(c.mode!=='out')m=Math.min(m,Math.hypot(c.x-p.x,c.z-p.z));
          if(m>8)GH.police.spawnChaser(p.x+2.5,p.z+2.5);return +m.toFixed(1);})()''')
    d = json.loads(await g.js('JSON.stringify({heat:GH.police.stars,money:Math.round(GH.player.state.money),dead:!!GH.player.state.dead,'
                              'hp:GH.player.state.health,note:(GH.police.lastBust&&GH.police.lastBust.note)||""})'))
    okc, err = exc(g, mark)
    f = await info(g)
    # bust giữa nhiệm vụ: có phạt, nhiệm vụ còn active, có ghi chú "KHÔNG bị hỏng"
    safe = 'KHÔNG bị hỏng' in d['note']
    good = busted and d['money'] == 950000 and (not d['dead']) and d['hp'] > 0 and okc \
        and f['phase'] == 'active' and safe
    # vé phạt 1-2 sao (luật mới cho free roam, "1-2 sao giờ là vé phạt, không
    # giải về đồn"): hết nhiệm vụ → 2 sao, cảnh sát bám <2.5 m → lập biên bản
    # tại chỗ (50k/100k), KHÔNG bust, KHÔNG màn bắt, nhiệm vụ không liên quan.
    # free roam thật sự = đã xong nhiệm vụ truyện: story.js:2933 ép heatCap=0
    # khi idle CHƯA xong nhiệm vụ nào (luật người chơi mới) — reset suông rồi
    # đặt heatCap=3 sẽ bị addon đè về 0 ngay frame sau, setHeat(2) kẹp về 0.
    # seed grap_tut localStorage ('hn_c46_gaptut'): addon này dẫn học vụ Gig khi
    # ch1m1 xong GIỮA phiên (save cũ có sẵn ch1m1 thì bỏ qua). load done ch1m1
    # ở đây khiến nó tưởng vừa xong m1 → mở thoại Minh → storyBusy chặn vé phạt.
    # Seed key = "đã dẫn rồi", giống save thật.
    await g.js('try{localStorage.setItem("hn_c46_gaptut","1")}catch(e){}'
               'GH.story.debug.reset();GH.story.debug.load({introSeen:true,done:["ch1m1"]});'
               'GH.police.setHeat(0);GH.police.heatCap=3;'
               'GH.player.state.money=1000000;1')
    await step(g, 10)
    # thoại street sự kiện có thể còn mở (paused) — đóng lại trước khi đo
    for _ in range(6):
        if (await J(g, 'GH.story.debug.info().phase')) != 'talk': break
        await g.key('Enter', 0.06)
        await step(g, 10)
    r0 = await J(g, '''(()=>{const c=window.__cur();return 'phase='+GH.story.debug.info().phase+' cur='+(c?c.def.id:'-')+' paused='+GH.state.paused;})()''')
    tk0 = await J(g, '(GH.police.lastTicket&&GH.police.lastTicket.id)||0')
    bc1 = await J(g, 'GH.police.bustedCount||0')
    ticketed = False
    diag = ''
    for _ in range(12):
        await g.js('GH.police.setHeat(2);1')
        await step(g, 60)
        if await J(g, '(GH.police.lastTicket&&GH.police.lastTicket.id)||0') > tk0: ticketed = True; break
        diag = await J(g, '''(()=>{const p=GH.player.state,cs=GH.police._chasers||[];let m=1e9,n=0;
          for(const c of cs)if(c.mode!=='out'){n++;m=Math.min(m,Math.hypot(c.x-p.x,c.z-p.z));}
          return 'stars='+GH.police.stars+' busy='+GH.story.busy()+' n='+n+' mnd='+(m>1e8?'-':m.toFixed(1))+' sp='+(p.speed||0).toFixed(1);})()''')
        # scene setup: after the bust teleport the player may stand by a wall —
        # a chaser spawned 2 m away can be pinned outside the 2.5 m stand-off.
        # Snap it beside the player so the ticket window is the only variable.
        await J(g, '''(()=>{const p=GH.player.state,cs=GH.police._chasers||[];let n=0;
          for(const c of cs)if(c.mode!=='out'){n++;const d=Math.hypot(c.x-p.x,c.z-p.z);
            if(d>2.2){c.x=p.x+1.8;c.z=p.z;c.speed=0;}}
          if(!n)GH.police.spawnChaser(p.x+1.8,p.z);return 1;})()''')
    dt2 = json.loads(await g.js('JSON.stringify({money:Math.round(GH.player.state.money),busted:GH.police.bustedCount||0,'
                                'fine:(GH.police.lastTicket&&GH.police.lastTicket.fine)||0})'))
    t_ok = ticketed and dt2['busted'] == bc1 and dt2['fine'] in (50000, 100000) \
        and dt2['money'] == 1000000 - dt2['fine']
    res('bắt giữa nhiệm vụ', good and t_ok,
        'nhiệm vụ 1 sao: busted=%s heat→%s money=%s phase=%s note=%r dmin=%s | '
        'free roam 2 sao: ticket=%s fine=%s busted+%s money=%s [%s|%s] %s'
        % (busted, d['heat'], d['money'], f['phase'], d['note'][:44], dmin,
           ticketed, dt2['fine'], dt2['busted'] - bc1, dt2['money'], r0, diag, err))
    await snap(g, 'chaos-bust')

# ---------------------------------------------------------------- scenario 3
async def s_fuel(g):
    mark = len(g.logs)
    f = await start_mid(g)
    if f['phase'] != 'active':
        res('hết xăng', False, 'mission not active: %s' % f['phase']); return
    if not await mount_scooter(g):
        res('hết xăng', False, 'no scooter to ride'); return
    # Never touch Space: at a standstill the brake becomes slow reverse
    # (32_vehicles.js: br with vl<=0.4 backs off at tun.a*0.45, clamped to
    # tun.v*0.3 ≈ 7.2 m/s) — holding it here LAUNCHES the scooter backwards
    # and poisons the reading (probe caught exactly that). A parked scooter
    # is already stopped; residual speed bleeds off via rolling drag alone.
    sp0 = 0.0
    for _ in range(12):
        sp0 = await J(g, '(GH.player.state.vehicle&&GH.player.state.vehicle.state.speed)||0')
        if sp0 < 0.3: break
        await step(g, 30)
    if sp0 >= 0.3:
        res('hết xăng', False, 'scooter never stopped: speed %s' % round(sp0, 2))
        await snap(g, 'chaos-fuel'); return
    await g.js("var F=GH.addons.find(a=>a.id==='fuel');F.setFuel(GH.player.state.vehicle,0);"
               "GH.player.state.money=1000;1")                                     # the breakage
    # full throttle on an empty tank for 2 s: the engine cut means no thrust,
    # so speed stays ≈0. Window < RESCUE_WAIT(8s) of standing still — the
    # rescue van must not refuel mid-measurement.
    await g.js('PILOT.hold("ArrowUp",1);for(let i=0;i<120;i++)__step(1/60);PILOT.hold("ArrowUp",0);1')
    sp = await J(g, '(GH.player.state.vehicle&&GH.player.state.vehicle.state.speed)||0')
    slow = sp < 0.5
    r = None
    for _ in range(10):                                   # stand still → rescue comes
        await step(g, 90)
        r = json.loads(await g.js("var F=GH.addons.find(a=>a.id==='fuel');"
            "JSON.stringify({fuel:GH.player.state.vehicle?+F.fuelOf(GH.player.state.vehicle).toFixed(2):-1,"
            "debt:Math.round(F.debt),sos:!!(GH.fuelSos&&GH.fuelSos.busy&&GH.fuelSos.busy())})"))
        if r['fuel'] > 0 or r['debt'] > 0 or r['sos']: break
    okc, err = exc(g, mark)
    rescued = r and (r['fuel'] > 0 or r['debt'] > 0 or r['sos'])
    if slow and rescued and okc:
        pc, note = await play_check(g, budget=12)
        res('hết xăng', pc, 'empty tank: throttle dead (speed %s), rescue fuel=%s debt=%s sos=%s — %s'
            % (round(sp, 2), r['fuel'], r['debt'], r['sos'], note))
    else:
        res('hết xăng', False, 'speed=%s rescue=%s %s' % (round(sp, 2), r, err))
    await snap(g, 'chaos-fuel')

# ---------------------------------------------------------------- scenario 4
async def s_keys_mid(g):
    mark = len(g.logs)
    f = await start_mid(g)
    if f['phase'] != 'active':
        res('phím giữa nhiệm vụ', False, 'mission not active: %s' % f['phase']); return
    bad = []
    # Esc — pause on/off
    await g.key('Escape', 0.04); await step(g, 5)
    p1 = await J(g, 'GH.state.paused===true')
    await g.key('Escape', 0.04); await step(g, 5)
    p2 = await J(g, 'GH.state.paused===false')
    if not (p1 and p2): bad.append('Esc pause %s/%s' % (p1, p2))
    # M — big map on/off
    await g.key('KeyM', 0.04); await step(g, 5)
    m1 = await J(g, BIG)
    await g.key('KeyM', 0.04); await step(g, 5)
    m2 = await J(g, BIG)
    if m1 == 'none' or m2 != 'none': bad.append('M bigmap %s/%s' % (m1, m2))
    # L — mission menu opens (self-pauses) and closes (restores)
    await g.key('KeyL', 0.04); await step(g, 5)
    o1 = await J(g, '!!(GH.mmenu&&GH.mmenu.isOpen)&&GH.state.paused===true')
    await g.key('KeyL', 0.04); await step(g, 5)
    o2 = await J(g, '!(GH.mmenu&&GH.mmenu.isOpen)&&GH.state.paused===false')
    if not (o1 and o2): bad.append('L mmenu %s/%s' % (o1, o2))
    # R — race locked while mission 5 undone: toast only, nothing starts
    r0 = await J(g, 'GH.race?GH.race.state.phase:"-"')
    await g.key('KeyR', 0.04); await step(g, 5)
    r1 = await J(g, 'GH.race?GH.race.state.phase:"-"')
    if r0 != r1: bad.append('R race %s→%s' % (r0, r1))
    # T — street shop: close again if it opened, whatever the vendor range
    await g.key('KeyT', 0.04); await step(g, 5)
    if await J(g, '!!(GH.hud&&GH.hud.shopIsOpen&&GH.hud.shopIsOpen())'):
        await g.key('Escape', 0.04); await step(g, 5)
        if await J(g, '!!GH.hud.shopIsOpen()'): bad.append('T shop stuck open')
    # I — phone over the mission; Escape closes the phone, not the mission
    await g.key('KeyI', 0.04); await step(g, 5)
    ph1 = await J(g, "GH.addons.find(a=>a.id==='phone').debug().open===true")
    await g.key('Escape', 0.04); await step(g, 5)
    ph2 = await J(g, "GH.addons.find(a=>a.id==='phone').debug().open===false")
    if not (ph1 and ph2): bad.append('phone %s/%s' % (ph1, ph2))
    f = await info(g)
    okc, err = exc(g, mark)
    survived = f['phase'] == 'active'
    res('phím giữa nhiệm vụ', survived and not bad and okc,
        ('; '.join(bad) + ' | ' if bad else '') + ('exc: ' + err + ' | ' if err else '')
        + ('mission still active' if survived else 'mission lost: %s' % f['phase']))
    await snap(g, 'chaos-keys-mid')

# ---------------------------------------------------------------- scenario 5
async def s_keys_dlg(g):
    """Keys during a giver dialog. Dialogs PAUSE the game (openTalk sets
    paused=true), so the phone is correctly blocked (phone.blocked() checks
    paused) while overlays like the big map / mission menu still work. Esc on a
    closable dialog closes it and — by design — starts the mission (dlgClose
    restores phase 'active' when cur exists). Either outcome must be sane."""
    mark = len(g.logs)
    await base(g, [])
    f = await settle(g)
    if f['phase'] != 'idle':
        res('phím giữa hộp thoại', False, 'not idle: %s' % f['phase']); return
    if not await near_giver(g):
        res('phím giữa hộp thoại', False, 'giver not reachable'); return
    await g.js('PILOT.tap("KeyQ");1'); await step(g, 10)
    f = await info(g)
    if f['phase'] != 'talk':
        res('phím giữa hộp thoại', False, 'no dialog (phase %s)' % f['phase']); return
    bad = []
    async def dlg_alive(tag):
        f2 = await info(g)
        if f2['phase'] != 'talk': bad.append('dlg after %s: %s' % (tag, f2['phase']))
        return f2
    # M — big map opens over the dialog (overlays work while paused)
    await g.key('KeyM', 0.04); await step(g, 5)
    m1 = await J(g, BIG)
    await g.key('KeyM', 0.04); await step(g, 5)
    m2 = await J(g, BIG)
    if m1 == 'none' or m2 != 'none': bad.append('M over dlg %s/%s' % (m1, m2))
    await dlg_alive('M')
    # L — mission menu over the dialog; closing restores the dialog's own pause
    await g.key('KeyL', 0.04); await step(g, 5)
    o1 = await J(g, '!!(GH.mmenu&&GH.mmenu.isOpen)')
    await g.key('KeyL', 0.04); await step(g, 5)
    o2 = await J(g, '!(GH.mmenu&&GH.mmenu.isOpen)')
    if not (o1 and o2): bad.append('L over dlg %s/%s' % (o1, o2))
    await dlg_alive('L')
    # T / R — must not kill the dialog (Escape only if the shop actually opened)
    await g.key('KeyT', 0.04); await step(g, 5)
    if await J(g, '!!(GH.hud&&GH.hud.shopIsOpen&&GH.hud.shopIsOpen())'):
        await g.key('Escape', 0.04); await step(g, 5)
        if await J(g, '!!GH.hud.shopIsOpen()'): bad.append('T shop stuck open')
    await dlg_alive('T')
    await g.key('KeyR', 0.04); await step(g, 5)
    await dlg_alive('R')
    # phone — blocked while the dialog pauses the sim (by design); if it opened
    # anyway, Escape must close the phone and leave the dialog alive
    await g.key('KeyI', 0.04); await step(g, 5)
    p1 = await J(g, "GH.addons.find(a=>a.id==='phone').debug().open===true")
    if p1:
        await g.key('Escape', 0.04); await step(g, 5)
        if await J(g, "GH.addons.find(a=>a.id==='phone').debug().open===true"): bad.append('phone stuck open')
    phnote = 'phone blocked (dlg pauses sim) by design' if not p1 else 'phone opened+closed over dlg'
    await dlg_alive('phone')
    # Esc last — mustPick keeps the dialog; closable closes it and starts the
    # mission. Either way finish with real Enters (two-step typewriter) and
    # land in active/idle.
    await g.key('Escape', 0.04); await step(g, 8)
    f = await info(g)
    if f['phase'] == 'talk':
        for _ in range(60):
            await g.key('Enter', 0.025); await step(g, 4)
            f = await info(g)
            if f['phase'] != 'talk': break
        if f['phase'] == 'talk':
            await g.js('PILOT.tap("Digit1");1'); await step(g, 8)
            for _ in range(60):
                await g.key('Enter', 0.025); await step(g, 4)
                f = await info(g)
                if f['phase'] != 'talk': break
        if f['phase'] == 'talk': bad.append('dialog stuck in talk')
    elif f['phase'] not in ('active', 'idle'):
        bad.append('Esc left phase %s' % f['phase'])
    got = f['phase'] in ('active', 'idle')
    okc, err = exc(g, mark)
    note = ('dlg survived M/L/T/R + %s; ended phase %s' % (phnote, f['phase'])) if got \
        else 'dialog ended in phase %s' % f['phase']
    pc = True
    if got and not bad and okc:
        pc, note2 = await play_check(g, budget=8)
        note += ' — ' + note2
    else:
        note2 = ''
    res('phím giữa hộp thoại', got and not bad and okc and pc,
        ('; '.join(bad) + ' | ' if bad else '') + ('exc: ' + err + ' | ' if err else '') + note)
    await unpause(g)
    await snap(g, 'chaos-keys-dlg')

# ---------------------------------------------------------------- scenario 6
async def s_mash(g):
    """Enter mashing over: an active mission, the next-chapter card, and the
    giver dialog (two-step typewriter: 1st Enter completes the line, 2nd
    advances). debug.start goes straight to active — no card — so the card is
    earned honestly: complete all of ch1 and maybeCard shows ch2's."""
    mark = len(g.logs)
    # (a) Enter mashed over an active mission
    await base(g, [])
    await g.js('GH.story.debug.start("%s");1' % MID); await step(g, 10)
    a0 = (await info(g))['phase'] == 'active'
    for _ in range(20): await g.key('Enter', 0.02)
    await step(g, 10)
    a1 = (await info(g))['phase'] == 'active'
    # (b) Enter mashed over the chapter card (complete ch1 → win dialog(s) →
    #     maybeCard). 'ch1m' prefix, NOT 'ch1' — 'ch10m*'.startswith('ch1')!
    ch1 = [m for m in ALL if m.startswith('ch1m')]
    await base(g, [])
    for m in ch1:
        await g.js('GH.story.debug.complete(%s);1' % json.dumps(m)); await step(g, 6)
    f = await info(g)
    for _ in range(150):                    # drive the win dialog(s) to the end
        if f['phase'] not in ('talk', 'post'): break
        if f['phase'] == 'talk':
            await g.key('Enter', 0.025)
            if _ % 7 == 6: await g.js('PILOT.tap("Digit1");1')   # choices fallback
        elif _ % 5 == 4:
            await g.key('Enter', 0.025)     # phây screen may want one too
        await step(g, 3)
        f = await info(g)
    await step(g, 20)
    f = await info(g)
    card = f['phase'] == 'card'
    if card:
        for _ in range(15): await g.key('Enter', 0.02)
        await step(g, 10)
        f = await info(g)
        card = f['phase'] != 'card'          # the mash closed the card
    # (c) Enter mashed over the giver dialog (fresh baseline)
    await base(g, [])
    f = await settle(g)
    dlg = False
    if f['phase'] == 'idle' and await near_giver(g):
        await g.js('PILOT.tap("KeyQ");1'); await step(g, 10)
        dlg = (await info(g))['phase'] == 'talk'
        for _ in range(40):
            f = await info(g)
            if f['phase'] != 'talk': break
            await g.key('Enter', 0.02)
        if f['phase'] == 'talk':
            await g.js('PILOT.tap("Digit1");1'); await step(g, 8)
            for _ in range(40):
                f = await info(g)
                if f['phase'] != 'talk': break
                await g.key('Enter', 0.02)
    okc, err = exc(g, mark)
    f = await info(g)
    sane = a0 and a1 and card and f['phase'] in ('active', 'idle', 'talk') and okc
    if sane:
        await unpause(g)
        pc, note = await play_check(g, budget=8)
        res('Enter dồn dập', pc, 'active mash %s→%s, card=%s, dlg=%s → phase %s — %s'
            % (a0, a1, card, dlg, f['phase'], note))
    else:
        res('Enter dồn dập', False, 'a=%s→%s card=%s dlg=%s sane=%s phase=%s %s'
            % (a0, a1, card, dlg, sane, f['phase'], err))
    await snap(g, 'chaos-mash')

# ---------------------------------------------------------------- scenario 7
async def s_abandon(g):
    mark = len(g.logs)
    f = await start_mid(g)
    if f['phase'] != 'active':
        res('bỏ xe đi mất', False, 'mission not active: %s' % f['phase']); return
    if not await mount_scooter(g):
        res('bỏ xe đi mất', False, 'could not mount'); return
    await g.js('PILOT.hold("ArrowUp",1);for(let i=0;i<150;i++)__step(1/60);PILOT.hold("ArrowUp",0);1')
    p0 = json.loads(await g.js('JSON.stringify(PILOT.pos())'))
    await g.js('PILOT.tapE();1'); await step(g, 20)                       # leave the vehicle
    onfoot = await J(g, 'GH.player.state.onFoot===true')
    # walk away on foot — foot speed is ~1 m/s and a straight line can be
    # blocked, so walk in legs, turning 90° between legs until clearly away
    dist = 0.0
    for _leg in range(4):
        await g.js('PILOT.hold("ArrowUp",1);for(let i=0;i<450;i++)__step(1/60);PILOT.hold("ArrowUp",0);1')
        p1 = json.loads(await g.js('JSON.stringify(PILOT.pos())'))
        dist = ((p1['x'] - p0['x']) ** 2 + (p1['z'] - p0['z']) ** 2) ** 0.5
        if dist > 8 or not onfoot: break
        await g.js('PILOT.hold("ArrowLeft",1);for(let i=0;i<60;i++)__step(1/60);PILOT.hold("ArrowLeft",0);1')
    f = await info(g)
    active = f['phase'] == 'active'
    okc, err = exc(g, mark)
    if onfoot and dist > 6 and active and okc:
        # one real batch on foot: the autopilot must still be able to play
        await g.js('PILOT.play({id:%s,T:600,wallMs:4000,max:11,pick:null});1' % json.dumps(MID))
        f2 = await info(g)
        note = 'walked %.0fm on foot, vehicle left behind; after 4s of real-key play: %s' % (dist, f2['phase'])
        if f2['phase'] == 'idle':
            pc, note2 = await play_check(g, budget=12, mid=MID)
            res('bỏ xe đi mất', pc, note + ' / re-obtain: ' + note2)
        else:
            res('bỏ xe đi mất', f2['phase'] in ('active', 'talk'), note)
    else:
        res('bỏ xe đi mất', False, 'onfoot=%s dist=%.1f active=%s %s' % (onfoot, dist, active, err))
    await snap(g, 'chaos-abandon')

# ---------------------------------------------------------------- scenario 8
async def s_water(g):
    mark = len(g.logs)
    f = await start_mid(g)
    if f['phase'] != 'active':
        res('rơi xuống nước', False, 'mission not active: %s' % f['phase']); return
    # find water by runtime scan — no hard-coded coordinates
    wpt = await J(g, """(()=>{const c=GH.city,t=(c.pois&&c.pois.oqCenter)||{x:0,z:0};
      for(let r=40;r<1600;r+=40)for(let a=0;a<6.283;a+=0.15){
        const x=t.x+r*Math.cos(a),z=t.z+r*Math.sin(a);
        if(c.waterAt(x,z,0.5))return JSON.stringify({x:+x.toFixed(1),z:+z.toFixed(1),r:r});}
      return null})()""")
    if not wpt:
        res('rơi xuống nước', False, 'no water point found by scan'); return
    await g.js('if(GH.player.state.vehicle&&!GH.player.state.onFoot)PILOT.tapE();1'); await step(g, 20)
    wr0 = await J(g, 'GH.state.waterRespawns||0')
    hp0 = await J(g, 'GH.player.state.health')
    await g.js('GH.player.teleport(%s,%s,0);1' % (wpt['x'], wpt['z']))    # the breakage
    d = None
    for _ in range(8):
        await step(g, 45)
        d = json.loads(await g.js('JSON.stringify({wr:GH.state.waterRespawns||0,hp:GH.player.state.health,'
                                  'dead:!!GH.player.state.dead,x:+GH.player.state.x.toFixed(1),z:+GH.player.state.z.toFixed(1)})'))
        if d['wr'] > wr0: break
    inwater = await J(g, 'GH.city.waterAt(GH.player.state.x,GH.player.state.z,GH.player.state.y)===true')
    okc, err = exc(g, mark)
    f = await info(g)
    netted = d and d['wr'] > wr0 and (not d['dead']) and d['hp'] > 0 and not inwater
    if netted and okc:
        pc, note = await play_check(g, budget=10)
        if not pc:
            # The mission may legitimately time out while the player is
            # stranded far from the giver — walking back takes minutes.
            # Cleanup-teleport next to the giver (scene setup, same as
            # near_giver) and prove the mission is re-obtainable with real keys.
            await near_giver(g)
            pc, note = await play_check(g, budget=20)
            note += ' (after cleanup teleport to giver)'
        res('rơi xuống nước', pc, 'safety net pushed ashore (wr %s→%s, hp %.0f→%s at %s,%s), mission %s — %s'
            % (wr0, d['wr'], hp0, d['hp'], d['x'], d['z'], f['phase'], note))
    else:
        res('rơi xuống nước', False, 'netted=%s wr=%s hp=%s dead=%s inwater=%s phase=%s %s'
            % (netted, d and d['wr'], d and d['hp'], d and d['dead'], inwater, f['phase'], err))
    await snap(g, 'chaos-water')

# ---------------------------------------------------------------- scenario 9
async def s_reload(g):
    mark = len(g.logs)
    await base(g, ALL[:ALL.index(RMID)])
    await g.js('GH.story.debug.start("%s");1' % RMID); await step(g, 10)
    f = await settle(g)
    started = f['phase'] == 'active'
    await g.js('PILOT.hold("ArrowUp",1);for(let i=0;i<120;i++)__step(1/60);PILOT.hold("ArrowUp",0);1')
    await patched(g, URL)                       # full reload mid-mission (re-patch + re-inject)
    await g.js('window.__run=false;if(window.ghStart)ghStart();1')
    await step(g, 40)
    f2 = await info(g)
    okc, err = exc(g, mark)
    ready = await J(g, 'window.ready===true&&!!(window.GH&&GH.story&&GH.city)')
    kept = (sorted(f2['done']) == sorted(ALL[:ALL.index(RMID)]) and f2['next'] == RMID
            and f2['introSeen'] is True)
    if started and ready and kept and okc:
        await settle(g)
        pc, note = await play_check(g, budget=60, wall=8000, mid=RMID)
        res('tải lại trang giữa nhiệm vụ', pc, 'progress kept (done=%s, next=%s), mission replayable — %s'
            % (f2['done'], f2['next'], note))
    else:
        res('tải lại trang giữa nhiệm vụ', False, 'started=%s ready=%s kept=%s done=%s next=%s phase=%s %s'
            % (started, ready, kept, f2['done'], f2['next'], f2['phase'], err))
    await snap(g, 'chaos-reload')

# ---------------------------------------------------------------- scenarios 10-12
POISON_CORRUPT = """(()=>{try{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);
  if(k&&k.indexOf('hanoi36')===0)localStorage.setItem(k,'{{{CORRUPT##not json###');}}catch(e){}})()"""
POISON_BLOCKED = """(()=>{try{const S=window.Storage.prototype;
  const T=()=>{throw new DOMException('blocked','SecurityError')};
  S.getItem=T;S.setItem=T;S.removeItem=T;S.clear=T;S.key=T;}catch(e){}})()"""
OLD_SAVE = """(()=>{try{const del=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);
  if(k&&k.indexOf('hanoi36')===0)del.push(k);}
  for(const k of del)localStorage.removeItem(k);
  localStorage.setItem('hanoi36_story','%s');
  localStorage.setItem('hanoi36_save','{"money":777,"lang":"vi"}');}catch(e){}})()"""

async def s_corrupt(g):
    mark = len(g.logs)
    ident = await g.send('Page.addScriptToEvaluateOnNewDocument', source=POISON_CORRUPT)
    try:
        await patched(g, URL)
        f = await ghstart(g)
        okc, err = exc(g, mark)
        boot = await J(g, 'window.ready===true&&!!(window.GH&&GH.story&&GH.city&&GH.player)')
        fresh = f['done'] == []   # ghstart legitimately passes the intro → introSeen=true
        if boot and okc:
            pc, note = await play_check(g, budget=24)
            res('localStorage hỏng', pc and fresh, 'boots on a fresh save (done=%s intro=%s), mission obtainable — %s'
                % (f['done'], f['introSeen'], note))
        else:
            res('localStorage hỏng', False, 'boot=%s fresh=%s phase=%s %s' % (boot, fresh, f['phase'], err))
        await snap(g, 'chaos-corrupt')
    finally:
        await g.send('Page.removeScriptToEvaluateOnNewDocument', identifier=ident['identifier'])

async def s_blocked(g):
    mark = len(g.logs)
    ident = await g.send('Page.addScriptToEvaluateOnNewDocument', source=POISON_BLOCKED)
    try:
        await patched(g, URL)
        f = await ghstart(g)
        okc, err = exc(g, mark)
        boot = await J(g, 'window.ready===true&&!!(window.GH&&GH.story&&GH.city)')
        if boot and okc:
            pc, note = await play_check(g, budget=24)
            res('localStorage bị cấm', pc, 'boots and plays with storage blocked — %s' % note)
        else:
            res('localStorage bị cấm', False, 'boot=%s phase=%s %s' % (boot, f['phase'], err))
        await snap(g, 'chaos-blocked')
    finally:
        await g.send('Page.removeScriptToEvaluateOnNewDocument', identifier=ident['identifier'])

async def s_old(g):
    """Old save from a previous build: 3 valid missions done + 1 id that no
    longer exists. reconcileDone keeps unknown ids but ignores them, so the
    contract is: valid progress + money kept, junk never blocks next mission."""
    mark = len(g.logs)
    old_done = ALL[:3] + ['gone_old']
    want = ALL[3]
    # %s must land inside the single-quoted JS string — an unquoted object
    # literal would be coerced to "[object Object]" and fail JSON.parse.
    src = OLD_SAVE % json.dumps({'introSeen': True, 'done': old_done}, separators=(',', ':'))
    ident = await g.send('Page.addScriptToEvaluateOnNewDocument', source=src)
    try:
        await patched(g, URL)
        f = await ghstart(g)
        await step(g, 30)
        f = await info(g)
        money = await J(g, 'GH.player.state.money')
        okc, err = exc(g, mark)
        kept = all(m in f['done'] for m in ALL[:3])
        good0 = kept and f['next'] == want and f['introSeen'] is True and abs(money - 777) < 1 and okc
        if good0:
            pc, note = await play_check(g, budget=40)
            res('save cũ', pc, 'old save migrated: done=%s next=%s money=%s (junk id kept but ignored) — %s'
                % (f['done'], f['next'], money, note))
        else:
            res('save cũ', False, 'kept=%s next=%s(want %s) intro=%s money=%s phase=%s %s'
                % (kept, f['next'], want, f['introSeen'], money, f['phase'], err))
        await snap(g, 'chaos-old')
    finally:
        await g.send('Page.removeScriptToEvaluateOnNewDocument', identifier=ident['identifier'])

# ---------------------------------------------------------------- driver
async def run(g):
    global ALL, RMID
    await patched(g, URL)
    f = await ghstart(g)
    ALL = json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)))"))
    RMID = ALL[2] if 'ch1m3' not in ALL else 'ch1m3'
    print('chaos: %d missions, MID=%s RMID=%s (phase %s)' % (len(ALL), MID, RMID, f['phase']), flush=True)
    all_sc = (s_die, s_bust, s_fuel, s_keys_mid, s_keys_dlg, s_mash,
              s_abandon, s_water, s_reload, s_corrupt, s_blocked, s_old)
    # code56: CHAOS_ONLY=s_die,s_bust chạy riêng vài tình huống cho vòng sửa
    # nhanh <=90s (bộ đủ 12 tình huống cần ~200-250s như chaos.log)
    only = os.environ.get('CHAOS_ONLY', '')
    for fn in [f for f in all_sc if not only or f.__name__ in only.split(',')]:
        mark = len(R)
        try:
            await fn(g)
        except Exception as e:
            if len(R) == mark: res(fn.__name__, False, 'harness crash: %r' % (e,))
    n_ok = sum(1 for _, ok in R if ok)
    print('---')
    print('CHAOS %d/%d PASS in %.0fs' % (n_ok, len(R), time.time() - T0), flush=True)
    await snap(g, 'chaos-final')
    if n_ok != len(R): sys.exit(1)