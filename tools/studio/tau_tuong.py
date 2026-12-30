"""tau_tuong.py: walk into every wall of the train street, let the real train pass, must live; on the rails must die. Then sit on stools."""
import asyncio
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();window.P=()=>GH.player.state;window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(60);if(!P().onFoot)GH.player.detachVehicle();ST(10);
     window.K=(c,t)=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));window.TAP=c=>{K(c,'keydown');ST(3);K(c,'keyup');ST(20)};GH.state.dayT=.15;
     window.WALL=(z,side)=>{let best=0;GH.player.teleport(560+side*1.9,z,0);ST(3);
       for(let d=1.9;d<6;d+=.05){GH.player.teleport(560+side*d,z,0);ST(1);const r=Math.abs(P().x-560);if(r<d-.03||r<best-.02)break;best=r}return best};1""")
    w = await g.js("(()=>{const o=[];for(let z=-712;z>-970;z-=9.3)for(const s of [-1,1])o.push([WALL(z,s),z,s]);o.sort((a,b)=>a[0]-b[0]);window.O=o;return JSON.stringify(o.slice(0,8).map(q=>q.map(v=>+v.toFixed(2))))})()"); print('KQ hep nhat', w)
    PASS = """(async()=>{const [d,z,s]=%s;P().health=100;let seen=0,min=99,dead=null;
      const f=()=>{GH.player.teleport(560+s*d,z,0)};f();
      for(let i=0;i<60*400;i++){if(i%%20==0&&!P().dead)f();__step(1/60);const t=GH.traffic.trainState();if(t&&t.active&&t.kind=='trainst'&&Math.abs(t.z-z)<20){seen=i}else if(seen&&i-seen>200)break;if(P().dead){dead=1;break}if(i%%3000==2999)await new Promise(r=>setTimeout(r))}
      return JSON.stringify({cach:+d.toFixed(2),z,tau_qua:!!seen,chet:!!dead,mau:P().health})})()"""
    print('KQ sat tuong', await g.js(PASS % "O[0]", True) if False else await g.js(PASS % "O[0]"))
    print('KQ sat tuong 2', await g.js(PASS % "O[3]"))
    b = await g.js("JSON.stringify(GH.phoTau.debug.state().benches)"); print('KQ ghe', b)
    print('KQ ngoi', await g.js("(()=>{const q=GH.phoTau.debug.state().benches[3];GH.player.teleport(q[0]+.6*(q[0]>560?-1:1),q[1]+.8,0);ST(40);const h=(document.getElementById('nb-hint')||{}).innerText;TAP('KeyB');ST(60);__render();return JSON.stringify([h,GH.phoTau.phase,P().money])})()")); await g.shot('ngoi')
    print('KQ dung', await g.js("(()=>{TAP('KeyB');ST(40);return GH.phoTau.phase})()"))
    print('KQ quan', await g.js("(()=>{const c=GH.phoTau.debug.state().cafes[0];GH.player.teleport(c.seat.x+1.2,c.z+.3,0);ST(40);const h=(document.getElementById('nb-hint')||{}).innerText;TAP('KeyB');ST(10);__render();return h})()")); await g.shot('quan')
    print('KQ giua ray', await g.js(PASS % "[0.3,-850,1]"))
