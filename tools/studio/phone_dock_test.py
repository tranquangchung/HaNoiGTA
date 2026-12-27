# VIEC code71: điện thoại LUÔN hiện, dock góc trái-dưới (chỗ bảng #sh-feed cũ).
#  - dock: điện thoại nhỏ (giờ + bài mới nhất + icon), không ăn phím/chuột, mũi tên vẫn lái
#  - I: phóng to tại chỗ; Esc/mũi tên: thu gọn về dock (KHÔNG biến mất); C: mở Facebook
#  - bài mới: dock vẽ lại + rung nhẹ (ph-buzz)
#  - ẩn khi thoại nhiệm vụ / modal ảnh thắng nhiệm vụ (#ps-root) / bảng lớn
#  - like + bình luận hoạt động như bảng cũ
#  - ma trận 900x560/1280x720/1920x1080 x ngày/đêm x 6 trạng thái
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/phone_dock_test.py
import sys, os, asyncio, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    ph(){return GH.addons.find(a=>a.id==='phone')},
    vis(){const r=document.getElementById('ph-root');if(!r)return {display:'MISSING'};
      const f=r.querySelector('.ph-frame').getBoundingClientRect();
      return {display:getComputedStyle(r).display,dock:r.classList.contains('dock'),
        open:__T.ph().isOpen,screen:__T.ph().screen,
        w:Math.round(f.width),h:Math.round(f.height)}},
    rect(id){const e=document.getElementById(id);if(!e||getComputedStyle(e).display==='none')return null;
      const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom}},
    offer(){const e=document.getElementById('grapOffer');return e?getComputedStyle(e).display:null},
    tipoff(){const e=document.getElementById('tp-tip');if(e)e.style.display='none'},
    post(t){return GH.feed.postForce(t,'dock test post','misc')},
    like(){const b=document.querySelector('#ph-root [data-act^="like:"]');if(b){b.click();return true}return false},
    cmt(txt){const b=document.querySelector('#ph-root [data-act^="cmt:"]');if(!b)return 'nobtn';b.click();
      const i=document.querySelector('#ph-root .ph-cmin');if(!i)return 'noinput';
      i.value=txt;i.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',key:'Enter',bubbles:true}));return 'ok'},
    feed0(){const p=GH.feed.posts[0];return p?{liked:!!p.liked,cmt:p.cmt|0,v:GH.feed.version}:null},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    s = await g.js(expr)
    if not isinstance(s, str): return s
    if s.startswith('JSERR'):
        print('JSERR: ' + s[:400], flush=True); return {}
    try: return json.loads(s)
    except Exception as ex:
        print('BADJSON(%s): %s' % (ex, s[:400]), flush=True); return {}

# headless gate: CSS animations/transitions only advance when frames are drawn,
# so the ph-in fade and the dock<->open width transition freeze mid-way in shots.
# Kill them on the phone frame (except for the buzz shot, which wants the glow).
KILL = "#ph-root .ph-frame{animation:none!important;transition:none!important}"
async def kill(g, on):
    await g.js("(()=>{let s=document.getElementById('pd-kill');"
               "if(%s){if(!s){s=document.createElement('style');s.id='pd-kill';s.textContent=%r;document.head.appendChild(s)}}"
               "else if(s)s.remove();return 1})()" % ('true' if on else 'false', KILL))

async def shot(g, name):
    await g.js('PILOT.frames(0.1);window.__one();1')
    await asyncio.sleep(0.03)
    await g.shot(name)

async def metrics(g, w, h):
    # one draw lets the resize handler settle the canvas at the new size; the
    # next shot() re-renders anyway (saves the second draw the old version did)
    await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
    await asyncio.sleep(0.08)
    await g.js('window.__one();1')

async def run(g):
    t0 = time.time()
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await kill(g, True)
    T = lambda e: js(g, "(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)
    # ---- lên xe, lái một đoạn (dock phải hiện khi đang lái) ----
    await g.js("(()=>{const v=GH.startVehicle;if(v){GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60)}})()")
    for _ in range(6):
        if await T("(()=>!!(GH.player.state.vehicle&&!GH.player.state.onFoot))()"): break
        await g.js('PILOT.mount();1'); await T("(()=>{__T.steps(30);return 1})()")
    oncar = await T("(()=>!!(GH.player.state.vehicle&&!GH.player.state.onFoot))()")
    ck('pd0 lên xe được', oncar, oncar)
    await g.js("PILOT.hold('ArrowUp',1);__T.steps(45);__T.tipoff();1")

    # 6 tags = 3 cỡ x ngày/đêm; một lần chạy đủ 6 tag có thể vượt 90s khi máy
    # đông -> PHONE_PART=1/2 chia đôi (cùng thứ tự, ghi tiếp vào OUT)
    part = os.environ.get('PHONE_PART', '')
    idx = 0
    for (w, h) in [(900, 560), (1280, 720), (1920, 1080)]:
        for night in (False, True):
            i, idx = idx, idx + 1
            if (part == '1' and i >= 3) or (part == '2' and i < 3): continue
            tag = '%dx%d_%s' % (w, h, 'n' if night else 'd')
            D = tag == '900x560_d'          # deep checks once, shots everywhere
            t1 = time.time()
            await metrics(g, w, h)
            await g.js('GH.state.dayT=%s;__T.steps(10);__T.tipoff();1' % ('.75' if night else '.25'))
            await asyncio.sleep(0.05)
            await shot(g, 'pd_%s_docked' % tag)
            if D:
                v = await T("__T.vis()")
                ck('pd1 dock: hiện, class dock, isOpen=false, ~176px',
                   v['display'] == 'block' and v['dock'] and v['open'] is False and v['w'] < 220, v)
                ov = await T("(()=>{const P=__T.rect('ph-root');if(!P)return 'noph';const hits=[];"
                             "const put=(k,id)=>{const r=__T.rect(id);if(!r)return;"
                             "if(Math.min(P.r,r.r)-Math.max(P.l,r.l)>2&&Math.min(P.b,r.b)-Math.max(P.t,r.t)>2)hits.push(k)};"
                             "put('spd','sh-spdwrap');put('map','sh-mapwrap');put('hp','sh-health');return hits})()")
                ck('pd2 dock không che tốc độ/bản đồ nhỏ/máu', ov == [], ov)
            # ---- bài mới: dock vẽ lại + rung (kill ON suốt: shot luôn đầy opacity;
            #      buzz xác nhận bằng class pd3, không cần thấy glow trong ảnh) ----
            # check buzz NGAY sau post (buzzTO 1.9s; draw chậm có thể ăn hết thời gian)
            await g.js("__T.post('Bài kiểm tra điện thoại thu gọn — cà phê phin chờ đây');1")
            if D:
                buzz = await T("(()=>document.getElementById('ph-root').classList.contains('ph-buzz'))()")
                ck('pd3 bài mới -> rung ph-buzz trên dock', buzz, buzz)
                txt = await T("(()=>{const e=document.querySelector('#ph-root .ph-dpost .tx');return e?e.textContent:''})()")
                ck('pd4 dock hiện bài mới nhất', 'cà phê phin' in (txt or ''), txt)
            await shot(g, 'pd_%s_post' % tag)
            # ---- I: phóng to tại chỗ (transition killed -> width swaps instantly) ----
            await g.js("PILOT.tap('KeyI');PILOT.frames(0.3);1")
            await asyncio.sleep(0.05)
            if D:
                v = await T("__T.vis()")
                ck('pd5 I: phóng to tại chỗ, isOpen=true, ~272px', v['open'] and not v['dock'] and v['w'] > 240, v)
            await shot(g, 'pd_%s_big' % tag)
            # ---- mũi tên: thu gọn về dock, không biến mất, vẫn lái ----
            await g.js("PILOT.tap('ArrowUp');PILOT.frames(0.3);1")
            v = await T("__T.vis()")
            if D:
                ck('pd6 mũi tên: thu gọn về dock, vẫn hiện',
                   (not v['open']) and v['dock'] and v['display'] == 'block', v)
            await g.js("PILOT.relAll();__T.steps(10);1")
            # ---- C: mở Facebook, like + bình luận ----
            await g.js("PILOT.tap('KeyC');PILOT.frames(0.3);1")
            v = await T("__T.vis()")
            f0 = await T("__T.feed0()")
            lk = await T("__T.like()"); await g.js("PILOT.frames(0.2);1")
            f1 = await T("__T.feed0()")
            cm = await T("__T.cmt('Xe buýt số 10 chạy thật lâu')"); await g.js("PILOT.frames(0.2);1")
            f2 = await T("__T.feed0()")
            if D:
                ck('pd7 C: mở Facebook (screen=feed, isOpen=true)', v['open'] and v['screen'] == 'feed', v)
                ck('pd8 Like hoạt động', bool(lk) and f1 and f0 and f1['liked'] and not f0['liked'], (f0, f1))
                ck('pd9 Bình luận hoạt động (cmt+1)', cm == 'ok' and f2 and f1 and f2['cmt'] == f1['cmt'] + 1, (cm, f1, f2))
            await shot(g, 'pd_%s_fb' % tag)
            # ---- Esc: thu gọn ----
            await g.js("PILOT.tap('Escape');PILOT.frames(0.3);1")
            v = await T("__T.vis()")
            if D:
                ck('pd10 Esc: thu gọn, không biến mất', (not v['open']) and v['dock'] and v['display'] == 'block', v)
            # ---- đơn Grap: hiện góc phải, không chồng điện thoại ----
            ok = False
            for _ in range(4):
                await g.js("(()=>{try{GH.gig.debug.make('hang')}catch(e){};1})()")
                await T("(()=>{__T.steps(8);return 1})()")
                if await T("__T.offer()") == 'block': ok = True; break
            if D: ck('pd11 đơn Grap hiện (offer)', ok, await T("__T.offer()"))
            await shot(g, 'pd_%s_grap' % tag)
            await g.js("(()=>{try{GH.gig.reject()}catch(e){};1})()")
            await T("(()=>{__T.steps(10);return 1})()")
            # ---- thoại nhiệm vụ (GH.story.talk -> phase talk): điện thoại ẩn ----
            await g.js("(()=>{GH.story.talk([{sp:'Cô Lụa',vi:'Test thoại nhiệm vụ'}]);PILOT.frames(0.6);1})()")
            v = await T("__T.vis()")
            ph = await T("(()=>GH.story.debug.info().phase)()")
            if D: ck('pd12 thoại nhiệm vụ: điện thoại ẩn', v['display'] == 'none' and ph == 'talk', (v, ph))
            await shot(g, 'pd_%s_story' % tag)
            # ---- complete -> modal ảnh thắng nhiệm vụ (#ps-root): điện thoại vẫn ẩn.
            #      Esc đóng modal + reset sạch để tag sau không dính modal cũ ----
            await g.js("(()=>{GH.story.debug.reset();GH.story.debug.start('ch1m2');GH.story.debug.complete('ch1m2');PILOT.frames(0.3);__T.steps(10);1})()")
            v = await T("__T.vis()")
            pw = await T("(()=>!!(GH.phay&&GH.phay.debug.info().open))()")
            if D: ck('pd13 ảnh thắng nhiệm vụ (#ps-root): điện thoại ẩn', v['display'] == 'none' and pw, (v, pw))
            if D: await shot(g, 'pd_%s_win' % tag)
            await g.js("(()=>{PILOT.tap('Escape');__T.steps(5);GH.story.debug.reset();PILOT.frames(0.3);__T.steps(8);1})()")
            v = await T("__T.vis()")
            if D: ck('pd14 hết thoại + đóng modal: dock hiện lại', v['display'] == 'block' and v['dock'], v)
            print('   [%s %.1fs]' % (tag, time.time() - t1), flush=True)

    nfail = sum(1 for _, ok in R if not ok)
    print('== phone_dock: %d/%d PASS  (%.1fs)' % (len(R) - nfail, len(R), time.time() - t0), flush=True)
    if nfail:
        print('== phone_dock: FAIL', flush=True); sys.exit(1)