# every mission: people the mission puts inside a house or another solid (MIDS=)
import sys, os, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<30;i++)__step(1/60);GH.story.toast=()=>{}})()")
    for m in os.environ['MIDS'].split(','):
        r = await g.js("""(()=>{const C=GH.city,T=GH.THREE;GH.state.dayT=.4;GH.player.state.money=9e6;const old=new Set();GH.scene.traverse(o=>old.add(o));try{GH.story.debug.start('%s')}catch(e){return JSON.stringify(['ERR',String(e)])}
          for(let i=0;i<30;i++){if(PILOT.ui().dlg){PILOT.frames(.4);PILOT.tap('Enter')}for(let k=0;k<4;k++)__step(1/60)}
          const ppl=[],bad=[],v=new T.Vector3();GH.scene.traverse(o=>{if(old.has(o)||!o.isGroup&&o.type!=='Object3D')return;const h=o.getObjectByName&&o.getObjectByName('Hips');if(!h)return;let p=o.parent;while(p){if(p.getObjectByName&&p!==GH.scene&&ppl.some(q=>q.o===p))return;p=p.parent}h.getWorldPosition(v);if(ppl.some(q=>Math.hypot(q.x-v.x,q.z-v.z)<.05))return;ppl.push({o,x:v.x,z:v.z,y:v.y})});
          for(const q of ppl){if(Math.hypot(q.x-GH.player.state.x,q.z-GH.player.state.z)<.4)continue;for(const c of C.colliders.query(q.x,q.z,.5)){if(c.vis===0||c.prop)continue;const w=c.maxx-c.minx,d=c.maxz-c.minz;if(Math.min(w,d)<1.2)continue;if(q.x>c.minx+.1&&q.x<c.maxx-.1&&q.z>c.minz+.1&&q.z<c.maxz-.1&&q.y>(c.miny||0)-.5&&q.y<(c.maxy===undefined?99:c.maxy)){bad.push([+q.x.toFixed(1),+q.z.toFixed(1),c.name||'khoi',+w.toFixed(1),+d.toFixed(1)]);break}}}
          const I=GH.story.debug.info();const r=[I.phase,ppl.length,bad];try{GH.story.debug.reset()}catch(e){}for(let k=0;k<6;k++)__step(1/60);return JSON.stringify(r)})()""" % m)
        print('KN', m, r, flush=True)
