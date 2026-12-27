# LOI chuyen 41: scooter ket o quay hang va mat mau oan.
# >=20 cho trong x 430..770, z -385..-50. Ba style:
#  - 'slam' (4 cho): quay hang (soft) CO vat can cat sau mat 0..5 m; dat xe
#    13 m xong de lap nhanh vao quay -> ket -> squeeze luon qua -> dam vat cat.
#  - 'tap' (4 cho): deb might W vao quay hang tu ~4.5 m -> va cham ~5.5-6.5
#    m/s, dung vach duoi ~25 km/h ma quy tac 1 cua ban sua phai mien phi mau.
#  - 'sat' (con lai): dat sat cot/tuong/goc nha, mat gan vo vat can.
# Lai nhu nguoi (giu W kem A/D, roi S kem A/D, khong dich chuyen tuc thoi),
# toi da 12 s/cho. Ghi: thoat duoc khong (di xa > 6 m), mau mat trong lan
# dau (mau1 = cu va cham that su) va mau mat khi lang nhay thoat (mau2 — day
# moi la "mat mau oan" cua chuyen 41), tung va cham kem mau mat trong dung
# frame (hp) de xet quy tac: va cham <= 7 m/s phai co hp = 0.
import sys,os,asyncio,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

PICK = """(()=>{
  const N=%d,R={x0:430,x1:770,z0:-385,z1:-50};
  const bx=b=>({x0:Math.min(b.minx,b.maxx),x1:Math.max(b.minx,b.maxx),
                z0:Math.min(b.minz,b.maxz),z1:Math.max(b.minz,b.maxz)});
  const ctr=r=>[(r.x0+r.x1)/2,(r.z0+r.z1)/2];
  const rad=r=>Math.hypot(r.x1-r.x0,r.z1-r.z0)/2;
  const items=GH.city.colliders.items.map(b=>({b,r:bx(b)})).filter(o=>{
    const r=o.r;
    return r.x1>R.x0&&r.x0<R.x1&&r.z1>R.z0&&r.z0<R.z1&&(o.b.maxy===undefined||o.b.maxy>=0.3);
  });
  const anyAt=(x,z,pad)=>GH.city.colliders.query(x,z,pad).some(o=>{
    const r=bx(o);return x>r.x0-pad&&x<r.x1+pad&&z>r.z0-pad&&z<r.z1+pad;
  });
  const softs=items.filter(o=>o.b.soft);
  const hardw=items.filter(o=>!o.b.soft&&(o.b.maxy===undefined||o.b.maxy>=1.0));
  const spots=[];
  const far=(x,z)=>spots.every(s=>Math.hypot(s.x-x,s.z-z)>=18);
  // --- slam spots: soft stall with a hard box 0..5 m behind it ---
  const pairs=[];
  for(const s of softs)for(const h of hardw){
    const [scx,scz]=ctr(s.r),[hcx,hcz]=ctr(h.r);
    const gap=Math.hypot(hcx-scx,hcz-scz)-rad(s.r)-rad(h.r);
    if(gap>0&&gap<5)pairs.push({s,h,gap,scx,scz,hcx,hcz});
  }
  pairs.sort((a,b)=>a.gap-b.gap);
  for(const p of pairs){
    if(spots.filter(s=>s.style==='slam').length>=4)break;
    const dx=(p.scx-p.hcx),dz=(p.scz-p.hcz),dl=Math.hypot(dx,dz)||1;
    const ux=dx/dl,uz=dz/dl;                       // hard -> soft, extended
    const run=13,sr=rad(p.s.r);
    const px=p.scx+ux*(sr+run),pz=p.scz+uz*(sr+run);
    if(px<R.x0+2||px>R.x1-2||pz<R.z0+2||pz>R.z1-2)continue;
    if(anyAt(px,pz,1.0))continue;
    let okc=true;
    for(let s=1;s<run-1;s+=1){
      const qx=px-ux*s,qz=pz-uz*s;
      if(anyAt(qx,qz,0.8)){okc=false;break}
    }
    if(!okc||!far(px,pz))continue;
    const h=Math.atan2(p.scx-px,p.scz-pz);
    spots.push({x:+px.toFixed(1),z:+pz.toFixed(1),h:+h.toFixed(2),style:'slam',
      soft:true,id:p.s.b.id||'?',behind:p.h.b.id||'?',y1:p.s.b.maxy});
  }
  const dirs=[];for(let a=0;a<8;a++)dirs.push([Math.sin(a*Math.PI/4),Math.cos(a*Math.PI/4)]);
  // --- tap spots: floor W into a soft stall from ~3.2 m -> hit at ~6 m/s,
  // squarely in the band under ~25 km/h that rule 1 of the fix makes free ---
  for(const s of softs){
    if(spots.filter(x=>x.style==='tap').length>=4)break;
    const [cx,cz]=ctr(s.r),rr=rad(s.r);
    for(const d of dirs){
      const px=cx+d[0]*(rr+3.2),pz=cz+d[1]*(rr+3.2);
      if(px<R.x0+2||px>R.x1-2||pz<R.z0+2||pz>R.z1-2)continue;
      if(anyAt(px,pz,1.0))continue;
      let okc=true;
      for(let q=1;q<3;q+=1){const qx=px-d[0]*q,qz=pz-d[1]*q;if(anyAt(qx,qz,0.8)){okc=false;break}}
      if(!okc||!far(px,pz))continue;
      const h=Math.atan2(cx-px,cz-pz);
      spots.push({x:+px.toFixed(1),z:+pz.toFixed(1),h:+h.toFixed(2),style:'tap',
        soft:true,id:s.b.id||'?',y1:s.b.maxy});
      break;
    }
  }
  // --- sat spots: nose nearly touching, mixed buckets (pole/wall/soft) ---
  const buckets=[softs,
                 items.filter(o=>!o.b.soft&&(o.r.x1-o.r.x0)<0.55&&(o.r.z1-o.r.z0)<0.55),
                 items.filter(o=>!o.b.soft&&!((o.r.x1-o.r.x0)<0.55&&(o.r.z1-o.r.z0)<0.55))];
  let bi=0;
  while(spots.length<N&&bi<60){
    const bk=buckets[bi%%3];bi++;
    for(const o of bk){
      if(spots.length>=N)break;
      const r=o.r,[cx,cz]=ctr(r),rr=rad(r);
      for(const d of dirs){
        const px=cx+d[0]*(rr+1.15),pz=cz+d[1]*(rr+1.15);
        if(px<R.x0+2||px>R.x1-2||pz<R.z0+2||pz>R.z1-2)continue;
        if(anyAt(px,pz,1.0))continue;
        if(!far(px,pz))continue;
        const h=Math.atan2(cx-px,cz-pz);
        spots.push({x:+px.toFixed(1),z:+pz.toFixed(1),h:+h.toFixed(2),style:'sat',
          soft:!!o.b.soft,id:o.b.id||'?',y1:o.b.maxy});
        break;
      }
    }
  }
  window.__spots=spots;
  return JSON.stringify({n:spots.length,b:buckets.map(b=>b.length)});
})()"""

