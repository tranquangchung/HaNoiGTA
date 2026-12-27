# code32 item 1: light scrapes free (<~20 km/h), medium 2-3 HP, strong as before, 1.5 s immunity
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r=await g.js("""(async()=>{
      const m=await import(new URL('src/core/32_vehicles.js',document.baseURI).href);
      const hit=(st,p,v,k,x)=>{const s=(st.t=(st.t||0)+1);m.applyImpact({state:st,hud:null},p,{speed:v,kind:k||'wall',x:x||s,z:0});return +( (p.health===undefined?100:p.health) ).toFixed(2)};
      const o={};
      // tier table: light scrape must be 0 HP loss (fresh state+player per hit)
      const dmg=(v,k,x)=>{const st={};const p={health:100};hit(st,p,v,k,x);return +(100-p.health).toFixed(2)};
      o.s4=dmg(4);o.s55=dmg(5.5);o.s8=dmg(8);o.s10=dmg(10);o.s115=dmg(11.5);o.s20=dmg(20);
      // immunity: strong hit, +0.5 s far-away second hit free, +2.0 s third hits
      st={};p={health:100};const h1=100-hit(st,p,14,'wall',0);const h2=100-hit(st,p,14,'wall',500);const h3=100-hit(st,p,14,'wall',600);
      o.imm=[h1,+(h2-h1).toFixed(2),+(h3-h2).toFixed(2)];
      // prop scrape stays cheap
      o.prop7=dmg(7,'prop');
      return JSON.stringify(o);
    })()""")
    print('SCRAPE', r)
    try:
        import json as J
        d=J.loads(r)
        ck=lambda name,ok: print(('OK  ' if ok else 'FAIL')+' '+name)
        ck('s4 free', d['s4']==0); ck('s5.5 free', d['s55']==0)
        ck('s8 medium 2-3', 2<=d['s8']<=3); ck('s10 medium 2-3', 2<=d['s10']<=3)
        ck('s11.5 strong >=10', d['s115']>=10); ck('s20 strong ~25.5', abs(d['s20']-25.5)<0.5)
        ck('immune second hit', d['imm'][1]==0); ck('hurt after 1.5s', d['imm'][2]>=10)
        ck('prop cheap', d['prop7']<=1.2)
    except Exception as e: print('PARSE FAIL', e)
    await g.js("GH.hud.toast('Đâm vào vật cản: −11 máu','You hit something: −11 HP','#ff8a7a',{corner:true});GH.hud.toast('CSGT đang truy nã bạn!','Police are chasing!','#ff8a7a',{})")
    await asyncio.sleep(0.6); await g.shot('i32_scrape')