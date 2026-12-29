# VIEC code63 — Grap special order kinds (gig.js + gig_types.js):
#   per-kind rules/money/text, chain bonus, hour menu, 200-order ratio batch,
#   regression: liquid spill bug + L_LATE-to-passenger bug.
# MODE=logic (default) runs the checks; MODE=shot takes offer/tracker shots
#   per kind (pair with SIZE=900,560 / SIZE=1280,800).
# Chạy: OUT=anh timeout 90 python3 -u tools/studio/play.py tools/studio/grap_kinds_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
MODE = os.environ.get('MODE', 'logic')
TAG = os.environ.get('TAG', 'x')
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  const col=(GH.addons||[]).find(a=>a&&a.id==='collect');
  if(col&&col.stamps)for(const st of col.stamps){st.x=99999;st.z=99999}
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    st(){const s=GH.gig.state;return JSON.parse(JSON.stringify(s))},
    money(){return GH.player.state.money},
    bubble(){const el=document.getElementById('grapBubble');return el&&getComputedStyle(el).display!=='none'?el.textContent:null},
    offerVis(){const el=document.getElementById('grapOffer');return el?getComputedStyle(el).display:null},
    offerTxt(){const el=document.getElementById('grapOffer');return el&&getComputedStyle(el).display!=='none'?el.textContent:null},
    offerRows(){const el=document.getElementById('grapOffer');return el?el.querySelectorAll('div').length:-1},
    // __step does NOT run addon frame() hooks — tick once to refresh the tracker DOM
    tick(){__frame(performance.now())},
    trackTxt(){this.tick();const el=document.getElementById('grapTrack');return el&&getComputedStyle(el).display!=='none'?el.textContent:null},
    tp(pt){GH.gig.debug.teleportTo(pt);this.steps(6)},
    home(){const v=GH.startVehicle;GH.player.teleport(v.state.x,v.state.z,0);const vv=GH.player.state.vehicle;if(vv){vv.state.vx=0;vv.state.vz=0;vv.state.speed=0}this.steps(10)},
    mk(k,avoid,sp){window.__mkErr=null;for(let i=0;i<5;i++){try{this.home();const r=sp?GH.gig.debug.forceSp(sp):GH.gig.debug.make(k,avoid);if(r===true)return true;if(r===false){window.__mkErr='null@'+GH.gig.state.phase;continue}}catch(e){window.__mkErr=String(e&&e.message||e)}}return window.__mkErr||false},
    // freeze v.state.speed at __spd (physics writes swallowed, gig still reads it)
    fixSpd(v){const st=GH.player.state.vehicle.state;window.__spd=v;
      Object.defineProperty(st,'speed',{get:()=>window.__spd,set:()=>{},configurable:true});
      const b=st;Object.defineProperty(b,'brake',{get:()=>window.__brk||0,set:()=>{},configurable:true});window.__brk=0},
    unfixSpd(){const st=GH.player.state.vehicle.state;if(st){delete st.speed;delete st.brake;st.speed=0;st.brake=0}},
    crash(spd){const t=(window.__impT=(window.__impT||1000)+1);GH.state.impact={t,speed:spd,x:GH.player.state.x,z:GH.player.state.z,kind:'crash',fault:'player'};this.steps(2)},
    // drive to pickup in small chunks so the pickup bubble is read before it expires
    board(){this.tp(this.st().order.ptA);let ph='toPickup';for(let i=0;i<45;i++){this.steps(12);ph=this.st().phase;if(ph!=='toPickup')break}this.steps(15);return ph},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

async def mksp(g, sp):
    for _ in range(4):
        if not await T(g, "__T.mk(null,null,'%s')" % sp):
            continue
        if await T(g, "__T.st().phase") == 'offer':
            return True
        await g.js("(()=>{GH.gig.reject();return 1})()")
    return False

