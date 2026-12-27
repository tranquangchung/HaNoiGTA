# sidejob_test.py — VIEC code43 B (sửa theo luật mới): phần A (10 việc vặt +
# người giao) ĐÃ BỎ — chỉ còn kiểm tra việc GIỮ: tông bà bán hàng rong (đền tiền
# / giao cam / bỏ chạy truy nã / trong nhiệm vụ không thoại) + dựng lại gánh.
# Kèm: 10 việc vặt thật sự không còn trong catalogue; draw call phố cổ <= 12.
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = ("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};"
       "window.__T={toast:[],heat:0};"
       "(()=>{const T=window.__T,o=GH.hud.toast;GH.hud.toast=function(v){T.toast.push(String(v));return o.apply(this,arguments)};"
       "if(GH.police&&GH.police.addHeat){const oa=GH.police.addHeat;GH.police.addHeat=function(){T.heat++;return oa.apply(this,arguments)}};"
       "window.__st=(n)=>{for(let i=0;i<n;i++)__step(1/60)};"
       "window.__ui=(n)=>{let u=PILOT.ui();"
       "for(let i=0;i<(n||12)&&(!u.dlg||!u.dlg.tx);i++){PILOT.frames(.4);__step(1/60);u=PILOT.ui();}return u;};"
       "window.__dlg=(pick)=>{for(let i=0;i<40;i++){const u=window.__ui(6);if(!u.dlg)break;"
       "if(u.dlg.ch&&u.dlg.ch.length){if(pick==null)return 'CHOI:'+u.dlg.ch.join('|');PILOT.tap('Digit'+(pick+1));}"
       "else{PILOT.tap('Enter');PILOT.frames(.4);}}return PILOT.ui().dlg?'STUCK':'closed'};"
       "window.__lines=(n)=>{const out=[];for(let i=0;i<(n||24);i++){const u=window.__ui(6);if(!u.dlg)break;"
       "const t=(u.dlg.tx||'').trim();if(t&&out[out.length-1]!==t)out.push(t);"
       "if(u.dlg.ch&&u.dlg.ch.length)break;PILOT.tap('Enter');PILOT.frames(.3);}return out};"
       "window.__unbusy=()=>{GH.state.paused=false;"
       "for(const b of ['st-intro','st-card','st-dlg','st-prompt','st-cue']){const n=document.getElementById(b);if(n)n.style.display='none'}};"
       # story placePending: lần update idle đầu tiên sẽ kéo người chơi về giver cốt
       # truyện — tiêu thụ trước để các teleport của test không bị giật ngược.
       "window.__place=()=>{for(let i=0;i<80;i++){const inf=GH.story.debug.info();"
       "if(inf.phase==='idle'&&!inf.placePending)return 'ok';"
       "PILOT.tap('Enter');PILOT.frames(.4);__step(1/60);}return 'TOOLONG'};})()")
