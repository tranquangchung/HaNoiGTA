"""goat_test.py — cảnh m9 "GOAT là ai?": đi đủ 5 lượt như người chơi thật,
chụp ảnh mỗi lượt + đoạn thắng + đoạn thua, kiểm camera trở lại và vật dọn sạch.
Game chạy THẬT (rAF, không set window.__run=false) để ảnh có hình.

Env: GOAT=win (mặc định) | GOAT=lose — chạy một nhánh trong mỗi lần chạy
(90 s budget). OUT chứa goat_turn1..5 (.png GL, glsnap cho nhanh) và các
.jpg khác: goat_win_*, goat_lose_*, ...
Vòng 3 (VIEC): GFX=low|high chỉnh chất lượng đồ hoạ trước khi chụp;
AP=0|1|2 đổi vị trí người chơi khi bấm Q (3 vị trí Minh đứng khác nhau).
Kiểm thêm: camera sạch chắn (H.strict), Minh đứng cạnh bàn, không người đi
bộ nào còn trong 6 m quanh camera khi diễn, crowd hiện lại sau khi dọn cảnh."""
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

_T0 = time.time()
def _el(): return '%.1fs' % (time.time() - _T0)   # chẩn đoán 90 s budget

GOAT = os.environ.get('GOAT', 'win')
GFX = os.environ.get('GFX', '')          # '' | 'low' | 'high'
AP = int(os.environ.get('AP', '0'))      # 0..2 — hướng tiếp cận bà Tư khi bấm Q
APPOS = [(3, 3), (-3, 3), (3, -3)]       # toạ độ đặt người so với bà Tư
GOAT_H = "GH.addons.find(a=>a.id==='goat_scene')"

async def wait_js(g, expr, t=20):
    end = time.time() + t
    while time.time() < end:
        v = await g.js(expr)
        if v is True:
            return True
        if isinstance(v, str) and v.startswith('JSERR'):
            print('JSERR', v[:200])
        await asyncio.sleep(0.2)
    return False

SCENE_ON = "GH.addons.some(a=>a.id==='goat_scene')"
CAM_GOAT = "!!(GH.freeCam && GH.freeCam.goat)"
# đếm người đi bộ (crowd) còn HIỆN trong 6 m quanh camera hoặc chắn hành lang
# camera→bàn — trong lúc cảnh diễn phải bằng 0 (goat_scene ẩn từng khung)
PED_NEAR = """(()=>{const A=GH.addons.find(a=>a.id==='goat_scene');const HH=A&&A.H;
if(!HH||!HH.camP||!HH.sp)return -1;
const cr=GH.crowd&&GH.crowd.cr;if(!cr||!cr.entries)return 0;
const cam=HH.camP,tx=HH.sp.x,tz=HH.sp.z;
const vx=tx-cam[0],vz=tz-cam[2];const L2=vx*vx+vz*vz||1;
let n=0;
for(const e of cr.entries){const g=e.char&&e.char.group;
if(!g||!g.visible||typeof e.x!=='number')continue;
const sx=e.x-tx,sz=e.z-tz;
if(sx*sx+sz*sz<6.8){n++;continue;}
const dx=e.x-cam[0],dz=e.z-cam[2];
if(dx*dx+dz*dz<36){n++;continue;}
const t=(dx*vx+dz*vz)/L2;
if(t>0&&t<1){const px=dx-t*vx,pz=dz-t*vz;if(px*px+pz*pz<2.9)n++;}}
return n;})()"""
# đếm người đi bộ còn hiện quanh người chơi sau khi dọn cảnh (crowd tự hiện lại)
PED_NEAR_PLAYER = """(()=>{const cr=GH.crowd&&GH.crowd.cr;if(!cr)return -1;
const s=GH.player.state;let n=0;
for(const e of cr.entries){const g=e.char&&e.char.group;
if(!g||!g.visible||typeof e.x!=='number')continue;
const dx=e.x-s.x,dz=e.z-s.z;if(dx*dx+dz*dz<400)n++;}
return n;})()"""

async def ped_near_cam(g):
    v = await g.js(PED_NEAR)
    assert isinstance(v, int) and v >= 0, 'không đọc được crowd entries: %r' % v
    return v

