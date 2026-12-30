# VIEC code161: test riêng nhiệm vụ 'Phanh mới, ăn lắm' (ch7m34 / tro_matphanh.js).
# Kịch bản: thắng (tông obs thật -> speed 0), thua (chạm người -> hết tim), chơi lại,
# bỏ giữa chừng bằng Esc + nút 'Bỏ nhiệm vụ đang làm', ngất giữa game (xương xe),
# tải lại trang — mỗi lần phải khôi phục phím + camera. Kèm đo draw call trong
# nhiệm vụ so với sau khi dọn (ngân sách <=25 call thêm, báo cáo số thật).
# One continuous play S1..S5 + các khung VIEC vòng 2: mp_2_brake (phanh rơi),
# mp_obs_ahead (đồ mềm trước mặt), mp_foam_hit / mp_line_hit (giây tông),
# mp_fullstop (dừng hẳn), mp_hero (Thợ Cường cầm phanh). MP900=1 chỉsnap 900x560.
# Chạy: OUT=../anh SIZE=1280,800 GFX=high timeout 90 python3 -u tools/studio/play.py tools/studio/matphanh_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(sec){const n=Math.round(sec*60);for(let i=0;i<n;i++)__step(1/60)},
    st(){const c=window.__cur();return c?c.st:null},
    info(){return GH.story.debug.info()},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    at(s){const st=this.st(),n=st.pn;let i=0;while(i<n-1&&st.cum[i+1]<s)i++;
      const t=(s-st.cum[i])/st.segLen[i],j=(i+1)%n;
      const x=st.px_[i]+(st.px_[j]-st.px_[i])*t,z=st.pz_[i]+(st.pz_[j]-st.pz_[i])*t;
      return {x,z,h:Math.atan2(st.px_[j]-st.px_[i],st.pz_[j]-st.pz_[i])}},
    tpXZ(x,z,h){const P=GH.player,v=P.state.vehicle;let gy=0;try{gy=GH.city.groundY(x,z)||0}catch(e){}
      if(v){const vs=v.state;vs.x=x;vs.z=z;vs.speed=0;vs.vx=0;vs.vz=0;if(h!=null)vs.heading=h;
        if(v.group)v.group.position.set(x,gy,z)}
      P.state.x=x;P.state.z=z;if(!v)P.teleport(x,z,h||0);
      for(let i=0;i<3;i++)__step(1/60)},
    tp(s,lat){const p=this.at(s),lx=Math.cos(p.h),lz=-Math.sin(p.h);
      this.tpXZ(p.x+lx*(lat||0),p.z+lz*(lat||0),p.h);return 1},
    mount(){const v=GH.startVehicle,P=GH.player;if(P.state.vehicle&&!P.state.onFoot)return 1;
      P.teleport(v.state.x+1.2,v.state.z,0);this.steps(.2);
      for(let k=0;k<6;k++){PILOT.tapE();this.steps(.4);if(P.state.vehicle&&!P.state.onFoot)return 1}
      return 0},
    uiTickPick(i){let n=0;   // chọn bằng cách CLICK thẳng vào phần tử lựa chọn (đường Digit của uiTick không tin cậy)
      while(n++<60){const u=PILOT.ui();
        if(u.phay){PILOT.frames(.5);if(GH.phay&&GH.phay.update)GH.phay.update(.5);PILOT.tap('Enter');continue}
        if(u.dlg){
          if(u.dlg.ch&&u.dlg.ch.length){const o=document.querySelectorAll('#st-d-ch .st-opt');
            (o[i]||o[0]).click();PILOT.frames(.3);continue}
          PILOT.frames(.3);PILOT.tap('Enter');continue}
        const ph=this.info().phase;
        if(ph==='talk'||ph==='post'||ph==='card'){PILOT.frames(.3);continue}
        return ph}
      return this.info().phase},
    closeAll(){return this.uiTickPick(0)},
    pushAway(){const st=this.st();st.npcs.forEach(n=>{n.s=st.s+300});st.peds.forEach(p=>{p.s=st.s+300})},
    clearAhead(){const st=this.st();st.obs.forEach(o=>{if(!o.hit&&o.s>st.s-5&&o.s<st.s+45)o.hit=1})},
    keysOK(){const P=GH.player,s=P.state;
      // xuống xe bằng detachVehicle của game — ép tay (s.vehicle=null) để lại occupied=true
      // trên xe, lần lên xe sau đó bằng phím E không được (kẹt phase 'ride' khi chơi lại)
      if(s.vehicle&&!s.onFoot){try{P.detachVehicle()}catch(e){s.vehicle=null;s.onFoot=true}}
      for(let i=0;i<5;i++)__step(1/60);
      const x0=s.x,z0=s.z;PILOT.hold('ArrowUp',1);for(let i=0;i<45;i++)__step(1/60);PILOT.hold('ArrowUp',0);
      let d=Math.hypot(s.x-x0,s.z-z0);
      if(d<=0.4){const x1=s.x,z1=s.z;PILOT.hold('ArrowDown',1);for(let i=0;i<45;i++)__step(1/60);PILOT.hold('ArrowDown',0);d=Math.hypot(s.x-x1,s.z-z1)}   // trước mặt là gốc cây thì đi lùi
     
      return {d:+d.toFixed(2),ok:d>0.4,paused:!!GH.state.paused}},
    camOK(){const c=GH.camera,pc=GH.player.camera,s=GH.player.state;
      const fin=!!c&&isFinite(c.position.x)&&isFinite(c.position.y)&&isFinite(c.position.z)&&isFinite(pc.yaw);
      for(let i=0;i<120;i++)__step(1/60);
      // máy quay chỉ nhích trong frame() — __step là vật lý thuần; __render()
      // cho catch-up LOI #29 snap camera về sau lưng người chơi khi gap > 30 m
      for(let i=0;i<3;i++)__render();
      const d=Math.hypot(c.position.x-s.x,c.position.z-s.z);
      return {fin:fin,follow:+d.toFixed(1),ok:fin&&d<120&&!pc.fpv}},
    calls(){__render();__render();return GH.renderer.info.render.calls},
    pauseVis(){const m=document.querySelector('#sh-pausemenu');
      return m?getComputedStyle(m).display:'none'},
    quitNow(){const b=[...document.querySelectorAll('#sh-pausemenu button')]
      .find(x=>/bỏ nhiệm vụ/i.test(x.textContent));if(!b)return 0;b.click();return 1},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def js(g, expr):
    v = await g.js(expr)
    if isinstance(v, str):
        try: return json.loads(v)
        except ValueError: return v   # plain string / JSERR from the page
    return v

