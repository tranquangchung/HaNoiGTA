# code46: bảng L — chọn dòng THEO ID nhiệm vụ (data-mid), không đếm số lần bấm.
# Kiểm: khối TÀI CHÍNH đầu bảng, "Giờ hẹn: H:MM", "Gặp X ở y", dòng khoá "Xong
# nhiệm vụ N trước", done thì tên không hiện Điều kiện, thiếu tiền thì đỏ + gợi ý Grap.
# Chạy: OUT=../anh SIZE=1100,620 timeout 90 python3 -u tools/studio/play.py tools/studio/boardL_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

BL = r"""(()=>{
  window.__BL={
    P(){return document.querySelector('#mm-root .mm-panel')},
    row(id){return document.querySelector('#mm-root .mm-row[data-mid="'+id+'"]')||null},
    tt(id){const r=this.row(id);return r?r.textContent.replace(/\s+/g,' ').trim():null},
    sub(id){const r=this.row(id);if(!r)return null;const n=r.nextElementSibling;
      return n&&n.classList.contains('mm-sub')?n.textContent.replace(/\s+/g,' ').trim():null},
    desc(id){const r=this.row(id);if(!r)return null;let n=r.nextElementSibling;
      while(n&&!(n.classList&&n.classList.contains('mm-desc')))n=n.nextElementSibling;
      return n?n.textContent.replace(/\s+/g,' ').trim():null},
    // chọn dòng: chỉ bấm khi CHƯA chọn (bấm lần 2 vào dòng đang sel = đóng bảng)
    sel(id){const r=this.row(id);if(!r)return false;
      if(!r.classList.contains('sel'))r.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      return true},
    txt(){return this.P()?this.P().textContent.replace(/\s+/g,' ').trim():''},
    scrollTo(t){const p=this.P();if(!p)return false;const h=Array.from(p.querySelectorAll('.mm-cht')).find(e=>e.textContent.indexOf(t)>=0);if(!h)return false;const ch=h.closest('.mm-ch');const pr=p.getBoundingClientRect(),cr=ch.getBoundingClientRect();p.scrollTop+=cr.top-pr.top-8;return true},
    load(done){GH.story.debug.load({introSeen:true,done:done,paid:[]});return true},
    money(n){GH.player.state.money=n;GH.mmenu.refresh();return GH.player.state.money},
    open(){if(!GH.mmenu.isOpen)GH.mmenu.toggle();return GH.mmenu.isOpen},
  };
  return 'ok';})()"""

D20 = (['ch1m%d' % i for i in range(1, 6)] + ['ch2m%d' % i for i in range(6, 11)]
       + ['ch3m%d' % i for i in range(11, 16)] + ['ch4m%d' % i for i in range(16, 21)])

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

