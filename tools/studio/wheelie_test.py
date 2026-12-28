# VIEC code87 — WHEELIE: tai hien + anh "nguoi xoay xoay khi boc dau".
# Chay: OUT=anh timeout 90 python3 -u tools/studio/play.py tools/studio/wheelie_test.py
# Do dai rider/xang (rotX, dot, seatErr) luc dang boc dau -> FAIL truoc khi sua,
# PASS sau khi sua. Chup 5 anh tu cac goc + anh gop anh/tong.jpg.
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, ck

# rider-up (world) tu group.quaternion; body-up (world) tu pitch local + heading;
# seatErr = khoang tu goc rider den trep ghe (da tru offset 0.81/0.10 cua 30_player.js)
MET = """(()=>{const s=GH.player.state,v=s.vehicle;if(!v)return 'no-veh';
 const body=v.group.children[0],g=GH.player.group;
 const q=g.quaternion,x=q.x,y=q.y,z=q.z,w=q.w;
 const ru=[2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)];
 const th=body.rotation.x,h=v.state.heading;
 const bu=[Math.sin(th)*Math.sin(h),Math.cos(th),Math.sin(th)*Math.cos(h)];
 const dot=ru[0]*bu[0]+ru[1]*bu[1]+ru[2]*bu[2];
 const V=v.group.position.constructor;
 const sp=new V(v.seatLocal.x,v.seatLocal.y-0.81,v.seatLocal.z+0.10);body.localToWorld(sp);
 const seatErr=g.position.distanceTo(sp);
 return JSON.stringify({ang:+GH.wheelie.angle.toFixed(3),act:GH.wheelie.active,
  rotX:+g.rotation.x.toFixed(2),dot:+dot.toFixed(3),seatErr:+seatErr.toFixed(2)})})()"""

# freeCam tu ben / truoc / sau xe, diem nhin = giua than xe
CAM = """(()=>{const s=GH.player.state,v=s.vehicle;if(!v)return 'no-veh';
 const hd=v.state.heading,fx=Math.sin(hd),fz=Math.cos(hd),rx=fz,rz=-fx;
 const p=v.group.position,[k,d]=%s;
 let cx,cz;
 if(k==='side'){cx=p.x+rx*d;cz=p.z+rz*d}
 else if(k==='front'){cx=p.x+fx*d+rx*2.2;cz=p.z+fz*d+rz*2.2}
 else {cx=p.x-fx*d;cz=p.z-fz*d}
 GH.freeCam={p:[cx,1.8,cz],l:[p.x,p.y+0.9,p.z]};return 'cam '+k})()"""

async def rend(g, n=3):
    await g.js("(()=>{for(let i=0;i<%d;i++)window.__render();return 1})()" % n)

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r = await g.js("(()=>{GH.player.teleport(505,-240,0);for(let i=0;i<30;i++)__step(1/60);"
                   "return JSON.stringify({onFoot:GH.player.state.onFoot,veh:!!GH.player.state.vehicle})})()")
    print('spawn', r, flush=True)
    # chay hon 1.5s cho co toc do, roi boc dau
    await g.js("(()=>{PILOT.hold('ArrowUp',1);for(let i=0;i<90;i++)__step(1/60);return 1})()")
    print('start:', await g.js("(()=>{GH.wheelie.start();PILOT.hold('ArrowUp',1);return GH.wheelie.active})()"), flush=True)
    # giai doan "tu nhien": giu ga, do dai theo 10 buoc (sap flip thi van do duoc)
    trace = []
    for i in range(5):
        await g.js("(()=>{for(let k=0;k<10&&!GH.wheelie.active;k++)__step(1/60);"
                   "for(let k=0;k<10&&GH.wheelie.active;k++)__step(1/60);return 1})()")
        trace.append(await g.js(MET))
        print('MET', trace[-1], flush=True)
    ck('wheelie van active sau 50 buoc giu ga', all('"act":true' in (t or '') for t in trace), trace)
    # rotX now legitimately = bike pitch + lean-back (~-0.45*ang); the BUG made
    # it accumulate unboundedly (-18.6 rad after a 3 s run). dot/seatErr are the
    # real "is the rider ON the bike" signals.
    bad = [t for t in trace if t and ('"dot"' in t) and (float(t.split('"dot":')[1].split(',')[0]) < 0.9
           or float(t.split('"rotX":')[1].split(',')[0]) < -2.5
           or float(t.split('"seatErr":')[1].split('}')[0]) > 0.25)]
    ck('rider dinh tren xe (dot>=0.9, rotX>=-2.5, seatErr<=0.25)', not bad, bad)
    # anh khi dang boc dau: dang giac 0.6 rad (~34 deg) va 0.95 rad (~54 deg, sap flip)
    for name, ang, cam in (('bd_ngang', 0.6, "['side',4.5]"), ('bd_truoc', 0.6, "['front',4.0]"),
                           ('bd_sau', 0.6, "['back',4.0]"),
                           ('bd_cao', 0.95, "['side',4.5]")):
        await g.js("(()=>{if(GH.wheelie.active)GH.wheelie.debugSetAngle(%s);return 1})()" % ang)
        print(name, await g.js(CAM % cam), flush=True)
        await rend(g)
        await g.shot(name)
    # ha xuong: cancel roi do lai
    await g.js("(()=>{GH.wheelie.cancel();PILOT.hold('ArrowUp',0);for(let i=0;i<40;i++)__step(1/60);return 1})()")
    post = await g.js(MET)
    print('sau khi ha:', post, flush=True)
    ck('sau ha: rider ve dung tu the (dot=1, seatErr=0)', bool(post) and '"dot":1' in post and '"seatErr":0' in post, post)
    print('sau ha', await g.js(CAM % "['side',4.5]"), flush=True)
    await rend(g)
    await g.shot('ha_xuong')
    await g.js("(()=>{GH.freeCam=null;return 1})()")
    # anh gop mot to
    from PIL import Image
    names = ['bd_ngang', 'bd_truoc', 'bd_sau', 'bd_cao', 'ha_xuong']
    W, H = 620, 400
    sheet = Image.new('RGB', (W * 3, H * 2), (12, 12, 16))
    for i, n in enumerate(names):
        im = Image.open(os.path.join(os.environ['OUT'], n + '.jpg')).resize((W, H))
        sheet.paste(im, ((i % 3) * W, (i // 3) * H))
    sheet.save(os.path.join(os.environ['OUT'], 'tong.jpg'), quality=80)
    print('tong.jpg ok', flush=True)