"""khaypho_test.py — ch2m6 "Hai bát phở" playtest (3 phần, chạy tuần tự trong một page):
  A: autopilot êm (policy._, ~11 m/s ≈ 40 km/h) → giao CÒN NGUYÊN 2 bát, bo 100.000đ,
     thoại thắng nguyên văn; chụp lúc chạy thẳng + cận cảnh khay.
  B: chạy bạt mạng (bad: full ga, không nhả góc) → bát trượt/văng khỏi khay ("fall"),
     vũng + mảnh vỡ dưới đường, toast "Rơi hết rồi!" → về quán refill (bowl mới,
     stage lại 'deliver') → đoạn sau chuyển policy êm để chắc chắn giao tới → win.
  C: bỏ nhiệm vụ giữa đường (debug.reset) → detach xe: khay VẪN trên xe; reset xong
     traverse scene không còn vật nào userData.pho (tray/bowl/broken).
Env: SHOT=1 chụp ảnh vào OUT; RUN=A|B|C|all chọn phần. GFX/SIZE do play.py."""
import os, sys, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched

SHOT = os.environ.get('SHOT') == '1'
RUN = os.environ.get('RUN', 'all').upper()

BOOT = """window.__run=false;
GH.story.debug.load({introSeen:true,done:[],cardSeen:[1,2,3,4,5,6,7,8,9,10]});ghStart();
// froze xe cộ + công an (pattern c24_sweep): tránh tông xe ngẫu nhiên làm rơi
// bát khi test autopilot êm — part A phải luôn win nguyên 2 bát.
GH.police.heatCap=0;if(GH.police.setHeat)GH.police.setHeat(0);
if(GH.traffic&&!GH.traffic.__frozen){GH.traffic.update=function(){};GH.traffic.__frozen=1}
window.TO=[];{const t0=GH.hud.toast;GH.hud.toast=function(a){TO.push(a);return t0.apply(this,arguments)}};
window.__money=()=>{const o=[GH.player,GH.state,GH.player&&GH.player.state];for(const x of o)if(x&&typeof x.money==='number')return x.money;return 0};void 0"""

# Một lượt nhiệm vụ: reset save (xóa paid → framework trả lại 50.000đ cơ bản),
# xoá toast/delta money, start ch2m6. %s = bad flag cho policy.
RUNJS = """GH.story.debug.reset();
GH.story.debug.load({introSeen:true,done:[],cardSeen:[1,2,3,4,5,6,7,8,9,10]});
TO.length=0;window.__DLG=[];window.__DLGl=null;window.__Bbad=%s;window.__m0=window.__money();
GH.story.debug.start('ch2m6');void 0"""

# Vòng lặp dinh_tac-style: n tick; phase không phải active → bấm tiếp thoại
# (ghi nguyên văn vào __DLG); active → policy ch2_phobo (bad đọc window.__Bbad mỗi tick).
def L(n, cond):
    return """(()=>{let k=0;for(;k<%d;k++){
const f=GH.story.debug.info(),c=__cur();
if(!c)return JSON.stringify({r:'het',k:k,ph:f.phase,win:f.done.indexOf('ch2m6')>=0});
const s=c.st;
if(f.phase!=='active'){const u=PILOT.ui();if(u.dlg&&u.dlg.tx!==window.__DLGl){window.__DLGl=u.dlg.tx;window.__DLG.push(u.dlg.sp+': '+u.dlg.tx)}PILOT.relAll();PILOT.uiTick();__step(1/60);continue}
PILOT.policy.ch2_phobo(c,{bad:window.__Bbad!==false});
__step(1/60);
%s
}return JSON.stringify({r:'max',k:k})})()""" % (n, cond)

# Chụp: paused để không drift sim (paceDraw luôn true khi __run=false), 3 render
# để chase-cam/pause-settle; freeCam thì toạ độ tray absolute theo heading xe.
SNAPJS = "GH.state.paused=true;for(let k=0;k<3;k++)__render();GH.state.paused=false;void 0"
TRAYCAM = """(()=>{const c=__cur();if(!c||!c.st.tray)return 'no tray';const t=c.st.tray;
GH.state.paused=true;t.updateWorldMatrix(true,false);
const e=t.matrixWorld.elements,tx=e[12],ty=e[13],tz=e[14];
const v=GH.player.state.vehicle,h=v&&v.heading!=null?v.heading:0;
const rx=Math.cos(h),rz=-Math.sin(h),bx=-Math.sin(h),bz=-Math.cos(h);
GH.freeCam={p:[tx+rx*0.5+bx*0.55,ty+0.4,tz+rz*0.5+bz*0.55],l:[tx,ty+0.04,tz]};
for(let k=0;k<3;k++)__render();GH.state.paused=false;return 'ok'})()"""
# Sau khi win (cur=null, phase='post'): bấm tiếp thoại thắng/kết tới khi về idle.
POSTJS = """(()=>{let k=0;for(;k<4000;k++){
const f=GH.story.debug.info();const u=PILOT.ui();
if(u.dlg&&u.dlg.tx!==window.__DLGl){window.__DLGl=u.dlg.tx;window.__DLG.push(u.dlg.sp+': '+u.dlg.tx)}
PILOT.relAll();PILOT.uiTick();__step(1/60);
if(f.phase==='idle')break}
return JSON.stringify({k:k,ph:GH.story.debug.info().phase})})()"""

