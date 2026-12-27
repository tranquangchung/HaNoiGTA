# logic_b_test.py — VIEC code65: kiểm TIỀN thật của nhiệm vụ 26–50 (nói một đằng, làm một nẻo?).
#   T1  m42 cổng chặn: ví 1tr < cost 3tr  -> Q không cho nhận việc, ví nguyên
#   T2  m42 nhận + trừ: ví 5tr -> nhận được, complete -> ví đúng 2tr (trừ đúng 3tr, 1 lần)
#   T3  m43 cổng chặn: ví 50k < need 80k  -> Q không cho nhận việc
#   T4  m43 mua thật: ví 4tr, vào sạp auth 3tr, chọn "Mua ngay!" -> ví đúng 1tr
#   T5  m30 phí nhận việc 10k: ví 20k -> nhận, ví 10k; fail, nhận lại -> ví 0k, không âm
#   T6  m27 (PAID) trả 1 lần: complete -> +50k; complete lại -> +0 (save.paid chặn)
#   T7  các mission PAID khác: m31/m36/m39/m48 đều CÓ tiền vào ví; m48 đúng 50k
#       (rút từ vali 500tr — KHÔNG thể là 500.000.000)
#   T8  m49 phí nhậu 50k: ví 100k -> nhận, ví 50k
#   T9  m46 gom đội: không tiền (complete -> ví nguyên)
#   Shots: thoại chặn m42, moment mua túi m43  -> anh/tong.jpg
# Run: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/logic_b_test.py
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # patched, snap

R = []
T0 = time.time()

def ck(name, ok, extra=''):
    ok = bool(ok)
    R.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:220] if extra else '')
          + ' [t+%ds]' % (time.time() - T0), flush=True)

async def J(g, js, tag):
    raw = await g.js(js)
    if raw is None or (isinstance(raw, str) and raw.startswith('JSERR')):
        print(tag, 'JSERR', str(raw)[:300], flush=True); return None
    if isinstance(raw, str) and raw and raw[0] in '{[':
        try: return json.loads(raw)
        except Exception: pass
    return raw

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

# danh sách id MỌI nhiệm vụ trước `target` theo thứ tự chương -> nextMission ra target
def DONE_JS(target):
    return ("(()=>{const ids=[];for(const c of window.__HN_STORY__.CHAPTERS)"
            "for(const m of (c&&c.missions)||[]){if(m.id==='%s')return ids;ids.push(m.id);}return ids})()"
            % target)

# dọn sạch UI tồn đọng: màn Phây (succeed đi qua phay.post!), thẻ chương, hộp thoại.
# openTalk đặt GH.state.paused=true và chỉ dlgClose mới trả về — kẹt phay/post sẽ nuốt phím Q.
DRAIN = """(()=>{for(let k=0;k<300;k++){const u=PILOT.ui();const inf=GH.story.debug.info();
if(u&&u.phay){PILOT.frames(.5);for(const a of GH.addons)if(a.id==='phay'&&a.update)a.update(.5);PILOT.tap('Enter');continue;}
if(inf.phase==='card'){PILOT.tap('Enter');PILOT.frames(.1);continue;}
if(u&&u.dlg){PILOT.tap(u.dlg.ch&&u.dlg.ch.length?'Digit1':'Enter');PILOT.frames(.1);continue;}
if(inf.phase==='post'){PILOT.frames(.2);continue;}
break;}
const u2=PILOT.ui();
if(GH.state&&GH.state.paused&&!(u2&&u2.dlg)&&!(u2&&u2.phay))GH.state.paused=false;
const i=GH.story.debug.info();return JSON.stringify({phase:i.phase,giver:i.giver,cur:i.cur});})()"""

