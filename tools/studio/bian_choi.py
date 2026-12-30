"""bian_choi.py: play a mystery errand by its own on-screen steps. VIEC=dep|thung|oto|truc_thang|tau_dien|gap.
Travel between places is a teleport; boarding, renting and collecting use the real keys and rules."""
import os, asyncio
V = os.environ.get('VIEC', 'thung')
async def run(g):
    H = os.path.dirname(os.path.abspath(__file__)); await g.js(open(H + '/pilot.js').read() + ';1')
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};
      window.P=()=>GH.player.state;window.OFF=()=>{if(P().vehicle&&!P().onFoot)GH.player.detachVehicle();ST(5)};window.T=[];const t0=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return t0.apply(this,arguments)};
      window.B=GH.bian;window.Q=()=>{const s=B.step;return s?[s.obj,s.prog,Math.round(s.x),Math.round(s.z)].join(' | '):'HET VIEC'};
      window.PAN=()=>{const e=document.getElementById('st-panel');return e?e.innerText.replace(/\\n+/g,' / ').slice(0,170):''};
      window.DI=(x,z,h)=>{OFF();GH.player.teleport(x,z,h||0);ST(40);__render()};
      ST(40);OFF();P().money=2e6;GH.state.dayT=.12;B.mature();B.force('%s');B.accept();ST(60);__render();1""" % V)
    print('KQ nhan', await g.js("Q()"), '||', await g.js("PAN()"))
    if V in ('thung', 'dep', 'oto', 'truc_thang'):
        # cheat first: go to the goal on foot, it must not count
        if V == 'thung': print('KQ di bo sat thung', await g.js("(()=>{const b=B.spots().boxes;DI(b[0].x,b[0].z);ST(90);return JSON.stringify([B.sv.cur&&B.sv.cur.data.got,b.map(q=>[q.x,q.z])])})()"))
        for k in range(3):
            r = await g.js("(()=>{const m=P().money;const s=B.step;DI(s.x,s.z);ST(60);for(let i=0;i<4&&P().onFoot;i++){PILOT.tapE();ST(50)}return JSON.stringify([m-P().money,P().onFoot,P().vehicle&&P().vehicle.type,Q()])})()")
            print('KQ thue', r)
            if '"car"' in str(r) or '"canoe"' in str(r) or '"cruise"' in str(r) or '"heli"' in str(r): break
            await asyncio.sleep(2)
        await g.js("__render();1"); await g.shot(V + '_thue')
    MV = "window.MV=(x,z,y)=>{const v=P().vehicle.state;v.x=x;v.z=z;v.vx=v.vz=v.speed=0;if(y!=null)v.y=y;P().x=x;P().z=z;ST(35)};1"
    await g.js(MV)
    if V == 'thung':
        for k in range(3): print('KQ vot', await g.js("(()=>{const s=B.step;if(!s)return 'xong';MV(s.x,s.z);return Q()+' || '+T.slice(-1)})()"))
    if V == 'dep':
        for k in range(12):
            r = await g.js("(()=>{for(let i=0;i<60*14&&B.sv.cur;i++)__step(1/60);return Q()+' || '+T.slice(-1)})()")
            if 'HET' in str(r): break
        print('KQ dep', k, r)
    if V == 'oto':
        print('KQ don ba', await g.js("(()=>{const s=B.step;MV(s.x,s.z);ST(40);return Q()+' || '+T.slice(-1)})()"))
        print('KQ xuong xe', await g.js("(()=>{const s=B.spots().carDest;MV(s.x,s.z);const v=P().vehicle;OFF();ST(40);const r=Q();GH.player.attachVehicle(v);ST(40);return r+' || '+Q()})()"))
        for k in range(14):
            r = await g.js("(()=>{for(let i=0;i<3&&B.sv.cur;i++){const s=B.step;const p=P(),dx=s.x-p.x,dz=s.z-p.z,a=Math.atan2(p.z/232,p.x/272)+.3;MV(Math.cos(a)*272,Math.sin(a)*232)}return Q()+' || '+T.slice(-1)})()")
            if k in (0, 6) or 'HET' in str(r): print('KQ vong', k, r)
            if 'HET' in str(r): break
        await g.js("__render();1"); await g.shot('oto_xong')
    if V == 'truc_thang':
        print('KQ thap', await g.js("(()=>{const s=B.spots().turtle;MV(s.x,s.z,5);ST(60);return Q()})()"))
        print('KQ cao', await g.js("(()=>{const s=B.spots().turtle;for(let i=0;i<14&&B.sv.cur;i++){MV(s.x,s.z,30)}return Q()+' || '+T.slice(-1)})()"))
    if V in ('tau_dien', 'gap'):
        print('KQ toi', await g.js("(()=>{const s=B.step;DI(s.x+1,s.z+1);ST(60);__render();return Q()+' || '+T.slice(-1)})()")); await g.shot(V)
        if V == 'tau_dien':
            print('KQ khong di tau', await g.js("(()=>{const m=B.spots().man;DI(m.x+1,m.z);ST(60);return Q()+' || '+T.slice(-1)})()"))
    if V == 'tau_dien':
        print('KQ ga', await g.js("(()=>{const s=B.step;DI(s.x,s.z);ST(40);window.M=GH.addons.find(a=>a&&a.id==='metro');const m0=P().money;PILOT.tap('KeyO');ST(20);const men=[...document.querySelectorAll('div')].filter(e=>/Thái Hà/.test(e.innerText||'')&&e.offsetHeight&&e.innerText.length<500).map(e=>e.innerText).pop();const w=B.spots().iThai;for(let i=0;i<w-1;i++){PILOT.tap('ArrowDown');ST(6)}PILOT.tap('KeyE');ST(12);return JSON.stringify([m0-P().money,M.ride&&[M.ride.from,M.ride.to]])})()"))
        for k in range(16):
            r = await g.js("(()=>{for(let i=0;i<60*10&&M.ride;i++)__step(1/60);return JSON.stringify([!!M.ride,Q(),Math.round(P().x),Math.round(P().z)])})()")
            if 'false' in str(r)[:7]: break
        print('KQ xuong tau', k, r)
        print('KQ tra o', await g.js("(()=>{const m=B.spots().man;DI(m.x+1,m.z);ST(60);__render();return Q()+' || '+T.slice(-2)})()"))
    print('KQ cuoi', await g.js("JSON.stringify([Object.keys(B.sv.done),PAN().slice(0,80)])"))