async def msnap(g, name):
    # chụp lại nếu khung giữa ảnh đen thui (swiftshader chỉ present một phần tile)
    from PIL import Image
    import statistics
    for k in range(4):
        await g.js('window.__render()')
        await asyncio.sleep(0.25)
        await g.shot(name)
        im = Image.open(os.environ.get('OUT', '.') + '/' + name + '.jpg').convert('L')
        w, h = im.size
        sd = statistics.pstdev(im.crop((int(w * .36), int(h * .48), int(w * .66), int(h * .85)))
                               .resize((38, 24)).getdata())
        if sd >= 2:
            return
        print('msnap: %s đen/thui pstdev=%.1f — chụp lại (%d)' % (name, sd, k + 1), flush=True)

async def boot_mission(g, pick):
    """start ch7m34, pick pack `pick` (0 nhanh / 1 chac / 2 dep), mount, tp to brake fall."""
    r = await js(g, "(()=>{GH.player.state.money=500000;window.__toasts.length=0;"
                    "const ok=GH.story.debug.start('ch7m34');return {ok,ph:GH.story.debug.info().phase}})()")
    ck('start ch7m34 -> thoại chọn gói', r['ok'] and r['ph'] == 'talk', r)
    await g.js("for(let i=0;i<20;i++){const u=PILOT.ui();if(u.dlg&&u.dlg.ch&&u.dlg.ch.length)break;PILOT.tap('Enter');PILOT.frames(.3)}")
    ch = await js(g, "PILOT.ui().dlg?PILOT.ui().dlg.ch:null")
    ck('đúng 3 lựa chọn gói phanh', ch is not None and len(ch) == 3, ch)
    ph = await js(g, "window.__T.uiTickPick(%d)" % pick)
    st = await js(g, "(()=>{const s=window.__T.st();return s?{ph:s.phase,h:s.hearts}:null})()")
    ck('chọn gói -> phase ride, xe chưa chạy', ph == 'active' and st and st['ph'] == 'ride', (ph, st))
    m = await js(g, "window.__T.mount()")
    ck('lên xe được', m == 1, m)
    await js(g, "window.__T.tp(61,0);window.__T.steps(.2);1")
    a = await js(g, "(()=>{const s=window.__T.st();return {ph:s.phase,brk:!!s.brk,spd:+s.spd.toFixed(2)}})()")
    ck('qua 60 m -> mất phanh, phase auto', a['ph'] == 'auto' and a['brk'] and a['spd'] > 1, a)
    ts = await js(g, "window.__T.toasts()")
    ck('toast "Mất phanh rồi!"', any('Mất phanh rồi' in t for t in ts), ts)
    return a

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("(()=>{const p=GH.phay;if(!p||!p.post)return 'no-phay';const o=p.post;p.post=function(r){window.__phLast=r;return o.call(p,r)};return 1})()")
    await g.js("PILOT.frames(2)")
    if os.environ.get('MP900'):   # only the 900x560 frame for tong.jpg
        await boot_mission(g, 2)
        await js(g, "window.__T.pushAway();window.__T.steps(.8);1")
        await msnap(g, 'mp_900')
        return
    # ---------------- S1..S5: ONE continuous play (6 frames tong.jpg) ----------
    r = await js(g, "(()=>{GH.player.state.money=500000;window.__toasts.length=0;"
                    "const ok=GH.story.debug.start('ch7m34');return {ok,ph:GH.story.debug.info().phase}})()")
    ck('start ch7m34 -> thoại chọn gói', r['ok'] and r['ph'] == 'talk', r)
    await g.js("for(let i=0;i<20;i++){const u=PILOT.ui();if(u.dlg&&u.dlg.ch&&u.dlg.ch.length)break;PILOT.tap('Enter');PILOT.frames(.3)}")
    ch = await js(g, "PILOT.ui().dlg?PILOT.ui().dlg.ch:null")
    ck('đúng 3 lựa chọn gói phanh (giữ 3 lựa cũ)', ch is not None and len(ch) == 3, ch)
    await msnap(g, 'mp_1_choose')
    ph = await js(g, "window.__T.uiTickPick(1)")   # gói 'chắc': 4 tim, notch 12.5/3
    st = await js(g, "(()=>{const s=window.__T.st();return s?{ph:s.phase,h:s.hearts}:null})()")
    ck('chọn gói chắc -> ride, 4 tim', ph == 'active' and st and st['ph'] == 'ride' and st['h'] == 4, (ph, st))
    m = await js(g, "window.__T.mount()")
    ck('lên xe được', m == 1, m)
    await js(g, "window.__T.tp(61,0);window.__T.steps(.2);1")
    a = await js(g, "(()=>{const s=window.__T.st();return {ph:s.phase,brk:!!s.brk,spd:+s.spd.toFixed(2)}})()")
    ck('qua 60 m -> mất phanh, phase auto', a['ph'] == 'auto' and a['brk'] and a['spd'] > 1, a)
    ts = await js(g, "window.__T.toasts()")
    ck('toast "Mất phanh rồi!"', any('Mất phanh rồi' in t for t in ts), ts)
    # Đóng băng sim để máy quay đang liếc theo phanh không kịp quay về sau — chụp đúng lúc đĩa phanh rơi
    await js(g, "window.__T.steps(.35);GH.state.paused=1;1")
    await msnap(g, 'mp_2_brake')
    await js(g, "GH.state.paused=0;1")
    hud = await js(g, "(()=>{const p=document.getElementById('st-p-prog'),b=document.getElementById('st-p-bar');"
                      "return {prog:p?p.textContent:'',bar:!!b}})()")
    ck('HUD: tim + dieu kien thang', '♥' in hud['prog'] and 'về 0 là thắng' in hud['prog'] and hud['bar'], hud)
    # ---- S2: máy quay về sau lưng xe, thoại Minh mở giữa chừng -> đóng lại ----
    ph = await js(g, "window.__T.steps(1.6);window.__T.uiTickPick(0)")
    ck('thoại Minh giữa chừng (hộp thường có tên) -> đóng, chạy tiếp auto', ph == 'active', ph)
    r = await js(g, "(()=>{const st=window.__T.st();"
                    "const ah=st.obs.filter(x=>!x.hit&&x.s>st.s+5).sort((a,b)=>a.s-b.s);"
                    "if(ah[0])window.__T.tp(ah[0].s-16,0);window.__T.steps(.3);"
                    "const ahead=st.obs.filter(x=>!x.hit&&x.s>st.s&&x.s<st.s+60).length;"
                    "return {n:ahead}})()")
    ck('cửa sổ 60 m trước mặt luôn có >= 2 vật mềm', r['n'] >= 2, r)
    await js(g, "window.__T.steps(1.0);1")   # để máy quay bám sau lưng xe trước khi chụp
    await msnap(g, 'mp_obs_ahead')   # khung: đồ mềm hiện diện trước mặt
    # ---- S3: tông thúng xốp — chậm 1 nhịp, đồ dính lên xe ----
    r = await js(g, "(()=>{const st=window.__T.st();window.__T.pushAway();window.__T.steps(2);"
                    "const ah=st.obs.filter(x=>!x.hit&&x.s>st.s+2).sort((a,b)=>a.s-b.s);"
                    "const o=ah.find(x=>x.kind==='foam')||ah[0];"
                    "const h0=st.hits,s0=st.slotUse.filter(v=>v!==-1).length,b=st.spd;"
                    "window.__T.tpXZ(o.x,o.z);let n=0;"
                    "while(st.hits===h0&&n++<90)window.__T.steps(1/60);"
                    "window.__T.steps(.15);"
                    "return {hits:st.hits-h0,kind:o&&o.kind,spd:+st.spd.toFixed(2),b:+b.toFixed(2),"
                    "slot:st.slotUse.filter(v=>v!==-1).length-s0,notch:+st.pack.notch.toFixed(3)}})()")
    ck('tông thúng/rơm: +1 hit, chậm đúng 1 notch, +1 slot đồ dính',
       r['hits'] == 1 and abs(r['spd'] - max(0, r['b'] - r['notch'])) < 0.2 and r['slot'] == 1, r)
    await msnap(g, 'mp_foam_hit')    # khung: giây tông thúng xốp (mảnh văng + tum)
    ts = await js(g, "window.__T.toasts()")
    ck('toast đồ mềm lần đầu', any(t[:4] in ('Bốp!', 'Bụp!', 'Phần!', 'Rầm!') for t in ts), ts)
    await js(g, "window.__T.steps(1);1")
    await msnap(g, 'mp_3_auto')
    # ---- S3b: tông giàn phơi áo — áo + ga dính lên NGƯỜI Minh ----
    r = await js(g, "(()=>{const st=window.__T.st();window.__T.pushAway();"
                    "const o=st.obs.filter(x=>!x.hit&&x.kind==='line').sort((a,b)=>a.s-b.s)[0];"
                    "if(!o)return {none:1};"
                    "const h0=st.hits;window.__T.tpXZ(o.x,o.z);let n=0;"
                    "while(st.hits===h0&&n++<90)window.__T.steps(1/60);"
                    "window.__T.steps(.2);"
                    "return {hit:st.hits-h0,rider:st.slotUse.slice(8).filter(v=>v!==-1).length}})()")
    ck('tông giàn phơi: +1 hit, áo/ga dính lên người lái (slot 8-11)',
       r.get('hit') == 1 and r.get('rider', 0) >= 1, r)
    await msnap(g, 'mp_line_hit')    # khung: giây tông giàn phơi
    # ---- S4: giữa game — tấm ga giường ----
    r = await js(g, "(()=>{const st=window.__T.st();"
                    "const ah=st.obs.filter(x=>!x.hit&&x.s>st.s+2).sort((a,b)=>a.s-b.s);"
                    "const h0=st.hits;st.spd=5.0;"
                    "if(ah[0])window.__T.tpXZ(ah[0].x,ah[0].z);"
                    "let n=0;while(st.hits===h0&&n++<90)window.__T.steps(1/60);"
                    "window.__T.steps(.3);"
                    "const armed=st.sheetArmed;window.__T.clearAhead();window.__T.pushAway();window.__T.steps(1.5);"
                    "return {armed,ph:st.phase,el:!!document.getElementById('troSheet')}})()")
    ck('nửa bar + đường vắng -> tấm ga giường mắc màn (4 s)',
       r['armed'] == 1 and r['ph'] == 'sheet' and r['el'], r)
    await msnap(g, 'mp_4_sheet')
    ts = await js(g, "window.__T.toasts()")
    ck('toast "Giật bằng SPACE!"', any('Giật bằng SPACE' in t for t in ts), ts)
    r = await js(g, "(()=>{for(let i=0;i<5;i++)PILOT.tap('Space');"
                    "window.__T.steps(1.5);const st=window.__T.st();"
                    "return {ph:st.phase,done:st.sheetDone,dense:st.dense,hits:st.sheetHits,"
                    "el:!!document.getElementById('troSheet')}})()")
    ck('giật 5 lần SPACE -> sạch, đoạn sau dày (dense)',
       r['ph'] == 'auto' and r['done'] == 1 and r['dense'] == 1 and r['hits'] >= 5 and not r['el'], r)
    ts = await js(g, "window.__T.toasts()")
    ck('toast "Giật được tấm ga giường rồi!"', any('Giật được tấm ga giường' in t for t in ts), ts)
    # ---- S5: thắng — tốc độ về 0, Thợ Cường cầm phanh chạy lại ----
    # succeed() đặt cur=null ngay nên phải giữ tham chiếu st + mesh hero TRƯỚC khi nó chạy
    r = await js(g, "(()=>{const st=window.__T.st();window.__T.pushAway();window.__T.steps(2);"
                    "const ah=st.obs.filter(x=>!x.hit&&x.s>st.s+2).sort((a,b)=>a.s-b.s);"
                    "st.spd=st.pack.notch;"
                    "if(ah[0])window.__T.tpXZ(ah[0].x,ah[0].z);"
                    "let n=0;while(st.phase==='auto'&&n++<200)window.__T.steps(1/60);"
                    "return {ph:st.phase,spd:+st.spd.toFixed(2),ht:+(st.heroT||0).toFixed(2)}})()")
    ck('notch cuối -> speed 0 -> phase stop', r['ph'] == 'stop' and r['spd'] == 0, r)
    await msnap(g, 'mp_fullstop')    # khung: dừng hẳn giữa đường
    await js(g, "window.__T.steps(.9);1")
    await msnap(g, 'mp_hero')        # khung: Thợ Cường cầm phanh chạy lại
    r = await js(g, "(()=>{try{const st=window.__T.st();window.__stRef=st;const hero=st&&st.hero;window.__heroRef=hero;"
                    "window.__T.steps(1.5);"
                    "return {ph:st?st.phase:null,hero:!!(hero&&hero.parent),keep:st?st._keepHero:0,"
                    "sph:GH.story.debug.info().phase,t:st?+st.t.toFixed(1):null}}"
                    "catch(e){return {err:String(e&&e.message||e)}}})()")
    # succeed -> cleanupMission -> end() đặt lại st.phase='idle'; mesh hero vẫn còn
    # (_keepHero=1) nên chỉ kiểm tra hero + phase story, không kiểm tra 'won'
    ck('dừng hẳn -> Thợ Cường (hero) chạy lại -> succeed',
       isinstance(r, dict) and r.get('hero') and r.get('sph') in ('post', 'talk', 'idle'), r)
    print('INFO st.t sau thắng (chỉ nhích bằng __step, không phải thời lượng thật — '
          'đo thật ở matphanh_runs): %s' % (r.get('t') if isinstance(r, dict) else r), flush=True)
    await msnap(g, 'mp_5_win')
    # thẻ Facebook (Phây) rồi thoại thắng — đóng hết bằng uiTickPick (click lựa chọn, Enter dòng thoại)
    ph = await js(g, "window.__T.closeAll()")
    ck('thẻ Phây + thoại thắng đóng hết -> idle', ph == 'idle', ph)
    lt = await js(g, "GH.story.debug.info().lastTalk||''")
    ck('thoại thắng: "Anh bảo phanh ăn lắm cơ mà?"', 'ăn lắm cơ mà' in json.dumps(lt, ensure_ascii=False), lt)
    pic = await js(g, "(()=>{const r=window.__phLast;"
                      "return {has:!!(r&&typeof r.photo==='string'&&r.photo.slice(0,10)==='data:image'),"
                      "len:r&&r.photo?r.photo.length:0,head:r&&r.photo?String(r.photo).slice(0,16):null}})()")
    ck('task5: succeed gửi ảnh Minh dính quần áo cho thẻ Facebook', pic['has'] and pic['len'] > 5000, pic)
    k = await js(g, "window.__T.keysOK()")
    ck('sau khi thắng: phím mũi tên hoạt động, không pause', k['ok'] and not k['paused'], k)
    c = await js(g, "window.__T.camOK()")
    ck('sau khi thắng: camera bình thường', c['ok'], c)
    # ---- S6: chơi lại + bỏ giữa chừng bằng Esc ----
    await js(g, "GH.story.debug.start('ch7m34');1")
    r = await js(g, "(()=>{const m=window.__T.mount();"
                    "window.__T.uiTickPick(0);window.__T.tp(61,0);window.__T.steps(.2);"
                    "const s=window.__T.st(),P=GH.player.state;"
                    "return {m,ph:s.phase,h:s.hearts,spd:+s.spd.toFixed(2),s:+s.s.toFixed(1),"
                    "pveh:!!P.vehicle,onFoot:!!P.onFoot}})()")
    print('INFO S6 chơi lại: %s' % r, flush=True)
    ck('chơi lại được: gói nhanh 3 tim, tốc độ đầu 11.5',
       r['m'] == 1 and r['ph'] == 'auto' and r['h'] == 3 and abs(r['spd'] - 11.5) < 0.5, r)
    calls_auto = await js(g, "window.__T.calls()")
    await js(g, "PILOT.tap('Escape');1")
    pv = await js(g, "(()=>({paused:!!GH.state.paused,vis:window.__T.pauseVis()}))()")
    ck('Esc giữa nhiệm vụ -> menu TẠM DỪNG', pv['paused'] and pv['vis'] != 'none', pv)
    await msnap(g, 'mp_6_pause')
    q = await js(g, "window.__T.quitNow()")
    ck('có nút "Bỏ nhiệm vụ đang làm"', q == 1, q)
    ph = await js(g, "window.__T.closeAll()")
    lt = await js(g, "GH.story.debug.info().lastTalk||''")
    ck('bỏ nhiệm vụ -> thoại "Bỏ nhiệm vụ giữa chừng rồi..." -> idle',
       ph == 'idle' and 'Bỏ nhiệm vụ giữa chừng' in json.dumps(lt, ensure_ascii=False), (ph, lt))
    k = await js(g, "window.__T.keysOK()")
    ck('sau khi bỏ: phím + không pause', k['ok'] and not k['paused'], k)
    c = await js(g, "window.__T.camOK()")
    ck('sau khi bỏ: camera bình thường', c['ok'], c)
    calls_after = await js(g, "window.__T.calls()")
    delta = calls_auto - calls_after
    print('INFO draw calls: auto=%d after=%d delta=%d (ngân sách <=25)' % (calls_auto, calls_after, delta), flush=True)
    ck('draw call thêm trong nhiệm vụ < 400 (không phình)', delta < 400, delta)
    # ---- S7: thua — hết tim vì chạm người ----
    await js(g, "GH.story.debug.start('ch7m34');1")
    await js(g, "window.__T.uiTickPick(1);window.__T.mount();window.__T.tp(61,0);window.__T.steps(.2);1")
    await js(g, "window.__T.steps(1.6);window.__T.uiTickPick(0);1")   # qua glance + đóng thoại Minh
    # chạm người: sau khi va, cả chuỗi lost -> fail -> end() chạy hết trong vài tick
    # của tpXZ nên st.phase có thể đã về 'idle' — xét h==0 + story đang mở thoại fail
    r = await js(g, "(()=>{const st=window.__T.st();"
                    "let g2=0;while((PILOT.ui().dlg||GH.state.paused)&&g2++<10)window.__T.uiTickPick(0);"
                    "st.hearts=1;window.__T.pushAway();window.__T.steps(2);"
                    "let att=0;"
                    "while(att++<3&&st.hearts>0&&st.phase==='auto'){"
                    "const p=st.peds[att%st.peds.length];"
                    "window.__T.tpXZ(p.x,p.z);window.__T.steps(.5);"
                    "if(st.hearts>0&&st.phase==='auto'){window.__T.pushAway();window.__T.steps(.5)}}"
                    "return {ph:st.phase,h:st.hearts,att,sph:GH.story.debug.info().phase,"
                    "paused:!!GH.state.paused,dlg:!!PILOT.ui().dlg}})()")
    ck('chạm người khi 1 tim -> hết tim, fail', r['h'] == 0 and r['ph'] in ('lost', 'lostDone', 'idle') and r['sph'] == 'talk', r)
    await msnap(g, 'mp_7_lose')
    ph = await js(g, "window.__T.closeAll()")
    lt = await js(g, "GH.story.debug.info().lastTalk||''")
    lts = json.dumps(lt, ensure_ascii=False)
    ck('thua -> thoại "Dừng trong hàng chăn ga gối đệm... vặn ốc" -> idle',
       ph == 'idle' and 'chăn ga gối đệm' in lts and 'vặn ốc' in lts, (ph, lt))
    k = await js(g, "window.__T.keysOK()")
    ck('sau khi thua: phím hoạt động', k['ok'], k)
    c = await js(g, "window.__T.camOK()")
    ck('sau khi thua: camera bình thường', c['ok'], c)
    # ---- S8: ngất giữa game — xuống xe lúc đang mất phanh ----
    await js(g, "GH.story.debug.start('ch7m34');1")
    await js(g, "window.__T.uiTickPick(2);window.__T.mount();window.__T.tp(61,0);window.__T.steps(.2);1")
    led = await js(g, "(()=>{const st=window.__T.st();return {ph:st.phase,led:!!st.led}})()")
    ck('gói đẹp: LED 7 màu gắn vào xe', led['ph'] == 'auto' and led['led'], led)
    r = await js(g, "(()=>{const P=GH.player;if(P.state.vehicle&&!P.state.onFoot){try{P.detachVehicle()}catch(e){}}"
                    "window.__T.steps(.8);return {ph:window.__T.info().phase}})()")
    ck('xuống xe giữa đường -> ngất, fail(FAINT_LINES)', r['ph'] == 'talk', r)
    lt = await js(g, "GH.story.debug.info().lastTalk||''")
    lts = json.dumps(lt, ensure_ascii=False)
    ck('thoại ngất: "Xe tự chạy mất... Kệ nó, anh vác xe về."',
       'Xe tự chạy mất' in lts and 'vác xe về' in lts, lt)
    ph = await js(g, "window.__T.closeAll()")
    ck('đóng thoại ngất -> idle', ph == 'idle', ph)
    k = await js(g, "window.__T.keysOK()")
    ck('sau khi ngất: phím hoạt động', k['ok'], k)
    c = await js(g, "window.__T.camOK()")
    ck('sau khi ngất: camera bình thường', c['ok'], c)
    # ---- S9: tải lại trang giữa chừng (save cũ vẫn chạy) ----
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("PILOT.frames(2)")
    r = await js(g, "(()=>{const i=GH.story.debug.info();"
                    "return {ph:i.phase,cur:!!i.cur,done:i.done,keys:0}})()")
    ck('reload: save cũ nhận nhiệm vụ đã thắng, không kẹt nhiệm vụ',
       r['ph'] == 'idle' and not r['cur'] and 'ch7m34' in r['done'], r)
    k = await js(g, "window.__T.keysOK()")
    ck('reload: phím hoạt động lại', k['ok'] and not k['paused'], k)
    c = await js(g, "window.__T.camOK()")
    ck('reload: camera bình thường', c['ok'], c)
    errs = [l for l in getattr(g, 'logs', []) if l.startswith('EXC') or 'JSERR' in l]
    ck('reload: không lỗi JS trên console', not errs, errs[:3])

async def main(g):
    await run(g)
    p = sum(1 for _, ok in R if ok)
    print('== matphanh: %d/%d PASS' % (p, len(R)), flush=True)

if __name__ == '__main__':
    asyncio.run(main)