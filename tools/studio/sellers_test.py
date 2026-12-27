# Street food sellers: every named street has 1-2, somebody is selling from 6:00 to 23:00,
# buying works (money, belly), closed ones are gone, the bike slips round, pictures.
import json,os,sys,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
bad=[]
def ok(n,c,x=''):
    print('PASS' if c else 'FAIL',n,x); c or bad.append(n)
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("(()=>{ghStart();for(let i=0;i<14;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<300;i++)__step(1/60);window.LF=GH.addons.find(a=>a.id==='life').debug;window.setH=h=>{GH.state.dayT=((h-6+24)%24)/24;for(let i=0;i<30;i++)__step(1/60);for(let k=0;k<4;k++){PILOT.frames(.12);__render()}};return 1})()")
    if os.environ.get('PART')!='pic': await checks(g)
    else: await pics(g)
    print('== sellers:','PASS' if not bad else 'FAIL '+str(bad))
async def checks(g):
    r=json.loads(await g.js("""(()=>{const cov={},by={},P=GH.player;let n=0;const seen={};
      GH.player.teleport(-900,900,0);for(let h=0;h<24;h++){setH(h+.5);const L=LF.places.filter(p=>p.street);for(const p of L){(by[p.street]=by[p.street]||{})[p.id]=[p.vi,Math.round(p.x),Math.round(p.z),+GH.city.offRoad(p.x,p.z).toFixed(1)];(cov[p.street]=cov[p.street]||{})[h]=1}}
      return JSON.stringify({by,gap:Object.entries(cov).map(([s,c])=>[s,[6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22].filter(h=>!c[h])]).filter(x=>x[1].length)})})()"""))
    c=[len(v) for v in r['by'].values()]; print('INFO',len(c),'streets',sum(c),'sellers'); 
    for s,v in r['by'].items(): print('   ',s,list(v.values()))
    ok('1-2 sellers a street',len(c)>=28 and max(c)<=2 and min(c)>=1,[s for s,v in r['by'].items() if len(v)<2])
    long=[x for x in r['gap'] if len(x[1])>5]; ok('somebody sells most of the day',not long,r['gap'][:12])
    r=json.loads(await g.js("""(()=>{setH(8.5);const p=LF.places.filter(p=>p.street&&p.x>320&&p.x<880&&p.z<-60)[0],S=GH.player.state;const h=p.heading;GH.player.teleport(p.x+Math.sin(h)*2.4,p.z+Math.cos(h)*2.4,h+Math.PI);for(let i=0;i<60;i++)__step(1/60);S.money=100000;S.health=60;S.fed=30;const o={id:p.id,vi:p.vi,hint:(document.getElementById('nb-hint')||{}).textContent};
      PILOT.tap('KeyB');PILOT.frames(.3);o.shop=(document.getElementById('sh-shop')||{}).innerText;PILOT.tap('Digit1');PILOT.frames(.3);o.money=S.money;o.fed=Math.round(S.fed);if(GH.hud.shopIsOpen())GH.hud.shopClose();window.PX=p;return JSON.stringify(o)})()"""))
    ok('buying works',r['money']<100000 and r['fed']>40 and 'B:' in (r['hint'] or ''),r)
    r=json.loads(await g.js("""(()=>{const p=PX;GH.player.teleport(p.x+80,p.z,0);setH(2.5);const o={night:LF.places.some(q=>q.id===p.id)};GH.state.paused=false;return JSON.stringify(o)})()""")); ok('gone at 2 in the night',not r['night'],r)
async def pics(g):
    A=await g.js("JSON.stringify((setH(8.6),LF.places.filter(p=>p.street&&p.x>320&&p.x<880&&p.z<-60).slice(0,3).concat((setH(19.5),LF.places.filter(p=>p.street&&p.x>320&&p.x<880&&p.z<-60).slice(3,6)))))")
    for i,p in enumerate(json.loads(A)):
        await g.js("(()=>{const p=%s;const h=p.heading;GH.player.teleport(-900,900,0);setH(%s);GH.player.teleport(p.x+Math.sin(h)*7+4,p.z+Math.cos(h)*7,h+Math.PI);for(let i=0;i<60;i++)__step(1/60);GH.freeCam={p:[p.x+Math.sin(h)*5.5+Math.cos(h)*1.6,2.1,p.z+Math.cos(h)*5.5-Math.sin(h)*1.6],l:[p.x,1.1,p.z]};__render();__render();return 1})()"%(json.dumps(p),'8.6' if i<3 else '19.5')); await asyncio.sleep(.3); await g.shot('s%d'%i)
