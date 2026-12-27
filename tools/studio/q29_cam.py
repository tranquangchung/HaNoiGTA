# LOI #29 diagnostic: reproduce QA mission shots and dump camera/anchor/mesh
# state at the exact moments mission.py takes shots _1/_2, so "player-less"
# frames can be attributed (camera pose vs mesh placement vs sim/rAF skew).
import asyncio, json, time, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
MID=os.environ['MID']; ALL=os.environ.get('ALL','ch1m1,ch1m2,ch1m3,ch1m4,ch1m5').split(',')
DUMP = """(()=>{const S=GH.player.state,C=GH.player.camera,cam=GH.camera,v=S.vehicle;
const p=new GH.THREE.Vector3(S.x,S.y+1.02,S.z).project(cam);
const vg=v&&v.group?v.group.position:null;
return JSON.stringify({t:+GH.state.t.toFixed(1),raf:window.__rafN|0,
sx:+S.x.toFixed(1),sy:+S.y.toFixed(2),sz:+S.z.toFixed(1),sp:+S.speed.toFixed(1),
onFoot:S.onFoot,dead:!!S.dead,wr:GH.state.waterRespawns|0,paused:!!GH.state.paused,
vx:v?+v.state.x.toFixed(1):null,vy:v?+v.state.y.toFixed(2):null,vz:v?+v.state.z.toFixed(1):null,
vsp:v?+v.state.speed.toFixed(1):null,occ:v?!!v.state.occupied:null,
vgp:vg?[+vg.x.toFixed(1),+vg.y.toFixed(2),+vg.z.toFixed(1)]:null,
vgv:v&&v.group?v.group.visible:null,
pg:[+GH.player.group.position.x.toFixed(1),+GH.player.group.position.y.toFixed(2),+GH.player.group.position.z.toFixed(1)],
pgv:GH.player.group.visible,
cam:[+cam.position.x.toFixed(1),+cam.position.y.toFixed(2),+cam.position.z.toFixed(1)],
look:[+C.lookCur.x.toFixed(1),+C.lookCur.y.toFixed(2),+C.lookCur.z.toFixed(1)],
fpv:C.fpv,dist:+C.dist.toFixed(2),snap:C.snap,
ndc:[+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2)],
free:GH.freeCam?GH.freeCam.p:null,
run:!!window.__run,cbLog:(window.__cbLog||[]).join(','),
cuN:window.__cuN|0,rnN:window.__rnN|0,cuDt:window.__cuDt===undefined?null:+window.__cuDt.toFixed(4),cuCaller:window.__cuCaller||null,
cuMoved:+(window.__cuMoved||0).toFixed(2),cuErr:window.__cuErr||null,err:window.__err.slice(0,4),
water:GH.city.waterAt?!!GH.city.waterAt(S.x,S.z,S.y):'na'});})()"""
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__rafN=0;window.__cbLog=[];window.__err=[];window.addEventListener('error',e=>{window.__err.push((e.message||'?')+' @'+(e.lineno||0)+':'+(e.colno||0))});{const o=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>o(t=>{window.__rafN++;if(window.__cbLog.length<50)window.__cbLog.push(cb.name||'anon');cb(t)});}")
    prev=ALL[:ALL.index(MID)]; mx=os.environ.get('MAX','13')
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    print('WRAP', await g.js("(()=>{try{window.__cuN=0;window.__rnN=0;const c=GH.player.camera,_u=c.update.bind(c);c.update=(cam,dt)=>{window.__cuN++;if(!window.__cuCaller)window.__cuCaller=(new Error()).stack.split('\\n').slice(1,5).join(' | ');const c0=cam.position.x,cz=cam.position.z;window.__cuDt=dt;try{const r=_u(cam,dt);window.__cuMoved=Math.hypot(cam.position.x-c0,cam.position.z-cz);return r}catch(e){if(!window.__cuErr)window.__cuErr=String(e&&e.stack||e);throw e}};const _rr=GH.renderer.render.bind(GH.renderer);GH.renderer.render=(s,cc)=>{window.__rnN++;return _rr(s,cc)};return 'ok cuType='+(typeof c.update)+' same='+(GH.player.camera===c)}catch(e){return 'WRAPFAIL '+e}})()"))
    await g.js("GH.story.debug.load({introSeen:true,done:%s}); void 0"%json.dumps(prev))
    gp=json.loads(await g.js("for(let i=0;i<30;i++)__step(1/60); JSON.stringify(GH.story.debug.info())"))
    print(MID,'INFO',gp)
    print('TP', await g.js("(()=>{try{const q=GH.story.debug.info().giverPos;if(!q)return 'NOGIVER';const R=GH.city.roads,n=R.nodes.filter(n=>{const d=Math.hypot(n.x-q.x,n.z-q.z);return d>45&&d<140}).sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z))[0];if(!n)return 'NONODE';const v=GH.player.state.vehicle;v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;GH.player.state.x=n.x;GH.player.state.z=n.z;return 'ok '+n.x.toFixed(1)+','+n.z.toFixed(1)}catch(e){return 'TPFAIL '+e}})()"))
    await g.js("window.O={id:'%s',T:900,wallMs:9000,max:%s,foot:%s}"%(MID,mx,'true' if MID in('ch4m20',) else 'false'))
    ph=''; k=0; t0=time.time(); r='{}'
    while time.time()-t0 < float(os.environ.get('WALL','70')):
        r=await g.js("JSON.stringify(Object.assign(PILOT.play(O),{pos:PILOT.pos(),b:PILOT.beacons().length,rev:PILOT.st.crashes,hp:GH.player.state.health|0,money:GH.player.state.money,phase:GH.story.debug.info().phase,cur:GH.story.debug.info().cur,st:GH.story.debug.state(),hud:(document.querySelector('#st-panel')||{}).innerText}))")
        d=json.loads(r) if r and r[0]=='{' else {'r':r}
        if d.get('cur') and k<2:
            k+=1
            print('DUMP%d'%(k+0), await g.js(DUMP))
            for _ in range(2): print('ONE', await g.js("try{const a=window.__rafN|0,b=window.__rnN|0,c=window.__cuN|0;window.__one();'raf+'+(window.__rafN-a)+' rn+'+(window.__rnN-b)+' cu+'+(window.__cuN-c)}catch(e){'THROW '+(e&&e.stack||e&&e.message||String(e))}"))
            await asyncio.sleep(0.3)
            await g.shot(MID+'_q%d'%k)
            print('DUMP%dA'%k, await g.js(DUMP))
        if d['r']!='MORE': break
    print('FINAL', await g.js(DUMP))
    print(r[:1100]); print('LOG', (await g.js("PILOT.log.slice(-8).join('\\n')"))[:1500])