# code32 item 4: "Nhấn E để lên/xuống xe" hint retires for good after 3 mount/dismount actions
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r=await g.js("""(()=>{
      const tips=GH.addons.find(a=>a.id==='tips');
      const st=GH.player.state;
      const sv=()=>JSON.parse(localStorage.getItem(tips.debug.STORE)||'{}');
      const before=sv();
      // fake 3 mount/dismount actions, ticking the addon like the main loop does
      const U=()=>tips.update(0.05);
      const cyc=()=>{st.vehicle={state:{}};U();st.vehicle=null;U()};
      cyc(); const s1=sv();           // 2 actions
      st.vehicle={state:{}};U();      // 3rd action
      const s2=sv();
      // the hint must never come back: keep ticking, watch debug.cur
      let seenRide=false;
      for(let i=0;i<200;i++){U();const c=tips.debug.cur;if(c&&c.id==='ride')seenRide=true}
      const done=tips.debug.done;
      const after=sv();
      st.vehicle=null;
      return JSON.stringify({beforeRides:before.rides,s1Rides:s1.rides,s2Rides:s2.rides,doneRide:!!done.ride,seenRide,afterRides:after.rides,afterDone:!!(after.done&&after.done.ride)});
    })()""")
    print('TIPS', r)
    try:
        import json as J
        d=J.loads(r) if r and not str(r).startswith('JSERR') else {}
        ck=lambda name,ok: print(('OK  ' if ok else 'FAIL')+' '+name)
        ck('fresh save starts at 0 rides', d.get('beforeRides') in (0,None))
        ck('2 actions counted', d.get('s1Rides')==2)
        ck('3rd action retires ride hint', d.get('s2Rides')==3 and d.get('doneRide') is True)
        ck('ride hint never shows again', d.get('seenRide') is False)
        ck('persisted in save', d.get('afterRides')==3 and d.get('afterDone') is True)
    except Exception as e: print('PARSE FAIL', e, r)
    await g.shot('i32_tips')