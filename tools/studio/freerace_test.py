# VIEC code47: đua tự do (phím R) với vạch xuất phát thật ở hồ Gươm.
# Kịch bản:
#  - khóa (chưa xong ch7m31): R ở 5 chỗ xa -> toast khóa, KHÔNG dịch chuyển
#  - complete ch7m31 -> mở; R xa -> bật chỉ đường (không teleport), R nữa -> tắt
#  - lý do chặn đúng: đi bộ / bị truy nã / giữa nhiệm vụ / việc Phây / Grab
#  - gần vạch + xe 2 bánh -> "[R] Xuất phát" trên HUD; R -> count, xe đặt gọn
#    trên vạch (dịch <= 8 m), 3 đối thủ vào vị trí, đếm 3-2-1
#  - đua tới đích bằng autopilot (PILOT.drive theo checkpoint) -> done,
#    thưởng 60.000/25.000/0, thẻ kết quả không có dấu +/-, có Giờ + Kỷ lục
#  - đua lại: R bỏ cuộc cần xác nhận (R lần 2 trong 3 s); R khi done -> đua lại
#  - đua lại cùng ngày trong game -> nửa thưởng (đua 2 dùng teleport rút gọn)
#  - save/load: reload trang -> kỷ lục + trạng thái mở được giữ
# Ảnh: fr_line_day, fr_line_night, fr_waiting, fr_countdown, fr_racing, fr_finish
# Chạy: OUT=../anh SIZE=1280,660 timeout 90 python3 -u tools/studio/play.py tools/studio/freerace_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__TT=[];
  const h=GH.hud,t0=h.toast;
  h.toast=function(vi,en,c){window.__TT.push(String(vi));return t0.apply(this,arguments);};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    tt(){const a=window.__TT.slice();window.__TT.length=0;return a},
    fr(){const s=GH.race.state;return {ph:s.phase,guide:s.guide,guideD:Math.round(s.guideD),
      near:s.nearLine,unlocked:s.unlocked,nextCp:s.nextCp,lap:s.lap,pos:s.pos,
      time:+s.time.toFixed(1),half:s.halfPrize,rec:s.record,
      line:{x:s.line.x,z:s.line.z},nr:(s.rivals||[]).length,
      res:(s.results||[]).map(r=>({p:r.pos,n:r.name,m:r.money}))}},
    pos(){const p=GH.player.state;return {x:+p.x.toFixed(2),z:+p.z.toFixed(2),
      onFoot:!!p.onFoot,veh:!!(p.vehicle&&!p.onFoot),
      vt:(p.vehicle&&p.vehicle.state)?p.vehicle.state.type:null}},
    // clear any full-screen card that swallows keys (phay Facebook post,
    // story card/talk) so PILOT.tap('KeyR') reaches main.js again
    clearUI(){
      for(let i=0;i<12;i++){
        const s=GH.story.debug.info();
        const busy=(s.phase==='card'||s.phase==='talk'||s.phase==='post')||
          (GH.phay&&GH.phay.busy&&GH.phay.busy());
        if(!busy)break;
        PILOT.tap('Enter');this.steps(10);PILOT.frames(.25);
      }
      const s=GH.story.debug.info();
      return {ph:s.phase,phayBusy:!!(GH.phay&&GH.phay.busy&&GH.phay.busy())};
    },
    tp(x,z,h){GH.player.teleport(x,z,h||0);const p=GH.player.state;
      // chase cam yaw ignores teleport heading while idle: set it by hand
      if(h!==undefined){p.heading=h;if(p.vehicle)p.vehicle.state.heading=h;}
      if(GH.player.camera){GH.player.camera.yaw=h===undefined?
        GH.player.camera.yaw:h;GH.player.camera.snap=true;}
      this.steps(10)},
    dis(){if(GH.player.state.vehicle&&!GH.player.state.onFoot){GH.player.detachVehicle();this.steps(5)}
      return !!GH.player.state.onFoot},
    day(hh){try{GH.addons.find(a=>a.id==='life').debug.setHour(hh)}catch(e){}},
    raceLine(){const el=document.getElementById('sh-race');
      return el&&getComputedStyle(el).display!=='none'?el.textContent:null},
    rcard(){const el=document.getElementById('sh-rcard');
      return el&&getComputedStyle(el).display!=='none'?el.textContent:null},
    // autopilot: drive toward the next cp until the race ends (wall-capped)
    async autopilot(capSim,wallMs){
      const S=GH.race.state,t0=performance.now();let sim=0;
      while(sim<capSim){
        if(S.phase==='done'||S.phase==='idle')break;
        if(S.phase==='race'){const tc=S.cps[S.nextCp||0];
          PILOT.drive({x:tc.x,z:tc.z},15,2);}
        __step(1/60);sim+=1/60;
        if(performance.now()-t0>wallMs){PILOT.relAll();return {r:'WALL',sim:+sim.toFixed(0)}}
      }
      PILOT.relAll();
      return {r:S.phase,sim:+sim.toFixed(0)};
    },
    // fast lap: hop the player onto each cp in order (prize-logic shortcut)
    async fastLap(cap){
      const S=GH.race.state;let n=0;
      while(S.phase==='race'&&n<(cap||60)){
        const tc=S.cps[S.nextCp||0];
        GH.player.teleport(tc.x,tc.z,0);
        for(let i=0;i<4;i++)__step(1/60);n++;
      }
      return {r:S.phase,n};
    },
    async mount(){
      for(let i=0;i<6;i++){
        if(GH.player.state.vehicle&&!GH.player.state.onFoot)break;
        const v=GH.startVehicle;
        if(v){GH.player.teleport(v.state.x+1.2,v.state.z,0);this.steps(10);}
        PILOT.mount();this.steps(30);
      }
      const p=GH.player.state;
      return !!(p.vehicle&&!p.onFoot);
    },
    ml(){const a=window.__ML.slice();window.__ML.length=0;return a},
  };
  // money write trap: log every player money change with a short stack
  {
    const st=GH.player.state; let _m=st.money||0; window.__ML=[];
    Object.defineProperty(st,'money',{configurable:true,
      get(){return _m},
      set(v){ if(v!==_m&&window.__ML.length<300)
        window.__ML.push({from:_m,to:v,t:+(GH.race.state?GH.race.state.time:0).toFixed(1),
          at:new Error().stack.split(String.fromCharCode(10)).slice(2,4).join(' | ')});
        _m=v; }});
  }
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

