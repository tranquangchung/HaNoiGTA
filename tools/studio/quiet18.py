# item 18 proof: while a story mission is active the world-event addons stay quiet.
# Phase A (story off): feed post lands, a street event spawns, a dog chase and a
#   nail job start -> world is loud.
# Phase B (story on): feed.post -> null, debugSpawn -> null, no radio/heli/toasts,
#   and the running chase/job/event FREEZE (positions unchanged over 12 sim s).
# Phase C (story reset): everything lifts again — post lands, heli takes off,
#   chase resumes. Run through play.py: OUT=/tmp/q5_18 timeout 90 python3 tools/studio/play.py tools/studio/quiet18.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
MID = os.environ.get('MID', 'ch3m13')
MARK = ['rải đinh', '📻', 'Facebook', 'CƯỚP', 'TAI NẠN', 'TRUY NÃ', 'trộm', 'Sự kiện đường phố', 'hiệp sĩ']
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:160] if extra else ''))
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js('GH.story.debug.load({introSeen:true,done:[]}); void 0')
    await g.js("window.__T=[];(function(){const h=GH.hud,o=h.toast;h.toast=function(vi,en,col,opts){window.__T.push(String(vi));return o.call(h,vi,en,col,opts);};})()")
    tp = await g.js("(()=>{const R=GH.city.roads,n=R.nodes.slice().sort((a,b)=>Math.hypot(a.x-600,a.z+340)-Math.hypot(b.x-600,b.z+340))[0];const v=GH.player.state.vehicle;if(v){v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;}GH.player.state.x=n.x;GH.player.state.z=n.z;for(let i=0;i<30;i++)__step(1/60);return JSON.stringify({x:Math.round(n.x),z:Math.round(n.z)});})()")
    print('TP Old Quarter', tp)
    # ---- Phase A: story OFF — world is loud ----
    a = json.loads(await g.js("JSON.stringify({feed:GH.feed.post('Bài test quiet18 A','probe A','probe18a'),ev:(()=>{const e=GH.events.debugSpawn('crash');return e?{kind:e.kind}:null})()})"))
    if not a.get('feed'):
        await asyncio.sleep(0.6)
        a['feed'] = await g.js("GH.feed.post('Bài test quiet18 A2','probe A2','probe18a2')")
    await g.key('KeyZ'); await g.js('for(let i=0;i<60;i++)__step(1/60)')
    a['dog'] = json.loads(await g.js("JSON.stringify({active:GH.dogthief.active,thief:GH.dogthief.thief})"))
    await g.key('KeyX'); await g.js('for(let i=0;i<60;i++)__step(1/60)')
    a['nails'] = json.loads(await g.js("JSON.stringify({job:GH.nails.job})"))
    print('A', json.dumps(a)[:400])
    ck('A feed post lands', bool(a.get('feed')), a.get('feed'))
    ck('A event spawns', bool(a.get('ev')), a.get('ev'))
    ck('A dog chase starts', bool(a['dog'].get('active')))
    ck('A nail job starts', bool(a['nails'].get('job')))
    # ---- Phase B: story ON — world goes quiet and frozen ----
    pre = await g.js("(()=>{try{GH.story.debug.start('%s');}catch(e){return 'START_ERR '+e;}for(let i=0;i<30;i++)__step(1/60);window.__T.length=0;return JSON.stringify({on:GH.story.isActive(),phase:GH.story.debug.info().phase,thief:GH.dogthief.thief,job:GH.nails.job&&{x:GH.nails.job.x,z:GH.nails.job.z},ev:!!GH.events.active});})()" % MID)
    if not pre or pre[0] != '{': print('B0 RAW', pre); return
    pre = json.loads(pre); print('B0', json.dumps(pre)[:300])
    ck('B story active', pre['on'] is True, pre['phase'])
    q = json.loads(await g.js("""JSON.stringify((()=>{
      const f=GH.feed.post('Bài test quiet18 B','probe18b');
      const s=GH.events.debugSpawn('crash');
      const lr=GH.pursuit.lastRadio; GH.pursuit.forceLevel=4;
      for(let i=0;i<180;i++)__step(1/60);
      return {feed:f,spawn:s,heli:GH.pursuit.heli,radioSame:GH.pursuit.lastRadio===lr,level:GH.pursuit.level};
    })())"""))
    print('B1', json.dumps(q)[:300])
    ck('B feed.post silent', q['feed'] is None)
    ck('B event spawn blocked', q['spawn'] is None)
    ck('B no heli at 4 stars', q['heli'] is None)
    ck('B no radio chatter', q['radioSame'] is True)
    post = json.loads(await g.js("""JSON.stringify((()=>{
      for(let i=0;i<720;i++)__step(1/60);
      return {thief:GH.dogthief.thief,job:GH.nails.job&&{x:GH.nails.job.x,z:GH.nails.job.z},ev:!!GH.events.active,on:GH.story.isActive(),T:window.__T.slice()};
    })())"""))
    print('B2', json.dumps(post)[:400])
    moved = (post['thief'] and pre['thief'] and (abs(post['thief']['x']-pre['thief']['x'])+abs(post['thief']['z']-pre['thief']['z']) > 1)) or \
            (post['job'] and pre['job'] and (abs(post['job']['x']-pre['job']['x'])+abs(post['job']['z']-pre['job']['z']) > 1))
    ck('B chase/job frozen 12s', not moved, 'thief %s->%s job %s->%s' % (pre['thief'], post['thief'], pre['job'], post['job']))
    ck('B running event cancelled when story starts (LOI #15)', post['ev'] is False and pre['ev'] is False)
    ck('B story still active after window', post['on'] is True)
    bad = [t for t in post['T'] if any(mk in t for mk in MARK)]
    ck('B no world-event toasts', not bad, bad[:4])
    await g.js('window.__T.length=0')
    await g.key('KeyX')
    gate = json.loads(await g.js("JSON.stringify({job:GH.nails.job,T:window.__T.slice()})"))
    ck('B nail X gated with explanation', any('cốt truyện' in t for t in gate['T']), gate['T'][:2])
    # ---- Phase C: story reset — the world speaks again ----
    await g.js('GH.story.debug.reset(); void 0'); await asyncio.sleep(0.6)
    c = json.loads(await g.js("""JSON.stringify((()=>{
      const f=GH.feed.post('Bài test quiet18 C','probe18c');
      const s=GH.events.debugSpawn('crash');
      window.__T.length=0; GH.pursuit.forceLevel=4;
      for(let i=0;i<180;i++)__step(1/60);
      return {feed:f,spawn:s,heli:!!GH.pursuit.heli,radio:GH.pursuit.lastRadio&&GH.pursuit.lastRadio.vi,ev:!!GH.events.active,T:window.__T.slice()};
    })())"""))
    print('C1', json.dumps(c)[:400])
    ck('C feed post lands again', bool(c['feed']))
    ck('C event spawns again after reset', c['spawn'] is not None)
    ck('C heli takes off again', c['heli'] is True)
    ck('C radio chatter returns', any('📻' in t for t in c['T']), (c['radio'] or '')[:80])
    t1 = json.loads(await g.js("JSON.stringify(GH.dogthief.thief)"))
    await g.js('for(let i=0;i<240;i++)__step(1/60)')
    t2 = json.loads(await g.js("JSON.stringify(GH.dogthief.thief)"))
    dmoved = bool(t1 and t2 and (abs(t1['x']-t2['x'])+abs(t1['z']-t2['z']) > 1))
    ck('C dog chase resumes', dmoved, '%s -> %s' % (t1, t2))
    print('quiet18 done')