async def crowd_restored(g):
    """sau khi dọn cảnh: chờ một physics step rồi crowd phải hiện lại người gần"""
    await asyncio.sleep(0.6)
    n = await g.js(PED_NEAR_PLAYER)
    assert isinstance(n, int) and n > 0, 'crowd không hiện lại người đi bộ (n=%r)' % n

async def glsnap(g, name):
    """chụp framebuffer GL trực tiếp qua window.__captureRaw(): một round-trip
    CDP rồi lưu, không trễ như Page.captureScreenshot (máy đông vài giây khiến
    outro 6.5 s biến mất trước khi kịp chụp). Ảnh .png không có lớp thoại DOM."""
    import base64
    from PIL import Image
    s = json.loads(await g.js("(()=>{const r=window.__captureRaw();"
                              "return JSON.stringify({w:r.w,h:r.h,b64:r.b64});})()"))
    Image.frombytes('RGB', (s['w'], s['h']), base64.b64decode(s['b64'])) \
        .save(os.environ.get('OUT', '.') + '/' + name + '.png')

async def start_mission(g):
    """giả định game đã start: load lại chương, teleport bộ đi bộ tới bà Tư, bấm Q"""
    ALLT = json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)))"))
    prev = ALLT[:ALLT.index('ch2m9')]
    await g.js("GH.story.debug.load({introSeen:true,done:%s}); void 0" % json.dumps(prev))
    await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    # đặt người + xe ngay cạnh bà Tư rồi xuống xe (nearGiver cần onFoot);
    # AP đổi hướng tiếp cận → minhLocal chọn 3 vị trí Minh đứng khác nhau
    ox, oz = APPOS[AP % 3]
    # Race khi REPLAY (chạy start_mission lần 2 trong cùng một phiên): vừa thắng
    # ch2m9 xong, story đã spawn giver của nhiệm vụ kế (ch2m10 — Lớp trưởng, vòng
    # hồ Gươm ~(-215,149)); debug.load chưa kịp đổi giverDef → giverPos cũ không
    # null, code cũ teleport nhầm ra hồ. giverDef+giverSpot set nguyên tử
    # (story.js:1577-1578) nên chờ đúng danh tính: giver==='ch2m9'.
    okq = await wait_js(g, "(function(){const i=GH.story.debug.info();"
                           "return i.giver==='ch2m9'&&i.giverPos!=null;})()", 20)
    assert okq, 'giver ch2m9 (bà Tư) không xuất hiện sau load'
    await g.js("""(()=>{const q=GH.story.debug.info().giverPos;const P=GH.player;
P.state.x=q.x+%d;P.state.z=q.z+%d;P.state.y=0;P.state.speed=0;P.state.vx=P.state.vz=0;
const v=P.state.vehicle;if(v){v.state.x=q.x+%d;v.state.z=q.z+%d;v.state.speed=0;v.state.vx=v.state.vz=0;}})()""" % (ox, oz, ox, oz))
    for _ in range(10):
        __ = await g.js("GH.story.debug.info().nearGiver")
        if __ is True:
            break
        await g.js("PILOT.tapE(); for(let i=0;i<30;i++)__step(1/60); void 0")
        await asyncio.sleep(0.2)
    okng = await wait_js(g, "GH.story.debug.info().nearGiver===true", 10)
    if not okng:   # chẩn đoán: khoảng cách, onFoot, dead, phase, giverPos
        dg = json.loads(await g.js("(()=>{const i=GH.story.debug.info(),s=GH.player.state;"
          "return JSON.stringify({d:i.giverPos?Math.hypot(s.x-i.giverPos.x,s.z-i.giverPos.z):-1,"
          "ng:i.nearGiver,of:!!s.onFoot,dead:!!s.dead,ph:i.phase,x:+s.x.toFixed(1),z:+s.z.toFixed(1),"
          "gx:i.giverPos?+i.giverPos.x.toFixed(1):-9,gz:i.giverPos?+i.giverPos.z.toFixed(1):-9});})()"))
        print('NEARGIVER diag:', dg, flush=True)
    assert okng, 'không tới được bà Tư'
    await g.js("PILOT.tap('KeyQ'); void 0")
    # bấm Enter qua intro thoại; mission bắt đầu khi phase=active HOẶC câu hỏi
    # đầu tiên hiện (asking=true) — goatAsk mở panel ngay khi init, lúc đó phase
    # vẫn là 'talk' nên không thể chờ riêng 'active'
    assert await wait_js(g, "(async()=>{for(let i=0;i<300;i++){const f=GH.story.debug.info();const s=GH.story.debug.state()||{};if(f.phase==='active'||s.asking===true)return true;PILOT.frames(0.2);PILOT.tap('Enter');await new Promise(r=>setTimeout(r,25));}return false})()", 30), 'không bắt đầu được mission (không active, không asking)'
    assert await wait_js(g, SCENE_ON, 5), 'cảnh goat_scene không được mount'
    assert await wait_js(g, CAM_GOAT, 5), 'freeCam không bật'
    # VIEC vòng 3 #1: mọi tia camera→đầu/ngực/chân 4 người + bàn + Minh sạch
    strict = await g.js("(%s.H||{}).strict===true" % GOAT_H)
    assert strict, 'camera không tìm được góc sạch chắn (H.strict=false)'
    # VIEC vòng 3 #2: Minh đứng cạnh bàn (đã teleport), quay về hai fan
    mh = json.loads(await g.js("JSON.stringify((%s.H||{}).minh||null)" % GOAT_H))
    assert mh, 'H.minh không được set'
    dmin = await g.js("(()=>{const H=%s.H;const s=GH.player.state;"
                      "return Math.hypot(s.x-H.minh.world[0],s.z-H.minh.world[1]);})()" % GOAT_H)
    assert dmin < 0.6, 'Minh không đứng tại vị trí cạnh bàn (lệch %.2f m)' % dmin
    # chờ khung hình đầu tiên chạy hideCrowd rồi mới kiểm (headless vài fps)
    assert await wait_js(g, "(" + PED_NEAR + ")===0", 6), 'người đi bộ không được ẩn khỏi quanh camera'
    near = await ped_near_cam(g)
    assert near == 0, 'còn %s người đi bộ trong 6 m quanh camera khi cảnh diễn' % near
    print('START ok — scene mounted, cam sạch (strict), Minh cạnh bàn %s, AP=%d' % (mh['local'], AP))

