# ts39: pho duong tau — 5' sim dem xe lot vao hanh lang, anh tan mat (cao/thap/ dem), 8 khung di toi, so lan ve
import sys,os,asyncio,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
SETUP="""(()=>{try{
  // hanh lang = đúng phố đường tàu (z -700..-980), rộng ra 2m hai đầu;
  // làn 298 kết thúc tại nút đầu phố (560,-700) nên xe quay đầu ở đó là hợp lệ
  window.__in=(x,z)=>Math.abs(x-560)<10&&z>-978&&z<-702;
  // dem lan sinh vien (lay mau moi 3 buoc = 0.05s) trong hanh lang + doi ta uong
  window.__sim=(sec)=>{const N=Math.round(sec*60);let n=0,cn=0,tr=0;const bad=[];
    for(let i=0;i<N;i++){__step(1/60);GH.player.state.health=100;
      if(i%3===0){const T=GH.traffic;
        for(const a of [T.cars,T.scooters,T.buses,T.cyclos])for(const v of a)
          if(v&&window.__in(v.x,v.z)){n++;if(bad.length<6)bad.push([v.x|0,v.z|0,v.kind||v.t||'?'])}
        const ch=(GH.police&&GH.police._chasers)||[];
        for(const c of ch)if(c.mode!=='out'&&window.__in(c.x,c.z))cn++;
        const ts=T.trainState();if(ts.active&&ts.kind==='trainst')tr++;}
    }
    return{n,cn,bad,tr}};
  window.__render2=()=>{window.__render();window.__render()};
  window.__far=()=>GH.traffic.trainNext('trainst')>10;
  window.__tr=()=>{const ts=GH.traffic.trainState();return [ts.active?1:0,ts.z|0]};
  // park off the rails (lane head, north of the street): polling sim must never
  // let a train down the player; also force the player back on foot / alive
  window.__park=()=>{GH.player.teleport(566,-620,0);window.__fix()};
  window.__fix=()=>{const s=GH.player.state;s.dead=false;s.deadT=0;s.health=100;
    if(s.vehicle)s.vehicle=null;s.onFoot=true;s.speed=0;};
  // anh tan mat: teleport + render 2 frame + chup
  window.__tp=(x,z,h)=>{GH.player.teleport(x,z,h);window.__render2()};
  return 'OK';
}catch(e){return 'LOI '+e.stack}})()"""
async def shot2(g,name):
    await g.js('window.__render2()')
    await asyncio.sleep(0.25)
    await g.shot(name)
async def waitTrain(g,active,want,zmax=-1e9,limit=60):
    # tiep tuc sim cho den khi tau hop le (active) va z < zmax (da chay vao pho)
    t=0
    while t<limit:
        r=await g.js("(()=>{const ts=GH.traffic.trainState();return JSON.stringify({a:ts.active,k:ts.kind,z:ts.z|0,e:ts.eta|0,n:GH.traffic.trainNext('trainst')|0})})()")
        d=json.loads(r)
        if (not active or d['a']) and d['k']=='trainst' and (zmax==-1e9 or d['z']<zmax): return d
        await g.js('window.__sim(0.5)'); t+=0.5
    return None
async def run(g):
    low = os.environ.get('LOWFX')=='1'
    await patched(g, os.environ['GAME'] + ('?lowfx=1' if low else ''))
    await g.js(PRE)
    print('TS39 setup', await g.js(SETUP))
    tag = 'low_' if low else ''
    # --- A: 5 phut mô phỏng, đếm xe lọt (player dop beat, co 2.5 sao de sinh canh sat) ---
    if not low:
        await g.js('GH.player.teleport(578,-840,0)')
        await g.js('GH.police.addHeat(2.5)')
        tot={'n':0,'cn':0,'tr':0,'bad':[]}
        SIM=float(os.environ.get('SIMSEC','300')); NC=int(os.environ.get('SIMCHUNK','6'))
        for c in range(NC):
            await g.js('GH.police.addHeat(2)')
            r=json.loads(await g.js('JSON.stringify(window.__sim(%g))'%(SIM/NC)))
            tot['n']+=r['n']; tot['cn']+=r['cn']; tot['tr']+=r['tr']
            if r['bad']: tot['bad']+=r['bad']
            print('TS39 sim chunk',c,r)
        print('TS39 SIM %gs: xe lot vao hanh lang = '%SIM + str(tot['n']), 'doi canh sat =',tot['cn'],'tau trainst phuc hoi =',tot['tr'],'bad',tot['bad'][:6])
        print('TS39 SIM PASS' if tot['n']==0 and tot['cn']==0 and tot['tr']>0 else 'TS39 SIM FAIL')
        if os.environ.get('SHOTS','1')!='1': return
        await shots(g,tag)
    else:
        await shots(g,tag)
    print('TS39 logs tail; done')

