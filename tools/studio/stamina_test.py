# VIEC code27: THỂ LỰC giảm khi đói — độtrần (ceiling) theo độ no (st.fed -> stMax).
#  - no đầy -> trần 100; đói dần -> trần tụt (đáy 25); thể lực vượt trần -> tụt từ từ;
#    hồi thể lực chỉ đầy tới trần
#  - ăn/uống: nâng trần + thể lực ngay; bữa no nâng nhiều hơn cốc nước
#  - HUD: phần mất vì đói tối màu, chữ "Đói" khi trần < 60; 2 toast mốc trần
#  - pause / mở cửa hàng / mở điện thoại: đói không giảm; ngủ dậy KHÔNG tự no;
#    save/load giữ độ đói; trần 25 vẫn chạy/tới được
# Chạy: OUT=../anh SIZE=1280,660 timeout 240 python3 -u tools/studio/play.py tools/studio/stamina_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    stat(){const s=GH.player.state;return {money:s.money,hp:+s.health.toFixed(2),st:+(s.stamina||0).toFixed(2),
      lock:!!s.staminaLock,stMax:+(s.stMax===undefined?100:s.stMax).toFixed(2),
      fed:(s.fed===undefined?null:+s.fed.toFixed(2)),onFoot:!!s.onFoot,paused:!!GH.state.paused}},
    setFed(v){const s=GH.player.state;s.fed=v;if(s.health>v)s.health=v;this.steps(6)},
    dom(){const g=id=>document.getElementById(id),cs=id=>{const e=g(id);return e?getComputedStyle(e).display:'?'};
      const L=g('sh-stlost');return {hungry:cs('sh-sthungry'),lost:cs('sh-stlost'),lostL:L?L.style.left:null,
      val:g('sh-sval')?g('sh-sval').textContent:null}},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    buy(id,item){return GH.addons.find(a=>a.id==='life').debug.buy(id,item)},
    setHour(x){GH.addons.find(a=>a.id==='life').debug.setHour(x)},
    saveLife(){GH.addons.find(a=>a.id==='life').debug.save()},
    lifeSaved(){try{return JSON.parse(localStorage.getItem('hanoi36_life')||'null')}catch(e){return null}},
    phoneOpen(){const p=(GH.addons||[]).find(a=>a&&a.id==='phone');return !!(p&&p.isOpen)},
    phoneSleep(){const p=(GH.addons||[]).find(a=>a&&a.id==='phone');return p?(p.act('sleep'),true):false},
    shopOpen(){return !!(GH.hud&&GH.hud.shopIsOpen&&GH.hud.shopIsOpen())},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would pause the sim
    await g.js("PILOT.frames(2)")
    await g.js("(()=>{for(let i=0;i<10;i++)__step(1/60);return 1})()")
    for _ in range(40):
        nd = await js(g, "(()=>{const t=GH.addons.find(a=>a.id==='tips');"
                         "(()=>{for(let i=0;i<240;i++)__step(1/60)})();"
                         "const ov=document.getElementById('hp-ov');"
                         "if(ov&&getComputedStyle(ov).display!=='none')PILOT.tap('Enter');"
                         "const d=t.debug;if(d.cur)t.key({code:d.cur.codes[0],repeat:false});"
                         "return JSON.stringify({n:Object.keys(d.done).length})})()")
        await asyncio.sleep(0.12)
        if nd and nd.get('n', 0) >= 4: break
    await asyncio.sleep(0.9)
    T = lambda e: js(g, "(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)
    # stamina only updates on foot (30_player.js) — dismount if we spawned on a bike
    for _ in range(10):
        if await g.js("GH.player.state.onFoot?1:0"): break
        await g.js("PILOT.tapE()")
        await g.js("(()=>{__T.steps(20);return 1})()")
    ck('t0 lên bờ (on foot) để thể lực chạy', await g.js("GH.player.state.onFoot?1:0") == 1)
    # VIEC code51: hoàn thành ch1m1 để sàn đói = 0 — nếu không, sàn 40 của người mới
    # ép fed xuống 40 và mọi mốc 20/45 bên dưới mất nghĩa
    await T("(()=>{GH.story.debug.complete('ch1m1');__T.steps(150);return 1})()")

    # ---- 1. no đầy -> trần 100, HUD sạch ----
    st = await T("(()=>{__T.setFed(100);const s=GH.player.state;s.stamina=100;__T.steps(6);return __T.stat()})()")
    ck('t1 no đầy (fed 100): trần stMax = 100', abs(st['stMax'] - 100) < 1, st)
    await asyncio.sleep(0.15)   # HUD DOM paints on its own setTimeout loop
    d = await T("__T.dom()")
    ck('t2 HUD no: không chữ "Đói", không segment tối', d['hungry'] == 'none' and d['lost'] == 'none', d)
    await g.shot('stam_bar_full')

    # ---- 2. fed = 60 -> trần 62.5; fed = 20 -> trần 25 + "Đói" ----
    st = await T("(()=>{__T.setFed(60);const s=GH.player.state;s.stamina=100;__T.steps(6);return __T.stat()})()")
    ck('t3 fed 60 -> trần ~62.5', abs(st['stMax'] - 62.5) < 1.5, st)
    st = await T("(()=>{__T.setFed(20);const s=GH.player.state;s.stamina=100;__T.steps(6);return __T.stat()})()")
    ck('t4 đói sàn (fed 20) -> trần = 25', abs(st['stMax'] - 25) < 1, st)
    await asyncio.sleep(0.15)
    d = await T("__T.dom()")
    ck('t5 HUD đói: chữ "Đói" hiện, segment tối bên phải', d['hungry'] != 'none' and d['lost'] != 'none' and float(d['lostL'].rstrip('%')) < 40, d)
    await g.shot('stam_bar_hungry')

    # ---- 3. thể lực vượt trần: tụt từ từ rồi bám trần ----
    st = await T("(()=>{__T.setFed(60);const s=GH.player.state;s.stamina=100;__T.steps(60);return __T.stat()})()")
    ck('t6 vượt trần: sau 1s thể lực tụt ~5 (100->~95)', 92 < st['st'] < 97, st)
    st = await T("(()=>{__T.steps(660);return __T.stat()})()")
    ck('t7 tụt dần về đúng trần, không âm vô hạn', abs(st['st'] - st['stMax']) < 1.0, st)

    # ---- 4. hồi thể lực chỉ đầy tới trần ----
    st = await T("(()=>{const s=GH.player.state;s.stamina=30;__T.steps(600);return __T.stat()})()")
    ck('t8 nghỉ hồi thể lực: bám đúng trần, không vượt', st['st'] <= st['stMax'] + 0.5 and st['st'] >= st['stMax'] - 2, st)

    # ---- 5. trần 25: vẫn chạy được, hết khóa khi hồi đủ trần ----
    st = await T("(()=>{__T.setFed(20);const s=GH.player.state;s.stamina=0;s.staminaLock=true;__T.steps(200);return __T.stat()})()")
    ck('t9 trần 25: hồi tới 25 thì hết khóa (chạy tiếp được)', not st['lock'] and 24 < st['st'] <= 25.2, st)

    # ---- 6. ăn phở: nâng trần + thể lực ngay ----
    st0 = await T("(()=>{__T.setHour(9);__T.setFed(20);const s=GH.player.state;s.money=500000;s.stamina=10;s.staminaLock=false;__T.steps(6);return __T.stat()})()")
    r = await T("__T.buy('phogiatruyen','taichin')")
    st1 = await T("(()=>{__T.steps(6);return __T.stat()})()")
    ck('t10 ăn phở ngay: +50 máu (20->70), +6 thể lực tức thì', r == 'ok' and abs(st1['hp'] - 70) < 0.01 and 5.5 < st1['st'] - st0['st'] < 8.5, (r, st0, st1))
    ck('t11 ăn phở: trần nhảy 25 -> ~72 ngay', st1['stMax'] > 65, (st0, st1))

    # ---- 7. cốc trà đá: nâng ít hơn bữa no ----
    stA = await T("(()=>{__T.setHour(9);__T.setFed(40);const s=GH.player.state;s.stamina=10;__T.steps(6);return __T.stat()})()")
    r = await T("__T.buy('trada','trada')")
    stB = await T("(()=>{__T.steps(6);return __T.stat()})()")
    dMeal = 71.9 - 25.0
    dDrink = stB['stMax'] - stA['stMax']
    ck('t12 trà đá: +4 máu, +35 thể lực ngay, trần nâng ít hơn bữa phở',
       r == 'ok' and abs(stB['hp'] - 44) < 0.6 and stB['st'] > 40 and dDrink < dMeal / 4, (stA, stB, dDrink, dMeal))

    # ---- 8. toast đói GỘP (code34 VIEC #3: mỗi mốc MỘT dòng; fed 70 + fed 20,
    #        bỏ CEIL_SAY trùng ý) — reset về no trước để mốc chắc chắn re-arm ----
    await T("(()=>{__T.setFed(100);__T.steps(6);return 1})()")
    await T("__T.toasts()")
    await T("(()=>{__T.setFed(69);__T.steps(4);return 1})()")
    tt = await T("__T.toasts()")
    ck('t13 mốc 70: đúng MỘT dòng "Bụng Minh kêu to hơn cả còi xe. Kiếm gì ăn đi!"',
       sum('Bụng Minh kêu' in t for t in tt) == 1 and any('Kiếm gì ăn đi' in t for t in tt), tt)
    stX = await T("__T.stat()")
    # moc 20 bao khi fed <= 20 (life.js:537) — set 21 khong vuot moc
    await T("(()=>{__T.setFed(20);__T.steps(4);return 1})()")
    tt = await T("__T.toasts()")
    # VIEC code51 #2: text updated — no sprint at 20, hint to press B
    ck('t14 mốc 20: dòng "Đói lả rồi! Không chạy nhanh được nữa. Bấm B để tìm quán gần nhất."',
       any('Đói lả rồi' in t and 'Bấm B' in t for t in tt), (tt, stX, await T("__T.stat()")))
    await T("(()=>{__T.setFed(100);__T.steps(6)})()")
    await T("__T.toasts()")
    await T("(()=>{__T.setFed(69);__T.steps(4);return 1})()")
    tt = await T("__T.toasts()")
    ck('t15 ăn lại cho no -> mốc báo lại từ đầu', any('Bụng Minh kêu' in t for t in tt), tt)
    # ---- 8b. code34 VIEC #2: số và thanh thể lực phải khớp khi đói ----
    # DOM HUD chi cap nhat khi goi GH.hud.update(...) (như bust58/debt_test) —
    # vong rAF bi fmode chan nen __frame khong cham khi nay
    hud = await T("""(()=>{const s=GH.player.state;__T.setFed(20);s.stamina=100;__T.steps(2);
      GH.hud.update(GH.player.state,GH.missions,null);
      const v=document.getElementById('sh-sval'),f=document.getElementById('sh-stfill');
      return {val:v?v.textContent:null,w:f?f.style.width:null,stMax:+s.stMax.toFixed(1),st:+s.stamina.toFixed(1)}})()""")
    ck('t15b đói (trần 25, stamina thô 100): số = thanh = 25%, không còn 100',
       hud['val'] == '25' and hud['w'] == '25%', hud)

    # ---- 9. pause / cửa hàng / điện thoại: đói đứng yên ----
    f0 = (await T("(()=>{__T.setFed(90);return __T.stat().fed})()"))
    f1 = await T("(()=>{GH.state.paused=true;__T.steps(600);const f=__T.stat().fed;GH.state.paused=false;return f})()")
    ck('t16 pause: đói không giảm', abs(f1 - f0) < 0.05, (f0, f1))
    # KeyT chỉ mở khi đứng gần xe hàng — mở thẳng qua hud để test đúng cổng menusOpen()
    await g.js("(()=>{GH.hud.shopOpen([{id:'nuoc',vi:'Nước dừa',en:'Coconut',cost:10000}],function(){});return 1})()")
    so = await T("__T.shopOpen()")
    f0 = await T("(()=>{__T.setFed(90);return __T.stat().fed})()")
    f1 = await T("(()=>{__T.steps(600);return __T.stat().fed})()")
    await g.js("(()=>{GH.hud.shopClose();__T.steps(4);return 1})()")
    ck('t17 mở cửa hàng: đói không giảm', so and abs(f1 - f0) < 0.05, (so, f0, f1))
    await T("(()=>{const p=GH.addons.find(a=>a.id==='phone');p.setOpen(true);return 1})()")
    po = await T("__T.phoneOpen()")
    f0 = await T("(()=>{__T.setFed(90);return __T.stat().fed})()")
    f1 = await T("(()=>{__T.steps(600);return __T.stat().fed})()")
    await T("(()=>{const p=GH.addons.find(a=>a.id==='phone');p.setOpen(false);__T.steps(4);return 1})()")
    ck('t18 mở điện thoại: đói không giảm', po and abs(f1 - f0) < 0.05, (po, f0, f1))

    # ---- 10. ngủ dậy không tự no ----
    # VIEC code48 #5: sleep only works within 25 m of a bed — stand at the
    # first inn so the test exercises a real sleep, assertions unchanged.
    st = await T("(()=>{const l=GH.addons.find(a=>a.id==='life');const b=l.debug.inns[0];"
                  "GH.player.teleport(b.x,b.z,0);__T.steps(1);"
                  "__T.setHour(23);const s=GH.player.state;s.money=1000000;if(GH.police&&GH.police.setHeat)GH.police.setHeat(0);"
                  "__T.setFed(30);s.health=Math.min(s.health,30);s.stamina=5;__T.steps(6);return __T.stat()})()")
    slept = await T("__T.phoneSleep()")
    st2 = await T("(()=>{__T.steps(6);return Object.assign(__T.stat(),{dayT:+GH.state.dayT.toFixed(4)})})()")
    # VIEC code51 #12: NGỦ HÀI HỒI MÁU — máu về 100, bụng −25 (sàn 15)
    ck('t19 ngủ dậy: hồi máu 100, bụng −25 (30 -> 15)',
       slept and st2['hp'] == 100 and 13.5 < st2['fed'] < 15.5, (st, st2))
    ck('t20 ngủ dậy: giờ thành 07:00, thể lực đầy tới trần lúc ngủ (~34.4)',
       abs(st2['dayT'] - 1 / 24) < 1e-3 and 33 < st2['st'] < 35.5, st2)
    # VIEC code51 #12: ngủ lúc đói (bụng <= 20): máu chỉ hồi tới 60 + dòng báo
    st = await T("(()=>{__T.setHour(23);const s=GH.player.state;s.fed=15;s.health=50;s.stamina=5;__T.toasts();"
                 "__T.steps(6);return __T.stat()})()")
    slept2 = await T("__T.phoneSleep()")
    st2 = await T("(()=>{__T.steps(6);return Object.assign(__T.stat(),{dayT:+GH.state.dayT.toFixed(4)})})()")
    tt = await T("__T.toasts()")
    ck('t19b ngủ lúc đói (bụng 15): máu chỉ hồi 60 + "Ngủ mà bụng réo cả đêm"',
       slept2 and st2['hp'] == 60 and any('bụng réo' in t for t in tt), (st, st2, tt))

    # ---- 11. save/load giữ độ đói ----
    await T("(()=>{__T.setFed(45.5);__T.saveLife();return 1})()")
    sv = await T("__T.lifeSaved()")
    ck('t21 save: localStorage có fed ~45.5', sv and 44.5 < (sv.get('fed') or -1) < 46.5, sv)
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js("(()=>{for(let i=0;i<60;i++)__step(1/60);return 1})()")
    st = await js(g, "(()=>{const s=GH.player.state;return JSON.stringify({fed:s.fed===undefined?null:+s.fed.toFixed(2),"
                     "hp:+s.health.toFixed(2),stMax:+(s.stMax===undefined?100:s.stMax).toFixed(2)})})()")
    # VIEC code51: save cũ không còn ép máu theo trần đói — máu giữ 100
    ck('t22 load lại: độ đói giữ nguyên (~45), máu KHÔNG bị ép (100), trần ~48',
       st['fed'] is not None and 43 < st['fed'] < 47 and st['hp'] == 100 and 45 < st['stMax'] < 53, st)

    nfail = sum(1 for _, ok in R if not ok)
    print('== stamina: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== stamina: FAIL', flush=True)