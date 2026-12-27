# code32 item 5: missed-event toast names the event, silent if player never came near
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r=await g.js("""(()=>{
      const evA=GH.addons.find(a=>a.id==='events');
      const toasts=[];
      const ht=GH.hud.toast;
      GH.hud.toast=function(v,e,c){toasts.push(String(v));return ht.call(GH.hud,v,e,c)};
      const out={};
      evA.cooldown=1e9;                 // no random spawns mid-test
      out.storyActive=!!(GH.story.isActive&&GH.story.isActive());
      // --- case A: spawn, leave immediately, never approach (>130m) -> silent cancel
      const s0=JSON.parse(JSON.stringify(evA.stats));
      const a=evA.debugSpawn('crash');
      if(!a){GH.hud.toast=ht;return JSON.stringify({err:'spawn A failed'})}
      GH.player.teleport(a.mx+600,a.mz+600,0);
      let guard=0;
      while(evA.active&&guard++<200)evA.update(0.5);
      out.aActive=!!evA.active;
      const s1=JSON.parse(JSON.stringify(evA.stats));
      out.aCancelled=s1.cancelled-s0.cancelled;
      out.aToasts=toasts.filter(t=>t.indexOf('bỏ lỡ')>=0);   // spawn notice is legit; only miss toasts matter
      // --- case B: come near (<130m) then walk away -> toast names the event
      const b=evA.debugSpawn('stalled');
      if(!b){GH.hud.toast=ht;return JSON.stringify(Object.assign(out,{err:'spawn B failed'}))}
      GH.player.teleport(b.mx+60,b.mz,0);
      evA.update(0.05);                 // registers the close approach, minD~60
      GH.player.teleport(b.mx+600,b.mz+600,0);
      guard=0;
      while(evA.active&&guard++<400)evA.update(0.5);
      out.bActive=!!evA.active;
      const s2=evA.stats;
      out.bFailed=s2.failed-s1.failed;
      out.bToasts=toasts.filter(t=>t.indexOf('bỏ lỡ')>=0);
      GH.hud.toast=ht;
      return JSON.stringify(out);
    })()""")
    print('EVENTS', r)
    try:
        import json as J
        d=J.loads(r) if r and not str(r).startswith('JSERR') else {}
        ck=lambda name,ok: print(('OK  ' if ok else 'FAIL')+' '+name)
        ck('no story mission blocking', d.get('storyActive') is False)
        ck('never-near miss: cancelled silently', d.get('aActive') is False and d.get('aCancelled')==1)
        ck('never-near miss: no toast', d.get('aToasts')==[])
        ck('near-then-left miss: failed', d.get('bActive') is False and d.get('bFailed')==1)
        ck('miss toast names the event', any('Bạn đã bỏ lỡ: Xe chết máy'==t for t in (d.get('bToasts') or [])))
    except Exception as e: print('PARSE FAIL', e, r)
    await g.shot('i32_events')