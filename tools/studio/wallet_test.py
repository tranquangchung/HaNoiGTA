# Missions that cost money need the money first; the table is really paid for; hunger sinks the belly (VIEC code51: HP only drains at fed<=0).
import os
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();try{localStorage.setItem('hn_c46_gaptut','1')}catch(e){};while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<30;i++)__step(1/60)")
    print(await g.js("""(()=>{const D=GH.story.debug,P=GH.player,s=P.state,out=[];const st=n=>{for(let i=0;i<n;i++)__step(1/60)};const ck=(n,ok,x)=>out.push((ok?'PASS ':'FAIL ')+n+(ok?'':' '+JSON.stringify(x)));
      const T=[],o=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return o.apply(this,arguments)};
      const enter=n=>{for(let i=0;i<n;i++){PILOT.tap('Enter');PILOT.frames(.4);st(3)}};
      const ids=[];for(let c=1;c<=10;c++)for(let m=1;m<=5;m++)ids.push('ch'+c+'m'+((c-1)*5+m));
      const before=id=>{for(let i=0;i<20&&D.info().phase!=='idle'&&!D.info().cur;i++)enter(1);D.reset();enter(3);D.load({done:ids.slice(0,ids.indexOf(id)),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});st(30);enter(3)};
      if(s.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40)}
      const spOf=id=>(window.__HN_STORY__?JSON.stringify(window.__HN_STORY__).match(new RegExp(id+'.*?"spot":"(\\\\w+)"'))||[]:[])[1];
      // hour: put the clock INSIDE the job's window — GATES/HOURS run before the need check.
      // clockRate must go back to 1: a previous mission's HOURS jump can leave it fast-
      // forwarding, which races the clock past gates within a few steps.
      const talk=(id,spot,money,hour)=>{before(id);if(hour!=null){GH.state.dayT=((hour-6)+24)%24/24;GH.state.clockRate=1;st(2)}const p=D.resolveSpot(spot);P.teleport(p.x+1.5,p.z+1.5,0);st(30);s.money=money;PILOT.tap('KeyQ');st(3);PILOT.frames(.3)};
      for(const [id,spot,need,hour] of [['ch5m21','tahien',90000,19],['ch5m22','phoco',50000,20],['ch5m23',null,20000,17],['ch5m24',null,10000,22],['ch9m43','chuabinh',80000,16]]){
        const sp=spot||spOf(id);
        if(!sp){out.push('INFO no spot '+id);continue}
        talk(id,sp,need-1000,hour);const a=D.info().lastTalk||'';out.push('TALK '+id+': '+a);
        ck(id+' refuses a thin wallet',/Bấm L/.test(a),D.info());enter(6);
        ck(id+' not started',D.info().phase==='idle'&&!GH.state.paused,[D.info().phase,GH.state.paused]);
        talk(id,sp,need,hour);ck(id+' opens with enough',!/Bấm L/.test(D.info().lastTalk||''),D.info().lastTalk);for(let i=0;i<14&&!D.info().cur;i++)enter(1);
        ck(id+' started',!!D.info().cur,D.info().phase);if(id==='ch5m24')ck('pipe is paid up front',s.money===0,s.money);
        if(id==='ch5m21'){const h=(6+GH.state.dayT*24)%24;ck('beer is an evening job',h>=17&&h<=23,h);s.money=100000;D.complete(id);st(5);ck('Dzo takes 90k',s.money===10000,s.money);ck('no pay toast',!T.some(t=>/Nhận được/.test(t)),T)}
      }
      // ch5m25: code46 removed the 30k entry gate — an empty wallet may still start (walking home is free)
      talk('ch5m25',spOf('ch5m25'),0,23);
      ck('ch5m25 opens with an empty wallet (entry gate removed)',!/Bấm L/.test(D.info().lastTalk||''),D.info().lastTalk);
      for(let i=0;i<14&&!D.info().cur;i++)enter(1);
      ck('ch5m25 started broke',!!D.info().cur,D.info().phase);
      // the motorbike-taxi choice must show as locked (offNeed 30000 > 0)
      for(let i=0;i<60&&!/không đủ tiền xe ôm/.test(document.body.textContent);i++){PILOT.tap('Enter');st(30)}
      ck('ch5m25 xe ôm choice locked when broke',/không đủ tiền xe ôm/.test(document.body.textContent),null);
      // ch7m32: no entry need anymore — the bet is settled in-mission, empty wallet may start
      talk('ch7m32',spOf('ch7m32'),0,19);
      ck('ch7m32 opens with an empty wallet (bet is in-mission)',!/Bấm L/.test(D.info().lastTalk||''),D.info().lastTalk);
      for(let i=0;i<14&&!D.info().cur;i++)enter(1);
      ck('ch7m32 started broke',!!D.info().cur,D.info().phase);
      D.reset&&D.reset();st(5);enter(12);
      // VIEC code51: re-mark ch1m1 done so the newbie floor (40) is off and the
      // belly can actually sink to 0 in the checks below (NOT all ids — that
      // would trip the ending and pause the world)
      D.load({done:ids.slice(0,ids.indexOf('ch5m21')),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});st(30);
      s.health=100;s.fed=100;st(60*61);const fed1=s.fed;for(let i=0;i<60*300;i++)__step(1/60);
      // VIEC code51: rate is 1/10.5 per second — 61 s sinks ~5.8, not to 70
      ck('hunger sinks the belly, HP untouched while fed>0',fed1<97&&fed1>92&&s.health===100,[fed1,s.health,GH.state.paused]);
      ck('says so',T.some(t=>/Bụng Minh/.test(t)),T.slice(-5));
      s.fed=25;s.health=50;s._prevHp=50;const h1=s.health;st(60*25);ck('fed above 20: rest heals to full',s.health>h1+10&&s.health<=100,[h1,s.health,s.fed]);
      s.fed=15;s.health=50;s._prevHp=50;const h2=s.health;st(60*20);ck('weak belly (fed<=20) stops rest regen',s.health<=h2+.01&&!s.dead,[h2,s.health]);
      s.fed=0.2;s.health=5;s._prevHp=5;st(60*3);ck('empty belly drains HP (faint near)',s.health<5&&s.health>0&&!s.dead,[s.health,s.fed]);
      return out.join('\\n')})()"""))
