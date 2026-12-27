# VIEC code73 #4 + #5b: ăn ở (-264,-65) quanh Phở Gia Truyền — máu 40, thể lực 20,
# bụng 20, ví 500.000. Ăn bằng phím thật (B rồi số / chuột / Enter) TỪNG món của
# MỌI người bán quanh đó. Ghi máu, bụng, thể lực, stMax, ví + thanh HUD (#sh-hval,
# #sh-hfill) ngay trước, ngay sau, sau 1s / 5s / 20s frame() thật; chụp ảnh sau
# từng món khi bảng còn mở. Kiểm: tiền trừ đúng, máu/tăng ngay, stMax nhảy theo
# bụng NGAY khi ăn, toast ghi số thực +N máu, đầy thì "No căng rồi" không trừ tiền.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/code73_food.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    tp(x,z){GH.player.teleport(x,z,GH.player.state.heading||0);this.steps(6)},
    menu(){return GH.addons.find(a=>a.id==='life').debug.menuOpen},
    vmenu(){return GH.addons.find(a=>a.id==='life').debug.menuVendorOpen},
    buffs(){return GH.addons.find(a=>a.id==='life').debug.buffs},
    setHour(x){GH.addons.find(a=>a.id==='life').debug.setHour(x)},
    buyName(nm){for(const b of document.querySelectorAll('#sh-shop button')){const r=b.parentElement;
      if(r&&r.textContent.indexOf(nm)>=0){b.click();return true}}return false},
    rows(){const out=[];for(const b of document.querySelectorAll('#sh-shop button')){const r=b.parentElement;
      const n=r.querySelector('b');out.push({name:n?n.textContent:'?',price:b.textContent})}return out},
    // bảng món: đếm số dòng bằng chính số nút trong danh sách
    setup(){const s=GH.player.state;s.money=500000;s.health=40;s.fed=20;s.stamina=20;s.staminaLock=false;this.steps(30)},
  };
  return 'ok';})()"""

# snapshot: nội bộ + thanh HUD trên màn hình
V = ("(()=>{const s=GH.player.state;const g=id=>document.getElementById(id);const r=x=>Math.round(x*10)/10;"
     "return {hp:r(s.health),fed:r(s.fed||0),st:r(s.stamina||0),stMax:r(s.stMax||0),money:s.money,dead:!!s.dead,"
     "hpv:g('sh-hval')?g('sh-hval').textContent:null,hpw:g('sh-hfill')?g('sh-hfill').style.width:null,"
     "stv:g('sh-sval')?g('sh-sval').textContent:null,"
     "hungry:g('sh-sthungry')?getComputedStyle(g('sh-sthungry')).display!=='none':null}})()")

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

def vnd(s):
    d = ''.join(ch for ch in str(s) if ch.isdigit())
    return int(d) if d else 0

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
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

    # hoàn tất ch1m1 để tắt "sàn bụng 40" của người mới (life.js newbie floor) —
    # không thì không thể đặt bụng = 20 như VIEC yêu cầu
    await T("(()=>{try{GH.story.debug.complete('ch1m1')}catch(e){}return 1})()")
    #complete() mở hộp thoại/chapter card — bấm Enter đến khi màn hình sạch,
    #nếu còn overlay thì hunger() đứng yên (menusOpen) và B không mở được bảng
    busy = None
    for _ in range(30):
        busy = await js(g, "(()=>{const ids=['st-intro','st-card','st-dlg','st-prompt','st-cue','hp-ov','tp-tip'];"
                           "const vis=ids.filter(id=>{const n=document.getElementById(id);"
                           "return n&&getComputedStyle(n).display!=='none'});"
                           "if(vis.length)PILOT.tap('Enter');"
                           "const t=GH.addons.find(a=>a.id==='tips');const d=t.debug;"
                           "if(d.cur)t.key({code:d.cur.codes[0],repeat:false});"
                           "for(let i=0;i<30;i++)__step(1/60);"
                           "return JSON.stringify({vis:vis,phase:GH.story.debug.info().phase})})()")
        await asyncio.sleep(0.12)
        if busy and not busy['vis']: break
    print('SETTLE2', busy, flush=True)

    await T("__T.setHour(9)")
    near = await T("(()=>{const L=GH.addons.find(a=>a.id==='life').debug;const out=[];"
                   "for(const p of L.places){const d=Math.hypot(p.x+264,p.z+65);if(d<=7)"
                   "out.push({kind:'place',id:p.id,vi:p.vi,x:p.x,z:p.z,open:p.open,d:Math.round(d*10)/10})}"
                   "let nv=null;try{nv=L.vendorsNear(7)}catch(e){}"
                   "if(nv)out.push({kind:'vendor',vi:nv.vi||nv.name||'?',x:nv.x,z:nv.z,"
                   "d:Math.round(Math.hypot(nv.x+264,nv.z+65)*10)/10});"
                   "return out})()")
    print('QUANH (-264,-65):', json.dumps(near, ensure_ascii=False), flush=True)
    ck('t0 có người bán quanh (-264,-65)', len(near) > 0, near)

    await T("(()=>{__T.tp(-264,-65);__T.setup();return 1})()")
    for _ in range(4):
        v = await js(g, "(()=>{const n=document.getElementById('st-dlg');"
                        "const vis=!!n&&getComputedStyle(n).display!=='none';if(vis)PILOT.tap('Escape');"
                        "return JSON.stringify({v:vis?1:0})})()")
        await asyncio.sleep(0.1)
        if not v['v']: break
    await asyncio.sleep(0.3)                                # chờ HUD tick thật
    s00 = await T(V)
    print('BAN DAU', s00, flush=True)
    ck('t1 đặt trạng thái: máu 40, bụng 20, thể lực 20, ví 500.000',
       s00['hp'] == 40 and s00['fed'] == 20 and abs(s00['st'] - 20) < 3 and s00['money'] == 500000, s00)
    try: hpw0 = float(str(s00['hpw']).rstrip('%'))
    except (TypeError, ValueError): hpw0 = -1
    ck('t2 stMax=25 khi bụng 20 + HUD vẽ đúng (hpv=40, hpw~40%)',
       abs(s00['stMax'] - 25) < 0.6 and s00['hpv'] == '40' and abs(hpw0 - 40) < 0.6, s00)
    await g.shot('c73_0_start')

    for i, sh in enumerate(near):
        tag = '%d_%s' % (i, sh.get('id') or sh.get('vi') or 'v')
        if sh['kind'] == 'place':
            await T("(()=>{__T.tp(%f,%f);__T.steps(6);return 1})()" % (sh['x'], sh['z'] + 2))
        else:
            await T("(()=>{__T.tp(%f,%f);__T.steps(6);return 1})()" % (sh['x'], sh['z'] + 1.5))
        # thoại nhiệm vụ có thể bật lên giữa chừng (giver) — Esc bỏ qua để ảnh sạch
        for _ in range(4):
            v = await js(g, "(()=>{const n=document.getElementById('st-dlg');"
                            "const vis=!!n&&getComputedStyle(n).display!=='none';if(vis)PILOT.tap('Escape');"
                            "return JSON.stringify({v:vis?1:0})})()")
            await asyncio.sleep(0.1)
            if not v['v']: break
        await g.js("PILOT.tap('KeyB');(()=>{__T.steps(4);return 1})()")
        mo = await T("(()=>({m:__T.menu(),v:__T.vmenu()}))()")
        if not (mo['m'] or mo['v']):
            ck('t3[%s] bấm B mở được bảng món' % tag, False, mo)
            continue
        rows = await T("__T.rows()")
        print('== [%s] %s, %d món' % (tag, sh.get('vi'), len(rows)), flush=True)
        await g.shot('c73_menu_' + tag)
        for j, row in enumerate(rows):
            n = j + 1
            a = await T(V)
            await g.js("PILOT.tap('Digit%d');(()=>{__T.steps(2);return 1})()" % n)
            await asyncio.sleep(0.25)                      # HUD tick bằng setTimeout thật
            b = await T(V)
            tt = await T("__T.toasts()")
            await g.shot('c73_item_%s_%d' % (tag, n))
            # 1s / 5s / 20s frame() thật (bảng vẫn mở — đúng tình trạng bug cũ)
            await g.js("(()=>{__T.steps(58);return 1})()"); await asyncio.sleep(0.05)
            c = await T(V)
            await g.js("(()=>{__T.steps(240);return 1})()")
            d5 = await T(V)
            await g.js("(()=>{__T.steps(900);return 1})()")
            d20 = await T(V)
            paid = a['money'] - b['money']
            cost = vnd(row['price'])
            full = (a['hp'] >= 99.5 and a['fed'] >= 99.5 and a['st'] >= min(100, a['stMax']) - 0.5)
            ck('t4[%s món %d "%s"]' % (tag, n, row['name']) + ('' if paid else ' (đầy: không bán)'),
               (paid == 0 and any('No căng rồi' in t for t in tt)) if full
               else (paid == cost and b['hp'] > a['hp']), (a, b, tt, cost))
            if paid:
                gained = b['hp'] - a['hp']
                ck('t5[%s %d] toast ghi SỐ THỰC +%.0f máu (HUD hpv=%s)' % (tag, n, gained, b['hpv']),
                   any(('+%d máu' % round(gained)) in t for t in tt) and b['hpv'] == str(round(b['hp'])), (tt, b))
                want = 25 + 75 * max(0, min(1, (b['fed'] - 20) / 80))
                ck('t6[%s %d] stMax nhảy THEO BỤNG ngay sau ăn (%.1f≈%.1f), 20s sau vẫn vậy (%.1f)'
                   % (tag, n, b['stMax'], want, d20['stMax']),
                   abs(b['stMax'] - want) < 0.6 and abs(d20['stMax'] - want) < 1.5, (b, d20, want))
            try: hpw1 = float(str(b['hpw']).rstrip('%'))
            except (TypeError, ValueError): hpw1 = -1
            ck('t7[%s %d] thanh MÁU HUD cập nhật ngay khi bảng mở (hpw %s->%s, hpv %s->%s)'
               % (tag, n, a['hpw'], b['hpw'], a['hpv'], b['hpv']),
               (b['hpv'] == str(round(b['hp'])) and abs(hpw1 - b['hp']) < 0.6), (a, b))
            if j == 0:
                print('   timeline %s: trước %s | sau %s | 1s %s | 5s %s | 20s %s'
                      % (row['name'], a, b, c, d5, d20), flush=True)
        # Enter trong bảng: không mua gì, không vỡ (shopFoot chỉ quảng cáo số/chuột)
        m0 = await T("GH.player.state.money")
        await g.js("PILOT.tap('Enter');(()=>{__T.steps(4);return 1})()")
        m1 = await T("GH.player.state.money")
        ck('t8[%s] Enter không mua gì (tiền giữ nguyên)' % tag, m0 == m1, (m0, m1))
        await g.js("PILOT.tap('Escape');(()=>{__T.steps(4);return 1})()")
        mo2 = await T("(()=>({m:__T.menu(),v:__T.vmenu()}))()")
        ck('t9[%s] Esc đóng bảng' % tag, not mo2['m'] and not mo2['v'], mo2)

    # chuột: mở lại quán đầu tiên, click mua thật
    if near and near[0]['kind'] == 'place':
        sh = near[0]
        await T("(()=>{__T.tp(%f,%f);__T.steps(6);const s=GH.player.state;s.money=500000;s.health=40;s.fed=20;s.stamina=20;__T.steps(10);return 1})()" % (sh['x'], sh['z'] + 2))
        await g.js("PILOT.tap('KeyB');(()=>{__T.steps(4);return 1})()")
        rows = await T("__T.rows()")
        if rows:
            a = await T(V)
            await g.js("(()=>{return __T.buyName(%s)})()" % json.dumps(rows[0]['name']))
            await asyncio.sleep(0.25)
            b = await T(V)
            ck('t10 click chuột mua "%s": tiền trừ %d' % (rows[0]['name'], a['money'] - b['money']),
               a['money'] - b['money'] == vnd(rows[0]['price']) and b['hp'] > a['hp'], (a, b, rows[0]))
            await g.shot('c73_click')
        await g.js("PILOT.tap('Escape')")

    # luật "đầy": hp+bụng+thể lực đầy -> không bán, không trừ tiền, toast
    if near and near[0]['kind'] == 'place':
        await T("(()=>{const s=GH.player.state;s.health=100;s.fed=100;s.stamina=100;__T.steps(30);return 1})()")
        await g.js("PILOT.tap('KeyB');(()=>{__T.steps(4);return 1})()")
        rows = await T("__T.rows()")
        if rows:
            a = await T(V)
            await g.js("PILOT.tap('Digit1');(()=>{__T.steps(2);return 1})()")
            await asyncio.sleep(0.2)
            b = await T(V)
            tt = await T("__T.toasts()")
            ck('t11 đầy máu+bụng+thể lực: KHÔNG trừ tiền + toast "No căng rồi"',
               a['money'] == b['money'] and any('No căng rồi' in t for t in tt), (a, b, tt))
            await g.shot('c73_full')
        await g.js("PILOT.tap('Escape')")

    ok = sum(1 for _, c in R if c)
    print('KET QUA: %d/%d PASS' % (ok, len(R)), flush=True)