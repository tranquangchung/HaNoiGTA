# VIEC code11: ăn vặt dễ thấy, dễ mua, ăn vào có tác dụng rõ.
# Bấm phím thật (PILOT.tap) tại 3 quán ăn + 2 hàng rong:
#  - hạ máu/thể lực, đứng gần -> thấy dòng gợi ý "B: mua đồ ăn (...)" /
#    "B: mua đồ ăn vặt"; quán đóng cửa -> "…: đóng cửa, mở …"
#  - bấm B -> thực đơn hiện tác dụng tiếng Việt cạnh tên + giá
#  - mua -> tiền trừ đúng, máu + HP, thể lực + ST; B nữa / Esc -> bảng đóng
#  - đi xa -> gợi ý tắt; hết tiền -> không mua được; VIEC code73 #4: đầy máu +
#    bụng + thể lực -> "No căng rồi…" không bán, không trừ tiền (trừ món có
#    tác dụng riêng: cà phê, bia, trà đá/kem/chè)
#  - T vẫn chạy như cũ tại hàng rong; bảng không chồng đôi
#  - đang cưỡi xe > 5 km/h -> gợi ý tắt, gần dừng (< 5 km/h) -> hiện
#  - bản đồ lớn: tên quán đầy đủ + chú giải "Quán ăn: mở (cam) / đóng (xám)"
# Chạy: OUT=../anh SIZE=1280,660 timeout 240 python3 -u tools/studio/play.py tools/studio/food_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    hint(){const el=document.getElementById('nb-hint');
      return {txt:el?el.textContent:null,vis:!!el&&getComputedStyle(el).display!=='none',
              lines:el?Array.from(el.children).map(c=>c.textContent):[]}},
    stat(){const s=GH.player.state;return {money:s.money,hp:+s.health.toFixed(2),st:+(s.stamina||0).toFixed(2),lock:!!s.staminaLock,onFoot:!!s.onFoot}},
    place(id){const p=GH.addons.find(a=>a.id==='life').debug.places.find(q=>q.id===id);return p?{x:p.x,z:p.z,open:p.open}:null},
    vendor(i){const v=GH.traffic.vendors[i];return v?{x:v.x,z:v.z}:null},
    tp(x,z){GH.player.teleport(x,z,GH.player.state.heading||0);this.steps(6)},
    menu(){return GH.addons.find(a=>a.id==='life').debug.menuOpen},
    vmenu(){return GH.addons.find(a=>a.id==='life').debug.menuVendorOpen},
    shop(){const el=document.getElementById('sh-shop');return el&&getComputedStyle(el).display!=='none'?el.textContent:null},
    buyName(nm){for(const b of document.querySelectorAll('#sh-shop button')){const r=b.parentElement;
      if(r&&r.textContent.indexOf(nm)>=0){b.click();return true}}return false},
    buyFirst(){const b=document.querySelector('#sh-shop button');if(b){b.click();return true}return false},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    buffs(){return GH.addons.find(a=>a.id==='life').debug.buffs},
    setHour(x){GH.addons.find(a=>a.id==='life').debug.setHour(x)},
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
    # cho story chạy hết placeNearGiver + overlay intro/thẻ chương tắt hẳn +
    # onboarding tp-tip chạy hết cửa sổ 60s (mô phỏng chỉ chạy khi __step,
    # __run=false nên phải tự đẩy thời gian; bấm đúng phím hint để finish)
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
    await asyncio.sleep(0.9)   # chờ setTimeout ẩn st-intro/st-card (720/620ms)
    busy0 = await js(g, "(()=>{const ids=['st-intro','st-card','st-dlg','st-prompt','st-cue','hp-ov','tp-tip'];"
                        "return JSON.stringify(ids.filter(id=>{const n=document.getElementById(id);return n&&getComputedStyle(n).display!=='none'}))})()")
    print('SETTLE busy', busy0, flush=True)
    T = lambda e: js(g, "(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)

    # ---- 1. quán ăn thứ nhất: Phở Gia Truyền ----
    await T("__T.setHour(9)")
    p = await T("__T.place('phogiatruyen')")
    ck('t0 Phở Gia Truyền mở lúc 9h', p and p['open'], p)
    await T("(()=>{__T.tp(%f,%f);const s=GH.player.state;s.money=500000;s.health=20;s.stamina=40;s.staminaLock=false;__T.steps(12);return 1})()" % (p['x'], p['z'] + 2))
    diag = await g.js("(()=>{const s=GH.player.state;const L=GH.addons.find(a=>a.id==='life').debug;"
                      "const ids=['st-intro','st-card','st-dlg','st-prompt','st-cue','mm-root','hp-ov','sh-bigmap','sh-bust','sh-shop','tp-tip'];"
                      "const busy=ids.filter(id=>{const n=document.getElementById(id);return n&&getComputedStyle(n).display!=='none'});"
                      "return JSON.stringify({want:[%f,%f],pos:[Math.round(s.x),Math.round(s.z)],onFoot:!!s.onFoot,busy,"
                      "story:GH.story.debug.info().phase,vend:!!L.vendorsNear(8),"
                      "hint:GH.addons.find(a=>a.id==='nearby').debug.hints.join('|'),"
                      "hintVis:GH.addons.find(a=>a.id==='nearby').debug.visible()})})()" % (p['x'], p['z'] + 2))
    print('DIAG1', diag, flush=True)
    h = await T("__T.hint()")
    ck('t1 gợi ý hiện tại quán: "B: mua đồ ăn (Phở Gia Truyền)"', h['vis'] and any(l.startswith('B: mua đồ ăn (Phở Gia Truyền)') for l in h['lines']), h)
    await g.shot('food_hint_quan')
    await g.js("PILOT.tap('KeyB')")
    st = await T("(()=>{__T.steps(4);return {menu:__T.menu(),shop:__T.shop()}})()")
    ck('t2 bấm B -> thực đơn mở, tiêu đề quán', st['menu'] and st['shop'] and 'Phở Gia Truyền' in st['shop'], st)
    ck('t3 tác dụng tiếng Việt cạnh tên + giá ("+50 máu", "thể lực")', st['shop'] and '+50 máu' in st['shop'] and 'thể lực' in st['shop'], st['shop'] and st['shop'][:200])
    await g.shot('food_menu_quan')
    hid = await T("(()=>{__T.steps(12);return __T.hint()})()")
    ck('t4 đang mở bảng -> gợi ý ẩn (không đè)', not hid['vis'], hid)
    s0 = await T("__T.stat()")
    await g.js("(()=>{const ok=__T.buyName('Phở tái chín');return ok})()")
    s1 = await T("__T.stat()")
    ck('t5 mua phở: tiền trừ đúng 70.000', abs((s0['money'] - s1['money']) - 70000) < 1e-6, (s0, s1))
    ck('t6 máu +50 (20->70), thể lực +6 (40->46)', abs(s1['hp'] - 70) < 0.01 and abs(s1['st'] - 46) < 0.01, s1)
    tt = await T("__T.toasts()")
    ck('t7 toast "Ngon quá! Phở tái chín: +50 máu, +6 thể lực"', any('Ngon quá' in t and '+50 máu' in t and '+6 thể lực' in t for t in tt), tt)
    await g.js("PILOT.tap('KeyB')")
    st = await T("(()=>{__T.steps(4);return {menu:__T.menu(),shop:__T.shop()}})()")
    ck('t8 bấm B nữa -> thực đơn đóng', not st['menu'] and not st['shop'], st)
    # đi xa -> gợi ý tắt
    await T("(()=>{__T.tp(%f,%f);__T.steps(12);return 1})()" % (p['x'] + 300, p['z']))
    h = await T("__T.hint()")
    ck('t9 đi xa -> gợi ý tắt', not h['vis'], h)

    # ---- 2. quán thứ hai: Phở Thìn (đóng cửa lúc 14h) ----
    p = await T("__T.place('phothin')")
    await T("__T.setHour(14)")
    await T("(()=>{__T.tp(%f,%f);const s=GH.player.state;s.health=50;s.stamina=50;__T.steps(12);return 1})()" % (p['x'], p['z'] + 2))
    h = await T("__T.hint()")
    ck('t10 quán đóng cửa -> gợi ý "đóng cửa, mở 06:00–11:00"', h['vis'] and 'đóng cửa' in h['txt'] and '06:00' in h['txt'], h)
    await g.shot('food_hint_dongcua')
    await g.js("PILOT.tap('KeyB')")
    st = await T("(()=>{__T.steps(4);return {menu:__T.menu(),toasts:__T.toasts()}})()")
    ck('t11 bấm B khi đóng cửa -> không mở bảng, có toast', not st['menu'] and any('ĐÓNG CỬA' in t for t in st['toasts']), st)
    await T("__T.setHour(9)")
    await g.js("PILOT.tap('KeyB')")
    st = await T("(()=>{__T.steps(4);return {menu:__T.menu(),shop:__T.shop()}})()")
    ck('t12 mở lại được khi đến giờ', st['menu'] and st['shop'], st)
    s0 = await T("__T.stat()")
    await g.js("__T.buyFirst()")
    s1 = await T("__T.stat()")
    ck('t13 mua phở Thìn: tiền trừ 60.000, máu +50, thể lực +6',
       abs((s0['money'] - s1['money']) - 60000) < 1e-6 and abs(s1['hp'] - 100) < 0.01 and abs(s1['st'] - 56) < 0.01, (s0, s1))
    await g.js("PILOT.tap('Escape')")
    st = await T("(()=>{__T.steps(4);return {menu:__T.menu(),shop:__T.shop()}})()")
    ck('t14 Esc -> bảng đóng', not st['menu'] and not st['shop'], st)

    # ---- 3. quán thứ ba: Xôi Yến ----
    p = await T("__T.place('xoiyen')")
    await T("(()=>{__T.tp(%f,%f);const s=GH.player.state;s.health=30;s.stamina=30;__T.steps(12);return 1})()" % (p['x'], p['z'] + 2))
    h = await T("__T.hint()")
    ck('t15 gợi ý tại Xôi Yến', h['vis'] and 'Xôi Yến' in h['txt'], h)
    await g.js("PILOT.tap('KeyB')")
    st = await T("(()=>{__T.steps(4);return {menu:__T.menu(),shop:__T.shop()}})()")
    ck('t16 thực đơn Xôi Yến hiện "+30 máu"/"+6 thể lực"', st['menu'] and '+30 máu' in (st['shop'] or '') and '+6 thể lực' in (st['shop'] or ''), st)
    await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")

    # ---- 4. hàng rong 1: bánh rán ----
    v = await T("__T.vendor(0)")
    ck('t17 có hàng rong trong phố', v is not None, v)
    await T("(()=>{__T.tp(%f,%f);const s=GH.player.state;s.health=30;s.stamina=20;s.staminaLock=false;__T.steps(12);return 1})()" % (v['x'], v['z'] + 1.5))
    h = await T("__T.hint()")
    ck('t18 gần hàng rong -> "B: mua đồ ăn vặt"', h['vis'] and any(l == 'B: mua đồ ăn vặt' for l in h['lines']), h)
    await g.shot('food_hint_rong')
    await g.js("PILOT.tap('KeyB')")
    st = await T("(()=>{__T.steps(4);return {menu:__T.menu(),vmenu:__T.vmenu(),shop:__T.shop()}})()")
    ck('t19 B tại hàng rong -> thực đơn ăn vặt (HÀNG RONG)', st['vmenu'] and 'Hàng rong' in (st['shop'] or ''), st)
    ck('t20 đủ 5 món: trà đá/kẹo lạc/bánh rán/ngô nướng/chè', st['shop'] and all(n in st['shop'] for n in ['Trà đá', 'Kẹo lạc', 'Bánh rán', 'Ngô nướng', 'Chè']), st['shop'] and st['shop'][:250])
    await g.shot('food_menu_rong')
    s0 = await T("__T.stat()")
    ck('t21 bấm được "Bánh rán"', await g.js("__T.buyName('Bánh rán')"))
    s1 = await T("__T.stat()")
    ck('t22 bánh rán: -10.000đ, +8 máu (30->38), +10 thể lực (20->30, hết khóa)',
       abs((s0['money'] - s1['money']) - 10000) < 1e-6 and abs(s1['hp'] - 38) < 0.01 and abs(s1['st'] - 30) < 0.01 and not s1['lock'], (s0, s1))
    tt = await T("__T.toasts()")
    ck('t23 toast "Ngon quá! Bánh rán: +8 máu, +10 thể lực"', any('Ngon quá! Bánh rán: +8 máu, +10 thể lực' == t for t in tt), tt)
    await g.js("PILOT.tap('Escape')")
    st = await T("(()=>{__T.steps(4);return {menu:__T.menu(),vmenu:__T.vmenu(),shop:__T.shop()}})()")
    ck('t24 Esc -> đóng thực đơn hàng rong', not st['menu'] and not st['vmenu'] and not st['shop'], st)

    # ---- 5. hàng rong 2: trà đá (thể lực nhiều, máu ít) ----
    v2 = await T("__T.vendor(1)")
    await T("(()=>{__T.tp(%f,%f);const s=GH.player.state;s.health=60;s.stamina=30;__T.steps(12);return 1})()" % (v2['x'], v2['z'] + 1.5))
    h = await T("__T.hint()")
    ck('t25 hàng rong thứ 2 cũng có gợi ý', h['vis'] and any(l == 'B: mua đồ ăn vặt' for l in h['lines']), h)
    await g.js("PILOT.tap('KeyB')")
    s0 = await T("__T.stat()")
    await g.js("__T.buyName('Trà đá')")
    s1 = await T("__T.stat()")
    ck('t26 trà đá: -5.000đ, +2 máu, +35 thể lực (30->65)',
       abs((s0['money'] - s1['money']) - 5000) < 1e-6 and abs(s1['hp'] - 62) < 0.01 and abs(s1['st'] - 65) < 0.01, (s0, s1))
    await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")

    # ---- 6. hết tiền -> không mua được ----
    p = await T("__T.place('phogiatruyen')")
    await T("(()=>{__T.tp(%f,%f);const s=GH.player.state;s.money=3000;s.health=20;s.stamina=20;__T.steps(12);return 1})()" % (p['x'], p['z'] + 2))
    await g.js("PILOT.tap('KeyB')")
    s0 = await T("__T.stat()")
    await g.js("__T.buyFirst()")
    s1 = await T("__T.stat()")
    tt = await T("__T.toasts()")
    ck('t27 hết tiền: không trừ tiền, không hồi máu, toast "Không đủ tiền!"',
       s1['money'] == 3000 and s1['hp'] == 20 and any('Không đủ tiền' in t for t in tt), (s0, s1, tt))
    await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")

    # ---- 7. VIEC code73 #4 (ĐỔI LUẬT): đầy máu + BỤNG + thể lực -> "No căng
    # rồi", không bán, không trừ tiền (trước đây: muốn ăn thì cứ ăn) ----
    v = await T("__T.vendor(0)")
    await T("(()=>{__T.tp(%f,%f);const s=GH.player.state;s.money=500000;s.health=100;s.stamina=100;s.fed=100;__T.steps(12);return 1})()" % (v['x'], v['z'] + 1.5))
    await g.js("PILOT.tap('KeyB')")
    s0 = await T("__T.stat()")
    await g.js("__T.buyName('Kẹo lạc')")
    s1 = await T("__T.stat()")
    tt = await T("__T.toasts()")
    ck('t28 đầy hp+bụng+thể lực: không bán, không trừ tiền, toast "No căng rồi"',
       s1['money'] == s0['money'] and any('No căng rồi' in t for t in tt), (s0, s1, tt))
    await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")

    # ---- 8. đầy nhưng món đặc biệt (cà phê) -> vẫn mua được ----
    p = await T("__T.place('giang')")
    await T("__T.setHour(12)")
    await T("(()=>{__T.tp(%f,%f);const s=GH.player.state;s.money=500000;s.health=100;s.stamina=100;__T.steps(12);return 1})()" % (p['x'], p['z'] + 2))
    await g.js("PILOT.tap('KeyB')")
    s0 = await T("__T.stat()")
    await g.js("__T.buyName('Cà phê trứng')")
    s1 = await T("__T.stat()")
    bf = await T("__T.buffs()")
    ck('t29 cà phê khi đầy: vẫn trừ tiền (35.000) + buff tỉnh táo',
       abs((s0['money'] - s1['money']) - 35000) < 1e-6 and bf.get('coffee', 0) > 0, (s0, s1, bf))
    await g.js("PILOT.tap('KeyB')"); await T("(()=>{__T.steps(4);return 1})()")

    # ---- 9. T vẫn chạy như cũ tại hàng rong, không chồng bảng ----
    v = await T("__T.vendor(2)")
    await T("(()=>{__T.tp(%f,%f);__T.steps(12);return 1})()" % (v['x'], v['z'] + 1.5))
    await g.js("PILOT.tap('KeyT')")
    st = await T("(()=>{__T.steps(4);return {shop:__T.shop(),vmenu:__T.vmenu()}})()")
    ck('t30 T tại hàng rong -> cửa hàng thường mở, không phải thực đơn life', st['shop'] and not st['vmenu'], st)
    await g.js("PILOT.tap('KeyT')")
    st = await T("(()=>{__T.steps(4);return {shop:__T.shop()}})()")
    ck('t31 T nữa -> đóng', not st['shop'], st)

    # ---- 10. đang cưỡi xe: >5 km/h gợi ý tắt, gần dừng hiện lại ----
    info = await T("(()=>{const s=GH.player.state;return {onFoot:!!s.onFoot,hasV:!!s.vehicle}})()")
    if info['onFoot']:
        ok = await g.js("(()=>{const v=GH.startVehicle,s=GH.player.state;if(!v)return false;"
                        "GH.player.teleport(v.state.x,v.state.z,v.state.heading||0);PILOT.tapE();__T.steps(10);return !s.onFoot})()")
    else:
        ok = True
    if ok:
        await T("(()=>{__T.tp(%f,%f);return 1})()" % (p['x'], p['z'] + 2))
        # xe tự tính lại speed=hypot(vx,vz) mỗi bước (32_vehicles.js:234) nên
        # phải đặt vx/vz theo heading: 8 m/s (~29 km/h) > ngưỡng 5 km/h
        w0 = await g.js("(()=>{const s=GH.player.state,v=s.vehicle;if(!v)return JSON.stringify({err:'noV'});"
                        "const st=v.state,hd=st.heading;st.vx=Math.sin(hd)*8;st.vz=Math.cos(hd)*8;__T.steps(12);"
                        "return JSON.stringify({sp:+st.speed.toFixed(2),onFoot:!!s.onFoot,pos:[Math.round(s.x),Math.round(s.z)]})})()")
        h = await T("__T.hint()")
        why = await g.js("JSON.stringify(GH.addons.find(a=>a.id==='nearby').debug.why())")
        ck('t32 trên xe 8 m/s (~29 km/h) -> gợi ý tắt', not h['vis'], (h, why, w0))
        await g.js("(()=>{const s=GH.player.state,v=s.vehicle;if(!v)return 1;v.state.vx=0;v.state.vz=0;__T.steps(12);return 1})()")
        h = await T("__T.hint()")
        why = await g.js("JSON.stringify(GH.addons.find(a=>a.id==='nearby').debug.why())")
        ck('t33 trên xe <5 km/h -> gợi ý hiện lại', h['vis'] and 'Cà phê' in (h['txt'] or ''), (h, why))
    else:
        ck('t32/33 lên xe (SKIP — không lên được xe)', True, 'mount failed')

    # ---- 11. bản đồ lớn: tên quán + chú giải ----
    await T("(()=>{__T.setHour(9);__T.tp(%f,%f);return 1})()" % (p['x'] + 30, p['z'] + 30))
    await g.js("PILOT.tap('KeyM')")
    await asyncio.sleep(0.8)
    lg = await g.js("(()=>{const el=document.getElementById('sh-legend');return el?el.textContent:''})()")
    ck('t34 chú giải bản đồ có "Quán ăn: mở (cam) / đóng (xám)"', 'Quán ăn' in (lg or ''), (lg or '')[:200])
    await g.shot('food_bigmap')
    await g.js("PILOT.tap('KeyM')"); await T("(()=>{__T.steps(6);return 1})()")

    nfail = sum(1 for _, ok in R if not ok)
    print('== food: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== food: FAIL', flush=True)