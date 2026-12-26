# VIEC code37: bảng L ghi tiền đúng — kiểm dòng danh sách ("Cần X" cam / "−X" đỏ nhạt
# cho nhiệm vụ chỉ tốn / "+X" như cũ), dòng tiền chi tiết bên phải, và "(còn thiếu X)"
# khi ví không đủ. Chụp bảng L chương 1, 5, 9 (+ cảnh thiếu tiền) ởSIZE hiện hành.
# Chạy: OUT=../anh SIZE=1100,620 timeout 90 python3 -u tools/studio/play.py tools/studio/boardL_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

BL = r"""(()=>{
  window.__BL={
    P(){return document.querySelector('#mm-root .mm-panel')},
    rows(){return Array.from(document.querySelectorAll('#mm-root .mm-row'))},
    row(t){return this.rows().find(e=>e.textContent.indexOf(t)>=0)||null},
    rt(t){const r=this.row(t);return r?r.textContent.replace(/\s+/g,' ').trim():null},
    rw(t){const r=this.row(t);if(!r)return null;const s=r.querySelector('.mm-rw,.mm-rw-need,.mm-rw-cost');return s?(s.className+'|'+s.textContent):null},
    click(t){const r=this.row(t);if(!r)return false;r.dispatchEvent(new MouseEvent('click',{bubbles:true}));return true},
    txt(){return this.P()?this.P().textContent.replace(/\s+/g,' ').trim():''},
    scrollTo(t){const p=this.P();if(!p)return false;const h=Array.from(p.querySelectorAll('.mm-cht')).find(e=>e.textContent.indexOf(t)>=0);if(!h)return false;const ch=h.closest('.mm-ch');const pr=p.getBoundingClientRect(),cr=ch.getBoundingClientRect();p.scrollTop+=cr.top-pr.top-8;return true},
    load(done){GH.story.debug.load({introSeen:true,done:done,paid:[]});return true},
    money(n){GH.player.state.money=n;GH.mmenu.refresh();return GH.player.state.money},
    open(){if(!GH.mmenu.isOpen)GH.mmenu.toggle();return GH.mmenu.isOpen},
  };
  return 'ok';})()"""

D14 = (['ch1m%d' % i for i in range(1, 6)] + ['ch2m%d' % i for i in range(6, 11)]
       + ['ch3m%d' % i for i in range(11, 16)] + ['ch4m%d' % i for i in range(16, 21)])
D40 = D14 + (['ch5m%d' % i for i in range(21, 26)] + ['ch6m%d' % i for i in range(26, 31)]
             + ['ch7m%d' % i for i in range(31, 36)] + ['ch8m%d' % i for i in range(36, 41)])

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

