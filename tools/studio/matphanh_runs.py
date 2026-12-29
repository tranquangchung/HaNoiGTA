# VIEC code161 vòng 2 — task 7: chạy lại nhiệm vụ ch7m34.
# 3 lượt chạy THẬT (không tp trong đoạn chơi):
#   - đoạn ride 0→60 m: PILOT.policy._ lái theo beacon nhiệm vụ (cờ vàng ở s=70)
#     với route đồ thị đường + stuck-reverse tự thoát kẹt.
#   - đoạn auto (probe mp_dbg PART B đã chứng minh thắng tự nhiên): bot lái BẮN
#     VÀO vật cản mềm gần nhất phía trước (ds 1..70 m), NHẢ ga/phanh — autopilot
#     driveAuto lo tốc độ; chỉ đóng thoại (đồng hồ dừng khi hộp thoại mở — không
#     tính vào thời lượng) và bấm SPACE khi mắc tấm ga giường.
# Ghi st.t lúc thắng (đồng hồ bắt đầu khi lên xe — needBike). Mong muốn 60-100 s.
# Lượt 4: "lao bừa" — cố tình tông người đi đường tới hết tim -> được phép thua.
# Chạy: env OUT=../anh SIZE=1280,800 GFX=high timeout 400 python3 -u tools/studio/matphanh_runs.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from matphanh_test import PRE, HELP, js

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

BOT = HELP + """;(()=>{
  const wrapA=(a)=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
  window.__R={
    // đoạn ride: policy._ của PILOT — route Dijkstra + pure pursuit + stuck-reverse,
    // lái về beacon nhiệm vụ. Kết thúc khi phase rời 'ride' (xe qua sFall=60).
    ride(maxSec){const st=window.__T.st();let n=0;
      while(n++<maxSec*60&&st.phase==='ride'){PILOT.policy._(null,{max:11});__step(1/60)}
      PILOT.relAll();
      return {ph:st.phase,s:+st.s.toFixed(1),t:+st.t.toFixed(1),ticks:n}},
    // đoạn auto: bot "bắn vào đồ mềm" (điều kiện chơi thật của nhiệm vụ).
    // Không giữ ga/phanh: driveAuto tự bám tốc độ (giữ ArrowUp sẽ gây donut —
    // lỗi của bot cũ). Hộp thoại/phây -> đóng (clock frozen). sheet -> SPACE x2.
    auto(maxSec){const st=window.__T.st();let n=0,sN=0,sS=0,revL=0;PILOT.relAll();
      // KHÔNG dừng ở 'stop': còn 1.4 s hero đi bộ -> 'won' -> K.succeed -> 'idle'.
      const fin=['idle','lost','lostDone'];
      const v=()=>{const vv=GH.player.state.vehicle;return vv?vv.state:null};
      while(n++<maxSec*60&&fin.indexOf(st.phase)<0){
        let g2=0;
        while((PILOT.ui().dlg||PILOT.ui().phay||GH.state.paused)&&g2++<6){
          const u=PILOT.ui();
          if(u.phay){PILOT.frames(.5);if(GH.phay&&GH.phay.update)GH.phay.update(.5);PILOT.tap('Enter')}
          else window.__T.uiTickPick(0)}
        if(st.phase==='auto'){
          const vs=v();
          // lệch tâm lớn (|e|>3.2 = ra ngoài đường) -> nhắm về giữa đường trước,
          // không cố đâm vật từ xa (lượt 1 stall 150 s vì kẹt lề)
          let tgt=null;
          if(vs&&Math.abs(st.e)<=3.2){
            const ah=st.obs.filter(o=>!o.hit&&o.s-st.s>1&&o.s-st.s<70).sort((a,b)=>a.s-b.s);
            if(ah[0])tgt={x:ah[0].x,z:ah[0].z}}
          if(!tgt&&vs){const p=window.__T.at(st.s+12);tgt={x:p.x,z:p.z}}
          if(vs&&tgt){const e=wrapA(Math.atan2(tgt.x-vs.x,tgt.z-vs.z)-vs.heading);
            PILOT.hold('ArrowLeft',e>0.06);PILOT.hold('ArrowRight',e<-0.06)}
          else if(vs){PILOT.hold('ArrowLeft',0);PILOT.hold('ArrowRight',0)}
          PILOT.hold('ArrowUp',0);PILOT.hold('ArrowDown',0);
          // hồi phục kẹt: 8 s mà s không tiến 2 m -> lùi 1 s rồi thử lại
          if(n-sN>480){if(Math.abs(st.s-sS)<2)revL=60;sN=n;sS=st.s}
          if(revL>0){revL--;PILOT.hold('ArrowDown',1);PILOT.hold('ArrowLeft',0);PILOT.hold('ArrowRight',0)}}
        if(st.phase==='sheet')for(let i=0;i<2;i++)PILOT.tap('Space');
        __step(1/60)}
      PILOT.relAll();
      return {ph:st.phase,t:+st.t.toFixed(1),hits:st.hits,hp:st.hearts,
              spd:+st.spd.toFixed(2),s:+st.s.toFixed(0),ticks:n}},
    // lao bừa: dịch xe vào chỗ người đi đường (va chạm thật) cho tới hết tim
    smash(){const st=window.__T.st();let att=0;
      while(att++<8&&st.hearts>0&&['ride','auto','sheet'].indexOf(st.phase)>=0){
        const p=st.peds[att%st.peds.length];
        window.__T.tpXZ(p.x,p.z);window.__T.steps(.5);
        if(st.hearts>0){window.__T.pushAway();window.__T.steps(.5)}}
      return {h:st.hearts,ph:st.phase,att}},
  };
  return 'ok';})()"""

