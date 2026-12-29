# food menu names all three bars, and buying really moves them
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    r = await T(g, """(()=>{GH.state.dayT=2/24;const p=GH.player,s=p.state;if(s.vehicle)p.detachVehicle();s.money=500000;const L=GH.addons.find(a=>a.id==='life');
      const q=(L.debug.places||[]).find(x=>/phobatdan/.test(x.id||(x.d&&x.d.id)))||{x:360,z:-330};p.teleport(q.x,q.z,0);__T.steps(90);s.health=40;s.fed=40;s.stamina=60;L.key({code:'KeyB'});
      const m=document.getElementById('sh-shop');const o=GH.hud.toast;window.__TT=[];GH.hud.toast=function(a){__TT.push(String(a));return o.apply(this,arguments)};
      return {menu:m?m.innerText.slice(0,300):null,open:GH.hud.shopIsOpen()}})()""")
    print('MENU', r); await g.shot('menu')
    b = await T(g, "(()=>{const s=GH.player.state,a=[s.fed,s.health,s.stamina].map(Math.round);window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit1',key:'1',bubbles:true}));return {a,b:[s.fed,s.health,s.stamina].map(Math.round),TT:__TT}})()")
    print('AN', b); ck('E1 menu names no + mau + the luc', r['menu'] and ' no ·' in r['menu'] and 'máu' in r['menu'], r)
    ck('E2 all three bars rise', all(y > x for x, y in zip(b['a'], b['b'])), b)
