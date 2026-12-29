"""lights_test.py - crossing roads must never show green together, cars and the player get the light of their own road.
  GAME=... python3 tools/studio/play.py tools/studio/lights_test.py"""
import json, os, sys, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *

async def run(g):
    await patched(g, os.environ['GAME'])
    bad = 0
    def check(name, ok, info=''):
        nonlocal bad
        bad += not ok
        print('PASS' if ok else 'FAIL', name, info, flush=True)
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    r = json.loads(await g.js("""(()=>{const T=GH.traffic,P=GH.city.lightsPoles.filter(p=>p.sig&&p.dx!==undefined);let both=0,none=0,amb=0,n=0,sw=0,last={},wrong=0;
      for(let s=0;s<56;s++){for(let k=0;k<30;k++)T.update(1/60,GH,GH.player.state);
        for(let i=0;i<P.length;i++){const p=P[i],a=T.lightsAt(p.x,p.z,1,p.dx,p.dz),b=T.lightsAt(p.x,p.z,1,-p.dz,p.dx);n++;
          if(a!=='red'&&b!=='red')both++;if(a==='red'&&b==='red')none++;
          if(T.lightsAt(p.x,p.z,1,-p.dx,-p.dz)!==a)wrong++;
          if(last[i]&&last[i]!==a)sw++;last[i]=a}}
      return JSON.stringify({poles:P.length,n,both,none,wrong,sw})})()"""))
    check('one road red while the other is not', r['both'] == 0 and r['none'] <= r['n'] * 0.09, r)   # 2 s of all-red per 28 s cycle
    check('both directions of a road agree', r['wrong'] == 0)
    check('lights keep changing', r['sw'] > r['poles'] * 2)
    # the player's own light on each arm, and it stays theirs while turning inside the junction
    r = json.loads(await g.js("""(()=>{const T=GH.traffic,P=GH.city.lightsPoles.filter(p=>p.sig&&p.dx!==undefined);let bad=0,turn=0,n=0;
      for(const p of P.slice(0,40)){for(const [ux,uz] of [[p.dx,p.dz],[-p.dx,-p.dz],[-p.dz,p.dx],[p.dz,-p.dx]]){n++;
        T.update(0,GH,{x:9e3,z:9e3});
        for(let d=30;d>=0;d-=3)T.update(0,GH,{x:p.cx+ux*d,z:p.cz+uz*d});
        const want=T.lightsAt(p.x,p.z,1,ux,uz);if(T.lightsAt(p.x,p.z,1)!==want)bad++;
        T.update(0,GH,{x:p.cx-uz*9,z:p.cz+ux*9});if(T.lightsAt(p.x,p.z,1)!==want)turn++}}
      return JSON.stringify({n,bad,turn})})()"""))
    check('player gets the light of the road they ride on', r['bad'] == 0, r)
    check('turning inside the junction keeps that light', r['turn'] == 0)
    # lamps really drawn: next to a junction, per head one lit lamp per road and opposite colours
    r = json.loads(await g.js("""(()=>{const P=GH.city.lightsPoles.filter(p=>p.sig&&p.sig.length===4),p=P[(P.length/2)|0];
      GH.state.dayT=.32;GH.player.teleport(p.cx+p.dx*20,p.cz+p.dz*20,Math.atan2(-p.dx,-p.dz));GH.player.camera.yaw=Math.atan2(-p.dx,-p.dz);GH.player.camera.snap=true;
      for(let i=0;i<90;i++)__step(1/60);for(let i=0;i<4;i++)__one();
      const m=GH.traffic.group.children.find(o=>o.isInstancedMesh&&o.geometry.type!=='CylinderGeometry'&&o.material.isMeshBasicMaterial&&o.instanceMatrix.count%6===0);
      const M=m.instanceMatrix.array,C=m.instanceColor.array,L=[];
      for(let i=0;i<m.count;i++){const o=i*16;if(Math.hypot(M[o+12]-p.cx,M[o+14]-p.cz)>16)continue;const c=C.slice(i*3,i*3+3),lit=Math.max(...c)>.5;if(!lit)continue;
        const along=Math.abs(M[o+8]*p.dx+M[o+10]*p.dz)>.7?0:1;L.push([along,c[0]>.5&&c[1]<.3?'red':c[0]>.5?'amber':'green'])}
      const st=GH.traffic.lightPair(p.x,p.z,1).st;return JSON.stringify({n:L.length,ok:L.every(([a,c])=>c===st[a]),st,drawn:m.count,all:m.instanceMatrix.count})})()"""))
    check('lamps drawn match both roads', r['ok'] and r['n'] >= 4, r)
    await asyncio.sleep(.4)
    await g.js('__one()'); await g.shot('junction')
    print('== lights:', 'PASS' if not bad else 'FAIL %d' % bad)
