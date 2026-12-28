# VIEC 2026-12-28 (lỗi 12/14/16/20): spec MỚI — stMax (trần thể lực theo đói) bỏ hẳn.
#  - MÁU chỉ mất khi tông/ngã/bị đánh/nước; đói không ăn máu.
#  - NO BỤNG: thanh riêng dưới MÁU, tụt theo giờ; >20 thể lực tự hồi, <=20 không
#    hồi, =0 thể lực tụt chậm (4/giây). Hết thể lực: 1 dòng "Hết hơi rồi..." + khóa.
#  - ăn/uống: "+X no, +Y thể lực" (+máu khi máu tăng); ngủ: thể lực đầy.
#  - save/load giữ fed; save cũ (không có stMax) mở bình thường.
# Test cũ (code27/code34/code48/code51) mã hoá spec Trần-stMax nên viết lại theo
# spec mới — ghi trong BAO_CAO.md, không phải "sửa cho dễ đạt".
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
      lock:!!s.staminaLock,stMax:s.stMax===undefined?'gone':+s.stMax.toFixed(2),
      fed:(s.fed===undefined?null:+s.fed.toFixed(2)),onFoot:!!s.onFoot,paused:!!GH.state.paused}},
    setFed(v){const s=GH.player.state;s.fed=v;if(s.health>v)s.health=v;this.steps(6)},
    dom(){const g=id=>document.getElementById(id),cs=id=>{const e=g(id);return e?getComputedStyle(e).display:'?'};
      const f=g('sh-fedfill'),sv=g('sh-sval'),sf=g('sh-stfill'),row=g('sh-stamina');
      return {fedW:f?f.style.width:null,fedVal:g('sh-fval')?g('sh-fval').textContent:null,
      fedCol:f?f.style.background:null,stVal:sv?sv.textContent:null,stW:sf?sf.style.width:null,
      dizzy:row?row.classList.contains('sh-dizzy'):null}},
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
    # hoàn thành ch1m1 để sàn đói = 0 — mốc fed 0 bên dưới mới chắc chắn tới được
    await T("(()=>{GH.story.debug.complete('ch1m1');__T.steps(150);return 1})()")

    # ---- 1. spec mới: không còn trần stMax; NO BỤNG là thanh riêng ----
    st = await T("(()=>{__T.setFed(100);const s=GH.player.state;s.stamina=100;__T.steps(6);return __T.stat()})()")
    ck('t1 spec mới: field stMax KHÔNG còn (bỏ hẳn trần ẩn)', st['stMax'] == 'gone', st)
    await asyncio.sleep(0.15)   # HUD DOM paints on its own setTimeout loop
    d = await T("__T.dom()")
    ck('t2 HUD NO BỤNG đầy: thanh ~100%, chữ 100, màu cam',
       99.3 < float(d['fedW'].rstrip('%')) <= 100 and d['fedVal'] == '100' and '255, 179, 92' in d['fedCol'], d)
    await g.shot('stam_bar_full')

    # ---- 2. fed 60 / 20: thanh đổi % + đổi màu, không còn "segment tối" ----
    await T("(()=>{__T.setFed(60);return 1})()")
    await asyncio.sleep(0.15)
    d = await T("__T.dom()")
    ck('t3 fed 60: thanh NO ~60%, vẫn màu cam (>20)',
       59.3 < float(d['fedW'].rstrip('%')) <= 60 and '255, 179, 92' in d['fedCol'], d)
    await T("(()=>{__T.setFed(20);return 1})()")
    await asyncio.sleep(0.15)
    d = await T("__T.dom()")
    ck('t4 fed 20: thanh NO ~20%, đổi màu đỏ',
       19.3 < float(d['fedW'].rstrip('%')) <= 20 and '255, 107, 94' in d['fedCol'], d)
    await g.shot('stam_bar_hungry')

    # ---- 3. thể lực: hồi khi no (>20), đứng yên không hồi khi fed<=20, tụt khi fed=0 ----
    st = await T("(()=>{__T.setFed(60);const s=GH.player.state;s.stamina=50;s.staminaLock=false;__T.steps(120);return __T.stat()})()")
    ck('t5 no (>20) đứng nghỉ 2s: thể lực hồi +14/s (50 -> ~78)', 74 < st['st'] < 82, st)
    st = await T("(()=>{__T.setFed(20);const s=GH.player.state;s.stamina=50;s.staminaLock=false;__T.steps(600);return __T.stat()})()")
    ck('t6 fed 20: thể lực KHÔNG tự hồi (giữ 50 sau 10s)', abs(st['st'] - 50) < 1.0, st)
    st = await T("(()=>{const s=GH.player.state;s.fed=0;s.health=90;s.stamina=100;__T.steps(600);return __T.stat()})()")
    ck('t7 fed 0: thể lực tụt chậm -4/s (100 -> ~60 sau 10s), KHÔNG mất máu', 55 < st['st'] < 65 and st['hp'] > 85, st)

    # ---- 4. hết thể lực: 1 dòng báo + khóa tới khi hồi >= 30 ----
    st = await T("(()=>{const s=GH.player.state;s.fed=60;s.stamina=0;s.staminaLock=false;__T.toasts();__T.steps(10);return __T.stat()})()")
    tt = await T("__T.toasts()")
    ck('t8 hết hơi: đúng MỘT dòng "Hết hơi rồi. Uống gì đó hoặc đứng nghỉ một lát." + khóa',
       sum('Hết hơi rồi' in t for t in tt) == 1 and st['lock'], (tt, st))
    st = await T("(()=>{const s=GH.player.state;__T.steps(200);return __T.stat()})()")
    ck('t9 hồi tới >=30 thì hết khóa (chạy lại được)', not st['lock'] and 30 <= st['st'] <= 55, st)
    st = await T("(()=>{const s=GH.player.state;s.stamina=99.5;__T.steps(600);return __T.stat()})()")
    ck('t10 hồi không bao giờ vượt 100', st['st'] <= 100.01 and st['st'] > 99, st)

    # ---- 5. ăn phở: +50 no, +6 thể lực, +50 máu — toast ghi số thật ----
    st0 = await T("(()=>{__T.setHour(9);__T.setFed(20);const s=GH.player.state;s.money=500000;s.health=20;s.stamina=10;s.staminaLock=false;__T.toasts();__T.steps(6);return __T.stat()})()")
    r = await T("__T.buy('phogiatruyen','taichin')")
    st1 = await T("(()=>{__T.steps(6);return __T.stat()})()")
    tt = await T("__T.toasts()")
    ck('t11 ăn phở: +50 máu (20->70), +50 no, +6 thể lực',
       r == 'ok' and abs(st1['hp'] - 70) < 0.01 and 69 < st1['fed'] < 70.5 and 15.5 < st1['st'] < 18.5, (r, st0, st1))
    ck('t12 toast đúng số thật: "+50 no, +6 thể lực, +50 máu"',
       any('+50 no' in t and '+6 thể lực' in t and '+50 máu' in t for t in tt), tt)

    # ---- 6. cốc trà đá: ít hơn bữa no (uống là đủ hồi thể lực theo lỗi 14) ----
    stA = await T("(()=>{__T.setHour(9);const s=GH.player.state;s.fed=40;if(s.health>40)s.health=40;s.stamina=10;__T.toasts();__T.steps(6);return __T.stat()})()")
    r = await T("__T.buy('trada','trada')")
    stB = await T("(()=>{__T.steps(6);return __T.stat()})()")
    tt = await T("__T.toasts()")
    ck('t13 trà đá: +4 máu, +4 no, +35 thể lực ngay',
       r == 'ok' and abs(stB['hp'] - 44) < 0.6 and 43.5 < stB['fed'] < 44.5 and stB['st'] > 44, (stA, stB))
    ck('t14 toast trà đá: "+4 no, +35 thể lực"', any('+4 no' in t and '+35 thể lực' in t for t in tt), tt)

    # ---- 7. toast mốc đói (spec mới: 70 / 20 / 0) — mỗi mốc MỘT dòng ----
    await T("(()=>{__T.setFed(100);__T.steps(6);return 1})()")
    await T("__T.toasts()")
    await T("(()=>{__T.setFed(69);__T.steps(4);return 1})()")
    tt = await T("__T.toasts()")
    ck('t15 mốc 70: đúng MỘT dòng "Bụng Minh kêu to hơn cả còi xe. Kiếm gì ăn đi!"',
       sum('Bụng Minh kêu' in t for t in tt) == 1 and any('Kiếm gì ăn đi' in t for t in tt), tt)
    # mốc 20: fed 21 không vượt mốc — set đúng 20
    await T("(()=>{__T.setFed(20);__T.steps(4);return 1})()")
    tt = await T("__T.toasts()")
    ck('t16 mốc 20: "Đói rồi! Thể lực không tự hồi nữa. Bấm B tìm quán ăn gần nhất."',
       any('Đói rồi!' in t and 'không tự hồi' in t and 'bấm b' in t.lower() for t in tt), tt)
    # mốc 0: set thẳng fed (không qua setFed để health không bị ép về 0)
    await T("(()=>{const s=GH.player.state;s.fed=0;s.health=90;__T.toasts();__T.steps(4);return 1})()")
    tt = await T("__T.toasts()")
    ck('t17 mốc 0: "Đói lả rồi! Thể lực đang tụt"',
       any('Đói lả rồi' in t and 'đang tụt' in t for t in tt), tt)
    await T("(()=>{__T.setFed(100);__T.steps(6)})()")
    await T("__T.toasts()")
    await T("(()=>{__T.setFed(69);__T.steps(4);return 1})()")
    tt = await T("__T.toasts()")
    ck('t18 ăn lại cho no -> mốc báo lại từ đầu', any('Bụng Minh kêu' in t for t in tt), tt)
    # ---- 7b. số và thanh phải khớp: thanh thể lực = stamina THÔ (bỏ trần) ----
    hud = await T("""(()=>{const s=GH.player.state;__T.setFed(20);s.stamina=100;__T.steps(2);
      GH.hud.update(GH.player.state,GH.missions,null);
      const v=document.getElementById('sh-sval'),f=document.getElementById('sh-stfill');
      return {val:v?v.textContent:null,w:f?f.style.width:null,st:+s.stamina.toFixed(1)}})()""")
    ck('t19 fed 20 + stamina 100: thanh = số = 100% (thô, không còn ép theo trần)',
       hud['val'] == '100' and hud['w'] == '100%', hud)

    # ---- 8. pause / cửa hàng / điện thoại: đói đứng yên ----
    f0 = (await T("(()=>{__T.setFed(90);return __T.stat().fed})()"))
    f1 = await T("(()=>{GH.state.paused=true;__T.steps(600);const f=__T.stat().fed;GH.state.paused=false;return f})()")
    ck('t20 pause: đói không giảm', abs(f1 - f0) < 0.05, (f0, f1))
    await g.js("(()=>{GH.hud.shopOpen([{id:'nuoc',vi:'Nước dừa',en:'Coconut',cost:10000}],function(){});return 1})()")
    so = await T("__T.shopOpen()")
    f0 = await T("(()=>{__T.setFed(90);return __T.stat().fed})()")
    f1 = await T("(()=>{__T.steps(600);return __T.stat().fed})()")
    await g.js("(()=>{GH.hud.shopClose();__T.steps(4);return 1})()")
    ck('t21 mở cửa hàng: đói không giảm', so and abs(f1 - f0) < 0.05, (so, f0, f1))
    await T("(()=>{const p=GH.addons.find(a=>a.id==='phone');p.setOpen(true);return 1})()")
    po = await T("__T.phoneOpen()")
    f0 = await T("(()=>{__T.setFed(90);return __T.stat().fed})()")
    f1 = await T("(()=>{__T.steps(600);return __T.stat().fed})()")
    await T("(()=>{const p=GH.addons.find(a=>a.id==='phone');p.setOpen(false);__T.steps(4);return 1})()")
    ck('t22 mở điện thoại: đói không giảm', po and abs(f1 - f0) < 0.05, (po, f0, f1))

    # ---- 9. ngủ dậy: thể lực ĐẦY 100 (stMax bỏ), máu 100, bụng -25 ----
    st = await T("(()=>{const l=GH.addons.find(a=>a.id==='life');const b=l.debug.inns[0];"
                  "GH.player.teleport(b.x,b.z,0);__T.steps(1);"
                  "__T.setHour(23);const s=GH.player.state;s.money=1000000;if(GH.police&&GH.police.setHeat)GH.police.setHeat(0);"
                  "__T.setFed(30);s.health=Math.min(s.health,30);s.stamina=5;__T.steps(6);return __T.stat()})()")
    slept = await T("__T.phoneSleep()")
    st2 = await T("(()=>{__T.steps(6);return Object.assign(__T.stat(),{dayT:+GH.state.dayT.toFixed(4)})})()")
    ck('t23 ngủ dậy: máu 100, bụng -25 (30 -> 15), thể lực ĐẦY 100',
       slept and st2['hp'] == 100 and 13.5 < st2['fed'] < 15.5 and st2['st'] >= 99.5, (st, st2))
    ck('t24 ngủ dậy: giờ thành 07:00', abs(st2['dayT'] - 1 / 24) < 1e-3, st2)
    st = await T("(()=>{__T.setHour(23);const s=GH.player.state;s.fed=15;s.health=50;s.stamina=5;__T.toasts();"
                 "__T.steps(6);return __T.stat()})()")
    slept2 = await T("__T.phoneSleep()")
    st2 = await T("(()=>{__T.steps(6);return Object.assign(__T.stat(),{dayT:+GH.state.dayT.toFixed(4)})})()")
    tt = await T("__T.toasts()")
    ck('t25 ngủ lúc đói (bụng 15): máu chỉ hồi 60 + "Ngủ mà bụng réo cả đêm"',
       slept2 and st2['hp'] == 60 and any('bụng réo' in t for t in tt), (st, st2, tt))

    # ---- 10. save/load giữ độ đói; save cũ không có stMax mở bình thường ----
    await T("(()=>{__T.setFed(45.5);__T.saveLife();return 1})()")
    sv = await T("__T.lifeSaved()")
    ck('t26 save: localStorage có fed ~45.5', sv and 44.5 < (sv.get('fed') or -1) < 46.5, sv)
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js("(()=>{for(let i=0;i<60;i++)__step(1/60);return 1})()")
    st = await js(g, "(()=>{const s=GH.player.state;return JSON.stringify({fed:s.fed===undefined?null:+s.fed.toFixed(2),"
                     "hp:+s.health.toFixed(2),stMaxGone:s.stMax===undefined})})()")
    ck('t27 load lại: độ đói giữ nguyên (~45), máu KHÔNG bị ép (100), stMax không xuất hiện lại',
       st['fed'] is not None and 43 < st['fed'] < 47 and st['hp'] == 100 and st['stMaxGone'], st)

    nfail = sum(1 for _, ok in R if not ok)
    print('== stamina: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== stamina: FAIL', flush=True)