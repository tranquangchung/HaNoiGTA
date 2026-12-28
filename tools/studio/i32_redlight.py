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
      // story period: heatCap 0 -> warn only, never a fine (LOI 30 #9/#10:
      // phạt nguội is gone; the warn-once toast stays, driven via debugRed)
      GH.police.heatCap=0;
      const idx=0;
      if(!rl.light(idx)) return JSON.stringify({err:'no pole'});
      st.onFoot=true; st.dead=false; st.vehicle=null; st.speed=0;
      rl.debugRed(idx);                      // run #1
      const n1=window.__tt.filter(v=>v.includes('Đèn đỏ kìa')).length;
      const save1=localStorage.getItem('hanoi36_redlight')||'';
      // 2nd run after 10 s of game time: must be SILENT
      rl.update(10); rl.debugRed(idx);
      const n2=window.__tt.filter(v=>v.includes('Đèn đỏ kìa')).length;
      rl.update(10); rl.debugRed(idx);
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