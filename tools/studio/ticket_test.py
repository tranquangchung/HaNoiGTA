# ticket_test.py — "1 sao, 2 sao cũng phải bị bắt" (code40, 2026-12-26)
#
# Luuat moi (VIEC.md):
#  * 1 sao: canh sat tap hon 2.5 m, nguoi choi dung yen / cham hon 5 km/h trong
#    3 s  -> LAP BIEN BAN, phat 20.000d, heat ve 0, di tiep ngay tai cho.
#  * 2 sao: tuong tu, 2.5 s, phat 50.000d.
#  * 3+ sao: doBust cu (khong doi).
#  * Dong ho "Dang bi lap bien ban..." xuat hien o 1-2 sao; chay dau -> thanh
#    tram giam; phong đi khi dang bi ap sat -> +0.5 sao, cách nhau >= 10 s.
#  * Het tien: thu het so dang co, khong am, bao "lan nay tha".
#  * Loi ghi bien bao = loi THAT cua nguoi choi (ped ram / take xe).
#
# Ma tran: 1,2,3 sao x (dung yen, chay) x (du tien, het tien) x (bo, xe) = 24
# truong hop + dong ho bien ban + phong chay + 15 s khong bam lai + nhiem vu
# van dang lam (cap 1 -> van la BAT, khong phai bien ban). Moi loai deu co anh.
#
# Chay: OUT=/tmp/qa/t40 SIZE=1280,660 timeout 90 python3 -u tools/studio/play.py tools/studio/ticket_test.py
# PART=foot | PART=veh chi chay nua ma tran (neu 90 s khong du).
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

R = []; T0 = time.time()
PART = os.environ.get('PART', '')

def ck(name, ok, extra=''):
    ok = bool(ok)
    R.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:220] if extra else '')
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

# setup: don chao, dat vi pham THAT (bo: tong nguoi; xe: lay xe khong hoi),
# spawn 1 chaser o dist m. cap = heatCap (3 = tu do; 1 = nhiem vu story).
SETUP = """(function(stars, money, steal, dist, cap){
  var ps = GH.player.state;
  ps.bustHold = 0; ps.money = money;
  GH.police.clear();
  for (var i = 0; i < 25; i++) __step(1/60);
  GH.police.heatCap = cap; GH.police.chaseGate = null;
  if (steal) GH.police.addHeat(0, {steal: true, witnessed: true});
  GH.police.addHeat(stars, {ped: !steal, witnessed: true});
  var c = GH.police.spawnChaser(ps.x + dist, ps.z);
  c.mode = 'run'; c.mt = 1; c.x = ps.x + dist; c.z = ps.z; c.speed = 0;
  return {stars: GH.police.stars, heat: +GH.police.heat.toFixed(2), money: ps.money,
          onFoot: !!ps.onFoot, bc: GH.police.bustedCount, x: +ps.x.toFixed(1), z: +ps.z.toFixed(1)};
})"""

# dong ho: 80 frame dau, doc DOM #sh-bustwarn (nhan + tram fill)
METER = """(()=>{for(let i=0;i<80;i++)__step(1/60);
 GH.hud.update(GH.player.state,GH.missions,null);
 const w=document.getElementById('sh-bustwarn');
 return {disp:getComputedStyle(w).display,label:w.textContent.slice(0,60),
   prog:+GH.police.bustProg.toFixed(2),kind:GH.police.bustKind(),
   fill:w.lastChild.firstChild.style.width};})()"""

