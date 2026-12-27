# Ghe+ban nhan nang: xe 40 km/h phai lap lap duoc qua cum ghe (ghe bay, khong cham, khong mat mau), roi tra ve cho cu
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
# helpers in page: __T registry, __st(n) step n frames, __drive(idx,mode) ram into cluster idx
SETUP="""(()=>{try{
  const AD=GH.addons.find(a=>a.id==='dressing');if(!AD||!AD.stoolClusters)return 'NO_AD';
  const cs=AD.stoolClusters();
  const order=cs.map((c,i)=>i).sort((a,b)=>Math.hypot(cs[a][0]-504,cs[a][1]+324)-Math.hypot(cs[b][0]-504,cs[b][1]+324));
  window.__T={AD,cs,order,pick:order.slice(0,6)};
  // __step khong chay addon frame (chi frame() rAF moi chay) -> phai tick dressing theo tung buoc
  window.__st=n=>{const A=window.__T.AD;for(let i=0;i<n;i++){__step(1/60);if(A.frame)A.frame(1/60)}};
  // tim huong tiep can trong: 8 huong, uu tien 16m; 1 quy tac loc NGHiem:
  // chan moi hop maxy>0.25 (collideCircle cham moi hop y1>0.05 — ngay ca hop 0.6m),
  // chi thua hop ghe CUA CUM (prop='stool' gan tam cum <1.2m) — xe cham no phang maxy 0.02.
  // step 1.0 + ext>=6: thay tuong/channel bat dau 3.3m sau tam cum (truoc day step 1.5+ext 3 -> lot)
  window.__spot=(idx,ext)=>{ext=ext||6;const T=window.__T,C=GH.city.colliders,c=T.cs[idx],cx=c[0],cz=c[1];
    const clear=(sx,sz)=>{const D0=Math.hypot(cx-sx,cz-sz),L=D0+ext;for(let d=1.0;d<L;d+=1.0){const t=d/D0,x=sx+(cx-sx)*t,z=sz+(cz-sz)*t;
      if(C.query(x,z,1.6).some(o=>o.maxy>0.25&&!(o.prop==='stool'&&T.cs.some(q=>Math.hypot((o.minx+o.maxx)/2-q[0],(o.minz+o.maxz)/2-q[1])<1.2))))return false}return true};
    for(const D of [16,13,10,19])for(let k=0;k<8;k++){const a=k/8*6.2832,sx=cx+Math.sin(a)*D,sz=cz+Math.cos(a)*D;
      if(clear(sx,sz))return{x:sx,z:sz,h:Math.atan2(cx-sx,cz-sz),D}}
    return null};
  window.__toasts=[];const h=GH.hud,ot=h.toast;h.toast=function(a){window.__toasts.push(String(a).slice(0,42));return ot.apply(this,arguments)};
  window.__drive1=(idx,mode)=>{const T=window.__T,s=GH.player.state,c=T.cs[idx],cx=c[0],cz=c[1];
    const sp=window.__spot(idx);if(!sp)return{idx,err:'KHONG_THAY_DUONG'};
    const v=s.vehicle;if(!v)return{err:'NO_VEH'};const vs=v.state;
    // story co the teleport nguoi chog giua luc chay -> tai dat lai 3 lan
    for(let k=0;k<3;k++){GH.player.teleport(sp.x,sp.z,sp.h);
      vs.vx=Math.sin(sp.h)*13;vs.vz=Math.cos(sp.h)*13;__st(3);
      if(Math.hypot(s.x-sp.x,s.z-sp.z)<2.5&&Math.hypot(vs.vx,vs.vz)>8)break}
    s.health=100;
    const o={idx,cx:cx,cz:cz,D:sp.D,st0:T.AD.stoolClusters()[idx][2],scat:-1,vPre:0,vAt:0,ratio:0,boxAt:-1,fly0:0,rest0:T.AD.flyInfo().rest,hp0:100,impact:null,toast0:window.__toasts.length,vMax:0,jump:-1};
    let t=0,px=s.x,pz=s.z,hPrev=s.health;
    for(;t<600;t++){
      o.vPre=Math.hypot(vs.vx,vs.vz);__st(1);
      if(!o.hpDrop&&s.health<hPrev-0.3){o.hpDrop=[t,+Math.hypot(s.x-cx,s.z-cz).toFixed(1),+s.health.toFixed(1),GH.state.impact?[GH.state.impact.kind,GH.state.impact.fault]:null];
        // vo so hop gan diem cham -> xac dinh vat quanh duong (bien/sign...) gay mat mau
        o.dropBox=GH.city.colliders.query(s.x,s.z,3).filter(b=>b.maxy>0.05).map(b=>[+(b.minx-s.x).toFixed(2),+(b.minz-s.z).toFixed(2),+(b.maxx-b.minx).toFixed(2),+(b.maxz-b.minz).toFixed(2),+b.maxy.toFixed(2),b.prop||0,b.soft?1:0])}
      hPrev=s.health;
      if(Math.hypot(s.x-px,s.z-pz)>3){o.jump=t;break} // story teleport giua luc chay -> thu lai
      px=s.x;pz=s.z;
      o.vMax=Math.max(o.vMax,o.vPre);
      const k=T.AD.stoolClusters()[idx];
      if(k[2]===1&&o.scat<0){o.scat=t;o.vAt=Math.hypot(vs.vx,vs.vz);o.ratio=o.vPre>0?+(o.vAt/o.vPre).toFixed(3):0;o.boxAt=k[4];o.fly0=T.AD.flyInfo().on;o.hpAt=+s.health.toFixed(1);
        const im=GH.state.impact;o.impact=im?[im.kind,im.fault,+im.speed.toFixed(2)]:null;
        if(window.__om){Math.random=window.__om;window.__om=null}}
      if(o.scat>=0){
        if(mode==='fly'&&t-o.scat>=24)break;
        // dung khi xe da qua cum >6m va ghe da ha xuong het; tran lau se cham do vat quanh duong
        if(mode==='past'){if(t-o.scat>=30&&Math.hypot(s.x-cx,s.z-cz)>6){const fi=T.AD.flyInfo();if(fi.on===0||fi.rest>=fi.on)break}}
        if(mode==='past'&&t-o.scat>420)break}
      else if(t>300)break; // khong bao gio bay len
    }
    o.spdEnd=+Math.hypot(vs.vx,vs.vz).toFixed(2);o.hp=s.health;o.t=t;
    o.dEnd=+Math.hypot(s.x-cx,s.z-cz).toFixed(1);
    // den cum con toc do >6 m/s, va khong bi can lai: con chay (spdEnd>4) hoac da roi di xa ra
    o.passed=o.vAt>6&&(o.dEnd>2||o.spdEnd>4);
    o.toasts=window.__toasts.slice(o.toast0);return o};
  window.__drive=(idx,mode)=>{const r=window.__drive1(idx,mode);return r.jump>=0?window.__drive1(idx,mode):r};
  return JSON.stringify({n:cs.length,pick:window.__T.pick.map(i=>[cs[i][0]|0,cs[i][1]|0]),pickI:window.__T.pick,candA:window.__T.order.slice(0,12),draw0:AD.drawLayers(),stats0:AD.stats()});
}catch(e){return 'LOI '+e.stack}})()"""
# sau khi anh bay: cho ha xuong, dung xe o goc nhin, lay so lieu cac con con lai
LAND="""(()=>{try{
  const T=window.__T,AD=T.AD,s=GH.player.state,o={};
  const pA=(T.runA!==undefined?T.runA:T.pick[0]); // cum ma run A thuc su dung
  // cho ghe cua run A ha xuong het
  for(let t=0;t<420;t++){const fi=AD.flyInfo();if(fi.on>0&&fi.rest>=fi.on)break;__st(1)}
  const fi=AD.flyInfo();o.fly={on:fi.on,rest:fi.rest,busy:fi.busy,max:fi.max};
  const cA=AD.stoolClusters()[pA];o.boxA=cA[4];o.stateA=cA[2];o.pA=pA;
  // dung xe cach cum 7m de chup anh sau khi ha xuong
  const c=T.cs[pA];GH.player.teleport(c[0]+5,c[1]-5,Math.atan2(-5,5));__st(4);
  // 5 con con lai: du qua het, khong dung lai; cum da bay roi/khong duong thi chuyen cum ke tiep
  o.runs=[];const used=new Set([pA]);
  for(const ci of T.order){if(o.runs.length>=5)break;if(used.has(ci))continue;used.add(ci);
    const r=window.__drive(ci,'past');
    // cum da bay tu truoc hoac khong tim duong -> bo qua, thu cum ke tiep
    if(r.err||r.st0===1){used.add(ci);continue}
    o.runs.push(r)}
  o.stats1=AD.stats();o.draw1=AD.drawLayers();
  return JSON.stringify(o);
}catch(e){return 'LOI '+e.stack}})()"""
# di bo xuyen cum (khong mac), roi bien mat >80m 40s -> cum tra ve cho cu
FOOT="""(()=>{try{
  const T=window.__T,AD=T.AD,s=GH.player.state,o={};
  if(s.vehicle){PILOT.hold('KeyE',1);__st(3);PILOT.hold('KeyE',0);__st(3)}
  // tim cum chua bay, xa cum dang bay; thu lan luot tu gan (504,-324) ra xa nhat
  const stt=AD.stoolClusters();
  const cand=stt.map((c,i)=>i).filter(i=>stt[i][2]===0&&stt.every(c=>c[2]!==1||Math.hypot(c[0]-stt[i][0],c[1]-stt[i][1])>25))
    .sort((a,b)=>Math.hypot(stt[a][0]-504,stt[a][1]+324)-Math.hypot(stt[b][0]-504,stt[b][1]+324)).slice(0,12);
  if(!cand.length)return JSON.stringify({err:'KHONG_CO_CUM'});
  let idx=-1,sp=null;
  for(const i of cand){sp=window.__spot(i,8);if(sp){idx=i;break}}
  if(!sp)return JSON.stringify({err:'FOOT_KHONG_CO_DUONG',try:cand.slice(0,4)});
  const c=T.cs[idx],cx=c[0],cz=c[1];
  // PILOT.drive di bo theo duong road graph -> co the vong tran cum; o day di bo bang tay:
  // duong den cum sach (huong __spot), giu W, camera nham vao cum
  GH.player.teleport(sp.x,sp.z,sp.h);__st(2);
  PILOT.calibrateFoot();
  const yf=PILOT.st.yawFix||0,cam=GH.player.camera;
  GH.player.teleport(sp.x,sp.z,sp.h);__st(2);s.health=100;
  // di xuyen cum: muc tieu la diem 7m PHIA SAU cum theo huong tiep can
  const ux=(cx-sp.x)/sp.D,uz=(cz-sp.z)/sp.D,tx=cx+ux*7,tz=cz+uz*7;
  const x0=s.x,z0=s.z;let mD=0,minD=1e9,stall=0,lx=s.x,lz=s.z;
  PILOT.hold('ShiftLeft',1);
  for(let t=0;t<800;t++){
    const dx=tx-s.x,dz=tz-s.z,dd=Math.hypot(dx,dz);
    cam.yaw=Math.atan2(dx,dz)+yf;
    PILOT.hold('ArrowUp',dd>0.8);__st(1);
    mD=Math.max(mD,Math.hypot(s.x-x0,s.z-z0));minD=Math.min(minD,Math.hypot(s.x-cx,s.z-cz));
    if(Math.hypot(s.x-lx,s.z-lz)<0.004)stall++;else stall=0;lx=s.x;lz=s.z;
    if(stall>150)break;
  }
  PILOT.hold('ShiftLeft',0);PILOT.hold('ArrowUp',0);
  const dEndF=Math.hypot(s.x-cx,s.z-cz);
  o.foot={idx,cx:cx|0,cz:cz|0,onFoot:s.onFoot,moved:+mD.toFixed(1),minD:+minD.toFixed(1),dEnd:+dEndF.toFixed(1),
    crossed:minD<2.5&&dEndF>4,stall,hp:s.health,st:AD.stoolClusters()[idx][2]};
  // bien mat: tim cho >85m khoi moi cum dang bay; cho theo khoi 8s tai dat lai
  // (story co the teleport nguoi cho -> awayT bi reset, phai ve lai cho xa)
  const fly=AD.stoolClusters().map(c=>c[2]===1?[c[0],c[1]]:null).filter(Boolean);
  let best=null;
  for(const R of [100,150,200])for(let a=0;a<24;a++){const x=504+R*Math.cos(a/24*6.2832),z=-324+R*Math.sin(a/24*6.2832);
    const dmin=fly.length?Math.min(...fly.map(p=>Math.hypot(x-p[0],z-p[1]))):999;
    if(!best||dmin>best.d)best={x,z,d:dmin}}
  let rounds=0,rem=[];
  for(let r=0;r<7;r++){rounds=r+1;GH.player.teleport(best.x,best.z,0);__st(60*8);
    rem=AD.stoolClusters().map((c,i)=>c[2]===1?i:-1).filter(i=>i>=0);
    if(!rem.length)break}
  const st2=AD.stoolClusters();
  o.back={spot:[best.x|0,best.z|0,best.d|0],flyNow:fly.length,rounds,anyLeft:rem.length,
    left:rem.map(i=>[i,st2[i][3]]),
    badBox:st2.filter(c=>c[2]===0&&c[4]>-1&&c[4]!==0.6).length};
  o.stats2=AD.stats();o.draw2=AD.drawLayers();
  return JSON.stringify(o);
}catch(e){return 'LOI '+e.stack}})()"""
STOP="(()=>{const v=GH.player.state.vehicle;if(v){v.state.vx=0;v.state.vz=0;v.state.speed=0}return 1})()"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    raw=await g.js(SETUP)
    if not str(raw).startswith('{'): print('Error',raw); return
    base=json.loads(raw); print('STOOL base',raw[:200])
    # chay 1: cum gan (504,-324) nhat CO DUONG SACH (loc nghiem -> cum bi bien/chan lot thi bo qua)
    a=None;raw=''
    for ci in base['candA']:
        raw=await g.js("JSON.stringify(window.__drive(%d,'fly'))"%ci)
        if not str(raw).startswith('{'): print('Error',raw); return
        r=json.loads(raw)
        if r.get('err') or r.get('st0')==1: print('STOOL runA skip',ci,r.get('err'),'st0',r.get('st0'));continue
        a=r;break
    if a is None: print('STOOL runA: khong tim duoc cum nao day duoc'); return
    print('STOOL runA',raw)
    await g.js("window.__T.runA=%d"%a['idx'])
    await g.js(STOP) # dung xe lai: khong cho no tran sang cum ke tien luc chup anh
    await snap(g,'stool_fly')
    calls=await g.js("GH.renderer.info.render.calls")
    raw=await g.js(LAND)
    if not str(raw).startswith('{'): print('Error',raw); return
    L=json.loads(raw)
    print('STOOL land fly',L['fly'],'boxA',L['boxA'],'stateA',L['stateA'])
    for r in L['runs']:
        print('STOOL run',r.get('idx'),[r.get('cx'),r.get('cz')],'scat',r.get('scat'),'vAt',round(r.get('vAt',0),1),'ratio',r.get('ratio'),'box',r.get('boxAt'),'fly',r.get('fly0'),'dEnd',r.get('dEnd'),'spdEnd',r.get('spdEnd'),'hpAt',r.get('hpAt'),'hpDrop',r.get('hpDrop'),'hp',round(r.get('hp',0),1),'jump',r.get('jump'),'passed',r.get('passed'),'err',r.get('err'))
        if r.get('dropBox'): print('STOOL dropBox',r['dropBox'])
    await g.js(STOP)
    await snap(g,'stool_land')
    calls2=await g.js("GH.renderer.info.render.calls")
    raw=await g.js(FOOT)
    if not str(raw).startswith('{'): print('Error',raw); return
    F=json.loads(raw)
    if F.get('err'): print('STOOL foot ERR',F)
    else: print('STOOL foot',F.get('foot')); print('STOOL back',F.get('back'))
    # chot PASS/FAIL
    runs=[a]+L['runs']
    tot=lambda st:sum(v[0] for v in st.values())
    ft=F.get('foot') or {};bk=F.get('back') or {}
    ok=(a.get('scat',-1)>=0 and a.get('passed') and a.get('hp',0)>98.5 and 0.7<a.get('ratio',0)<0.95 and a.get('fly0',0)>0 and a.get('boxAt')<=0.05
        and len(L['runs'])>=5 and all(r.get('scat',-1)>=0 and r.get('passed') and r.get('hp',0)>98.5 and 0.7<r.get('ratio',1)<0.95 for r in L['runs'])
        and ft.get('crossed') and ft.get('moved',0)>6 and ft.get('hp',0)>98.5
        and bk.get('anyLeft',9)==0 and bk.get('badBox',9)==0
        and tot(base['stats0'])==tot(F.get('stats2',{})))
    print('== stool: runs %d/6 scatter+pass, fly %d->rest %d, ratio %.2f, foot %sm crossed=%s, back %s, instances %d->%d %s'%(
        sum(1 for r in runs if r.get('scat',-1)>=0 and r.get('passed')),a.get('fly0',0),L['fly']['rest'],a.get('ratio',0),
        ft.get('moved',0),ft.get('crossed'),bk,
        tot(base['stats0']),tot(F.get('stats2',{})),'PASS' if ok else 'FAIL'))
    print('   drawLayers %s->%s->%s calls fly=%s land=%s toasts=%s impact=%s'%(
        base['draw0'],L['draw1'],F.get('draw2'),calls,calls2,a.get('toasts'),a.get('impact')))