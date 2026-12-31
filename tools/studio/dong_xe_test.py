import asyncio, base64, json, time, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
# dong_xe_test.py — do luong mat do xe trong nhiem vu ch3m11 (gio cao diem).
# MODE=measure (mac dinh): chay nhiem vu nhu mission.py, lay mau moi 3s sim khi
#   phase='ride': so xe trong quat phia truoc Minh (60m, lat<9) va trong ban kinh 40m.
# MODE=giveup: chay den khi ride >=12s roi GH.story.giveUp(); dem xe con bi
#   giu base (toc do cham) sau end() — phai bang 0.
# ANH=1: chu 4 anh tu camera nguoi choi (len xe, dau tuyen, giua, gan dich) vao OUT.
MID = 'ch3m11'
MODE = os.environ.get('MODE', 'measure')
ANH = os.environ.get('ANH', '1') != '0'
HZ = int(os.environ.get('FRAME_HZ', '60'))
H = os.path.dirname(os.path.abspath(__file__))

# Wrapper quanh __step (fmode): lay mau + chup anh + danh dau p0/dest.
# Phai giu dau __fm (pilot.js:66 bo qua Pl.frames cua no khi da co fmode).
WRAP = r"""(()=>{
window.__S={t:0,last:-99,fan:[],near:[],n:0};
window.__shots={};window.__p0=null;window.__dest=null;window.__wasRide=false;
const raw=window.__step;
const w=(dt)=>{const r=raw(dt);
try{
const st=GH.story.debug.state();
if(st&&st.phase==='ride'){
  if(!window.__wasRide){window.__wasRide=true;const p=PILOT.pos();window.__p0={x:p.x,z:p.z};
    const b=PILOT.beacons();if(b.length)window.__dest={x:b[0].x,z:b[0].z};}
  window.__S.t+=dt;window.__S.n++;
  if(window.__S.t-window.__S.last>=3){window.__S.last=window.__S.t;
    const T=GH.traffic,s=PILOT.pos(),fx=Math.sin(s.h),fz=Math.cos(s.h);
    let fan=0,near=0;const A=[...T.scooters,...T.cars,...T.buses,...T.cyclos];
    for(const v of A){const dx=v.x-s.x,dz=v.z-s.z;
      if(dx*dx+dz*dz<1600)near++;
      const f=dx*fx+dz*fz;
      if(f>=0&&f<=60&&Math.abs(dx*fz-dz*fx)<9)fan++;}
    window.__S.fan.push(fan);window.__S.near.push(near);}
  // anh: len xe (frame ride dau), dau tuyen pr>=.08, giua pr>=.5, gan dich pr>=.88
  if(ANH_ON&&window.__p0&&window.__dest){
    const p=PILOT.pos(),d0=Math.hypot(window.__dest.x-window.__p0.x,window.__dest.z-window.__p0.z)||1;
    const pr=Math.hypot(p.x-window.__p0.x,p.z-window.__p0.z)/d0;
    let k=null;
    if(!window.__shots.pickup)k='pickup';
    else if(pr>=.08&&!window.__shots.start)k='start';
    else if(pr>=.5&&!window.__shots.mid)k='mid';
    else if(pr>=.88&&!window.__shots.dest)k='dest';
    if(k){window.__snapRender();
      window.__shots[k]=GH.renderer.domElement.toDataURL('image/jpeg',.82);
      window.__renderOff();}
  }
}
}catch(e){window.__S.err=String(e)}
return r;};
w.__fm=raw.__fm;window.__step=w;})()"""