# cho bien ban phat (<=260 frame), bat DOM trong cung 1 task
TICKETCAP = """(()=>{const lid=GH.police.lastTicket?GH.police.lastTicket.id:-1;
 const ps=GH.player.state,x0=ps.x,z0=ps.z,bc0=GH.police.bustedCount;
 for(let k=0;k<260;k++){__step(1/60);
  const lt=GH.police.lastTicket;
  if(lt&&lt.id!==lid){lt.at=Date.now();GH.hud.update(ps,GH.missions,null);
   const e=document.getElementById('sh-ticket');
   return {fired:true,frames:k,disp:getComputedStyle(e).display,txt:e.textContent,
     fine:lt.fine,paid:lt.paid,broke:lt.broke,money:lt.money,ltStars:lt.stars,vi:lt.vi,
     psMoney:ps.money,heat:GH.police.heat,stk:GH.police.stars,
     nch:GH.police._chasers.filter(c=>c.mode!=='out').length,
     moved:+Math.hypot(ps.x-x0,ps.z-z0).toFixed(2),dbc:GH.police.bustedCount-bc0};}}
 return {fired:false,frames:260,prog:+GH.police.bustProg.toFixed(2),psMoney:ps.money};})()"""

# chay bo/chay xe 200 frame: khong duoc co bien ban
RUNJS = """(()=>{const lt0=GH.police.lastTicket?GH.police.lastTicket.id:-1;
 const lb0=GH.police.lastBust?GH.police.lastBust.id:-1;
 const ps=GH.player.state,x0=ps.x,z0=ps.z;
 // chaser dung canh 2 m -> vong vat lang blocker; cho no "roi di" vacach xa
 const c=GH.police._chasers.find(c=>c.mode!=='out');
 if(c){c.mode='out';c.x=ps.x+30;c.z=ps.z;c.speed=0;}
 PILOT.hold('ArrowUp',1);PILOT.hold('ShiftLeft',1);
 for(let k=0;k<200;k++)__step(1/60);
 PILOT.hold('ArrowUp',0);PILOT.hold('ShiftLeft',0);
 const movedRun=+Math.hypot(ps.x-x0,ps.z-z0).toFixed(1);
 PILOT.hold('ArrowDown',1);   // phanh den dung (xe con lot duoc thi case sau khong the tich luy)
 for(let k=0;k<240&&GH.player.state.speed>0.5;k++)__step(1/60);
 PILOT.relAll();
 const lt=GH.police.lastTicket,lb=GH.police.lastBust;
 return {noTicket:!lt||lt.id===lt0,noBust:!lb||lb.id===lb0,moved:movedRun,
   sp:+GH.player.state.speed.toFixed(1),stars:GH.police.stars,
   heat:+GH.police.heat.toFixed(2),prog:+GH.police.bustProg.toFixed(2)};})()"""

# 3 sao dung yen: cho BAT (doc deu lastBust + lastTicket trong 1 vong)
BUSTWATCH3 = """(()=>{const lid=GH.police.lastBust?GH.police.lastBust.id:-1;
 const lt0=GH.police.lastTicket?GH.police.lastTicket.id:-1;
 for(let k=0;k<320;k++){__step(1/60);
  const lb=GH.police.lastBust;
  if(lb&&lb.id!==lid){lb.at=Date.now();GH.hud.update(GH.player.state,GH.missions,null);
   return {fired:true,frames:k,noTicket:(!GH.police.lastTicket||GH.police.lastTicket.id===lt0),
     disp:getComputedStyle(document.getElementById('sh-bust')).display,
     tdisp:getComputedStyle(document.getElementById('sh-ticket')).display,
     txt:document.getElementById('sh-bust').textContent.slice(0,300),
     psMoney:GH.player.state.money,fine:lb.fine,paid:lb.paid,broke:lb.broke,
     hold:+(GH.player.state.bustHold||0).toFixed(2)};}}
 return {fired:false};})()"""

