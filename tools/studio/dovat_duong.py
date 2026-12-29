# every mission: static props the mission adds that sit on the carriageway (chapter via CH=)
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, """(()=>{const C=GH.city,N=C.roads.nodes,E=C.roads.edges;const V=GH.scene.position.constructor;
      window.RD=(x,z)=>{let b=1e9;for(const e of E){const a=N[e.a],c=N[e.b],dx=c.x-a.x,dz=c.z-a.z,l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l));b=Math.min(b,Math.hypot(a.x+dx*t-x,a.z+dz*t-z)-(e.w||10)/2)}return b};
      window.BOX=(o)=>{let a=[1e9,1e9,1e9,-1e9,-1e9,-1e9];o.updateMatrixWorld(true);o.traverse(m=>{if(!m.isMesh||!m.visible||m.isSkinnedMesh||!m.geometry)return;if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const v=new V(x,y,z).applyMatrix4(m.matrixWorld);a[0]=Math.min(a[0],v.x);a[1]=Math.min(a[1],v.y);a[2]=Math.min(a[2],v.z);a[3]=Math.max(a[3],v.x);a[4]=Math.max(a[4],v.y);a[5]=Math.max(a[5],v.z)}});return a};return 1})()""")
    for m in os.environ['MIDS'].split(','):
        r = await T(g, """(()=>{GH.state.dayT=.2;GH.player.state.money=9e6;const old=new Set(GH.scene.children);try{GH.story.debug.start('%s')}catch(e){return ['ERR',String(e)]}
          for(let i=0;i<16;i++){if(PILOT.ui().dlg){PILOT.frames(.6);PILOT.tap('Enter')}__T.steps(4)}
          const out=[];for(const o of GH.scene.children){if(old.has(o)||o.isSprite||o.isLight||!o.visible)continue;const b=BOX(o);const w=b[3]-b[0],d=b[5]-b[2],h=b[4]-b[1];if(!(w<200)||h<.35||b[1]>2.5||Math.max(w,d)<.9)continue;
            let on=0,n=0;for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){n++;if(RD(b[0]+w*i/4,b[2]+d*j/4)<-1.2)on++}if(on)out.push([o.name||o.type,Math.round((b[0]+b[3])/2),Math.round((b[2]+b[5])/2),+w.toFixed(1)+'x'+d.toFixed(1)+'x'+h.toFixed(1),Math.round(on/n*100)+'%%'])}
          const p=GH.story.debug.info().phase;try{GH.story.debug.reset()}catch(e){}__T.steps(5);return [p,out.slice(0,9)]})()""" % m)
        if r and (r[0] == 'ERR' or r[1]): print('DV', m, r)
        else: print('OK', m, r and r[0])
