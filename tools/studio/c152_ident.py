"""c152_ident.py - identify unnamed scene-level groups and city child #402.
  python3 tools/studio/play.py tools/studio/c152_ident.py"""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *

SEED = ('(()=>{try{localStorage.clear();%s}catch(e){}let a=42;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);'
        't=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();')

DESC = r"""(()=>{
const s=GH.scene;
const desc=(o,d)=>{if(!o)return 'null';let t=o.type+':'+(o.name||'?');
  if(o.isMesh){const g=o.geometry;const m=o.material;t+=' geo='+(g&&g.type)+'/'+(g&&g.attributes&&g.attributes.position?g.attributes.position.count:0)+'v mat='+(m&&m.type)+(m&&m.color?'#'+m.color.getHexString():'')+' inst='+(o.isInstancedMesh?o.count:'-')}
  t+=' kids='+o.children.length;
  if(d>0&&o.children.length)t+=' ['+o.children.slice(0,4).map(c=>desc(c,d-1)).join(' , ')+']';
  return t};
const out=[];
s.children.forEach((c,i)=>{if(!c.name&&c.type==='Group'&&c.children.length)out.push('#'+i+' '+desc(c,2))});
const city=s.children.find(c=>c.name==='city');
if(city&&city.children[402])out.push('city#402 '+desc(city.children[402],2));
const life=s.children.find(c=>c.name==='life');
if(life)out.push('life kids: '+life.children.map((c,i)=>i+':'+(c.name||c.type)+':'+c.children.length).join(' '));
return out.join('\n')})()"""

async def run(g):
    q = os.environ.get('Q', 'auto')
    w, h = [int(v) for v in os.environ.get('SIZE', '640,400').split(',')]
    await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
    await g.send('Page.addScriptToEvaluateOnNewDocument', source=SEED % ("localStorage.setItem('hanoi36_gfx','%s')" % q if q else ''))
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<12&&['card','intro','dialog'].includes(GH.story.debug.info().phase);i++){PILOT.tap('Enter');PILOT.frames(.6)}")
    await g.until('!!GH.scene.environment', 30)
    x, z = float(os.environ.get('X', 599)), float(os.environ.get('Z', -339))
    await g.js("GH.player.teleport(%f,%f,0);for(let i=0;i<30;i++)__step(1/60);" % (x, z))
    print(await g.js(DESC))

sc = {'run': run}