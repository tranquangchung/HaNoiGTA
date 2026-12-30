"""dibao.py: mission 22 'Đi bão' victory ride. ANH=1 pictures; BO=1 gives up mid-ride;
LAI=bad rides flat out (tail keeps dropping, mission must stay playable); FAINT=1 kills Minh
mid-ride; LAI=lai replays the mission after a win."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched
MODE = os.environ.get('LAI', '')
BAD = 'true' if MODE == 'bad' else 'false'

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("""window.__run=false;window.__n=0;const ALL=window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id));GH.story.debug.load({introSeen:true,done:ALL.slice(0,20),cardSeen:[1,2,3,4,5]});ghStart();GH.state.dayT=20/24;GH.player.state.money=500000;for(let i=0;i<40;i++){__step(1/60);window.__n++;}
const q=GH.story.debug.info().giverPos;GH.player.teleport(q.x+3,q.z+3,0);GH.story.debug.start('ch5m22');void 0""")
    seen = set()
    for k in range(90):
        r = json.loads(await g.js("""(()=>{const t0=performance.now();for(let n=0;n<%d&&performance.now()-t0<2500;n++){const f=GH.story.debug.info(),c=__cur();if(f.phase==='talk')PILOT.uiTick();else if(c)PILOT.policy[c.def.type](c,{bad:%s});else return JSON.stringify(['done',+(window.__n/60).toFixed(1),f.done.includes('ch5m22'),GH.player.state.money,!!GH.freeCam,f.phase,f.lastTalk||'',GH.player.state.health|0]);__step(1/60);window.__n++;}
const f=GH.story.debug.info(),c=__cur(),s=c&&c.st,p=PILOT.pos();return JSON.stringify([f.phase,+(window.__n/60).toFixed(1),s?[s.G.convoy,s.groups.length,s.G.zeroed?1:0,s.winning?1:0,s.lastDrop||'',s.lastImp||[]]:['-'],!!GH.player.state.dead,+(performance.now()-t0).toFixed(0),[Math.round(p.x),Math.round(p.z),+(p.s||0).toFixed(1),!!GH.player.state.vehicle],window.__dbib||null])})()""" % (45 if (os.environ.get('ANH') or os.environ.get('WINSHOT')) else 300, BAD)))
        if r[0] != 'done': print('T', r[4], 'ms/batch', flush=True)
        key = (r[0], r[2][0] if isinstance(r[2], list) else r[2], str(r[2][5]) if isinstance(r[2], list) and len(r[2]) > 5 else '', int(r[1] / 8))
        if key not in seen:
            seen.add(key); print('KQ', r, flush=True)
            if os.environ.get('ANH') and len(seen) < 11:
                await g.js("__render();void 0"); await g.shot('%02d_%s' % (len(seen), r[0]))
        # the victory ring only exists while st.winning (cleanup strips it at succeed);
        # checked outside the dedupe so a repeated key in the same 8s bucket can't skip it
        if os.environ.get('WINSHOT') and isinstance(r[2], list) and r[2][3] and 'win' not in seen:
            seen.add('win'); await g.js("__render();void 0"); await g.shot('win_ring')
        if os.environ.get('BO') and k == 3:
            print('KQ bo', await g.js("GH.story.giveUp&&GH.story.giveUp();for(let i=0;i<120;i++){PILOT.uiTick();__step(1/60);}JSON.stringify([GH.story.debug.info().phase,!!GH.freeCam,GH.story.debug.beacons().length,GH.story.debug.info().done.includes('ch5m22'),((GH.story.debug.beacons()[0]||{}).label||'')+'|'+((GH.story.debug.beacons()[0]||{}).guide||'')])")); break
        if os.environ.get('FAINT') and k == 2:
            print('KQ faint', await g.js("GH.player.state.health=0;for(let i=0;i<300;i++){const f=GH.story.debug.info(),c=__cur();if(f.phase==='talk')PILOT.uiTick();else if(c)PILOT.policy[c.def.type](c,{bad:false});__step(1/60);}const c=__cur();JSON.stringify([!!GH.player.state.dead,GH.story.debug.info().phase,c&&c.st?c.st.G.convoy:-1])")); continue
        # MESH: count skinned meshes at peak convoy (spec: <= ~30 on weak machines)
        if os.environ.get('MESH') and isinstance(r[2], list) and r[2][0] >= 16:
            print('KQ mesh', await g.js("(()=>{const c=__cur(),s=c&&c.st;let own=0;if(s)for(const f of s.foll)f.g.traverse(o=>{if(o.isSkinnedMesh)own++});let all=0;GH.scene.traverse(o=>{if(o.isSkinnedMesh)all++});return JSON.stringify([s?s.foll.length:-1,own,all])})()"), flush=True); break
        if MODE == 'bad' and k == 12: break
        if r[0] == 'done':
            if os.environ.get('WINSHOT'):   # FB post with comments, then the ring behind it
                await g.js("PILOT.tap('Digit1');PILOT.tap('Enter');for(let i=0;i<90;i++){PILOT.uiTick();__step(1/60);}__render();void 0")
                await g.shot('win_fb')
            break
    if MODE == 'lai':
        r2 = await g.js("""(()=>{GH.story.debug.load({introSeen:true,done:ALL.slice(0,20),cardSeen:[1,2,3,4,5]});void GH.story.debug.start('ch5m22');for(let i=0;i<900;i++){const f=GH.story.debug.info(),c=__cur();if(f.phase==='talk')PILOT.uiTick();else if(c)PILOT.policy[c.def.type](c,{bad:false});__step(1/60);}const c=__cur(),s=c&&c.st;return JSON.stringify([GH.story.debug.info().phase,s?[s.G.convoy,s.groups.length]:['-'],!!GH.freeCam])})()""")
        print('KQ lai', r2, flush=True)