# đặt tiến độ: nhiệm vụ kế tiếp = target; ví = money. Chờ giver thực sự spawn (tối đa 10s sim).
def SETUP(target, money):
    return ("(()=>{GH.story.debug.reset();GH.story.debug.load({done:%s});"
            "GH.player.state.money=%d;let i=GH.story.debug.info();"
            "for(let k=0;k<600&&!i.giver;k++){"
            "const u=PILOT.ui();"
            "if(i.phase==='card'||i.phase==='talk'||(u&&u.dlg))PILOT.tap(u&&u.dlg&&u.dlg.ch&&u.dlg.ch.length?'Digit1':'Enter');"
            "__step(1/60);PILOT.frames(.05);i=GH.story.debug.info();}"
            "return JSON.stringify({giver:i.giver,next:i.next,phase:i.phase});})()"
            % (DONE_JS(target), money))

# bộ đi bộ tới người giao + bấm Q + bấm Enter hết thoại.
# Drain thẻ nhiệm vụ/hộp thoại tồn đọng trước (Q chỉ chạy khi phase==='idle'),
# rồi retry Q tới khi thoại mới thực sự mở. Trả về cur/lastTalk/money.
TALK = """(()=>{const D=GH.story.debug;const ps=GH.player.state;const i0=D.info();
if(!i0.giverPos)return JSON.stringify({err:'no-giver',giver:i0.giver,next:i0.next});
GH.player.teleport(i0.giverPos.x+2,i0.giverPos.z,0);
for(let i=0;i<20;i++)__step(1/60);
if(ps.onFoot===false){PILOT.hold('KeyE',1);for(let i=0;i<10;i++)__step(1/60);PILOT.hold('KeyE',0);for(let i=0;i<10;i++)__step(1/60);}
for(let i=0;i<20;i++)__step(1/60);
const i1=D.info();
if(!i1.nearGiver)return JSON.stringify({err:'not-near',giver:i1.giver,phase:i1.phase});
const tx=i=>{const t=i.lastTalk;return (Array.isArray(t)?t.join(' '):String(t==null?'':t));};
const before=tx(i1);
let opened=false;
for(let k=0;k<6&&!opened;k++){PILOT.tap('KeyQ');
  for(let i=0;i<12;i++)PILOT.frames(.05);
  const i2=D.info();
  if(i2.phase==='talk'||tx(i2)!==before)opened=true;}
// bấm Enter hết thoại (dừng nếu tới lựa chọn 1/2/3 — để phía gọi tự xử lý)
for(let i=0;i<24;i++){const u=PILOT.ui();
  if(!u||!u.dlg)break;
  if(u.dlg.ch&&u.dlg.ch.length)break;
  PILOT.tap('Enter');PILOT.frames(.15);}
const i2=D.info();
return JSON.stringify({cur:i2.cur,phase:i2.phase,near:i2.nearGiver,opened:opened,money:ps.money,talk:tx(i2).slice(0,220)});})()"""

# complete thẳng 1 nhiệm vụ (khung tự trừ cost + trả pay). before/after là ví thật.
# Ví ĐỌC NGAY sau complete (trừ/pay đồng bộ), rồi mới drain thoại thắng/Phây.
def COMPLETE(mid):
    return ("(()=>{const b=GH.player.state.money;const ok=GH.story.debug.complete('%s');"
            "const a=GH.player.state.money;"
            "for(let i=0;i<10;i++)__step(1/60);"
            "return JSON.stringify({ok,b:b,a:a});})()" % mid)

