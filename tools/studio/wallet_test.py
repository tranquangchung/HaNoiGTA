# Missions that cost money need the money first; the table is really paid for; hunger sinks health.
import os
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<30;i++)__step(1/60)")
    print(await g.js("""(()=>{const D=GH.story.debug,P=GH.player,s=P.state,out=[];const st=n=>{for(let i=0;i<n;i++)__step(1/60)};const ck=(n,ok,x)=>out.push((ok?'PASS ':'FAIL ')+n+(ok?'':' '+JSON.stringify(x)));
      const T=[],o=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return o.apply(this,arguments)};
      const enter=n=>{for(let i=0;i<n;i++){PILOT.tap('Enter');PILOT.frames(.4);st(3)}};
      const ids=[];for(let c=1;c<=10;c++)for(let m=1;m<=5;m++)ids.push('ch'+c+'m'+((c-1)*5+m));
      const before=id=>{for(let i=0;i<20&&D.info().phase!=='idle'&&!D.info().cur;i++)enter(1);D.reset();enter(3);D.load({done:ids.slice(0,ids.indexOf(id)),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});st(30);enter(3)};
      if(s.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40)}
      const talk=(id,spot,money)=>{before(id);const p=D.resolveSpot(spot);P.teleport(p.x+1.5,p.z+1.5,0);st(30);s.money=money;PILOT.tap('KeyQ');st(3);PILOT.frames(.3)};
      for(const [id,spot,need] of [['ch5m21','tahien',90000],['ch5m22','phoco',50000],['ch5m23',null,20000],['ch5m24',null,10000],['ch5m25',null,30000],['ch7m32',null,150000],['ch9m43','chuabinh',80000]]){
        const sp=spot||(window.__HN_STORY__?JSON.stringify(window.__HN_STORY__).match(new RegExp(id+'.*?"spot":"(\\\\w+)"'))||[]:[])[1];
        if(!sp){out.push('INFO no spot '+id);continue}
        talk(id,sp,need-1000);const a=D.info().lastTalk||'';out.push('TALK '+id+': '+a);
        ck(id+' refuses a thin wallet',/Bấm L/.test(a),D.info());enter(6);
        ck(id+' not started',D.info().phase==='idle'&&!GH.state.paused,[D.info().phase,GH.state.paused]);
        talk(id,sp,need);ck(id+' opens with enough',!/Bấm L/.test(D.info().lastTalk||''),D.info().lastTalk);for(let i=0;i<14&&!D.info().cur;i++)enter(1);
        ck(id+' started',!!D.info().cur,D.info().phase);if(id==='ch5m24')ck('pipe is paid up front',s.money===0,s.money);
        if(id==='ch5m21'){const h=(6+GH.state.dayT*24)%24;ck('beer is an evening job',h>=17&&h<=23,h);s.money=100000;D.complete(id);st(5);ck('Dzo takes 90k',s.money===10000,s.money);ck('no pay toast',!T.some(t=>/Nhận được/.test(t)),T)}
      }
      D.reset&&D.reset();st(5);enter(12);
      s.health=100;s.fed=100;const h0=s.health;st(60*61);const fed0=s.fed;for(let i=0;i<60*300;i++)__step(1/60);
      ck('hunger sinks health',s.health<=fed0-25&&s.health>50,[h0,fed0,s.health,GH.state.paused]);
      ck('says so',T.some(t=>/Bụng Minh/.test(t)),T.slice(-5));
      s.health=s.fed-20;s._prevHp=s.health;const h1=s.health;st(60*25);ck('rest still heals up to the belly',s.health>h1+10&&s.health<=s.fed+.01,[h1,s.health,s.fed]);
      s.fed=20.5;s.health=20.5;st(60*20);ck('hunger never kills',s.health>=19.9&&!s.dead,[s.health]);
      return out.join('\\n')})()"""))
