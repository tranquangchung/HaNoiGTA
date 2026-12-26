# Only the 16 whitelisted jobs pay (code45 VIEC #1); a toast says "Nhận được X" (no +); pay once
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    raw=await g.js("""(()=>{try{const st=n=>{for(let i=0;i<n;i++)__step(1/60)},s=GH.player.state,D=GH.story.debug,all=__HN_STORY__.CHAPTERS.flatMap(c=>c.missions),PAID=['ch1m1','ch1m2','ch1m5','ch2m6','ch3m11','ch3m12','ch3m13','ch4m16','ch4m17','ch4m18','ch4m20','ch6m27','ch7m31','ch8m36','ch8m39','ch10m48'],R={so:all.length,tra:all.filter(m=>m.pay>0).length,khong:all.filter(m=>!PAID.includes(m.id)&&m.pay>0).length,so16:PAID.filter(id=>{const m=all.find(x=>x.id===id);return m&&m.pay>0}).length,lan:[],loi:[]};
      const T=[];const o=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return o.apply(this,arguments)};
      const win=()=>{const m0=s.money||0;st(60);if(s.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40)}D.start('ch1m1');for(let i=0;i<20;i++){PILOT.frames(.3);PILOT.tap('Enter');st(3)}st(90);
        for(const p of D.state().stops){s.x=p.x;s.z=p.z;s.rx=p.x;s.rz=p.z;s.vx=s.vz=0;for(let i=0;i<20;i++){st(6);PILOT.frames(.1)}}
        for(let i=0;i<60&&D.info().phase!=='idle';i++){for(let q=0;q<8;q++)PILOT.frames(.4);const b=document.body.innerText.match(/Cô Lụa thưởng thêm[^\\n]*/g);if(b)R.loi.push(...b);PILOT.tap('Enter');st(3)}
        R.lan.push((s.money||0)-m0)};win();win();R.loi=[...new Set(R.loi)].slice(0,3);R.toast=T.filter(t=>/^Nhận được /.test(t));return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('PAY',raw); r=json.loads(raw) if str(raw).startswith('{') else None
    print('== pay: %s'%('PASS' if r and r['so']==50 and r['tra']==16 and r['khong']==0 and r['so16']==16 and r['lan']==[100000,0] and len(r['toast'])==1 and not any('+' in t for t in r['toast']) and r['loi'] else 'FAIL'))
    await g.js("window.__run=true;PILOT.tap('KeyL')"); await asyncio.sleep(1.5); await g.shot('nk')
