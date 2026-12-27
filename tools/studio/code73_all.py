# VIEC code73 #4: test MỌI món của MỌI quán trong game (debug.places: quán ăn +
# người bán vỉa hè life_street) + hàng T (main.js buyItem: cơm/nước/gậy/mũ).
# Mỗi món: bấm phím số thật, kiểm tiền trừ đúng giá, máu+bụng tăng, stMax nhảy
# theo bụng NGAY sau ăn, toast ghi số thực; đầy máu+bụng+thể lực -> không bán.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/code73_all.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__snap=function(){const s=GH.player.state;return {money:s.money,hp:+s.health.toFixed(2),
    fed:+(s.fed||0).toFixed(2),st:+(s.stamina||0).toFixed(2),stMax:+(s.stMax||0).toFixed(2)}};
  window.__shopTest=function(i){
    const L=GH.addons.find(a=>a.id==='life').debug;
    const p=L.places[i];
    if(!p)return {err:'no place '+i};
    let h=9; try{h=(p.hours&&p.hours[0])?p.hours[0][0]+1:9}catch(e){}
    L.setHour(h);
    // hộp thoại story (nếu bật lên) chặn menu: bấm Enter đến khi nó biến mất
    const clearDlg=()=>{for(let k=0;k<8;k++){const n=document.getElementById('st-dlg');
      if(n&&getComputedStyle(n).display!=='none'){PILOT.tap('Enter');for(let i=0;i<30;i++)__step(1/60)}else break}};
    const s=GH.player.state;s.money=99999999;s.health=25;s.fed=20;s.stamina=20;s.staminaLock=false;
    for(let k=0;k<10;k++)__step(1/60);
    // đứng ở vài điểm quanh quán và bấm B THẬT: chỗ đứng [0,2] của Phở Bát Đàn
    // nằm trong hình học quán -> nearby.js reachable() chối, B chỉ mở panel chọn;
    // người chơi thật sẽ đi vòng ra chỗ khác nên test cũng vậy (đổi điểm đứng,
    // không đổi luật). Escape trước mỗi lần: đóng panel/dlg còn sót của quán trước.
    const offs=[[0,2],[0,4.5],[4.5,0],[-4.5,0],[2,3.5],[0,-2.5],[-2.5,0],[2.5,-2.5],[-2.5,2.5],[0,-4.5],[4.5,4.5],[-4.5,-4.5]];
    let menu=false,vm=false,dist=999;
    for(const o of offs){
      if(menu||vm)break;
      GH.player.teleport(p.x+o[0],p.z+o[1],GH.player.state.heading||0);
      for(let k=0;k<10;k++)__step(1/60);
      dist=Math.hypot(GH.player.state.x-p.x,GH.player.state.z-p.z);
      if(GH.hud.shopIsOpen&&GH.hud.shopIsOpen()){PILOT.tap('Escape');for(let k=0;k<6;k++)__step(1/60)}
      clearDlg();
      PILOT.tap('KeyB');
      for(let k=0;k<6;k++)__step(1/60);
      menu=L.menuOpen;vm=L.menuVendorOpen;
    }
    if(!menu&&!vm){const ph=GH.addons.find(a=>a.id==='phone');const n2=document.getElementById('st-dlg');
      const px=GH.player.state.x,pz=GH.player.state.z;
      const near=L.places.filter(q=>Math.hypot(q.x-px,q.z-pz)<7).map(q=>({id:q.id,
        d:+Math.hypot(q.x-px,q.z-pz).toFixed(2),h:q.hours}));
      // gọi thẳng life.key(KeyB) để phân biệt: phím bị addon khác ăn, hay trạng thái chặn
      const lf=GH.addons.find(a=>a.id==='life');
      let direct=null;
      try{direct=lf.key({code:'KeyB',repeat:false});}catch(e){direct='EX:'+e.message}
      const so=!!(GH.hud.shopIsOpen&&GH.hud.shopIsOpen());
      const mm=!!(GH.mmenu&&GH.mmenu.isOpen);
      const ae=document.activeElement?document.activeElement.tagName:'?';
      for(let k=0;k<6;k++)__step(1/60);
      return {id:p.id,vi:p.vi,open:p.open,hours:p.hours,dist:+dist.toFixed(2),
        paused:!!GH.player.state.paused,phone:!!(ph&&(ph.isOpen||ph.sleeping)),
        phase:GH.addons.find(a=>a.id==='story')?GH.story.debug.info().phase:'?',
        dlg:!!(n2&&getComputedStyle(n2).display!=='none'),err:'menu not open',menu:menu,vm:vm,
        toasts:window.__toasts.slice(),near:near,direct:direct,shopIsOpen:so,mmenu:mm,active:ae,
        menuAfterDirect:L.menuOpen}}
    const rows=[];
    for(const b of document.querySelectorAll('#sh-shop button')){const r=b.parentElement;
      const n2=r.querySelector('b');rows.push({name:n2?n2.textContent:'?',price:b.textContent})}
    const out=[];
    for(let j=0;j<rows.length;j++){
      const a=window.__snap();
      PILOT.tap('Digit'+(j+1));
      for(let k=0;k<4;k++)__step(1/60);
      const b2=window.__snap();
      out.push({name:rows[j].name,price:rows[j].price,dM:a.money-b2.money,
        hp:[a.hp,b2.hp],fed:[a.fed,b2.fed],st:[a.st,b2.st],stMax:[a.stMax,b2.stMax],
        toast:window.__toasts.slice()});
      window.__toasts.length=0;
    }
    PILOT.tap('Escape');
    for(let k=0;k<6;k++)__step(1/60);
    return {id:p.id,vi:p.vi,open:p.open,hour:h,rows:out};
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

def vnd(s):
    d = ''.join(ch for ch in str(s) if ch.isdigit())
    return int(d) if d else 0

def ceil(fed):
    return 25 + 75 * max(0.0, min(1.0, (fed - 20) / 80))

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("PILOT.frames(2)")
    for _ in range(40):
        nd = await js(g, "(()=>{const t=GH.addons.find(a=>a.id==='tips');"
                         "(()=>{for(let i=0;i<240;i++)__step(1/60)})();"
                         "const ov=document.getElementById('hp-ov');"
                         "if(ov&&getComputedStyle(ov).display!=='none')PILOT.tap('Enter');"
                         "const d=t.debug;if(d.cur)t.key({code:d.cur.codes[0],repeat:false});"
                         "return JSON.stringify({n:Object.keys(d.done).length})})()")
        await asyncio.sleep(0.1)
        if nd and nd.get('n', 0) >= 4: break
    T = lambda e: js(g, "(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)
    n = await T("GH.addons.find(a=>a.id==='life').debug.places.length")
    print('SO QUAI (debug.places):', n, flush=True)

    npass = nfail = nfull = 0
    for i in range(n):
        r = await T("__shopTest(%d)" % i)
        if str(r.get('err', '')).startswith('no place'):
            print('het place o index', i, '(length', n, 'khac thuc)', flush=True)
            break
        if r.get('err'):
            nfail += 1
            print('FAIL [%d %s] %s' % (i, r.get('vi'), json.dumps(r, ensure_ascii=False)[:500]), flush=True)
            continue
        bad = []
        for row in r['rows']:
            a_hp, b_hp = row['hp']; a_fd, b_fd = row['fed']; a_st, _ = row['st']
            full = a_hp >= 99.5 and a_fd >= 99.5 and a_st >= min(100, row['stMax'][0]) - 0.5
            if full:
                nfull += 1
                if not (row['dM'] == 0 and any('No căng rồi' in t for t in row['toast'])):
                    bad.append(('full-rule', row))
                continue
            if row['dM'] != vnd(row['price']):
                bad.append(('price', row)); continue
            if not (b_hp > a_hp and b_fd > a_fd):
                bad.append(('gain', row)); continue
            want = ceil(b_fd)
            if abs(row['stMax'][1] - want) > 0.6:
                bad.append(('stMax', row)); continue
            # đồ uống có hiệu riêng (bia/cà phê: "Dzô!...", ngà ngà say) được exempt
            # theo VIEC; đồ ăn thường phải có "+N máu" ghi số thực
            nm = row['name'].lower()
            cool = any(k in nm for k in ('bia', 'cà phê', 'ca phe'))
            toast_ok = bool(row['toast']) and (any(('+%d máu' % round(b_hp - a_hp)) in t for t in row['toast'])
                                               or cool)
            if not toast_ok:
                bad.append(('toast', row)); continue
            npass += 1
        if bad:
            nfail += 1
            print('FAIL [%d %s] %s' % (i, r['vi'], json.dumps(bad, ensure_ascii=False)[:400]), flush=True)
        else:
            print('ok [%d %s] %d món' % (i, r['vi'], len(r['rows'])), flush=True)
    ck('mọi món mọi quán: %d món đạt, %d quán lỗi, %d lần "đầy" đúng luật' % (npass, nfail, nfull),
       nfail == 0 and npass > 20, (npass, nfail, nfull))

    # ---- hàng T (main.js buyItem): cơm/nước/gậy/mũ tạitraffic vendor ----
    v = await T("(()=>{const vs=GH.traffic.vendors||[];return vs.length?{x:vs[0].x,z:vs[0].z}:null})()")
    if not v:
        ck('tshop có traffic vendor', False, v)
    else:
        await T("(()=>{GH.player.teleport(%f,%f+1.5,0);for(let k=0;k<10;k++)__step(1/60);"
                "const s=GH.player.state;s.money=999999;s.health=25;s.fed=20;s.stamina=20;return 1})()" % (v['x'], v['z']))
        await g.js("PILOT.tap('KeyT');(()=>{for(let k=0;k<6;k++)__step(1/60);return 1})()")
        op = await T("GH.hud.shopIsOpen()")
        rows = await T("(()=>{const o=[];for(const b of document.querySelectorAll('#sh-shop button'))"
                       "{const r=b.parentElement;const n=r.querySelector('b');o.push({name:n?n.textContent:'?',price:b.textContent})}return o})()")
        ck('tshop T mở bảng hàng rong', op and len(rows) >= 2, (op, rows))
        await T("(()=>{const s=GH.player.state;s.money=999999;s.health=25;s.fed=20;s.stamina=20;"
                "s.staminaLock=false;for(let k=0;k<6;k++)__step(1/60);return 1})()")
        a = await T("__snap()")
        print('tshop truoc cơm', a, flush=True)
        await g.js("PILOT.tap('Digit1');(()=>{for(let k=0;k<4;k++)__step(1/60);return 1})()")
        b = await T("__snap()")
        ck('tshop cơm: -25.000, +40 máu VÀ +40 bụng (trước đây chỉ máu)',
           a['money'] - b['money'] == 25000 and abs(b['hp'] - a['hp'] - 40) < 0.5 and abs(b['fed'] - a['fed'] - 40) < 0.5, (a, b))
        ck('tshop stMax nhảy theo bụng NGAY khi bảng T còn mở (%.1f≈%.1f)' % (b['stMax'], ceil(b['fed'])),
           abs(b['stMax'] - ceil(b['fed'])) < 0.6, b)
        await g.js("PILOT.tap('Digit2');(()=>{for(let k=0;k<4;k++)__step(1/60);return 1})()")
        b2 = await T("__snap()")
        ck('tshop nước: -10.000, +12 máu (clamp 100) +12 bụng',
           b['money'] - b2['money'] == 10000 and abs(b2['hp'] - min(100, b['hp'] + 12)) < 0.5
           and abs(b2['fed'] - min(100, b['fed'] + 12)) < 0.5, (b, b2))
        await T("(()=>{const s=GH.player.state;s.health=100;s.fed=100;s.stamina=100;for(let k=0;k<20;k++)__step(1/60);return 1})()")
        a3 = await T("__snap()")
        await g.js("PILOT.tap('Digit1');(()=>{for(let k=0;k<4;k++)__step(1/60);return 1})()")
        b3 = await T("__snap()")
        tt = await T("window.__toasts.slice()")
        ck('tshop đầy: cơm không bán, không trừ tiền, toast "No căng rồi"',
           a3['money'] == b3['money'] and any('No căng rồi' in t for t in tt), (a3, b3, tt))
        await g.shot('c73_all_tshop')
        await g.js("PILOT.tap('Escape')")

    ok = sum(1 for _, c in R if c)
    print('KET QUA: %d/%d PASS' % (ok, len(R)), flush=True)