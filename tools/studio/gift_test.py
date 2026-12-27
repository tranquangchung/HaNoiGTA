# Mission 43: every bag costs what its seller says; too little money = no bag, mission goes on.
import json,os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
bad=[]
def ok(n,c,x=''):
    print('PASS' if c else 'FAIL',n,x); c or bad.append(n)
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("(()=>{ghStart();for(let i=0;i<14;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<300;i++)__step(1/60);return 1})()")
    for n,(i,cash,left) in {'poor, real bag':(0,500000,500000),'rich, real bag':(0,5000000,2000000),'fake':(1,500000,200000),'cheap':(2,500000,420000)}.items():
        r=json.loads(await g.js("""(()=>{const D=GH.story.debug;for(let i=0;i<40&&D.info().phase!=='idle';i++){PILOT.tap('Enter');PILOT.frames(.5);__step(1/60)}
          D.start('ch9m43');for(let i=0;i<60&&D.info().phase!=='active';i++){PILOT.tap('Enter');PILOT.frames(.5);__step(1/60)}
          const S=GH.player.state,s=__cur().st.stalls[%d];S.money=%d;GH.player.teleport(s.x+1.5,s.z,0);for(let i=0;i<10;i++)__step(1/60);
          const st=__cur().st;for(let i=0;i<12&&!PILOT.ui().dlg.ch;i++){PILOT.tap('Enter');PILOT.frames(.5)}
          const k=st.optsNow.findIndex(o=>o.ok);PILOT.tap('Digit'+(k+1));PILOT.frames(.2);
          return JSON.stringify({money:S.money,phase:D.info().phase,cur:D.info().cur||null})})()"""%(i,cash)))
        ok(n,r['money']==left and (r['cur']=='ch9m43')==(cash==left),r)
        if r['cur']: await g.js("GH.story.debug.fail();1")
    print('== gift:','PASS' if not bad else 'FAIL '+str(bad))
