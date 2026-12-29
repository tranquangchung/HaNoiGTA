# chochung_test.py: no mission giver stands on a street vendor; the orange lady sits on her stool
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.state.dayT=9/24;const S=GH.player.state;if(S.vehicle)GH.player.detachVehicle();GH.player.teleport(571,-350,0);__T.steps(60);return 1})()")
    ids = ['ch%dm%d' % ((n - 1) // 5 + 1, n) for n in range(1, 51)]
    r = await T(g, """(()=>{const D=GH.story.debug,V=GH.sidejobs.debug.vpos(),out=[],ids=%s;let load=!!D.load;const done=[];let got={};
      for(const id of ids){try{D.load({introSeen:true,done:done.slice(),cardSeen:[1,2,3,4,5,6,7,8,9,10],paid:[]});for(let k=0;k<6;k++){__T.steps(4);PILOT.frames(.6);if(D.info().giver)break;PILOT.tap('Enter')}const i=D.info();got[id]=i.giver;if(i.giverPos){const d=Math.min(...V.map(v=>Math.hypot(v.x-i.giverPos.x,v.z-i.giverPos.z)));if(d<2.5)out.push([i.giver,i.giverName,+d.toFixed(2)])}}catch(e){out.push([id,String(e).slice(0,80)])}done.push(id)}
      return {n:new Set(Object.values(got)).size,out,seen:Object.values(got).slice(0,12)}})()""" % ids)
    print('GIVERS', r); ck('khong nguoi giao nao de len nguoi ban hang', r and not r['out'] and r['n'] >= 45, r)
    v = await T(g, "(()=>{const v=GH.sidejobs.seats().slice().sort((a,b)=>Math.hypot(a.x-571,a.z+363)-Math.hypot(b.x-571,b.z+363))[0];const h=v.ch.group.getObjectByName('Hips');const P=GH.scene.position.constructor;const p=h.getWorldPosition(new P());return [v.x,v.z,v.face,+p.y.toFixed(2),GH.city.groundY?GH.city.groundY(v.x,v.z):0]})()")
    print('HONG', v); ck('hong ba ban cam o tam ghe', .4 < v[3] < .62, v)
    import math
    for nm, a, d in (('truoc', .5, 3.2), ('ngang', 1.5, 3)):
        await g.js("(()=>{document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');GH.freeCam={p:[%f,1.5,%f],l:[%f,.6,%f]};for(let k=0;k<3;k++)__render();return 1})()" % (v[0]+math.sin(v[2]+a)*d, v[1]+math.cos(v[2]+a)*d, v[0], v[1])); await g.shot(nm)
