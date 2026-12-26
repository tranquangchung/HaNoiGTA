"""ridewalk_test.py — 28 needBike missions: nhận đi bộ, lên xe, xuống 10s, lên lại.

Mỗi nhiệm vụ needBike (debug.start, không thoại): đứng bộ 6s (đồng hồ phải
DỪNG + toast nag xe), lên xe lái 2s (đồng hồ chạy), bấm E xuống xe, đi bộ 10s
(không treo: đồng hồ chạy tiếp, phase ghi lại), lên lại xe lái 2s. Không tình
huống nào được đóng băng; phím thật qua PILOT, thời gian qua __step(0.1).
Sim ~0.56 s thật mỗi giây sim nên 28 nhiệm vụ không vừa một lần chạy <=90s:
chia khúc bằng RIDE_RANGE, mỗi khúc <=6 nhiệm vụ (~75-85s).
Run:  OUT=... timeout 90 python3 -u tools/studio/play.py tools/studio/ridewalk_test.py
Env:  RIDE_RANGE=a-b chạy khúc danh sách (index 0-based, gồm cả b);
      SHOT=1 chụp một ảnh minh chứng ở nhiệm vụ đầu khúc (~15s, dùng cho khúc 0).
"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # H, patched, snap

URL = os.environ['GAME']
R = []
T0 = time.time()

def res(name, ok, note=''):
    R.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + ((' — ' + str(note)) if note else '')
          + ' [t+%ds]' % (time.time() - T0), flush=True)

async def J(g, code):
    v = await g.js(code)
    try: return json.loads(v)
    except Exception: return v

# nhận nhiệm vụ, đứng bộ 7s đếm nag, lên xe 2s, xuống xe
SETUP = '''((ID)=>{
 try {
 const S=GH.story.debug;
 // spawn/intro để người chơi ĐÃ cưỡi xe — nhận nhiệm vụ phải ĐỨNG BỘ (E thật
 // xuống xe) thì đồng hồ mới chờ, đúng như người chơi thật bấm Q ở giver
 let d=0; while(!GH.player.state.onFoot&&d<10){PILOT.tapE();d++;}
 const ps=GH.player.state;
 const preG={onFoot:ps.onFoot,veh:!!ps.vehicle,x:ps.x,y:ps.y,z:ps.z,d:d};
 S.reset();
 S.load({introSeen:true,done:[]});
 const pre0={onFoot:GH.player.state.onFoot,veh:!!GH.player.state.vehicle};
 window.__nags=[]; const ht=GH.hud.toast.bind(GH.hud);
 GH.hud.toast=function(){window.__nags.push(''+arguments[0]);return ht.apply(null,arguments);};
 S.start(ID);
 const c=window.__cur();
 if(!c) return {err:'not started'};
 if(!c.def.needBike) return {err:'needBike missing'};
 const TM={}; let p0=performance.now();
 const step=n=>{for(let i=0;i<n;i++)__step(0.1);};
 // nhiệm vụ cược/độ xe mở hộp thoại lựa chọn (init hoặc tick vài giây sau khi
 // lái) và đồng hồ chờ như chờ xe — phím thật: Enter qua dòng, Digit1-3 chọn
 const pump=()=>{for(let k=0;k<10&&GH.story.debug.info().phase==='talk';k++){
   PILOT.tap('Enter');step(1);PILOT.tap('Digit1');step(1);
   PILOT.tap('Digit2');step(1);PILOT.tap('Digit3');step(1);}};
 const pre={onFoot:GH.player.state.onFoot,veh:!!GH.player.state.vehicle,rode:!!c.rode};
 pump();
 step(60); TM.foot=Math.round(performance.now()-p0); p0=performance.now();  // 6 s bộ: nag tới lúc 5 s
 const foot={t:c.st.t,nag:window.__nags.filter(s=>s.indexOf('đồng hồ')>=0).length,
   onFoot:GH.player.state.onFoot,veh:!!GH.player.state.vehicle,rode:!!c.rode,
   preG:preG,pre0:pre0,
   nags:window.__nags.slice(0,4)};
 const v=GH.startVehicle;
 if(v){const p=GH.player.state;p.x=v.state.x+1.2;p.z=v.state.z;}
 let tries=0;
 while((GH.player.state.onFoot||!GH.player.state.vehicle)&&tries<30){PILOT.mount();tries++;}
 TM.mount=Math.round(performance.now()-p0); p0=performance.now();
 const mounted=!GH.player.state.onFoot&&!!GH.player.state.vehicle;
 step(20); pump();
 const ride={t:c.st.t,mounted:mounted};
 pump(); PILOT.tapE(); step(5);
 TM.ride=Math.round(performance.now()-p0); p0=performance.now();
 const dis={onFoot:GH.player.state.onFoot};
 GH.hud.toast=ht;
 return {foot:foot,ride:ride,dis:dis,TM:TM};
 } catch(e){ return {err:''+(e&&e.message), at:''+((e&&e.stack)||'').split('\\n').slice(1,6).join(' | ')}; }
})(%s)'''

# xuống xe giữa đường: bộ 10s (không treo), lên lại, lái 3s
WALK = '''((ID)=>{
 try {
 const c=window.__cur();
 if(!c) return {err:'no cur before walk'};
 const t1=c.st.t;
 const TM={}; let p0=performance.now();
 const step=n=>{for(let i=0;i<n;i++)__step(0.1);};
 const pump=()=>{for(let k=0;k<10&&GH.story.debug.info().phase==='talk';k++){
   PILOT.tap('Enter');step(1);PILOT.tap('Digit1');step(1);
   PILOT.tap('Digit2');step(1);PILOT.tap('Digit3');step(1);}};
 step(100); pump();
 TM.walk=Math.round(performance.now()-p0); p0=performance.now();
 const walk={t:c.st.t,phase:GH.story.debug.info().phase,active:GH.story.isActive()};
 pump();
 let tries=0;
 while(GH.player.state.onFoot&&tries<30){PILOT.mount();tries++;}
 TM.remount=Math.round(performance.now()-p0); p0=performance.now();
 const remounted=!GH.player.state.onFoot&&!!GH.player.state.vehicle;
 step(20); pump();
 TM.ride2=Math.round(performance.now()-p0);
 const ride2={t:c.st.t,onFoot:GH.player.state.onFoot};
 GH.story.debug.reset();
 return {walk:walk,remounted:remounted,ride2:ride2,t1:t1,TM:TM};
 } catch(e){ return {err:''+(e&&e.message), at:''+((e&&e.stack)||'').split('\\n').slice(1,6).join(' | ')}; }
})(%s)'''

def judge(mid, r, w):
    if not isinstance(r, dict) or r.get('err'): return str(r)[:120], False
    if not isinstance(w, dict) or w.get('err'): return str(w)[:120], False
    f, rd, di, wk, r2 = r['foot'], r['ride'], r['dis'], w['walk'], w['ride2']
    ended = not wk['active']          # nhiệm vụ tự dứt giữa chừng = không phải treo
    checks = [
        ('frozen', f['t'] == 0),
        ('nag', f['nag'] >= 1),
        ('mounted', rd['mounted'] and rd['t'] > 0),
        ('dismount', di['onFoot'] is True),
        ('walkclock', ended or wk['t'] > w['t1']),
    ]
    # nhiem vu tu dut giua chung (het/huy) thi len-lai-khong-cua-co-nghia nua
    if not ended:
        checks += [('remount', w['remounted'] and r2['onFoot'] is False),
                   ('rideclock', r2['t'] > wk['t'])]
    bad = [n for n, v in checks if not v]
    return ('ended=%s %s rd=%s/%s dis=%s rem=%s nag=%s' % (wk['phase'],
            ','.join(bad) if bad else 'ok', rd['mounted'], round(rd['t'], 1),
            di['onFoot'], w['remounted'], f['nag'])), not bad

# ---------------------------------------------------------------- driver
async def run(g):
    await patched(g, URL)
    await g.js('window.__run=false;if(window.ghStart)ghStart();1')
    for _ in range(40):
        if (await J(g, 'GH.story.debug.info().phase')) != 'intro': break
        await g.js('PILOT.frames(0.5);PILOT.tap("Enter");1')
        await g.js('for(let i=0;i<5;i++)__step(1/60);1')
    ids = json.loads(await g.js(
        "JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions"
        ".filter(m=>m.needBike).map(m=>m.id)))"))
    rng = os.environ.get('RIDE_RANGE', '')
    if rng:
        a, b = rng.split('-')
        ids = ids[int(a):int(b) + 1]
    print('ridewalk: %d needBike missions, dau=%s' % (len(ids), ids[0] if ids else '-'), flush=True)
    n_ok = 0
    for i, mid in enumerate(ids):
        r = await J(g, SETUP % json.dumps(mid))
        # snap mat ~15s nen chi bat khi SHOT=1 (lan chay khuc dau, de lai anh)
        if i == 0 and os.environ.get('SHOT') == '1' and isinstance(r, dict) and not r.get('err'):
            await snap(g, 'ridewalk-first')
        w = await J(g, WALK % json.dumps(mid))
        if i == 0: print('DIAG', json.dumps(r)[:500], json.dumps(w)[:400], flush=True)
        note, ok = judge(mid, r, w)
        n_ok += ok
        res(mid, ok, note)
    ex = [l for l in g.logs if l.startswith('EXC')]
    print('---')
    print('RIDEWALK %d/%d PASS in %.0fs%s' % (n_ok, len(ids), time.time() - T0,
          (' EXC: %s' % ex[0][:100]) if ex else ''), flush=True)
    if n_ok != len(ids) or ex: sys.exit(1)