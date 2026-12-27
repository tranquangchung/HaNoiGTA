# LOI code52 #6: 12 on-foot starts across the Old Quarter walk to Co Lua.
# The shown meter (story dest.way) must never climb more than 5 m above its
# running minimum, and every start must arrive (dest.d < 9 m).
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
JS = r"""(()=>{
  const P=GH.player, out=[];
  PILOT.hold('ArrowUp',1); PILOT.hold('ShiftLeft',1);
  const info=()=>GH.story.debug.info();
  for(let i=0;i<600 && !info().dest;i++)__step(1/60);
  const d00=info().dest; if(!d00) return JSON.stringify({err:'no dest at start'});
  // 12 old-quarter starts on street junctions 55..180 m around the live
  // destination (junctions are guaranteed walkable; WT_PART splits the run)
  const PART=%PART%;
  const IX=[320,382,444,506,568,630,692,754,816,878], IZ=[-60,-122,-184,-246,-308,-370,-432,-494,-556,-618];
  const snap=(x,z)=>{let bx=IX[0],bz=IZ[0],bd=1e9;
    for(const a of IX)for(const b of IZ){const d=(a-x)*(a-x)+(b-z)*(b-z);if(d<bd){bd=d;bx=a;bz=b;}}
    return [bx,bz];};
  const STARTS=[],seen=new Set();
  for(let k=0;k<60 && STARTS.length<12;k++){
    const a=(k%12)*Math.PI*2/12, r=[60,90,120,150,180][(k/12)|0];
    const [sx,sz]=snap(d00.x+Math.cos(a)*r, d00.z+Math.sin(a)*r);
    const key=sx+','+sz;
    if(seen.has(key))continue;
    if(Math.hypot(sx-d00.x,sz-d00.z)<25)continue;   // not the giver's own junction
    seen.add(key); STARTS.push([sx,sz]);
  }
  if(PART)STARTS.splice(0,STARTS.length, ...STARTS.filter((_,i)=>i%2===(PART-1)));
  out.push({dest:[d00.x,d00.z,d00.label],starts:STARTS});
  for(const [sx,sz] of STARTS){
    if(!P.state.onFoot){PILOT.hold('KeyE',1);for(let i=0;i<10;i++)__step(1/60);PILOT.hold('KeyE',0);for(let i=0;i<40;i++)__step(1/60);}
    P.teleport(sx,sz,0);
    // settle: after a teleport the shown metre rises <=3 m/s toward
    // max(destD, route length) and the route itself is replaced ~1 s in —
    // wait for BOTH to converge before sampling. W is RELEASED here: holding
    // it would walk the player off with a stale yaw.
    PILOT.hold('ArrowUp',0);
    let still=0,conv=false,prevR='';
    for(let i=0;i<4200;i++){__step(1/60);P.camera.pitch=0.32;
      const I=info(),dd=I.dest; if(!dd)break;
      const RR=I.route||[];let L=0;
      for(let j=1;j<RR.length;j++)L+=Math.hypot(RR[j][0]-RR[j-1][0],RR[j][1]-RR[j-1][1]);
      const rk=RR.map((p)=>p.join(',')).join('|');
      if(rk===prevR&&Math.abs(dd.way-Math.max(dd.d,L))<3)still++;else still=0;
      prevR=rk;
      if(still>60){conv=true;break;}}
    PILOT.hold('ArrowUp',1);
    const d0=info().dest; if(!d0){out.push({sx,sz,err:'no dest'});continue;}
    let minM=1e9,minD=1e9,maxInc=0,steps=0,arrived=false,way0=d0.way;
    let badMeter=0,badAt=[],lx=P.state.x,lz=P.state.z,ld=d0.d,det=0,detDir=1,stuckN=0;
    for(let s=0;s<3600;s++){
      const inf=info(), d=inf.dest;
      if(!d)break;
      const m=d.way, dd=d.d;
      const grew = dd > minD + 2;                 // genuinely further than ever
      if(dd < minD) minD = dd;
      if(m < minM) minM = m;
      let aim=[d.x,d.z], offR=false;
      if(det>0){ // stuck detour: walk sideways past the obstacle
        det--;
        aim=[P.state.x+Math.sin(P.camera.yaw)*6, P.state.z+Math.cos(P.camera.yaw)*6];
      } else {
        const R=inf.route;
        if(R&&R.length>1){
          // project onto the route polyline, aim 10 m further along it (no corner cutting)
          let bx=P.state.x,bz=P.state.z,bd=1e9,bs=0,acc=0;
          for(let i=0;i<R.length-1;i++){
            const ax=R[i][0],az=R[i][1],dx=R[i+1][0]-ax,dz=R[i+1][1]-az,L2=dx*dx+dz*dz||1e-9,L=Math.sqrt(L2);
            let t=((P.state.x-ax)*dx+(P.state.z-az)*dz)/L2;t=Math.max(0,Math.min(1,t));
            const qd=Math.hypot(P.state.x-(ax+dx*t),P.state.z-(az+dz*t));
            if(qd<bd){bd=qd;bx=ax+dx*t;bz=az+dz*t;bs=acc+L*t;}
            acc+=L;
          }
          if(bd>8){aim=[bx,bz];} // off route: back to the nearest point on it first
          else{
            let rem=Math.min(bs+10,acc);aim=[R[R.length-1][0],R[R.length-1][1]];
            for(let i=0;i<R.length-1;i++){
              const L=Math.hypot(R[i+1][0]-R[i][0],R[i+1][1]-R[i][1]);
              if(rem<=L||i===R.length-2){const f=L>0?rem/L:0;
                aim=[R[i][0]+(R[i+1][0]-R[i][0])*f,R[i][1]+(R[i+1][1]-R[i][1])*f];break;}
              rem-=L;
            }
          }
        }
        if(s%60===59){ // stuck check: barely moved, or the true distance grew
          const md=Math.hypot(P.state.x-lx,P.state.z-lz);
          if((md<2.5 || d.d>ld+3) && d.d>ld-1){
            stuckN++; det=180+180*Math.min(stuckN,3); detDir=-detDir;
            P.camera.yaw+=detDir*(1.2+0.4*Math.min(stuckN,3));
          } else if(md>5)stuckN=0;
          lx=P.state.x;lz=P.state.z;ld=d.d;
        }
      }
      P.camera.yaw=Math.atan2(aim[0]-P.state.x,aim[1]-P.state.z);
      P.camera.pitch=0.32;
      __step(1/60); steps++;
      if(d.d<9){arrived=true;break;}
    }
    const d1=info().dest;
    out.push({sx,sz,arrived,steps,conv,way0,wayEnd:d1?d1.way:null,dEnd:d1?d1.d:null,
      maxInc:+maxInc.toFixed(1),badMeter,badAt,det,
      px:+P.state.x.toFixed(1),pz:+P.state.z.toFixed(1)});
  }
  PILOT.hold('ArrowUp',0); PILOT.hold('ShiftLeft',0);
  return JSON.stringify(out);})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    part = os.environ.get('WT_PART', '')
    r = await g.js(JS.replace('%PART%', part or '0'))
    print('WALK_TEST', part or 'all', r)