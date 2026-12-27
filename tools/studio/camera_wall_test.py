# On foot beside walls, looking eight ways: how often is the camera pressed against the player?
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    print('CAM', await g.js("""(()=>{const s=GH.player.state,c=GH.player.camera,C=GH.city.colliders,cam=GH.camera;
      const st=n=>{for(let i=0;i<n;i++)__step(1/60)};GH.player.teleport(505,-240,0);st(30);
      if(!BIKE&&s.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40)}
      const wall=(x,z)=>C.query(x,z,.3).some(o=>x>o.minx-.35&&x<o.maxx+.35&&z>o.minz-.35&&z<o.maxz+.35&&o.miny<1.4&&o.maxy>2.2);
      let n=0,near=0,mid=0,sum=0,at=[];
      for(let x=400;x<760&&n<240;x+=23)for(let z=-460;z<-140&&n<240;z+=29){if(wall(x,z))continue;let w=0;for(let k=0;k<8;k++)if(wall(x+Math.cos(k*.785)*1.1,z+Math.sin(k*.785)*1.1))w++;if(!w||w>5)continue;
        for(let k=0;k<8;k++){s.x=x;s.z=z;s.vx=s.vz=0;if(s.vehicle){const v=s.vehicle.state;v.x=x;v.z=z;v.speed=0;v.vx=v.vz=0;v.heading=k*.785}c.yaw=k*.785;c.pitch=.32;c.snap=true;for(let i=0;i<50;i++){if(i%5===0)__step(1/60);s.rx=s.x;s.rz=s.z;c.yaw=k*.785;c.update(cam,1/60)}
          const d=Math.hypot(cam.position.x-s.x,cam.position.y-s.y-1.5,cam.position.z-s.z);n++;sum+=d;if(d<1.1){near++;if(at.length<4)at.push([x,z,k])}else if(d<1.8)mid++}}
      return JSON.stringify({foot:!s.vehicle,n,near,mid,avg:+(sum/n).toFixed(2),at})})()""".replace("BIKE","true" if os.environ.get("BIKE") else "false")))