async def to_giver_and_start(g):
    await g.js('ghStart()')
    if GFX:   # VIEC vòng 3: kiểm cả đồ hoạ thấp lẫn cao
        q = await g.js("(GH.addons.find(a=>a.id==='perf')||{setQuality:function(){return 'no-perf';}}).setQuality('%s')||'ok'" % GFX)
        print('quality:', GFX, '->', q)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await start_mission(g)

async def pick(g, worst, enter=True):
    """bấm 1 lựa chọn: worst=False theo okIdx, worst=True theo worstIdx.
    enter=False: không bấm Enter đóng thoại (dùng khi cần chụp outro ngay)."""
    idx = 'worstIdx' if worst else 'okIdx'
    ok = await wait_js(g, "(GH.story.debug.state()||{}).asking===true", 15)
    assert ok, 'lượt hỏi không hiện (asking)'
    # story.js chỉ nhận phím số khi panel lựa chọn thực sự hiện (typewriter gõ chữ
    # rồi cần Enter qua từng dòng) — như PILOT.uiTick: Enter tới khi ch hiện, rồi Digit.
    # Cả vòng chạy trong trang để khỏi tốn round-trip CDP (budget 90 s).
    r = await g.js("""(async()=>{const I='%s';
      for(let i=0;i<400;i++){
        const s=GH.story.debug.state()||{};
        if(s.asking!==true) return 'done';
        const u=PILOT.ui();
        if(u.dlg&&u.dlg.ch&&u.dlg.ch.length){PILOT.tap('Digit'+(s[I]+1));return 'picked'}
        PILOT.frames(0.1);PILOT.tap('Enter');
        await new Promise(r=>setTimeout(r,30));
      }
      return 'timeout'})()""" % idx)
    assert r in ('picked', 'done'), 'không trả lời nổi lượt hỏi: %s' % r
    if not enter:
        return
    # bà Tư góp câu (baTu) / thoại kết → Enter cho qua
    r2 = await g.js("""(async()=>{for(let i=0;i<300;i++){
        if(GH.story.debug.info().phase!=='talk') return true;
        PILOT.tap('Enter');await new Promise(r=>setTimeout(r,60));}
      return false})()""")
    assert r2, 'thoại sau khi chọn không đóng'

