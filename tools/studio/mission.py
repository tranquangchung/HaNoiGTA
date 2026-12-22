import asyncio, json, time, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
MID=os.environ['MID'];
# LOI #35: the mission must run through the real frame(now) loop, not bare
# step() — render interpolation, traffic.write, addons.frame, weather and the
# camera only execute inside frame(). FRAME_HZ picks the fake render cadence
# (default "60,144": with several values the cadence alternates by mission
# index, so a full 50-mission round covers both at no extra wall time).
# FRAME=0 falls back to the legacy step-only mode. fmode.js also installs the
# orientation/tilt scan (người/xe/cảnh sát/NPC) over the render stub.
HZS=[int(x) for x in os.environ.get('FRAME_HZ','60,144').split(',') if x.strip()]
FM=os.environ.get('FRAME','1')!='0'
H=os.path.dirname(os.path.abspath(__file__))
async def run(g):
    await patched(g, os.environ['GAME'])
    # id|type per mission: type drives the orient-verdict exemption below
    ALLT=json.loads(await g.js("import(new URL('src/addons/story_data.js',location.href).href).then(m=>JSON.stringify(m.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id+'|'+x.type))))"))
    ALL=[a.split('|')[0] for a in ALLT]; TY=dict(a.split('|') for a in ALLT)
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
    hz=0
    if FM:
        hz=HZS[ALL.index(MID)%len(HZS)] if len(HZS)>1 else HZS[0]
        await g.js(open(H+'/fmode.js').read()); await g.js("FMODE(%d,%s)"%(hz,os.environ.get('SCAN','12')))
        print('FRAME hz=%d scan=%s mode=frame'%(hz,os.environ.get('SCAN','12')))
    await g.js("window.O={id:'%s',T:900,wallMs:9000,max:%s,foot:%s,bad:%s,chunk:%s}"%(MID,mx,'true' if MID in('ch4m20',) else 'false','true' if os.environ.get('BAD') else 'false',os.environ.get('CHUNK','0')))
    ph=''; k=0; t0=time.time(); r='{}'
    while time.time()-t0 < float(os.environ.get('WALL','70')):
        r=await g.js("JSON.stringify(Object.assign(PILOT.play(O),{pos:PILOT.pos(),b:PILOT.beacons().length,rev:PILOT.st.crashes,hp:GH.player.state.health|0,money:GH.player.state.money,phase:GH.story.debug.info().phase,cur:GH.story.debug.info().cur,st:GH.story.debug.state(),hud:(document.querySelector('#st-panel')||{}).innerText}))")
        d=json.loads(r) if r and r[0]=='{' else {'r':r}
        # LOI #42: a fast mission (e.g. ch10m50, WON at sim ~116s) can finish inside a
        # single PILOT.play call; the post-play state read then reports cur=null (story
        # already cleared it), so the mid-turn condition misses the finish frame and the
        # run ends with exactly 1 shot. Also shoot on a terminal result (r != 'MORE':
        # WON/FAILED/TIMEOUT/UILOOP) — the mandatory shot at the succeed() moment. Shots
        # are not part of round.sh pass/fail, so no criterion is loosened.
        if (d.get('cur') or d['r'] != 'MORE') and k<2:
            k+=1
            if FM: await g.js('window.__snapRender()')   # render stub is on: one real frame for the shot
            await snap(g,MID+'_%d'%k)
            if FM: await g.js('window.__renderOff()')
        if d['r']!='MORE': break
    if os.environ.get('TRACE'): print(await g.js("PILOT.trace.slice(-%d).join('\\n')" % int(os.environ['TRACE'])))
    print(r[:1100]); print('LOG', (await g.js("PILOT.log.slice(-8).join('\\n')"))[:1500])
    if FM:
        o=json.loads(await g.js('ORENT()'))
        print(o)
        # ch7_wheelie (bốc đầu) pitches past the 53° tilt threshold by design and
        # past 60° flips the bike — a full inversion (minUp≈-1) is mission
        # mechanics, so badT/minUp are report-only there. badH/badD/badI still
        # gate: the LOI #35 mirror signature is badH, which no stunt changes.
        bad=(0 if TY.get(MID,'')=='ch7_wheelie' else o['badT'])+o['badH']+o['badD']+o['badI']
        print('FAIL orient' if bad or not o['scans'] else 'PASS orient','hz=%d'%hz,o)
