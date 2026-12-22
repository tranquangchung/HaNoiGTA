import asyncio, json, time, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
MID=os.environ['MID'];
async def run(g):
    await patched(g, os.environ['GAME'])
    ALL=json.loads(await g.js("import(new URL('src/addons/story_data.js',location.href).href).then(m=>JSON.stringify(m.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id))))"))
    prev=ALL[:ALL.index(MID)]; mx=os.environ.get('MAX','13')
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:%s}); void 0"%json.dumps(prev))
    # let the chapter card close (Enter) so phase=idle and the giver spawns before we probe
    await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    gp=json.loads(await g.js("for(let i=0;i<30;i++)__step(1/60); JSON.stringify(GH.story.debug.info())"))
    # start ~60 m along the road from the giver, then ride there like a player.
    # prefer nodes clear of building colliders: some nodes sit inside a collider
    # pocket (e.g. ch9m45 giver node ~60 m north), trapping the autopilot.
    print(MID,'giver',gp['giver'],gp['giverPos'],gp['phase'])
    await g.js("(()=>{const q=GH.story.debug.info().giverPos,R=GH.city.roads,C=GH.city.colliders;const cand=R.nodes.filter(n=>{const d=Math.hypot(n.x-q.x,n.z-q.z);return d>45&&d<140});const clean=cand.filter(n=>!(C.query(n.x,n.z,3)||[]).length);const pool=clean.length?clean:cand;const n=pool.sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z))[0];const v=GH.player.state.vehicle;v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;GH.player.state.x=n.x;GH.player.state.z=n.z;})()")
    await g.js("window.O={id:'%s',T:900,wallMs:9000,max:%s,foot:%s,bad:%s,chunk:%s}"%(MID,mx,'true' if MID in('ch4m20',) else 'false','true' if os.environ.get('BAD') else 'false',os.environ.get('CHUNK','0')))
    ph=''; k=0; t0=time.time(); r='{}'
    while time.time()-t0 < float(os.environ.get('WALL','70')):
        r=await g.js("JSON.stringify(Object.assign(PILOT.play(O),{pos:PILOT.pos(),b:PILOT.beacons().length,rev:PILOT.st.crashes,hp:GH.player.state.health|0,money:GH.player.state.money,phase:GH.story.debug.info().phase,cur:GH.story.debug.info().cur,st:GH.story.debug.state(),hud:(document.querySelector('#st-panel')||{}).innerText}))")
        d=json.loads(r) if r and r[0]=='{' else {'r':r}
        if d.get('cur') and k<2: k+=1; await snap(g,MID+'_%d'%k)
        if d['r']!='MORE': break
    if os.environ.get('TRACE'): print(await g.js("PILOT.trace.slice(-%d).join('\\n')" % int(os.environ['TRACE'])))
    print(r[:1100]); print('LOG', (await g.js("PILOT.log.slice(-8).join('\\n')"))[:1500])