MODES = ['slam', 'pointMe', 'pointBoth', 'jump', 'faceMinh']  # động tác mỗi lượt

async def mode_of(g):
    return await g.js("(%s.H||{}).mode" % GOAT_H)

async def win_run(g):
    await to_giver_and_start(g)
    await asyncio.sleep(0.5)   # đập bàn (cửa sổ 1.1 s) — chụp sớm để bắt động tác
    assert await mode_of(g) == 'slam', 'lượt 1 không vào mode đập bàn (mode=%s)' % await mode_of(g)
    assert await ped_near_cam(g) == 0, 'người đi bộ chắn ống kính lượt 1'
    # ảnh các lượt dùng glsnap (framebuffer GL): Page.captureScreenshot mất
    # 5-6 s/ảnh trên swiftshader — 6 ảnh vượt ngân sách 90 s của một lượt chạy
    await glsnap(g, 'goat_turn1')
    print(_el(), 'turn1 snap', flush=True)
    for i in range(5):         # trả lời đủ 5 lượt hỏi
        await pick(g, False)
        print(_el(), 'pick', i + 1, flush=True)
        if i < 4:
            assert await wait_js(g, "(GH.story.debug.state()||{}).asking===true", 15), 'thiếu lượt hỏi %d' % (i + 2)
            m = await mode_of(g)   # VIEC vòng 3 #4: mỗi lượt một động tác rõ
            assert m == MODES[i + 1], 'lượt %d: mode=%s (mong đợi %s)' % (i + 2, m, MODES[i + 1])
            if i + 2 == 4:
                # lượt 4: Rô trèo ghế + bật nhảy ~1.2 s; headless vài fps nên vòng
                # nhảy chỉ sống 1-2 khung hình — kiểm chứng bằng st.roHop (độ cao
                # cực đại goat_scene ghi vào state), rồi chụp GL ngay sau đó
                okh = await wait_js(g, "((GH.story.debug.state()||{}).roHop||0)>0.15", 20)
                hi = await g.js("((GH.story.debug.state()||{}).roHop||0)")
                assert okh, 'lượt 4: Rô không trèo/bật nhảy (roHop=%s)' % hi
                await glsnap(g, 'goat_turn4_jump')
            await asyncio.sleep(0.9)  # để animation của lượt kế chạy rồi chụp
            assert await ped_near_cam(g) == 0, 'người đi bộ chắn ống kính lượt %d' % (i + 2)
            await glsnap(g, 'goat_turn%d' % (i + 2))
            print(_el(), 'turn', i + 2, 'snap', flush=True)
    # VIEC code163: từ lượt cãi thứ 5, mini-game luân lưu (tro_luanluu.js) bắt
    # đầu — thắng LU thì K.succeed() mới nổ. Đá bằng phím thật qua policy khéo
    # (PILOT.play, từng lát wall nhỏ để không lao xuyên khoảnh khắc outro).
    assert await wait_js(g, "(GH.story.debug.state()||{}).llOn===true", 15), 'hết 5 lượt cãi mà không vào luân lưu'
    print(_el(), 'llOn', flush=True)
    await g.js("window.O=Object.assign(window.O||{},{id:'ch2m9',T:300,chunk:0,wallMs:80});void 0")
    won = False
    for _ in range(150):
        r = json.loads(await g.js("(function(){var r=PILOT.play(window.O);return JSON.stringify({r:r.r});})()"))
        ph = await g.js("GH.story.debug.info().phase")
        if ph == 'post' or r['r'] == 'WON':
            won = True
            break
        assert r['r'] not in ('FAILED', 'TIMEOUT', 'UILOOP'), 'LU giữa goat win: %s' % r['r']
    assert won, 'không thắng (luân lưu)'
    print(_el(), 'LU won', flush=True)
    # thắng: outro thằng bé đi tới + hai fan ngồi xuống (~6.5 s).
    # chụp GL ngay (glsnap) vì outro chỉ sống vài giây; win_after chụp sau khi
    # dọn xong — camera phải quay về bám người chơi, cảnh sạch.
    await asyncio.sleep(2.0)   # kid đi tới ~giữa khung hình lúc này
    await glsnap(g, 'goat_win_kid')
    await asyncio.sleep(2.6)   # fan ngồi xuống từ 3.5 s — chụp lúc ~4.6 s
    await glsnap(g, 'goat_win_sit')
    # outro tự dọn sau ~6.5s — chờ thêm tối đa 8s nữa cho chắc
    okc = await wait_js(g, SCENE_ON + '===false', 8)
    cam = await g.js("!!(GH.freeCam&&GH.freeCam.goat)")
    scn = await g.js(SCENE_ON)
    assert okc, 'cảnh không tự dọn sau outro thắng'
    print(_el(), 'WIN outro done: goat freeCam=%s scene=%s (mong đợi cả hai false)' % (cam, scn))
    assert cam is False and scn is False, 'outro thắng không dọn cảnh/camera'
    await crowd_restored(g)   # VIEC vòng 3 #2: người đi bộ hiện lại như cũ
    await glsnap(g, 'goat_win_after')
    print(_el(), 'outro done', flush=True)
    # chơi lại: mount lại được như lần đầu
    await start_mission(g)
    print(_el(), 'replay started', flush=True)
    await asyncio.sleep(1.0)
    await snap(g, 'goat_replay')
    print('REPLAY ok')