N_OK = [0]
N_NOK = [0]
def ck(name, cond, extra=''):
    if cond: N_OK[0] += 1
    else: N_NOK[0] += 1
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(extra)[:300]))
async def J(g, code):
    r = await g.js(code)
    try: return json.loads(r)
    except Exception: return {'LOI': str(r)[:300]}

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    rp = await g.js("window.__place()")
    print('PRE place:', rp)
    # ---------- A0 (mới): catalogue việc vặt đã trống, không lỗi ----------
    r = await J(g, """(()=>{try{const st=window.__st,M=GH.missions,R={};
      st(30);
      R.viec=M.list().length;R.nhan=M.start(5);R.select=M.select(1);R.cot=M.markers().length;
      R.chap=(M.chapters()||[]).length;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('A0', r)
    ck('A0 catalogue trống, start/select id cũ = false, không beacon',
       r.get('viec') == 0 and r.get('nhan') is False and r.get('select') is False and r.get('cot') == 0, r)

    # ---------- B:Mount xe + tông bà Sáu ----------
    r = await J(g, """(()=>{try{const st=window.__st,R={};
      const v=GH.startVehicle;
      if(v&&!GH.player.state.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);st(10);}
      for(let i=0;i<8&&!(!GH.player.state.onFoot&&GH.player.state.vehicle);i++){PILOT.mount();st(60);}
      R.mount=!!(!GH.player.state.onFoot&&GH.player.state.vehicle);
      GH.player.state.money=500000;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('B0', r)
    ck('B0 lên xe máy', r.get('mount') is True, r)

    # B1: tông -> cam lăn + thoại đền/giao; chọn ĐỀN
    r = await J(g, """(()=>{try{const st=window.__st,R={};
      const T=window.__T.toast;T.length=0;
      const vs=GH.player.state.vehicle.state;
      const v=GH.sidejobs.debug.vpos()[0];
      GH.player.teleport(v.b[0].x,v.b[0].z,0);st(5);
      vs.vx=0;vs.vz=8;st(2);          // speed được physics tính lại từ vx/vz
      R.st=GH.sidejobs.debug.vpos()[0].st;
      R.cam=GH.sidejobs.debug.stats().oranges;
      R.crashToast=T.some(t=>/gánh hàng của bà|Cam của tôi|gánh của bà/.test(t));
      R.speedSau=+Math.abs(vs.speed).toFixed(2);
      vs.vx=0;vs.vz=0;st(200);
      R.dlg=PILOT.ui().dlg;
      R.pick=window.__dlg(0);   // Đền 30.000₫
      R.money=GH.player.state.money;
      R.st2=GH.sidejobs.debug.vpos()[0].st;
      window.__dlg(null);       // đóng thoại bà đã nhận tiền
      R.vanDong=!!PILOT.ui().dlg;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('B1', r)
    ck('B1 tông -> gánh nghiêng + cam lăn', r.get('st') == 'crashed' and r.get('cam', 0) >= 12, r)
    ck('B1 có toast crash', r.get('crashToast') is True, r)
    ck('B1 xe chỉ chậm lại', 0 <= r.get('speedSau', 9) <= 5, r)
    ck('B1 chọn Đền: trừ 30.000₫, hết việc', r.get('money') == 470000 and r.get('st2') == 'done', r)

    # B2: tông lần 2 (bà khác) -> chọn GIAO CAM, giao 3 túi
    r = await J(g, """(()=>{try{const st=window.__st,R={};
      const T=window.__T.toast;T.length=0;
      const vs=GH.player.state.vehicle.state;
      const v=GH.sidejobs.debug.vpos()[1];
      GH.player.teleport(v.b[0].x,v.b[0].z,0);st(5);
      vs.vx=0;vs.vz=8;st(2);
      vs.vx=0;vs.vz=0;st(200);
      R.pick=window.__dlg(1);   // Giao cam đền bà
      R.mini=GH.sidejobs.debug.miniPos();
      st(20);PILOT.frames(.3);
      R.dest=GH.story.debug.info().dest;R.panel=(document.getElementById('st-panel')||{}).innerText||'';
      R.far=(R.mini||[]).map(s=>+GH.city.offRoad(s.x,s.z).toFixed(1));R.way=[];
      for(let k=0;k<3;k++){const d=GH.story.debug.info().dest;if(!d)break;R.way.push(d.way);GH.player.teleport(d.x,d.z,0);st(20);}
      st(30);
      R.money=GH.player.state.money;
      const td=window.__lines(24);
      R.thanks=td.length?td.join(' | '):null;
      window.__dlg(null);
      R.st=GH.sidejobs.debug.vpos()[1].st;
      R.miniSach=GH.sidejobs.debug.miniPos()===null;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('B2', r)
    ck('B2 chọn Giao cam -> 3 điểm', isinstance(r.get('mini'), list) and len(r.get('mini')) == 3, r)
    ck('B2 có mũi tên + đường vẽ tới khách', bool(r.get('dest')) and r['dest'].get('label')=='Khách nhận cam' and len(r.get('way') or [])==3, r)
    ck('B2 khung mục tiêu ghi túi + giây còn lại', 'Túi 1/3' in r.get('panel','') and 'giây' in r.get('panel',''), r.get('panel'))
    ck('B2 khách đứng sát đường', all(0.8<=x<=4.1 for x in r.get('far') or [9]), r.get('far'))
    ck('B2 giao đủ -> +30.000₫ + cảm ơn', r.get('money') == 500000 and r.get('thanks') and '₫' in str(r.get('thanks')), r)
    ck('B2 xong nhiệm vụ cam', r.get('st') == 'done' and r.get('miniSach') is True, r)

    # B3: tông rồi BỎ CHẠY > 60 m -> truy nã 1 sao + toast đúng câu
    r = await J(g, """(()=>{try{const st=window.__st,R={};
      const T=window.__T.toast;T.length=0;
      const vs=GH.player.state.vehicle.state;
      const h0=window.__T.heat;
      const v=GH.sidejobs.debug.vpos()[2];
      GH.player.teleport(v.b[0].x,v.b[0].z,0);st(5);
      vs.vx=0;vs.vz=8;st(12);      // tông xong, chưa tới 2 s -> chưa mở thoại
      GH.player.teleport(v.x+300,v.z,0);st(20);   // bỏ chạy > 60 m
      R.st=GH.sidejobs.debug.vpos()[2].st;
      R.heat=window.__T.heat-h0;
      R.toast=T.find(t=>/bị truy nã 1 sao/.test(t))||null;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('B3', r)
    ck('B3 bỏ chạy -> fled + +1 sao', r.get('st') == 'fled' and r.get('heat') == 1, r)
    ck('B3 toast truy nã đúng câu', r.get('toast') == 'Tông đổ gánh hàng rồi bỏ chạy, bị truy nã 1 sao!', r.get('toast'))

    # B4: tông TRONG nhiệm vụ cốt truyện -> crash + cam nhưng không thoại, không truy nã
    # (VIEC code43 B: việc vặt đã bỏ — busy giờ lấy từ story mission ch1m1)
    r = await J(g, """(()=>{try{const st=window.__st,S=GH.story,R={};
      const T=window.__T.toast;T.length=0;
      const vs=GH.player.state.vehicle.state;
      const h0=window.__T.heat;
      R.start=S.debug.start('ch1m1');st(5);
      R.busy=S.isActive();
      const v=GH.sidejobs.debug.vpos()[3];
      GH.player.teleport(v.b[0].x,v.b[0].z,0);st(5);
      vs.vx=0;vs.vz=8;st(2);
      R.cam=GH.sidejobs.debug.stats().oranges;
      vs.vx=0;vs.vz=0;st(200);
      R.dlg=!!PILOT.ui().dlg;
      R.st=GH.sidejobs.debug.vpos()[3].st;
      R.heat=window.__T.heat-h0;
      S.debug.fail('ch1m1');st(5);
      window.__dlg(null);
      R.place=window.__place();
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('B4', r)
    ck('B4 trong nhiệm vụ: cam vẫn lăn', r.get('cam', 0) >= 12, r)
    ck('B4 trong nhiệm vụ: không thoại không truy nã', r.get('dlg') is False and r.get('heat') == 0 and r.get('st') == 'silent', r)

    # B5: xa 50 m qua 60 s -> gánh dựng lại
    r = await J(g, """(()=>{try{const st=window.__st,R={};
      const v0=GH.sidejobs.debug.vpos()[0];
      GH.player.teleport(v0.x+200,v0.z,0);st(60);
      const d0=Math.hypot(v0.x-GH.player.state.x,v0.z-GH.player.state.z);
      st(60*65);
      const v=GH.sidejobs.debug.vpos()[0];
      R.d0=Math.round(d0);R.st=v.st;R.tip=+v.tip.toFixed(2);
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('B5', r)
    ck('B5 sau 60 s ngoài tầm mắt: gánh dựng lại', r.get('st') == 'ok' and r.get('tip') == 0 and r.get('d0', 0) > 50, r)

    # ---------- draw call khi đứng giữa phố cổ ----------
    r = await J(g, """(()=>{try{const st=window.__st,R={};
      const oq=GH.city.pois.oqCenter;
      GH.player.teleport(oq.x,oq.z,0);st(60);
      const C=GH.renderer,cam=GH.camera,sc=GH.scene;
      const one=()=>{C.info.reset();C.render(sc,cam);return C.info.render.calls};
      GH.sidejobs.debug.setVisible(true);one();
      const on=one();
      GH.sidejobs.debug.setVisible(false);one();
      const off=one();
      GH.sidejobs.debug.setVisible(true);
      const onF=one();
      R.on=on;R.off=off;R.delta=onF-off;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('DC', r)
    ck('DC thêm <= 12 draw call ở phố cổ', 0 < r.get('delta', 99) <= 12, r)

    print('== sidejob: %d PASS / %d FAIL' % (N_OK[0], N_NOK[0]))