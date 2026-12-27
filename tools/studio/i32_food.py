# code32 item 6: eatery hours on sign/map; nearby "An uong" row routes only to OPEN eateries
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await asyncio.sleep(2.5)   # intro/card overlays hide via setTimeout (~0.7s + boot jank)
    r=await g.js("""(()=>{
      const out={};
      const life=GH.addons.find(a=>a.id==='life');
      const nb=GH.nearby;
      const toasts=[];
      const ht=GH.hud.toast; GH.hud.toast=function(v,e,c){toasts.push(String(v));return ht.call(GH.hud,v,e,c)};
      // overlays are already hidden by the setTimeouts that fired during the sleep
      // cloud of all service points -> find an empty spot far from every service
      const pts=[];
      for(const p of life.debug.places)pts.push([p.x,p.z]);
      const fuel=GH.addons.find(a=>a.id==='fuel'); if(fuel&&fuel.stations)for(const s of fuel.stations)pts.push([s.x,s.z]);
      const nails=GH.addons.find(a=>a.id==='nails'); if(nails&&nails.stalls)for(const s of nails.stalls)pts.push([s.x,s.z]);
      const trade=GH.addons.find(a=>a.id==='trade'); if(trade&&trade.shops)for(const s of trade.shops)pts.push([s.px,s.pz]);
      let bx=0,bz=0,bd=-1;
      for(let x=-700;x<=700;x+=50)for(let z=-700;z<=700;z+=50){let m=1e9;for(const q of pts){const d=Math.hypot(q[0]-x,q[1]-z);if(d<m)m=d}if(m>bd){bd=m;bx=x;bz=z}}
      out.spot={x:bx,z:bz,d:Math.round(bd)};
      // ---- case 1: 03:00, every eatery closed -> hours on data, route skips closed ones
      life.debug.setHour(3);
      const pl3=life.debug.places;
      out.nPlaces=pl3.length;
      // VIEC code70: data gốc có Phở đêm (phodem) mở 18:00–04:00 — 03:00 chỉ
      // quán đêm còn mở; đòi "tất cả đóng lúc 03:00" là kỳ vọng lỗi thời của test
      const covers3=(p)=>(p.hours||[]).some(h=>h[0]<=h[1]?(h[0]<=3&&3<h[1]):(h[0]>3||h[1]<=3));
      out.allClosed3=pl3.filter(p=>!covers3(p)).every(p=>p.open===false);
      out.openNight3=pl3.filter(p=>p.open===true).map(p=>p.vi);
      out.hoursData=pl3.every(p=>Array.isArray(p.hours)&&p.hours.length>0);
      const names3=pl3.map(p=>p.vi);
      GH.player.teleport(bx,bz,0);
      out.beforeB=(()=>{const o={};for(const id of ['st-intro','st-card','st-dlg','st-prompt','mm-root','hp-ov','sh-shop','sh-bust','sh-bigmap']){const n=document.getElementById(id);if(n)o[id]=getComputedStyle(n).display}o.shop=!!(GH.hud.shopIsOpen&&GH.hud.shopIsOpen());o.mm=!!(GH.mmenu&&GH.mmenu.isOpen);o.phase=GH.story.debug.info().phase;return o})();
      PILOT.tap('KeyB'); window.__step(1/60);
      const pk=nb.debug.pick();
      out.pk1=pk&&pk.mode;
      out.row3=pk&&pk.rows[2]&&pk.rows[2].vi;
      out.t1=toasts.slice();
      PILOT.tap('Digit3'); window.__step(1/60);
      const r1=nb.debug.route();
      out.route1=r1?{label:r1.label}:null;
      out.route1notClosed=r1?names3.indexOf(r1.label)<0:true;
      out.t1none=toasts.filter(t=>t.indexOf('chăng có')>=0).length===0;
      // ---- case 2: 12:00, some open -> route lands on an OPEN eatery (or a vendor)
      if(GH.hud.toggleBigMap)GH.hud.toggleBigMap(false);
      nb.debug.clearRoute();
      toasts.length=0;
      life.debug.setHour(12);
      const pl12=life.debug.places;
      out.openCount12=pl12.filter(p=>p.open).length;
      GH.player.teleport(bx,bz,0);
      PILOT.tap('KeyB'); window.__step(1/60);
      PILOT.tap('Digit3'); window.__step(1/60);
      const r2=nb.debug.route();
      const openNames=pl12.filter(p=>p.open).map(p=>p.vi);
      const closedNames=pl12.filter(p=>!p.open).map(p=>p.vi);
      out.route2=r2?{label:r2.label}:null;
      out.route2ok=r2?(r2.label==='hàng ăn vặt'||openNames.indexOf(r2.label)>=0):false;
      out.route2notClosed=r2?closedNames.indexOf(r2.label)<0:true;
      GH.hud.toast=ht;
      return JSON.stringify(out);
    })()""")
    print('FOOD', r)
    try:
        import json as J
        d=J.loads(r) if r and not str(r).startswith('JSERR') else {}
        ck=lambda name,ok: print(('OK  ' if ok else 'FAIL')+' '+name)
        ck(' eateries carry opening hours', d.get('nPlaces',0)>5 and d.get('hoursData') is True)
        ck('03:00 chỉ quán đêm còn mở (phở đêm), rest closed',
           d.get('allClosed3') is True and d.get('openCount12',0)>0)
        ck('B panel opens with an uong row', d.get('pk1')=='near' and d.get('row3')=='Ăn uống')
        ck('03:00 route never to a closed eatery', d.get('route1') is not None and d.get('route1notClosed') is True)
        ck('silent: no "nothing around" toast when a vendor exists', d.get('t1none') is True)
        ck('12:00 route to an OPEN eatery or vendor', d.get('route2ok') is True and d.get('route2notClosed') is True)
    except Exception as e: print('PARSE FAIL', e, r)
    # sign + big map screenshots (hours text drawn on both)
    await g.js("""(()=>{
      const life=GH.addons.find(a=>a.id==='life');
      life.debug.setHour(12);
      const p=life.debug.places.find(p=>p.open&&p.hours.length);
      if(p)GH.player.teleport(p.x+6,p.z+6,0);
      window.__render();
    })()""")
    await g.shot('i32_food_sign')
    await g.js("GH.hud.toggleBigMap&&GH.hud.toggleBigMap(true);window.__render()")
    await g.shot('i32_food_map')
    await g.js("GH.hud.toggleBigMap&&GH.hud.toggleBigMap(false)")