DEBCAM = """(()=>{let bp=null;GH.scene.traverse(o=>{if(!bp&&o.userData.pho==='broken')bp=o});
if(!bp)return 'no debris';GH.state.paused=true;
const x=bp.position.x,y=bp.position.y,z=bp.position.z;
GH.freeCam={p:[x+0.9,y+0.8,z+0.9],l:[x,y,z]};
for(let k=0;k<3;k++)__render();GH.state.paused=false;return 'ok'})()"""

# Giữa các lệnh g.js, rAF thật vẫn chạy sim theo phím đang giữ → nhả phím
# trước khi chụp, kẻo xe tự chạy bạt mạng trong lúc chụp làm rơi bát thêm.
RELJS = "PILOT.relAll();void 0"

async def snap(g, n):
    if not SHOT: return
    await g.js(RELJS); await g.js(SNAPJS); await g.shot(n)

async def snapCam(g, n, cam):
    if not SHOT: return
    await g.js(RELJS)
    r = await g.js(cam)
    if r != 'ok': print('CAM FAIL', n, r)
    await g.shot(n)
    await g.js("GH.freeCam=null;void 0")

def parse(r):
    try: return json.loads(r) if isinstance(r, str) and r.startswith('{') else {}
    except Exception: return {}

async def runA(g):
    await g.js(RUNJS % 'false')
    condA = "if(s.tray&&s.tray.visible&&PILOT.pos().s>5&&!window.__A1){window.__A1=1;return JSON.stringify({r:'straight',k:k,sp:+PILOT.pos().s.toFixed(1),slip:+(s.slipMax||0).toFixed(2),alive:s.alive})}"
    r = parse(await g.js(L(9000, condA))); print('KQ A1 straight', r)
    assert r.get('r') == 'straight' and r.get('alive') == 2, 'A: không tìm được lúc chạy thẳng còn 2 bát: %r' % r
    if SHOT:
        await snap(g, 'a1_straight')          # chase cam: khay + 2 bát sau yên xe
        await snapCam(g, 'a2_tray', TRAYCAM)  # cận cảnh: sứ trắng, viền xanh, khói
    r = parse(await g.js(L(9000, ""))); print('KQ A2 end', r)
    assert r.get('win'), 'A: nhiệm vụ chưa win: %r' % r
    r = parse(await g.js(POSTJS)); print('KQ A3 post-dlg', r)   # bấm hết thoại thắng
    m = parse(await g.js("JSON.stringify({d:window.__money()-window.__m0,to:TO,dlg:window.__DLG})"))
    print('KQ A money/toast', m.get('d'), m.get('to', []))
    # delta không cố định: addon khác (collect/events) cũng đổi tiền khi chạy đường.
    # Khoản của nhiệm vụ kiểm bằng toast trả tiền: bo 100.000đ + khung trả 50.000đ cơ bản.
    assert m.get('d') >= 150000, 'A: tiền phải tăng ít nhất 150.000đ (50k cơ bản + 100k bo), thật: %r' % m.get('d')
    assert any('Tiền bo: 100.000đ' in t for t in m.get('to', [])), 'A: thiếu toast bo 100.000đ'
    assert any('Nhận được 50.000' in t for t in m.get('to', [])), 'A: thiếu toast khung trả 50.000đ cơ bản'
    assert any('Ơ, còn nguyên cả hai bát à? Cháu đi xe hay đi bộ đấy?' in d for d in m.get('dlg', [])), 'A: thiếu thoại thắng nguyên văn'
    print('KQ A OK: win 2 bát, thoại nguyên văn, đủ toast bo 100k + cơ bản 50k')

