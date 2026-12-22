import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    # cost of each update()/frame() on the CPU, independent of the software renderer
    print(await g.js("""(()=>{const T={};const wrap=(o,k,n)=>{if(!o||typeof o[k]!=='function')return;const f=o[k];o[k]=function(){const t=performance.now();try{return f.apply(this,arguments)}finally{T[n]=(T[n]||0)+performance.now()-t}}};
      for(const k of ['weather','traffic','player','police','missions','city','crowd','fleet','race','props'])wrap(GH[k],'update','core:'+k);
      for(const a of GH.addons){wrap(a,'update','upd:'+a.id);wrap(a,'frame','frm:'+a.id)}
      const N=1200;for(let i=0;i<200;i++)__step(1/60);for(const k in T)T[k]=0;const t=performance.now();for(let i=0;i<N;i++){__step(1/60);for(const a of GH.addons)if(a.frame)a.frame(1/60)}
      const tot=(performance.now()-t)/N;return 'ms/frame total '+tot.toFixed(2)+'\\n'+Object.entries(T).sort((a,b)=>b[1]-a[1]).slice(0,22).map(e=>(e[1]/N).toFixed(3)+' '+e[0]).join('\\n')})()"""))
    print(await g.js("""(()=>{const r=GH.renderer;r.info.autoReset=false;r.info.reset();if(GH.post&&GH.post.enabled)GH.post.render();else r.render(GH.scene,GH.camera);const i=r.info;let m=0,vis=0,mats=new Set(),geo=new Set(),sh=0,li=0;GH.scene.traverse(o=>{if(o.isLight)li++;if(o.isMesh){m++;if(o.visible)vis++;mats.add(o.material.uuid);geo.add(o.geometry.uuid);if(o.castShadow)sh++}});
      const by={};const cnt=(o)=>{let n=0;o.traverse(c=>{if(c.isMesh)n++});return n};for(const c of GH.scene.children)by[(c.name||c.type)+':'+c.id]=cnt(c);
      return JSON.stringify({post:!!(GH.post&&GH.post.enabled),calls:i.render.calls,tris:i.render.triangles,textures:i.memory.textures,geoms:i.memory.geometries,programs:i.programs.length,meshes:m,vis,mats:mats.size,geo:geo.size,casters:sh,lights:li,pr:r.getPixelRatio(),shadow:GH.weather&&GH.weather.sun&&GH.weather.sun.shadow&&GH.weather.sun.shadow.mapSize,top:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,10)})})()"""))
    print(await g.js("JSON.stringify(performance.getEntriesByType('resource').reduce((a,e)=>{a.n++;a.kb+=e.decodedBodySize/1024|0;return a},{n:0,kb:0}))+' heapMB '+(performance.memory.usedJSHeapSize/1e6|0)"))
