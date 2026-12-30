"""daybeo.py: mission 25, push Beo home. LAI=bad drives sloppy; ANH=1 pictures (holds the fall, slows near the door); BO=1 gives up half way; GUC=1 faints mid-way; LAI2=1 replays once after a win."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched
ANH = bool(os.environ.get('ANH'))
BAD = 'true' if os.environ.get('LAI') == 'bad' else 'false'
# base step: run the mission fast, report [phase,s,falls,rB,rC,v,won] or a 5-item end state
STEP = """(()=>{const t0=performance.now();for(let n=0;n<%d&&performance.now()-t0<2500;n++){const f=GH.story.debug.info(),c=__cur();if(f.phase==='talk')PILOT.uiTick();else if(c)PILOT.policy[c.def.type](c,{bad:%s});else return JSON.stringify([f.phase,f.done.includes('ch5m25'),GH.player.state.money,!!GH.freeCam,!!document.getElementById('daybeoUI')]);__step(1/60)}
const c=__cur(),G=c&&c.st.G;return JSON.stringify(G?[G.phase,+G.s.toFixed(1),G.falls,+G.rB.toFixed(2),+G.rC.toFixed(2),+G.v.toFixed(2),!!c.st.won]:['?'])})()"""
# ANH step: same, but while Beo is fallen and no picture taken yet, stop pulling Space so the
# RỤNG BÉO moment stays on screen; near the door use 12-frame batches to catch the doorStage.
STEP_A = """(()=>{const t0=performance.now();for(let n=0;n<200&&performance.now()-t0<2500;n++){const f=GH.story.debug.info(),c=__cur();if(f.phase==='talk'){PILOT.uiTick();__step(1/60);continue}if(!c)return JSON.stringify([f.phase,f.done.includes('ch5m25'),GH.player.state.money,!!GH.freeCam,!!document.getElementById('daybeoUI')]);const G=c.st.G;if(G){if(G.phase==='fall'&&!window.__fs){}else PILOT.policy[c.def.type](c,{bad:(G.falls===0&&!window.__fs&&G.s<200)});if(G.phase==='done'&&n>=12)break}__step(1/60)}
const c=__cur(),G=c&&c.st.G;return JSON.stringify(G?[G.phase,+G.s.toFixed(1),G.falls,+G.rB.toFixed(2),+G.rC.toFixed(2),+G.v.toFixed(2),!!c.st.won,+c.st.winT.toFixed(2)]:['?'])})()"""
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("""window.__run=false;const ALL=window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id));GH.story.debug.load({introSeen:true,done:ALL.slice(0,24),cardSeen:[1,2,3,4,5]});ghStart();GH.state.dayT=20/24;GH.player.state.money=500000;for(let i=0;i<40;i++)__step(1/60);
const q=GH.story.debug.info().giverPos;GH.player.teleport(q.x+2.2,q.z+2.2,Math.atan2(-2.2,-2.2));for(let i=0;i<40;i++)__step(1/60);PILOT.tapE();for(let i=0;i<20;i++)__step(1/60);PILOT.tap('KeyQ');for(let i=0;i<20;i++)__step(1/60);if(GH.story.debug.info().phase!=='talk')GH.story.debug.start('ch5m25');void 0""")
    if ANH:  # the intro talk with Còi, before anything moves
        await g.js("for(let i=0;i<30;i++)__step(1/60);__render();void 0")
        await g.shot('00_talk')
    seen = set()
    ds = False  # the door-reveal picture is taken once, at winT~2.0
    for k in range(60):
        r = json.loads(await g.js(STEP_A if ANH else STEP % (200, BAD)))
        key = (r[0], r[2] if len(r) > 5 else 0, (r[1] // (40 if r[0] == 'push' else 20)) if len(r) > 5 else 0,
               int(r[7] * 2) if len(r) > 7 and r[0] == 'done' else 0)
        if key not in seen:
            seen.add(key); print('KQ', r, flush=True)
            if ANH and len(seen) < 20 and not (r[0] == 'done' and ds):
                # let the fall pose and the camera swing settle before the picture;
                # the door reveal (Phong open, lamp lit, Beo standing) lands at winT~1.8,
                # before succeed() opens the Facebook box at 2.0
                extra = 45 if r[0] == 'fall' else (max(0, int((1.8 - (r[7] if len(r) > 7 else 0)) * 60)) if r[0] == 'done' else 0)
                await g.js("for(let i=0;i<%d;i++)__step(1/60);__render();void 0" % extra)
                await g.shot('%02d_%s' % (len(seen), r[0]))
                if r[0] == 'fall': await g.js("window.__fs=true;void 0")  # picture taken, now pull him up
                if r[0] == 'done': ds = True
        if os.environ.get('BO') and k == 3:
            print('KQ bo', await g.js("GH.story.giveUp&&GH.story.giveUp();PILOT.relAll();for(let i=0;i<90;i++){PILOT.uiTick();__step(1/60)}JSON.stringify([GH.story.debug.info().phase,!!GH.freeCam,!!document.getElementById('daybeoUI'),!!GH.player.state.vehicle])")); break
        if os.environ.get('GUC') and k == 3:
            # faint mid-way; after the respawn the mission must keep going, not jam
            print('KQ guc', await g.js("GH.player.damage?GH.player.damage(999):0;GH.player.state.health=0;GH.player.state.dead=true;PILOT.relAll();for(let i=0;i<180;i++)__step(1/60);JSON.stringify([GH.story.debug.info().phase,!!GH.freeCam,!!document.getElementById('daybeoUI'),!!GH.player.state.dead])"))
        if len(r) == 5:
            print('KQ xong', r, flush=True)
            if os.environ.get('LAI2'):
                print('KQ choi-lai', await g.js("""(()=>{for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){PILOT.uiTick();__step(1/60)}const f=GH.story.debug.info(),q=f.giverPos;if(!q)return JSON.stringify(['no-giver',f.phase]);GH.player.teleport(q.x+3,q.z+3,0);GH.story.debug.start('ch5m25');for(let i=0;i<40;i++)__step(1/60);const c=__cur();return JSON.stringify([GH.story.debug.info().phase,!!(c&&c.st&&c.st.G),!!GH.freeCam])})()"""))
                for k2 in range(40):
                    r2 = json.loads(await g.js(STEP % (200, 'false')))
                    key2 = (r2[0], r2[2] if len(r2) > 5 else 0, (r2[1] // 20) if len(r2) > 5 else 0)
                    if key2 not in seen:
                        seen.add(key2); print('KQ lai', r2, flush=True)
                    if len(r2) == 5:
                        print('KQ lai-xong', r2, flush=True); break
            break