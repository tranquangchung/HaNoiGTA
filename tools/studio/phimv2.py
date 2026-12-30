import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('KQ', await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};const st=n=>{for(let i=0;i<n;i++)__step(1/60)};st(60);const P=GH.player,A=n=>GH.addons.find(a=>a&&a.id===n),o={};P.state.money=5e6;GH.state.dayT=.4;if(!P.state.onFoot){PILOT.tap('KeyE');st(60)}
      const B=A('thuyen_dep');let d=typeof B.dock==='function'?B.dock():B.dock;if(d&&d.x===undefined)d={x:d.px||d[0],z:d.pz||d[1]};if(d&&!isFinite(d.x))d=null;o.dock=JSON.stringify(d).slice(0,80);if(d)P.teleport(d.x,d.z);st(40);try{B.board()}catch(e){o.e=String(e)}st(60);const t=[typeof B.riding==='function'?B.riding():B.riding];const dc=()=>typeof B.deckCam==='function'?B.deckCam():B.deckCam;for(let i=0;i<3;i++){t.push(dc());PILOT.tap('KeyV');st(3)}o.thuyen=t;PILOT.tap('KeyO');st(120);
      const M=A('metro'),c=M.stations[0];P.teleport(c.ex-2,c.ez);st(60);PILOT.tap('KeyE');st(30);PILOT.tap('ArrowDown');st(5);PILOT.tap('KeyE');for(let i=0;i<900&&!M.ride;i++)st(1);st(60);const u=[!!M.ride];for(let i=0;i<4&&M.ride;i++){u.push(M.ride.view);PILOT.tap('KeyV');st(3)}o.tau=u;o.fpv=P.camera.fpv;return JSON.stringify(o)})()"""))
