# LOI #21 probe (Q2 decision 22/12): a nail-scatterer job that is LIVE when a
# story mission starts must be CANCELLED, not frozen — the parked scooter/driver
# sits mid-race as a physical hazard (R6/R7: GUC straight-line crashes + rescue
# fees). Freeze #15 still applies to jobs that have not spawned yet.
# Phase A (story off): summon a job, let it roll and drop nails -> job + patches live.
# Phase B (story on): job CANCELLED silently (GH.nails.job null, no toast), live nail
#   patches cleared, no NEW job spawns during the story, X still gated with explanation.
# Phase C (story reset): X-summon works again (cancel left no cooldown behind).
# BEFORE fix: B0/B1 show a frozen job (same position, FAIL on cancel checks).
# AFTER fix: all PASS. Run: OUT=/tmp/q5_loi21 MID=ch7m31 timeout 90 python3 tools/studio/play.py /tmp/q5_loi21.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.join(os.getcwd(), 'tools', 'studio'))
from lib import *
MID = os.environ.get('MID', 'ch3m13')
MARK = ['rải đinh', 'scatterer', 'cốt truyện']
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:200] if extra else ''))
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js('GH.story.debug.load({introSeen:true,done:[]}); void 0')
    await g.js("window.__T=[];(function(){const h=GH.hud,o=h.toast;h.toast=function(vi,en,col,opts){window.__T.push(String(vi));return o.call(h,vi,en,col,opts);};})()")
    tp = await g.js("(()=>{const R=GH.city.roads,n=R.nodes.slice().sort((a,b)=>Math.hypot(a.x-600,a.z+340)-Math.hypot(b.x-600,b.z+340))[0];const v=GH.player.state.vehicle;if(v){v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;}GH.player.state.x=n.x;GH.player.state.z=n.z;for(let i=0;i<30;i++)__step(1/60);return JSON.stringify({x:Math.round(n.x),z:Math.round(n.z)});})()")
    print('TP Old Quarter', tp, 'MID', MID)
    # ---- Phase A: story OFF — live job + dropped nails ----
    await g.key('KeyX'); await g.js('for(let i=0;i<240;i++)__step(1/60)')
    a = json.loads(await g.js("JSON.stringify({job:GH.nails.job,patches:GH.nails.livePatches})"))
    print('A', json.dumps(a))
    ck('A job live before story', bool(a['job']), a['job'])
    # ---- Phase B: story ON — job must be CANCELLED (Q2 22/12), not frozen ----
    pre = await g.js("""(()=>{
      window.__T.length=0;
      try{GH.story.debug.start('%s');}catch(e){return 'START_ERR '+e;}
      for(let i=0;i<30;i++)__step(1/60);
      return JSON.stringify({on:GH.story.isActive(),job:GH.nails.job,patches:GH.nails.livePatches,T:window.__T.slice()});
    })()""" % MID)
    if not pre or pre[0] != '{': print('B0 RAW', pre); return
    pre = json.loads(pre); print('B0', json.dumps(pre)[:400])
    ck('B story active', pre['on'] is True, pre.get('phase'))
    ck('B job CANCELLED at story start', pre['job'] is None, 'job=%s' % (pre['job'],))
    silent = [t for t in pre['T'] if any(m in t for m in MARK)]
    ck('B cancel is silent (no toast)', not silent, silent[:3])
    if a['patches']:
        ck('B live nail patches cleared at story start', pre['patches'] == 0, 'patches=%s' % pre['patches'])
    # ---- 10 sim s inside the story: no new spawns, no noise, freeze #15 intact ----
    post = json.loads(await g.js("""JSON.stringify((()=>{
      for(let i=0;i<600;i++)__step(1/60);
      return {on:GH.story.isActive(),job:GH.nails.job,patches:GH.nails.livePatches,T:window.__T.slice()};
    })())"""))
    print('B1', json.dumps(post)[:400])
    moved = post['job'] and pre['job'] and (abs(post['job']['x']-pre['job']['x'])+abs(post['job']['z']-pre['job']['z']) > 1)
    ck('B no frozen job mid-race 10s (cancel, not freeze)', post['job'] is None and not moved, 'job %s->%s' % (pre['job'], post['job']))
    bad = [t for t in post['T'] if any(m in t for m in MARK)]
    ck('B no nail toasts during story', not bad, bad[:3])
    await g.js('window.__T.length=0')
    await g.key('KeyX')
    gate = json.loads(await g.js("JSON.stringify({job:GH.nails.job,T:window.__T.slice()})"))
    ck('B X still gated with explanation (freeze #15 for unspawned)', gate['job'] is None and any('cốt truyện' in t for t in gate['T']), gate['T'][:2])
    # ---- Phase C: story reset — summon works again, no leftover cooldown ----
    await g.js('GH.story.debug.reset(); void 0'); await asyncio.sleep(0.6)
    await g.key('KeyX'); await g.js('for(let i=0;i<60;i++)__step(1/60)')
    c = json.loads(await g.js("JSON.stringify({on:GH.story.isActive(),job:GH.nails.job})"))
    print('C', json.dumps(c))
    ck('C story ended', c['on'] is False)
    ck('C X-summon works again after story (no leftover cd)', bool(c['job']), c['job'])
    print('loi21 done')