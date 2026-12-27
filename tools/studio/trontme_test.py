import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
# ch6m30 "Về trước mẹ" — VIEC code80 #4/#5: mẹ không vào nhà, không teleport,
# bắt được, hết giờ (text riêng), cắt đuôi, còi ×2, xuống xe/lên lại, hết xăng,
# reload trang, dọn dẹp sau thắng/thua + vài edge case.
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};window.__chu=[];new MutationObserver(L=>{for(const m of L)for(const e of m.addedNodes)if(e.classList&&e.classList.contains('sh-toast'))setTimeout(()=>__chu.push(e.innerText.split('\\n')[0]),0)}).observe(document.body,{childList:true,subtree:true})"
P=[];F=[]
def ck(n,c,x=''):
    (P if c else F).append(n); print(('PASS ' if c else 'FAIL ')+n, x, flush=True)
CHU="__chu.splice(0).join(' | ')"
# trạng thái mẹ + st ra JSON nhỏ (debug.state() bỏ object nên đọc thẳng __cur())
ST="(()=>{const c=__cur();if(!c)return null;const s=c.st;return JSON.stringify({t:Math.round(s.time*10)/10,aboard:s.aboard,hasVeg:s.hasVeg,fin:s.finished,honk:s.honkLeft,mom:s.mom?{x:s.mom.x,z:s.mom.z,st:s.mom.state}:null,kid:s.kidP?s.kidP.st:null,pick:s.pick,veg:s.veg,shop:s.shop})})()"
def stj(r):
    import json; return json.loads(r) if r else None