async def one_run(g, tag, pick):
    """Một lượt chạy thật: start -> chọn gói -> lên xe -> ride -> auto -> thắng."""
    r = await js(g, "(()=>{GH.player.state.money=500000;window.__toasts.length=0;"
                    "const ok=GH.story.debug.start('ch7m34');return {ok,ph:GH.story.debug.info().phase}})()")
    ck(tag + ': start -> thoại chọn gói', r['ok'] and r['ph'] == 'talk', r)
    await g.js("for(let i=0;i<20;i++){const u=PILOT.ui();if(u.dlg&&u.dlg.ch&&u.dlg.ch.length)break;PILOT.tap('Enter');PILOT.frames(.3)}")
    ph = await js(g, "window.__T.uiTickPick(%d)" % pick)
    ck(tag + ': chọn gói chắc -> ride', ph == 'active', ph)
    m = await js(g, "window.__T.mount()")
    ck(tag + ': lên xe (đồng hồ bắt đầu)', m == 1, m)
    # về vạch xuất phát: lượt trước để xe lại giữa đường (story không đưa xe về),
    # nếu không st.s chiếu vào giữa path -> nhiệm vụ "khởi động" giữa lộ (lỗi lượt 2-3)
    await g.js("window.__T.tp(1,0);window.__T.steps(.3);1")
    rd = await js(g, "window.__R.ride(45)")
    ck(tag + ': tự lái qua 60 m -> mất phanh (auto)', rd['ph'] == 'auto', rd)
    au = await js(g, "window.__R.auto(140)")
    ck(tag + ': đoạn auto kết thúc ở stop/won (không watchdog)',
       au['ph'] in ('stop', 'won', 'idle'), au)
    won = await js(g, "(()=>{window.__T.closeAll();const i=GH.story.debug.info();"
                      "return {done:i.done.indexOf('ch7m34')>=0,ph:i.phase}})()")
    win = bool(won['done'] and won['ph'] == 'idle' and au['ph'] in ('stop', 'won', 'idle'))
    ck(tag + ': THẮNG — closeAll -> idle, done có ch7m34', win, (au, won))
    print('INFO %s ride=%.1f s (đến s=%s, ph=%s) | cả trò st.t=%.1f s (hits=%d, tim=%d, s cuối=%s m)'
          % (tag, rd['t'], rd['s'], rd['ph'], au['t'], au['hits'], au['hp'], au['s']), flush=True)
    return (win, au['t'])

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(BOT)
    await g.js("PILOT.frames(2)")
    ts = []
    for k in range(3):
        ts.append(await one_run(g, 'lượt %d' % (k + 1), 1))
    nwin = sum(1 for w, _ in ts if w)
    ck('thắng 3/3 lượt chạy thật', nwin == 3, ts)
    tsd = [t for _, t in ts]
    inwin = [t for t in tsd if 60 <= t <= 100]
    print('INFO thời lượng 3 lượt: %s s (mong muốn 60-100)' % ['%.1f' % t for t in tsd], flush=True)
    ck('thời lượng mỗi lượt trongmong muốn 60-100 s', len(inwin) == 3, tsd)
    # ---- lượt 4: lao bừa — tông người tới hết tim -> THUA được ----
    r = await js(g, "(()=>{GH.player.state.money=500000;"
                    "const ok=GH.story.debug.start('ch7m34');return {ok,ph:GH.story.debug.info().phase}})()")
    ck('lượt 4 (lao bừa): start -> talk', r['ok'] and r['ph'] == 'talk', r)
    await g.js("window.__T.uiTickPick(1);window.__T.mount();window.__T.tp(61,0);window.__T.steps(.2);"
               "window.__T.steps(1.6);window.__T.uiTickPick(0);1")
    sm = await js(g, "window.__R.smash()")
    ck('lao bừa: tông người -> hết tim -> lose được', sm['h'] == 0 and sm['ph'] in ('lost', 'lostDone', 'idle'), sm)
    ph = await js(g, "window.__T.closeAll()")
    lt = await js(g, "GH.story.debug.info().lastTalk||''")
    ck('thua -> thoại fail mở, closeAll -> idle',
       ph == 'idle' and len(json.dumps(lt, ensure_ascii=False)) > 10, (ph, lt))
    # sau khi thua: vẫn start lại được (nhiệm vụ không kẹt)
    r = await js(g, "(()=>{const ok=GH.story.debug.start('ch7m34');"
                    "return {ok,ph:GH.story.debug.info().phase}})()")
    ck('thua xong start lại được (không kẹt)', r['ok'], r)
    await js(g, "window.__T.closeAll();1")

async def main(g):
    await run(g)
    p = sum(1 for _, ok in R if ok)
    print('== matphanh_runs: %d/%d PASS' % (p, len(R)), flush=True)

if __name__ == '__main__':
    asyncio.run(main)