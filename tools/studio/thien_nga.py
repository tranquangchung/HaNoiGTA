"""thien_nga.py: the big swan boat from both sides, its deck, and the box of the loaded model."""
async def run(g):
    import asyncio
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);for(let i=0;i<3;i++)__render()};ST(60);GH.player.detachVehicle();GH.state.dayT=.17;GH.player.state.money=1e6;
      const d=GH.thuyen.dock;GH.player.teleport(d.land.x,d.land.z,0);ST(60);let c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0],e=c;while(e&&e!==document.body){for(const o of e.parentElement.children)if(o!==e&&!/SCRIPT|STYLE/.test(o.tagName))o.style.opacity='0';e=e.parentElement};1""")
    await asyncio.sleep(4)
    S = "(()=>{const d=GH.thuyen.dock,h=d.heading,L=(x,y,z)=>[d.moor.x+Math.cos(h)*x+Math.sin(h)*z,y-.4,d.moor.z-Math.sin(h)*x+Math.cos(h)*z];GH.freeCam={p:L(%s),l:L(%s)};ST(12);return 1})()"
    for n, a, b in (('ngang','14,6,3','0,4,1'),('truoc','6,5,14','0,4,2'),('san','0,4.1,-2.2','0,3.2,3'),('ngoai','-7,4.2,1','0,3.2,1')):
        await g.js(S % (a, b)); await g.shot(n)
    print('KQ di', await g.js("(()=>{GH.freeCam=null;const K=(c,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));K('KeyE',1);ST(4);K('KeyE',0);ST(900);return GH.thuyen.riding})()")); await g.shot('di')
    await g.js("(()=>{const e=t=>dispatchEvent(new KeyboardEvent(t,{code:'KeyV',key:'v',bubbles:true}));e('keydown');ST(3);e('keyup');ST(30);return 1})()"); await g.shot('trong')
