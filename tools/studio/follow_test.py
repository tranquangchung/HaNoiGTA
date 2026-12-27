# A player who only follows the pointer on screen: from the start of the game to the first goal and on, by bike and on foot
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
BOT="""window.BOT=(gx,gz,foot,maxS)=>{const s=GH.player.state,c=GH.player.camera,H=['ArrowUp','ArrowLeft','ArrowRight','ArrowDown'];let t=0,stuck=0,back=0,bad=[],hp=s.health,lost=0,tang=0,lon=0,so=null,px=s.x,pz=s.z,dir=1;
  const D=()=>Math.hypot(s.x-gx,s.z-gz),d0=D();
  for(;t<maxS*60&&D()>9&&!s.dead;t++){
    if(t%15===0){PILOT.frames(.25);const I=GH.story.debug.info().dest;if(I){const n=I.way||I.d;if(so!==null&&n>so){tang+=n-so;lon=Math.max(lon,n-so)}so=n}   // the number on screen should only fall
      let q=[gx,gz];if(I&&I.aim)q=[I.aim.x,I.aim.z];
      const want=Math.atan2(q[0]-s.x,q[1]-s.z);
      if(t%60===0){const m=Math.hypot(s.x-px,s.z-pz);px=s.x;pz=s.z;if(m<.6&&!back){stuck++;bad.push([Math.round(s.x),Math.round(s.z),t/60|0]);back=2;dir=-dir}}
      for(const k of H)PILOT.hold(k,0);
      if(foot){c.yaw=back?want+dir*1.6:want;PILOT.hold('ArrowUp',1)}
      else{let e=want-s.vehicle.state.heading;e=Math.atan2(Math.sin(e),Math.cos(e));
        if(back)PILOT.hold('ArrowDown',1);else if(Math.abs(s.vehicle.state.speed)<(Math.abs(e)>.5?4:9))PILOT.hold('ArrowUp',1);
        const f=back?-dir:Math.sign(e);if(Math.abs(e)>.08||back)PILOT.hold(f>0?'ArrowLeft':'ArrowRight',1)}
      if(back&&t%30===0)back=Math.max(0,back-.5)}
    __step(1/60);if(s.health<hp)lost+=hp-s.health;hp=s.health;if(!foot&&!s.vehicle)break}
  for(const k of H)PILOT.hold(k,0);return {tu:Math.round(d0),con:Math.round(D()),giay:t/60|0,ket:stuck,mat_mau:Math.round(lost),so_met_tang:tang,tang_lon_nhat:lon,cho_ket:bad.slice(0,8)}}"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(BOT)
    await g.js("for(let i=0;i<120;i++){__step(1/60);if(i%15===0)PILOT.frames(.25)}")
    foot=os.environ.get('FOOT')=='1'
    if foot: await g.js("(()=>{const st=n=>{for(let i=0;i<n;i++)__step(1/60)};PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40)})()")
    print('START', await g.js("JSON.stringify([GH.player.state.x|0,GH.player.state.z|0,!!GH.player.state.vehicle])"))
    # P=x,z;x,z... also starts from those places (each one again by bike or on foot)
    for a in [None]+[q.split(',') for q in os.environ.get('P','').split(';') if q]:
        if a: await g.js("(()=>{const s=GH.player.state;GH.player.teleport(%s,%s,0);if(%s){s.x=%s;s.z=%s}s.health=100;for(let i=0;i<90;i++){__step(1/60);if(i%%15===0)PILOT.frames(.25)}})()"%(a[0],a[1],'true' if foot else 'false',a[0],a[1]))
        if await g.js("(()=>{const s=GH.player.state;return GH.city.colliders.query(s.x,s.z,.3).some(o=>s.x>o.minx&&s.x<o.maxx&&s.z>o.minz&&s.z<o.maxz&&o.maxy>2.2&&!(o.miny>1))})()"): print('BOT trong ruot nha, bo qua',a); continue
        r=await g.js("(()=>{const p=GH.story.debug.info().giverPos,s=GH.player.state;const at=[s.x|0,s.z|0];return JSON.stringify({at,...BOT(p.x,p.z,%s,%d)})})()"%('true' if foot else 'false', 120 if foot else 60))
        print('BOT','bo' if foot else 'xe',r)
    if os.environ.get('JOB'):          # then the whole first job: three deliveries in a row
        await g.js("(()=>{GH.story.debug.start('ch1m1');for(let i=0;i<20;i++){PILOT.frames(.3);PILOT.tap('Enter');for(let k=0;k<3;k++)__step(1/60)}})()")
        for i in range(3):
            print('GIAO', i+1, await g.js("(()=>{const p=(GH.story.debug.state().stops||[])[%d];return p?JSON.stringify(BOT(p.x,p.z,%s,110)):'het'})()"%(i,'true' if foot else 'false')))
            await g.js("PILOT.hold('Space',1);for(let i=0;i<120;i++){__step(1/60);if(i%15===0)PILOT.frames(.25)};PILOT.hold('Space',0)")   # brake: bread is only handed over at low speed
        print('XONG', await g.js("JSON.stringify([GH.story.debug.info().phase,GH.story.debug.info().done])"))
