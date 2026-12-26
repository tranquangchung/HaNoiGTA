# VIEC code45: bảng L chỉ ghi ĐIỀU KIỆN nhận việc — không +/−, không "Được trả sau
# khi xong"/"Trừ khi xong", không lộ tỉ lệ thua/"không bao giờ trúng". Thiếu tiền thì
# chữ đỏ + "(còn thiếu X)" + gợi ý chạy Grap. Chụp bảng L chương 1, 5, 7, 9.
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
      R.ch1=B.rw('Cái bánh mì đầu tiên'); R.ch1t=B.rt('Cái bánh mì đầu tiên');
      R.m5=B.rw('Năm khách một giờ');
      R.m21=B.rw('Dzô đúng nhịp');
      R.m22=B.rw('Cược trận cầu');
      B.click('Cược trận cầu'); R.m22d=B.txt();
      B.click('Giấc mơ số đề'); R.m23d=B.txt();
      B.click('Thuốc lào đầu ngõ'); R.m24d=B.txt();
      B.click('Về nhà an toàn'); R.m25d=B.txt();
      B.click('Dzô đúng nhịp'); R.m21d=B.txt();
      B.money(10000);   // refresh() redraws the selected ch5m21 detail — no second click (that would enterNav+close)
      R.m22thieu=B.rt('Cược trận cầu'); R.m22w=B.rw('Cược trận cầu');
      R.m21thieu=B.txt();
      R.hdthieu=(B.txt().match(/Điều kiện: [^—]*\([^)]*\)/)||[''])[0];
      B.money(5000000);
      B.click('Cược trận cầu'); B.scrollTo('Chương 5');
      return JSON.stringify(R);})()""")
    await asyncio.sleep(.2)
    ck('bảng L mở được', res['open'])
    ck('ch1m1 không điều kiện, không +/−',
       res['ch1'] is None and '+' not in (res['ch1t'] or '') and '−' not in (res['ch1t'] or ''), res['ch1'])
    ck('ch1m5: Điều kiện giờ (không tiền)', res['m5'] == 'mm-rw-need|Điều kiện: từ 12:00 đến 19:00', res['m5'])
    ck('ch5m21: Điều kiện có 90.000₫ + giờ, không −',
       res['m21'] == 'mm-rw-need|Điều kiện: có 90.000₫, từ 17:00 đến 23:00', res['m21'])
    ck('ch5m22: Điều kiện có 50.000₫ + giờ, không +',
       res['m22'] == 'mm-rw-need|Điều kiện: có 50.000₫, từ 18:00 đến 23:00', res['m22'])
    d = res['m22d']
    ck('ch5m22 chi tiết: chỉ Điều kiện, không lộ tỉ lệ/không được trả',
       'Điều kiện: có 50.000₫, từ 18:00 đến 23:00' in d
       and 'Mang theo' not in d and 'Được trả sau khi xong' not in d
       and '95%' not in d and 'Thua' not in d and '+' not in d and '−' not in d, d[:400])
    d = res['m23d']
    ck('ch5m23 chi tiết: từ 15:00 đến 18:15, không "không bao giờ trúng"',
       'Điều kiện: có 20.000₫, từ 15:00 đến 18:15' in d
       and 'không bao giờ' not in d and 'Được trả sau khi xong' not in d, d[:400])
    d = res['m24d']
    ck('ch5m24 chi tiết: có 10.000₫, không "Trả trước"',
       'Điều kiện: có 10.000₫, từ 20:00 đến 3:00' in d
       and 'Trả trước' not in d and 'Được trả sau khi xong' not in d, d[:400])
    d = res['m25d']
    ck('ch5m25 chi tiết: Điều kiện + đường về không dấu −',
       'Điều kiện: có 30.000₫, từ 22:00 đến 3:00' in d
       and 'đi xe ôm mất 30.000₫, bị phạt lái xe 100.000₫, đi bộ không mất gì' in d
       and '−' not in d and '+' not in d, d[:400])
    d = res['m21d']
    ck('ch5m21 chi tiết: chỉ Điều kiện, không "Trừ khi xong"',
       'Điều kiện: có 90.000₫, từ 17:00 đến 23:00' in d
       and 'Trừ khi xong' not in d and 'Được trả sau khi xong' not in d, d[:400])
    ck('ví 10k: ch5m22 đỏ nhạt + "(còn thiếu 40.000₫)"',
       (res['m22w'] or '').startswith('mm-rw-cost') and '(còn thiếu 40.000₫)' in res['m22thieu'], res['m22thieu'])
    ck('ví 10k: ch5m21 báo thiếu + gợi ý Grap',
       '(còn thiếu 80.000₫)' in res['m21thieu'] and 'Hết tiền? Bấm I, mở Grap chạy vài đơn.' in res['m21thieu'], res['m21thieu'][:400])
    ck('ví 10k: header "Điều kiện" báo thiếu', 'còn thiếu 80.000₫' in res['hdthieu'], res['hdthieu'])
    await g.shot('boardL_ch5_' + tag)
    await g.js("window.__BL.scrollTo('Chương 1')")
    await asyncio.sleep(.2); await g.shot('boardL_ch1_' + tag)
    # chương 7: ch7m32 cược mũ bảo hiểm cần 150k
    res7 = await js(g, r"""(()=>{const B=window.__BL;const R={};
      B.load(%s); GH.mmenu.refresh();
      R.money=GH.player.state.money;
      R.m32=B.rw('Ván cược mũ bảo hiểm');
      B.click('Ván cược mũ bảo hiểm'); R.m32d=B.txt();
      B.scrollTo('Chương 7');
      return JSON.stringify(R);})()""" % json.dumps(D40))
    await asyncio.sleep(.2)
    ck('ch7m32: Điều kiện có 150.000₫ + giờ, không lộ kèo',
       res7['m32'] == 'mm-rw-need|Điều kiện: có 150.000₫, từ 16:00 đến 23:00'
       and 'Thua' not in res7['m32d'] and '+' not in res7['m32d'] and '−' not in res7['m32d'],
       (res7['money'], res7['m32'], res7['m32d'][:400]))
    await g.shot('boardL_ch7_' + tag)
    # chương 9: cần quà 80k, sạp trừ thẳng vào ví
    res9 = await js(g, r"""(()=>{const B=window.__BL;const R={};
      B.load(%s); GH.mmenu.refresh();
      R.m43=B.rw('Sinh nhật người thương');
      B.click('Sinh nhật người thương'); R.m43d=B.txt();
      B.scrollTo('Chương 9');
      return JSON.stringify(R);})()""" % json.dumps(D40))
    await asyncio.sleep(.2)
    ck('ch9m43: Điều kiện có 80.000₫ + giờ',
       res9['m43'] == 'mm-rw-need|Điều kiện: có 80.000₫, từ 14:00 đến 19:00', res9['m43'])
    d = res9['m43d']
    ck('ch9m43 chi tiết: giá sạp trừ ví, không +/−',
       'Giá quà trừ thẳng vào ví khi mua: 8.000.000₫, 300.000₫, 80.000₫.' in d
       and '+' not in d and '−' not in d and 'Được trả sau khi xong' not in d, d[:400])
    await g.shot('boardL_ch9_' + tag)
    # cảnh thiếu tiền ở chương 5 để chụp
    await g.js("window.__BL.load(%s);GH.mmenu.refresh();window.__BL.money(10000);window.__BL.click('Cược trận cầu');window.__BL.scrollTo('Chương 5')" % json.dumps(D14))
    await asyncio.sleep(.2); await g.shot('boardL_ch5_thieu_' + tag)
    bad = [n for n, ok in R if not ok]
    print('KETQUA: %d/%d PASS%s' % (len(R) - len(bad), len(R), ('  FAIL: ' + ', '.join(bad)) if bad else ''), flush=True)