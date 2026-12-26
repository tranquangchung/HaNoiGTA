# sidejob_test.py — VIEC code20 A+B: người giao việc + tông gánh hàng rong.
# A: nhận cả 10 việc bằng Q đúng chỗ (Để lúc khác = không start), xong việc 1/2/6,
#    thua một việc, vòng thoại thứ hai khác vòng đầu, thanks có {P} tiền thật.
# B: tông bà bán: đền tiền / giao cam / bỏ chạy (truy nã 1 sao) / trong nhiệm vụ
#    (crash + cam lăn nhưng không thoại không truy nã); dựng lại gánh sau 60 s.
# Kèm: độ lệch draw call khi đứng giữa phố cổ <= 12.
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
    # ---------- A0: mở khóa cả 10 việc (start+hết giờ như oddjobs) + người giao xuất hiện ----------
    r = await J(g, """(()=>{try{const st=window.__st,M=GH.missions,s=GH.player.state,R={loi:[]};
      const T=window.__T.toast;st(30);
      for(const m of M.list()){
        if(M.list().find(q=>q.id===m.id).status==='locked'){R.loi.push('khoa '+m.id);continue}
        if(!M.start(m.id)){R.loi.push('ko nhan '+m.id);continue}st(5);
        for(let q=0;q<16&&M.active;q++){const k=M.markers()[0];if(!k||m.id===10||m.id===5)break;GH.player.teleport(k.x,k.z,0);st(12)}
        if(M.active){M.active.timer=0;for(let q=0;q<30&&M.active;q++)st(20)}
        T.length=0;s.health=100;s.money=Math.max(s.money||0,500000)}
      window.__dlg(null);st(90);
      R.st=GH.sidejobs.debug.stats();
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('A0', r)
    ck('A0 mo khoa 10 viec', not r.get('loi'), r)
    ck('A0 10 nguoi giao xuat hien', r.get('st', {}).get('givers') == 10, r)
    ck('A0 5 ba ban hang', r.get('st', {}).get('vendors') == 5, r)

    # ---------- A1: Q nhận/từ chối từng việc; thoại vòng 1 lưu lại ----------
    r1 = await J(g, """(()=>{try{const st=window.__st,M=GH.missions,R={hint:'',line1:{},loi:[]};
      const ids=[1,2,3,4,5,6,7,9,10,13];
      // hint chỉ hiện khi không paused + không có panel busy — tắt paused (giống game thật)
      // và ẩn panel cũ còn sót, rồi đọc hint người giao việc 1.
      const gp1=GH.sidejobs.giverPos(1);
      GH.player.teleport(gp1.x+2.5,gp1.z+2.5,0);
      window.__unbusy();st(40);
      const h=document.getElementById('nb-hint');
      R.hint=h&&getComputedStyle(h).display!=='none'?h.textContent:'';
      for(const id of ids){
        const gp=GH.sidejobs.giverPos(id);
        if(!gp){R.loi.push('ko co nguoi giao '+id);continue}
        GH.player.teleport(gp.x+2.5,gp.z+2.5,0);st(40);
        PILOT.tap('KeyQ');st(2);
        const u=window.__ui(12);
        if(!u.dlg){R.loi.push('ko mo thoai '+id);continue}
        R.line1[id]=u.dlg.tx;
        const p=window.__dlg(0);
        if(!M.active||M.active.id!==id){R.loi.push('Digit1 ko start '+id+' '+p);continue}
        M.active.timer=0;for(let q=0;q<30&&M.active;q++)st(20);
        if(M.active){for(let q=0;q<24&&M.active;q++){const k=M.markers()[0];if(!k)break;GH.player.teleport(k.x,k.z,0);st(12)}}
        if(M.active){M.active.timer=0;for(let q=0;q<30&&M.active;q++)st(20)}
        if(M.active)R.loi.push('van con active '+id);
        window.__dlg(null);
      }
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('A1', {k: v for k, v in r1.items() if k != 'line1'})
    ck('A1 hint "Q: nói chuyện với Chị Ngà"', 'nói chuyện với Chị Ngà' in str(r1.get('hint')), r1.get('hint'))
    ck('A1 Q nhận được cả 10 việc', not r1.get('loi'), r1)
    ck('A1 10 câu thoại vòng 1', len(r1.get('line1', {})) == 10, r1.get('line1'))

    # ---------- A2: "Để lúc khác" không start việc ----------
    r = await J(g, """(()=>{try{const st=window.__st,M=GH.missions,R={};
      const gp=GH.sidejobs.giverPos(3);
      GH.player.teleport(gp.x+2.5,gp.z+2.5,0);st(5);
      PILOT.tap('KeyQ');st(2);
      R.dlg=!!PILOT.ui().dlg;
      R.pick=window.__dlg(1);
      R.active=!!M.active;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('A2', r)
    ck('A2 Để lúc khác -> không start', r.get('dlg') is True and r.get('active') is False, r)

    # ---------- A3: xong việc 1 (giao 3 cốc) — thoại vòng 2 khác vòng 1, thanks có tiền ----------
    r = await J(g, """(()=>{try{const st=window.__st,M=GH.missions,s=GH.player.state,R={};
      const T=window.__T.toast;T.length=0;
      const gp=GH.sidejobs.giverPos(1);
      GH.player.teleport(gp.x+2.5,gp.z+2.5,0);st(5);
      PILOT.tap('KeyQ');st(2);
      R.line2=window.__ui(12).dlg?window.__ui(12).dlg.tx:'';
      window.__dlg(0);
      R.start=M.active&&M.active.id;
      for(let q=0;q<16&&M.active;q++){const k=M.markers()[0];if(!k)break;GH.player.teleport(k.x,k.z,0);st(12)}
      R.thua=!M.active;
      R.toast=T.slice(0);
      const h=T.map(t=>/hoàn thành! \\+([\\d.]+)/.exec(t)).filter(Boolean).pop();
      R.pay=h?+h[1].replace(/\\./g,''):0;
      const td=window.__lines(24);
      R.thanksDlg=td.length?td.join(' | '):null;
      window.__dlg(null);
      R.recvToast=T.filter(t=>/Còn nóng|chải đầu|Chụp ảnh/.test(t)).length;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('A3', r)
    ck('A3 việc 1 start bằng Q', r.get('start') == 1, r)
    ck('A3 giao đủ 3 điểm -> thắng', r.get('thua') is True and r.get('pay', 0) > 0, r)
    ck('A3 toast người nhận khi giao', r.get('recvToast', 0) >= 2, r)
    ck('A3 thoại cảm ơn có {P} tiền thật', r.get('thanksDlg') and '₫' in str(r.get('thanksDlg')), r.get('thanksDlg'))

    # ---------- A4: vòng thoại thứ 2 khác vòng 1 (việc 1) ----------
    a1 = await J(g, """(()=>{try{const st=window.__st,M=GH.missions,R={};
      const gp=GH.sidejobs.giverPos(1);
      GH.player.teleport(gp.x+2.5,gp.z+2.5,0);st(5);
      PILOT.tap('KeyQ');st(2);
      R.line=window.__ui(12).dlg?window.__ui(12).dlg.tx:'';
      window.__dlg(1);
      R.active=!!M.active;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('A4', a1)
    ck('A4 vòng 2 thoại khác vòng 1', a1.get('line') and a1.get('line') != r1.get('line1', {}).get('1') and a1.get('active') is False, a1)

    # ---------- A5: xong việc 6 (5 suất lẩu) + việc 2 taxi (khách lên xe thật) ----------
    r = await J(g, """(()=>{try{const st=window.__st,M=GH.missions,s=GH.player.state,R={};
      const T=window.__T.toast;
      // việc 6: giao 5 suất
      let gp=GH.sidejobs.giverPos(6);
      GH.player.teleport(gp.x+2.5,gp.z+2.5,0);st(5);
      PILOT.tap('KeyQ');st(2);window.__dlg(0);
      R.s6=M.active&&M.active.id;
      for(let q=0;q<16&&M.active;q++){const k=M.markers()[0];if(!k)break;GH.player.teleport(k.x,k.z,0);st(12)}
      R.s6xong=!M.active;window.__dlg(null);
      // việc 2: taxi — khách phải lên xe thật rồi tới đích (lên xe máy trước)
      T.length=0;
      const sv=GH.startVehicle;
      if(sv&&!GH.player.state.vehicle){
        GH.player.teleport(sv.state.x+1.2,sv.state.z,0);st(10);
        for(let i=0;i<8&&!GH.player.state.vehicle;i++){PILOT.mount();st(60);}
      }
      gp=GH.sidejobs.giverPos(2);
      GH.player.teleport(gp.x+2.5,gp.z+2.5,0);st(5);
      PILOT.tap('KeyQ');st(2);window.__dlg(0);
      R.s2=M.active&&M.active.id;
      for(let q=0;q<8&&M.active&&M.active.data.phase===0;q++){const k=M.markers()[0];if(!k)break;GH.player.teleport(k.x,k.z,0);st(12)}
      R.phase=M.active?M.active.data.phase:-1;
      R.pax=(window.__pax()||[]).filter(p=>!p.gone).length;
      R.khachLenxe=T.some(t=>/Khách đã lên xe/.test(t));
      for(let q=0;q<16&&M.active;q++){const k=M.markers()[0];if(!k)break;GH.player.teleport(k.x,k.z,0);st(12)}
      R.s2xong=!M.active;
      st(300);
      R.paxSang=(window.__pax()||[]).filter(p=>!p.gone).length;
      window.__dlg(null);
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('A5', r)
    ck('A5 việc 6 xong bằng Q + giao 5 điểm', r.get('s6') == 6 and r.get('s6xong') is True, r)
    ck('A5 việc 2: khách lên xe (phase 1 + pax)', r.get('s2') == 2 and r.get('phase') == 1 and r.get('pax', 0) >= 1 and r.get('khachLenxe') is True, r)
    ck('A5 việc 2 xong, khách xuống', r.get('s2xong') is True, r)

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
      for(const s of (R.mini||[])){GH.player.teleport(s.x,s.z,0);st(10);}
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

    # B4: tông TRONG nhiệm vụ -> crash + cam nhưng không thoại, không truy nã
    r = await J(g, """(()=>{try{const st=window.__st,M=GH.missions,R={};
      const T=window.__T.toast;T.length=0;
      const vs=GH.player.state.vehicle.state;
      const h0=window.__T.heat;
      M.start(3);st(5);
      const v=GH.sidejobs.debug.vpos()[3];
      GH.player.teleport(v.b[0].x,v.b[0].z,0);st(5);
      vs.vx=0;vs.vz=8;st(2);
      R.cam=GH.sidejobs.debug.stats().oranges;
      vs.vx=0;vs.vz=0;st(200);
      R.dlg=!!PILOT.ui().dlg;
      R.st=GH.sidejobs.debug.vpos()[3].st;
      R.heat=window.__T.heat-h0;
      if(M.active){M.active.timer=0;for(let q=0;q<30&&M.active;q++)st(20)}
      window.__dlg(null);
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

    print('== sidejob: %s (%d ok, %d fail)' % ('PASS' if N_NOK[0] == 0 else 'FAIL', N_OK[0], N_NOK[0]))