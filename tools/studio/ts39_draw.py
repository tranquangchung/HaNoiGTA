# ts39_draw: do so lan ve (renderer.info.render.calls) tu view cao toan khu vuc
# + khi tau chay, de phong ve "khong tang qua 2%" trong BAO_CAO
import sys,os,asyncio,json,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await g.js("(()=>{try{window.__fix=()=>{const s=GH.player.state;s.dead=false;s.deadT=0;s.health=100;if(s.vehicle)s.vehicle=null;s.onFoot=true;s.speed=0};window.__sim=(sec)=>{const N=Math.round(sec*60);for(let i=0;i<N;i++){__step(1/60);GH.player.state.health=100}};return 'OK'}catch(e){return 'LOI '+e.stack}})()")
    # view cao xuong khu pho duong tau: toan canh + tau trong khung
    await g.js('GH.freeCam={p:[560,150,-560],l:[560,0,-880]}')
    # cho tau tat xa (trainNext > 12s)
    t=0
    while t<80:
        if float(await g.js('GH.traffic.trainNext("trainst")'))>12: break
        await g.js('window.__sim(0.5)'); t+=0.5
    await g.js('window.__fix();window.__render();window.__render()')
    c_off=await g.js('GH.renderer.info.render.calls')
    # cho tau chay vao giua pho (z trong -900..-760) roi do lai
    t=0; zt=None
    while t<80:
        a,z=json.loads(await g.js('JSON.stringify((()=>{const ts=GH.traffic.trainState();return [ts.active?1:0,ts.z|0]})())'))
        if a and -900<z<-760: zt=z; break
        await g.js('window.__sim(0.5)'); t+=0.5
    if zt is None:
        print('TS39DRAW KHONG THAY TAU'); return
    await g.js('window.__fix();window.__render();window.__render()')
    c_on=await g.js('GH.renderer.info.render.calls')
    print('TS39DRAW view-cao off=%s on=%s delta=%s tau z=%s'%(c_off,c_on,(c_on or 0)-(c_off or 0),zt))
    print('TS39DONE')