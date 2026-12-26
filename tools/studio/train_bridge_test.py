"""train_bridge_test.py — VIEC task 5: tàu Long Biên không chạy khi người trên cầu.

Luật trong game (25_traffic.js:1005): một lượt chạy (ph<16 của chu kỳ 50s) chỉ
BẮT ĐẦU khi không ai trong vùng né (|z-z0|<22, x trong 580..1740); ngoại lệ
giữ tàu đang chạy khi người trong vòng 60m quanh đầu tàu. Test:
  A) 40 lần qua cầu (900<->1420, z=-160) liên tiếp, hướng đổi nhau, mỗi lần
     13s sim => điểm bắt đầu cách nhau 13s theo mod 50 => 40 phase khác nhau
     phủ cả chu kỳ. Mỗi bước __step(0.1) teleport 4m; đếm cái chết
     (GH.state.deaths + ps.dead) và khoảng cách gần nhất tới đầu tàu khi tàu
     THẬT SỰ visible. Expect: 0 chết, không lượt chạy nào sát người (<4m).
  B) Đứng bờ sông (1030,-60) — ngoài vùng skip — chờ cửa sổ tàu chạy, xác
     nhận tàu visible + chụp ảnh chứng minh vẫn thấy tàu.
Run:  OUT=... timeout 90 python3 -u tools/studio/play.py tools/studio/train_bridge_test.py
Env:  TRAIN_RANGE=a-b (mặc định 0-39); TRAIN_GROUP=k lần/lời gọi JS (mặc định 10).
"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # H, patched, snap

URL = os.environ['GAME']
T0 = time.time()

# xuống xe (spawn/intro để cưỡi xe), kiểm tra hook, hiệu chuẩn pha longbien:
# trainState() chỉ trả ph của longbien khi NÓ đang chạy — đứng ngoài cửa sổ
# thì ph đọc được là 0/ph trainst. Đếm bước toàn cục __STEPS + chờ đến khi
# longbien active để Neo (ph, bước): mọi lúc sau đó ph = Neo.ph + 0.1*(bước-khác).
SETUP = '''(()=>{try{
 let d=0; while(!GH.player.state.onFoot&&d<10){PILOT.tapE();d++;}
 window.__STEPS=0;
 window.__S=n=>{for(let i=0;i<n;i++){__step(0.1);window.__STEPS++;}};
 window.__CAL=()=>{let g=0,ts=GH.traffic.trainState();
  while(!(ts.active&&ts.kind==='longbien')&&g<600){window.__S(1);g++;ts=GH.traffic.trainState();}
  return (ts.active&&ts.kind==='longbien')?{ph:ts.ph,steps:window.__STEPS}:null;};
 window.__LCAL=window.__CAL(); const cal=window.__LCAL;
 window.__LBPH=()=>{const c=window.__LCAL;
  return ((c.ph+0.1*(window.__STEPS-c.steps))%50+50)%50;};
 return {onFoot:GH.player.state.onFoot,cal:cal,
   hook:typeof (GH.traffic&&GH.traffic.trainState)==='function',
   deaths:(GH.state&&GH.state.deaths)||0,
   x:+GH.player.state.x.toFixed(0),z:+GH.player.state.z.toFixed(0)};
}catch(e){return {err:''+e.message};}})()'''

# A) k lần qua cầu liên tiếp; dir luân phiên; teleport 4m/bước, 130 bước/lần
CROSS = '''((A,B)=>{try{
 const ps=GH.player.state, out=[];
 let dd0=(GH.state&&GH.state.deaths)||0;
 const visLB=()=>GH.traffic.group.children.some(c=>c.isGroup&&c.visible&&Math.abs(c.position.z+160)<1);
 for(let i=A;i<B;i++){
  const dir=(i%2===0)?1:-1, x0=dir>0?900:1420, hd=dir>0?0:Math.PI;
  GH.player.teleport(x0,-160,hd);
  const ph0=window.__LBPH();
  let actPh=0, actVis=0, minD=1e9, died=0;
  for(let s=0;s<130;s++){
   GH.player.teleport(ps.x+dir*4,-160,hd);
   window.__S(1);
   const t2=GH.traffic.trainState();
   if(t2.active&&t2.kind==='longbien'){
    actPh++;
    if(visLB()){ actVis++;
     const dx=ps.x-t2.x, dz=ps.z-t2.z, q=dx*dx+dz*dz;
     if(q<minD)minD=q; } }
   if(ps.dead)died=1;
  }
  const dd=((GH.state&&GH.state.deaths)||0)-dd0; dd0+=dd;
  out.push({i:i,dir:dir,ph:+ph0.toFixed(1),ap:actPh,av:actVis,
    md:+Math.sqrt(minD).toFixed(1),died:died||undefined,dd:dd||undefined});
  let w=0; while(ps.dead&&w<40){window.__S(1);w++;}   // chờ hồi sinh trước lần kế
 }
 return {out:out,deaths:((GH.state&&GH.state.deaths)||0)};
}catch(e){return {err:''+(e&&e.message),at:''+((e&&e.stack)||'').split('\\n').slice(1,5).join(' | ')};}})(__A__,__B__)'''

# B) bờ sông (1030,-60): ngoài vùng skip => tàu vẫn chạy. Đặt giờ trưa
# (dayT .25) + đóng thẻ chương + setTime để tàu vào cửa sổ ph 4..8 ngay,
# khỏi chờ ngẫu nhiên; BANK là async IIFE (gate rAF + pump frame để camera
# hội tụ deterministic) và tự chọn yaw sao cho đoàn tàu nằm giữa khung nhìn.
BANK = '''(async(HD)=>{try{
 const wait=(ms)=>new Promise(r=>setTimeout(r,ms));   // chỉ dùng trong pump
 const ps=GH.player.state;
 GH.state.dayT=0.25;                 // trưa: ảnh chứng minh sáng rõ
 PILOT.tap('Enter');                 // đóng thẻ "Chương 1" chắn giữa khung
 // gate rAF: __run=false => frame() không tự chạy, chỉ chạy khi pump bằng
 // window.__one() (lib.py:24) => camera hội tụ deterministic, không phụ thuộc
 // BeginFrame của headless (vốn tới thất thường)
 window.__run=false;
 const pump=async(n)=>{for(let i=0;i<n;i++){window.__one();await wait(40);}};
 // ra khỏi vùng skip TRƯỚC khi setTime: nếu còn đứng trên cầu thì bước đầu
 // sau khi nhảy pha sẽ set skip=true lại và tàu ẩn cả chu kỳ
 GH.traffic.setTime(350-14);         // ph = mod(simT+18,50) => 4
 const ts0=GH.traffic.trainState();
 // hướng máy ảnh về phía đầu tàu (forward = sin/cos heading); đi bộ camera.yaw
 // KHÔNG tự theo heading (story.js:1589) nên snap yaw cùng teleport
 // nhắm vào giữa đoàn (dài 39m, đầu tàu ở ts0.x). FOV 20: pitch fpv bị clamp
 // >=0.06 (chỉ nhìn xuống, 30_player.js:527+1375) nên đỉnh tàu (cao ~4.6 độ)
 // tràn khỏi khung FOV 15; FOV 20 giữ trọn dải tàu trên mặt cầu
 const hd=Math.atan2(ts0.x-19.5-1030,-100)+(HD||0);
 const aim=()=>{const c=GH.player.camera;if(c){c.fpv=true;c.yaw=hd;c.pitch=0.06;
   c.baseFov=20;c.fovCur=20;c.snap=true;}};
 GH.player.teleport(1030,-60,hd); aim();
 window.__S(30);
 // placeNearGiver (story.js:1569) hay sự kiện khác có thể kéo người chơi về
 // phố cũ giữa chừng: kéo ngược về bờ rồi kiểm tra lại vị trí
 for(let k=0;k<6&&Math.hypot(ps.x-1030,ps.z+60)>6;k++){
  GH.player.teleport(1030,-60,hd); aim(); window.__S(2);
 }
 let ts=GH.traffic.trainState();
 // tự chọn yaw: điểm cố định trên đường tàu (đầu đoàn lúc ph=4: x~1010) phải
 // nằm trong khung nhìn. __run=false nên CHỈ pump() mới chạy frame => camera
 // damp hội tụ deterministic. LƯU Ý: điểm SAU lưng camera cũng "project" vào
 // |ndc|<0.9 (phép chia w âm lật dấu) => bắt buộc tz<1 (trước mặt).
 // fpv look = +(sin yaw, cos yaw) nên ứng viên đúng là hd, không phải hd+pi.
 // hội tụ: hướng camera đứng yên giữa 2 lượt pump (delta<0.004)
 const c0=GH.player.camera, V=new GH.THREE.Vector3(); let best=null; const dbg=[];
 const DIR=new GH.THREE.Vector3();
 const dirDelta=()=>{GH.camera.getWorldDirection(DIR);
   const d=DIR.clone(); return d;};
 let prevD=null;
 for(const cand of [hd,hd+3.1416]){
  c0.yaw=cand; let ok=false;
  for(let t=0;t<8&&!ok;t++){
   GH.traffic.setTime(350-14);
   await pump(10);
   const d=dirDelta();
   if(prevD&&prevD.distanceTo(d)<0.004){
    GH.camera.updateMatrixWorld(true);
    V.set(1010,10,-160).project(GH.camera);
    ok=V.z<1&&Math.abs(V.x)<0.9&&Math.abs(V.y)<0.95;
   }
   prevD=d;
  }
  dbg.push({y:+cand.toFixed(2),tx:+V.x.toFixed(2),ty:+V.y.toFixed(2),tz:+V.z.toFixed(2),ok:ok});
  if(ok&&!best)best={yaw:+cand.toFixed(2),tx:+V.x.toFixed(2),ty:+V.y.toFixed(2)};
  if(best)break;
 }
 if(best)c0.yaw=best.yaw;
 // nếu story kéo người chơi về phố cũ trong lúc chờ: đặt lại bờ + giữ yaw
 for(let k=0;k<4&&Math.hypot(ps.x-1030,ps.z+60)>6;k++){
  GH.player.teleport(1030,-60,hd);
  c0.fpv=true; c0.yaw=best?best.yaw:hd; c0.pitch=0.06;
  c0.baseFov=20; c0.fovCur=20; c0.snap=true;
  GH.traffic.setTime(350-14);
  await pump(15);
 }
 ts=GH.traffic.trainState();
 if(GH.hud&&GH.hud.clearToasts)GH.hud.clearToasts();
 GH.traffic.setTime(350-14);   // trả tàu về ph=4 (giữa ~993) trước khi chụp
 await pump(5);
 const vis=GH.traffic.group.children.filter(c=>c.isGroup&&c.visible)
   .map(c=>({x:+c.position.x.toFixed(0),z:+c.position.z.toFixed(0)}));
 //diag: chiếu + hướng camera lúc kết thúc BANK (đối chiếu với sau snap)
 GH.camera.updateMatrixWorld(true);
 V.set(GH.traffic.trainState().x-19.5,10,-160).project(GH.camera);
 const dir=GH.camera.getWorldDirection(new GH.THREE.Vector3());
 return {ph:+ts.ph.toFixed(1),headX:+ts.x.toFixed(0),active:!!ts.active,
   vis:vis,y:+ps.y.toFixed(1),dead:!!ps.dead,day:+GH.state.dayT.toFixed(2),
   px:+ps.x.toFixed(0),pz:+ps.z.toFixed(0),aim:best,dbg:dbg,
   now:{tx:+V.x.toFixed(2),ty:+V.y.toFixed(2)},
   dir:[+dir.x.toFixed(2),+dir.y.toFixed(2),+dir.z.toFixed(2)]};
}catch(e){return {err:''+e.message};}})(__HD__)'''

async def J(g, code):
    v = await g.js(code)
    try: return json.loads(v)
    except Exception: return v

async def run(g):
    await patched(g, URL)
    await g.js('window.__run=false;if(window.ghStart)ghStart();1')
    for _ in range(40):
        if (await J(g, 'GH.story.debug.info().phase')) != 'intro': break
        await g.js('PILOT.frames(0.5);PILOT.tap("Enter");1')
        await g.js('for(let i=0;i<5;i++)__step(1/60);1')
    s = await J(g, SETUP)
    if not isinstance(s, dict) or s.get('err') or not s.get('hook') or not s.get('cal'):
        print('SETUP FAIL', s); sys.exit(1)
    print('setup ok: onFoot=%s deaths0=%s cal=%s (%s,%s)' % (
        s['onFoot'], s['deaths'], s['cal'], s['x'], s['z']), flush=True)
    rng = os.environ.get('TRAIN_RANGE', '0-39')
    a, b = (int(v) for v in rng.split('-'))
    grp = int(os.environ.get('TRAIN_GROUP', '10'))
    allx, deaths = [], None
    for lo in range(a, b + 1, grp):
        hi = min(lo + grp, b + 1)
        r = await J(g, CROSS.replace('__A__', str(lo)).replace('__B__', str(hi)))
        if not isinstance(r, dict) or r.get('err'):
            print('CROSS FAIL %d-%d' % (lo, hi - 1), str(r)[:200]); sys.exit(1)
        allx += r['out']; deaths = r['deaths']
        print('crossed %d-%d [t+%ds]' % (lo, hi - 1, time.time() - T0), flush=True)
    # phân điểm bắt đầu: bao phủ chu kỳ 50s
    phs = sorted(x['ph'] for x in allx)
    dist = len(set(phs))
    bad = [x for x in allx if x.get('died') or x.get('dd') or (x['av'] > 0 and x['md'] < 4)]
    for x in allx:
        if x['av'] > 0 or x.get('died'):
            print('  #%d dir=%+d ph=%.1f actPh=%d actVis=%d minD=%s%s' % (
                x['i'], x['dir'], x['ph'], x['ap'], x['av'], x['md'],
                (' DIED dd=%s' % x['dd']) if x.get('died') else ''), flush=True)
    print('A) %d crossings: deaths=%s distinct phases=%d range=[%.1f,%.1f] bad=%d'
          % (len(allx), deaths, dist, phs[0], phs[-1], len(bad)), flush=True)
    okA = (deaths == 0) and not bad
    if len(allx) >= 20:   # assert phủ chu kỳ chỉ khi chạy gần đủ 40 lần
        okA = okA and dist >= 30 and phs[0] <= 5 and phs[-1] >= 45
    # B) bờ sông: máy ảnh tự quay về phía đầu tàu, xóa toast rồi chụp
    bk = await J(g, BANK.replace('__HD__', '0'))
    okB = isinstance(bk, dict) and not bk.get('err') and bk.get('active') \
        and any(abs(v['z'] + 160) < 1 for v in bk.get('vis', [])) and not bk.get('dead') \
        and abs(bk.get('px', 0) - 1030) < 8 and abs(bk.get('pz', 0) + 60) < 8
    print('B) %s' % json.dumps(bk)[:700], flush=True)
    if okB and os.environ.get('SHOT', '1') == '1':
        await snap(g, 'train-bank')
        post = await J(g, '(function(){var V=new GH.THREE.Vector3();'
            'GH.camera.updateMatrixWorld(true);'
            'V.set(GH.traffic.trainState().x-19.5,10,-160).project(GH.camera);'
            'var d=GH.camera.getWorldDirection(new GH.THREE.Vector3());'
            'return {tx:+V.x.toFixed(2),ty:+V.y.toFixed(2),'
            'dx:+d.x.toFixed(2),dy:+d.y.toFixed(2),dz:+d.z.toFixed(2),'
            'tw:+GH.traffic.trainState().x.toFixed(0)};})()')
        print('after snap %s post %s' % (str(await J(g, '({x:+GH.player.state.x.toFixed(0),'
              'z:+GH.player.state.z.toFixed(0),dead:!!GH.player.state.dead,'
              'd:(GH.state&&GH.state.deaths)||0})'))[:120], json.dumps(post)), flush=True)
        if os.environ.get('BANK2') == '1':
            # diag: giu nguyen camera, nhay pha +8s (tau chay ~260m en kinh
            # ngoai khung) => anh thu hai de doi chieu vach do tren cao lang
            # __run=false: phai pump frame de mesh tau cap nhat vi tri
            await g.js('GH.traffic.setTime(350-6);'
                       '(async()=>{for(let i=0;i<15;i++){window.__one();'
                       'await new Promise(r=>setTimeout(r,40));}})()')
            await snap(g, 'train-bank2')
            print('bank2 %s' % str(await J(g,
                '({tw:+GH.traffic.trainState().x.toFixed(0)})')), flush=True)
    print('---')
    ok = okA and okB
    print('TRAINBRIDGE %s in %.0fs%s' % ('PASS' if ok else 'FAIL', time.time() - T0,
          '' if ok else ' A=%s B=%s' % (okA, okB)), flush=True)
    ex = [l for l in g.logs if l.startswith('EXC')]
    if ex: print('EXC:', ex[0][:120], flush=True)
    if not ok or ex: sys.exit(1)