async def run(g):
    tag = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(BL)
    await g.js("window.__BL.load(%s);window.__BL.money(5000000);window.__BL.open()" % json.dumps(D14))
    await asyncio.sleep(.3)
    res = await js(g, r"""(()=>{const B=window.__BL;const R={};
      R.open=B.open();
      R.ch1=B.rw('Cái bánh mì đầu tiên');
      R.m21=B.rw('Dzô đúng nhịp'); R.m21t=B.rt('Dzô đúng nhịp');
      R.m22=B.rw('Cược trận cầu'); R.m22t=B.rt('Cược trận cầu');
      B.click('Cược trận cầu'); R.m22d=B.txt();
      B.click('Giấc mơ số đề'); R.m23d=B.txt();
      B.click('Thuốc lào đầu ngõ'); R.m24d=B.txt();
      B.click('Về nhà an toàn'); R.m25d=B.txt();
      B.click('Dzô đúng nhịp'); R.m21d=B.txt();
      B.money(10000);
      R.m22thieu=B.rt('Cược trận cầu'); R.m21thieu=B.rt('Dzô đúng nhịp');
      R.hdthieu=(B.txt().match(/Cần có:[^—]*\([^)]*\)/)||[''])[0];
      B.money(5000000);
      B.click('Cược trận cầu'); B.scrollTo('Chương 5');
      return JSON.stringify(R);})()""")
    await asyncio.sleep(.2)
    ck('bảng L mở được', res['open'])
    ck('ch1m1 vẫn +100.000₫ (màu xanh)', res['ch1'] == 'mm-rw|+100.000₫', res['ch1'])
    ck('ch5m21: −90.000₫ đỏ nhạt, không có +', res['m21'] == 'mm-rw-cost|−90.000₫' and '+' not in res['m21t'], (res['m21'], res['m21t']))
    ck('ch5m22: Cần 50.000₫ cam, không có +', res['m22'] == 'mm-rw-need|Cần 50.000₫' and '+' not in res['m22t'], (res['m22'], res['m22t']))
    d = res['m22d']
    ck('ch5m22 chi tiết: mang theo + tiền công + kèo cược',
       'Mang theo: 50.000₫ (tiền cược, thua là mất)' in d
       and 'Được trả sau khi xong: +95.000₫' in d
       and 'Thua (95%) mất 50.000₫; thắng ăn 450.000₫.' in d, d[:400])
    d = res['m23d']
    ck('ch5m23 chi tiết: tiền số, không bao giờ trúng, +75.000₫',
       'Mang theo: 20.000₫ (tiền số)' in d
       and 'Số đề không bao giờ trúng — mất 20.000₫.' in d
       and 'Được trả sau khi xong: +75.000₫' in d, d[:400])
    d = res['m24d']
    ck('ch5m24 chi tiết: tiền thuốc lào, trả trước, +85.000₫',
       'Mang theo: 10.000₫ (tiền thuốc lào)' in d
       and 'Trả trước khi nhận việc: −10.000₫ (tiền thuốc lào)' in d
       and 'Được trả sau khi xong: +85.000₫' in d, d[:400])
    d = res['m25d']
    ck('ch5m25 chi tiết: tiền xe ôm, các đường về, +100.000₫',
       'Mang theo: 30.000₫ (tiền xe ôm)' in d
       and 'Tuỳ đường về: đi xe ôm −30.000₫, bị phạt lái xe −100.000₫, đi bộ không mất gì.' in d
       and 'Được trả sau khi xong: +100.000₫' in d, d[:400])
    d = res['m21d']
    ck('ch5m21 chi tiết: trừ khi xong việc, không có tiền công',
       'Trừ khi xong việc: −90.000₫ (tiền bia, không có tiền công)' in d
       and 'Được trả sau khi xong' not in d, d[:400])
    ck('ví 10k: ch5m22 "(còn thiếu 40.000₫)"', '(còn thiếu 40.000₫)' in res['m22thieu'], res['m22thieu'])
    ck('ví 10k: ch5m21 dòng cũng báo thiếu', '(còn thiếu 80.000₫)' in res['m21thieu'], res['m21thieu'])
    ck('ví 10k: header "Cần có" báo thiếu', 'còn thiếu 80.000₫' in res['hdthieu'], res['hdthieu'])
    await g.shot('boardL_ch5_' + tag)
    await g.js("window.__BL.scrollTo('Chương 1')")
    await asyncio.sleep(.2); await g.shot('boardL_ch1_' + tag)
    # chương 9: cần quà 80k, sạp 80k/300k/8tr
    res9 = await js(g, r"""(()=>{const B=window.__BL;const R={};
      B.load(%s); GH.mmenu.refresh();
      R.m43=B.rw('Sinh nhật người thương');
      B.click('Sinh nhật người thương'); R.m43d=B.txt();
      B.scrollTo('Chương 9');
      return JSON.stringify(R);})()""" % json.dumps(D40))
    await asyncio.sleep(.2)
    ck('ch9m43: Cần 80.000₫ cam', res9['m43'] == 'mm-rw-need|Cần 80.000₫', res9['m43'])
    d = res9['m43d']
    ck('ch9m43 chi tiết: tiền quà + 3 giá sạp + +100.000₫',
       'Mang theo: 80.000₫ (tiền quà)' in d
       and 'Giá quà trừ thẳng vào ví khi mua: 8.000.000₫, 300.000₫, 80.000₫.' in d
       and 'Được trả sau khi xong: +100.000₫' in d, d[:400])
    await g.shot('boardL_ch9_' + tag)
    # cảnh thiếu tiền ở chương 5 để chụp
    await g.js("window.__BL.load(%s);GH.mmenu.refresh();window.__BL.money(10000);window.__BL.click('Cược trận cầu');window.__BL.scrollTo('Chương 5')" % json.dumps(D14))
    await asyncio.sleep(.2); await g.shot('boardL_ch5_thieu_' + tag)
    bad = [n for n, ok in R if not ok]
    print('KETQUA: %d/%d PASS%s' % (len(R) - len(bad), len(R), ('  FAIL: ' + ', '.join(bad)) if bad else ''), flush=True)