async def TALK2(g, tag):
    await J(g, DRAIN, tag + '-drain')
    return await J(g, TALK, tag)

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)

    # ---- T1: m42 (đất nền) ví 1tr — phải bị chặn ở cổng need/cost ----
    s = await J(g, SETUP('ch9m42', 1_000_000), 'T1-setup'); ck('T1 setup giver=m42', s and s.get('giver') == 'ch9m42', s)
    r = await TALK2(g, 'T1-talk')
    ck('T1 m42 blocked khi ví 1tr < 3tr', r and r.get('cur') is None and 'Cần có' in (r.get('talk') or ''), r)
    ck('T1 m42 ví không động (1tr)', r and r.get('money') == 1_000_000, r and r.get('money'))
    await g.js('window.__one();window.__one();1'); await g.shot('logicb_m42_chan')

    # ---- T2: m42 ví 5tr — nhận được, xong việc trừ đúng 3tr một lần ----
    s = await J(g, SETUP('ch9m42', 5_000_000), 'T2-setup')
    r = await TALK2(g, 'T2-talk')
    ck('T2 m42 nhận được khi ví 5tr', r and r.get('cur') == 'ch9m42', r)
    c = await J(g, COMPLETE('ch9m42'), 'T2-complete')
    ck('T2 m42 complete trừ đúng 3tr: 5tr->2tr', c and c.get('ok') and c.get('b') == 5_000_000 and c.get('a') == 2_000_000, c)
    await J(g, DRAIN, 'T2-drain')

    # ---- T3: m43 (túi quà) ví 50k < need 80k — chặn ----
    s = await J(g, SETUP('ch9m43', 50_000), 'T3-setup'); ck('T3 setup giver=m43', s and s.get('giver') == 'ch9m43', s)
    r = await TALK2(g, 'T3-talk')
    ck('T3 m43 blocked khi ví 50k < 80k', r and r.get('cur') is None and 'Cần có' in (r.get('talk') or ''), r)

    # ---- T4: m43 ví 4tr — mua túi auth 3tr ở sạp 1: ví đúng 1tr ----
    s = await J(g, SETUP('ch9m43', 4_000_000), 'T4-setup')
    r = await TALK2(g, 'T4-talk')
    ck('T4 m43 nhận được khi ví 4tr', r and r.get('cur') == 'ch9m43', r)
    b = await J(g, """(()=>{const D=GH.story.debug;const bs=D.beacons();if(!bs.length)return JSON.stringify({err:'no-beacons'});
GH.player.teleport(bs[0].x+1,bs[0].z,0);for(let i=0;i<40;i++)__step(1/60);
const cur=window.__cur();const st=cur&&cur.st;if(!st)return JSON.stringify({err:'no-st'});
return JSON.stringify({n:bs.length,asking:!!st.asking,at:st.at,money:GH.player.state.money});})()""", 'T4-stall')
    ck('T4 vào sạp 1 mở lời mời mua', b and b.get('asking') is True, b)
    await g.shot('logicb_m43_sap')
    r = await J(g, """(()=>{const st=window.__cur().st;const opts=st.optsNow||[];
const idx=opts.findIndex(o=>o&&o.ok);if(idx<0)return JSON.stringify({err:'no-ok-opt'});
let taps=0;
for(let k=0;k<60&&st.asking;k++){const u=PILOT.ui();
  if(u&&u.dlg){if(u.dlg.ch&&u.dlg.ch.length){PILOT.tap('Digit'+(idx+1));taps++;}else PILOT.tap('Enter');}
  __step(1/60);PILOT.frames(.05);}
return JSON.stringify({idx:idx,taps:taps,money:GH.player.state.money,asking:!!st.asking});})()""", 'T4-buy')
    ck('T4 mua túi auth: 4tr->1tr (trừ đúng 3tr)', r and r.get('money') == 1_000_000, r)
    await g.js('window.__one();window.__one();1'); await g.shot('logicb_m43_mua')

    # ---- T5: m30 phí nhận việc 10k — trừ thật, không âm ví khi nhận lại ----
    s = await J(g, SETUP('ch6m30', 20_000), 'T5-setup'); ck('T5 setup giver=m30', s and s.get('giver') == 'ch6m30', s)
    r = await TALK2(g, 'T5-talk')
    ck('T5 m30 nhận việc trừ phí 10k: 20k->10k', r and r.get('cur') == 'ch6m30' and r.get('money') == 10_000, r)
    await J(g, "GH.story.debug.fail();for(let i=0;i<30;i++)__step(1/60);1", 'T5-fail')
    s2 = await J(g, SETUP('ch6m30', 10_000), 'T5-setup2')
    r = await TALK2(g, 'T5-talk2')
    ck('T5 m30 nhận lại lần 2: 10k->0k, ví không âm', s2 and s2.get('giver') == 'ch6m30' and r and r.get('money') == 0 and r.get('money') >= 0, (s2, r))

    # ---- T6: m27 (PAID) trả đúng một lần ----
    await J(g, SETUP('ch6m27', 0), 'T6-setup')
    c1 = await J(g, COMPLETE('ch6m27'), 'T6-c1')
    c2 = await J(g, COMPLETE('ch6m27'), 'T6-c2')
    ck('T6 m27 trả 1 lần: +50k rồi +0', c1 and c1.get('a') == 50_000 and c2 and c2.get('a') == 50_000, (c1, c2))

    # ---- T7: các mission PAID khác có tiền thật vào ví; m48 KHÔNG phải 500tr ----
    pays = {}
    for mid in ('ch7m31', 'ch8m36', 'ch8m39', 'ch10m48'):
        await J(g, "GH.story.debug.reset();1", 'T7-reset')
        c = await J(g, COMPLETE(mid), 'T7-' + mid)
        pays[mid] = (c or {}).get('a', 0) - (c or {}).get('b', 0)
    ck('T7 m31/m36/m39 có tiền vào ví (>0)', pays.get('ch7m31', 0) > 0 and pays.get('ch8m36', 0) > 0 and pays.get('ch8m39', 0) > 0, pays)
    ck('T7 m48 trả 50k đổ xăng, KHÔNG phải 500tr', pays.get('ch10m48') == 50_000, pays)

    # ---- T8: m49 phí nhậu 50k ----
    s = await J(g, SETUP('ch10m49', 100_000), 'T8-setup'); ck('T8 setup giver=m49', s and s.get('giver') == 'ch10m49', s)
    r = await TALK2(g, 'T8-talk')
    ck('T8 m49 góp 50k: 100k->50k', r and r.get('cur') == 'ch10m49' and r.get('money') == 50_000, r)

    # ---- T9: m46 gom đội — không có tiền ----
    await J(g, "GH.story.debug.reset();1", 'T9-reset')
    c = await J(g, COMPLETE('ch10m46'), 'T9-c')
    ck('T9 m46 không trả/không thu tiền', c and c.get('a') == c.get('b'), c)

    # ---- T10: quét tiền MỌI nhiệm vụ 26–50: complete từng cái, delta ví phải đúng
    #      bảng PAID (non-PAID = 0; m27/m31/m36/m39/m48 = số đã đo ở T6/T7) ----
    ids = await J(g, """(()=>{const ids=[];for(const c of window.__HN_STORY__.CHAPTERS)
for(const m of (c&&c.missions)||[]){const mt=String(m.id).match(/m(\\d+)$/);if(mt&&+mt[1]>=26&&+mt[1]<=50)ids.push(m.id);}
return JSON.stringify(ids);})()""", 'T10-ids')
    EXP = {'ch6m27': 50000, 'ch7m31': 65000, 'ch8m36': 60000, 'ch8m39': 80000, 'ch10m48': 50000}
    deltas = {}
    for mid in (ids or []):
        await J(g, "GH.story.debug.reset();GH.player.state.money=0;1", 'T10-reset')
        c = await J(g, COMPLETE(mid), 'T10-' + mid)
        deltas[mid] = None if not c or not c.get('ok') else (c.get('a') or 0) - (c.get('b') or 0)
        await J(g, DRAIN, 'T10-drain-' + mid)
    bad = {k: v for k, v in deltas.items() if v != EXP.get(k, 0)}
    ck('T10 quét 26–50: delta ví = 0 trừ 5 nhiệm vụ PAID', ids and len(ids) == 25 and not bad, (len(ids or []), bad))

    nfail = sum(1 for _, ok in R if not ok)
    print('== logic_b: %d/%d PASS (%.1fs)' % (len(R) - nfail, len(R), time.time() - T0), flush=True)
    if nfail: sys.exit(1)