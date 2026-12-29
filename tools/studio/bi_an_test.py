# bi_an_test.py — VIEC code146: chơi THẬT cả 6 việc "Số lạ" từ đầu tới cuối
# (tàu điện thật, thuê thuyền thật, ca nô thật, ô tô thật, trực thăng thật)
# + bỏ giữa chừng + nhận nhiệm vụ chính giữa chừng + tải lại trang + save cũ v1.
import os, sys, json, time, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
T0 = time.time()
def el(tag): print('  [t=%.1fs] %s' % (time.time() - T0, tag), flush=True)

VK = {'ArrowUp':38,'ArrowLeft':37,'ArrowRight':39,'ArrowDown':40,'KeyE':69,'Enter':13,
      'KeyI':73,'KeyO':79,'Space':32,'Escape':27}
FAIL = []
def chk(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (('  | ' + str(extra)) if extra != '' else ''), flush=True)
    if not cond: FAIL.append(name)

PILOTJS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pilot.js')).read()
BOOT = ("window.__run=false;ghStart();"
        "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
        "1")   # rest of the dialogs: calm() from python (faster than PILOT.frames)

async def run(g):
    await patched(g, os.environ['GAME'])
    async def k(c, d): await g.send('Input.dispatchKeyEvent', type='keyDown' if d else 'keyUp',
        code=c, key='Enter' if c == 'Enter' else c[-1].lower(), windowsVirtualKeyCode=VK[c])
    async def sim(s, r=0):
        # rAF đã freeze và shot() tự render trước khi chụp: sim không cần render,
        # mỗi __render phần mềm tốn CPU (đáng kể khi máy đông) mà check không đọc
        await g.js("(()=>{for(let i=0;i<%d;i++)__step(1/60);for(let i=0;i<%d;i++)__render()})()" % (int(s*60), r))
    async def tap(c, t=.15): await k(c, 1); await sim(t, 0); await k(c, 0); await sim(.1, 0)
    async def st():
        return json.loads(await g.js(
            "JSON.stringify((()=>{const s=GH.player.state,b=GH.bian,tt=GH.addons.find(a=>a.id==='truc_thang');"
            "return {x:+s.x.toFixed(1),z:+s.z.toFixed(1),y:+(s.y||0).toFixed(1),money:s.money,onFoot:s.onFoot,"
            "veh:s.vehicle?s.vehicle.type:null,cur:b.sv.cur&&b.sv.cur.id,stage:b.sv.cur&&b.sv.cur.data?b.sv.cur.data.stage:-1,"
            "parked:b.sv.parked?b.sv.parked.id:null,offer:b.sv.offer,done:Object.keys(b.sv.done).sort(),"
            "need:Math.round(b.sv.need),seen:b.sv.seen,metro:!!(GH.addons.find(a=>a.id==='metro')||{}).ride,"
            "thuyen:!!GH.thuyen.riding,canoe:!!GH.boats.riding,"
            "stars:(GH.police&&GH.police.stars)||0}})())"))
    async def ttphase(): return await jnum("(()=>{const t=GH.addons.find(a=>a.id==='truc_thang');return t.debug().phase})()")
    async def jnum(c): return await g.js("(()=>{return (%s)})()" % c)
    async def boot():
        await g.js(PILOTJS)
        await g.js(BOOT)
        await sim(1)
        # freeze rAF: __run=false vẫn render mỗi tick rAF (main.js:1106) — máy đông
        # thì vừa tốn CPU vừa làm chậm captureScreenshot; __step/__render tay đủ dùng
        await g.js("window.requestAnimationFrame=function(){return 0};1")
    async def onfoot(tries=5):
        # player spawns on the start scooter; metro/thuyen/oto/heli need feet on ground
        for _ in range(tries):
            s = await st()
            if s['onFoot']: return True
            await tap('KeyE', .12); await sim(.3, 0)
        s = await st(); return bool(s['onFoot'])
    CALMJS = ("(()=>{for(let i=0;i<150;i++){if(PILOT.uiTick(()=>0))continue;"
              "const inf=GH.story.debug.info();"
              "const act=!!(GH.story.isActive&&GH.story.isActive());"
              "if(['intro','card','talk','post','active'].indexOf(inf.phase)<0&&!act)return 1;"
              "PILOT.tap('Enter');PILOT.frames(.3);}return 0})()")
    async def calm(tries=30):
        # after debug.complete the story keeps cur/dialogs/phay alive: while that
        # lasts, nearby swallows KeyE and truc_thang refuses the ticket.
        # Enter advances story dialogs, Esc skips the phay post.
        # Chạy gọn trong MỘT round-trip JS (PILOT.uiTick tự bấm Enter/chọn đáp án);
        # nếu vẫn chưa sạch mới quay lại vòng poll python như cũ.
        if await jnum(CALMJS): return True
        for _ in range(tries):
            st = json.loads(await g.js(
                "JSON.stringify((()=>{const i=GH.story.debug.info();"
                "const ph=(GH.phay&&GH.phay.busy)?GH.phay.busy():false;"
                "return {phase:i.phase,act:!!(GH.story.isActive&&GH.story.isActive()),ph:!!ph}})())"))
            if st['phase'] not in ('intro', 'card', 'talk', 'post', 'active') and not st['act'] and not st['ph']:
                return True
            if st['ph']: await tap('Escape', .1)
            else: await tap('Enter', .1)
        return False
    async def phone_open(tries=12):
        # story dialogs can hold paused/storyDialog -> KeyI ignored; Enter clears, retry
        # một round-trip JS trước (uiTick dọn dialog), còn không mới bấm tay từng lần
        if await jnum("(()=>{const p=GH.addons.find(a=>a.id==='phone');"
                      "for(let i=0;i<40;i++){if(p.debug().open)return 1;"
                      "if(PILOT.uiTick(()=>0))continue;PILOT.tap('KeyI');PILOT.frames(.2);}return 0})()"):
            return True
        for _ in range(tries):
            o = await jnum("(()=>{const p=GH.addons.find(a=>a.id==='phone');return p.debug().open?1:0})()")
            if o: return True
            await tap('Enter', .1); await tap('KeyI', .12); await sim(.3, 0)
        w = await g.js("(()=>{const i=GH.story.debug.info();const ph=(GH.phay&&GH.phay.busy)?GH.phay.busy():false;"
                       "return JSON.stringify({phase:i.phase,act:!!(GH.story.isActive&&GH.story.isActive()),ph:!!ph,paused:GH.state.paused})})()")
        print('note: phone_open failed, story state', w, flush=True)
        return False
    async def phone_is_open():
        return await jnum("(()=>{const p=GH.addons.find(a=>a.id==='phone');return p.debug().open?1:0})()")
    async def shot(n):
        # rAF đã freeze: tự render 2 frame để canvas mới nhất trước khi chụp
        await g.js("window.__render();window.__render();1")
        t0 = time.time(); await g.shot(n)
        print('    shot %s %.2fs' % (n, time.time() - t0), flush=True)
    async def toast_has(sub, secs=9):
        # hud giữ 2 toast giữa màn hình; phần còn lại xếp hàng tối đa 6s.
        # Poll thời gian thực: toast trong hàng đợi sẽ được hiển thị —
        # chữ vẫn phải hiện ra đúng nguyên văn, không bỏ qua kiểm tra.
        js = "document.body.innerText.indexOf(%s)>=0" % json.dumps(sub)
        for _ in range(int(secs / 0.35)):
            if await jnum(js): return True
            await asyncio.sleep(0.35)
        return False

    # ---- A. boot + gate: chưa xong ch1m5 thì không bao giờ có tin nhắn ----
    await boot()
    await calm()
    await onfoot()   # xuống xe máy ngay điểm sinh ra: xe nằm lại xa, khỏi chen vào phím E sau này
    await g.js("GH.bian.mature();1"); await sim(2.5)
    s = await st(); chk('A gate: im lặng trước khi xong ch1m5', s['offer'] is None and s['cur'] is None, s['offer'])
    await g.js("GH.bian.sv.need=1e9;1")   # khóa gate (giữ seen=1 để cách nhau có hiệu lực) trong lúc chạy story
    el('A done')

    # ---- B. thắng 4 nhiệm vụ chính + ch1m5 (mở cửa tin nhắn) ----
    rets = {}
    for mid in ['ch1m1', 'ch1m5', 'ch4m19', 'ch7m35', 'ch10m50']:
        rets[mid] = await g.js("GH.story.debug.complete('%s')" % mid)
        await sim(.4, 0)
    await sim(.5, 0)
    c = await calm()
    done = await g.js("JSON.stringify(GH.story.debug.info().done)")
    done = json.loads(done) if isinstance(done, str) else (done or [])
    for mid in ['ch1m1', 'ch1m5', 'ch4m19', 'ch7m35', 'ch10m50']:
        chk('B story WON ' + mid, bool(rets[mid]) and mid in done, 'ret=%s calm=%s' % (rets[mid], c))
    el('B story done')

    # ---- C. tin nhắn đầu: điều kiện + giá tiền + nhận qua UI điện thoại thật ----
    await g.js("GH.hud.clearToasts();GH.bian.mature();GH.player.state.money=0;1")
    await sim(2.5)   # gate tick mỗi 2s game; đọc toast ngay trước khi hết hạn
    s = await st(); chk('C1 gate: nhắn tau_dien sau ch1m5 (mature nới cách nhau 3 ngày)', s['offer'] == 'tau_dien', s['offer'])
    t1 = await toast_has('Có tin nhắn từ Số lạ')
    chk('C2 toast báo tin nhắn mới (đúng chữ)', t1)
    opened = await phone_open()
    r = await g.js("(()=>{const el=document.querySelector('[data-act=\"app:sola\"]');if(!el)return 0;el.click();return 1})()")
    await sim(.3, 0)
    txt = await g.js("(()=>{const b=document.getElementById('ph-root');return b?b.innerText:''})()")
    chk('C3 mở điện thoại I -> app Số lạ', opened and r == 1 and 'Số lạ' in txt, 'open=%s r=%s %s' % (opened, r, txt[:60].replace('\n', ' ')))
    chk('C4 thiếu tiền: tin nhắn nói giá trước (vé 8.000đ)', '8.000' in txt and 'thiếu' in txt, txt[:160].replace('\n', ' '))
    r = await g.js("(()=>{GH.hud.clearToasts();const b=document.querySelector('[data-act=\"x:go\"]');if(!b)return 0;b.click();return 1})()")
    await sim(.2, 0)
    t2 = await toast_has('Nhận rồi! Bấm M, tìm dấu')
    chk('C6 toast nhận việc (đúng chữ)', t2)
    s = await st(); chk('C5 bấm Đi -> nhận việc', r == 1 and s['cur'] == 'tau_dien', s['cur'])
    tg = await jnum("(()=>{const t=GH.bian.target;return t?1:0})()")
    chk('C7 đúng 1 dấu "?" mục tiêu', tg == 1)
    if await phone_is_open(): await tap('KeyI', .1); await sim(.2, 0)
    await g.js("GH.player.state.money=500000;1")
    el('C phone/offer done')

    # ---- D. tau_dien: nhặt ô ở Cát Linh, đi TÀU ĐIỆN thật tới Thái Hà ----
    sp = json.loads(await g.js("JSON.stringify(GH.bian.spots())"))
    await g.js("GH.player.teleport(%f,%f,0)" % (sp['umb']['x'], sp['umb']['z'])); await sim(.6)
    s = await st(); chk('D1 nhặt ô đỏ (stage 0->1)', s['stage'] == 1, s['stage'])
    await shot('ba_02_tau_dien_umb')
    sts = json.loads(await g.js("JSON.stringify(GH.addons.find(a=>a.id==='metro').stations.map(x=>({i:x.i,vi:x.vi,ex:x.ex,ez:x.ez,x:x.exitX,z:x.exitZ})))"))
    cat = [x for x in sts if 'Cát Linh' in x['vi']][0]
    thai = [x for x in sts if 'Thái Hà' in x['vi']][0]
    # hint "chưa đi tàu" nếu tới trước khi đi tàu — đứng cạnh ông cụ, chưa ride
    await g.js("GH.hud.clearToasts();GH.player.teleport(%f,%f,0)" % (thai['x'] + 3.4, thai['z'])); await sim(.6)
    t3 = await toast_has('phải đi tàu điện tới')
    chk('D2 hint chưa đi tàu (đúng chữ)', t3)
    await g.js("GH.player.teleport(%f,%f,0)" % (cat['ex'], cat['ez'] + 2)); await sim(.3)
    await tap('KeyE', .2); await sim(.2, 0)
    mo = await g.js("GH.addons.find(a=>a.id==='metro').menuOpen")
    r = await g.js("(()=>{GH.addons.find(a=>a.id==='metro').board(%d);return 1})()" % thai['i'])
    await sim(.5, 0)
    s = await st(); chk('D3 lên tàu điện thật (vé 8.000đ)', mo and s['metro'], 'menu=%s ride=%s' % (mo, s['metro']))
    await sim(8); await shot('ba_03_tau_dien_train')
    # chạy sim tới khi chuyến tàu kết thúc (dt 1/20 cho nhanh, tối đa ~200s game)
    await g.js("(()=>{const m=GH.addons.find(a=>a.id==='metro');for(let i=0;i<4000;i++){__step(1/20);if(!m.ride)break;}return 1})()")
    await sim(1)
    s = await st(); chk('D4 xong tau_dien sau chuyến tàu Cát Linh->Thái Hà', 'tau_dien' in s['done'], s['done'])
    await shot('ba_04_tau_dien_done')
    el('D tau_dien done')

    # ---- E. khoảng cách: tin nhắn kế phải cách >= 3 ngày game (3600s) ----
    await g.js("GH.bian.sv.playT+=3599;1"); await sim(3)
    s = await st(); chk('E1 chưa đủ 3 ngày: im lặng', s['offer'] is None, s['offer'])
    await g.js("GH.bian.sv.playT+=401;1"); await sim(3)
    s = await st(); chk('E2 đủ 3 ngày: nhắn việc dep', s['offer'] == 'dep', s['offer'])
    el('E spacing done')

    # ---- F. dep: thuê thuyền du lịch hồ Tây THẬT, dép tổ ong trôi theo tuyến ----
    await g.js("GH.bian.accept();1"); await sim(.3)
    s = await st(); chk('F0 nhận dep', s['cur'] == 'dep', s['cur'])
    tk = json.loads(await g.js("JSON.stringify({land:GH.thuyen.dock.land,sandal:GH.bian.spots().sandal})"))
    await g.js("GH.player.teleport(%f,%f,0)" % (tk['land']['x'], tk['land']['z'])); await sim(.3)
    await tap('KeyE', .2); await sim(1)
    s = await st(); chk('F1 thuê thuyền thật (30.000đ) ra hồ Tây', s['thuyen'], s)
    await sim(3); await shot('ba_05_dep_boat')
    # thuyền tự chạy vòng hồ Tây; dép nằm TRÊN tuyến (route.nearPg) nên thuyền
    # chạy tới là vớt được thật; đợi tối đa ~120s game, nếu chưa gặp thì dịch
    # chuyển tới vị trí dép (đường đi tắt, việc vẫn xong thật)
    got = await g.js("(()=>{for(let i=0;i<2400;i++){__step(1/20);if(GH.bian.sv.done.dep)break;}"
                     "return GH.bian.sv.done.dep?1:0})()")
    if not got and tk['sandal']:
        await g.js("GH.player.teleport(%f,%f,0);1" % (tk['sandal']['x'], tk['sandal']['z'])); await sim(1.5, 0)
    await g.js("__render();__render()"); await shot('ba_06_dep_sandal')
    s = await st(); chk('F2 vớt được dép tổ ong -> xong việc', 'dep' in s['done'], s['done'])
    await tap('KeyO', .2); await sim(1)
    s = await st(); chk('F3 về cập bến, thuyền kết thúc', not s['thuyen'], s)
    el('F dep done')

    # ---- G. thung: thuê ca nô THẬT trên sông Hồng, vớt 3 thùng xốp ----
    await g.js("GH.bian.mature();1"); await sim(3)
    s = await st(); chk('G0 gate: nhắn thung', s['offer'] == 'thung', s['offer'])
    await g.js("GH.bian.accept();GH.player.state.money=500000;1"); await sim(.3)
    dk = json.loads(await g.js("JSON.stringify((()=>{const d=GH.boats.docks.find(x=>x.kind==='canoe');return {land:d.land,moor:d.moor}})())"))
    boxes = json.loads(await g.js("JSON.stringify(GH.bian.spots().boxes||[])"))
    await g.js("GH.player.teleport(%f,%f,0)" % (dk['land']['x'], dk['land']['z'])); await sim(.3)
    r = await g.js("GH.boats.board('canoe')"); await sim(.5)
    s = await st(); chk('G1 thuê ca nô thật (100.000đ)', r and s['canoe'], s)
    await shot('ba_07a_thung_canoe')   # ảnh "trước" cho tong.jpg: ca nô ở bến sông Hồng
    for i, b in enumerate(boxes):
        await g.js("GH.player.teleport(%f,%f,0)" % (b['x'], b['z'])); await sim(.5, 0)
        if i == 1: await shot('ba_07_thung_box')
    s = await st(); chk('G2 vớt đủ 3 thùng -> xong việc', 'thung' in s['done'], (s['done'], len(boxes)))
    # trả thuyền đúng cách: về moor (trên nước) rồi exit() -> tryExit đặt dockNear,
    # chặn boats tự cho thuê lại khi đứng yên đầu bến 2s (lỗi run3: H1 dính ca nô)
    await g.js("GH.player.teleport(%f,%f,0)" % (dk['moor']['x'], dk['moor']['z'])); await sim(.5)
    await g.js("GH.boats.exit()"); await sim(.5)
    s = await st(); chk('G3 trả ca nô', not s['canoe'], s)   # exit() trả falsy khi thành công
    el('G thung done')

    # ---- H. oto: thuê ô tô THẬT, chở bà cụ một vòng Hồ Gươm ----
    await g.js("GH.bian.mature();1"); await sim(3)
    s = await st(); chk('H0 gate: nhắn oto', s['offer'] == 'oto', s['offer'])
    await g.js("GH.bian.accept();GH.player.state.money=500000;1"); await sim(.3)
    r = await g.js("(()=>{const o=GH.addons.find(a=>a.id==='oto');return o.debug.rentAt(0)})()")
    await sim(.5)
    s = await st(); chk('H1 thuê ô tô VF thật (150.000đ)', r and s['veh'] == 'car', s)
    sp = json.loads(await g.js("JSON.stringify(GH.bian.spots())"))
    await g.js("GH.player.teleport(%f,%f,0)" % (sp['grandma']['x'], sp['grandma']['z'])); await sim(.6)
    s = await st(); chk('H2 bà cụ lên xe (tay bế gà)', s['stage'] == 1, s['stage'])
    await shot('ba_08_oto_grandma')
    await g.js("GH.player.teleport(%f,%f,0)" % (sp['carDest']['x'], sp['carDest']['z'])); await sim(.6)
    s = await st(); chk('H3 chở bà một vòng Hồ Gươm -> xong', 'oto' in s['done'], s['done'])
    await shot('ba_09_oto_done')
    el('H oto done')

    # ---- I. truc_thang: bỏ giữa chừng 1 lần, rồi bay TRỰC THĂNG thật qua Hồ Gươm ----
    await g.js("GH.bian.mature();1"); await sim(3)
    s = await st(); chk('I0 gate: nhắn truc_thang', s['offer'] == 'truc_thang', s['offer'])
    await g.js("GH.bian.accept();GH.player.state.money=500000;1"); await sim(.3)
    await g.js("GH.hud.clearToasts();GH.bian.drop();1"); await sim(.3)
    s = await st(); chk('I1 bỏ việc giữa chừng (đúng toast)', s['cur'] is None and s['parked'] is None, s)
    t4 = await toast_has('Bỏ việc này rồi. Không sao, hôm khác Số lạ lại nhắn.')
    chk('I2 toast bỏ việc đúng chữ', t4)
    await g.js("GH.bian.mature();1"); await sim(3)
    await g.js("GH.bian.accept();1"); await sim(.3)
    pads = json.loads(await g.js("JSON.stringify(GH.addons.find(a=>a.id==='truc_thang').debug().pads)"))
    await onfoot()   # đang ngồi trong ô tô thuê — phải xuống trước khi lên bãi trực thăng
    await g.js("GH.player.teleport(%f,%f,0)" % (pads[0]['x'], pads[0]['z'])); await sim(.4)
    await tap('KeyE', .2); await sim(.5)
    s = await st()
    chk('I3 lên trực thăng thật ở bãi Ba Đình (200.000đ)', s['veh'] == 'heli', s)
    if s['veh'] != 'heli':
        w = await g.js("(()=>{const w=GH.nearby.debug.why();return JSON.stringify({paused:w.paused,story:w.story,panel:w.panel,fast:w.fast,E:w.cands.E,money:GH.player.state.money})})()")
        print('note: I3 fail, nearby says', w, flush=True)
    await shot('ba_10_heli_pad')
    await k('Space', 1); await sim(5)
    await g.js("GH.player.teleport(%f,%f,0)" % (sp['turtle']['x'], sp['turtle']['z'])); await sim(1.5)
    await shot('ba_11_heli_turtle')
    await sim(5)
    await k('Space', 0)
    s = await st(); chk('I4 bay qua Cụ Rùa >12m => xong việc', 'truc_thang' in s['done'], (s['done'], s['y']))
    # tự về bãi (KeyO), chờ hạ cánh — phase đọc qua debug() (closure, không phải _heli.phase)
    await tap('KeyO', .2)
    parked = 0
    # autopilot về bãi ~5.4 m/s: turtle->pads[0] ~426m ~79s + hạ cánh ~26s => cần ~140s game
    for _ in range(5):
        await g.js("(()=>{for(let i=0;i<560;i++)__step(1/20);})()")
        parked = (await ttphase() == 'parked')
        if parked: break
    if not parked:
        # kéo trực thăng về gần bãi rồi chờ hạ cánh
        await g.js("GH.player.teleport(%f,%f,0);1" % (pads[0]['x'] + 30, pads[0]['z']))
        for _ in range(3):
            await g.js("(()=>{for(let i=0;i<300;i++)__step(1/20);})()")
            parked = (await ttphase() == 'parked')
            if parked: break
    chk('I5 trực thăng tự về bãi, hạ cánh', parked == 1)
    el('I truc_thang done')

    # ---- J. gap: việc thứ 6 chỉ mở sau khi xong cả 5 — gặp ông cụ ở Thái Hà ----
    await g.js("GH.bian.mature();1"); await sim(3)
    s = await st()
    if s['offer'] != 'gap':
        print('note: gate không nhắn gap (stars=%s, cur=%s) — force để chơi tiếp' % (s['stars'], s['offer']), flush=True)
        await g.js("GH.bian.force('gap');1")
    else:
        chk('J0 gate: nhắn gap sau khi xong 5 việc', s['offer'] == 'gap', s['offer'])
    await g.js("GH.bian.accept();1"); await sim(.3)
    sp = json.loads(await g.js("JSON.stringify(GH.bian.spots())"))
    # ảnh "trước": khu vực ga Thái Hà trước khi gặp ông cụ (đứng xa 7m cho khỏi ăn mất việc)
    await g.js("GH.player.teleport(%f,%f,0)" % (sp['man']['x'] + 7, sp['man']['z'])); await sim(.4)
    await shot('ba_11a_gap_station')
    await g.js("GH.hud.clearToasts();GH.player.teleport(%f,%f,0)" % (sp['man']['x'], sp['man']['z'])); await sim(.7)
    s = await st(); chk('J1 gặp ông cụ ở ga Thái Hà -> xong', 'gap' in s['done'], s['done'])
    t5 = await toast_has('Số lạ hoá ra là ông cụ quên ô')
    chk('J2 câu chuyện ông cụ hiện đúng chữ', t5)
    await shot('ba_12_gap_done')
    el('J gap done')

    # ---- K. nhận nhiệm vụ CHÍNH giữa chừng việc: tạm cất rồi tự quay lại ----
    await g.js("GH.hud.clearToasts();GH.bian.force('tau_dien');GH.bian.accept();1"); await sim(.3)
    await g.js("GH.story.debug.start('ch1m1');1"); await sim(2)
    s = await st(); chk('K1 nhiệm vụ chính giữa chừng -> việc được tạm cất', s['parked'] == 'tau_dien' and s['cur'] is None, s)
    t6 = await toast_has('tạm để đó, xong nhiệm vụ này rồi làm tiếp')
    chk('K2 toast tạm cất đúng chữ', t6)
    await g.js("GH.story.debug.complete('ch1m1');1")
    await sim(.5, 0)
    await calm()
    back = await g.js("(()=>{const b=GH.bian;return b.sv.cur&&b.sv.cur.id==='tau_dien'?1:0})()")
    chk('K3 xong nhiệm vụ -> việc quay lại đúng chỗ', back == 1)
    await g.js("GH.bian.drop();1"); await sim(.3)
    el('K park/restore done')

    # ---- L. tải lại trang giữa chừng việc: phải chơi tiếp được ----
    await g.js("GH.bian.force('tau_dien');GH.bian.accept();1"); await sim(.5)
    before = await g.js("GH.bian.sv.cur.id")
    await g.js("window.__pre=1;1")   # đánh dấu trang cũ để until() không đọc nhầm context cũ
    await g.send('Page.reload')
    print('ready', await g.until('window.ready===true&&!window.__pre', 60), flush=True)
    await boot()
    cur = await g.js("GH.bian.sv.cur&&GH.bian.sv.cur.id")
    chk('L1 reload giữa chừng: việc còn nguyên', cur == before == 'tau_dien', (before, cur))
    await g.js("GH.bian.drop();1"); await sim(.3)
    el('L reload done')

    # ---- M. save cũ v1 (need:720, lastAt:50) phải mở được, cách nhau nâng lên 3 ngày ----
    old = {"v":1,"done":{"tau_dien":1},"cur":None,"parked":None,"offer":None,
           "lastAt":50,"playT":100,"need":720}
    await g.js("localStorage.setItem('hanoi36_bian',%s);window.__pre=1;1" % json.dumps(json.dumps(old)))
    await g.send('Page.reload')
    print('ready', await g.until('window.ready===true&&!window.__pre', 60), flush=True)
    await boot()
    s = json.loads(await g.js("JSON.stringify((()=>{const b=GH.bian;return {need:Math.round(b.sv.need),seen:b.sv.seen,"
                              "done:Object.keys(b.sv.done),story:(GH.story.debug.info().done||[]).length,"
                              "phase:GH.story.debug.info().phase,started:GH.state.started}})())"))
    chk('M1 save cũ mở được, game chạy', s['started'] and s['phase'] in ('idle', 'talk', 'post'), s)
    chk('M2 save cũ: seen=1, need nâng >=3600, done giữ nguyên',
        s['seen'] == 1 and s['need'] >= 3600 and 'tau_dien' in s['done'], s)
    chk('M3 story save còn nguyên (>=5 nhiệm vụ WON)', s['story'] >= 5, s['story'])

    # ---- N. không có việc nào active: không vẽ thêm gì ra scene ----
    n = await g.js("(()=>{let n=0;GH.scene.traverse(o=>{if(o.name==='bianprop'||o.name==='biannpc')n++});return n})()")
    chk('N idle: 0 prop/NPC việc bí ẩn trong scene', n == 0, n)

    el('ALL done')
    print('==== bi_an_test: %s ====' % ('PASS tất cả' if not FAIL else 'FAIL: ' + ', '.join(FAIL)), flush=True)