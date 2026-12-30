"""quan — cà phê đường tàu: mua món, ngồi chờ tàu thật, bấm P khi tàu lướt qua,
rời ghế, chạy xe máy giữa hai dãy nhà không bị quán nào chắn; ảnh ngày/đêm."""
import sys, os, base64, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP

P = os.environ.get('P') or os.environ.get('OUT', '.')
TAG = os.environ.get('TAG', 't')

def save(g_js_result, name):
    open(f'{P}/pho_tau_{name}_{TAG}.jpg', 'wb').write(base64.b64decode(str(g_js_result).split('base64,')[1].strip('"')))

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    # 1) bắt toast + ban ngày + quét lòng đường ray (x=560, z -700..-980)
    r = await g.js("""(()=>{
      const h=GH.hud, t=h.toast; window.__T=[]; h.toast=function(vi,en,c){window.__T.push(String(vi));return t.apply(this,arguments)};
      const L=GH.addons.find(a=>a.id==='life').debug; L.setHour(9);
      const A=GH.phoTau; if(!A) return 'NO-ADDON';
      try{GH.player.detachVehicle()}catch(e){}
      const st=A.debug.state();
      const bad=[], props={};
      for(let z=-700;z>=-980;z-=4){ if(L.blockedAt(560,z,0.7)){ bad.push(z);
        for(const c of GH.city.colliders.query(560,z,0.9)) props[c.prop]=(props[c.prop]||0)+1; } }
      return JSON.stringify({cafes:st.cafes, laneN:bad.length, laneBad:bad.slice(0,8), props});
    })()""")
    print('KQ setup', r, flush=True)
    try: info = json.loads(r)
    except Exception: info = {}
    Wz = next((c['z'] for c in info.get('cafes', []) if c['id'] == 'W'), -800)
    # 2) gọi món bằng UI thật: mở quán -> shopPick(1) cà phê trứng; thử mua khi hết tiền
    r = await g.js("""(()=>{
      const A=GH.phoTau, P=GH.player.state, h=GH.hud;
      const W=A.debug.state().cafes.find(c=>c.id==='W');
      P.money=150000; P.stamina=40; P.health=80;
      GH.player.teleport(557.4, W.z, Math.PI/2);
      const r1=A.debug.order(), open=h.shopIsOpen();
      const m0=P.money, s0=P.stamina;
      const picked=h.shopPick(1);
      const ok1={open, r1, picked, dMoney:P.money-m0, dSta:+(P.stamina-s0).toFixed(1), drink:A.debug.state().hasDrink};
      h.shopClose();
      P.money=1000; const m1=P.money, n0=window.__T.length;
      const r2=A.debug.buy('trada');
      const poor={r2, dMoney:P.money-m1, toast:window.__T.slice(n0).join('|').slice(0,120)};
      P.money=150000;
      return JSON.stringify({ok1, poor});
    })()""")
    print('KQ mua', r, flush=True)
    # 3) chặn ngồi khi đang nhiệm vụ (vá tạm story.isActive) + ngồi/đứng bằng phím V thật
    r = await g.js("""(()=>{
      const A=GH.phoTau, s=GH.story, old=s.isActive;
      s.isActive=()=>true; const why=A.debug.sitWhy(); s.isActive=old;
      const why2=A.debug.sitWhy();
      (()=>{const d=GH.phoTau;if(d.phase==='sitting'){PILOT.tap('KeyB')}else{GH.player.state.money=Math.max(GH.player.state.money,90000);PILOT.tap('KeyB');for(let i=0;i<6;i++)__step(1/60);PILOT.tap('Digit2');for(let i=0;i<6;i++)__step(1/60);if(GH.hud.shopIsOpen())GH.hud.shopClose()}})(); const ph1=A.phase;
      (()=>{const d=GH.phoTau;if(d.phase==='sitting'){PILOT.tap('KeyB')}else{GH.player.state.money=Math.max(GH.player.state.money,90000);PILOT.tap('KeyB');for(let i=0;i<6;i++)__step(1/60);PILOT.tap('Digit2');for(let i=0;i<6;i++)__step(1/60);if(GH.hud.shopIsOpen())GH.hud.shopClose()}})(); const ph2=A.phase;
      return JSON.stringify({why, why2, ph1, ph2});
    })()""")
    print('KQ chan-sit', r, flush=True)
    # 4) tàu THẬT: ngồi chờ -> bà chủ hét -> bấm P khi tàu lướt qua -> không chết
    r = await g.js("""(()=>{
      const A=GH.phoTau, D=A.debug, P=GH.player.state;
      (()=>{const d=GH.phoTau;if(d.phase==='sitting'){PILOT.tap('KeyB')}else{GH.player.state.money=Math.max(GH.player.state.money,90000);PILOT.tap('KeyB');for(let i=0;i<6;i++)__step(1/60);PILOT.tap('Digit2');for(let i=0;i<6;i++)__step(1/60);if(GH.hud.shopIsOpen())GH.hud.shopClose()}})();
      if(A.phase!=='sitting') return JSON.stringify({err:'sit-fail', ph:A.phase});
      const h0=P.health;
      let shout=null, shot=null, mind=1e9, dead=false;
      const n0=window.__T.length;
      for(let i=0;i<60*100;i++){
        __step(1/60);
        const s=GH.traffic.trainState();
        const c=D.state().cafes.find(q=>q.id==='W');
        if(!shout && c.shout && c.pull>0.4) shout={sim:+(i/60).toFixed(1), eta:+GH.traffic.trainNext('trainst').toFixed(1), pull:+c.pull.toFixed(2)};
        if(s.active && s.kind==='trainst'){
          const d=Math.hypot(s.x-P.x, s.z-P.z); if(d<mind) mind=d;
          if(!shot && Math.abs(s.z-P.z)<16){ PILOT.tap('KeyP');
            shot={sim:+(i/60).toFixed(1), dz:+(s.z-P.z).toFixed(1), hp:P.health, dead:!!P.dead}; }
        }
        if(P.dead){ dead=true; break; }
        if(shot && !s.active && i>(shot.sim*60|0)+30) break;
      }
      const toasts=window.__T.slice(n0);
      let ach=null; try{ ach=GH.addons.find(a=>a.id==='achieve').progress('photau'); }catch(e){}
      const lastPost=A.debug.state().lastPost;
      let feedHas=null; try{ const f=GH.feed; feedHas={t:typeof f, n:(f&&f.posts)?f.posts.filter(p=>p.tag==='photau').length:null}; }catch(e){ feedHas='ERR '+e.message; }
      const photoMode=GH.hud.photoIsOn();
      GH.hud.photoToggle(false);
      return JSON.stringify({shout, shot, mind:+mind.toFixed(2), h0, h1:P.health, dead,
        shots:A.shots, ach, feedHas, lastPost, photoMode,
        toastShout:toasts.some(t=>t.includes('Tàu tới! Co chân lại!')),
        toastPhoto:toasts.some(t=>t.includes('Tàu lướt qua mũi'))});
    })()""")
    print('KQ tau', r, flush=True)
    # 5) rời ghế bằng V thật + chạy xe máy giữa lòng đường ray (khe tàu >= 23s)
    r = await g.js("""(()=>{
      const A=GH.phoTau; (()=>{const d=GH.phoTau;if(d.phase==='sitting'){PILOT.tap('KeyB')}else{GH.player.state.money=Math.max(GH.player.state.money,90000);PILOT.tap('KeyB');for(let i=0;i<6;i++)__step(1/60);PILOT.tap('Digit2');for(let i=0;i<6;i++)__step(1/60);if(GH.hud.shopIsOpen())GH.hud.shopClose()}})(); const ph=A.phase;
      try{GH.player.detachVehicle()}catch(e){}
      // chờ khe hở NGOÀI hành lang ray (x=567, cách tâm 7 m > bán kính tàu 2.55 m)
      // — chờ ngay trên ray là tàu cán chết (đã chứng minh bằng trace hp 85→0)
      GH.player.teleport(567, -694, Math.PI);
      let w=0, wdead=false;
      while(GH.traffic.trainNext('trainst')<23 && w<60*45){__step(1/60);w++;
        if(GH.player.state.dead){wdead=true;break}}
      if(wdead) return JSON.stringify({ph, err:'died-waiting'});
      const v=GH.vehicleTypes.scooter({x:560, z:-692, heading:Math.PI});
      GH.player.teleport(560, -692, Math.PI);
      for(let i=0;i<6;i++)__step(1/60);
      GH.player.attachVehicle(v, {keepCam:true});
      const vs=GH.player.state.vehicle;
      if(!vs||vs!==v) return JSON.stringify({ph, err:'no-mount'});
      vs.state.vx=0; vs.state.vz=-13;
      PILOT.hold('ArrowUp',1); PILOT.hold('ShiftLeft',1);
      const tr=[]; let n=0, dead=false, lastHp=GH.player.state.health;
      while(n<60*40){__step(1/60);n++;
        if(n%240===0) tr.push([+(n/60).toFixed(0), +vs.state.x.toFixed(0), +vs.state.z.toFixed(0), +vs.state.speed.toFixed(0)]);
        if(GH.player.state.health!==lastHp){ tr.push(['hit', +(n/60).toFixed(1), +lastHp.toFixed(0), +GH.player.state.health.toFixed(0), +vs.state.x.toFixed(0), +vs.state.z.toFixed(0)]); lastHp=GH.player.state.health; }
        if(GH.player.state.dead){dead=true;break} if(vs.state.z<-985)break}
      PILOT.hold('ArrowUp',0); PILOT.hold('ShiftLeft',0);
      return JSON.stringify({ph, dead, crossed:vs.state.z<-985, gapWait:+(w/60).toFixed(1),
        x:+vs.state.x.toFixed(1), z:+vs.state.z.toFixed(1), spd:+vs.state.speed.toFixed(1),
        simS:+(n/60).toFixed(1), hp:lastHp, tr:tr.slice(0,20)});
    })()""")
    print('KQ xe-may', r, flush=True)
    # 6) ảnh ngày + đêm (kiểu xedo: camera tự vẽ, không cần HUD)
    cam = ("(()=>{GH.addons.find(a=>a.id==='life').debug.setHour(%d);for(let i=0;i<20;i++)__step(1/60);__render();"
           "const T=GH.THREE,C=new T.PerspectiveCamera(50,1.3,.05,300);C.layers.mask=GH.camera.layers.mask;"
           "C.position.set(564.5,2.3,%f);C.lookAt(557.0,1.8,%f);C.updateMatrixWorld();"
           "GH.renderer.render(GH.scene,C);return GH.renderer.domElement.toDataURL('image/jpeg',.85)})()")
    save(await g.js(cam % (9, Wz + 13, Wz - 4)), 'day')
    save(await g.js(cam % (0, Wz + 13, Wz - 4)), 'night')
    print('ANH', f'{P}/pho_tau_day_{TAG}.jpg', f'{P}/pho_tau_night_{TAG}.jpg', flush=True)