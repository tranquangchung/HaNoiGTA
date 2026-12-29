# code151: probe the world spots for loi 3/4/5 (floating hat, lake strip, mid-air sitter)
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()')
    await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    # clear the chapter title card the same way c151_bre does, else shots show it
    await g.js("GH.story.debug.load({introSeen:true,done:[]})")
    await g.js("for(let i=0;i<200&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    await g.js("for(let i=0;i<120;i++)__step(1/60)")
    # loi 3: nón lá trên ghế quán vỉa hè phố cổ — look around the stool cluster
    for nm, x, z, h in [('stool_a', 599, -335, 3.14), ('stool_b', 596, -342, 0.0)]:
        await g.js("GH.player.teleport(%d,%d,%f)" % (x, z, h))
        await g.js("for(let i=0;i<60;i++)__step(1/60)")
        await snap(g, 'c151_' + nm)
    # dump cone-ish / floating objects near the stools
    d3 = await g.js("""JSON.stringify((()=>{const out=[];const S=GH.scene||GH.game&&GH.game.scene;if(!S)return out;
      S.traverse(o=>{if(!o.isMesh)return;const p=o.getWorldPosition(new (o.position.constructor)());
      if(p.x>585&&p.x<615&&p.z>-355&&p.z<-325&&p.y>0.4){const gg=o.geometry&&o.geometry.type||'?';
      out.push([gg,Math.round(p.x*10)/10,Math.round(p.y*10)/10,Math.round(p.z*10)/10,o.name||'']);}});return out.slice(0,40);})())""")
    print('STOOL_OBJ', d3)
    # loi 4: dải trắng ven hồ + tấm xanh lơ lửng gần (280,43)
    await g.js("GH.player.teleport(280,52,3.14)")
    await g.js("for(let i=0;i<60;i++)__step(1/60)")
    await snap(g, 'c151_lake')
    d4 = await g.js("""JSON.stringify((()=>{const out=[];const S=GH.scene||GH.game&&GH.game.scene;if(!S)return out;
      S.traverse(o=>{if(!o.isMesh)return;const p=o.getWorldPosition(new (o.position.constructor)());
      if(p.x>262&&p.x<300&&p.z>28&&p.z<58&&p.y>1.2){const gg=o.geometry&&o.geometry.type||'?';
      const m=o.material&&o.material.color?('#'+o.material.color.getHexString()):'';
      out.push([gg,m,Math.round(p.x*10)/10,Math.round(p.y*10)/10,Math.round(p.z*10)/10,o.name||'']);}});return out.slice(0,60);})())""")
    print('LAKE_OBJ', d4)
    # loi 5: bàn nhậu ch10m49 ~ (568,-308) — ai ngồi giữa không khí?
    await g.js("GH.story.debug.load({introSeen:true,done:%s})" % __import__('json').dumps(
        ['ch10m48'] if os.environ.get('PREV48', '1') == '1' else []))
    await g.js("for(let i=0;i<120&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    await g.js("GH.player.teleport(568,-303,3.14)")
    await g.js("for(let i=0;i<60;i++)__step(1/60)")
    await snap(g, 'c151_table')
    d5 = await g.js("""JSON.stringify((()=>{const out=[];const S=GH.scene||GH.game&&GH.game.scene;if(!S)return out;
      S.traverse(o=>{if(!o.isMesh)return;const p=o.getWorldPosition(new (o.position.constructor)());
      if(p.x>560&&p.x<578&&p.z>-316&&p.z<-300){const gg=o.geometry&&o.geometry.type||'?';
      out.push([gg,Math.round(p.x*10)/10,Math.round(p.y*10)/10,Math.round(p.z*10)/10,o.name||'']);}});return out.slice(0,50);})())""")
    print('TABLE_OBJ', d5)
    print('PROBE_DONE')