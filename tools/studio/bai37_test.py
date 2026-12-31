# bai37_test.py — VIEC 37 nhiệm vụ: bản lưu trống (không phòng giam/thẻ chương,
# cờ đầu là bài 1, người chơi đứng gần người giao), bản lưu cũ mở không lỗi +
# đếm ≤ 37, bảng L 6 nhóm/37 dòng/không khoá + ảnh, và 37 bài start+giveUp.
# PART=1: boot + lưu + bảng L (ảnh). PART=2: vòng 37 bài start/giveUp.
# Chạy: OUT=../anh timeout 88 python3 -u tools/studio/play.py tools/studio/bai37_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PART = os.environ.get('PART', '1')
R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

GROUPS = ['Hàng xóm Phố Cổ', 'Quán xá', 'Chạy xe kiếm cơm', 'Hẹn hò, bán hàng', 'Đường đua', 'Chuyện trời ơi']

async def run(g):
    out = os.environ.get('OUT', '.')
    os.makedirs(out, exist_ok=True)
    tag = os.environ.get('SIZE', '900,560').replace(',', 'x')
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false;ghStart()')
    await asyncio.sleep(.3)

    if PART == '1':
        # ---- 1. bản lưu trống: không phòng giam, không thẻ chương
        dom = await js(g, """JSON.stringify({intro:!!document.querySelector('#st-intro'),
card:!!document.querySelector('#st-card'),phase:GH.story.debug.info().phase,
next:GH.story.debug.info().next,done:GH.story.debug.info().done.length})""")
        ck('không có phòng giam (DOM #st-intro)', not dom['intro'], dom)
        ck('không có thẻ chương (DOM #st-card)', not dom['card'], dom)
        ck('phase=idle ngay từ đầu (không intro)', dom['phase'] == 'idle', dom)
        ck('nhiệm vụ đầu là ch1m1 (bài 1)', dom['next'] == 'ch1m1', dom)
        ck('bản lưu trống: done=0', dom['done'] == 0, dom)
        # người chơi được đặt gần người giao bài 1 (placePending)
        await g.js("for(let i=0;i<300;i++)__step(1/60)")
        pl = await js(g, """(()=>{const i=GH.story.debug.info(),P=GH.player;
const at=(P.state&&P.state.vehicle)?P.state.vehicle.state:P.state;const gp=i.giverPos;
return JSON.stringify({pend:i.placePending,placed:i.placed,gp:!!gp,
d:gp?Math.round(Math.hypot(at.x-gp.x,at.z-gp.z)):-1})})()""")
        ck('đứng gần người giao bài 1 sau khi vào game', pl['placed'] and pl['gp'] and 0 <= pl['d'] <= 80, pl)
        await g.js('window.__snapRender&&window.__snapRender()')
        await snap(g, 'bai37_enter_' + tag)
        # ---- 2. bản lưu cũ (shape cũ + id bài đã bỏ): mở được, đếm ≤ 37
        old = {'introSeen': True, 'cardSeen': ['ch1'],
               'done': ['ch1m1', 'ch2m8', 'ch10m46', 'ch9m43', 'ch5m21', 'ch3m13'],
               'paid': ['ch1m1']}
        r = await g.js('GH.story.debug.load(%s)' % json.dumps(old))
        af = await js(g, 'JSON.stringify(GH.story.debug.info())')
        ck('bản lưu cũ load() không lỗi', r is True, r)
        ck('done cũ lọc theo 37 bài (id đã bỏ bị loại)',
           'ch2m8' not in af['done'] and 'ch10m46' not in af['done'] and 'ch9m43' not in af['done'], af['done'])
        ck('id hợp lệ trong bản lưu cũ vẫn được giữ',
           'ch1m1' in af['done'] and 'ch5m21' in af['done'] and 'ch3m13' in af['done'], af['done'])
        ck('đếm done ≤ 37', len(af['done']) <= 37, len(af['done']))
        # ---- 3. bảng L: 6 nhóm, 37 dòng, không khoá, đếm x/37
        await g.js("GH.story.debug.load({});if(!GH.mmenu.isOpen)GH.mmenu.toggle();for(let i=0;i<60;i++)__step(1/60)")
        st = await js(g, """(()=>{const p=document.querySelector('#mm-root .mm-panel');
if(!p)return JSON.stringify({err:'no panel'});
const rows=p.querySelectorAll('.mm-row[data-mid]').length;
const gs=Array.from(p.querySelectorAll('.mm-cht')).map(e=>e.textContent.trim());
const hd=p.textContent.replace(/\\s+/g,' ');
return JSON.stringify({rows,gs,x37:hd.indexOf('Đã xong:')>=0,noCh:hd.indexOf('CHƯA MỞ')<0})})()""")
        ck('bảng L mở được', 'err' not in st, st)
        ck('đủ 37 dòng nhiệm vụ (data-mid)', st.get('rows') == 37, st.get('rows'))
        ck('đủ 6 nhóm đúng tên', all(any(t in x for x in st.get('gs', [])) for t in GROUPS), st.get('gs'))
        ck('không còn nhãn khoá "CHƯA MỞ"', st.get('noCh'), st)
        ck('có dòng đếm "Đã xong:"', st.get('x37'), None)
        await asyncio.sleep(.2)
        await snap(g, 'bai37_board_top_' + tag)
        # cuộn hết bảng: chụp nửa dưới
        await g.js("(()=>{const p=document.querySelector('#mm-root .mm-panel');p.scrollTop=p.scrollHeight})()")
        await asyncio.sleep(.2)
        await snap(g, 'bai37_board_bot_' + tag)
        # gợi ý bài tiếp: đầu bảng L có khối "NHIỆM VỤ KẾ TIẾP" + mục tiêu
        nx = await js(g, """(()=>{const hd=document.querySelector('#mm-root .mm-hdt');
const ob=document.querySelector('#mm-root .mm-obj');
return JSON.stringify({hint:!!hd&&hd.textContent.indexOf('NHIỆM VỤ KẾ TIẾP')>=0,
obj:ob?ob.textContent.trim().slice(0,80):null,
next:GH.story.debug.info().next})})()""")
        ck('đầu bảng L có khối gợi ý "NHIỆM VỤ KẾ TIẾP" + mục tiêu', nx['hint'] and bool(nx['obj']), nx)
        ck('gợi ý = bài chưa xong đầu tiên (ch1m1)', nx['next'] == 'ch1m1', nx)

    if PART == '3':
        # pick every mission on board L with a click + Enter, like a player: it becomes THE waiting job, with its flag
        await g.js("GH.story.debug.load({introSeen:true,done:[]});for(let i=0;i<30;i++)__step(1/60)")
        ids = await js(g, 'JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(m=>m.id)))')
        bad = []
        for mid in ids[1:] + ids[:1]:
            r = await js(g, """(()=>{if(!GH.mmenu.isOpen)GH.mmenu.toggle();for(let i=0;i<3;i++)__step(1/60);
const row=document.querySelector('#mm-root .mm-row[data-mid="%s"]');if(!row)return JSON.stringify({no:1});
row.click();if(GH.mmenu.isOpen)for(const t of ['keydown'])window.dispatchEvent(new KeyboardEvent(t,{code:'Enter',key:'Enter',bubbles:true}));
for(let i=0;i<20;i++)__step(1/60);const f=GH.story.debug.info();
return JSON.stringify({next:f.next,giver:f.giver,flag:GH.story.flagOn,open:GH.mmenu.isOpen,ph:f.phase})})()""" % mid)
            if r.get('giver') != mid or not r.get('flag') or r.get('open'): bad.append((mid, r))
        ck('bấm bảng L chọn được cả 37 bài, cờ đúng bài', not bad, (len(bad), bad[:4]))

    if PART == '2':
        # ---- 4. cả 37 bài: debug.start(id) + giveUp() không lỗi JS
        await g.js("window.__errs=[];window.addEventListener('error',e=>window.__errs.push(String(e.message)))")
        ids = await js(g, 'JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(m=>m.id)))')
        ck('đủ 37 id từ registry', len(ids) == 37, len(ids))
        bad = []
        for mid in ids:
            # ch2m9/ch7m32 mở thoại trước khi active — bấm Enter/số cho qua thoại
            # (key() đọc e.code; thoại có lựa chọn thì bấm Digit1 để trả lời)
            r = await js(g, """(()=>{const ok=GH.story.debug.start(%s);
for(let i=0;i<200&&GH.story.debug.info().phase==='talk';i++){
GH.story.key({repeat:false,code:'Enter'});__step(1/60);
if(GH.story.debug.info().phase==='talk'){GH.story.key({repeat:false,code:'Digit1'});__step(1/60);}}
const act=GH.story.debug.info().phase;
GH.story.giveUp();
for(let i=0;i<60;i++)__step(1/60);
return JSON.stringify({ok,act,ph:GH.story.debug.info().phase})})()""" % json.dumps(mid))
            if not r['ok'] or r['act'] != 'active':
                bad.append((mid, r))
        errs = await js(g, 'JSON.stringify(window.__errs)')
        ck('37/37 bài start được (phase=active)', not bad, bad[:5])
        ck('không có lỗi JS trong vòng 37 bài', not errs, errs[:5])
        # ---- xong đủ 37: đúng MỘT dòng toast, cờ allDone, chơi tiếp bình thường
        ad = await js(g, """(()=>{const ids=window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(m=>m.id));
GH.story.debug.load({done:ids.slice(0,36)});
const last=ids[36];
GH.story.debug.complete(last);
for(let i=0;i<300;i++){const ph=GH.story.debug.info().phase;
if(ph!=='talk'&&ph!=='post')break;
window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true}));
GH.story.key({repeat:false,code:'Enter'});__step(1/60);}
for(let i=0;i<60;i++)__step(1/60);
const i2=GH.story.debug.info();
const toastTxt=(document.querySelector('#st-toast,#st-toast-wrap,.toast')||{}).textContent||document.body.innerText;
return JSON.stringify({allDone:i2.allDone,over:GH.story.over,phase:i2.phase,
line:toastTxt.indexOf('Xong cả 37 nhiệm vụ rồi! Cả phố ai cũng biết mặt Minh.')>=0,
doneN:i2.done.length})})()""")
        ck('xong đủ 37: cờ allDone + GH.story.over', ad['allDone'] and ad['over'], ad)
        ck('xong đủ 37: hiện đúng một dòng "Xong cả 37 nhiệm vụ rồi!…"', ad['line'], ad)
        ck('xong đủ 37: done đếm đúng 37, không kẹt phase', ad['doneN'] == 37 and ad['phase'] != 'active', ad)

    bad = [n for n, ok in R if not ok]
    print('KETQUA: %d/%d PASS%s' % (len(R) - len(bad), len(R), ('  FAIL: ' + ', '.join(bad)) if bad else ''), flush=True)