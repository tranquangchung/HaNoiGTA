# VIEC code16: mượn xe ven đường phải là XE KHÁC — bình xăng riêng (25–60%),
# lốp lành; xe của mình đứng nguyên chỗ cũ, vẫn hết xăng + dính đinh như cũ.
#   T1  own xe hết xăng + lốp bết ->borrow-> đang đi XE KHÁC, xăng 25–60%,
#       không bết lốp, own không nhích (số liệu in ra trước khi kết luận)
#   T2  chạy 100 m trên xe mượn -> xuống xe: xăng xe mượn còn nguyên vẹn > 0,
#       lốp bết của own được trả về (isFlat true khi đi bộ cạnh xe mượn)
#   T3  về cạnh own, bấm E -> lên lại XE MÌNH: vẫn hết xăng, vẫn bết lốp
#   T4  mượn lại đúng chỗ cũ -> lượng xăng = xăng còn lại lần trước (không đầy lại)
#   T5  reload trang -> về với xe MÌNH, xăng = mức đã lưu (hanoi36_fuel)
#   T6  đổ xăng cho xe mượn vẫn trừ tiền như thường (Petrolimex, phím B)
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/borrow_fuel_test.py
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # patched, snap

R = []
T0 = time.time()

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

async def toasts(g):
    # toasts land via MutationObserver + setTimeout(0): read in a later call
    await asyncio.sleep(.2)
    return await g.js("__chu.splice(0).join(' | ')")

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};"
       "window.__chu=[];new MutationObserver(L=>{for(const m of L)for(const e of m.addedNodes)"
       "if(e.classList&&e.classList.contains('sh-toast'))setTimeout(()=>__chu.push(e.innerText.split('\\n')[0]),0)"
       "}).observe(document.body,{childList:true,subtree:true})")
GETF = ("window.__F=(GH.addons||[]).find(a=>a&&a.id==='fuel'&&a.addDebt);"
        "window.__N=GH.nails||null;"   # test bridge: .flat getter + .debug.flat()
        "!!(window.__F&&window.__N)")
