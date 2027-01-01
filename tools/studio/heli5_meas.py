# heli5_meas.py: do 3 phut bay 5 sao theo 4 che do lai cua nguoi choi (MODE env).
# Sampling moi buoc: van toc/giaoc/nhay/bay lui/chui nha/nhin thay cua truc thang.
# Chay: MODE=straight SIZE=900,560 T=560 bash ../../chay.sh ../anh/x tools/studio/heli5_meas.py
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck

SETUP = """(()=>{
GH.state.dayT=9/24;GH.state.paused=true;
const MODE=__MODEQ__;window.__MODE=MODE;
const SP={straight:[1000,650,3.14],turn:[1000,650,3.14],idle:[506,-120,0],uturn:[1000,650,3.14]}[MODE];
const S=GH.player.state;if(S.vehicle)GH.player.detachVehicle();
GH.player.teleport(SP[0],SP[1],SP[2]);
const v=GH.vehicleTypes.scooter({x:SP[0],z:SP[1],heading:SP[2]});
GH.player.attachVehicle(v);
for(let i=0;i<20;i++)__step(1/60);
GH.police.chaseGate=null;GH.police.heatCap=100;GH.police.setHeat(3);GH.pursuit.forceLevel=5;
window.__M={mode:MODE,gi:0,steps:0,off:0,dead:0,enters:0,departs:0,leaves:0,reTps:0,
 maxSp:0,maxSp3:0,maxAcc:0,maxJump:0,back:0,back1:0,backYaw:0,bldgEv:0,
 vis:0,visNL:0,act:0,actNL:0,sees:0,spSum:0,spN:0,yMin:999,yMax:0,dMin:1e9,dMax:0,
 modeHist:{},pMax:0,lowT:0,prevH:null,turnN:0,hMaxSp:0,prev:null,pv:null,pin:false,pon:false,pleaving:false,
 u:{ph:0,t:0,h0:0}};
window.__chunk=function(n){
 const M=window.__M,MODE=M.mode;
 const V=GH.camera.position.constructor,q=new V();
 for(let i=0;i<n;i++){
  const S=GH.player.state;
  if(MODE==='straight'){
   PILOT.hold('ArrowUp',1);
   const vv0=S.vehicle;if((vv0&&vv0.state.speed<0.5)||S.z<-100)M.lowT++;else M.lowT=0;
   if(M.lowT>290||S.z<-100){GH.player.teleport(1000,650,3.14);const vv=S.vehicle;if(vv){vv.state.vx=0;vv.state.vz=0;vv.state.speed=0}M.reTps++;PILOT.relAll();M.lowT=0;}
  }else if(MODE==='turn'){
   PILOT.hold('ArrowUp',1);
   const h=PILOT.pos().h,ad=Math.atan2(1000-S.x,-1),a=Math.atan2(Math.sin(ad-h),Math.cos(ad-h));
   const ph=Math.floor(M.gi/30)%2;
   PILOT.hold('ArrowLeft',a>0.06||(Math.abs(a)<=0.15&&ph===0));
   PILOT.hold('ArrowRight',a<-0.06||(Math.abs(a)<=0.15&&ph===1));
  }else if(MODE==='uturn'){
   const u=M.u,P=PILOT.pos();u.t+=1/60;
   if(u.ph===0){PILOT.hold('ArrowUp',1);PILOT.hold('ArrowDown',0);PILOT.hold('ArrowLeft',0);PILOT.hold('ArrowRight',0);
    if(u.t>6){u.ph=1;u.t=0;u.h0=P.h;}}
   else{PILOT.hold('ArrowUp',0);PILOT.hold('ArrowDown',1);PILOT.hold('ArrowLeft',1);PILOT.hold('ArrowRight',0);
    const dh=Math.abs(Math.atan2(Math.sin(P.h-u.h0),Math.cos(P.h-u.h0)));
    if(dh>2.4||u.t>6){u.ph=0;u.t=0;PILOT.relAll();}}
  }
  if(MODE!=='idle'&&(S.z<-100||S.z>750||Math.abs(S.x-1000)>45)){
   GH.player.teleport(1000,650,3.14);const vv=S.vehicle;if(vv){vv.state.vx=0;vv.state.vz=0;vv.state.speed=0}
   M.reTps++;PILOT.relAll();M.u={ph:0,t:0,h0:0};M.lowT=0;}
  __step(1/60);
  S.rx=S.x;S.rz=S.z;
  const c=GH.camera;GH.player.camera.update(c,1/60);c.updateMatrixWorld();
  M.gi++;M.steps++;
  if(S.dead)M.dead++;
  const ps=PILOT.pos().s;if(ps>M.pMax)M.pMax=ps;
  const hh=PILOT.pos().h;
  if(M.prevH!==null){const dh=Math.abs(Math.atan2(Math.sin(hh-M.prevH),Math.cos(hh-M.prevH)));if(dh>0.005)M.turnN++;const hs=dh*60;if(hs>M.hMaxSp)M.hMaxSp=hs;}
  M.prevH=hh;
  if(i%180===179){S.health=100;GH.police.setHeat(3);for(const cc of GH.police._chasers||[])cc.x+=400;}
  const h=GH.pursuit.heli;
  if(!h){M.off++;if(M.pon)M.leaves++;M.pon=false;M.prev=null;M.pv=null;M.pin=false;M.pleaving=false;continue;}
  if(!M.pon){M.enters++;M.pon=true;}
  if(h.leaving&&!M.pleaving)M.departs++;
  M.pleaving=h.leaving;
  if(h.sees)M.sees++;
  if(h.mode!==undefined)M.modeHist[h.mode]=(M.modeHist[h.mode]||0)+1;
  if(M.prev){
   const dx=h.x-M.prev[0],dy=h.y-M.prev[1],dz=h.z-M.prev[2];
   const j=Math.sqrt(dx*dx+dy*dy+dz*dz);if(j>M.maxJump)M.maxJump=+j.toFixed(3);
   const vx=dx*60,vy=dy*60,vz=dz*60;
   const sp=Math.sqrt(vx*vx+vz*vz);if(sp>M.maxSp)M.maxSp=+sp.toFixed(2);
   const sp3=Math.sqrt(vx*vx+vy*vy+vz*vz);if(sp3>M.maxSp3)M.maxSp3=+sp3.toFixed(2);
   M.spSum+=sp;M.spN++;
   if(M.pv){const ax=(vx-M.pv[0])*60,ay=(vy-M.pv[1])*60,az=(vz-M.pv[2])*60;const ac=Math.sqrt(ax*ax+ay*ay+az*az);if(ac>M.maxAcc)M.maxAcc=+ac.toFixed(2);}
   M.pv=[vx,vy,vz];
   let nx=h.tx-h.x,nz=h.tz-h.z;const nl2=Math.sqrt(nx*nx+nz*nz)||1;nx/=nl2;nz/=nl2;
   const dot=vx*nx+vz*nz;
   if(dot<-0.01)M.back++;
   if(dot<-1)M.back1++;
   // VIEC heli5: backwards along the nose allowed up to 3 m/s -> only count worse
   if(typeof h.yaw==='number'){const yx=Math.sin(h.yaw),yz=Math.cos(h.yaw);const d2=vx*yx+vz*yz;if(d2<-3.01)M.backYaw++;}
   let inside=false;
   if(h.y<40){const bs=GH.city.colliders.query(h.x,h.z,0.1);for(let k=0;k<bs.length;k++){const b=bs[k];if(h.x>=b.minx&&h.x<=b.maxx&&h.z>=b.minz&&h.z<=b.maxz&&h.y>=b.miny&&h.y<=b.maxy){inside=true;break}}}
   if(inside&&!M.pin)M.bldgEv++;
   M.pin=inside;
   const dy2=h.y;M.yMin=Math.min(M.yMin,dy2);M.yMax=Math.max(M.yMax,dy2);
   const hd=Math.hypot(h.x-GH.player.state.x,h.z-GH.player.state.z);M.dMin=Math.min(M.dMin,hd);M.dMax=Math.max(M.dMax,hd);
   q.set(h.x,h.y,h.z).project(c);
   const iv=q.z<1&&Math.abs(q.x)<.95&&Math.abs(q.y)<.95;
   M.act++;if(iv)M.vis++;
   if(!h.leaving){M.actNL++;if(iv)M.visNL++;}
  }
  M.prev=[h.x,h.y,h.z];
 }
 PILOT.relAll();
 return 1;
};
return MODE;})()"""

