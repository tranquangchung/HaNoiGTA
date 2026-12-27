# logic_a_test.py — VIEC code64: audit missions 1–25.
# Part A: data tables vs what the dialogue/objectives say (read-only, in-game data).
# Part B: real runs — m23 closes its book at 18:20; m16 pays once; m25 fine clamped
# to the wallet (broke & 50k cases) and the xe om fare really charged (40k→10k).
import os
from lib import *

PRE = ("window.__run=false;ghStart();"
       "try{localStorage.setItem('hn_c46_gaptut','1')}catch(e){};"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};"
       "for(let i=0;i<30;i++)__step(1/60)")

SETUP = (
 "const D=GH.story.debug,P=GH.player,s=P.state,out=[],T=[];"
 "const _t=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return _t.apply(this,arguments)};"
 "const ck=(n,ok,x)=>out.push((ok?'PASS ':'FAIL ')+n+(ok?'':' '+JSON.stringify(x)));"
 "const st=n=>{for(let i=0;i<n;i++)__step(1/60)};"
 "const enter=n=>{for(let i=0;i<n;i++){PILOT.tap('Enter');PILOT.frames(.4);st(3)}};"
 "const ids=[];for(let c=1;c<=10;c++)for(let m=1;m<=5;m++)ids.push('ch'+c+'m'+((c-1)*5+m));"
 "const before=id=>{for(let i=0;i<20&&D.info().phase!=='idle'&&!D.info().cur;i++)enter(1);D.reset();enter(3);"
 "D.load({done:ids.slice(0,ids.indexOf(id)),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});st(30);enter(3);"
 # mounted player state syncs back from the vehicle every frame (30_player.js:1718),
 # so a teleport while riding snaps straight back — always dismount before talk() teleports
 "if(s.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(10);}};"
 "if(s.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40);}"
 "const hour=h=>{GH.state.dayT=((h-6)+24)%24/24;GH.state.clockRate=1;st(2)};"
 "const talk=(id,spot,money,h)=>{before(id);hour(h);const p=D.resolveSpot(spot);P.teleport(p.x+1.5,p.z+1.5,0);st(30);s.money=money;PILOT.tap('KeyQ');st(3);PILOT.frames(.3)};"
 "const started=()=>{for(let i=0;i<14&&!D.info().cur;i++)enter(1);return !!D.info().cur};"
 "const S=()=>window.__cur()&&window.__cur().st;"
 "const adv=(pred,max)=>{for(let i=0;i<(max||80)&&!pred();i++){PILOT.tap('Enter');PILOT.frames(.25);st(4)}};"
 "const pickRoute=route=>{const q=S();for(let i=0;i<100;i++){if(!q||q.phase!=='ask')return q?q.phase:'?';"
 "if(GH.state.paused){PILOT.tap('Enter');PILOT.frames(.25);st(3);"
 "if(document.body.classList.contains('st-ask')&&q.optsNow){const k=q.optsNow.findIndex(c=>c.route===route);if(k>=0){PILOT.tap('Digit'+(k+1));PILOT.frames(.25);st(3)}}}"
 "else st(20)}};"
 # mount the player's own scooter: park it under the player, then attach (same trick
 # story.js:1611 uses to bring the bike along)
 "const ride=()=>{const sv=GH.startVehicle;if(!sv||!sv.state)return false;"
 "if(s.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(10);}"
 "const ps=P.state;sv.state.x=ps.x;sv.state.z=ps.z;sv.state.heading=ps.heading||0;sv.state.speed=0;sv.state.vx=0;sv.state.vz=0;"
 "P.attachVehicle(sv,{keepCam:true});st(3);return !ps.onFoot&&!!ps.vehicle};"
 "const driveTo=cp=>{const sv=GH.startVehicle;sv.state.x=cp.x;sv.state.z=cp.z;st(4);for(let i=0;i<30&&!S().caught;i++)st(1);return !!(S()&&S().caught)};"
)
def JS(body): return "(()=>{" + SETUP + body + "})()"

