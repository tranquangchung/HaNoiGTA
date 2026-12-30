"""muoi_dua.py - mission 10 "Hop lop" (tro_muoidua.js): muoi dua tren mot chiec xe.
Default: choi cham (bot can bang) den quan + toc do khoi phuc + xuong/len xe + bo nhiem vu.
LAI=pha: full ga, khong can bang -> nhieu lan do, khong kem. ANH=1: anh man hinh."""
import os, sys, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched

async def snap(g, name):
    # dinh_tac-style: deterministic render via __step, no PERF_FREEZE (that gate
    # stalls rAF-driven load so window.ready never flips).
    await g.js("__render();__step(1/60);__render()")
    await g.shot(name)

SETUP = ("window.__run=false;GH.story.debug.load({introSeen:true,done:['ch2m9'],"
         "cardSeen:[1,2,3,4,5,6,7,8,9,10]});ghStart();"
         "window.TO=[];for(const k of ['toast']){const t0=GH.hud[k];"
         "GH.hud[k]=function(a){TO.push(a);return t0.apply(this,arguments)}}"
         "GH.story.debug.start('ch2m10');void 0")

DRV = ("window.__drv=(maxF,bad,brk,nop)=>{let k=0,ph='',log=[];"
       "for(;k<maxF;k++){const f=GH.story.debug.info(),c=__cur();if(!c){log.push('no cur @'+k);break}"
       "const s=c.st;"
       "if(f.phase==='talk'||f.phase==='post'){PILOT.relAll();PILOT.uiTick();__step(1/60);continue}"
       "if(s.phase!==ph){log.push(ph+'->'+s.phase+'@'+(k/60).toFixed(0)+'s');ph=s.phase}"
       "if(brk&&eval(brk))break;"
       "if(!nop)PILOT.policy.ch2_hoplop(c,{bad:bad});__step(1/60)}"
       "const s=__cur()?__cur().st:{};const i=GH.story.debug.info();"
       "return JSON.stringify({ph,crashes:s.crashes||0,remain:s.remain,k:(k/60).toFixed(0)+'s',"
       "log:log.slice(-10),done:i.done.includes('ch2m10'),phase:i.phase})};void 0")

async def run(g):
    ANH = os.environ.get('ANH') == '1'
    BAD = 'true' if os.environ.get('LAI') == 'pha' else 'false'
    await patched(g, os.environ['GAME'])
    print('boot OK', flush=True)
    await g.js(SETUP)
    print('start OK', await g.js("GH.story.debug.info().phase"), flush=True)
    await g.js(DRV)
    if ANH:
        # 1. len xe: bo qua Enter (nop), cho 3+ dau ngoi
        print('KQ 1_len', await g.js("window.__drv(3000,false,\"s.phase==='board'&&s.kids.filter(p=>p.st==='seat').length>=3\",true)"))
        await snap(g, '1_len_xe')
        # 2. chay thang: ride, con 1 duong, lean nho
        print('KQ 2_thang', await g.js("window.__drv(7000,false,\"s.phase==='ride'&&(s.remain||0)<250&&(s.remain||0)>10&&Math.abs(s.lean)<0.12\",false)"))
        await snap(g, '2_chay_thang')
        # 3. nghiêng: ép lean 0.42 rad (~24°) roi chup
        await g.js("(()=>{const s=__cur().st;s.lean=0.42;__step(1/60);__step(1/60)})()")
        await snap(g, '3_nghieng')
        # 4. do: ép lean qua 35°, cho văng + đáp đất
        print('KQ 4_do', await g.js("(()=>{const s=__cur().st;s.lean=0.7;for(let i=0;i<45;i++)__step(1/60);return s.phase+' nt='+s.nt.toFixed(1)})()"))
        await snap(g, '4_do_xe')
        # 5. toi quan
        print('KQ 5_den', await g.js("window.__drv(7000,false,\"s.phase==='den'\",false)"))
        await snap(g, '5_toi_quan')
        return
    if BAD == 'true':
        r = await g.js("window.__drv(5400,true,\"s.phase==='nga'&&s.crashes>=4\",false)")
        print('KQ bad', r)
        print('KQ toast', await g.js("JSON.stringify(TO.slice(-3))"))
        return
    # ---- chạy chậm tới nơi ----
    r = await g.js("window.__drv(7000,false,'false',false)")
    print('KQ win', r)
    # toc do xe khoi phuc sau nhiem vu (vuot VCAP 9.7)
    print('KQ tocdo', await g.js("(()=>{PILOT.relAll();PILOT.hold('ArrowUp',1);let mx=0;"
          "for(let i=0;i<600;i++){__step(1/60);mx=Math.max(mx,GH.player.state.speed||0)}"
          "PILOT.relAll();return mx.toFixed(1)})()"))
    # ---- choi lan 2 + xuong/len xe giua duong ----
    await g.js("GH.story.debug.reset();GH.story.debug.start('ch2m10');void 0")
    r = await g.js("window.__drv(2000,false,\"s.phase==='ride'&&(s.remain||0)<250\",false)")
    print('KQ lan2', r)
    # FPS khi 11 người trên xe
    print('KQ fps', await g.js("(()=>{const t0=performance.now();for(let i=0;i<300;i++)__step(1/60);"
          "return ((performance.now()-t0)/300).toFixed(2)+' ms/step'})()"))
    # xuong xe (dung yen) -> treo lai
    print('KQ xuong', await g.js("(()=>{PILOT.relAll();PILOT.hold('Space',1);for(let i=0;i<180;i++)__step(1/60);"
          "PILOT.hold('Space',0);PILOT.tapE();for(let i=0;i<60;i++)__step(1/60);"
          "return JSON.stringify({onFoot:GH.player.state.onFoot,pax:__pax().map(p=>p.st)})})()"))
    print('KQ lenlai', await g.js("(()=>{for(let i=0;i<30&&GH.player.state.onFoot;i++){PILOT.tapE();__step(1/60)}"
          "return JSON.stringify({onFoot:GH.player.state.onFoot})})()"))
    r = await g.js("window.__drv(1500,false,\"s.phase==='ride'&&__cur().st.kids.every(p=>p.st==='seat')\",false)")
    print('KQ saulen', r)
    # ---- bo nhiem vu giua duong: cleanup sach se ----
    print('KQ bo', await g.js("(()=>{GH.story.debug.fail();for(let i=0;i<30;i++)__step(1/60);"
          "const i=GH.story.debug.info();return JSON.stringify({phase:i.phase,pax:__pax().length,"
          "beacons:GH.story.debug.beacons().length})})()"))
    print('KQ cuoi', await g.js("JSON.stringify([GH.story.debug.info().phase,!!GH.freeCam])"))