ISO = ("(()=>{GH.police.setHeat(3);GH.player.state.health=100;"
       "for(const c of GH.police._chasers||[])c.x+=400;"
       "try{GH.pursuit.clearRoadblock&&GH.pursuit.clearRoadblock()}catch(e){}return 1})()")

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    MODE = os.environ.get('MODE', 'straight')
    m0 = await T(g, SETUP.replace('__MODEQ__', "'" + MODE + "'"))
    print('MODE', MODE, 'setup=', m0, flush=True)
    N = 12
    for i in range(N):
        await T(g, ISO)
        await T(g, "(()=>window.__chunk(900))()")
        if i in (2, 6, 10):
            s = await T(g, "(()=>{const M=window.__M,h=GH.pursuit.heli;return {gi:M.gi,enters:M.enters,act:M.act,actNL:M.actNL,visNL:M.visNL,maxSp:M.maxSp,maxJump:M.maxJump,back:M.back,bldg:M.bldgEv,heli:h?[Math.round(h.x),Math.round(h.y),Math.round(h.z),h.leaving]:null,p:[Math.round(GH.player.state.x),Math.round(GH.player.state.z)]}})()")
            print('CHK%d' % i, s, flush=True)
    m = await T(g, "(()=>JSON.parse(JSON.stringify(window.__M)))()")
    print('MEAS ' + MODE + ' ' + json.dumps(m), flush=True)
    act = m.get('actNL') or 0
    pct = 100.0 * m['visNL'] / act if act else 0
    print('SUMMARY %s: t=%.0fs visNL=%.1f%% actNL=%d maxSp=%.1f maxSp3=%.1f maxAcc=%.1f maxJump=%.3f back=%d/%d backYaw=%d bldg=%d enters=%d departs=%d y=[%.0f,%.0f] d=[%.0f,%.0f] pMax=%.1f reTps=%d dead=%d turnN=%d hMaxSp=%.2f' % (
        MODE, m['steps'] / 60, pct, act, m['maxSp'], m['maxSp3'], m['maxAcc'], m['maxJump'],
        m['back'], m['act'], m['backYaw'], m['bldgEv'], m['enters'], m['departs'],
        m['yMin'], m['yMax'], m['dMin'], m['dMax'], m['pMax'], m['reTps'], m['dead'], m['turnN'], m['hMaxSp']), flush=True)
    ck('truc thang xuat hien, bay lien tuc qua 3 phut', m['enters'] >= 1 and act > 500, (m['enters'], act))
    ck('VIEC buoc nhay < 0.7 m', m['maxJump'] < 0.7, m['maxJump'])
    # VIEC "khong bao gio bay lui qua 3 m/s" = bay lui theo huong MUI TEN (dot(vel,nose)<0).
    # `back` (di ra xa nguoi choi) la chi so bao cao them: khi luon quanh nguoi choi dang chay,
    # ve toan hoc buoc phai di ra xa at diem truoc (~-18 m/s) => khong the==0; ck chi dung backYaw.
    ck('VIEC 0% bay lui (huong mui ten)', m['backYaw'] == 0, (m['backYaw'], m['back']))
    ck('VIEC 0 lan chui vao nha', m['bldgEv'] == 0, m['bldgEv'])
    ck('VIEC nhin thay >= 35% (khong leaving)', pct >= 35, round(pct, 1))
    nfail = sum(1 for _, o in R if not o)
    print('== meas %s: %d/%d PASS' % (MODE, len(R) - nfail, len(R)), flush=True)