"""goat_ai_noi.py: mission 9 = two lines, the silent stool jump with a big SIUUU, three lines, penalties, ending."""
import os
async def run(g):
    SHOT = os.environ.get('ANH') == '1'
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3','ch1m4','ch1m5','ch2m6','ch2m7','ch2m8'],cardSeen:[1,2,3]});ghStart();
window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};window.T=id=>(document.getElementById(id)||{}).textContent||'';window.W=ms=>new Promise(r=>setTimeout(r,ms));
window.KEY=(c,t)=>{for(const k of t?[t]:['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(k,{code:c,key:c,bubbles:true}))};
window.S9=()=>GH.story.debug.state()||{};window.PH=()=>GH.story.debug.info().phase;window.VO=()=>{const v=GH.addons.find(a=>a.id==='voice');return v&&v.has(T('st-d-sp'),window.FULL||'')};
window.SAID=[];window.READ=()=>{KEY('Enter');const x=T('st-d-sp')+': '+T('st-d-tx');if(PH()==='talk'&&SAID[SAID.length-1]!==x){SAID.push(x);SAID.vo=(SAID.vo||[]);SAID.vo.push(GH.addons.find(a=>a.id==='voice').has(T('st-d-sp'),T('st-d-tx')))}};void 0""")
    print('KQ start', await g.js("(async()=>{const r=GH.story.debug.start('ch2m9');await W(1500);ST(2);for(let i=0;i<3;i++){ST(8);__render()}return JSON.stringify([r,!!(GH.freeCam&&GH.freeCam.goat),PH(),S9().act])})()"))
    if SHOT: await g.shot('1_ri')
    print('KQ row', await g.js("""(async()=>{READ();for(let i=0;i<100&&S9().part==='row';i++){READ();ST(2);await 0}
for(let i=0;i<3;i++){ST(8);__render();}return JSON.stringify([S9().part,S9().act,PH(),SAID])})()"""))
    if SHOT: await g.shot('2_nhay')
    print('KQ siu', await g.js("""(async()=>{for(let i=0;i<60&&!document.getElementById('goat-siu');i++){ST(6);__render()}
const d=document.getElementById('goat-siu');if(d){d.getAnimations().forEach(a=>{a.pause();a.currentTime=500})}
return JSON.stringify([!!d,+S9().jumpT.toFixed(2),PH(),d&&d.getBoundingClientRect().width<=innerWidth])})()"""))
    if SHOT: await g.shot('3_siu')
    print('KQ kick', await g.js("""(async()=>{SAID.length=0;for(let i=0;i<300&&!S9().llOn;i++){READ();ST(3);await 0}__render();return JSON.stringify([S9().llOn,!!document.getElementById('goat-siu'),SAID])})()"""))
    if SHOT: await g.shot('4_da')
    if SHOT: return
    PLAY = """(async()=>{const LEG=%d;SAID.length=0;let h={};const hold=(c,on)=>{if(!!h[c]===on)return;h[c]=on;KEY(c,on?'keydown':'keyup')};
for(let i=0;i<3200;i++){const s=S9(),L=s.ll;if(PH()==='talk'){hold('Space',false);READ()}
else if(PH()!=='active'||(s.llLeg||0)!==LEG)break;
else if(L&&L.phase==='aim'){const busy=(L.cat&&!L.cat.done)||!L.lean,t=-Math.sign(L.lean||1);const go=!busy&&t*L.aim<.9;hold('ArrowLeft',go&&t<0);hold('ArrowRight',go&&t>0);if(!busy&&!go)hold('Space',true)}
else if(L&&L.phase==='power'){if(L.powT>.24)hold('Space',false)}
ST(1);if(i%%60===0){__render();await 0}}
__render();return JSON.stringify([PH(),S9().llLeg,SAID.filter(x=>!/: $/.test(x))])})()"""
    print('KQ ri', await g.js(PLAY % 0))
    if SHOT: await g.shot('5_rau_bat')
    if SHOT: return
    print('KQ rau', await g.js(PLAY % 1))
    print('KQ fb', await g.js("(async()=>{await W(300);return JSON.stringify([PH(),[...document.querySelectorAll('body *')].filter(e=>e.children.length===0&&/GOAT là bà|BOAT|Messi/.test(e.textContent)).map(e=>e.textContent)])})()"))
    print('KQ after', await g.js("""(async()=>{SAID.length=0;for(let i=0;i<400&&PH()!=='idle';i++){READ();ST(4);if(i%40===0)__render();await 0}
for(let i=0;i<14;i++){ST(20);__render();await W(200)}return JSON.stringify([PH(),SAID,GH.story.debug.info().done.includes('ch2m9'),!!(GH.freeCam&&GH.freeCam.goat)])})()"""))