PROBE = r"""(()=>{
const T=GH.traffic,E=T.dbgE,p=window.__p0,d=window.__dest;
if(!p||!d)return 'nop';
const lx=d.x-p.x,lz=d.z-p.z,L2=lx*lx+lz*lz||1,out=[];let n20=0,n75=0,tot=0;
E.forEach((e,i)=>{if(e.rail||e.len<14)return;tot++;
 const mx=e.ax+e.ux*e.len/2,mz=e.az+e.uz*e.len/2;
 const t=Math.max(0,Math.min(1,((mx-p.x)*lx+(mz-p.z)*lz)/L2));
 const dd=Math.hypot(p.x+lx*t-mx,p.z+lz*t-mz);
 if(dd<75)n75++;
 if(dd<20){n20++;out.push([i,Math.round(e.len),e.w,+dd.toFixed(1),
   Math.round(e.ax),Math.round(e.az),Math.round(e.bx),Math.round(e.bz)]);}});
const d0=Math.hypot(d.x-p.x,d.z-p.z);
return JSON.stringify({tot,n75,n20,d0:Math.round(d0),p0:[Math.round(p.x),Math.round(p.z)],dest:[Math.round(d.x),Math.round(d.z)],edges:out});})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    ALLT = json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id+'|'+x.type)))"))
    ALL = [a.split('|')[0] for a in ALLT]; prev = ALL[:ALL.index(MID)]
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:%s}); void 0" % json.dumps(prev))
    await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    gp = json.loads(await g.js("for(let i=0;i<30;i++)__step(1/60); JSON.stringify(GH.story.debug.info())"))
    print(MID, 'giver', gp['giver'], gp['giverPos'], gp['phase'])
    # dung nguoi choi cach giver 45-140m, node khong bi collider kann (giong mission.py)
    await g.js("(()=>{const q=GH.story.debug.info().giverPos,R=GH.city.roads,C=GH.city.colliders;const cand=R.nodes.filter(n=>{const d=Math.hypot(n.x-q.x,n.z-q.z);return d>45&&d<140});const clean=cand.filter(n=>!(C.query(n.x,n.z,3)||[]).length);const pool=clean.length?clean:cand;const n=pool.sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z))[0];const v=GH.player.state.vehicle;v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;GH.player.state.x=n.x;GH.player.state.z=n.z;})()")
    # chup base goc TRUOC khi nhiem vu bat dau (rushHour chi cham base luc start)
    await g.js("window.__b0=(()=>{const T=GH.traffic;return [...T.scooters,...T.cars,...T.buses,...T.cyclos].map(v=>v.base)})()")
    await g.js(open(H + '/fmode.js').read())
    await g.js("FMODE(%d,%s)" % (HZ, os.environ.get('SCAN', '12')))
    await g.js(("ANH_ON=%s;" % ('true' if ANH else 'false')) + WRAP)
    print('FRAME hz=%d mode=frame MODE=%s ANH=%s' % (HZ, MODE, ANH))
    await g.js("window.NHANH=0;1")
    await g.js("GH.player.state.money=500000;1")
    await g.js("window.O={id:'%s',T:900,wallMs:9000,max:13,foot:false,bad:false,chunk:0}" % MID)
    ph = ''; k = 0; t0 = time.time(); r = '{}'; WALL = float(os.environ.get('WALL') or 105)
    while time.time() - t0 < WALL:
        r = await g.js("JSON.stringify(Object.assign(PILOT.play(O),{pos:PILOT.pos(),b:PILOT.beacons().length,rev:PILOT.st.crashes,hp:GH.player.state.health|0,money:GH.player.state.money,phase:GH.story.debug.info().phase,cur:GH.story.debug.info().cur,st:GH.story.debug.state()}))")
        d = json.loads(r) if r and r[0] == '{' else {'r': r}
        dr = d.get('r'); st = d.get('st') or {}
        if MODE == 'giveup' and st.get('phase') == 'ride' and (st.get('mt') or 0) >= 12:
            print('GIVEUP at mt=%.1f' % st['mt'])
            await g.js("GH.story.giveUp();1")
            await g.js("for(let i=0;i<120;i++)__step(1/60)")
            n = int(await g.js("(()=>{const T=GH.traffic,a=[...T.scooters,...T.cars,...T.buses,...T.cyclos];let n=0;for(let i=0;i<a.length;i++)if(a[i].base!==window.__b0[i])n++;return n})()"))
            tot = int(await g.js("[...GH.traffic.scooters,...GH.traffic.cars,...GH.traffic.buses,...GH.traffic.cyclos].length"))
            print('GIVEUP base-diff=%d / %d vehicles (phai=0)' % (n, tot))
            r = json.dumps({'r': 'GIVEUPDONE', 'sim': 0}); break
        if dr not in ('MORE', None): break
    # in ket qua lay mau
    S = json.loads(await g.js('JSON.stringify(window.__S)'))
    fan, near = S.get('fan') or [], S.get('near') or []
    print('SAMPLES ride_frames=%d samples=%d err=%s' % (S.get('n', 0), len(fan), S.get('err')))
    if fan:
        print('FAN60  avg=%.2f min=%d max=%d  %s' % (sum(fan) / len(fan), min(fan), max(fan), fan))
    if near:
        print('NEAR40 avg=%.2f min=%d max=%d  %s' % (sum(near) / len(near), min(near), max(near), near))
    # probe dia hinh tuyen: so canh trong 20m/75m duong thang p0->dest
    try:
        pr = json.loads(await g.js(PROBE))
        print('PROBE edges tot=%d within75=%d within20=%d d0=%s p0=%s dest=%s' % (pr['tot'], pr['n75'], pr['n20'], pr['d0'], pr['p0'], pr['dest']))
        print('PROBE20', pr['edges'][:40])
    except Exception as e:
        print('PROBE ERR', e)
    # ghi anh
    if ANH:
        out = os.environ.get('OUT', '.')
        for kname in ('pickup', 'start', 'mid', 'dest'):
            durl = await g.js('window.__shots.%s||""' % kname)
            if durl and durl.startswith('data:image/jpeg'):
                p = out + '/dx_%s.jpg' % kname
                open(p, 'wb').write(base64.b64decode(durl.split(',', 1)[1]))
                print('SHOT', p, os.path.getsize(p))
            else:
                print('SHOT MISSING', kname)
    j = json.loads(r) if r[:1] == '{' else {'r': r[:60]}
    _dr = j.get('r')
    print('VERDICT %s sim=%.1f wall=%.0f' % (_dr, j.get('sim') or 0, time.time() - t0))
    if _dr == 'MORE': print('NOTE CAT_WALL — budget het, so mau tren chi la mot phan nhiem vu')