async def TA(g, expr):
    """same as the T() builder but awaits promises (g.js has awaitPromise=True)"""
    return json.loads(await g.js(
        "(async()=>{const r=await (%s);return JSON.stringify(r===undefined?null:r)})()" % expr))

FAR = [(340, -120), (-250, 150), (150, 320), (-350, -250), (430, 220)]

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("PILOT.frames(2)")
    for _ in range(40):
        nd = await js(g, "(()=>{const t=GH.addons.find(a=>a.id==='tips');"
                         "(()=>{for(let i=0;i<240;i++)__step(1/60)})();"
                         "const ov=document.getElementById('hp-ov');"
                         "if(ov&&getComputedStyle(ov).display!=='none')PILOT.tap('Enter');"
                         "const d=t.debug;if(d.cur)t.key({code:d.cur.codes[0],repeat:false});"
                         "return JSON.stringify({n:Object.keys(d.done).length})})()")
        await asyncio.sleep(0.12)
        if nd and nd.get('n', 0) >= 4: break
    T = lambda e: js(g, "(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)
    line = await T("__T.fr().line")
    lx, lz = line['x'], line['z']

    # ---- 1. khóa: R ở 5 chỗ xa ----
    for i, (fx, fz) in enumerate(FAR):
        p0 = await T("(()=>{__T.tp(%f,%f);return __T.pos()})()" % (fx, fz))
        await g.js("window.__TT.length=0;PILOT.tap('KeyR')")
        p1 = await T("(()=>{__T.steps(10);return {pos:__T.pos(),fr:__T.fr(),tt:__T.tt()}})()")
        ok = (any('mở sau nhiệm vụ 31' in t for t in p1['tt'])
              and p1['fr']['ph'] == 'idle' and not p1['fr']['guide']
              and abs(p1['pos']['x'] - p0['x']) < 0.01 and abs(p1['pos']['z'] - p0['z']) < 0.01)
        ck('f%d R ở chỗ xa khi khóa: toast khóa, không teleport, không đua' % (i + 1), ok, p1)

    # ---- 2. mở khóa sau ch7m31 ----
    un = await T("(()=>{const r=GH.story.debug.complete('ch7m31');"
                 "__T.steps(30);const ui=__T.clearUI();const d=GH.story.debug.info();"
                 "return {ok:r,done:d.done.indexOf('ch7m31')>=0,un:GH.race.state.unlocked,ui}})()")
    ck('f6 complete ch7m31 -> đua tự do mở', un['ok'] and un['done'] and un['un'], un)

    # ---- 3. chỉ đường: R xa bật, R nữa tắt, không teleport ----
    # (cần xe 2 bánh: pressR kiểm tra xe TRƯỚC khi bật chỉ đường)
    await TA(g, "__T.mount()")
    fx, fz = FAR[1]
    p0 = await T("(()=>{__T.tp(%f,%f);return __T.pos()})()" % (fx, fz))
    await g.js("window.__TT.length=0;PILOT.tap('KeyR')")
    g1 = await T("(()=>{__T.steps(10);return {pos:__T.pos(),fr:__T.fr(),tt:__T.tt()}})()")
    d_expect = ((fx - lx) ** 2 + (fz - lz) ** 2) ** 0.5
    ck('f7 R ở xa (đã mở): bật chỉ đường, guideD đúng, không teleport',
       g1['fr']['guide'] and abs(g1['fr']['guideD'] - d_expect) < 3
       and abs(g1['pos']['x'] - p0['x']) < 0.01, g1)
    await asyncio.sleep(0.1)  # HUD runs its own 16 ms tick loop; let it paint
    hud1 = await T("(()=>__T.raceLine())()")
    ck('f7b HUD: "Tới vạch xuất phát ở hồ Gươm, ... m. Bấm R lần nữa để thôi."',
       hud1 and 'Tới vạch xuất phát' in hud1 and 'm. Bấm R lần nữa để thôi' in hud1, hud1)
    await g.js("window.__TT.length=0;PILOT.tap('KeyR')")
    g2 = await T("(()=>{__T.steps(10);return {fr:__T.fr()}})()")
    ck('f8 R lần nữa khi xa: tắt chỉ đường', not g2['fr']['guide'], g2)

    # ---- 4. lý do chặn đúng thứ tự ----
    p0 = await T("(()=>{__T.tp(0,%f);__T.dis();return __T.pos()})()" % (lz - 60))
    await g.js("window.__TT.length=0;PILOT.tap('KeyR')")
    r1 = await T("(()=>{__T.steps(10);return {pos:__T.pos(),tt:__T.tt()}})()")
    ck('f9 đi bộ, gần vạch: "Phải có xe mới đua được chứ!"',
       r1['pos']['onFoot'] and any('Phải có xe' in t for t in r1['tt']), r1)
    await g.js("(()=>{GH.police.setHeat(3);window.__TT.length=0;PILOT.tap('KeyR');"
               "GH.police.setHeat(0)})()")
    r2 = await T("(()=>{__T.steps(5);return __T.tt()})()")
    ck('f10 đang bị truy nã: báo lý do cảnh sát', any('truy nã' in t for t in r2), r2)
    r3 = await T("(()=>{const ok=GH.story.debug.start('ch1m1');window.__TT.length=0;"
                 "PILOT.tap('KeyR');const tt=__T.tt();"
                 "GH.story.debug.fail();__T.steps(10);"
                 "return {ok,tt,act:GH.story.isActive()}})()")
    ck('f11 đang giữa nhiệm vụ truyện: báo lý do nhiệm vụ',
       r3['ok'] and any('giữa nhiệm vụ' in t for t in r3['tt']), r3)
    # missions.active là getter-chỉ (40_missions.js:1068) — phải start() việc thật
    r4 = await T("(()=>{const m=GH.missions;if(!m)return null;"
                 "const av=m.list().find(x=>x.status==='available');"
                 "if(!av)return {skip:'no job available'};"
                 "GH.player.state.money+=200000;"
                 "const ok=m.start(av.id);"
                 "window.__TT.length=0;PILOT.tap('KeyR');const tt=__T.tt();"
                 "m.debugComplete(av.id);"
                 "return {av:av.id,ok,tt,act:!!m.active}})()")
    if r4 is None or r4.get('skip'):
        ck('f12 việc của Phây (SKIP — không có việc mở)', True, r4)
    else:
        ck('f12 đang có việc của Phây: báo lý do việc vặt',
           r4['ok'] and any('Phây' in t for t in r4['tt']) and not r4['act'], r4)
    r5 = await T("(()=>{const gr=GH.grab;if(!gr)return null;"
                 "const d=gr.dests()[0];if(!d)return null;"
                 "const ok=gr.book(d.id);"
                 "window.__TT.length=0;PILOT.tap('KeyR');const tt=__T.tt();"
                 "gr.cancel();for(let i=0;i<500;i++)__step(1/60);"
                 "return {ok,tt,ph:gr.state.phase}})()")
    if r5 is None:
        ck('f13 Grab (SKIP — không có addon grab)', True, 'no grab')
    else:
        ck('f13 đang chạy Grab: báo lý do Grab',
           r5['ok'] and any('Grab' in t for t in r5['tt']) and r5['ph'] == 'idle', r5)

    # ---- 5. lên xe, tới vạch, "[R] Xuất phát" ----
    await T("(()=>__T.clearUI())()")   # job/mission completion may post to Facebook
    mounted = await TA(g, "__T.mount()")
    ck('f14 lên được xe (startVehicle)', mounted, mounted)
    near = await T("(()=>{__T.tp(2,%f);__T.steps(10);return __T.fr()})()" % (lz - 5))
    ck('f15 gần vạch (<=8 m): nearLine=true', near['near'], near)
    await asyncio.sleep(0.1)
    hud2 = await T("(()=>__T.raceLine())()")
    ck('f16 HUD gần vạch: "[R] Xuất phát"', hud2 and 'Xuất phát' in hud2, hud2)

    # ---- 6. ảnh vạch xuất phát: ban ngày / ban đêm / nhóm chờ ----
    await asyncio.sleep(6)   # let the Grab-reason toast from f13 fade out
    # camera east of the line on the road looking west: banner front (+x)
    # reads correctly, checkered strip crosses the frame; the night shot
    # needs real steps so lights/sun follow setHour
    await T("(()=>{__T.day(12);__T.tp(11,%f,-Math.PI/2);return 1})()" % (lz - 6))
    await T("(()=>{for(let i=0;i<60;i++)__step(1/60);return 1})()")
    await g.js("window.__one();window.__one();1")
    await asyncio.sleep(0.4)
    await g.shot('fr_line_day')
    await T("(()=>{__T.day(23);for(let i=0;i<60;i++)__step(1/60);return 1})()")
    await g.js("window.__one();window.__one();1")
    await asyncio.sleep(0.4)
    await g.shot('fr_line_night')
    # nhóm chờ: đứng trên vạch nhìn ra lối đi chỗ 3 tay đua đứng cạnh xe
    await T("(()=>{__T.day(10);__T.tp(0,%f-10,Math.PI);return 1})()" % lz)
    await T("(()=>{for(let i=0;i<30;i++)__step(1/60);return 1})()")
    await g.js("window.__one();window.__one();1")
    await asyncio.sleep(0.4)
    await g.shot('fr_waiting')

    # ---- 7. bấm R xuất phát ----
    await T("(()=>{__T.tp(2,%f);__T.steps(5);window.__TT.length=0;PILOT.tap('KeyR');return 1})()" % (lz - 5))
    st = await T("(()=>{__T.steps(30);const p=GH.player.state;"
                 "const s=GH.race.state;"
                 "return {ph:s.phase,cd:s.countdown,nr:s.rivals.length,"
                 "d:+Math.hypot(p.x-s.line.x,p.z-s.line.z).toFixed(2),"
                 "veh:!!(p.vehicle&&!p.onFoot),vt:p.vehicle?p.vehicle.state.type:null}})()")
    ck('f17 R gần vạch: count, xe trên vạch (<=8 m), vẫn cưỡi xe, 3 đối thủ',
       st['ph'] == 'count' and st['d'] <= 8 and st['veh'] and st['nr'] == 3, st)
    await g.js("PILOT.frames(0.8)")
    await g.shot('fr_countdown')
    rc = await TA(g, "__T.autopilot(6,6000)")
    racing = await T("(()=>({ph:GH.race.state.phase}))()")
    ck('f18 đếm 3-2-1 xong -> race', racing['ph'] == 'race', (rc, racing))
    await g.js("PILOT.frames(1.0)")
    await g.shot('fr_racing')

    # ---- 8. autopilot tới đích ----
    m0 = await T("(()=>GH.player.state.money|0)()")
    res = await TA(g, "__T.autopilot(420,30000)")
    done = await T("(()=>{const s=GH.race.state;"
                   "return {ph:s.phase,res:s.results,lap:s.lap,pos:s.pos,t:+s.time.toFixed(1),"
                   "rec:s.record,half:s.halfPrize,card:__T.rcard()}})()")
    if res.get('r') != 'done':
        ck('f19 autopilot đua hết 2 vòng tới đích', False, res)
    else:
        ml = await T("(()=>__T.ml())()")
        # race's own credit = the 38_race.js write to player money
        rwd = [e for e in ml if '38_race' in (e.get('at') or '')]
        me = next((r for r in done['res'] if r['name'] == 'Bạn'), None) if done['res'] else None
        exp = {1: 60000, 2: 25000}.get(me['pos'], 0) if me else None
        dm = (rwd[-1]['to'] - rwd[-1]['from']) if rwd else (0 if exp == 0 else None)
        prizes = sorted([r['money'] for r in done['res']], reverse=True) if done['res'] else []
        ck('f19 autopilot đua hết 2 vòng tới đích (done)', True, res)
        ck('f20 kết quả: 4 người, giải tối đa 60.000₫, tiền cộng đúng theo hạng',
           me is not None and dm == exp and dm in (60000, 25000, 0)
           and (not prizes or prizes[0] <= 60000), (me, exp, dm, done['res']))
        card = done['card'] or ''
        ck('f21 thẻ kết quả: không dấu +/-, có Giờ + Kỷ lục + gợi ý đua lại',
           '+' not in card and '−' not in card and 'Giờ:' in card
           and 'Kỷ lục' in card and 'đua lại' in card, card)
        ck('f22 kỷ lục ghi vào localStorage', await T(
            "(()=>(parseFloat(localStorage.getItem('hanoi36_freerace_best'))||0)>0)()"), done['rec'])
    await g.shot('fr_finish')
    # give the rest of the run a full in-game day so the half-prize section
    # can't fail on a day rollover (dayT wraps at 1, dayLen 480 s)
    await T("(()=>{GH.state.dayT=0.02;return 1})()")

    # ---- 9. đua lại: xác nhận bỏ cuộc + R khi done ----
    await g.js("window.__TT.length=0;PILOT.tap('KeyR')")
    st2 = await T("(()=>{__T.steps(30);return {ph:GH.race.state.phase,tt:__T.tt()}})()")
    ck('f23 R khi kết thúc -> đua lại (về count)', st2['ph'] == 'count', st2)
    await g.js("window.__TT.length=0;PILOT.tap('KeyR')")
    q1 = await T("(()=>{__T.steps(5);return {tt:__T.tt(),ph:GH.race.state.phase}})()")
    ck('f24 R lần 1 khi đang đua: chỉ hỏi xác nhận, chưa bỏ',
       any('lần nữa để bỏ cuộc' in t for t in q1['tt']) and q1['ph'] in ('count', 'race'), q1)
    q2 = await T("(()=>{for(let i=0;i<220;i++)__step(1/60);"
                 "return {ph:GH.race.state.phase}})()")   # > 3 s: hết cửa sổ
    await g.js("window.__TT.length=0;PILOT.tap('KeyR');PILOT.tap('KeyR')")
    q3 = await T("(()=>{__T.steps(10);return {ph:GH.race.state.phase,tt:__T.tt()}})()")
    ck('f25 hết 3 s rồi bấm R: không bỏ; R 2 lần liên tiếp: bỏ cuộc thật',
       q2['ph'] in ('count', 'race') and q3['ph'] == 'idle'
       and any('Đã bỏ cuộc' in t for t in q3['tt']), (q2, q3))

    # ---- 10. đua lại cùng ngày: nửa thưởng (teleport rút gọn 2 vòng) ----
    await T("(()=>{__T.tp(2,%f);window.__TT.length=0;PILOT.tap('KeyR');return 1})()" % (lz - 5))
    s3 = await T("(()=>{__T.steps(230);return GH.race.state.phase})()")   # hết count -> race
    await T("(()=>__T.ml())()")   # drain log; keep only this race's credits
    fl = await TA(g, "__T.fastLap(80)")
    f2 = await T("(()=>{const s=GH.race.state;"
                 "return {ph:s.phase,half:s.halfPrize,card:__T.rcard(),"
                 "res:(s.results||[]).map(r=>({p:r.pos,n:r.name,m:r.money}))}})()")
    ml2 = await T("(()=>__T.ml())()")
    if f2['ph'] != 'done':
        ck('f26 đua lại (teleport) tới đích', False, (s3, fl, f2))
    else:
        rwd2 = [e for e in ml2 if '38_race' in (e.get('at') or '')]
        me2 = next((r for r in f2['res'] if r['n'] == 'Bạn'), None)
        exp2 = ({1: 60000, 2: 25000}.get(me2['p'], 0) // 2) if me2 else None
        dm2 = (rwd2[-1]['to'] - rwd2[-1]['from']) if rwd2 else (0 if exp2 == 0 else None)
        ck('f26 đua lại cùng ngày trong game -> nửa thưởng',
           f2['half'] and me2 is not None and dm2 == exp2
           and dm2 in (30000, 12500, 0) and 'nửa thưởng' in (f2['card'] or ''),
           (me2, exp2, dm2, f2))

    # ---- 11. save/load: reload trang ----
    rec_before = await T("(()=>GH.race.state.record)()")
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    rl = await T("(()=>{__T.steps(20);return {rec:GH.race.state.record,"
                 "un:GH.race.state.unlocked,"
                 "done:GH.story.debug.info().done.indexOf('ch7m31')>=0}})()")
    ck('f27 reload: kỷ lục + ch7m31 mở được giữ nguyên (save/load)',
       rl['rec'] > 0 and abs(rl['rec'] - rec_before) < 0.01 and rl['un'] and rl['done'], rl)

    nfail = sum(1 for _, ok in R if not ok)
    print('== freerace: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== freerace: FAIL', flush=True)