# 3 sao + chay: loc 1 s, gan chaser lai neu chua bi bat, cho BAT (khong bien ban)
RUNBUST3 = """(()=>{const lt0=GH.police.lastTicket?GH.police.lastTicket.id:-1;
 const lid0=GH.police.lastBust?GH.police.lastBust.id:-1;
 const cap=(lb)=>{lb.at=Date.now();GH.hud.update(GH.player.state,GH.missions,null);
  return {fired:true,noTicket:(!GH.police.lastTicket||GH.police.lastTicket.id===lt0),
   disp:getComputedStyle(document.getElementById('sh-bust')).display,
   tdisp:getComputedStyle(document.getElementById('sh-ticket')).display,
   txt:document.getElementById('sh-bust').textContent.slice(0,300),
   psMoney:GH.player.state.money,fine:lb.fine,paid:lb.paid,broke:lb.broke,
   hold:+(GH.player.state.bustHold||0).toFixed(2)};};
 PILOT.hold('ArrowUp',1);PILOT.hold('ShiftLeft',1);
 for(let k=0;k<60;k++)__step(1/60);
 PILOT.hold('ArrowUp',0);PILOT.hold('ShiftLeft',0);
 PILOT.hold('ArrowDown',1);   // xe con lot ~19 m/s -> phanh den dung roi moi gan chaser lai
 for(let k=0;k<300&&GH.player.state.speed>0.5;k++)__step(1/60);
 PILOT.relAll();
 let lb=GH.police.lastBust;
 if(lb&&lb.id!==lid0)return cap(lb);
 const c=GH.police._chasers.find(c=>c.mode!=='out');
 if(c){c.x=GH.player.state.x+1.5;c.z=GH.player.state.z;c.speed=0;}
 for(let k=0;k<400;k++){__step(1/60);
  lb=GH.police.lastBust;
  if(lb&&lb.id!==lid0)return cap(lb);}
 return {fired:false};})()"""

FINE = {1: 20000, 2: 50000}
MSG = {1: 'Lần sau đi đứng cho cẩn thận nhé!', 2: 'Còn tái phạm là giữ xe đấy!'}

