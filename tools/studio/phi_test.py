import json
IDS=['ch5m22','ch7m31','ch7m33','ch7m34','ch8m36','ch2m7']
async def run(g):
    await g.js("window.__run=false;ghStart();1")
    for i in IDS:
        r=json.loads(await g.js("""(()=>{const st=n=>{for(let k=0;k<n;k++)__step(1/60);GH.story.frame(1/60)},P=GH.player,S=GH.story;
for(let k=0;k<8&&S.debug.info().phase=='talk';k++){window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter',bubbles:true}));st(40)}
S.debug.load({introSeen:true,done:[]});st(30);if(P.state.vehicle&&!P.state.onFoot)P.detachVehicle();P.state.money=10000;S.pick('%s');st(60);
const o=S.debug.info().giverPos;P.teleport(o.x+1.5,o.z+1.5,0);st(60);
window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyQ',key:'q',bubbles:true}));st(400);
return JSON.stringify([S.debug.info().phase,P.state.money,S.debug.info().lastTalk,[...document.querySelectorAll('[id^=st-]')].map(e=>e.textContent).filter(x=>/còn/.test(x)).map(x=>x.slice(0,150))[0]])})()"""%i))
        print('PASS' if r[0]=='talk' and '10.000' in json.dumps(r[2:],ensure_ascii=False) else 'FAIL', i, json.dumps(r,ensure_ascii=False)[:420])