DRIVE = """(()=>{const s=GH.player.state;const style='%s';
  const tx=%s,tz=%s,th=%s;
  GH.player.teleport(tx,tz,th);
  if(!s.vehicle)return JSON.stringify({err:'khong co xe'});
  s.health=100;const v=s.vehicle.state;v.heading=th;v.vx=0;v.vz=0;v.speed=0;
  const st=n=>{for(let i=0;i<n;i++)__step(1/60)};
  const open=()=>{for(let d=1;d<7;d+=.5)if(GH.city.colliders.query(s.x+Math.sin(v.heading)*d,s.z+Math.cos(v.heading)*d,.6).some(o=>!o.soft&&(o.maxy===undefined||o.maxy>.3)))return false;return true};
  st(10);
  // a spot outside the story's active zone can be teleported back once — retry
  let landed=Math.hypot(s.x-tx,s.z-tz)<2;
  if(!landed){GH.player.teleport(tx,tz,th);v.heading=th;v.vx=0;v.vz=0;v.speed=0;
    st(10);landed=Math.hypot(s.x-tx,s.z-tz)<2}
  const x0=s.x,z0=s.z;const far=()=>Math.hypot(s.x-x0,s.z-z0);
  let lastT=(GH.state&&GH.state.impact)?GH.state.impact.t:-1;const imps=[];
  let mau1=0,mau2=0,prevLoss=0;
  // applyImpact set st.impact and health in the SAME frame, so any HP delta
  // seen right after a new impact belongs to that impact -> per-impact `hp`.
  const poll=()=>{const im=GH.state&&GH.state.impact;let ni=null;
    if(im&&im.t!==lastT){lastT=im.t;
      ni={sp:+im.speed.toFixed(1),k:im.kind,f:im.fault||'player',x:+im.x.toFixed(1),z:+im.z.toFixed(1),hp:0};
      imps.push(ni)}
    const loss=100-s.health;
    if(loss>prevLoss+1e-9){const dl=loss-prevLoss;
      if(ni)ni.hp=+(ni.hp+dl).toFixed(2);
      if(mau1===0)mau1=+loss.toFixed(1);else mau2=+(loss-mau1).toFixed(1)}
    prevLoss=loss};
  let t=0,esc;
  if(style==='slam'){
    // phase A: floor it down the run-up until the first hit (~10-11 m/s)
    for(;t<3&&imps.length===0;t+=.6){
      PILOT.hold('ArrowUp',1);for(let i=0;i<36;i++){__step(1/60);poll()}PILOT.hold('ArrowUp',0);
    }
    // phase B: the ch41 moment — stuck at the stall row, wiggle out with
    // S/W + A/D; escape is measured from the hit point, not the drop point
    const xi=s.x,zi=s.z,far2=()=>Math.hypot(s.x-xi,s.z-zi);
    let t2=0;
    for(;t2<9;t2+=.6){
      if(far2()>=6)break;
      const k=(t2%%1.2)?'ArrowDown':'ArrowUp';const sk=(t2%%2.4<1.2)?'ArrowLeft':'ArrowRight';
      PILOT.hold(k,1);PILOT.hold(sk,1);
      for(let i=0;i<36;i++){__step(1/60);poll()}
      PILOT.hold(k,0);PILOT.hold(sk,0);
    }
    t+=t2;esc=far2()>=6;
  }else if(style==='tap'){
    // phase T: repeated firm W hits into the stall — contact ~6 m/s, the band
    // rule 1 covers; the re-hits are the ch41 "moi lan co thoat mat mau" pattern
    let hits=0;
    for(;t<4.5&&hits<4;){
      PILOT.hold('ArrowUp',1);for(let i=0;i<36;i++){__step(1/60);poll()}PILOT.hold('ArrowUp',0);t+=.6;
      if(imps.length>hits){hits=imps.length;
        for(let i=0;i<18;i++){__step(1/60);poll()}t+=.3}
    }
    for(;t<12&&far()<6;t+=.6){
      if(open()){PILOT.hold('ArrowUp',1);for(let i=0;i<36;i++){__step(1/60);poll()}PILOT.hold('ArrowUp',0);continue}
      const k=(t%%1.2)?'ArrowDown':'ArrowUp';const sk=(t%%2.4<1.2)?'ArrowLeft':'ArrowRight';
      PILOT.hold(k,1);PILOT.hold(sk,1);
      for(let i=0;i<36;i++){__step(1/60);poll()}
      PILOT.hold(k,0);PILOT.hold(sk,0);
    }
    esc=far()>=6;
  }else{
    for(;t<12&&far()<6;t+=.6){
      if(open()){PILOT.hold('ArrowUp',1);for(let i=0;i<36;i++){__step(1/60);poll()}PILOT.hold('ArrowUp',0);continue}
      const k=(t%%1.2)?'ArrowDown':'ArrowUp';const sk=(t%%2.4<1.2)?'ArrowLeft':'ArrowRight';
      PILOT.hold(k,1);PILOT.hold(sk,1);
      for(let i=0;i<36;i++){__step(1/60);poll()}
      PILOT.hold(k,0);PILOT.hold(sk,0);
    }
    esc=far()>=6;
  }
  const hp=+(100-s.health).toFixed(1);
  let blocks=[];
  if(!esc)blocks=GH.city.colliders.query(s.x,s.z,2.5).map(o=>({id:o.id||'?',soft:!!o.soft,
    x0:+Math.min(o.minx,o.maxx).toFixed(1),x1:+Math.max(o.minx,o.maxx).toFixed(1),
    z0:+Math.min(o.minz,o.maxz).toFixed(1),z1:+Math.max(o.minz,o.maxz).toFixed(1),y1:o.maxy}));
  return JSON.stringify({giay:+t.toFixed(1),di:+far().toFixed(1),thoat:esc,landed,
    mau:hp,mau1:+mau1.toFixed(1),mau2,imps,blocks});
})()"""

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    pk = json.loads(await g.js(PICK % int(os.environ.get('STALL_N', '24'))))
    n = pk['n']
    print('STALL spots:', n, 'buckets soft/pole/wall:', pk['b'])
    ok = 0; tot = 0.0; tot2 = 0.0; worst2 = 0.0; worst_at = -1; shots = 0
    kinds = {}; nscrape = 0; nesc = 0; nstill = 0
    for i in range(n):
        p = json.loads(await g.js('JSON.stringify(window.__spots[%d])' % i))
        d = json.loads(await g.js(DRIVE % (p['style'], p['x'], p['z'], p['h'])))
        if d.get('err'):
            print('STALL', i, d); continue
        # PASS per spot: landed, and NO impact at <= 7 m/s (~25 km/h) cost any
        # HP — rule 1 of the fix; a fast (>7) crash is allowed to hurt (rule 3),
        # so mau1/mau2 stay diagnostics only. Escape is recorded but not gated:
        # NPC traffic makes the last metres luck, and chuyen 41's complaint was
        # the HP bleed, not the wiggle.
        scrape = [im for im in d['imps'] if im['sp'] <= 7 and im.get('hp', 0) > 0.001]
        good = d.get('landed') and not scrape
        ok += good
        if scrape:
            nscrape += 1
        if d['thoat']:
            nesc += 1
        if any(im['sp'] > 7.5 and im.get('hp', 0) > 0 for im in d['imps']):
            nstill += 1   # rule 3: a fast crash must still hurt somewhere
        tot += max(0.0, d['mau']); tot2 += max(0.0, d['mau2'])
        if d['mau2'] > worst2: worst2, worst_at = d['mau2'], i
        for im in d['imps']:
            k = im['k'] + ('@npc' if im['f'] == 'npc' else '')
            kinds[k] = kinds.get(k, 0) + 1
        if (d['mau2'] > 3 or scrape) and shots < 3:
            shots += 1
            await g.shot('stall_bad_%d' % i)
        print('STALL %d %s x=%s z=%s behind=%s id=%s | %s' % (
            i, p['style'], p['x'], p['z'], p.get('behind', '-'), p['id'],
            json.dumps(d)[:700]))
    print('STALL total: ok=%d/%d hp=%.1f hp_escape=%.1f max_escape=%.1f(@%d) thoat=%d/%d scrape_spots=%d hurt_gt7=%d kinds=%s' % (
        ok, n, tot, tot2, worst2, worst_at, nesc, n, nscrape, nstill, kinds))
    print('== stall: %s' % ('PASS' if (ok == n and n >= 20 and nstill >= 2) else 'FAIL'))