async def run(g):
    tag = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(BL)
    # __step vài giây để life/fuel addon chạy trước (fed/xăng chỉ có số sau tick đầu)
    await g.js("window.__BL.load(%s);window.__BL.money(5000000);for(let i=0;i<150;i++)__step(1/60);window.__BL.open()" % json.dumps(D20))
    await asyncio.sleep(.3)
    res = await js(g, r"""(()=>{const B=window.__BL;const R={};
      R.open=B.open();
      // khối TÀI CHÍNH: đầu bảng, dòng trạng thái ví/xăng/bụng + dòng Grap
      const p=B.P();
      const divs=Array.from(p.querySelectorAll('.mm-div')).map(e=>e.textContent.trim());
      R.finFirst=divs.length?divs[0]:null;
      const subs=Array.from(p.querySelectorAll('.mm-sub')).map(e=>e.textContent.replace(/\s+/g,' ').trim());
      R.finStatus=subs.find(s=>s.indexOf('Ví:')===0)||null;
      R.finGrap=subs.find(s=>s.indexOf('Hôm nay:')>=0)||null;
      // điều kiện dòng CHƯA xong (đủ tiền)
      R.c21=B.tt('ch5m21'); R.c22=B.tt('ch5m22'); R.c23=B.tt('ch5m23');
      R.c24=B.tt('ch5m24'); R.c25=B.tt('ch5m25');
      // done: tên không hiện Điều kiện (ch1m2 cần xe máy, đã ✔ trong save này)
      R.done2=B.tt('ch1m2');
      B.sel('ch1m2'); R.done2d=B.desc('ch1m2');
      // dòng khoá: "Xong nhiệm vụ N trước"; dòng mở: "Gặp X ở y"
      R.lock26=B.sub('ch6m26'); R.lock32=B.sub('ch7m32'); R.open22=B.sub('ch5m22');
      return JSON.stringify(R);})()""")
    ck('bảng L mở được', res['open'])
    ck('TÀI CHÍNH là khối đầu bảng', res['finFirst'] == 'TÀI CHÍNH', res['finFirst'])
    ck('dòng trạng thái "Ví: … · Xăng: … lít · Bụng: …"',
       bool(res['finStatus']) and '· Xăng:' in res['finStatus'] and 'lít' in res['finStatus']
       and '· Bụng:' in res['finStatus'] and ('no' in res['finStatus'] or 'đói' in res['finStatus']),
       res['finStatus'])
    ck('dòng Chạy Grap có "Hôm nay: N đơn"', bool(res['finGrap']) and 'Hôm nay:' in res['finGrap'], res['finGrap'])
    ck('ch5m21: "có 90.000₫, Giờ hẹn: 19:00"',
       (res['c21'] or '').find('Điều kiện: có 90.000₫, Giờ hẹn: 19:00') >= 0, res['c21'])
    ck('ch5m22: "có 50.000₫, Giờ hẹn: 20:00, có xe máy"',
       (res['c22'] or '').find('Điều kiện: có 50.000₫, Giờ hẹn: 20:00, có xe máy') >= 0, res['c22'])
    ck('ch5m23: "có 20.000₫, Giờ hẹn: 17:00, nhận tới trước 18:15"',
       (res['c23'] or '').find('Điều kiện: có 20.000₫, Giờ hẹn: 17:00, nhận tới trước 18:15') >= 0, res['c23'])
    ck('ch5m24: "có 10.000₫, Giờ hẹn: 22:00"',
       (res['c24'] or '').find('Điều kiện: có 10.000₫, Giờ hẹn: 22:00') >= 0, res['c24'])
    ck('ch5m25: bỏ điều kiện 30k, chỉ còn Giờ hẹn: 23:00',
       'Giờ hẹn: 23:00' in (res['c25'] or '') and '30.000' not in (res['c25'] or ''), res['c25'])
    ck('ch1m2 đã ✔: tên không hiện Điều kiện',
       'Điều kiện' not in (res['done2'] or ''), res['done2'])
    ck('ch1m2 chọn chơi lại: chi tiết hiện lại Điều kiện có xe máy',
       'có xe máy' in (res['done2d'] or '') and 'Điều kiện' in (res['done2d'] or ''), (res['done2d'] or '')[:200])
    ck('dòng khoá ch6m26: "Xong nhiệm vụ 25 trước"', res['lock26'] == 'Xong nhiệm vụ 25 trước', res['lock26'])
    ck('dòng khoá ch7m32: "Xong nhiệm vụ 31 trước"', res['lock32'] == 'Xong nhiệm vụ 31 trước', res['lock32'])
    ck('dòng mở ch5m22: "Gặp … ở …"',
       bool(res['open22']) and res['open22'].startswith('Gặp ') and ' ở ' in res['open22'], res['open22'])
    await g.js("window.__BL.scrollTo('Chương 5')")
    await asyncio.sleep(.2); await g.shot('boardL_rich_' + tag)

    # chương 7 + 10: ch7m32 bỏ 150k; ch10m47 có mũ bảo hiểm
    res7 = await js(g, r"""(()=>{const B=window.__BL;const R={};
      R.c32=B.tt('ch7m32'); R.c47=B.tt('ch10m47'); R.c49=B.tt('ch10m49');
      B.sel('ch7m32'); R.d32=B.desc('ch7m32');
      return JSON.stringify(R);})()""")
    ck('ch7m32: bỏ điều kiện 150k, chỉ "Giờ hẹn: 19:00, có xe máy"',
       (res7['c32'] or '').find('Điều kiện: Giờ hẹn: 19:00, có xe máy') >= 0 and '150.000' not in (res7['c32'] or ''),
       res7['c32'])
    ck('ch10m47: "Giờ hẹn: 9:00, có xe máy, đội mũ bảo hiểm"',
       (res7['c47'] or '').find('Điều kiện: Giờ hẹn: 9:00, có xe máy, đội mũ bảo hiểm') >= 0, res7['c47'])
    ck('ch10m49: "có 50.000₫, Giờ hẹn: 19:00"',
       (res7['c49'] or '').find('Điều kiện: có 50.000₫, Giờ hẹn: 19:00') >= 0, res7['c49'])

    # ví 10k: ch5m22 đỏ + "(còn thiếu 40.000₫)" + gợi ý Grap trong chi tiết
    res2 = await js(g, r"""(()=>{const B=window.__BL;const R={};
      B.money(10000);
      const r=B.row('ch5m22');
      R.cls=r?(r.querySelector('.mm-rw,.mm-rw-need,.mm-rw-cost')||{}).className:null;
      R.c22=B.tt('ch5m22');
      B.sel('ch5m22'); R.d22=B.desc('ch5m22');
      B.money(5000000);
      return JSON.stringify(R);})()""")
    ck('ví 10k: ch5m22 đỏ + "(còn thiếu 40.000₫)"',
       res2['cls'] == 'mm-rw-cost' and '(còn thiếu 40.000₫)' in (res2['c22'] or ''), res2)
    ck('ví 10k: chi tiết ch5m22 gợi ý "Hết tiền? Bấm I, mở Grap chạy vài đơn."',
       'Hết tiền? Bấm I, mở Grap chạy vài đơn.' in (res2['d22'] or ''), (res2['d22'] or '')[:200])
    await g.js("window.__BL.money(10000);window.__BL.scrollTo('Chương 5')")
    await asyncio.sleep(.2); await g.shot('boardL_broke_' + tag)

    bad = [n for n, ok in R if not ok]
    print('KETQUA: %d/%d PASS%s' % (len(R) - len(bad), len(R), ('  FAIL: ' + ', '.join(bad)) if bad else ''), flush=True)