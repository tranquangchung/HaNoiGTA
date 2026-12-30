"""lang_anh.py - pictures of mission 39: ride up, talk, aim, throw, tray, Tham with the flowers."""
import sys, os, asyncio
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import nemdep_test as NT
async def snap(g, n):
    await g.js('window.__snapRender()'); await asyncio.sleep(0.8); await g.shot(n); await g.js('window.__renderOff()'); print('KQ', n, flush=True)
async def until(g, e, n=2400):
    return await g.js("(()=>{for(let i=0;i<%d;i++){const s=NDH.st(),G=s&&s.nd&&s.nd.G;if(!s)return 'het';if(%s)return 'ok '+i;NDH.__one();}const s=NDH.st();return 'lau '+(s&&s.phase);})()" % (n, e))
async def run(g):
    boot = NT.HELP
    if not await NT.boot(g): return
    print('KQ foot', await g.js("JSON.stringify([GH.player.state.onFoot,!!GH.player.state.vehicle])"))
    for n, e in (('1_ngam', "G&&G.phase==='minhAim'&&G.power>0.1"), ('2_bay', "G&&G.phase==='minhFly'&&G.proj.s>-4"), ('3_ne', "G&&G.duckT>0.45"),
                 ('4_mam', "G&&G.trayUp&&G.phase==='villWind'"), ('5_tham', "s.phase==='tham'&&s.thamS<1"), ('6_hoa', "s.given")):
        print('KQ', n, await until(g, e)); await snap(g, n)
    print('KQ het', await g.js("(()=>{for(let i=0;i<1500;i++){if(NDH.__one())return 'xong '+i;}return JSON.stringify(GH.story.debug.info().phase)})()"))
    await snap(g, '7_sau')
