# Free roam: the wallet moves by exactly the price on the sign (metro, boats, stamps, garage, street trade).
import json,os,sys,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
bad=[]
def ok(n,c,x=''):
    print('PASS' if c else 'FAIL',n,x); c or bad.append(n)
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("(()=>{ghStart();for(let i=0;i<14;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<300;i++)__step(1/60);window.A=n=>GH.addons.find(a=>a.id===n);window.S=GH.player.state;window.st=n=>{for(let i=0;i<n;i++)__step(1/60)};return 1})()")
    J=lambda b: "(()=>{try{%s}catch(e){return JSON.stringify({err:String(e)})}})()"%b
    async def go(b): 
        r=await g.js(J(b)); return json.loads(r) if r and r[0] in '{[' else {'err':r}
    await g.js("import('/src/addons/trade_data.js').then(m=>{window.TD=m;return 1})")
    r=await go("""const T=A('trade'),sh=T.shops.find(s=>!/quê|cầm/i.test(s.vi)),o={vi:sh.vi};GH.player.teleport(sh.px,sh.pz,0);st(20);T.open();
      S.money=200000000;o.ids=Object.keys((window.TD.GOODS));o.t=[];for(const g of o.ids){const p=T.price(sh.id,g);if(!p||!p.sell)continue;if(o.t.length>5)break;const m=S.money,n=T.buy(g,2);if(n){const c=m-S.money;const b=T.price(sh.id,g);const m2=S.money,k=T.sell(g,1);o.t.push([g,n,p.sell,c,k,b.buy,S.money-m2,b.room,T.price(sh.id,g).room])}}T.close();return JSON.stringify(o)""")
    t=r.get('t') or []; ok('street trade: cost = price x 2, sale = price, one quota a street',len(t)>0 and all(abs(x[3]-2*x[2])<=x[2]*.05 and x[6]==x[5] and x[8]==x[7]-1 for x in t if x[4]) and any(x[4] for x in t),r)
    r=await go("""const G=A('garage'),o={};let b=G.bay;GH.player.teleport(b.x,b.z,0);st(20);o.v=!!S.vehicle;S.money=1000;o.op=G.open();const d=G.draft;d.perf=1;o.price=G.priceOf(Object.assign({},d,{perf:0}),d);o.poor=G.buy();o.m1=S.money;S.money=1000000;o.rich=G.buy();o.m2=S.money;G.close(false);GH.state.paused=false;return JSON.stringify(o)""")
    ok('garage',r.get('m1')==1000 and r.get('poor') is False and r.get('m2')==1000000-r.get('price',-1),r)
    r=await go("""const c=A('collect'),o={};S.money=0;const s=c.stamps.find(q=>!q.got)||c.stamps[0];GH.player.teleport(s.x,s.z,0);st(30);o.m=S.money;o.n=c.collected;st(60);o.m2=S.money;return JSON.stringify(o)""")
    ok('stamp pays 20k once',r.get('m')==20000 and r.get('m2')==20000,r)
    r=await go("""if(S.vehicle){PILOT.hold('KeyE',1);st(4);PILOT.hold('KeyE',0);st(40)}const M=A('metro'),o={foot:S.onFoot},q=M.stations[1];const D=M.debug().stations[1];GH.player.teleport(D.ex,D.ez,0);st(20);if(GH.police)GH.police.heat=0;
      const open=()=>{if(!M.menuOpen){PILOT.tap('KeyO');st(4)}};S.money=5000;open();o.menu=M.menuOpen;o.r1=M.board(0);o.m1=S.money;S.money=50000;open();o.r2=M.board(0);o.m2=S.money;st(60*20);o.m3=S.money;return JSON.stringify(o)""")
    ok('metro 8k, refused when short',r.get('m1')==5000 and r.get('m2')==42000 and r.get('m3')==42000,r)
    for k,f in (('swan',20000),('canoe',100000)):
        r=await go("""const B=GH.boats,o={};for(let i=0;i<1500&&A('metro').ride;i++)st(5);const d=B.docks.find(x=>x.kind==='%s');GH.player.teleport(d.land.x,d.land.z,0);st(20);o.foot=S.onFoot;S.money=%d;B.board('%s');o.m1=S.money;S.money=200000;B.board('%s');o.m2=S.money;o.ride=B.riding;st(30);B.exit();st(30);o.m3=S.money;return JSON.stringify(o)"""%(k,f-1000,k,k))
        ok(k+' %d'%f,r.get('m1')==f-1000 and r.get('m2')==200000-f and r.get('m3')==200000-f,r)
    await asyncio.sleep(3.3)
    r=await go("""const f=GH.gig.stats,b=f();GH.gig.stats=()=>Object.assign({},b,{done:b.done+2,money:b.money+90000});GH.mmenu.toggle();const t=document.body.innerText.match(/Hôm nay: [^\\n]*/);GH.mmenu.toggle();GH.gig.stats=f;return JSON.stringify({t:t&&t[0]})""")
    ok('board counts today',r.get('t')=='Hôm nay: 2 đơn, 90.000₫',r)
    print('== free money:','PASS' if not bad else 'FAIL '+str(bad))