async def mount(g):
    await g.js("(()=>{const v=GH.startVehicle,s=GH.player.state;"
               "if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);__T.steps(10);}return 1})()")
    for _ in range(6):
        if await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"): return True
        await g.js("PILOT.mount();(()=>{__T.steps(30);return 1})()")
    return await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("(()=>{__T.steps(60);return 1})()")
    ck('K0 lên được xe máy', await mount(g))
    if MODE == 'shot':
        await shots(g); return
    await logic(g)
    nfail = sum(1 for _, o in R if not o)
    print('== kinds: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== kinds: FAIL', flush=True)

async def logic(g):
    # ---- K1: 200 đơn giả — tỉ lệ loại + không lặp special + menu giờ ----
    b = await T(g, "(()=>{window.__dt0=GH.state.dayT;return GH.gig.debug.batch(200)})()")
    tot = b['n'] or 1
    nor = (b['kinds'].get('normal') or 0) / tot
    bom = (b['kinds'].get('bom') or 0) / tot
    ck('K1a 200 đơn: normal ~45%% (30-60%%)', 0.30 <= nor <= 0.60, (nor, b['kinds']))
    ck('K1b bom hiếm ~6%% (2-11%%)', 0.02 <= bom <= 0.11, (bom, b['kinds']))
    ck('K1c không special lặp liền nhau', b['noRepeat'] is True, b['kinds'])
    # giờ 7 sáng: không lẩu; giờ 23: có cháo đêm
    m7 = await T(g, "(()=>{GH.state.dayT=(7-6)/24;const r=GH.gig.debug.batch(120);GH.state.dayT=window.__dt0;return r})()")
    ck('K1d 7h sáng: menu xôi/bánh mì/phở, KHÔNG lẩu',
       'lẩu' not in (m7['goods'] or {}) and (('xôi' in m7['goods']) or ('phở' in m7['goods']) or ('bánh mì' in m7['goods'])), m7['goods'])
    m23 = await T(g, "(()=>{GH.state.dayT=(23-6)/24;const r=GH.gig.debug.batch(120);GH.state.dayT=window.__dt0;return r})()")
    ck('K1e 23h: có cháo đêm + khách say (khuya)', 'cháo đêm' in (m23['goods'] or {}) and (m23['kinds'].get('khuya') or 0) > 0, (m23['goods'], m23['kinds']))
    # ví thấp: không bao giờ có đơn mua hộ
    poor = await T(g, "(()=>{const p=GH.player.state,m=p.money;p.money=1000;const r=GH.gig.debug.batch(150);p.money=m;return (r.kinds.ho||0)})()")
    ck('K1f ví < 30.000: không nhận đơn mua hộ', poor == 0, poor)

    # ---- K2: voi — hoả tốc đúng hạn ×1.6, trễ nửa công ----
    ok = await mksp(g, 'voi')
    st = await T(g, "__T.st()")
    ot = await T(g, "__T.offerTxt()")
    expS = st['order']['par']
    ck('K2a hộp đơn hiện dòng luật "Hoả tốc: giao trong N giây"',
       ok and ot and ('Hoả tốc: giao trong %d giây' % expS) in ot, (ok, ot, expS))
    await g.js("PILOT.tap('KeyY')")
    ph = await T(g, "__T.board()")
    st = await T(g, "__T.st()")
    tt = await T(g, "__T.trackTxt()")
    ck('K2b lấy hàng -> toDrop, tracker đếm "còn N s"', ph == 'toDrop' and tt and 'còn' in tt and 's' in tt, (ph, tt))
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return GH.gig.fare('hang',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K2c đúng hạn: +×1.6', abs((m1 - m0) - round(exp * 1.6 / 1000) * 1000) <= 1000, (m1 - m0, exp))
    ck('K2d nguyên văn "Ơ, em vừa đặt xong mà?"', bb and 'vừa đặt xong' in bb, bb)
    # trễ: forceLate trước khi complete
    await mksp(g, 'voi')
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    await T(g, "GH.gig.debug.forceLate()")
    # basePay already carries fare's own -30 % late penalty; voi late = basePay ×1.6/2
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return Math.round(GH.gig.fare('hang',o.lenDall,{hours:h,raining:rn,mult:o.mult,late:true}).pay*0.8/1000)*1000})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K2e trễ: ×1.6 nhưng còn nửa', abs((m1 - m0) - exp) <= 1000, (m1 - m0, exp))
    ck('K2f nguyên văn "ăn mì tôm"', bb and 'mì tôm' in bb, bb)

    # ---- K3: vo — dễ vỡ, mất 1/3 mỗi va chạm mạnh / phanh gấp >45km/h ----
    ok = await mksp(g, 'vo')
    st = await T(g, "__T.st()")
    ot = await T(g, "__T.offerTxt()")
    ck('K3a dòng luật "Dễ vỡ: đừng va chạm" + intact=3', ok and ot and 'Dễ vỡ: đừng va chạm' in ot and st['order']['intact'] == 3, (ok, ot, st['order']['intact']))
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    st = await T(g, "__T.st()")
    g0 = st['order']['goods']
    await T(g, "__T.crash(3)")   # va chạm nhẹ < 5.5 m/s: KHÔNG mất gì
    st = await T(g, "__T.st()")
    ck('K3b va chạm nhẹ không mất phần', st['order']['intact'] == 3, st['order']['intact'])
    await T(g, "__T.crash(7)")   # va chạm mạnh: mất 1
    st = await T(g, "__T.st()")
    bb = await T(g, "__T.bubble()")
    ck('K3c va chạm mạnh mất 1/3 (3->2)', st['order']['intact'] == 2, st['order']['intact'])
    # phanh gấp từ >45 km/h
    await T(g, "(()=>{__T.fixSpd(14);__T.steps(3);window.__spd=4;window.__brk=0.9;__T.steps(3);const r=__T.st().order.intact;__T.unfixSpd();return r})()")
    st = await T(g, "__T.st()")
    ck('K3d phanh gấp từ >45 km/h mất 1 phần (2->1)', st['order']['intact'] == 1, st['order']['intact'])
    await T(g, "__T.crash(8)"); await T(g, "__T.crash(8)")
    st = await T(g, "__T.st()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K3e vỡ hết -> không tiền', m1 == m0 and st['order']['intact'] == 0, (m1 - m0, st['order']['intact']))
    ck('K3f nguyên văn "ba mươi mảnh"', bb and 'ba mươi mảnh' in bb, bb)
    # còn nguyên -> ×1.4
    await mksp(g, 'vo')
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return GH.gig.fare('hang',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K3g còn nguyên: ×1.4', abs((m1 - m0) - round(exp * 1.4 / 1000) * 1000) <= 1000, (m1 - m0, exp))
    ck('K3h nguyên văn "Còn nguyên này"', bb and 'Còn nguyên' in bb, bb)

    # ---- K4: doi — hai nhà, cờ chuyển sang điểm 2, tiền 2 quãng + 15.000 ----
    ok = await mksp(g, 'doi')
    st = await T(g, "__T.st()")
    ot = await T(g, "__T.offerTxt()")
    ck('K4a luật "Hai nhà" + có điểm thứ 2', ok and ot and 'Hai nhà' in ot and st['order']['spotB2'], (ok, ot, st['order']['spotB2']))
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    await T(g, "__T.toasts()")
    await T(g, "__T.tp(__T.st().order.ptB)")   # nhà một
    await g.js("(()=>{__T.steps(30);return 1})()")
    st = await T(g, "__T.st()")
    tt = await T(g, "__T.toasts()")
    bb = await T(g, "__T.bubble()")
    ck('K4b tới nhà một -> leg 2, đích đổi sang ptB2', st['phase'] == 'toDrop' and st['order']['leg'] == 2, (st['phase'], st['order']['leg']))
    ck('K4c nguyên văn "túi kia nhà bên"', bb and 'nhà bên' in bb, bb)
    ck('K4d toast sang nhà hai', any('nhà hai' in t for t in tt), tt)
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return GH.gig.fare('hang',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay+15000})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")   # nhà hai
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K4e tiền = 2 quãng + 15.000', abs((m1 - m0) - exp) <= 1000, (m1 - m0, exp))
    ck('K4f nguyên văn "họ ăn trước em rồi"', bb and 'ăn trước' in bb, bb)

    # ---- K5: ho — mua hộ, ứng trước, hoàn khi giao; hủy giữa đường mất tiền ứng ----
    ok = await mksp(g, 'ho')
    st = await T(g, "__T.st()")
    adv = st['order']['adv']
    ot = await T(g, "__T.offerTxt()")
    advf = format(adv, ',').replace(',', '.') + '₫'
    ck('K5a luật "Mua hộ: ứng trước A, nhận lại khi giao", A trong 30-80k',
       ok and 30000 <= adv <= 80000 and ('ứng trước ' + advf) in (ot or ''), (adv, ot))
    m0 = await T(g, "__T.money()")
    await g.js("PILOT.tap('KeyY')")
    ck('K5b chưa đón: ví không đổi', await T(g, "__T.money()") == m0, None)
    await T(g, "__T.board()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K5c đón hàng: ví trừ đúng A', m0 - m1 == adv, (m0, m1, adv))
    ck('K5d nguyên văn "lần trước bảo gửi mà gửi mãi"', bb and 'gửi mãi' in bb, bb)
    fed0 = await T(g, "GH.player.state.fed")
    await g.js("PILOT.tap('KeyN')")   # hủy giữa đường
    await g.js("PILOT.tap('KeyN')")   # hủy giữa đường
    tt = await T(g, "__T.toasts()")
    fed1 = await T(g, "GH.player.state.fed")
    m2 = await T(g, "__T.money()")
    ck('K5e hủy sau đón: mất A, no +25 (chặn 100), toast Minh giữ đồ ăn',
       m2 == m1 and fed1 >= min(100.0, fed0 + 25) - 1 and any('Minh giữ đồ ăn' in t for t in tt), (m2, m1, fed0, fed1, tt))
    # giao đủ: hoàn A + phí ×1.2
    await mksp(g, 'ho')
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    adv = (await T(g, "__T.st()"))['order']['adv']
    # pay = fare×1.2 rounded, PLUS the advance A returned on top
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return Math.round(GH.gig.fare('hang',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay*1.2/1000)*1000+o.adv})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K5f giao đủ: nhận lại A + phí ×1.2', (m1 - m0) == exp, (m1 - m0, exp))
    ck('K5g nguyên văn "Đếm đi, em đếm thiếu quen tay"', bb and 'quen tay' in bb, bb)

    # ---- K6: cham — khách sợ xe, >40km/h đủ 4s thì xuống giữa đường ----
    ok = await mksp(g, 'cham')
    ot = await T(g, "__T.offerTxt()")
    ck('K6a luật "Khách sợ xe: đi dưới 40 km/h"', ok and ot and 'dưới 40 km/h' in ot, ot)
    await g.js("PILOT.tap('KeyY')")
    ph = await T(g, "__T.board()")
    bb = await T(g, "__T.bubble()")
    ck('K6b lên xe: nguyên văn "còn muốn xem Tết"', ph == 'toDrop' and bb and 'xem Tết' in bb, (ph, bb))
    d = await T(g, "(()=>{__T.fixSpd(20);for(let i=0;i<330;i++)__step(1/60);const r=__T.toasts().join('|');__T.unfixSpd();return [GH.gig.state.phase,r,GH.gig.state.chain]})()")
    ck('K6c 20 m/s (~72 km/h) đủ 4s -> khách xuống, trả theo quãng đã đi',
       d and d[0] == 'idle' and 'xuống giữa đường' in d[1], d)
    bb = await T(g, "__T.bubble()")
    ck('K6d nguyên văn "Bà đi xe buýt, bay không quen"', bb and 'xe buýt' in bb, bb)
    # đúng luật: đi chậm -> ×1.5
    await mksp(g, 'cham')
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return Math.round(GH.gig.fare('ong',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay*1.5/1000)*1000})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K6e đi chậm tới nơi: ×1.5', abs((m1 - m0) - exp) <= 1000, (m1 - m0, exp))
    ck('K6f nguyên văn "Mấy đứa kia nó bay"', bb and 'nó bay' in bb, bb)

    # ---- K7: gap — khách vội, đúng hạn ×1.5, trễ ×1 không phạt ----
    await mksp(g, 'gap')
    ot = await T(g, "__T.offerTxt()")
    ck('K7a luật "Khách vội: tới trong N giây"', ot and 'Khách vội: tới trong' in ot and 'giây' in ot, ot)
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return Math.round(GH.gig.fare('ong',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay*1.5/1000)*1000})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K7b đúng hạn ×1.5 + "Kịp rồi"', abs((m1 - m0) - exp) <= 1000 and bb and 'Kịp rồi' in bb, (m1 - m0, exp, bb))
    await mksp(g, 'gap')
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    await T(g, "GH.gig.debug.forceLate()")
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return GH.gig.fare('ong',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K7c trễ: ×1 không phạt -30%% + "họp xong mất rồi"', abs((m1 - m0) - exp) <= 1000 and bb and 'mất rồi' in bb, (m1 - m0, exp, bb))

    # ---- K8: doicho — quá nửa quãng đổi điểm, tiền luôn cao hơn ----
    ok = await mksp(g, 'doicho')
    ot = await T(g, "__T.offerTxt()")
    ck('K8a luật "Khách hay đổi ý"', ok and ot and 'đổi ý' in ot, ot)
    await g.js("PILOT.tap('KeyY')")
    ph = await T(g, "__T.board()")
    payOld = (await T(g, "__T.st()"))['order']['pay']
    d = await T(g, "(()=>{__T.fixSpd(40);for(let i=0;i<3000;i++){__step(1/60);if(GH.gig.state.order&&GH.gig.state.order.switched)break}const o=GH.gig.state.order;__T.unfixSpd();return o?[o.pay,o.spotB,o.switched]:null})()")
    ck('K8b quá nửa quãng: đổi điểm mới, tiền mới > tiền cũ',
       d and d[2] is True and d[0] > payOld, (d, payOld))
    bb = await T(g, "__T.bubble()")
    ck('K8c nguyên văn "Người yêu em vừa nhắn"', bb and 'vừa nhắn' in bb, bb)
    m0 = await T(g, "__T.money()")
    payNew = d[0] if d else 0
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K8d giao điểm mới: đúng tiền đã báo + "lại nhầm"', abs((m1 - m0) - payNew) <= 1000 and bb and 'nhầm' in bb, (m1 - m0, payNew, bb))

    # ---- K9: khuya — khách say (chỉ 21-4h), >55km/h hoặc va chạm -> nôn, nửa tiền ----
    await T(g, "(()=>{GH.state.dayT=(23-6)/24;return 1})()")
    ok = await mksp(g, 'khuya')
    ot = await T(g, "__T.offerTxt()")
    ck('K9a luật "Khách say: đừng lạng lách"', ok and ot and 'đừng lạng lách' in ot, ot)
    await g.js("PILOT.tap('KeyY')")
    ph = await T(g, "__T.board()")
    bb = await T(g, "__T.bubble()")
    ck('K9b lên xe: nguyên văn "cứ chạy đi... cửa nào quen"', ph == 'toDrop' and bb and 'cửa nào quen' in bb, (ph, bb))
    d = await T(g, "(()=>{__T.fixSpd(17);for(let i=0;i<150;i++)__step(1/60);const v=GH.gig.state.order?GH.gig.state.order.vomit:null;__T.unfixSpd();return v})()")
    bb = await T(g, "__T.bubble()")
    ck('K9c >55 km/h giữ ~1.5s -> nôn + "bát phở lúc tối"', d is True and bb and 'bát phở' in bb, (d, bb))
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return Math.round(GH.gig.fare('ong',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay*1.6/2/1000)*1000})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    ck('K9d nôn: ×1.6 nhưng nửa (= ×0.8)', abs((m1 - m0) - exp) <= 1000, (m1 - m0, exp))
    # sạch sẽ: ×1.6
    await mksp(g, 'khuya')
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return Math.round(GH.gig.fare('ong',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay*1.6/1000)*1000})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K9e đi êm: ×1.6 + "tưởng vẫn đang ngồi quán"', abs((m1 - m0) - exp) <= 1000 and bb and 'ngồi quán' in bb, (m1 - m0, exp, bb))
    await T(g, "(()=>{GH.state.dayT=window.__dt0;return 1})()")

    # ---- K10: bom — không báo trước, không ai đợi, trả người gửi nửa công ----
    ok = await mksp(g, 'bom')
    rows = await T(g, "__T.offerRows()")
    ot = await T(g, "__T.offerTxt()")
    ck('K10a hộp đơn bom KHÔNG có dòng luật (6 dòng như đơn thường)', ok and rows == 6 and 'Gọi ba cuộc' not in (ot or ''), (ok, rows, ot))
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    st = await T(g, "__T.st()")
    await T(g, "__T.toasts()")
    await T(g, "__T.tp(__T.st().order.ptB)")   # đích bí ẩn: không ai đợi
    await g.js("(()=>{__T.steps(30);return 1})()")
    st = await T(g, "__T.st()")
    bb = await T(g, "__T.bubble()")
    tt = await T(g, "__T.toasts()")
    ck('K10b tới nơi: không complete, leg 2 + text không có người nói',
       st['phase'] == 'toDrop' and st['order']['leg'] == 2, (st['phase'], st['order'] and st['order']['leg']))
    ck('K10c nguyên văn "Gọi ba cuộc không ai nghe" (text, không speaker)',
       bb and 'Gọi ba cuộc không ai nghe' in bb and 'Người gửi' not in (bb or ''), bb)
    ck('K10d toast cờ xanh trả người gửi', any('trả hàng' in t or 'CỜ XANH' in t for t in tt), tt)
    exp = await T(g, "(()=>{const o=__T.st().order;const h=(6+GH.state.dayT*24)%24;const rn=!!(GH.weather&&GH.weather.isRaining&&GH.weather.isRaining());return Math.round(GH.gig.fare('hang',o.lenDall,{hours:h,raining:rn,mult:o.mult}).pay*0.5/1000)*1000})()")
    m0 = await T(g, "__T.money()")
    await T(g, "__T.tp(__T.st().order.ptB)")   # ptB giờ = người gửi
    await g.js("(()=>{__T.steps(30);return 1})()")
    m1 = await T(g, "__T.money()")
    bb = await T(g, "__T.bubble()")
    ck('K10e trả người gửi: nửa công (×0.5)', abs((m1 - m0) - exp) <= 1000, (m1 - m0, exp))
    ck('K10f nguyên văn "Lại bom à?"', bb and 'Lại bom' in bb, bb)

    # ---- K11: chuỗi 5 đơn sạch -> thưởng 50.000 + hiện "Chuỗi: n/5" ----
    await T(g, "GH.gig.debug.chain(4)")
    await T(g, "(()=>{__T.mk('hang');return 1})()")
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    await T(g, "__T.toasts()")
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    tt = await T(g, "__T.toasts()")
    ch = await T(g, "__T.st().chain")
    ck('K11a đơn sạch thứ 5: toast "Thưởng chuỗi 5 đơn: 50.000₫" + chuỗi reset',
       any('Thưởng chuỗi 5 đơn: 50.000₫' in t for t in tt) and ch == 0, (tt, ch))
    ph = await T(g, "(()=>{const r=GH.addons.find(a=>a.id==='phone');return typeof r.registerApp})()")
    ck('K11b điện thoại có app Grap (hiện Chuỗi n/5)', ph == 'function', ph)

    # ---- K12: bug cũ — L_LATE (câu phở) không được phát cho khách đi xe (ong) ----
    await mkoffer_ong(g)
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.board()")
    await T(g, "GH.gig.debug.forceLate()")
    await g.js("(()=>{__T.steps(300);return 1})()")   # cho bubble cũ hết hạn
    await T(g, "__T.tp(__T.st().order.ptB)")
    await g.js("(()=>{__T.steps(30);return 1})()")
    bb = await T(g, "__T.bubble()")
    ck('K12a ong trễ: KHÔNG hiện câu phở "Nở hết cả rồi"', not (bb and 'Nở hết' in bb), bb)

    # ---- K13: bug cũ — đồ nước (phở) phải spilled khi va chạm mạnh / xóc ----
    await T(g, "(()=>{__T.mk('hang');return 1})()")
    await g.js("PILOT.tap('KeyY')")
    await T(g, "GH.gig.debug.goods('phở')")
    await T(g, "__T.board()")
    await T(g, "__T.crash(7)")
    st = await T(g, "__T.st()")
    ck('K13a phở + va chạm mạnh -> spilled=true', st['order'] and st['order']['spilled'] is True, st['order'] and st['order']['spilled'])
    await g.js("GH.gig.cancel()")
    await T(g, "(()=>{__T.mk('hang');return 1})()")
    await g.js("PILOT.tap('KeyY')")
    await T(g, "GH.gig.debug.goods('áo quần')")
    await T(g, "__T.board()")
    await T(g, "__T.crash(7)")
    st = await T(g, "__T.st()")
    ck('K13b áo quần + va chạm -> KHÔNG spilled', st['order'] and st['order']['spilled'] is False, st['order'] and st['order']['spilled'])
    await g.js("GH.gig.cancel()")