DATA = """
      const H=window.__HN_STORY__,M={};
      for(const c of H.CHAPTERS.slice(0,5))for(const m of c.missions)M[m.num]=m;
      const pm=n=>M[n].params||{};
      ck('m1 3 banh mi / 3 customers',pm(1).count===3&&pm(1).customers.length===3);
      ck('m2 3 legs, exactly one ok reply each',pm(2).legs===3&&M[2].choices.length===3&&M[2].choices.every(a=>a.filter(x=>x.ok).length===1));
      ck('m3 hold 1.5s touchR 1.0',pm(3).hold===1.5&&pm(3).touchR===1.0);
      ck('m4 5 crossings',pm(4).need===5);
      ck('m5 600s, tip 500k, 5 quirks',pm(5).time===600&&pm(5).tip===500000&&M[5].quirks.length===5);
      ck('m6 broth params pay 100k',pm(6).pay===100000);
      ck('m7 4 chairs',pm(7).chairs0===4);
      ck('m8 60s holdNeed 2.0, 3 stalls',pm(8).time===60&&pm(8).holdNeed===2.0&&pm(8).offs.length===3);
      ck('m9 5 turns',pm(9).turns===5);
      ck('m10 total 10 = shops 3+3+2+2',pm(10).total===10&&pm(10).shops.reduce((a,x)=>a+x.n,0)===10);
      ck('m11 150s tipBase 60k',pm(11).time===150&&pm(11).tipBase===60000);
      ck('m12 3 strikes 3 checkpoints',pm(12).strikes===3&&pm(12).cpN===3);
      ck('m13 stopHold 1.0',pm(13).stopHold===1.0);
      ck('m14 lostHold 15',pm(14).lostHold===15);
      ck('m15 kem 10k, 16 waypoints',pm(15).kemPrice===10000&&pm(15).wps===16);
      ck('m16 reward 50k -> engine pay 50k',M[16].reward===50000&&M[16].pay===50000);
      ck('m17 reward 70k',M[17].reward===70000);
      ck('m18 7 potholes',pm(18).holes===7);
      ck('m19 540s hoso, reward 60k inert (pay 0)',pm(19).time===540&&M[19].hoso===true&&M[19].reward===60000&&M[19].pay===0);
      ck('m20 maxMiss 3',pm(20).maxMiss===3);
      ck('m21 cost 90k, 5 cups, evening 17-23@19',M[21].cost===90000&&pm(21).cups===5&&JSON.stringify(H.HOURS.ch5m21)==='[17,23,19]');
      ck('m22 need=stake 50k odds 9 4 cps lapT 150 loseP .95',M[22].need===50000&&pm(22).stake===50000&&pm(22).odds===9&&pm(22).cps===4&&pm(22).lapT===150&&pm(22).loseP===0.95);
      ck('m23 need=bet 20k result 37 draw 18.5 gate 18.25',M[23].need===20000&&pm(23).bet===20000&&pm(23).result==='37'&&pm(23).drawHour===18.5&&H.GATES.ch5m23.after===18.25);
      ck('m24 need=fee 10k, 4 pipes',M[24].need===10000&&M[24].fee===10000&&pm(24).pipes===4);
      ck('m25 omFee 30k = offNeed, fine 100k, walk/drive free',pm(25).omFee===30000&&pm(25).fine===100000&&pm(25).choices.find(c=>c.route==='om').offNeed===30000&&pm(25).choices.filter(c=>c.route!=='om').every(c=>c.offNeed==null));
      ck('text=m21 says 5 coc = cups 5',/5 cốc/.test(M[21].objective.vi));
      ck('text=m22 4 markers & one-for-nine',/4 cột mốc/.test(M[22].objective.vi)&&/một ăn chín/.test(M[22].intro[0].vi));
      ck('text=m24 4 điếu & 10 nghìn = pipes/fee',/4 điếu/.test(M[24].objective.vi)&&/10 nghìn/.test(M[24].intro[2].vi));
      ck('text=m23 board says 18:15 / 18:30',/18:15/.test(M[23].giver.objVi)&&/18:30/.test(M[23].giver.objVi));
      const PAID=['ch1m1','ch1m2','ch1m5','ch2m6','ch3m11','ch3m12','ch3m13','ch4m16','ch4m17','ch4m18','ch4m20'];
      const all={};for(const c of H.CHAPTERS.slice(0,5))for(const m of c.missions)all['ch'+c.id+'m'+m.num]=m;
      ck('non-hired missions among 1-25 pay nothing (reward fields inert)',ids.slice(0,25).filter(i=>!PAID.includes(i)).every(i=>all[i].pay===0));
      out.push('INFO m1: success line says ' + (/20k/.test(M[1].success[0].vi) ? '20k' : '?') + ' but engine pays ' + M[1].pay + ' (story.js default — report item)');
      const p1=out.filter(x=>x.startsWith('PASS')).length,f1=out.filter(x=>x.startsWith('FAIL')).length;
      return out.join('\\n')+'\\n== partA: '+p1+'/'+(p1+f1)+' PASS'"""

