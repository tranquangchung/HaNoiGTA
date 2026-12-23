# views.py: draw calls the PLAYER can meet, not only the light spawn view perf.py pins.
# Stands at every city POI, looks four ways, full pipeline incl. shadow refresh.
# PART=i/n splits the POIs over n browsers. One VIEW line per POI; round.sh gates the worst.
import sys,os,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<12&&['card','intro','dialog'].includes(GH.story.debug.info().phase);i++){PILOT.tap('Enter');PILOT.frames(.6)}")
    k=json.loads(await g.js("JSON.stringify(Object.entries(GH.city.pois).filter(([k,v])=>v&&typeof v.x==='number'&&typeof v.z==='number').map(([k,v])=>[k,Math.round(v.x),Math.round(v.z)]))"))
    n,m=map(int,os.environ['PART'].split('/')); 
    if n==0: print('POIS',len(k))
    for name,x,z in k[n::m]:
        out=[]
        for yaw in (0,1.5708,3.1416,4.7124):
            r=json.loads(await g.js("""(()=>{GH.player.teleport(%f,%f,%f);GH.player.camera.yaw=%f;GH.player.camera.snap=true;for(let i=0;i<40;i++)__step(1/60);GH.player.camera.yaw=%f;GH.player.camera.snap=true;__step(1/60);__render();
             const r=GH.renderer;r.info.autoReset=false;const snap=(sh)=>{r.info.reset();r.shadowMap.needsUpdate=sh;if(GH.post&&GH.post.enabled)GH.post.render();else r.render(GH.scene,GH.camera);return [r.info.render.calls,+(r.info.render.triangles/1e6).toFixed(2)]};
             const a=snap(true),b=snap(false);return JSON.stringify([a,b])})()"""%(x,z,yaw,yaw,yaw)))
            out.append(r)
        print('VIEW',name,x,z,' '.join('%d/%.2f(noSh %d)'%(o[0][0],o[0][1],o[1][0]) for o in out),flush=True)