EKEY = ("PILOT.hold('KeyE',1);for(let i=0;i<6;i++)__step(1/60);"
        "PILOT.hold('KeyE',0);for(let i=0;i<30;i++)__step(1/60);")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    ok = await g.js(GETF)
    ck('T0 fuel+nails addon tìm thấy', ok is True, ok)

    # ---- T1: own hết xăng + lốp bết, mượn xe ven đường ----
    r = await J(g, """(()=>{const s=GH.player.state,own=GH.startVehicle,F=window.__F,N=window.__N;
      %s                                   %s// xuống khỏi own ở chỗ spawn
      F.setFuel(own,0);N.debug.flat(true);N.debug.clear();
      window.__own=own;window.__ox=own.state.x;window.__oz=own.state.z;
      const before={onFoot:s.onFoot,xang:Math.round(F.fuelOf(own)*100)/100,bing:N.flat};
      // tìm xe máy đỗ ven đường (dressing prop), dịch tới đứng cạnh nó
      const dr=GH.addons.find(a=>a.id==='dressing');let hit=null;
      for(let r=0;r<40&&!hit;r+=1.5)for(let k=0;k<16&&!hit;k++){
        const X=566+Math.cos(k*.3927)*r,Z=-300+Math.sin(k*.3927)*r;
        if(Math.hypot(X-s.x,Z-s.z)>32&&(dr.nearScooter(X,Z,1.6)||GH.crowd.nearScooter(X,Z,1.6)))hit=[X,Z]}
      if(!hit)return JSON.stringify({loi:'khong tim thay xe do ven duong'});
      window.__prop=hit;s.x=hit[0];s.z=hit[1];
      for(let i=0;i<20;i++)__step(1/60);
      %s
      const v=s.vehicle;window.__b=v;window.__ph=s.heading;
      const after=v?{khac:!!window.__own&&v!==window.__own,
        xangPct:Math.round(F.fuelOf(v)/F.tankOf(v)*100),bing:N.flat,
        ownNhich:Math.round(Math.hypot(window.__own.state.x-window.__ox,window.__own.state.z-window.__oz)*10)/10,
        ownXang:Math.round(F.fuelOf(window.__own)*100)/100}:null;
      return JSON.stringify({truoc:before,sau:{after}});})()"""
      % (EKEY, '', EKEY), 'T1')
    chu1 = await toasts(g)
    print('SO_LIEU T1 (truoc/sau khi E borrow):', r, '| toast:', chu1, flush=True)
    t = {'toast': chu1}
    a = ((r or {}).get('sau') or {}).get('after') or {}
    ck('T1a borrow là XE KHÁC (không phải teleport xe mình)', a.get('khac') is True, a)
    ck('T1b xăng xe mượn 25–60%', isinstance(a.get('xangPct'), int) and 25 <= a['xangPct'] <= 60, a)
    ck('T1c lốp xe mượn lành (isFlat false)', a.get('bing') is False, a)
    ck('T1d xe mình đứng nguyên chỗ (nhích 0 m)', a.get('ownNhich') == 0, a)
    ck('T1e xe mình vẫn hết xăng', a.get('ownXang') == 0, a)
    ck('T1f toast có "Xăng còn NN%%"', 'Xăng còn' in str(t.get('toast')) and '%' in str(t.get('toast')), t.get('toast'))

    # ---- T2: chạy 100 m rồi xuống xe ----
    r = await J(g, """(()=>{const s=GH.player.state,v=window.__b,F=window.__F,N=window.__N;
      if(!v)return JSON.stringify({loi:'khong co xe muon'});
      const x0=v.state.x,z0=v.state.z;let best=0,stuck=0;
      PILOT.hold('ArrowUp',1);
      for(let i=0;i<3600;i++){__step(1/60);
        const d=Math.hypot(v.state.x-x0,v.state.z-z0);if(d>best)best=d;
        if(best>=105)break;
        if(Math.abs(v.state.speed)<0.4)stuck++;else stuck=0;
        if(stuck>60){PILOT.hold('ArrowUp',0);PILOT.hold('ArrowDown',1);
          PILOT.hold(Math.random()<0.5?'ArrowLeft':'ArrowRight',1);
          for(let j=0;j<90&&best<105;j++){__step(1/60);
            const d2=Math.hypot(v.state.x-x0,v.state.z-z0);if(d2>best)best=d2}
          PILOT.hold('ArrowDown',0);PILOT.hold('ArrowLeft',0);PILOT.hold('ArrowRight',0);
          v.state.heading+=(Math.random()*2-1)*2.2;PILOT.hold('ArrowUp',1);stuck=0}}
      PILOT.hold('ArrowUp',0);for(let i=0;i<30;i++)__step(1/60);
      window.__left=F.fuelOf(v);
      %s                                  %s// xuống xe
      return JSON.stringify({chay:Math.round(best),xangCon:Math.round(window.__left*100)/100,
        bingSauXuong:N.flat,ownXang:Math.round(F.fuelOf(window.__own)*100)/100});})()"""
      % (EKEY, ''), 'T2')
    print('SO_LIEU T2 (chạy 100 m, xuống xe):', r, flush=True)
    ck('T2a chạy được >= 100 m', (r or {}).get('chay', 0) >= 100, r)
    ck('T2b xăng xe mượn còn > 0 sau 100 m', (r or {}).get('xangCon', 0) > 0, r)
    ck('T2c xuống xe: lốp bết own trả về (isFlat true)', (r or {}).get('bingSauXuong') is True, r)
    ck('T2d xe mình vẫn hết xăng', (r or {}).get('ownXang') == 0, r)

    # ---- T3: về cạnh xe mình, E -> lên lại xe mình, nguyên trạng ----
    r = await J(g, """(()=>{const s=GH.player.state,own=window.__own,F=window.__F,N=window.__N;
      GH.player.teleport(own.state.x+1.5,own.state.z,0);for(let i=0;i<30;i++)__step(1/60);
      %s
      return JSON.stringify({lenOwn:s.vehicle===own,xang:Math.round(F.fuelOf(own)*100)/100,
        bing:N.flat,nhich:Math.round(Math.hypot(own.state.x-window.__ox,own.state.z-window.__oz)*10)/10});})()"""
      % EKEY, 'T3')
    print('SO_LIEU T3 (lên lại xe mình):', r, flush=True)
    ck('T3a lên lại đúng XE MÌNH', (r or {}).get('lenOwn') is True, r)
    ck('T3b vẫn hết xăng (0 L)', (r or {}).get('xang') == 0, r)
    ck('T3c vẫn dính đinh (isFlat true)', (r or {}).get('bing') is True, r)

    # ---- T4: mượn lại đúng chỗ cũ -> xăng = lượng còn lại, không đầy lại ----
    r = await J(g, """(()=>{const s=GH.player.state,F=window.__F,v=window.__b;
      %s                                   %s// xuống xe mình tại chỗ đỗ
      const p=window.__prop;
      GH.player.teleport(p[0],p[1],window.__ph);for(let i=0;i<20;i++)__step(1/60);
      %s
      const v2=s.vehicle;
      return JSON.stringify({xangCu:Math.round(window.__left*100)/100,
        xangMoi:v2?Math.round(F.fuelOf(v2)*100)/100:null,cungXe:v2===v});})()""" % (EKEY, '', EKEY), 'T4')
    chu4 = await toasts(g)
    print('SO_LIEU T4 (mượn lại chỗ cũ):', r, '| toast:', chu4, flush=True)
    r4 = r or {}
    ck('T4a mượn lại vẫn ra xe (không khoá cổ)', r4.get('xangMoi') is not None, r4)
    ck('T4b xăng giữ đúng lượng cũ (không đầy lại)', r4.get('xangMoi') == r4.get('xangCu'), r4)
    ck('T4c toast báo % xăng khi mượn lại', 'Xăng còn' in str(chu4), chu4)

    # ---- T5: reload -> về với xe MÌNH, xăng = mức đã lưu ----
    await g.js("window.__F.setFuel(window.__own,0);window.__F.save();1")
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();1")
    r = await J(g, """(()=>{const F=(GH.addons||[]).find(a=>a&&a.id==='fuel'&&a.addDebt);
      const own=GH.startVehicle,s=GH.player.state;
      return JSON.stringify({xang:Math.round(F.fuelOf(own)*100)/100,
        lenOwn:s.vehicle===own,ls:localStorage.getItem('hanoi36_fuel')});})()""", 'T5')
    print('SO_LIEU T5 (reload):', r, flush=True)
    ck('T5a reload về với xe mình (startVehicle)', (r or {}).get('lenOwn') is True, r)
    ck('T5b xăng own = 0 như đã lưu', (r or {}).get('xang') == 0, r)
    ck('T5c save cũ không vỡ (có khóa own)', '"own"' in str((r or {}).get('ls')), r)

    # ---- T6: đổ xăng xe mượn vẫn trừ tiền (Petrolimex + phím B) ----
    await g.js(PRE)
    await g.js(GETF)
    r = await J(g, """(()=>{const s=GH.player.state,F=window.__F;
      const q=F.stations&&F.stations[0];
      if(!q)return JSON.stringify({loi:'khong tim thay tram'});
      const own=GH.startVehicle;s.money=200000;
      F.setFuel(own,0);
      %s                                   %s// xuống khỏi own tại chỗ spawn
      // mượn một chiếc ven đường (prop đã biết từ T1, hoặc quét quanh mình)
      let hit=window.__prop||null;
      if(!hit){const dr=GH.addons.find(a=>a.id==='dressing');
        for(let r=0;r<40&&!hit;r+=1.5)for(let k=0;k<16&&!hit;k++){
          const X=566+Math.cos(k*.3927)*r,Z=-300+Math.sin(k*.3927)*r;
          if(Math.hypot(X-s.x,Z-s.z)>32&&(dr.nearScooter(X,Z,1.6)||GH.crowd.nearScooter(X,Z,1.6)))hit=[X,Z]}}
      if(!hit)return JSON.stringify({loi:'khong tim thay xe do'});
      s.x=hit[0];s.z=hit[1];for(let i=0;i<20;i++)__step(1/60);
      %s
      const v=s.vehicle;
      if(!v)return JSON.stringify({loi:'khong muon duoc xe'});
      // kéo người + xe mượn tới cạnh vòi xăng tram số 0
      GH.player.teleport(q.x,q.z+3,0);for(let i=0;i<40;i++)__step(1/60);
      const t0=F.fuelOf(v),m0=s.money;
      PILOT.tap('KeyB');for(let i=0;i<60*10;i++)__step(1/60);
      return JSON.stringify({xangTruoc:Math.round(t0*100)/100,xangSau:Math.round(F.fuelOf(v)*100)/100,
        tienTruoc:m0,tienSau:s.money});})()""" % (EKEY, '', EKEY), 'T6')
    print('SO_LIEU T6 (đổ xăng xe mượn):', r, flush=True)
    r6 = r or {}
    ck('T6a xăng xe mượn tăng khi đổ', isinstance(r6.get('xangSau'), (int, float))
       and r6['xangSau'] > r6.get('xangTruoc', 0), r6)
    ck('T6b tiền bị trừ (tính tiền như thường)', r6.get('tienSau', 0) < r6.get('tienTruoc', 0), r6)

    await snap(g, 'borrow_fuel_end')
    n_ok = sum(1 for _, o in R if o)
    print('KET_QUA %d/%d PASS' % (n_ok, len(R)), flush=True)
    for n, o in R:
        if not o: print('  FAIL:', n)