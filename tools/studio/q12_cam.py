# LOI #12 proof: solidCam only knew city colliders, so when a building face
# clamped the boom the camera could end up INSIDE a character body standing
# against that wall (ch9m41: full close-up in a seated NPC torso at speed 0;
# ch10m46_1: camera half-sunk in a dark seated NPC). Repro geometry: an adult
# walker with a wall face 5-39 cm behind it, player parked 1.8 m in front of
# the walker, boom aimed through walker + wall. Old code: first solid sample
# is the wall at i=3, coarse clamp safe=2/6 parks the camera 1.47 m out —
# inside the walker cylinder (1.38-2.22 m). Fixed code: walkers/NPCs are
# solid, the boom bisects to the first clear point and stops before the body.
# Run: OUT=/tmp/q12 SIZE=1280,800 timeout 90 python3 tools/studio/play.py tools/studio/q12_cam.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:220] if extra else ''))
async def J(g, js, tag):
    raw = await g.js(js)
    if not raw or raw[0] not in '{[':
        print(tag, 'RAW', raw); return None
    return json.loads(raw)
# Scan walker x wall candidates; place the player via the real teleport API,
# aim the boom (yaw = atan2(-ux,-uz) points the -sin/-cos boom ray through the
# walker onto the wall), drive 14 camera updates, measure camera vs walker.
SETUP = ("(()=>{const st=GH.player.state,c=GH.player.camera,W=(GH.crowd&&GH.crowd.walkers)||[];"
  "const col=GH.city&&GH.city.colliders,gy=GH.city&&GH.city.groundY;"
  "if(!col)return JSON.stringify({err:'nocol'});"
  "const G=gy||function(){return 0;};"
  "const inBox=(b,x,z,y)=>x>=b.minx&&x<=b.maxx&&z>=b.minz&&z<=b.maxz&&"
  "(b.miny===undefined||b.maxy===undefined||(y>=b.miny-0.02&&y<=b.maxy+0.02));"
  "const solidAt=(x,y,z)=>{const bs=col.query(x,z,0.2)||[];"
  "for(let i=0;i<bs.length;i++)if(inBox(bs[i],x,y,z))return true;return false;};"
  "let first=null,tried=0;"
  "for(let wi=0;wi<W.length&&tried<80;wi++){"
  "const w=W[wi];if(w.cx===undefined||!(w.h>=1.62))continue;"
  "const gw=G(w.cx,w.cz);const bs=col.query(w.cx,w.cz,5)||[];"
  "for(let k=0;k<bs.length;k++){const b=bs[k];"
  "if(b.miny===undefined||b.maxy===undefined)continue;"
  "if(b.miny>gw+1.3||b.maxy<gw+1.75)continue;"
  "const qx=Math.max(b.minx,Math.min(w.cx,b.maxx)),qz=Math.max(b.minz,Math.min(w.cz,b.maxz));"
  "const ddx=qx-w.cx,ddz=qz-w.cz,D=Math.hypot(ddx,ddz);"
  "if(D<0.05||D>0.39)continue;"
  "const ux=ddx/D,uz=ddz/D,px=w.cx-ux*1.8,pz=w.cz-uz*1.8,gp=G(px,pz);"
  "if(Math.abs(gp-gw)>0.12)continue;"
  "if(solidAt(px,gp+1.5,pz))continue;"
  "if(solidAt(px+ux*0.733,gp+1.45+0.044,pz+uz*0.733))continue;"
  "if(solidAt(px+ux*1.465,gp+1.45+0.088,pz+uz*1.465))continue;"
  "tried++;"
  "GH.player.teleport(px,pz);st.onFoot=true;st.speed=0;"
  "c.snap=true;c.pitch=0.06;c.yaw=Math.atan2(-ux,-uz);"
  "for(let f=0;f<14;f++)c.update(GH.camera,1/60);"
  "const p=GH.camera.position,nd=Math.hypot(p.x-w.cx,p.z-w.cz);"
  "const rec={tried,wx:w.cx,wz:w.cz,h:w.h,gw:Math.round(gw*100)/100,gp:Math.round(gp*100)/100,"
  "px:Math.round(px*100)/100,pz:Math.round(pz*100)/100,cx:Math.round(p.x*100)/100,"
  "cy:Math.round(p.y*100)/100,cz:Math.round(p.z*100)/100,nd:Math.round(nd*100)/100,dist:c.dist,"
  "hd:Math.round(Math.hypot(p.x-st.x,p.z-st.z)*100)/100};"
  "rec.inNpc=nd<0.40&&p.y<gw+w.h&&p.y>0.05;"
  "rec.headSide=((p.x-w.cx)*(st.x-w.cx)+(p.z-w.cz)*(st.z-w.cz)>0)&&rec.nd<1.75;"
  "if(rec.inNpc)return JSON.stringify(rec);"
  "if(!first)first=rec;}}"
  "if(first)return JSON.stringify(Object.assign({repro:false},first));"
  "return JSON.stringify({err:'norepro',tried});})()")
async def run(g):
    await patched(g, os.environ['GAME'])
    w, hgt = (int(x) for x in os.environ.get('SIZE', '1280,800').split(','))
    await g.send('Emulation.setDeviceMetricsOverride',
                 width=w, height=hgt, deviceScaleFactor=1, mobile=w < 600)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']}); void 0")
    await asyncio.sleep(.5)
    sz = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    r = await J(g, SETUP, 'SETUP')
    if not r or r.get('err'):
        ck('A walker+wall candidate found', False, r); return
    ck('A walker+wall candidate found', True, {k: r[k] for k in ('tried', 'nd', 'hd', 'cy', 'h') if k in r})
    ck('B camera not inside the NPC body', not r['inNpc'], r)
    ck('C boom keeps a sane stand-off (not crushed to the head)', r['hd'] >= 0.3,
       {'hd': r['hd'], 'dist': r['dist']})
    ck('D camera stopped on the head side of the NPC', r['headSide'],
       {'nd': r['nd'], 'hd': r['hd']})
    await snap(g, 'cam_npc_' + sz)
    print('q12_cam done')