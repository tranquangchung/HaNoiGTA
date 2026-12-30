"""nghe_thoai.py MID=..: mission.py, printing every spoken line and where the player was."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mission
HOOK = """if(!window.__TH&&window.__step){window.__TH=[];const S=window.__step;let L='';window.__step=function(){const r=S.apply(this,arguments);
const a=document.getElementById('st-d-sp'),b=document.getElementById('st-d-tx');if(a&&b){const x=a.textContent+': '+b.textContent;if(x!==L){const T=window.__TH,p=T[T.length-1],s=GH.player.state;
if(p&&x.startsWith(p[0]))p[0]=x;else T.push([x,s.x|0,s.z|0,GH.city.waterAt?GH.city.waterAt(s.x,s.z-16):null]);L=x}}return r}};void 0;"""
async def run(g):
    J = g.js
    async def js(c, *a, **k):
        if 'PILOT.play' in c: c = HOOK.replace('void 0;', '') + c
        return await J(c, *a, **k)
    g.js = js
    try: await mission.run(g)
    finally: print('THOAI', await g.js("JSON.stringify(window.__TH||[])"))
