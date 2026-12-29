# traffic police at the junctions: enough of them, seen red run = stars, unseen = none, passers-by do not count
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    r = await T(g, "(()=>{window.S_=GH.player.state;window.C=GH.addons.find(a=>a.id==='csgt');window.W=GH.addons.find(a=>a.id==='wanted');GH.police.heatCap=6;GH.state.dayT=9/24;window.HL=[];{const a=GH.police.addHeat;GH.police.addHeat=function(n,o){const b=GH.police.heat;const r=a.call(this,n,o);if(GH.police.heat>b)HL.push(['add',n,o&&JSON.stringify(o),(new Error().stack.split('\\n')[2]||'').trim().slice(0,90)]);return r}};__T.steps(150);const oq=C.posts.filter(q=>q.x>320&&q.x<878&&q.z>-618&&q.z<-60);const inWall=C.posts.filter(q=>GH.city.colliders.query(q.x,q.z,.2).some(o=>q.x>o.minx&&q.x<o.maxx&&q.z>o.minz&&q.z<o.maxz&&o.maxy>1.5&&o.miny<1)).length;return {all:C.posts.length,on:C.posts.filter(q=>q.on).length,oq:oq.length,oqOn:oq.filter(q=>q.on).length,inWall}})()")
    print('CONGAN', r); ck('C1 at least 24 officers on duty, none inside a wall', r['on'] >= 24 and r['inWall'] == 0, r)
    RUN = """(()=>{const seen=%s;const w=[];GH.police.setHeat(0);S_.health=100;let best=null;
      for(const p of GH.city.lightsPoles){if(!p.sig)continue;if(C.cams.some(q=>Math.hypot(q.x-p.cx,q.z-p.cz)<150))continue;const c=C.sees(p.cx,p.cz,60);const far=!C.posts.some(q=>q.on&&Math.hypot(q.x-p.cx,q.z-p.cz)<130);if(seen?c:far){best=p;if(--%s<0)break}}
      const p=best,s=p.sig[0],ux=-Math.sin(s.ry),uz=-Math.cos(s.ry);if(S_.vehicle)GH.player.detachVehicle();
      GH.player.teleport(p.cx-ux*34,p.cz-uz*34,0);const v=GH.vehicleTypes.scooter({x:p.cx-ux*34,z:p.cz-uz*34,heading:Math.atan2(ux,uz)});GH.player.attachVehicle(v);
      let n=0;while(n++<4000&&!(GH.traffic.lightsAt(p.x,p.z,.6,ux,uz)==='red'&&GH.traffic.lightLeft&&n>30&&(window.__was!=='red'))){window.__was=GH.traffic.lightsAt(p.x,p.z,.6,ux,uz);__T.steps(1);v.state.x=p.cx-ux*34;v.state.z=p.cz-uz*34;v.state.vx=v.state.vz=0}
      GH.police.setHeat(0);HL.length=0;let m=0;for(let i=0;i<300;i++){v.state.heading=Math.atan2(ux,uz);v.state.vx=ux*12;v.state.vz=uz*12;__T.steps(1);m=Math.max(m,GH.police.stars||0);if((S_.x-p.cx)*ux+(S_.z-p.cz)*uz>18)break}
      return {at:[Math.round(p.cx),Math.round(p.cz)],stars:m,heat:+(GH.police.heat||0).toFixed(2),HL:HL.slice(0,4),n}})()"""
    await g.js("window.kk=0;1")
    a = await T(g, RUN % ('true', 'kk')); ck('C2 red run in front of an officer: wanted', a.get('stars', 0) >= 1, a)
    await g.js("window.kk=0;1")
    b = await T(g, RUN % ('false', 'kk')); ck('C3 red run with no officer around: nothing', b.get('stars', 9) == 0 and (b.get('heat', 9) < 0.05 or all('applyImpact' in x[3] for x in b['HL']) and b['HL']), b)
    q = await T(g, "(()=>{GH.police.setHeat(0);const q=C.posts.filter(q=>q.on).sort((a,b)=>Math.hypot(a.x-560,a.z+250)-Math.hypot(b.x-560,b.z+250))[0];if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(q.x+Math.sin(q.ry)*6,q.z+Math.cos(q.ry)*6,0);__T.steps(130);return [q.x,q.z,q.ry]})()")
    for n, d in (('gan', 4), ('xa', 13)):
        await g.js("(()=>{GH.freeCam={p:[%f,2,%f],l:[%f,1.2,%f]};GH.hud.visible(false);document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');for(let i=0;i<3;i++)__render();return 1})()" % (q[0]+math.sin(q[2]+.4)*d, q[1]+math.cos(q[2]+.4)*d, q[0], q[1])); await g.shot('ca_' + n)

    # cameras: every approach has a board, warning before the fine, red and speed cost 50k once, no stars from a camera alone
    c = await T(g, "(()=>{return C.cams.map(k=>[Math.round(k.x),Math.round(k.z),k.sig&&k.boards.length])})()"); print('CAMERA', c)
    ck('C4 6+ cameras, 4 boards each', len(c) >= 6 and all(k[2] >= 4 for k in c), c)
    r = await T(g, """(()=>{window.TS=[];const h=GH.hud.toast.bind(GH.hud);GH.hud.toast=(a,b,c,d)=>{TS.push(String(a));return h(a,b,c,d)};const out=[];
      for(const fast of [0,1]){const k=C.cams[fast],b=k.boards[0],ux=-Math.sin(b.ry),uz=-Math.cos(b.ry);for(const q of C.posts)q.on=false;const cop=C.sees(k.x,k.z,70);GH.police.setHeat(0);
      if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(k.x-ux*70,k.z-uz*70,0);const v=GH.vehicleTypes.scooter({x:k.x-ux*70,z:k.z-uz*70,heading:Math.atan2(ux,uz)});GH.player.attachVehicle(v);S_.money=1000000;k.cd=0;k.told=false;TS.length=0;HL.length=0;
      const P=GH.city.lightsPoles.find(p=>p.sig&&Math.hypot(p.cx-k.x,p.cz-k.z)<1);let n=0,was='red';const want=fast?'green':'red';const hold=()=>{v.state.x=k.x-ux*70;v.state.z=k.z-uz*70;v.state.vx=v.state.vz=0};
      while(n++<4000){const s=GH.traffic.lightsAt(P.x,P.z,.6,ux,uz);if(s===want&&was!==want)break;was=s;__T.steps(1);hold()}
      const sp=fast?22:14;const kd=(u)=>window.dispatchEvent(new KeyboardEvent(u?'keyup':'keydown',{code:'ShiftLeft',key:'Shift',bubbles:true}));const ka=(u)=>window.dispatchEvent(new KeyboardEvent(u?'keyup':'keydown',{code:'ArrowUp',key:'ArrowUp',bubbles:true}));if(fast){kd();ka()}for(let i=0;i<420;i++){v.state.heading=Math.atan2(ux,uz);v.state.vx=ux*sp;v.state.vz=uz*sp;__T.steps(1);if((S_.x-k.x)*ux+(S_.z-k.z)*uz>20)break}
      kd(true);ka(true);out.push({lost:1000000-S_.money,cop,T:TS.filter(t=>/camera/i.test(t)),stars:GH.police.stars,HL:HL.slice(0,3)})}return out})()""")
    ck('C5 warned first, then 50k once, for red and for speeding', all(x['lost'] == 50000 and len(x['T']) == 2 and 'Sắp tới' in x['T'][0] for x in r), r)
    b = await T(g, "(()=>{const k=C.cams[0],b=k.boards[0];if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(b.x+Math.sin(b.ry)*14,b.z+Math.cos(b.ry)*14,0);__T.steps(100);return [b.x,b.z,b.ry]})()")
    for n, d in (('bien', 12), ('bien_xa', 30)):
        await g.js("(()=>{GH.freeCam={p:[%f,2.2,%f],l:[%f,3,%f]};for(let i=0;i<3;i++)__render();return 1})()" % (b[0]+math.sin(b[2]-.25)*d, b[1]+math.cos(b[2]-.25)*d, b[0], b[1])); await g.shot('ca_' + n)