async def runB(g):
    await g.js(RUNJS % 'true')
    # Thứ tự điều kiện quan trọng: debris kiểm tra SAU CÙNG + chỉ một lần
    # (trước đây k%30===0 return trước → che 'refilled' và làm loop spins ở k=0).
    condB = """
if(!window.__B1&&s.alive===2&&(s.slipMax||0)>0.35){window.__B1=1;return JSON.stringify({r:'slip',k:k,slip:+s.slipMax.toFixed(2),sp:+PILOT.pos().s.toFixed(1)})}
if(!window.__B2&&(s.falling.length>0||s.alive<2)){window.__B2=1;return JSON.stringify({r:'fall',k:k,alive:s.alive,fall:s.falling.length})}
if(!window.__B3&&s.stage==='refill'){window.__B3=1;window.__Bbad=false;return JSON.stringify({r:'refillstart',k:k})}
if(window.__B3&&!window.__B4&&s.stage==='deliver'&&s.alive===2){window.__B4=1;return JSON.stringify({r:'refilled',k:k})}
if(window.__B2&&!window.__B5&&k%30===0){window.__B5=1;let bp=null;GH.scene.traverse(o=>{if(!bp&&o.userData.pho==='broken')bp=o});if(bp)return JSON.stringify({r:'debris',k:k,p:[+bp.position.x.toFixed(1),+bp.position.z.toFixed(1)]})}
"""
    seen = set()
    for i in range(10):
        r = parse(await g.js(L(7000, condB))); print('KQ B%d' % i, r)
        if 'slip' in r.get('r', '') and 'slip' not in seen:
            seen.add('slip')
            if SHOT: await snap(g, 'b1_turn'); await snapCam(g, 'b2_slip', TRAYCAM)
        if 'fall' in r.get('r', '') and 'fall' not in seen:
            seen.add('fall')
            if SHOT: await snap(g, 'b3_fall'); await snapCam(g, 'b4_tray', TRAYCAM)
        if r.get('r') == 'debris' and 'debris' not in seen:
            seen.add('debris')
            if SHOT: await snapCam(g, 'b5_debris', DEBCAM)
        if r.get('r') == 'refilled' and 'refill' not in seen:
            seen.add('refill')
            if SHOT: await snapCam(g, 'b6_refill', TRAYCAM)
        if r.get('r') in ('het', 'max'): break
    r = parse(await g.js(L(9000, ""))); print('KQ B end', r)
    assert r.get('win'), 'B: nhiệm vụ chưa win sau refill: %r' % r
    assert 'fall' in seen and 'refill' in seen, 'B: chưa thấy rơi bát + refill: %r' % sorted(seen)
    m = parse(await g.js("JSON.stringify({d:window.__money()-window.__m0,to:TO})"))
    to = m.get('to', [])
    print('KQ B money/toast', m.get('d'), [t for t in to if 'bo' in t or 'Rơi' in t or 'Hạnh' in t or 'Nhận' in t])
    assert any('Rơi hết rồi! Quay lại quán lấy hai bát khác nhé!' in t for t in to), 'B: thiếu toast rơi hết'
    assert any('Cô Hạnh đóng hai bát mới' in t for t in to), 'B: thiếu toast refill'
    # refill xong còn 2 bát → bo 100.000đ; cộng toast khung trả 50.000đ cơ bản.
    # Delta tuyệt đối nhiễu (addon khác đổi tiền) nên chỉ chặn dưới + kiểm toast.
    assert m.get('d') >= 150000, 'B: tiền phải tăng ít nhất 150.000đ, thật: %r' % m.get('d')
    assert any('Tiền bo: 100.000đ' in t for t in to), 'B: thiếu toast bo 100.000đ sau refill'
    assert any('Nhận được 50.000' in t for t in to), 'B: thiếu toast khung trả 50.000đ cơ bản'
    print('KQ B OK: rơi bát → refill → win, +%sđ' % m.get('d'))

async def runC(g):
    await g.js(RUNJS % 'false')
    condC = "if(k>60&&s.tray&&s.tray.visible&&PILOT.pos().s>3&&!window.__C1){window.__C1=1;return JSON.stringify({r:'riding',k:k,sp:+PILOT.pos().s.toFixed(1),alive:s.alive})}"
    r = parse(await g.js(L(5000, condC))); print('KQ C1 riding', r)
    assert r.get('r') == 'riding', 'C: không lên xe được: %r' % r
    r = parse(await g.js("""(()=>{const c=__cur();if(!c)return {};const s=c.st,v=GH.player.state.vehicle;
window.__vg=v?v.group:null;PILOT.relAll();GH.player.detachVehicle();__step(1/60);__step(1/60);
const t=s&&s.tray;return JSON.stringify({stay:!!(t&&window.__vg&&t.parent===window.__vg),vis:!!(t&&t.visible),tag:t&&t.userData.pho})})()"""))
    print('KQ C2 detach', r)
    assert r.get('stay') and r.get('vis'), 'C: xuống xe thì khay phải còn trên xe: %r' % r
    r = parse(await g.js("""(()=>{PILOT.relAll();GH.freeCam=null;GH.story.debug.reset();
let n=0;GH.scene.traverse(o=>{if(o.userData&&o.userData.pho)n++});
const f=GH.story.debug.info();return JSON.stringify({pho:n,ph:f.phase,cur:!!window.__cur(),free:!!GH.freeCam})})()"""))
    print('KQ C3 reset', r)
    assert r.get('pho') == 0, 'C: còn %s vật khay/bát trong scene sau khi bỏ' % r.get('pho')
    assert r.get('ph') == 'idle' and not r.get('cur') and not r.get('free'), 'C: trạng thái sau reset lạ: %r' % r
    print('KQ C OK: detach giữ khay trên xe; reset dọn sạch 0 vật pho')

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(BOOT)
    if RUN in ('A', 'ALL'): await runA(g)
    if RUN in ('B', 'ALL'): await runB(g)
    if RUN in ('C', 'ALL'): await runC(g)
    print('KQ xong', RUN)