async def quiet(g,limit=70):
    # cho tau cach xa (trainNext>10s) de anh tinh khong bi tau nam can camera
    t=0
    while t<limit:
        if (await g.js('window.__far()')) is True: return True   # g.js tra bool da parse
        await g.js('window.__sim(0.5)'); t+=0.5
    return False
async def train_in(g,zlo,zhi,limit=70):
    # cho tau trainst dang chay va mau (z) nam trong khoang (zlo,zhi)
    t=0
    while t<limit:
        a,z=json.loads(await g.js('JSON.stringify(window.__tr())'))
        if a and zlo<z<zhi: return z
        await g.js('window.__sim(0.5)'); t+=0.5
    return None
async def day(g,hr=0.29):
    # dong ho = (6+dayT*24)%24 -> 0.29 ~ 13:00 ban ngay; dayT chay theo sim,
    # dat lai gio truoc moi anh
    await g.js('GH.state.dayT=%g;window.__sim(2)'%hr)
async def shots(g,tag):
    # chu y: moi vong poll __sim deu co the lam tau bam player (player nam tren
    # ray) -> truoc moi lan doc/render phai __fix() + teleport lai goc nhin
    await g.js('window.__park()')
    # --- so lan ve: cung mot goc nhin, tau tat vs tau chay (+2 mesh chi tiet) ---
    await quiet(g)
    await g.js('GH.player.teleport(560,-840,Math.PI)')
    await day(g)
    await g.js('window.__render2()')
    c_off=await g.js('GH.renderer.info.render.calls')
    zt=await train_in(g,-960,-700)
    await g.js('window.__fix();GH.player.teleport(560,-840,Math.PI);window.__render2()')
    c_on=await g.js('GH.renderer.info.render.calls')
    print('TS39 DRAWS off=%s on=%s delta=%s (tau z=%s)'%(c_off,c_on,(c_on or 0)-(c_off or 0),zt))
    # --- anh tan mat: dau pho, giua pho (doi tau tat), tau toi, ban dem ---
    await g.js('window.__park()'); await quiet(g)
    await g.js('window.__fix();window.__tp(558.6,-694,Math.PI)'); await day(g)
    await shot2(g,tag+'ts_dau_pho')
    await g.js('window.__park()'); await quiet(g)
    await g.js('window.__fix();window.__tp(558.6,-840,Math.PI)'); await day(g)
    await shot2(g,tag+'ts_giua_pho')
    await g.js('window.__park()')
    zt=await train_in(g,-860,-780)
    if zt is not None:
        # player dap te ben le duong ray; freeCam (main.js:980) dat may anh
        # ngang mat tinh tu vi tri dau tau, doc lap voi yaw cua player rig
        await g.js('window.__fix();window.__tp(564.5,%d,Math.PI)'%(zt-14))
        zt2=float(await g.js('window.__tr()[1]'))
        # may anh dat cach dau tau ~34m, le en trai ray ~2.8m: mat dau tau + cao
        # dong nguoi ven ray cung luc trong khung
        await g.js('GH.freeCam={p:[557.2,1.75,%d],l:[559.5,2.3,%d]};for(let i=0;i<3;i++)__step(1/60);for(let i=0;i<2;i++)__render()'%(zt2-34,zt2-16))
        await shot2(g,tag+'ts_tau_toi')
        await g.js('GH.freeCam=null')
        print('TS39 tau anh z',zt,'->',zt2)
    else: print('TS39 KHONG THAY TAU')
    await g.js('window.__park()'); await quiet(g,limit=90)
    await g.js('GH.state.dayT=0.66;window.__sim(2)')   # 0.66 ~ 21:50 ban dem
    await g.js('window.__fix();window.__tp(558.6,-800,Math.PI)'); await shot2(g,tag+'ts_ban_dem')
    # --- 8 khung lien tiep khi di toi: di bo vao pho, tam dung khi tau chay ---
    await g.js('PILOT.hold("ArrowUp",1);PILOT.hold("ShiftLeft",1)')
    for k in range(8):
        await g.js('window.__park()')
        w=0
        while w<60:   # cho tau con >=14s nua moi di bo (day 2s + sim 10s)
            t=float(await g.js('GH.traffic.trainNext("trainst")'))
            if t>14: break
            await g.js('window.__sim(1)'); w+=1
        await g.js('window.__fix();window.__tp(558.6,%d,Math.PI)'%(-702-30*k))
        await day(g,0.29)
        await g.js('window.__sim(10)')
        await shot2(g,'%sts_k%d'%(tag,k))
        st=await g.js('JSON.stringify([GH.player.state.x|0,GH.player.state.z|0,GH.player.state.onFoot?1:0])')
        print('TS39 khung',k,st)
    await g.js('PILOT.hold("ArrowUp",0);PILOT.hold("ShiftLeft",0)')