MOUNT="(()=>{const v=GH.startVehicle,p=GH.player.state;if(p.vehicle)return 1;GH.player.teleport(v.state.x,v.state.z+1.3,0);PILOT.tapE();for(let i=0;i<40;i++)__step(1/60);return p.vehicle?1:0})()"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js("GH.story.debug.load({introSeen:true,done:['ch6m26','ch6m27','ch6m28','ch6m29']})")
    ck('start ch6m30', await g.js("GH.story.debug.start('ch6m30')") is True)
    s0 = stj(await g.js(ST)); ck('init st', bool(s0 and s0['mom'] and s0['pick']), str(s0)[:120])
    ck('lên xe (E cạnh startVehicle)', await g.js(MOUNT) == 1)
    # --- hết xăng: xe không tăng tốc được ---
    r = stj(await g.js("""(()=>{const F=GH.addons.find(a=>a.id==='fuel'),p=GH.player.state,v=p.vehicle;
      F.setFuel(v,0);PILOT.hold('ArrowUp',1);const p0=[p.x,p.z];for(let i=0;i<180;i++)__step(1/60);PILOT.hold('ArrowUp',0);
      const d=Math.hypot(p.x-p0[0],p.z-p0[1]);F.setFuel(v,F.tankOf(v));return JSON.stringify({d:Math.round(d*10)/10,f:F.fuelOf(v)})})()"""))
    ck('hết xăng: xe chỉ trôi', r and r['d'] < 12, str(r))
    # --- đón em trai Lan: lên xe thật (wait->seat), xuống, lên lại ---
    r = stj(await g.js("""(()=>{const s=__cur().st,p=GH.player.state;
      GH.player.teleport(s.pick.x,s.pick.z+4,0);for(let i=0;i<240;i++)__step(1/60);
      const a=s.kidP?s.kidP.st:null;
      if(s.kidP)s.kidP.alight({});for(let i=0;i<3;i++)__step(1/60);
      const b=s.kidP?s.kidP.st:null;                                  // vừa alight: 'off'
      for(let i=0;i<600;i++)__step(1/60);const c=s.kidP?s.kidP.st:null; // bộ về lề rồi được rước lại
      return JSON.stringify({len:a,alight:b,lai:c,aboard:s.aboard})})()"""))
    ck('đón nhóc (kidP seat, aboard)', r and r['len'] in ('seat','climb','toBike') and r['aboard'], str(r))
    ck('xuống xe rồi lên lại', r and r['alight'] in ('off','idle','wait') and r['lai'] in ('seat','climb','toBike'), str(r))
    # --- còi ×2: mỗi còi mẹ lao tới chỗ có tiếng (lure) ---
    r = stj(await g.js("""(()=>{const s=__cur().st;let lures=0;
      for(const k of [0,1]){s.honkT=0.01;for(let i=0;i<6;i++)__step(1/60);
        if(s.mom.lure)lures++;for(let i=0;i<60;i++)__step(1/60);}
      return JSON.stringify({left:s.honkLeft,lures})})()"""))
    ck('còi ×2 + lure', r and r['left']==0 and r['lures']>=1, str(r))
    print('chu honk:', await g.js(CHU), flush=True)
    # --- 150s: mẹ không vào nhà, không nhảy >3m/bước; xen chase + lure ---
    r = stj(await g.js("""(()=>{const col=GH.city.colliders,s=__cur().st,p=GH.player.state;
      let inHouse=0,jump=0,maxStep=0,samples=0,lx=s.mom.x,lz=s.mom.z,chaseSeen=0,bad=null;
      const T=150,H=0.05;
      GH.player.teleport(s.mom.x+200,s.mom.z+200,0);   // xa mẹ: tuần tra thuần tuý trước
      for(let t=0;t<T&&!s.finished;t+=H){
        if(t>50&&t<66&&s.mom.state!=='chase'){                                          // khiêu khích -> chase
          const a=((t/2)|0)%8*Math.PI/4;GH.player.teleport(s.mom.x+Math.cos(a)*8,s.mom.z+Math.sin(a)*8,0);}
        if(t>50&&t<66&&s.mom.state==='chase'){const m=s.mom,dx=p.x-m.x,dz=p.z-m.z,L=Math.hypot(dx,dz)||1; // bỏ xa 40m, không cho bắt
          GH.player.teleport(m.x+dx/L*40,m.z+dz/L*40,0);}
        if(t>=70&&Math.abs(t-70)<H/2){GH.player.teleport(s.mom.x+200,s.mom.z+200,0);} // cắt đuôi
        if(Math.abs(t-95)<H/2||Math.abs(t-125)<H/2){s.honkT=0.01;s.honkLeft=2;}       // lure giữa tuần tra
        if(t>70){const m0=s.mom,d0=Math.hypot(p.x-m0.x,p.z-m0.z);
          if(d0<80)GH.player.teleport(m0.x+250,m0.z+250,0);}                          // lure kéo mẹ lại gần: giữ khoảng cách
        if(s.mom&&s.mom.state==='chase')chaseSeen=1;
        __step(H);
        const m=s.mom;if(!m||s.finished)break;samples++;
        const dd=Math.hypot(m.x-lx,m.z-lz);if(dd>maxStep)maxStep=dd;if(dd>3)jump++;
        lx=m.x;lz=m.z;
        if(Math.round(t/H)%10===0){ // mỗi 0.5s: có nằm trong tòa nhà không
          for(const b of col.query(m.x,m.z,0.35))
            if(b.miny<1.4&&b.maxy>1.6&&m.x>b.minx&&m.x<b.maxx&&m.z>b.minz&&m.z<b.maxz){
              inHouse++;if(!bad)bad={t:Math.round(t*10)/10,x:Math.round(m.x*10)/10,z:Math.round(m.z*10)/10,
                box:[b.minx,b.maxx,b.minz,b.maxz,b.miny,b.maxy],tag:b.tag||b.type||null};break;}
        }
      }
      return JSON.stringify({samples,inHouse,jump,maxStep:Math.round(maxStep*100)/100,chaseSeen,fin:s.finished,bad,patrol:s.mom.state==='patrol'})})()"""))
    print('monitor 150s:', r, flush=True)
    ck('150s: đủ mẫu + còn nhiệm vụ', r and r['samples']>2500 and not r['fin'], str(r))
    ck('150s: mẹ không bao giờ trong nhà', r and r['inHouse']==0, str(r))
    ck('150s: không teleport >3m/bước', r and r['jump']==0, str(r))
    ck('150s: có lượt đuổi (chase)', r and r['chaseSeen'], str(r))
    ck('150s: cắt đuôi xong quay lại tuần tra', r and r['patrol'], str(r))
    print('chu monitor:', await g.js(CHU), flush=True)
    await snap(g, 'tron_1_duoi')
    # --- edge: đâm thẳng vào mẹ => bị bắt; dọn dẹp sau khi thua ---
    if not await g.js("!!__cur()"): await g.js("GH.story.debug.start('ch6m30')")
    r = stj(await g.js("""(()=>{const s=__cur().st;window.__mg=s.mom.g;window.__stm=s;
      GH.player.teleport(s.mom.x,s.mom.z,0);
      for(let i=0;i<400;i++){if(s.mom)GH.player.teleport(s.mom.x,s.mom.z,0);__step(1/60);if(s.finished)break;}
      return JSON.stringify({fin:s.finished})})()"""))
    ck('edge: đâm thẳng vào mẹ => bị bắt (K.fail)', r and r['fin'], str(r))
    await asyncio.sleep(.2)
    talk = await g.js("GH.story.debug.info().lastTalk||''")
    ck('thua: thoại def.fail (mẹ cầm chổi)', 'chổi' in talk, str(talk)[:90])
    dc = await g.js("""(()=>{const s=window.__stm;return JSON.stringify({mg:window.__mg.parent===null,mom:s.mom===null,kid:s.kidP===null,gr:s.greens===null})})()""")
    ck('dọn dẹp sau thua: g rời scene, refs null', dc == '{"mg":true,"mom":true,"kid":true,"gr":true}', str(dc))
    # --- hết giờ: text thua riêng MOM_TIMEOUT ---
    ck('start lại cho test hết giờ', await g.js("GH.story.debug.start('ch6m30')") is True)
    r = stj(await g.js("""(()=>{const s=__cur().st;s.time=0.4;for(let i=0;i<60;i++)__step(1/60);
      return JSON.stringify({fin:s.finished,t:s.time})})()"""))
    await asyncio.sleep(.2)
    talk = await g.js("GH.story.debug.info().lastTalk||''")
    ck('hết giờ: fail MOM_TIMEOUT', r and r['fin'] and 'Mẹ về tới nhà trước mất rồi' in talk, talk[:90])
    # --- edge: lao thẳng vào shop chưa mua rau => nag, KHÔNG thắng ---
    ck('start lại cho test shop-somit', await g.js("GH.story.debug.start('ch6m30')") is True)
    r = stj(await g.js("""(()=>{const s=__cur().st;s.aboard=true;
      GH.player.teleport(s.shop.x,s.shop.z,0);for(let i=0;i<120;i++)__step(1/60);
      return JSON.stringify({fin:s.finished,cur:!!__cur()})})()"""))
    ck('edge: shop thiếu rau => chưa thắng + nag', r and not r['fin'] and r['cur'], str(r))
    print('chu shop:', await g.js(CHU), flush=True)
    # --- thắng: rau + nhóc + tới shop => K.succeed, dọn dẹp ---
    r = stj(await g.js("""(()=>{const s=__cur().st;
      window.__mg=s.mom.g;const before=GH.scene.children.length;
      s.hasVeg=true;s.greens.visible=true;
      GH.player.teleport(s.shop.x,s.shop.z,0);for(let i=0;i<120;i++)__step(1/60);
      return JSON.stringify({fin:s.finished,mgGone:window.__mg.parent===null,
        nulls:[s.mom,s.greens,s.kidP,s.veg,s.shop].every(v=>v===null),before,after:GH.scene.children.length})})()"""))
    ck('thắng: tới shop đủ rau+nhóc => succeed', r and r['fin'], str(r))
    ck('thắng: end() dọn mom/g/kid/greens/veg/shop', r and r['mgGone'] and r['nulls'], str(r))
    ck('thắng: scene giảm đúng các prop', r and r['after'] <= r['before']-3, str(r))
    # --- reload trang: game sống lại, hook còn nguyên ---
    await g.send('Page.navigate', url=os.environ['GAME'])
    ok = await g.until('window.ready===true', 60)
    ck('reload trang: boot lại được', ok == 'true' or ok is True, str(ok))
    print('KET QUA trontme:', len(P), 'PASS /', len(F), 'FAIL', flush=True)
    for n in F: print('  FAIL:', n)