async def matrix(g, foot):
    tag = 'f' if foot else 'v'
    for stars in (1, 2, 3):
        for move in ('stand', 'run'):
            for mk in ('rich', 'broke'):
                money = 1000000 if mk == 'rich' else 3000
                nm = 'tk_s%d_%s_%s_%s' % (stars, move, mk, tag)
                st = await J(g, SETUP + '(%d,%d,%s,2.0,3)' % (stars, money, 'false' if foot else 'true'), 'ST' + nm)
                ck(nm + ' setup', st and st['stars'] == stars and st['money'] == money
                   and st['onFoot'] == foot and abs(st['heat'] - stars) < .2, st)
                if move == 'stand':
                    if stars < 3:
                        m = await J(g, METER, 'M' + nm)
                        ck(nm + ' meter "Đang bị lập biên bản..."', m and m['disp'] == 'flex'
                           and 'lập biên bản' in m['label'] and m['kind'] == 'ticket'
                           and 0.02 < m['prog'] < 1 and m['fill'].endswith('%'), m)
                        if nm == 'tk_s1_stand_rich_f': await snap(g, 'tk_meter')
                    if stars < 3:
                        t = await J(g, TICKETCAP, 'T' + nm) or {}
                        fine, paid = FINE[stars], min(FINE[stars], money)
                        ck(nm + ' ticket fired', t.get('fired') and t.get('disp') == 'flex',
                           (t.get('fired'), t.get('disp')))
                        ck(nm + ' fine/paid/broke', t.get('fine') == fine and t.get('paid') == paid
                           and t.get('broke') == (paid < FINE[stars]) and t.get('psMoney') == money - paid
                           and (t.get('psMoney') or 0) >= 0, (t.get('fine'), t.get('paid'), t.get('psMoney')))
                        ck(nm + ' heat 0, stars 0, chasers dispersed',
                           t.get('heat') == 0 and t.get('stk') == 0 and t.get('nch') == 0,
                           (t.get('heat'), t.get('stk'), t.get('nch')))
                        ck(nm + ' message + real fault + no teleport + no bustedCount',
                           t.get('fired') and MSG[stars] in t.get('txt', '') and 'Lập biên bản' in t.get('txt', '')
                           and (('Tông người đi bộ' in t['txt']) if foot else ('Lấy xe không hỏi' in t['txt']))
                           and (t.get('moved') if t.get('moved') is not None else 9) < .5
                           and t.get('dbc') == 0
                           and ('Hết tiền thì cảnh cáo, lần này tha.' in t.get('txt', '')) == (mk == 'broke'),
                           t.get('txt', '')[:200])
                    else:
                        b = await J(g, BUSTWATCH3, 'B' + nm) or {}
                        ck(nm + ' 3-star stand = bust, no ticket box',
                           b.get('fired') and b.get('noTicket') and b.get('disp') == 'flex' and b.get('tdisp') == 'none',
                           (b.get('fired'), b.get('noTicket'), b.get('disp'), b.get('tdisp')))
                        ck(nm + ' bust fine ladder', b.get('fine') == max(100000, round(money * .1))
                           and b.get('psMoney') == money - min(b.get('fine') or 0, money)
                           and (b.get('psMoney') or 0) >= 0, (b.get('fine'), b.get('psMoney')))
                else:
                    if stars == 3:
                        # 3 sao + chay: loc 1 s roi dung lai -> bi BAT, khong bien ban
                        b = await J(g, RUNBUST3, 'B' + nm)
                        ck(nm + ' 3-star run -> caught = bust, not ticket',
                           b and b['fired'] and b['noTicket'] and b['disp'] == 'flex' and b['tdisp'] == 'none',
                           b and (b.get('fired'), b.get('noTicket'), b.get('disp'), b.get('tdisp')))
                    else:
                        r = await J(g, RUNJS, 'R' + nm)
                        ck(nm + ' running -> no ticket', r and r['noTicket'] and r['moved'] > 5, r)
                        ck(nm + ' running -> no bust either', r and r['noBust'], r)
                await snap(g, nm)
                await step(g, 30)   # cho chaser cu roi di

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would pause the sim
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await asyncio.sleep(.5)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await step(g, 60)
    # spawn di cung xi ga -> xuong xe truoc khi chay ma tran bo
    dm = await J(g, "PILOT.tapE();for(let i=0;i<30;i++)__step(1/60);!!GH.player.state.vehicle", 'DM')
    ck('boot: player on foot after dismount', dm is False, dm)
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']});1"); await step(g, 5)
    bc0 = await J(g, 'GH.police.bustedCount', 'BC0')

    if PART in ('', 'foot'):
        await matrix(g, True)
        # ---- phong chay khi bi ap sat: +0.5 sao, khong nhan 2 lan trong 10 s ----
        ltF = await J(g, 'GH.police.lastTicket?GH.police.lastTicket.id:-1', 'LTF')
        await J(g, SETUP + '(1,1000000,false,2.0,3)', 'FS')
        a = await J(g, """(()=>{for(let i=0;i<100;i++)__step(1/60);
          return {prog:+GH.police.bustProg.toFixed(2),lt:GH.police.lastTicket?GH.police.lastTicket.id:-1,
            heat:+GH.police.heat.toFixed(2)};})()""", 'FA')
        ck('FLEE a) meter fill while closed on, no ticket yet', a and 0.3 < a['prog'] < 1 and a['lt'] == ltF, a)
        b = await J(g, """(()=>{const A=GH.addons.find(a=>a.id==='wanted');A.forceWitness=true;
          const c=GH.police._chasers.find(c=>c.mode!=='out');c.x=GH.player.state.x+40;
          for(let i=0;i<60;i++)__step(1/60);
          return {heat:+GH.police.heat.toFixed(2),prog:+GH.police.bustProg.toFixed(2),
            lt:GH.police.lastTicket?GH.police.lastTicket.id:-1};})()""", 'FB')
        ck('FLEE b) run away -> +0.5 heat, meter drops', b and 1.2 < b['heat'] < 1.75 and b['prog'] < .1
           and b['lt'] == ltF, b)
        await snap(g, 'tk_flee')
        c = await J(g, """(()=>{for(let i=0;i<90;i++)__step(1/60);
          GH.addons.find(a=>a.id==='wanted').forceWitness=null;
          return {heat:+GH.police.heat.toFixed(2),lt:GH.police.lastTicket?GH.police.lastTicket.id:-1};})()""", 'FC')
        ck('FLEE c) no double penalty within 10 s', c and c['heat'] < 1.75 and c['lt'] == ltF, c)
        # ---- bien ban phat tiep, roi 15 s khong bam lai vi loi cu ----
        # FLEE duoi chaser o +40 m -> SETUP lai de canh sat ap sat, khong co bien ban thi khong the test grace
        await J(g, SETUP + '(1,1000000,false,2.0,3)', 'GS')
        t = await J(g, TICKETCAP, 'GT')
        gr = await J(g, """(()=>{GH.police.addHeat(1,{witnessed:true});
          for(let i=0;i<600;i++)__step(1/60);
          return {nch:GH.police._chasers.filter(c=>c.mode!=='out').length,heat:+GH.police.heat.toFixed(2)};})()""", 'GR')
        ck('GRACE ticket fires, then no re-hunt for 15 s (10 s checked)',
           t and t['fired'] and gr and gr['nch'] == 0, (t and t.get('fired'), gr))
        await snap(g, 'tk_grace')
        # ---- nhiem vu dang lam (cap 1): 1 sao van la BAT, khong phai bien ban ----
        await g.js('GH.story.debug.reset();1'); await step(g, 20)
        ok = await J(g, "GH.story.debug.start('ch1m1')", 'TS')
        ck('STORY ch1m1 started', ok is True, ok)
        await g.js('for(let k=0;k<180;k++){PILOT.uiTick(()=>0);__step(1/60);}1')
        ph = await J(g, 'GH.story.debug.info().phase', 'TP')
        ck('STORY phase active', ph == 'active', ph)
        await J(g, SETUP + '(1,1000000,false,0.7,1)', 'TSS')
        s = await J(g, """(()=>{const lb0=GH.police.lastBust?GH.police.lastBust.id:-1;
          const lt0=GH.police.lastTicket?GH.police.lastTicket.id:-1;
          if(GH.police.lastTicket)GH.police.lastTicket.at-=60000; // an hop cu, chi tinh bien ban MOI
          for(let k=0;k<250;k++){__step(1/60);
           const lb=GH.police.lastBust;
           if(lb&&lb.id!==lb0){lb.at=Date.now();GH.hud.update(GH.player.state,GH.missions,null);
            return {fired:true,noTicket:(!GH.police.lastTicket||GH.police.lastTicket.id===lt0),
              tdisp:getComputedStyle(document.getElementById('sh-ticket')).display,
              disp:getComputedStyle(document.getElementById('sh-bust')).display};}}
          return {fired:false};})()""", 'TSC')
        ck('STORY 1 star mid-mission = bust (rules unchanged), no ticket box',
           s and s['fired'] and s['noTicket'] and s['disp'] == 'flex' and s['tdisp'] == 'none', s)
        await snap(g, 'tk_story_bust')
        # reload save voi done:['ch1m1'] -> story idle khong vaong heatCap=0 nua
        await g.js('GH.story.debug.reset();1')
        await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']});GH.police.heatCap=3;1"); await step(g, 40)

    if PART in ('', 'veh'):
        # len xe: dich nguoi choi den xi ga, bam E
        await g.js("(()=>{const v=GH.startVehicle;if(v)GH.player.teleport(v.state.x+1.2,v.state.z,GH.player.camera.yaw);return 1})()")
        mnt = await J(g, "PILOT.tapE();for(let i=0;i<30;i++)__step(1/60);!!GH.player.state.vehicle", 'MT')
        ck('VEH mounted', mnt is True, mnt)
        await matrix(g, False)

    bc1 = await J(g, 'GH.police.bustedCount', 'BC1')
    nbust = 0
    if PART in ('', 'foot'): nbust += 4 + 1   # 4 case 3 sao (bat) + 1 story bust
    if PART in ('', 'veh'): nbust += 4        # 4 case 3 sao (bat)
    ck('bustedCount only from 3-star busts (tickets never count)',
       bc1 is not None and bc0 is not None and bc1 - bc0 == nbust, (bc0, bc1, nbust))
    fails = [n for n, ok in R if not ok]
    print('==== %d/%d PASS, fails: %s [t+%ds]' % (len(R) - len(fails), len(R), fails, time.time() - T0), flush=True)