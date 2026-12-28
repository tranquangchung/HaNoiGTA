# VIEC code96: kiem tra 4 nha nghỉ — đo collider, chạy 12 m/s 2 chiều, đi bộ, ngủ, ảnh ngày/đêm
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

# old (pre-fix) inn spots that must be clean of colliders now
OLD = [[500.7, -173], [-423.2, -60], [247.9, 75.4], [74.8, 229.2]]
# drive routes: (name, startX, startZ, heading, frames) — 12 m/s, ~28 m runs
import math
HG = math.atan2(-0.379, 0.925)          # Gia Lâm diagonal
HV = math.atan2(-0.9585, 0.2867)        # Vĩnh Tuy diagonal
ROUTES = [
    ('phoco_E', 496, -184, math.pi / 2), ('phoco_W', 524, -184, -math.pi / 2),
    ('tayho_S', -430, -75, 0), ('tayho_N', -430, -47, math.pi),
    ('gialam_A', 259.1, 66.4, HG), ('gialam_B', 249.3, 90.45, HG + math.pi),
    ('vinhtuy_A', 84.45, 219.0, HV), ('vinhtuy_B', 60.5, 226.2, HV + math.pi),
]
MEASURE = """(()=>{const C=GH.city;
 const boxes=(x,z,r)=>C.colliders.query(x,z,r).map(b=>[+b.minx.toFixed(1),+b.minz.toFixed(1),+b.maxx.toFixed(1),+b.maxz.toFixed(1),+b.maxy.toFixed(1)]);
 const inBox=(x,z)=>C.colliders.query(x,z,0.4).filter(b=>x>=b.minx-0.05&&x<=b.maxx+0.05&&z>=b.minz-0.05&&z<=b.maxz+0.05&&b.maxy>0.3).length;
 const res={inns:(GH.inns||[]).map(n=>({id:n.id,x:+n.x.toFixed(1),z:+n.z.toFixed(1),h:+n.h.toFixed(2),blocked:inBox(n.x,n.z),near:boxes(n.x,n.z,7)})),old:[]};
 for(const [x,z] of %s) res.old.push({at:[x,z],b:boxes(x,z,4)});
 return JSON.stringify(res)})()""" % json.dumps(OLD)

MOUNT = """(()=>{const v=GH.startVehicle;if(!v)return'noveh';const s=GH.player.state;
 if(s.vehicle)return'mounted';GH.player.teleport(v.state.x+1.2,v.state.z,0);PILOT.tapE();PILOT.frames(0.2);
 return s.vehicle?'ok':'fail'})()"""

DRIVE = """window.__drive=(X,Z,H,fr)=>{const s=GH.player.state,v=s.vehicle&&s.vehicle.state;if(!v)return'noveh';
 v.x=X;v.z=Z;v.heading=H;v.speed=12;v.vx=Math.sin(H)*12;v.vz=Math.cos(H)*12;
 const x0=v.x,z0=v.z;for(let i=0;i<fr;i++)__step(1/60);
 return JSON.stringify({d:+Math.hypot(v.x-x0,v.z-z0).toFixed(1),sp:+Math.abs(v.speed).toFixed(1),x:+v.x.toFixed(1),z:+v.z.toFixed(1)})};1"""

WALK = """window.__walk=(X,Z,H)=>{const s=GH.player.state;if(s.vehicle){PILOT.relAll();PILOT.tapE();PILOT.frames(0.2)}
 GH.player.teleport(X,Z,H);for(let i=0;i<60;i++)__step(1/60);
 return JSON.stringify({dx:+(s.x-X).toFixed(2),dz:+(s.z-Z).toFixed(2),y:+s.y.toFixed(2),dead:!!s.dead})};1"""

SLEEP = """window.__sleep=(X,Z,H)=>{const s=GH.player.state;if(s.vehicle){PILOT.relAll();PILOT.tapE();PILOT.frames(0.2)}
 GH.player.teleport(X,Z,H);s.money=50000;for(let i=0;i<10;i++)__step(1/60);
 const ph=GH.addons.find(a=>a.id==='phone');const m0=s.money;const r=ph.act('sleep');
 for(let i=0;i<30;i++)__step(1/60);const d=ph.debug();
 return JSON.stringify({money0:m0,money:s.money,dayT:+GH.state.dayT.toFixed(2),ok:d.lastResult})};1"""

