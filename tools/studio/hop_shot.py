# contact sheet of everything that may still be plain boxes
import sys, os, math, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T
async def run(g):
    P = os.environ.get('PART', 'a')
    NT = os.environ.get('NIGHT', '0') == '1'   # code156: NIGHT=1 -> dayT .75 + gfx light files
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.state.dayT=%s;window.S_=GH.player.state;if(S_.vehicle)GH.player.detachVehicle();return 1})()" % ('.75' if NT else '9/24'))
    if NT:
        await g.js("GH.addons.find(a=>a.id==='gfx').loadAll()")
        await g.until("GH.addons.find(a=>a.id==='gfx').envReady", 60)
        await g.js("(()=>{for(let i=0;i<4;i++){__step(1/60);__render()}for(let i=0;i<120;i++)GH.addons.find(a=>a.id==='gfx').frame(1/30);})()")
    async def snap(name, x, y, z, h=0, d=4.0, up=1.5, ang=0.7):
        b = h + ang
        await g.js("(()=>{document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');GH.hud.visible(false);GH.freeCam={p:[%f,%f,%f],l:[%f,%f,%f]};for(let i=0;i<3;i++)__render();return 1})()" % (x+math.sin(b)*d, y+up, z+math.cos(b)*d, x, y+.7, z))
        await g.shot(name); print('ANH', name, round(x), round(z))
    async def at(x, z, n=40):
        for _ in range(3):
            r = await T(g, "(()=>{if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(%f,%f,0);__T.steps(%d);return [S_.x,S_.z]})()" % (x, z, n))
            if math.hypot(r[0]-x, r[1]-z) < 12: return
    if P == 'a':
        import asyncio
        for ty in ('car', 'cyclo', 'bus'):
            await at(890, -150)
            r = await T(g, "(()=>{const v=GH.vehicleTypes['%s']({x:890,z:-157.5,heading:1.57});GH.player.attachVehicle(v);__T.steps(90);return [v.state.x,v.group.position.y,v.state.z,v.state.heading]})()" % ty)
            await asyncio.sleep(5 if ty == 'car' else 1)
            if ty == 'car': print('ANH-O-TO', await T(g, "(()=>{const L=[];S_.vehicle.group.traverse(o=>{if(o.isMesh)L.push([o.geometry.type,(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3|0,o.visible])});return L.slice(0,14).concat([performance.getEntriesByType('resource').filter(r=>/car_vf/.test(r.name)).map(r=>r.name.split('/').pop()+' '+r.responseStatus)])})()"))
            await snap('goi_' + ty, *r, d=9 if ty == 'bus' else 4.5, up=2)
            await T(g, "(()=>{const v=S_.vehicle;GH.player.detachVehicle();v.dispose();return 1})()")
        for k, d in (('cars', 6), ('buses', 11), ('cyclos', 4.5), ('scooters', 3.5)):
            r = await T(g, "(()=>{const a=GH.traffic.%s;const v=a&&a[3%%a.length];return v?[v.x,v.y||0,v.z,v.h||v.heading||0]:null})()" % k)
            if not r: print('KHONG', k); continue
            await at(r[0] + 5, r[2] + 5, 5)
            r = await T(g, "(()=>{let b=null,q=1e9;for(const v of GH.traffic.%s){const d=Math.hypot(v.x-S_.x,v.z-S_.z);if(d<q){q=d;b=v}}return [b.x,b.y||0,b.z,b.h||b.heading||0]})()" % k)
            await snap('pho_' + k, *r, d=d, up=2)
    if P == 'b':
        names = await T(g, "(()=>{const o={};GH.city.group.traverse(m=>{if(m.isInstancedMesh&&m.name)o[m.name]=m.count});return o})()")
        print('INST', str(names)[:900])
        for n in ('motor', 'cartBody', 'stool', 'tank', 'plant'):
            r = await T(g, """(()=>{const M=[];GH.city.group.traverse(m=>{if(m.isInstancedMesh&&m.name.startsWith('LI.%s'))M.push(m)});let b=null,q=1e9;for(const m of M)for(let i=0;i<m.count;i++){const a=m.instanceMatrix.array,k=i*16,d=Math.hypot(a[k+12]-560,a[k+14]+184);if(a[k+13]>-5&&d<q){q=d;b=[a[k+12],a[k+13],a[k+14],Math.atan2(a[k+8],a[k+10])]}}return b})()""" % n)
            if r: await at(r[0]+3, r[2]+3); await snap('do_' + n, *r, d=3.5)
        for i, p in enumerate(((560,-196),(505,-200),(640,-300))):
            await at(*p)
            r = await T(g, "(()=>{const o=[];const d=GH.addons.find(a=>a.id==='dressing');for(const s of [d,GH.crowd]){let b=null;if(s&&s.nearScooter)b=s.nearScooter(S_.x,S_.z,40);o.push(b&&b.x!==undefined?[b.x,0,b.z,b.ry||b.h||0]:null)}return o})()")
            print('DO_XE', r)
            for j, q in enumerate(r or []):
                if q: await snap('xedo%d%d' % (i, j), *q, d=4)
    if P == 'c':
        await at(560, -184)
        # code155: pin wanted level 5 (patrol cars) and poll past the 15 s
        # graceT a bust leaves behind — the old fixed loop always ended inside
        # a post-bust grace window, so CA read empty.
        # code155: chaseGate 'ped' (story LOI #48, active after the intro)
        # blocks ALL natural chaser spawns — clear it so the shot can summon.
        r = await T(g, "(()=>{const v=GH.vehicleTypes.scooter({x:560,z:-184,heading:0});GH.player.attachVehicle(v);GH.police.heatCap=100;GH.pursuit.forceLevel=5;GH.police.chaseGate=null;let i=0;for(;i<400;i++){GH.police.setHeat(100);S_.health=100;__T.steps(30);GH.police.chaseGate=null;const a=GH.police._chasers.filter(c=>c.mode!=='out');if(a.filter(c=>c.car).length&&a.filter(c=>!c.car).length)break}return [i,GH.police._chasers.length,GH.police._chasers.map(c=>[c.car?1:0,c.mode])]})()"); print('SPAWN', r)
        # code155: pause right after spawning — the old 2.5 s real-time sleep let
        # chasers reach the player and BUST-clear before we could read them.
        await g.js("(()=>{GH.state.paused=true;return 1})()")
        r = await T(g, "(()=>GH.police._chasers.filter(c=>c.mode!=='out').map(c=>[c.x,c.y||0,c.z,c.h||c.heading||0,c.car?'o_to' :'bike']))()"); print('CA', r)
        seen = {}
        for q in r or []:
            if seen.get(q[4], 0) < 2: seen[q[4]] = seen.get(q[4], 0) + 1; await snap('ca_%s%d' % (q[4], seen[q[4]]), *q[:4], d=5)
        await T(g, "(()=>{GH.state.paused=false;GH.police.setHeat(0);__T.steps(60);return 1})()")
        r = await T(g, "(()=>{GH.nails.debug.summon();__T.steps(60);const j=GH.nails.job;return j?[j.x,0,j.z,j.h||j.heading||0]:null})()"); print('DINH', r)
        if r:
            await g.js("new Promise(r=>setTimeout(r,2000))")   # code155: let cub.glb load+swap before the shot
            await at(r[0]+3, r[2]+3, 3); r = await T(g, "(()=>{const j=GH.nails.job;return j?[j.x,0,j.z,j.h||j.heading||0]:null})()"); await snap('dinhtac', *r, d=4)
    if P == 'd':
        L = await T(g, "(()=>{const d=GH.addons.find(a=>a.id==='life');return ([].concat(d.debug.vendorsNear(3000)||[])).slice(0,6).map(v=>[v.x,0,v.z,v.h||v.ry||0,v.kind||''])})()"); print('HANG', L)
        for i, q in enumerate((L or [])[:4]): await at(q[0]+4, q[2]+4); await snap('rong%d' % i, *q[:4], d=4)
        F = await T(g, "(()=>{const o=[];const f=GH.addons.find(a=>a.id==='fuel');for(const p of (f.stations||f.debug&&f.debug.stations||[]).slice(0,1))o.push([p.x,0,p.z,0,'xang']);const gb=GH.addons.find(a=>a.id==='garage');if(gb&&gb.bay)o.push([gb.bay.x,0,gb.bay.z,0,'dodo']);for(const c of GH.addons.find(a=>a.id==='life').debug.checkpoints||[])o.push([c.x,0,c.z,0,'chot']);return o})()"); print('NOI', F)
        for i, q in enumerate(F or []): await at(q[0]+6, q[2]+6); await snap('noi_' + q[4] + str(i), *q[:4], d=9, up=3)