async def lose_run(g):
    await to_giver_and_start(g)
    await asyncio.sleep(1.2)
    await snap(g, 'goat_turn1')
    for t in range(2):          # 2 câu tệ: tension 35→63→91
        await pick(g, True)
    # lượt hỏi thứ 3 hiện ra với tension 91 ≥ 86: hai fan cầm dép, đứng chỉ mặt nhau
    ok = await wait_js(g, "(GH.story.debug.state()||{}).asking===true", 15)
    assert ok, 'lượt 3 không hiện'
    await asyncio.sleep(1.4)
    await snap(g, 'goat_lose_sandal')
    await pick(g, True, enter=False)   # câu tệ thứ 3 → tension ≥ max → fail
    for _ in range(10):                # đóng hộp thoại thất bại trước: finish() chỉ
        ph = await g.js("GH.story.debug.info().phase")   # chạy khi thoại cuối đóng
        if ph == 'idle':
            break
        await g.js("PILOT.tap('Enter'); void 0")
        await asyncio.sleep(0.4)
    # đợi cốc nghiêng thật sự (userData.home + rotation.z) rồi mới chụp GL:
    # outro chỉ sống ~2.5 s, headless đông tới vài fps nên canh giờ dễ trượt
    tip = 0
    for _ in range(12):
        tip = await g.js("(()=>{let r=0;GH.scene.traverse(o=>{const u=o&&o.userData;"
                         "if(u&&u.home&&Math.abs(o.rotation.z)>0.6)r=1;});return r;})()")
        if tip:
            break
        await asyncio.sleep(0.35)
    assert tip, 'outro thua: cốc trà không đổ'
    await glsnap(g, 'goat_lose_fall')
    await asyncio.sleep(2.2)
    await snap(g, 'goat_lose_after')
    okc = await wait_js(g, SCENE_ON + '===false', 8)
    cam = await g.js("!!(GH.freeCam&&GH.freeCam.goat)")
    scn = await g.js(SCENE_ON)
    assert okc, 'cảnh không tự dọn sau outro thua'
    print('LOSE done: goat freeCam=%s scene=%s (mong đợi cả hai false)' % (cam, scn))
    assert cam is False and scn is False, 'outro thua không dọn cảnh/camera'
    await crowd_restored(g)   # VIEC vòng 3 #2: người đi bộ hiện lại như cũ

async def run(g):
    await patched(g, os.environ['GAME'])
    if GOAT == 'lose':
        await lose_run(g)
    else:
        await win_run(g)
    print('GOAT %s OK' % GOAT)