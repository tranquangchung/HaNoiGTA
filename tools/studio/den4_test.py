"""den4_test.py - every signal head: neighbouring sides show different colours, opposite sides agree, digits match the lamps."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    r = await T(g, """(()=>{const TR=GH.traffic,P=GH.city.lightsPoles.filter(p=>p.sig&&p.dx!==undefined);let n=0,same=0,sameNum=0,opp=0;const ex=[];
      for(let s=0;s<60;s++){for(let k=0;k<30;k++)TR.update(1/60,GH,{x:9e3,z:9e3});for(const p of P){const q=TR.lightPair(p.x,p.z,1);if(!q)continue;for(const h of p.sig){n++;
        const f=[0,1,2,3].map(k=>q.axisOf(Math.sin(h.ry+k*Math.PI/2),Math.cos(h.ry+k*Math.PI/2)));
        if(f[0]!==f[2]||f[1]!==f[3])opp++;for(let k=0;k<4;k++){const a=f[k],b=f[(k+1)%4];if(q.st[a]===q.st[b])same++;if(q.st[a]!=='amber'&&q.st[b]!=='amber'&&Math.ceil(q.left[a])===Math.ceil(q.left[b]))sameNum++}}}}
      return {junctions:P.length,n,same,sameNum,opp,corners:P.filter(p=>p.sig.length===4).length}})()""")
    ck('L1 neighbouring sides never share a colour', r['same'] == 0, r)
    ck('L2 red and green never share a number', r['sameNum'] == 0); ck('L3 opposite sides agree', r['opp'] == 0)
    for tag, side, yaw in (('thang', 0, 0), ('cheo', 9, .45)):
        await T(g, """(()=>{const p=GH.city.lightsPoles.filter(p=>p.sig&&p.sig.length===4).sort((a,b)=>Math.hypot(a.cx-560,a.cz+250)-Math.hypot(b.cx-560,b.cz+250))[2];
          GH.state.dayT=.42;const h=Math.atan2(-p.dx,-p.dz);GH.player.teleport(p.cx+p.dx*17,p.cz+p.dz*17,h);GH.player.camera.yaw=h+%f;GH.player.camera.snap=true;__T.steps(60);for(let i=0;i<6;i++)__one();return 1})()""" % yaw)
        await g.shot('den_' + tag)
    # the digits really painted: two atlas cells, colours differ
    c = await T(g, """(()=>{let b;GH.scene.traverse(o=>{if(o.name==='light-countdown')b=o});if(!b||!b.visible)return null;const v=b.material.map.image,x=v.getContext('2d');const col=k=>{const d=x.getImageData(k*64,0,64,48).data;let m=[0,0,0],s=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>s){s=d[i]+d[i+1]+d[i+2];m=[d[i],d[i+1],d[i+2]]}return m.join()};return [col(0),col(1)]})()""")
    ck('L4 painted digits of the two roads differ in colour', c and c[0] != c[1], c)
