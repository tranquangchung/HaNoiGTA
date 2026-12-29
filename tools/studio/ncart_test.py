# code156 test — near food-cart GLB swap (dressing.js task2):
#   banhmi.glb loads+bakes, carts <=27 m swap (box body+canopy hidden,
#   position kept), >33 m restore boxes, no console exceptions.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/ncart_test.py
import sys, os, math, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, R

NC = "(()=>{const d=GH.addons.find(a=>a.id==='dressing');return d&&d.ncInfo?d.ncInfo():null})()"

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    NT = os.environ.get('NIGHT', '0') == '1'   # code156: night variant for shot pairs
    await T(g, "(()=>{GH.state.dayT=%s;window.S_=GH.player.state;if(S_.vehicle)GH.player.detachVehicle();"
               "window.__fr=(n,ms)=>{let t=performance.now();for(let i=0;i<n;i++){t+=ms;__frame(t)}return 1};return 1})()"
             % ('.75' if NT else '9/24'))
    if NT:
        await g.js("GH.addons.find(a=>a.id==='gfx').loadAll()")
        await g.until("GH.addons.find(a=>a.id==='gfx').envReady", 60)
        await g.js("(()=>{for(let i=0;i<4;i++){__step(1/60);__render()}for(let i=0;i<120;i++)GH.addons.find(a=>a.id==='gfx').frame(1/30);})()")
    # doi banhmi.glb nap (loadAsync) — ncInfo().ready
    r = None
    for i in range(24):
        r = await T(g, NC)
        if r and r.get('ready'): break
        await asyncio.sleep(0.5)
    ck('nc ready (banhmi baked)', bool(r and r['ready']), r)
    ck('city carts collected', bool(r and r['carts'] > 0), r)
    # tim xe banh mi gan nhat vao goc anh before (560,-184)
    c = await T(g, """(()=>{const M4=new GH.THREE.Matrix4();const o=[];
      GH.scene.traverse(m=>{if(m.isInstancedMesh&&(m.name==='LI.cartBody'||(m.name||'').startsWith('LI.cartBody#'))){
        for(let i=0;i<m.count;i++){m.getMatrixAt(i,M4);o.push([M4.elements[12],M4.elements[14]])}}});
      let q=1e9,b=null;for(const p of o){const d=Math.hypot(p[0]-560,p[1]+184);if(d<q){q=d;b=p}}
      return b?[+b[0].toFixed(2),+b[1].toFixed(2)]:null})()""")
    ck('found city cart near (560,-184)', bool(c), c)
    if not c: return
    await T(g, "(()=>{GH.player.teleport(%f,%f,0);__T.steps(30);__fr(24,50);return 1})()" % (c[0] + 4, c[1] + 4))
    r = await T(g, NC)
    print('NC_INFO', r)
    ck('near swap active > 0', bool(r and r['active'] > 0), r)
    # box + ong can cua xe gan phai bi an (basis = 0) nhung con vi tri
    z = await T(g, """(()=>{const M4=new GH.THREE.Matrix4();const out={body:0,can:0,n:0};
      const tx=%f,tz=%f;
      GH.scene.traverse(m=>{if(!m.isInstancedMesh)return;
        const nm=m.name||'';if(nm!=='LI.cartBody'&&nm!=='LI.cartCan'&&!(nm.startsWith('LI.cartBody#'))&&!(nm.startsWith('LI.cartCan#')))return;
        for(let i=0;i<m.count;i++){m.getMatrixAt(i,M4);const e=M4.elements;
          if(Math.hypot(e[12]-tx,e[14]-tz)<1){out.n++;
            const hid=(e[0]===0&&e[1]===0&&e[2]===0);
            if(nm.startsWith('LI.cartBody')){if(hid)out.body++;}else{if(hid)out.can++}}}});
      const d=GH.addons.find(a=>a.id==='dressing');out.swapped=d.ncAt(tx,tz,6);
      return out})()""" % (c[0], c[1]))
    print('NC_HIDE', z)
    ck('near cart box+canopy hidden, position kept', bool(z and z['body'] >= 1 and z['can'] >= 1 and z['swapped'] >= 1), z)
    # anh sau khi swap — chon goc camera thong qua raycast (tuong chan thi bo)
    cnd = await T(g, """(()=>{const T3=GH.THREE;const t=[%f,%f];const tgt=new T3.Vector3(t[0],1.0,t[1]);const rc=new T3.Raycaster();rc.camera=GH.camera;
      const ms=[];GH.scene.traverse(o=>{if(o.isMesh&&o.visible&&!o.name.startsWith('dressing'))ms.push(o)});
      function open(p){try{const dir=tgt.clone().sub(p);const L=dir.length();dir.normalize();rc.set(p,dir);rc.far=L-0.6;
        return rc.intersectObjects(ms,false).length===0}catch(e){return false}}
      const out=[];for(const sx of [-1,1])for(const sz of [-1,1]){const p=new T3.Vector3(t[0]+sx*3.2,1.7,t[1]+sz*3.2);if(open(p))out.push([+p.x.toFixed(2),1.7,+p.z.toFixed(2)])}
      return {t:t,cand:out}})()""" % (c[0], c[1]))
    print('CAND', cnd)
    await g.js("(()=>{document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');GH.hud.visible(false);return 1})()")
    for i, cc in enumerate((cnd or {}).get('cand', [])[:2]):
        await g.js("(()=>{const c=%s;GH.freeCam={p:c,l:[%f,1.0,%f]};for(let i=0;i<3;i++)__render();return 1})()" % (str(cc), cnd['t'][0], cnd['t'][1]))
        await g.shot('nc_near%d' % i); print('ANH nc_near%d' % i, cc)
    # di xa -> xe cu duoc tra lai box
    await T(g, "(()=>{GH.player.teleport(700,-400,0);__T.steps(30);__fr(24,50);return 1})()")
    r = await T(g, "(()=>{const d=GH.addons.find(a=>a.id==='dressing');return [d.ncAt(%f,%f,45),d.ncInfo().active]})()" % (c[0], c[1]))
    ck('far away: cart released (boxes restored)', bool(r and r[0] == 0), r)
    ex = [l for l in g.logs if l.startswith('EXC')]
    ck('no page exceptions', not ex, ex[:3])
    print('RESULT', sum(1 for _, ok in R if ok), '/', len(R), 'PASS')