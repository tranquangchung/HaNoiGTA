import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('KQ', await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};const st=n=>{for(let i=0;i<n;i++)__step(1/60)};st(60);const P=GH.player,k=(c,d)=>window.dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));const o=[];const T=GH.traffic;
      for(const [n,x,z,h] of [['duong tau',560.4,-690,Math.PI],['duong thuong',420,-246,Math.PI/2]]){P.teleport(600,-640);let q=0;while(n==='duong tau'&&(T.trainState().active||T.trainNext()<20)&&q++<9000)st(1);P.teleport(x,z,h);st(5);k('ArrowUp',1);st(240);const L=[];for(let i=0;i<120;i++){st(1);const v=P.state.vehicle,g=v&&v.group;L.push([P.state.y,g?g.position.y:0,g?g.rotation.x:0,g?g.rotation.z:0,v&&v.body?v.body.position.y:0,v&&v.body?v.body.rotation.x:0,P.camera.followY||0,P.group.position.y])}k('ArrowUp',0);
        const R=i=>{let j=0,a=1e9,b=-1e9;for(let t=0;t<L.length;t++){a=Math.min(a,L[t][i]);b=Math.max(b,L[t][i]);if(t>1)j+=Math.abs(L[t][i]-2*L[t-1][i]+L[t-2][i])}return [+(j/118*1000).toFixed(1),+(b-a).toFixed(3)]};o.push([n,Math.round(P.state.x),Math.round(P.state.z),+P.state.speed.toFixed(1),{y:R(0),gy:R(1),grx:R(2),grz:R(3),by:R(4),brx:R(5),cam:R(6),nguoi:R(7)}])}
      return JSON.stringify(o)})()"""))
