"""c152_draw.py - count draw calls / triangles per scene root at a spot, per yaw.
  SIZE=1280,800 MS=0 SHOTS=0 python3 tools/studio/play.py tools/studio/c152_draw.py
Env: X, Z, YAWS (default 0,1.57,3.14,4.71), Q like gpucost, TOP (rows shown, default 25)."""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *

SEED = ('(()=>{try{localStorage.clear();%s}catch(e){}let a=42;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);'
        't=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();')

COUNT = r"""(()=>{const s=GH.scene,C={n:0,tri:0,tab:{},tabT:{},err:''};window.__DC=C;
const wraps=[];
s.traverse(o=>{if(o.__wcv)return;o.__wcv=1;const f=o.onBeforeRender;
  o.onBeforeRender=function(r,sc,cam,geo,mat){try{
    if(cam&&GH.camera&&cam!==GH.camera)return f.apply(this,arguments);   // lake-mirror pass: not counted
    C.n++;const g=geo||this.geometry;
    const t=(g&&g.attributes&&g.attributes.position)?(g.index?g.index.count:g.attributes.position.count)/3*(this.isInstancedMesh?this.count:1):0;
    if(t){C.tri+=t}
    let p=o;while(p.parent&&p.parent!==s)p=p.parent;
    // root/child-of-root/material so per-stall breakdown is visible
    let q=o;while(q&&q.parent!==p)q=q.parent;
    const sub=q?(q.name||('#'+p.children.indexOf(q))):'';
    const k=(p.name||p.type)+(sub?('/'+sub):'')+'|'+(mat?(Array.isArray(mat)?'multi':(mat.type||'?')):'?');
    C.tab[k]=(C.tab[k]||0)+1;
    if(g&&g.attributes&&g.attributes.position){C.tabT[k]=(C.tabT[k]||0)+t}}catch(e){C.err+=e.message+' '}
    return f.apply(this,arguments)};wraps.push(o)});
return wraps.length})()"""

LIST = r"""(()=>{const s=GH.scene;return s.children.map(c=>c.type+':'+(c.name||'?')+':'+c.children.length).join(' ')})()"""

DUMP = """(()=>{const C=__DC;const out={n:C.n,tri:Math.round(C.tri),err:C.err.slice(0,200),tab:Object.entries(C.tab).sort((a,b)=>b[1]-a[1]).slice(0,%d),tabT:Object.entries(C.tabT).sort((a,b)=>b[1]-a[1]).slice(0,%d)};C.n=0;C.tri=0;C.tab={};C.tabT={};return JSON.stringify(out)})()"""

async def run(g):
    q = os.environ.get('Q', 'auto')
    x, z = float(os.environ.get('X', 599)), float(os.environ.get('Z', -339))
    yaws = [float(v) for v in os.environ.get('YAWS', '0,1.57,3.14,4.71').split(',')]
    top = int(os.environ.get('TOP', 25))
    w, h = [int(v) for v in os.environ.get('SIZE', '1280,800').split(',')]
    await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
    await g.send('Page.addScriptToEvaluateOnNewDocument', source=SEED % ("localStorage.setItem('hanoi36_gfx','%s')" % q if q else ''))
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<12&&['card','intro','dialog'].includes(GH.story.debug.info().phase);i++){PILOT.tap('Enter');PILOT.frames(.6)}")
    await g.until('!!GH.scene.environment', 30)
    await g.js("(()=>{const on=performance.now.bind(performance);let t=on();performance.now=()=>t;const R=window.__render;window.__render=()=>{t+=1000/60;R()}})()")
    print('WRAPS', await g.js(COUNT))
    print('SCENE', await g.js(LIST))
    for yaw in yaws:
        await g.js("GH.player.teleport(%f,%f,%f);GH.player.camera.yaw=%f;GH.player.camera.snap=true;for(let i=0;i<60;i++)__step(1/60);__render();" % (x, z, yaw, yaw))
        d = json.loads(await g.js(DUMP % (top, top)))
        print('YAW %.2f  calls %d  tris %d  err %s' % (yaw, d['n'], d['tri'], d['err']))
        for k, n in d['tab']:
            print('    %-60s %d' % (k[:60], n))
        print('  -- top by triangles:')
        for k, n in d['tabT'][:12]:
            print('    %-60s %d' % (k[:60], int(n)))

sc = {'run': run}