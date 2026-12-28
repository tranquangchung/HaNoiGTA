# VIEC 2026-12-28 (lỗi 16): spec MỚI — đói KHÔNG rút máu, KHÔNG ngất vì đói nữa.
# MÁU chỉ mất khi tông/ngã/bị đánh/nước; gục vì đòn -> bệnh viện như trước
# (viện phí 45.000₫, bụng >=50, thể lực đầy). Fed 0 chỉ làm thể lực tụt chậm.
# Kiểm: 3 mốc đói (70/20/0) theo luật mới, ăn dừng tụt thể lực, chết vì đòn -> bv,
# ví 0₫ miễn viện phí, không tụt bụng khi đang nhiệm vụ (sàn 5) / người mới (sàn 40),
# pause+điện thoại không tụt bụng, save cũ fed=20 không bị phạt, Grap không bị đói
# chặn, B ở cổng bv: khám 50.000₫ -> máu 100 / khoẻ -> từ chối.
# (Test cũ code51 mã hoá "đói -> ngất -> cháo" nên viết lại theo spec mới.)
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/faint_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(sec){const n=Math.round(sec*60);for(let i=0;i<n;i++)__step(1/60)},
    stat(){const s=GH.player.state;return {money:s.money,hp:+s.health.toFixed(2),fed:+(s.fed||0).toFixed(2),
      st:+(s.stamina||0).toFixed(2),dead:!!s.dead,x:Math.round(s.x),z:Math.round(s.z)}},
    tp(x,z){GH.player.teleport(x,z,GH.player.state.heading||0);this.steps(.2)},
    life(){return GH.addons.find(a=>a.id==='life')},
    hosp(){return this.life().debug.hosp},
    inns(){return this.life().debug.inns},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    storyInfo(){return GH.story.debug.info()},
    startM(id){return GH.story.debug.start(id)},
    kill(){GH.player.state.health=0;this.steps(.1)},
    open(v){const p=GH.addons.find(a=>a.id==='phone');p.setOpen(v!==false)},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def js(g, expr):
    v = await g.js(expr)
    return json.loads(v) if isinstance(v, str) else v

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would pause the sim
    await g.js("PILOT.frames(2)")
    await js(g, "(()=>{const s=GH.player.state;s.money=200000;s.health=100;window.__T.open(false);return 1})()")
    # thể lực chỉ chạy khi đi bộ (30_player.js) — xuống xe nếu đang ngồi lên
    for _ in range(10):
        if await g.js("GH.player.state.onFoot?1:0"): break
        await g.js("PILOT.tapE()")
        await js(g, "window.__T.steps(.4)")
    # ---------- 6 (chạy ĐẦU TIÊN). người mới (chưa xong ch1m1): sàn 40 ----------
    r = await js(g, "(()=>{const info=window.__T.storyInfo();const s=GH.player.state;"
                    "s.fed=0.05;s.health=100;window.__T.steps(5);const a=window.__T.stat();return {done:info.done,a}})()")
    ck('6 người mới: bụng không bao giờ xuống dưới 40', 'ch1m1' not in r['done'] and r['a']['fed'] >= 40, r)
    # xong ch1m1 để các test fed=0 bên dưới dùng sàn 0/5 thay vì sàn 40
    await js(g, "(()=>{GH.story.debug.complete('ch1m1');window.__T.steps(2.5);return 1})()")
    # ---------- 1. mốc 70: nhắc MỘT lần, không phạt ----------
    r = await js(g, "(()=>{const s=GH.player.state;s.fed=69;s.health=100;window.__T.steps(3);"
                    "const a=window.__T.stat();window.__T.steps(3);const b=window.__T.stat();"
                    "return {a,b,ts:window.__T.toasts()}})()")
    n70 = sum('Bụng Minh kêu' in t for t in r['ts'])
    ck('1 mốc 70: đúng MỘT dòng nhắc, máu 100 giữ nguyên',
       n70 == 1 and r['a']['hp'] == 100 and r['b']['hp'] == 100, r)
    # ---------- 2. mốc 20: hết no — thể lực KHÔNG tự hồi (spec mới, không còn trần 25) ----------
    r = await js(g, "(()=>{const s=GH.player.state;s.fed=19.8;s.stamina=50;s.staminaLock=false;window.__T.steps(3);"
                    "const st=window.__T.stat();window.__T.steps(2);const st2=window.__T.stat();return {st,st2,ts:window.__T.toasts()}})()")
    ck('2 mốc 20: dòng "Đói rồi! Thể lực không tự hồi nữa. Bấm B ..."',
       any('Đói rồi!' in t and 'bấm b' in t.lower() for t in r['ts']), r)
    ck('2 fed<=20 -> thể lực đứng im (50 giữ nguyên sau 2s), không còn trần stMax',
       abs(r['st2']['st'] - 50) < 1.0 and abs(r['st2']['hp'] - 100) < 0.01, r)
    # ---------- 3. mốc 0: KHÔNG rút máu — thể lực tụt chậm 4/giây; ăn là dừng ----------
    r = await js(g, "(()=>{const s=GH.player.state;s.fed=0;s.health=100;s.stamina=100;window.__T.toasts();window.__T.steps(5);"
                    "const a=window.__T.stat();return {a,hp:s.health,rate:(100-a.st)/5,ts:window.__T.toasts()}})()")
    r3ts = r['ts']
    ck('3 fed=0: MÁU giữ 100 (đói không rút máu nữa)', r['hp'] == 100, r)
    ck('3 fed=0: thể lực tụt ~4 mỗi giây', 3.5 < r['rate'] < 4.5, r)
    r = await js(g, "(()=>{const d=window.__T.life().debug;const s=GH.player.state;"
                    "s.money=100000;const sn=d.snacks[0];const before=window.__T.stat();"
                    "d.buySnack(sn.id);window.__T.steps(20);const after=window.__T.stat();"
                    "window.__T.steps(20);const after2=window.__T.stat();return {sn,before,after,after2}})()")
    ck('3 ăn xong bụng vượt 0 -> máu đứng im',
       r['after2']['fed'] > 0 and abs(r['after']['hp'] - r['after2']['hp']) < 0.01, r)
    ck('3 dòng mốc 0 "Đói lả rồi! Thể lực đang tụt"',
       any('Đói lả rồi' in t and 'đang tụt' in t for t in r3ts + (await js(g, "window.__T.toasts()"))), r3ts)
    # ---------- 4. gục vì đòn/tai nạn -> bệnh viện, bụng >= 50, viện phí 45.000 ----------
    hosp = await js(g, "window.__T.hosp()")
    r = await js(g, "(()=>{const s=GH.player.state;s.money=50000;s.fed=0;s.health=0;window.__T.tp(300,200);"
                    "window.__T.steps(.2);const d=window.__T.stat();window.__T.steps(2.5);"
                    "const w=window.__T.stat();const ts=window.__T.toasts();"
                    "return {dead:d.dead,w,ts,hosp:window.__T.hosp()}})()")
    ck('4 máu 0 -> gục thật (không tự hồi)', r['dead'], r)
    ck('4 tỉnh ở cổng bệnh viện', abs(r['w']['x'] - r['hosp']['x']) < 15 and abs(r['w']['z'] - r['hosp']['z']) < 15, r)
    ck('4 dậy bụng >= 50 (80 nếu cao hơn)', r['w']['fed'] >= 50, r)
    ck('4 máu về 60, tiền 50000-45000', r['w']['hp'] == 60 and r['w']['money'] == 5000, r)
    ck('4 dòng "Tỉnh dậy ở bệnh viện. Viện phí 45.000₫" (không còn câu cháo vì đói)',
       any('Tỉnh dậy ở bệnh viện' in t and '45.000' in t for t in r['ts']) and not any('ngất xỉu' in t for t in r['ts']), r['ts'])
    await snap(g, 'faint_hosp')
    # ---------- 5. ví 0₫: viện phí 0 — miễn, ví không âm ----------
    r = await js(g, "(()=>{const s=GH.player.state;s.money=0;s.fed=0;s.health=0;window.__T.steps(.2);"
                    "window.__T.steps(2.5);const w=window.__T.stat();const ts=window.__T.toasts();return {w,ts}})()")
    ck('5 ví 0₫ -> miễn phí, ví không âm, bụng >= 50',
       r['w']['money'] == 0 and r['w']['hp'] == 60 and r['w']['fed'] >= 50, r)
    ck('5 dòng "May là lần này miễn phí."',
       any('miễn phí' in t for t in r['ts']), r['ts'])
    # ---------- 7. đang nhiệm vụ (đã biết chạy xe): sàn 5, không ngất ----------
    r = await js(g, "(()=>{const ok=window.__T.startM('ch3m11');const s=GH.player.state;"
                    "s.fed=0.05;s.health=100;window.__T.steps(30);"
                    "const a=window.__T.stat();const info=window.__T.storyInfo();"
                    "return {ok,fed:a.fed,hp:a.hp,dead:a.dead,cur:info.cur}})()")
    ck('7 trong nhiệm vụ: sàn 5, máu 100, không gục',
       r['ok'] and r['fed'] >= 4.9 and r['hp'] == 100 and not r['dead'], r)
    # ---------- 8. pause + điện thoại mở: bụng đứng im ----------
    r = await js(g, "(()=>{GH.story.debug.fail();window.__T.steps(.5);"
                    "const s=GH.player.state;s.fed=50;GH.state.paused=true;window.__T.steps(10);"
                    "const p1=window.__T.stat();GH.state.paused=false;window.__T.open(true);window.__T.steps(10);"
                    "const p2=window.__T.stat();window.__T.open(false);return {p1,p2}})()")
    ck('8 pause: bụng không tụt', abs(r['p1']['fed'] - 50) < 0.01, r)
    ck('8 điện thoại mở: bụng không tụt', abs(r['p2']['fed'] - 50) < 0.01, r)
    # ---------- 9. B ở cổng bệnh viện: khám 50.000₫ / khoẻ thì từ chối ----------
    r = await js(g, "(()=>{const h=window.__T.hosp();window.__T.tp(h.x,h.z+2);"
                    "const s=GH.player.state;s.health=50;s.money=60000;window.__T.toasts();"
                    "const ok=window.__T.life().debug.hospService();const a=window.__T.stat();"
                    "const ok2=window.__T.life().debug.hospService();const b=window.__T.stat();"
                    "const ts=window.__T.toasts();s.health=30;s.money=1000;window.__T.toasts();"
                    "window.__T.life().debug.hospService();const ts2=window.__T.toasts();return {ok,a,ok2,b,ts,ts2}})()")
    ck('9 khám: trả 50.000₫, máu 50->100', r['ok'] and r['a']['hp'] == 100 and r['a']['money'] == 10000, r)
    ck('9 đầy máu: "Khoẻ thế này thì về đi, nhường chỗ cho người khác."',
       any('nhường chỗ' in t for t in r['ts']) and r['b']['money'] == 10000, r)
    ck('9 thiếu tiền: không trừ, báo không đủ', any('Không đủ tiền' in t for t in r['ts2']), r['ts2'])
    # ---------- 10. Grap: đói cũng không chặn nhận đơn ----------
    r = await js(g, "(()=>{const gr=GH.addons.find(a=>a.id==='grab');const s=GH.player.state;"
                    "window.__T.tp(400,300);s.fed=5;s.money=200000;s.health=90;"
                    "if(s.vehicle)s.vehicle=null;s.onFoot=true;"
                    "const ds=gr.dests();const far=ds.filter(d=>!d.near&&d.fare>0)[0];"
                    "window.__T.toasts();const ok=far?gr.book(far.id):null;const st=gr.state;"
                    "if(ok)gr.cancel();return {n:ds.length,far:far&&far.id,ok,phase:st.phase,ts:window.__T.toasts()}})()")
    ck('10 đói + đủ tiền: Grap vẫn nhận đơn', r['n'] > 0 and r['ok'] is True and r['phase'] != 'idle', r)
    r = await js(g, "(()=>{const gr=GH.addons.find(a=>a.id==='grab');const s=GH.player.state;"
                    "s.fed=5;s.money=0;window.__T.toasts();const ds=gr.dests();"
                    "const far=ds.filter(d=>!d.near&&d.fare>0)[0];const ok=far?gr.book(far.id):null;"
                    "return {ok,ts:window.__T.toasts(),phase:gr.state.phase}})()")
    ck('10 ví 0₫: chặn vì CƯỚC (không phải vì đói) — đường ra còn qua việc khác',
       r['ok'] is False and any('Không đủ tiền' in t for t in r['ts']), r)
    # ---------- 11. nhà nghỉ Old Quarter gần (510,-181) ----------
    inns = await js(g, "window.__T.inns()")
    nb = min(inns, key=lambda n: (n['x'] - 510) ** 2 + (n['z'] + 181) ** 2)
    d = ((nb['x'] - 510) ** 2 + (nb['z'] + 181) ** 2) ** 0.5
    ck('11 có nhà nghỉ Old Quarter trong 120 m của (510,-181)', d < 120, (nb, round(d)))
    # ---------- 12. save cũ fed=20: tải lại không ngất tức thì ----------
    # Chặn trang cũ ghi đè save lúc unload (visibilitychange): chặn setItem key này,
    # rồi tự đặt giá trị old-save bằng gán tên-thuộc-tính của Storage.
    await g.js("(()=>{const orig=Storage.prototype.setItem;"
                    "Storage.prototype.setItem=function(k,v){if(k==='hanoi36_life')return;return orig.call(this,k,v)};"
                    "localStorage['hanoi36_life']=JSON.stringify({fed:20});return 1})()")
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("PILOT.frames(2)")
    r = await js(g, "(()=>{window.__T.steps(3);const s=window.__T.stat();return s})()")
    ck('12 save cũ fed=20: tải xong bụng ~20, máu 100, không gục',
       15 < r['fed'] <= 21 and r['hp'] > 95 and not r['dead'], r)
    inns2 = await js(g, "window.__T.inns()")
    nb2 = min(inns2, key=lambda n: (n['x'] - 510) ** 2 + (n['z'] + 181) ** 2)
    await js(g, "(()=>{window.__T.tp(%f,%f+8);return 1})()" % (nb2['x'], nb2['z'] + 8))
    await snap(g, 'faint_inn')

async def main(g):
    await run(g)
    p = sum(1 for _, ok in R if ok)
    print('== faint: %d/%d PASS' % (p, len(R)), flush=True)

if __name__ == '__main__':
    asyncio.run(main)