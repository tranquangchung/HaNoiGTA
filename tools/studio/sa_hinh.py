"""sa_hinh.py: mission 34, the riding test. LAI=gioi rides the lane, LAI=pha rides straight; ANH=1 takes pictures."""
import os
async def run(g):
    ANH = os.environ.get('ANH') == '1'
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch7m33'],cardSeen:[1,2,3,4,5,6,7,8,9,10]});ghStart();
window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};window.W=ms=>new Promise(r=>setTimeout(r,ms));window.PH=()=>GH.story.debug.info().phase;window.S9=()=>GH.story.debug.state()||{};
window.KEY=(c,t)=>window.dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));window.HD={};window.HOLD=(c,on)=>{on=!!on;if(!!HD[c]===on)return;HD[c]=on;KEY(c,on?'keydown':'keyup')};
window.ENT=()=>{KEY('Enter','keydown');KEY('Enter','keyup')};window.TO=[];const t0=GH.hud.toast;GH.hud.toast=function(a){TO.push(a);return t0.apply(this,arguments)};void 0""")
    print('KQ start', await g.js("GH.story.debug.start('ch7m34')"))
    await g.js("GH.player.teleport(-95,-568,1.57);ST(30);__render();void 0")
    print('KQ san', await g.js("JSON.stringify([S9().phase,S9().pts,GH.player.state.onFoot,Math.round(GH.player.state.x),Math.round(GH.player.state.z),TO.slice(-2)])"))
    await g.js("GH.player.teleport(-90.5,-568,1.57);ST(3);void 0")
    if ANH:
        await g.js("for(let i=0;i<4;i++){ST(8);__render()}void 0"); await g.shot('1_dau')
        await g.js("GH.freeCam={p:[-112,34,-556],l:[-68,0,-556]};for(let i=0;i<3;i++){ST(1);__render()}void 0"); await g.shot('2_tren')
        await g.js("GH.freeCam=null;void 0")
    R = """(()=>{const V=%f,B=%d,LIM=%d;let worst=0,k=0;for(;k<LIM;k++){const s=S9();if(PH()==='talk'){ENT();ST(2);continue}if(s.phase!=='run'||PH()!=='active')break;if(%d&&s.i>=%d)break;
const p=GH.player.state,v=p.vehicle?p.vehicle.state:p;let e=Math.atan2(s.aimX-v.x,s.aimZ-v.z)-v.heading;while(e>Math.PI)e-=6.28318;while(e<-Math.PI)e+=6.28318;
HOLD('ArrowUp',Math.abs(v.speed)<V);HOLD('Space',Math.abs(v.speed)>V+1.2);HOLD('ArrowLeft',!B&&e>.05);HOLD('ArrowRight',!B&&e<-.05);ST(1)}
return JSON.stringify([PH(),S9().phase,S9().pts,S9().i,S9().tries,S9().errs,+(k/60).toFixed(0)+'s',TO.slice(-3)])})()"""
    if os.environ.get('LAI') == 'pha':
        print('KQ pha', await g.js(R % (11, 1, 5000, 0, 0))); return
    v = float(os.environ.get('V', '3.6'))
    if ANH:
        for n, i in (('3_so8', 130), ('4_hep', 420), ('5_coc', 540), ('6_go', 760)):
            print('KQ', n, await g.js(R % (v, 0, 5000, 1, i))); await g.js("for(let i=0;i<3;i++){ST(1);__render()}void 0"); await g.shot(n)
        return
    print('KQ chay', await g.js(R % (v, 0, 9000, 0, 0)))
    await g.js("for(const c in HD)HOLD(c,0)")
