# boats_metro_test.py — acceptance test for boats.js + metro.js fixes (code10).
# Env: K=swan|canoe|metro, OUT=<dir>. Run from game/:
#   OUT=../anh/sau timeout 90 python3 -u tools/studio/play.py tools/studio/boats_metro_test.py
# Budget: < 85 s per env. Real keys (PILOT), __render() before every shot.
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
H="""window.ST=(n)=>{for(let i=0;i<n;i++){__step(1/60);if(i%15===0)PILOT.frames(.25)}};window.BO=()=>GH.addons.find(a=>a.id==='boats');
window.GO=(gx,gz,max,near,sp)=>{const s=GH.player.state,c=GH.player.camera;let i=0;for(;i<max*60&&Math.hypot(s.x-gx,s.z-gz)>near;i++){const w=Math.atan2(gx-s.x,gz-s.z);
 if(s.onFoot){c.yaw=w;PILOT.hold('ArrowUp',1)}else{const v=s.vehicle.state;let e=w-v.heading;e=Math.atan2(Math.sin(e),Math.cos(e));PILOT.hold('ArrowUp',Math.abs(v.speed)<(sp||6)?1:0);PILOT.hold('ArrowLeft',e>.08?1:0);PILOT.hold('ArrowRight',e<-.08?1:0)}
 __step(1/60);if(i%15===0)PILOT.frames(.25)}for(const k of ['ArrowUp','ArrowLeft','ArrowRight'])PILOT.hold(k,0);return [+(i/60).toFixed(1),+Math.hypot(s.x-gx,s.z-gz).toFixed(1)]};
window.EE=()=>{PILOT.hold('KeyE',1);for(let i=0;i<5;i++)__step(1/60);PILOT.hold('KeyE',0);for(let i=0;i<5;i++)__step(1/60)};
window.SEE=()=>[...document.querySelectorAll('[class*=toast],#toasts *')].map(e=>e.textContent).filter(Boolean).slice(-4).join(' | ').slice(0,1200);
// camera rig check: above the canopy, near-horizontal gaze, boat mesh clear of screen centre
window.CAM=()=>{const c=GH.camera,s=GH.player.state,v=s.vehicle;if(!v)return null;const T=GH.THREE;
 const d=new T.Vector3();c.getWorldDirection(d);
 const rc=new T.Raycaster(c.position.clone(),d.clone(),0.1,80);
 const hit=rc.intersectObject(v.group,true).length>0;
 return {dy:+(c.position.y-s.y).toFixed(2),dirY:+d.y.toFixed(3),hit};};
// hold real keys n seconds, measure path length (+ accumulated turn if turn=true)
window.HOLD=(secs,keys,turn)=>{const s=GH.player.state,v=s.vehicle;const x0=s.x,z0=s.z;let path=0,tot=0;
 let ph=v?v.state.heading:s.heading;const x00=x0,z00=z0;let px=x0,pz=z0;
 for(const k of keys)PILOT.hold(k,1);
 for(let i=0;i<secs*60;i++){__step(1/60);const cx=s.x,cz=s.z;path+=Math.hypot(cx-px,cz-pz);px=cx;pz=cz;
  if(turn){const h=v?v.state.heading:s.heading;let e=h-ph;e=Math.atan2(Math.sin(e),Math.cos(e));tot+=Math.abs(e);ph=h;}}
 for(const k of keys)PILOT.hold(k,0);
 return {path:+path.toFixed(1),turn:+(tot*180/Math.PI).toFixed(0)};};
// beach escape: 20 headings from the shoreline, full throttle 5 s, must end on water
window.ESC=(kind)=>{const b=BO().boats.find(x=>x.type===kind),d=BO().docks.find(x=>x.kind===kind);
 const w=(x,z)=>GH.city.waterAt(x,z)&&(kind==='swan'||x>950);
 let fails=0,moved=0;const det=[];
 for(let i=0;i<20;i++){const a=i/20*Math.PI*2;
  const sx=d.shore.x-d.out.x*1.0,sz=d.shore.z-d.out.z*1.0;   // 1 m INTO the water (out points at land)
  b.state.x=sx;b.state.z=sz;b.state.vx=b.state.vz=b.state.speed=0;b.state.heading=a;b.state.bounces=0;
  for(let t=0;t<300;t++)b.update(1/60,{throttle:1,steer:0});
  const ok=w(b.state.x,b.state.z);const mv=Math.hypot(b.state.x-sx,b.state.z-sz);
  if(mv>2)moved++;
  if(!ok){fails++;det.push([i,+b.state.x.toFixed(1),+b.state.z.toFixed(1)]);}}
 return {fails,moved,det};};0"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(H)
    k = os.environ['K']
    if k in ('swan','canoe'):
        fee = 20000 if k=='swan' else 100000
        print('BEN', await g.js("JSON.stringify(BO().docks.map(d=>({k:d.kind,land:[d.land.x|0,d.land.z|0],moor:[d.moor.x|0,d.moor.z|0]})))"))
        await g.js("window.D=BO().docks.find(d=>d.kind==='%s');GH.player.state.money=500000;0"%k)
        # --- dock sign readable from the road (shot from 25 m out on the street) ---
        await g.js("(()=>{const o=D.out;GH.player.teleport(D.land.x+o.x*25,D.land.z+o.z*25,Math.atan2(-o.x,-o.z));ST(40);for(let i=0;i<20;i++){__step(1/60);__render()}})()")
        await g.shot('sau_ben_duong_'+k)
        # --- arrive on foot from the street with real keys, auto-board by standing ---
        print('TU DUONG', await g.js("(()=>{const o=D.out,s=GH.player.state;if(s.vehicle){window.SC=s.vehicle;EE();ST(20)}GH.player.teleport(D.land.x+o.x*18,D.land.z+o.z*18,0);ST(30);if(s.vehicle){EE();ST(20)}const r=GO(D.land.x,D.land.z,15,1.2,4);ST(170);return JSON.stringify([r,!!s.vehicle,s.vehicle&&s.vehicle.type,s.money])})()"))
        await g.js("for(let i=0;i<20;i++){__step(1/60);__render()}")
        await g.shot('sau_len_thuyen_'+k)
        print('CAM', await g.js("JSON.stringify(CAM())"))
        # --- measurements: W 5 s => >= 8 m ; W+D 6 s => >= 90 deg ---
        print('DO W5S', await g.js("JSON.stringify(HOLD(5,['ArrowUp']))"))
        print('DO WD6S', await g.js("JSON.stringify(HOLD(6,['ArrowUp','ArrowRight'],true))"))
        # --- ride >= 40 m from the dock, mid-lake shot, E refused in open water ---
        print('RA 40M', await g.js("(()=>{const s=GH.player.state;const a=[s.x,s.z];const r=GO(D.moor.x-D.out.x*55,D.moor.z-D.out.z*55,30,4,%s);return JSON.stringify([r,Math.hypot(s.x-a[0],s.z-a[1]).toFixed(0)])})()" % (30 if k=='canoe' else 6)))
        await g.js("for(let i=0;i<20;i++){__step(1/60);__render()}")
        await g.shot('sau_giua_ho_'+k)
        print('E GIUA NUOC', await g.js("(()=>{EE();ST(10);const s=GH.player.state;return JSON.stringify([s.vehicle&&s.vehicle.type,SEE().includes('giữa dòng')])})()"))
        # --- return at the dock; held-E must not re-mount the parked scooter ---
        print('VE BEN', await g.js("(()=>{const r=GO(D.moor.x,D.moor.z,40,4,5);ST(20);EE();ST(90);const s=GH.player.state;return JSON.stringify([r,s.onFoot,s.vehicle&&s.vehicle.type])})()"))
        # --- returnable + no double charge: stand on the dock, E again = one fresh charge ---
        print('THUE LAI', await g.js("(()=>{const m0=GH.player.state.money;EE();ST(20);const s=GH.player.state;return JSON.stringify([s.vehicle&&s.vehicle.type,s.money-m0])})()"))
        # --- not enough money: shortfall toast, no board, no nag ---
        print('HET TIEN', await g.js("(()=>{const r=GO(D.moor.x,D.moor.z,40,4,5);ST(10);EE();ST(10);GH.player.state.money=5000;ST(80);EE();ST(10);const s=GH.player.state;return JSON.stringify([s.vehicle&&s.vehicle.type||null,SEE().includes('còn thiếu')])})()"))
        # --- arrival-by-vehicle hint: scooter within 12 m of the dock ---
        print('HINT XE', await g.js("(()=>{const s=GH.player.state;if(s.vehicle){EE();ST(80)}const o=D.out;GH.player.teleport(D.land.x+o.x*9,D.land.z+o.z*9,0);ST(60);if(window.SC){const v=window.SC;v.state.x=s.x+1.2;v.state.z=s.z;v.state.speed=0;if(v.group)v.group.position.set(v.state.x,v.state.y||0,v.state.z)}EE();ST(60);return JSON.stringify([!!s.vehicle,s.vehicle&&s.vehicle.type,SEE().includes('Bến')])})()"))
        # --- beach escape: 20 shore points, full throttle 5 s ---
        print('CHAT BOI', await g.js("JSON.stringify(ESC('%s'))"%k))
    else:
        print(await g.js("(()=>{window.M=GH.addons.find(a=>a.id==='metro');GH.player.state.money=1000000;const s=M.stations[0];ST(60);if(!GH.player.state.onFoot){EE();ST(20)}GH.player.teleport(s.ex+5,s.ez,0);ST(30);for(let i=0;i<20;i++){__step(1/60);__render()}return JSON.stringify({n:M.stations.length,ga:s.vi,onFoot:GH.player.state.onFoot})})()"))
        await g.shot('sau_ga')
        # --- menu: METRO badge (no square-box emoji), all stations listed ---
        print('MENU', await g.js("(()=>{const s=M.stations[0];GH.player.teleport(s.ex,s.ez,0);ST(20);PILOT.tap('KeyO');ST(10);const m=document.getElementById('mt-menu');const t=m&&m.textContent||'';return JSON.stringify([M.menuOpen,t.includes('METRO'),!t.includes(String.fromCodePoint(0x1F687)),t.split('8.000₫').length-1])})()"))
        await g.js("for(let i=0;i<10;i++){__step(1/60);__render()}")
        await g.shot('sau_menu')
        # --- all station pairs, both directions, skip with O ---
        print('PAIRS', await g.js("""(()=>{const out=[];const n=M.stations.length;
         if(M.menuOpen){PILOT.tap('KeyO');ST(5);}
         for(let i=0;i<n;i++)for(let j=0;j<n;j++){if(i===j)continue;
          const s=M.stations[i];GH.player.teleport(s.ex,s.ez,0);ST(20);
          const m0=GH.player.state.money;
          PILOT.tap('KeyO');ST(5);
          if(!M.menuOpen){out.push([i,j,'nomenu']);continue}
          PILOT.tap('Digit'+(j+1));ST(30);
          if(!M.ride){out.push([i,j,'noride']);continue}
          PILOT.tap('KeyO');            // skip the ride
          let t=0;for(;t<600&&M.ride;t++)__step(1/60);
          const p=GH.player.state,dj=M.stations[j];
          const near=Math.hypot(p.x-dj.ex,p.z-dj.ez)<40;
          out.push([i,j,near&&p.money===m0-8000&&t<600?'ok':'FAIL '+Math.round(Math.hypot(p.x-dj.ex,p.z-dj.ez))+'m '+t]);}
         return JSON.stringify(out.filter(o=>String(o[2])!=='ok'));})()"""))
        # --- on-train shot: start a real ride and photograph it mid-run ---
        print('TAU', await g.js("(()=>{const s=M.stations[0],t=M.stations[2];GH.player.teleport(s.ex,s.ez,0);ST(20);PILOT.tap('KeyO');ST(5);PILOT.tap('Digit3');let i=0;for(;i<60*20&&M.ride&&M.ride.phase!=='run';i++)__step(1/60);for(let q=0;q<240;q++)__step(1/60);for(let q=0;q<10;q++){__step(1/60);__render()}return JSON.stringify([!!M.ride,M.ride&&M.ride.phase])})()"))
        await g.shot('sau_tren_tau')
        # --- scooter left at the old station stays put (observation) ---
        print('XE CU GA', await g.js("(()=>{const p=GH.player.state;return JSON.stringify({veh:!!p.vehicle,onFoot:p.onFoot})})()"))