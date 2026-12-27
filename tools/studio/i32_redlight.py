# code32 item 2: "Đèn đỏ kìa! Lần đầu nhắc thôi" fires ONCE per save (persisted)
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r=await g.js("""(()=>{
      const rl=GH.addons.find(a=>a.id==='redlight');
      const st=GH.player.state, tr=GH.traffic;
      window.__tt=[]; const ot=GH.hud.toast.bind(GH.hud);
      GH.hud.toast=(v,e,c,o)=>{window.__tt.push(String(v));return ot(v,e,c,o)};
      // clean slate: fresh profile => no save; confirm
      const had=localStorage.getItem('hanoi36_redlight');
      // story period: heatCap 0
      GH.police.heatCap=0;
      // find a pole that is red RIGHT NOW, stand on it in a "vehicle"
      let idx=-1,L=null;
      for(let k=0;k<(rl.stats.poles||0);k++){const q=rl.light(k);if(!q)break;
        if(tr.lightsAt(q[0],q[1],0.6)==='red'){idx=k;L=q;break}}
      if(idx<0) return JSON.stringify({err:'no red pole'});
      GH.player.teleport(L[0],L[1],0);
      st.onFoot=false; st.dead=false; st.vehicle={state:{vx:0,vz:0,speed:0}}; st.speed=8;
      rl.update(0.11);                       // poll learns the red + run #1
      const n1=window.__tt.filter(v=>v.includes('Đèn đỏ kìa')).length;
      const save1=localStorage.getItem('hanoi36_redlight')||'';
      // 2nd run after 10 s of game time: must be SILENT
      rl.update(10); rl.update(0.11);
      const n2=window.__tt.filter(v=>v.includes('Đèn đỏ kìa')).length;
      rl.update(10); rl.update(0.11);
      const n3=window.__tt.filter(v=>v.includes('Đèn đỏ kìa')).length;
      rl.flush();
      const save2=JSON.parse(localStorage.getItem('hanoi36_redlight')||'{}');
      // restore player
      st.vehicle=null; st.onFoot=true; st.speed=0; GH.hud.toast=ot;
      return JSON.stringify({idx,had,n1,n2,n3,warned:!!save2.warned,runs:save2.runs||0,saves:save1.includes('warned')});
    })()""")
    print('REDLIGHT', r)
    try:
        import json as J
        d=J.loads(r)
        ck=lambda name,ok: print(('OK  ' if ok else 'FAIL')+' '+name)
        ck('no prior save (fresh profile)', d['had'] in (None,'None'))
        ck('1st red run: exactly 1 warning toast', d['n1']==1)
        ck('2nd run: still 1 toast', d['n2']==1)
        ck('3rd run: still 1 toast', d['n3']==1)
        ck('save has warned:true', d['warned'] is True)
        ck('no fine counted (story period)', d['runs']==0)
    except Exception as e: print('PARSE FAIL', e, r)
    await g.shot('i32_redlight')