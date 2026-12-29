# can every achievement really be earned? KIND = tem | cau | bat | choi | le | mua
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
K = os.environ.get('KIND', 'bat')
H = """(()=>{window.A=(i)=>GH.addons.find(a=>a.id===i);window.ACH=A('achieve');window.S_=GH.player.state;
 window.st=(n)=>__T.steps(n);window.un=(i)=>{ACH.pollNow();const p=ACH.progress(i);return p?[+p.v.toFixed(2),p.goal,p.unlocked]:null};
 window.foot=()=>{if(S_.vehicle)GH.player.detachVehicle()};S_.money=3000000;S_.health=100;
 window.key=(c,up)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code:c,key:c,bubbles:true}));return 1})()"""
async def run(g):
    await patched(g, os.environ['GAME'])
    if K == 'tem': await g.js("(()=>{const s=GH.addons.find(a=>a.id==='collect').stamps;window.SP_=s.map(t=>[t.x,t.z]);return 1})()")
    await g.js(PRE); await g.js(HELP); await T(g, H)
    async def j(name, code, ids):
        r = await T(g, "(()=>{try{const x=(()=>{%s})();const o={};for(const i of %s)o[i]=un(i);return {x,o}}catch(e){return {err:String(e.stack).slice(0,300)}}})()" % (code, ids))
        ok = bool(r) and 'o' in r and all(v and v[2] for v in r['o'].values())
        print('KQ', name, str(r)[:300]); ck('T ' + name, ok, r); return r
    if K == 'tem':
        await T(g, "(()=>{A('collect').stamps.forEach((t,i)=>{t.x=SP_[i][0];t.z=SP_[i][1]});return 1})()")
        for a in range(0, 30, 5):
            await T(g, "(()=>{foot();for(let i=%d;i<%d;i++){const q=window.SP_[i];GH.player.teleport(q[0],q[1],0);st(3);const t=A('collect').stamps[i];if(t.x<9e4){GH.player.teleport(t.x,t.z,0);st(8)}}return 1})()" % (a, a + 5))
        for _ in range(4):
            await T(g, "(()=>{const c=A('collect');const L=c.stamps.filter(t=>!c.save.got.includes(t.id)).slice(0,6);for(const t of L){for(let k=0;k<30&&S_.dead;k++)st(20);S_.health=100;GH.player.teleport(t.x,t.z,0);st(10)}return L.length})()")
        await j('stamps', "const c=A('collect');return c.stamps.filter(t=>!c.save.got.includes(t.id)).map(t=>[t.id,t.x,t.z,t.y])", "['stamps10','stamps30']")
    if K == 'cau':
        for ty in ('scooter', 'motor'):
            r = await T(g, """(()=>{foot();const v=GH.vehicleTypes['%s']({x:890,z:-157.5,heading:Math.PI/2});GH.player.attachVehicle(v);let m=0;key('ArrowUp');key('ShiftLeft');
              return {v:!!v}})()""" % ty)
            for _ in range(6):
                r = await T(g, "(()=>{window.M_=window.M_||{};let m=0;for(let i=0;i<300;i++){st(1);const v=S_.vehicle;if(!v)break;v.state.heading=Math.PI/2;m=Math.max(m,v.state.speed*3.6)}M_['%s']=Math.max(M_['%s']||0,m);return {M_,x:S_.x,z:S_.z,y:S_.y}})()" % (ty, ty))
            print('XE', ty, r)
        await j('bridge+speed', "return M_", "['longbien','kmh80','kmh120','first_ride']")
    if K == 'bat':
        await j('nails posts x3', "const L=[];for(let k=0;k<3;k++){foot();GH.nails.debug.summon();st(5);const b0=GH.nails.busts;for(let i=0;i<40&&GH.nails.busts===b0&&GH.nails.job;i++){const n=GH.nails.job;GH.player.teleport(n.x,n.z,0);S_.attackT=0;st(1);S_.attackT=.4;st(1)}L.push(GH.nails.busts);st(200)}return L", "['nailbust']")
        await j('thief posts x3', "const vi='Bắt xong trộm chó phố cổ! Nó chạy chưa hết phố',L=[];for(let k=0;k<3;k++){L.push(GH.feed.post(vi,'Dog thief caught','dogthief'));}return L", "['dogcatch']")
        await j('bulky posts x3', "const L=[];for(let k=0;k<3;k++)L.push(GH.feed.post('Giao \"Tủ lạnh\" xong!','Delivered a fridge','bulky'));return L", "['bulky3']")
        await j('failures do not count', "const a=un('dogcatch')[0],b=un('nailbust')[0];GH.feed.post('Trộm chó chạy thoát mất rồi… Cún vẫn nằm trong lồng sau xe nó.','The dog thief got away…','dogthief');GH.feed.post('Thằng rải đinh chạy thoát','The nail scatterer escaped','nails');if(un('dogcatch')[0]!==a||un('nailbust')[0]!==b)throw new Error('counted a miss');return 1", "[]")
    if K == 'choi':
        await j('thuoc lao', "foot();const r=GH.thuoclao.debugHit();st(120);return r", "['thuoclao']")
        await j('breath test', "return GH.biahoi.debug.catchTest()", "['breath']")
        await j('first story mission', "GH.story.debug.complete('ch1m1');st(60);return GH.story.debug.info().done", "['mission1']")
        await j('during a story mission', "GH.story.debug.start('ch1m2');st(30);GH.feed.post('Có người đăng Facebook hết xăng','SOS','fuelsos');return GH.story.isActive()", "['sos']")
        await j('trial + rain + walk', "ACH.bump('timetrial',1);ACH.bump('banhmi',1e6);return 1", "['timetrial','banhmi']")
    if K == 'le':
        await j('Tet fireworks', "foot();GH.player.teleport(238,110,0);GH.festival.setDay(23);GH.state.dayT=17.99/24;for(let i=0;i<14;i++)st(120);return GH.festival.stats().show", "['fireworks']")
        await j('lion dance', "GH.festival.setDay(15);let f=null;for(const d of [14,15,16,17]){GH.festival.setDay(d);GH.state.dayT=13.5/24;st(200);const t=GH.festival.stats().troupe;if(t){f=[d,t.x,t.z];GH.player.teleport(t.x+4,t.z+4,0);st(120);break}}return f", "['liondance']")
        await j('puppet', "const e=GH.events;GH.festival.setDay(2);GH.state.dayT=13.6/24;const p=e.view||e.stage;GH.player.teleport(p.x,p.z,0);e.cooldown=0;for(let i=0;i<16;i++)st(120);return [e.active,p]", "['puppet']")
    if K == 'mua':
        await j('trade', "const t=A('trade'),L=[];foot();S_.money=5e7;const s=t.shops[0];return t.shops.slice(0,3)", "['millionaire']")
        await j('trade profit', "const t=A('trade');GH.state.dayT=4/24;for(const id of ['hangdao','hangma','hangbac']){const s=t.shops.find(q=>q.id===id);GH.player.teleport(s.px,s.pz,0);st(30);const I=t.state.inv;for(const g of ['lua','silk','gom','gold','vang','bac','silver','den','mask','tra','vai']){let p;try{p=t.price(id,g)}catch(e){continue}if(!p||!(p.buy>0))continue;I[g]={q:3,paid:Math.round(p.buy*.5),cond:1};const n0=ACH.progress('trade10m').v;t.close();const op=t.open('shop');const got=t.sell(g,1);const n1=ACH.progress('trade10m').v;if(n1>n0)return [id,g,p,n0,n1];}}throw new Error('no profitable sale counted '+t.nearShop()+JSON.stringify(Object.keys(t.state.inv)))", "[]"); print('LAI', K)
    if K == 'khac':
        await j('honk + explorer', "ride_();for(let i=0;i<100;i++)key('KeyH');for(const p of [[599,-339],[0,-190],[-620,120],[-560,-250],[560,-760],[690,700]]){GH.player.teleport(p[0],p[1],0);st(5);ACH.pollNow()}return 1".replace('ride_();',"const v=GH.vehicleTypes.scooter({x:S_.x+2,z:S_.z,heading:0});GH.player.attachVehicle(v);"), "['honk100','explorer']")
        await j('death at 3 stars is no escape', "GH.story.debug.complete('ch1m1');st(60);GH.police.heatCap=5;foot();GH.police.setHeat(3);const a=GH.police.stars;ACH.pollNow();S_.health=0;for(let i=0;i<10;i++){st(30);ACH.pollNow()}if(un('escape3')[0])throw new Error('death counted as escape, stars '+a);return a", "['died']")
        await j('escape 3 stars', "S_.health=100;GH.police.setHeat(3);const a=GH.police.stars;if(a<3)throw new Error('no stars '+a);ACH.pollNow();GH.police.clear();st(5);return a", "['escape3']")
        await j('pawn', "const t=A('trade');GH.state.dayT=4/24;const L=[];for(const s of t.shops){if(!/cam|pawn/i.test(s.id+s.vi)&&!/cầm/i.test(s.vi))continue;GH.player.teleport(s.px,s.pz,0);st(30);t.state.inv.lua={q:2,paid:1e5,cond:1};t.close();t.open('shop');L.push(s.id,t.nearShop(),t.pawn('lua',1))}return L", "['pawn']")
        await j('garage stage 3', "const G=A('garage');S_.money=5e8;const v=GH.vehicleTypes.scooter({x:S_.x+2,z:S_.z,heading:0});GH.player.attachVehicle(v);const b=Array.isArray(G.bay)?G.bay[0]:G.bay;if(b){GH.player.teleport(b.x,b.z,0);v.state.x=b.x;v.state.z=b.z;st(5)}G.open();if(!G.draft)throw new Error('not open '+JSON.stringify(b));G.draft.perf=3;const r=G.buy();return [r,b]", "['stage3']")
        await j('grab stats', "return [GH.grab.dests().length,GH.gig.stats().done,!!A('metro')]", "[]")
