# code156 test — near parked-bike GLB swap (dressing.js):
#   GLBs bake+load, bikes <=27 m swap to real models, >33 m restore boxes,
#   nearScooter() (E-borrow detection) keeps working, no console exceptions.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/nbike_test.py
import sys, os, math, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, R

NB = "(()=>{const d=GH.addons.find(a=>a.id==='dressing');return d&&d.nbInfo?d.nbInfo():null})()"

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.state.dayT=9/24;window.S_=GH.player.state;if(S_.vehicle)GH.player.detachVehicle();"
               "window.__fr=(n,ms)=>{let t=performance.now();for(let i=0;i<n;i++){t+=ms;__frame(t)}return 1};return 1})()")
    # doi GLB nap (bikeTpl async, co retry) — nbInfo().ready
    r = None
    for i in range(24):
        r = await T(g, NB)
        if r and r.get('ready'): break
        await asyncio.sleep(0.5)
    ck('nb ready (wave/air baked)', bool(r and r['ready']), r)
    # den hang xe may do o goc anh before (528,-179)
    b = await T(g, "(()=>{const d=GH.addons.find(a=>a.id==='dressing');const bs=d.bikes();let q=1e9,o=null;for(const m of bs){if(!m[4])continue;const dd=Math.hypot(m[0]-528,m[1]+179);if(dd<q){q=dd;o=m}}return o?[o[0],o[1],Math.atan2(o[2],o[3])]:null})()")
    ck('found parked bike row', bool(b), b)
    if not b: return
    await T(g, "(()=>{GH.player.teleport(%f,%f,0);__T.steps(30);__fr(24,50);return 1})()" % (b[0] + 3, b[1] + 3))
    r = await T(g, NB)
    print('NB_INFO', r)
    ck('near swap active > 0', bool(r and r['active'] > 0), r)
    # box cua xe gan phai bi an (basis = 0) nhung con vi tri (nearScooter)
    z = await T(g, "(()=>{const d=GH.addons.find(a=>a.id==='dressing');return [d.nearScooter(S_.x,S_.z,30),d.nbInfo().active]})()")
    ck('nearScooter still sees parked bikes (E-borrow ok)', bool(z and z[0] is True), z)
    # anh sau khi swap
    # camera selection: 4 corner offsets around the row, keep the ones whose
    # sight line to the bike is unobstructed (raycast), shoot each
    cnd = await T(g, """(()=>{const T3=GH.THREE;const ni=GH.addons.find(a=>a.id==='dressing').nbInfo();
      const t=[ni.cx,ni.cz];const tgt=new T3.Vector3(t[0],0.7,t[1]);const rc=new T3.Raycaster();rc.camera=GH.camera;
      const ms=[];GH.scene.traverse(o=>{if(o.isMesh&&o.visible&&!o.name.startsWith('dressing'))ms.push(o)});
      function open(p){try{const dir=tgt.clone().sub(p);const L=dir.length();dir.normalize();rc.set(p,dir);rc.far=L-0.5;
        return rc.intersectObjects(ms,false).length===0}catch(e){return false}}
      const out=[];for(const sx of [-1,1])for(const sz of [-1,1]){const p=new T3.Vector3(t[0]+sx*3.4,1.6,t[1]+sz*2.4);if(open(p))out.push([+p.x.toFixed(2),1.6,+p.z.toFixed(2)])}
      return {t:t,cand:out}})()""")
    print('CAND', cnd)
    print('NB_IM', await T(g, """(()=>{const o=[];GH.scene.traverse(m=>{if(m.isInstancedMesh&&m.name.startsWith('dressing_nearbike')){const a=m.instanceMatrix.array;o.push([m.name,m.count,m.visible,+a[12].toFixed(1),+a[13].toFixed(1),+a[14].toFixed(1),m.layers.mask])}});
      return [o,[+S_.x.toFixed(1),+S_.z.toFixed(1)],GH.camera.layers.mask]})()"""))
    print('NB_DBG', await T(g, "GH.addons.find(a=>a.id==='dressing').nbDbg()"))
    await g.js("(()=>{document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');GH.hud.visible(false);return 1})()")
    for i, c in enumerate((cnd or {}).get('cand', [])[:4]):
        await g.js("(()=>{const c=%s;GH.freeCam={p:c,l:[%f,0.7,%f]};for(let i=0;i<3;i++)__render();return 1})()" % (str(c), cnd['t'][0], cnd['t'][1]))
        await g.shot('nb_near%d' % i); print('ANH nb_near%d' % i, c)
    # di xa -> hang xe cu duoc tra lai box (co the co hang khac ben doat duoc swap moi)
    await T(g, "(()=>{GH.player.teleport(700,-400,0);__T.steps(30);__fr(24,50);return 1})()")
    r = await T(g, "(()=>{const d=GH.addons.find(a=>a.id==='dressing');return [d.nbAt(528,-179,45),d.nbInfo().active]})()")
    ck('far away: old row released (boxes restored)', bool(r and r[0] == 0), r)
    ex = [l for l in g.logs if l.startswith('EXC')]
    ck('no page exceptions', not ex, ex[:3])
    print('RESULT', sum(1 for _, ok in R if ok), '/', len(R), 'PASS')