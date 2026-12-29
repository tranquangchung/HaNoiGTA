# code155 r2: census of visible meshes in the oldq view — where did +7 draw calls come from?
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *

CENSUS = r"""(()=>{
const s=GH.scene,rows={};let vis=0;
const up=o=>{for(let p=o.parent;p;p=p.parent){if(!p.visible)return false}return true};
const nm=o=>{for(let p=o;p;p=p.parent)if(p.name)return p.name;return '?'};
s.traverse(o=>{
  if(!o.isMesh||!o.visible||!up(o))return;
  const g=o.geometry,pc=g.attributes.position?g.attributes.position.count:0;
  const idx=!!g.index,mt=Array.isArray(o.material)?'multi':(o.material.type||'?');
  const key=mt+'|'+(g.attributes.uv?'uv':'nou')+'|'+(idx?'i':'ni')+'|'+pc+'|'+nm(o);
  const r=rows[key]||(rows[key]={n:0,tri:0,mat:mt,verts:pc,ex:[]});
  r.n++;r.tri+=(idx?g.index.count:pc)/3;
  if(r.ex.length<2)r.ex.push(nm(o.parent));
  vis++;
});
return JSON.stringify({vis,rows:Object.entries(rows).sort((a,b)=>b[1].n-a[1].n)});
})()"""

async def run(g):
    w, h = [int(x) for x in os.environ.get('SIZE', '1280,800').split(',')]
    await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<12&&['card','intro','dialog'].includes(GH.story.debug.info().phase);i++){PILOT.tap('Enter');PILOT.frames(.6)}")
    await g.until('!!GH.scene.environment', 30)
    await g.js("(()=>{GH.state.dayT=.32;GH.player.teleport(470,-184,1.57);GH.player.camera.yaw=1.57;GH.player.camera.snap=true;for(let i=0;i<60;i++)__step(1/60);GH.player.camera.snap=true;})()")
    out = await g.js(CENSUS)
    print(json.dumps(json.loads(out), indent=1))