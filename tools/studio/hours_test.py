# ch5m23 "Giấc mơ số đề" giờ lên giờ: ghi đề 17:00 được nhận, đến 18:20 bị từ chối
# (khóa sổ 18:15), số về đúng lúc 18:30 trên đồng hồ game, clockRate trả về 1 sau ra số.
import os
from lib import *
PRE=("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
     "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<30;i++)__step(1/60);"
     "window.__chu=[];new MutationObserver(L=>{for(const m of L)for(const e of m.addedNodes)if(e.classList&&e.classList.contains('sh-toast'))setTimeout(()=>__chu.push(e.innerText.split('\\n')[0]),0)}).observe(document.body,{childList:true,subtree:true})")
SETUP=("const D=GH.story.debug,P=GH.player,s=GH.player.state,out=[],ck=(n,ok,x)=>out.push((ok?'PASS ':'FAIL ')+n+(ok?'':' '+JSON.stringify(x)));"
       "const st=n=>{for(let i=0;i<n;i++)__step(1/60)};const hr=()=>(6+GH.state.dayT*24)%24;"
       "const enter=n=>{for(let i=0;i<n;i++){PILOT.tap('Enter');PILOT.frames(.4);st(3)}};"
       "const ids=[];for(let c=1;c<=10;c++)for(let m=1;m<=5;m++)ids.push('ch'+c+'m'+((c-1)*5+m));"
       "const load=id=>{D.reset();enter(3);D.load({done:ids.slice(0,ids.indexOf(id)),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});st(30);enter(3)};"
       "const sp=D.resolveSpot('sode');"
       "if(P.state.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40);}")
def JS(body): return "(()=>{" + SETUP + body + "})()"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would answer instead of the seller
    # 1) đến 18:20: sạp đã khóa sổ (18:15) — từ chối, không mất tiền, nhiệm vụ không start
    print(await g.js(JS("""
      load('ch5m23');GH.state.dayT=(18+1/3-6)/24;
      P.teleport(sp.x+1.5,sp.z+1.5,0);st(30);s.money=20000;
      ck('objective line has reminder',/Nhận ghi đến 18:15, 18:30 ra số/.test(D.info().obj||''),D.info().obj);
      PILOT.tap('KeyQ');st(3);PILOT.frames(.3);
      const t=D.info().lastTalk||'';
      ck('seller refuses after 18:15',/Quá 6 giờ 15, khóa sổ rồi cháu ơi! Mai quay lại, nhớ mơ sẵn nhé!/.test(t),t.slice(0,160));
      ck('refusal repeats the hours',/Nhận ghi đến 18:15, 18:30 ra số/.test(t),t.slice(0,240));
      enter(6);
      ck('refusal does not start the mission',!D.info().cur&&D.info().phase==='idle',[D.info().cur,D.info().phase]);
      ck('refusal costs nothing',s.money===20000,s.money);
      return out.join('\\n')""")))
    # 2) ghi đề lúc 17:00: chọn 73, đồng hồ chạy nhanh về 18:30
    print(await g.js(JS("""
      load('ch5m23');GH.state.dayT=(17-6)/24;
      P.teleport(sp.x+1.5,sp.z+1.5,0);st(30);s.money=20000;
      PILOT.tap('KeyQ');st(3);PILOT.frames(.3);
      for(let i=0;i<14&&!D.info().cur;i++)enter(1);
      ck('bet at 17:00 starts the mission',!!D.info().cur&&hr()>=15&&hr()<18.25,[D.info().cur,hr()]);
      let picked=false;
      for(let i=0;i<60&&!picked;i++){PILOT.tap('Enter');PILOT.frames(.2);PILOT.tap('Digit1');st(2);picked=!!(D.state()&&D.state().phase==='draw')}
      ck('picked number, phase=draw',picked,[picked,D.state()&&D.state().phase]);
      ck('bet taken from wallet',s.money===0,s.money);
      ck('clock runs fast toward 18:30',(GH.state.clockRate||1)>=2,GH.state.clockRate);
      return out.join('\\n')""")))
    # 3) giữa lúc chờ: đồng hồ đã đi thật từng chút (150 bước ~17:45), chụp ảnh
    await g.js("for(let i=0;i<150;i++)__step(1/60)")
    print('waiting hour:', await g.js("(6+GH.state.dayT*24)%24"))
    await snap(g, 'hours_waiting')
    # 4) đúng 18:30 số về: thoại "18:30 — Về 37!...", clockRate về 1
    print(await g.js(JS("""
      let g2=0;while((D.state()||{}).phase==='draw'&&g2++<600)__step(1/60);
      const h=hr();
      ck('draw lands at 18:30',h>=18.5&&h<=18.55,h);
      ck('clock rate restored to 1',GH.state.clockRate===1,GH.state.clockRate);
      ck('mission moved to debt phase',(D.state()||{}).phase==='debt',D.state()&&D.state().phase);
      return out.join('\\n')""")))
    # toast do MutationObserver + setTimeout push — phải đợi hết evaluate đồng bộ
    import asyncio
    await asyncio.sleep(0.3)
    # Digit1 picks the FIRST shuffled option — 73 or not, the toast must carry "18:30 — "
    print(await g.js("""(()=>{const T=window.__chu||[];const j=T.join('|');return [
      (/18:30 — Về 37! Minh đánh 73\\. Đúng cả hai số, chỉ sai thứ tự/.test(j)||/18:30 — Về 37\\. Trượt rồi/.test(j)?'PASS ':'FAIL ')+'draw toast prefixed 18:30 '+JSON.stringify(T.filter(t=>/18:30/.test(t))),
      (/Ghi rồi nhé\\. 6 giờ rưỡi ra số/.test(j)?'PASS ':'FAIL ')+'seller said wait for the draw'].join('\\n')})()"""))
    await snap(g, 'hours_draw')