# camera override via ctx.freeCam (main.js cinematic hook) — plain GH.camera
# writes get overwritten by the rAF loop's player-camera update
SHOTEYE = """window.__eye=(px,pz,cx,cz)=>{ // camera tai (px,pz) nhin vao mat tien
 GH.freeCam={p:[px,3.2,pz],l:[cx,3.0,cz]};
 if(window.__render)window.__render();GH.renderer.render(GH.scene,GH.camera);return 1};1"""

SHOTTOP = """window.__top=(x,z)=>{GH.freeCam={p:[x+5,24,z-13],l:[x,3,z]};
 if(window.__render)window.__render();GH.renderer.render(GH.scene,GH.camera);return 1};1"""

NIGHT = "GH.state.dayT=0.9;for(let i=0;i<90;i++)__step(1/60);1"
DAY = "GH.state.dayT=0.35;for(let i=0;i<90;i++)__step(1/60);1"

# eye: camera on the road, lookAt the facade; top: oblique from above the road side
EYE = {'phoco': (513.9, -189.5, 513.9, -177.5), 'tayho': (-433.0, -64.5, -421.8, -61.5),
       'gialam': (251.5, 82.4, 260.8, 82.4), 'vinhtuy': (76.0, 219.5, 76.0, 229.3)}
TOP = {'phoco': (513.9, -177.5), 'tayho': (-420, -60), 'gialam': (263, 82.4), 'vinhtuy': (76, 231)}

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    print('M', await g.js(MEASURE))
    print('mount', await g.js(MOUNT))
    await g.js(DRIVE); await g.js(WALK); await g.js(SLEEP); await g.js(SHOTEYE); await g.js(SHOTTOP)
    fails = []
    for name, x, z, h in ROUTES:
        # retry once: random AI traffic can block the run
        for attempt in range(2):
            raw = await g.js("window.__drive(%f,%f,%f,140)" % (x, z, h))
            try: r = json.loads(raw)
            except Exception: r = {'raw': raw}
            if isinstance(r, dict) and r.get('d', 0) > 18 and r.get('sp', 0) > 6: break
        ok = isinstance(r, dict) and r.get('d', 0) > 18 and r.get('sp', 0) > 6
        print('drive', name, r, 'OK' if ok else 'FAIL')
        if not ok: fails.append(name)
    # walk + sleep at the four doors, then shots
    doors = {'phoco': (513.9, -178.6, math.pi), 'tayho': (-423.6, -60, -math.pi / 2),
             'gialam': (259.4, 82.4, -math.pi / 2), 'vinhtuy': (76.0, 227.9, math.pi)}
    for k, (x, z, h) in doors.items():
        r = json.loads(await g.js("window.__walk(%f,%f,%f)" % (x, z, h)))
        ok = abs(r.get('dx', 9)) < 0.8 and abs(r.get('dz', 9)) < 0.8 and not r.get('dead')
        print('walk', k, r, 'OK' if ok else 'FAIL')
        if not ok: fails.append('walk_' + k)
        s = json.loads(await g.js("window.__sleep(%f,%f,%f)" % (x, z, h)))
        ok = s.get('money', 0) < 50000
        print('sleep', k, {kk: s[kk] for kk in ('money0', 'money', 'ok') if kk in s}, 'OK' if ok else 'FAIL')
        if not ok: fails.append('sleep_' + k)
    # shots: day eye-level + top, then night eye-level
    await g.js(DAY)
    for k in ('phoco', 'tayho', 'gialam', 'vinhtuy'):
        ex, ez, cx, cz = EYE[k]
        await g.js("window.__eye(%f,%f,%f,%f)" % (ex, ez, cx, cz)); await g.shot('nn_' + k + '_day')
        tx, tz = TOP[k]
        await g.js("window.__top(%f,%f)" % (tx, tz)); await g.shot('nn_' + k + '_top')
    await g.js(NIGHT)
    for k in ('phoco', 'tayho', 'gialam', 'vinhtuy'):
        ex, ez, cx, cz = EYE[k]
        await g.js("window.__eye(%f,%f,%f,%f)" % (ex, ez, cx, cz)); await g.shot('nn_' + k + '_night')
    print('== nhanghi:', 'PASS' if not fails else 'FAIL ' + str(fails))