async def mkoffer_ong(g):
    for _ in range(4):
        if not await T(g, "__T.mk('ong')"):
            continue
        if await T(g, "__T.st().phase") == 'offer':
            return True
        await g.js("(()=>{GH.gig.reject();return 1})()")
    return False

KINDS = ['voi', 'vo', 'doi', 'ho', 'cham', 'gap', 'doicho', 'khuya', 'bom']

async def shots(g):
    await T(g, "(()=>{GH.state.dayT=(23-6)/24;return 1})()")   # khuya cần giờ đêm
    for k in KINDS:
        ok = False
        for _ in range(4):
            if not await T(g, "__T.mk(null,null,'%s')" % k):
                continue
            if await T(g, "__T.st().phase") == 'offer':
                ok = True; break
            await g.js("(()=>{GH.gig.reject();return 1})()")
        if not ok:
            ck('shot ' + k + ' (tạo đơn)', False, None); continue
        await g.js("(()=>{__T.steps(30);return 1})()")
        await g.shot('k63_%s_offer_%s' % (k, TAG))
        await g.js("PILOT.tap('KeyY')")
        st = await T(g, "__T.st()")
        kind = st['order']['kind'] if st['order'] else 'hang'
        await T(g, "__T.board()")
        if kind == 'ong':
            await g.js("(()=>{__T.steps(240);return 1})()")
        await g.js("(()=>{__T.steps(30);return 1})()")
        tt = await T(g, "__T.trackTxt()")
        await g.shot('k63_%s_track_%s' % (k, TAG))
        ck('shot %s: tracker hiện dòng luật/đếm' % k, bool(tt), tt)
    # đơn thường: offer không có dòng luật
    for _ in range(4):
        if await T(g, "__T.mk('hang')") and await T(g, "__T.st().phase") == 'offer':
            break
        await g.js("(()=>{GH.gig.reject();return 1})()")
    await g.js("(()=>{__T.steps(30);return 1})()")
    await g.shot('k63_normal_offer_%s' % TAG)