GATE = """
      before('ch5m23');hour(18+1/3);
      const sp=D.resolveSpot('sode');P.teleport(sp.x+1.5,sp.z+1.5,0);st(30);s.money=20000;
      PILOT.tap('KeyQ');st(3);PILOT.frames(.3);
      const t=D.info().lastTalk||'';
      ck('m23 refused after the 18:15 book-close',/Quá 6 giờ 15/.test(t),t.slice(0,120));
      ck('m23 refusal: no start, no cost',!D.info().cur&&s.money===20000,[D.info().cur,s.money]);
      // m16 pays once: fresh save +50k, then a save that already has it paid +0
      before('ch4m16');hour(8);s.money=0;
      D.complete('ch4m16');st(10);
      ck('m16 first win pays 50k',s.money===50000,s.money);
      before('ch4m16');
      D.load({done:ids.slice(0,ids.indexOf('ch4m16')).concat(['ch4m16']),paid:['ch4m16'],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});st(30);hour(8);s.money=0;
      D.complete('ch4m16');st(10);
      ck('m16 replay pays nothing (paid once per mission)',s.money===0,s.money);
      const p=out.filter(x=>x.startsWith('PASS')).length,f=out.filter(x=>x.startsWith('FAIL')).length;
      return out.join('\\n')+'\\n== partB0: '+p+'/'+(p+f)+' PASS'"""

M25A = """
      // m25 broke: drive home, get caught — the fine must clamp to the empty wallet
      T.length=0;
      talk('ch5m25','tahien',0,23);
      ck('m25 starts with an empty wallet',started(),D.info().phase);
      const ph=pickRoute('drive');
      ck('m25 picked drive',ph==='drive',ph);
      ck('m25 on the scooter',ride(),null);
      const q=S();
      ck('m25 checkpoint placed',!!(q&&q.cp),q&&{x:q.cp&&Math.round(q.cp.x),z:q.cp&&Math.round(q.cp.z)});
      ck('m25 caught at the breathalyser',driveTo(q.cp),null);
      ck('m25 broke: st.fine clamped to 0',S().fine===0,S().fine);
      ck('m25 broke: wallet stays 0',s.money===0,s.money);
      adv(()=>!GH.state.paused);   // close the CSGT talk -> after() toast
      ck('m25 broke: toast honest, never claims 100k',T.some(t=>/ví không còn đồng nào/.test(t))&&!T.some(t=>/100k/.test(t)),T.slice(-4));
      // m25 with 50k: fine = min(100k, 50k) = 50k, wallet drained to 0.
      // Leave the CSGT talk OPEN here so the snap below shows the checkpoint scene.
      T.length=0;
      talk('ch5m25','tahien',50000,23);
      ck('m25 restarts with 50k',started()&&s.money===50000,[D.info().cur,s.money]);
      pickRoute('drive');ride();
      const q2=S();
      ck('m25 50k: caught again',driveTo(q2.cp),null);
      ck('m25 50k: st.fine = 50k',q2.fine===50000,q2.fine);
      ck('m25 50k: wallet drained to 0',s.money===0,s.money);
      const p=out.filter(x=>x.startsWith('PASS')).length,f=out.filter(x=>x.startsWith('FAIL')).length;
      return out.join('\\n')+'\\n== partB1: '+p+'/'+(p+f)+' PASS'"""

M25B = """
      adv(()=>!GH.state.paused);   // close the talk left open by partB1
      ck('m25 50k: toast says mất 50k',T.some(t=>/mất 50k/.test(t)),T.slice(-4));
      // m25 xe om: 40k in the wallet, the 30k fare must really be charged on arrival
      T.length=0;
      talk('ch5m25','tahien',40000,23);
      ck('m25 om run starts',started(),D.info().phase);
      const ph=pickRoute('om');
      ck('m25 picked xe om',ph==='om',ph);
      const q=S();
      P.teleport(q.driver.position.x+1,q.driver.position.z+1,0);st(10);
      ck('m25 om: driver reached -> board',q.phase==='board'||q.phase==='ride',q.phase);
      adv(()=>q.phase==='ride');
      ck('m25 om: riding',q.phase==='ride',q.phase);
      st(60*10);   // rideT is 9 s
      ck('m25 om: home',q.phase==='home',q.phase);
      adv(()=>!GH.state.paused);   // home talk -> after(): -30k, succeed
      ck('m25 om: fare charged 40k-30k=10k',s.money===10000,s.money);
      ck('m25 om: toast says 30k',T.some(t=>/Trả tiền xe ôm: 30k/.test(t)),T.slice(-4));
      const p=out.filter(x=>x.startsWith('PASS')).length,f=out.filter(x=>x.startsWith('FAIL')).length;
      return out.join('\\n')+'\\n== partB2: '+p+'/'+(p+f)+' PASS'"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    print(await g.js(JS(DATA)))
    print(await g.js(JS(GATE)))
    print(await g.js(JS(M25A)))
    await snap(g, 'logic_a_caught')
    print(await g.js(JS(M25B)))