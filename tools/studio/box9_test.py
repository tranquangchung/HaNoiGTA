# VIEC code50 #9: len xe tu ben hong — camera co chui vao mo hinh xe khong
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r = await g.js("""(()=>{
      const s=GH.player.state, out={};
      for(let i=0;i<60;i++)__step(1/60);
      out.riding=!!s.vehicle;
      if(s.vehicle) PILOT.tapE();              // xuong xe: dung ben hong xe
      for(let i=0;i<5;i++)__step(1/60);
      const v=s.vehicle; out.onFoot=s.onFoot;
      if(v){ const h=v.state.heading;
        // dung cach xe 2.2 m ve ben trai, mat nhin ve xe (camera tren chan)
        const lx=-Math.cos(h), lz=Math.sin(h);
        GH.player.teleport(v.state.x+lx*2.2, v.state.z+lz*2.2, h);
        GH.player.camera.yaw=Math.atan2(v.state.x-s.x, v.state.z-s.z);
      }
      for(let i=0;i<5;i++)__step(1/60);
      out.p=[Math.round(s.x),Math.round(s.z)];
      out.camY0=+(GH.player.camera.yaw||0).toFixed(2);
      return JSON.stringify(out);
    })()""")
    print('BOX9', r)
    await g.js("""(()=>{PILOT.tapE(); for(let i=0;i<3;i++)__step(1/60);})()""")
    await g.shot('box9_a.jpg')
    r2 = await g.js("""(()=>{
      const s=GH.player.state, c=GH.player.camera, v=s.vehicle;
      const o={ride:!!v};
      if(v){ const h=v.state.heading, dx=c?0:0;
        const cam=GH.scene?GH.scene:null;
        const cp=window.__camPos||(GH.camera&&GH.camera.position);
        o.cam=cp?[+cp.x.toFixed(2),+cp.y.toFixed(2),+cp.z.toFixed(2)]:null;
        const fx=Math.sin(h), fz=Math.cos(h), rx=Math.cos(h), rz=-Math.sin(h);
        const px=cp?cp.x-v.state.x:99, pz=cp?cp.z-v.state.z:99, py=cp?cp.y:99;
        o.along=+(px*fx+pz*fz).toFixed(2); o.lat=+(px*rx+pz*rz).toFixed(2); o.h=+py.toFixed(2);
        o.r=v.dims.r;
      }
      return JSON.stringify(o);})()""")
    print('BOX9A', r2)
    await g.js("""(()=>{for(let i=0;i<40;i++)__step(1/60);})()""")
    await g.shot('box9_b.jpg')
    r3 = await g.js("""(()=>{
      const s=GH.player.state, v=s.vehicle; const o={ride:!!v};
      const cp=window.__camPos||(GH.camera&&GH.camera.position);
      if(v&&cp){ const h=v.state.heading;
        const fx=Math.sin(h), fz=Math.cos(h), rx=Math.cos(h), rz=-Math.sin(h);
        const px=cp.x-v.state.x, pz=cp.z-v.state.z;
        o.along=+(px*fx+pz*fz).toFixed(2); o.lat=+(px*rx+pz*rz).toFixed(2); o.h=+cp.y.toFixed(2);
      }
      o.cam=cp?[+cp.x.toFixed(2),+cp.y.toFixed(2),+cp.z.toFixed(2)]:null;
      return JSON.stringify(o);})()""")
    print('BOX9B', r3)