# Mission 42: the 3 million share is asked for up front and really paid once the paper is signed.
import json,os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("(()=>{ghStart();for(let i=0;i<14;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<300;i++)__step(1/60);return 1})()")
    r=json.loads(await g.js("""(()=>{const D=GH.story.debug,P=GH.player,s=P.state,st=n=>{for(let i=0;i<n;i++)__step(1/60)},enter=n=>{for(let i=0;i<n;i++){PILOT.tap('Enter');PILOT.frames(.4);st(3)}};
      const ids=[];for(let c=1;c<=10;c++)for(let m=1;m<=5;m++)ids.push('ch'+c+'m'+((c-1)*5+m));
      if(s.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40)}
      const go=m=>{D.reset();enter(3);D.load({done:ids.slice(0,41),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});st(30);enter(3);const p=D.resolveSpot('bandatsodo');P.teleport(p.x+1.5,p.z+1.5,0);st(30);s.money=m;const hint=(document.getElementById('st-prompt')||{}).textContent;PILOT.tap('KeyQ');st(3);PILOT.frames(.3);return D.info().lastTalk};
      const o={};go(1);enter(12);   /* the one-time Grap lesson talks first */
      o.poor=go(2900000);enter(6);o.poorPhase=D.info().phase;o.poorMoney=s.money;
      o.rich=go(3100000);for(let i=0;i<20&&!D.info().cur;i++)enter(1);o.started=D.info().cur;o.before=s.money;D.complete('ch9m42');st(5);o.after=s.money;return JSON.stringify(o)})()"""))
    print(r); ok=('3.000.000' in r['poor'] and r['poorPhase']=='idle' and r['poorMoney']==2900000 and r['started']=='ch9m42' and r['before']==3100000 and r['after']==100000)
    print('== land:','PASS' if ok else 'FAIL')
