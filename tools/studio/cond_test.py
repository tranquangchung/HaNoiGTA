# code46 VIEC#7: đủ 50 nhiệm vụ × (đủ điều kiện / thiếu từng điều kiện).
#  A) static: chữ "Điều kiện" trên bảng L phải khớp đúng dữ liệu game đọc
#     (def.need||def.cost, HOURS, GATES, needBike, needHelmet trong __HN_STORY__).
#  B) hành vi: đứng bộ sát giver, bấm Q —
#     - đủ ví + đúng giờ → mở thoại nhiệm vụ (không bị chặn);
#     - ví = 0 với nhiệm vụ có need → chặn, nói đúng needLine (không crash);
#     - ch5m23 quá 18:15 → GATES chặn đúng lời ông bán sổ;
#     - nhiệm vụ needBike: nhận bằng debug.start khi đi bộ → đồng hồ dừng.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/cond_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

CT = r"""(()=>{
  const SD=window.__HN_STORY__;
  const FLAT=SD.CHAPTERS.flatMap(c=>c.missions);
  window.__CT={
    ALL:FLAT.map(m=>m.id),
    def(id){return FLAT.find(m=>m.id===id)||null},
    hhmm(h){const H=Math.floor(h)%24,M=Math.round((h-Math.floor(h))*60);return H+':'+String(M).padStart(2,'0')},
    fmt(n){return Math.round(n).toLocaleString('vi-VN')+'₫'},
    // điều kiện mong đợi — cùng các trường mà game thật đọc (story.js talkToGiver/curUpd)
    exp(id){const m=this.def(id);if(!m)return null;const parts=[];
      const need=Number(m.need||m.cost)||0;
      if(need>0)parts.push('có '+this.fmt(need));
      const hrs=SD.HOURS&&SD.HOURS[id],gt=SD.GATES&&SD.GATES[id];
      if(hrs){let s='Giờ hẹn: '+this.hhmm(hrs[2]!=null?hrs[2]:hrs[0]);if(gt)s+=', nhận tới trước '+this.hhmm(gt.after);parts.push(s)}
      else if(gt)parts.push('trước '+this.hhmm(gt.after));
      if(m.needBike)parts.push('có xe máy');
      if(m.needHelmet)parts.push('đội mũ bảo hiểm');
      return parts.length?'Điều kiện: '+parts.join(', '):null},
    info(){return GH.story.debug.info()},
    // bảng L: mở, đọc .mm-tt từng dòng theo data-mid (done=[] → không dòng nào ✔)
    board(){GH.story.debug.reset();GH.story.debug.load({introSeen:true,done:[],paid:[]});
      if(!GH.mmenu.isOpen)GH.mmenu.toggle();
      const out={};
      for(const id of this.ALL){const r=document.querySelector('#mm-root .mm-row[data-mid="'+id+'"]');
        out[id]=r?r.textContent.replace(/\s+/g,' ').trim():null}
      if(GH.mmenu.isOpen)GH.mmenu.toggle();
      return out},
    prep(mid,money,hour){GH.story.debug.reset();
      const i=this.ALL.indexOf(mid);
      GH.story.debug.load({introSeen:true,done:this.ALL.slice(0,i),paid:[]});
      GH.player.state.money=money;
      if(hour!=null)GH.state.dayT=(((hour-6)%24+24)%24)/24;
      return true},
    foot(){if(GH.player.state.vehicle&&!GH.player.state.onFoot){PILOT.hold('KeyE',1);for(let i=0;i<5;i++)__step(1/60);PILOT.hold('KeyE',0);for(let i=0;i<5;i++)__step(1/60)}
      return GH.player.state.onFoot},
    spawn(mid){for(let k=0;k<400;k++){const q=this.info();
      if(k%10===9){if(q.phase==='talk')GH.story.key({code:'Escape',repeat:false});else if(q.phase!=='idle')PILOT.tap('Enter')}
      __step(1/60);
      const q2=this.info();if(q2.phase!=='idle'&&q2.phase!=='card'&&q2.phase!=='talk')return false;
      if(q2.giver===mid&&q2.giverPos&&q2.phase==='idle')return true}return false},
    near(){const q=this.info();if(!q.giverPos)return false;
      GH.player.teleport(q.giverPos.x+4,q.giverPos.z,0);
      for(let i=0;i<20;i++)__step(1/60);
      return this.info().nearGiver},
    askQ(){const lt0=this.info().lastTalk;
      GH.story.key({code:'KeyQ',repeat:false});
      for(let i=0;i<6;i++)__step(1/60);
      const q=this.info();
      return {blocked:/Cần có|khóa sổ/.test(q.lastTalk||''),lt:q.lastTalk,cur:q.cur,busy:GH.story.busy(),near:q.nearGiver}},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:240]), flush=True)

async def js(g, expr):
    return await g.js(expr)

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(CT)

    # ---- A) static: bảng L × 50 nhiệm vụ ----
    rows = await js(g, "window.__CT.board()")
    exps = await js(g, "window.__CT.ALL.map(id=>window.__CT.exp(id))")
    ids = await js(g, "window.__CT.ALL")
    bad = []
    for mid, ex in zip(ids, exps):
        t = rows.get(mid) or ''
        if ex is None:
            if 'Điều kiện' in t: bad.append((mid, 'không được ghi Điều kiện', t[:120]))
        elif ex not in t:
            bad.append((mid, ex, t[:160]))
    ck('A1: bảng L khớp điều kiện cả 50 nhiệm vụ', not bad, bad[:6])
    # mọi nhiệm vụ có need phải có needLine (thiếu là crash khi chặn ví)
    noline = await js(g, "window.__CT.ALL.filter(id=>{const m=window.__CT.def(id);return (Number(m.need||m.cost)||0)>0&&!(m.needLine&&m.needLine.vi)})")
    ck('A2: mọi need>0 đều có needLine', noline == [], noline)

    # ---- B1) đủ điều kiện: 50 × Q → không bị chặn ----
    bad2 = []
    for mid in ids:
        d = await js(g, "window.__CT.def('%s')?{h:(window.__HN_STORY__.HOURS['%s']||[])[2]}:null" % (mid, mid))
        hour = (d or {}).get('h')
        if hour is None:
            hour = 12
        await g.js("window.__CT.prep(%s,5000000,%s)" % (json.dumps(mid), json.dumps(hour)))
        ok = await js(g, "(()=>{const f=window.__CT.foot(),sp=window.__CT.spawn(%s),nr=window.__CT.near(),q=window.__CT.info();return {f:f,sp:sp,nr:nr,ph:q.phase,g:q.giver,gp:!!q.giverPos}})()" % json.dumps(mid))
        if not (isinstance(ok,dict) and ok['nr']):
            bad2.append((mid, ok)); continue
        r = await js(g, "window.__CT.askQ()")
        if r['blocked'] or not r['busy']:
            bad2.append((mid, r))
    ck('B1: đủ ví + đúng giờ thì 50/50 nhiệm vụ nhận được (Q mở thoại)', not bad2, bad2[:6])

    # ---- B2) ví = 0: nhiệm vụ có need bị chặn + nói đúng needLine ----
    needids = await js(g, "window.__CT.ALL.filter(id=>(Number(window.__CT.def(id).need||window.__CT.def(id).cost)||0)>0)")
    bad3 = []
    for mid in needids:
        d = await js(g, "({h:(window.__HN_STORY__.HOURS['%s']||[])[2],nl:(window.__CT.def('%s').needLine||{}).vi||''})" % (mid, mid))
        hour = d['h'] if d['h'] is not None else 12
        await g.js("window.__CT.prep(%s,0,%s)" % (json.dumps(mid), json.dumps(hour)))
        ok = await js(g, "window.__CT.foot()&&window.__CT.spawn(%s)&&window.__CT.near()" % json.dumps(mid))
        if not ok:
            bad3.append((mid, 'không tới được giver')); continue
        r = await js(g, "window.__CT.askQ()")
        head = (d['nl'] or '').replace('{M}', 'X').replace('{N}', 'X')[:12]
        lt = (r['lt'] or '')
        if not (r['blocked'] and (head in lt or 'Cần có' in lt)):
            bad3.append((mid, {'nl': d['nl'], 'lt': lt[:120]}))
    ck('B2: ví 0₫ — %d nhiệm vụ có need đều bị chặn đúng needLine' % len(needids), not bad3, bad3[:6])

    # ---- B3) GATES: ch5m23 quá 18:15 bị ông bán sổ từ chối ----
    await g.js("window.__CT.prep('ch5m23',5000000,19)")
    ok = await js(g, "window.__CT.foot()&&window.__CT.spawn('ch5m23')&&window.__CT.near()")
    r = (await js(g, "window.__CT.askQ()")) if ok else {'blocked': False, 'lt': 'no-place'}
    ck('B3: ch5m23 19:00 → GATES chặn "khóa sổ"', ok and r['blocked'] and 'khóa sổ' in (r['lt'] or ''), r)

    # ---- B4) needBike: nhận khi đi bộ → đồng hồ dừng ----
    bikeids = await js(g, "window.__CT.ALL.filter(id=>window.__CT.def(id).needBike)")
    bad4 = []
    for mid in bikeids:
        st = await js(g, """(()=>{GH.story.debug.reset();GH.player.state.money=5000000;
          if(!window.__CT.foot())return {err:'khong xuong xe duoc'};
          if(!GH.story.debug.start(%s))return {err:'start that bai'};
          const s0=GH.story.debug.state();const t0=s0?s0.t:null;
          for(let i=0;i<120;i++)__step(1/60);
          const s1=GH.story.debug.state();const t1=s1?s1.t:null;
          return {t0:t0,t1:t1,cur:GH.story.debug.info().cur}})()""" % json.dumps(mid))
        if st.get('err') or st['t0'] is None or st['t1'] != st['t0'] or st['cur'] != mid:
            bad4.append((mid, st))
    ck('B4: %d nhiệm vụ needBike — đi bộ thì đồng hồ dừng' % len(bikeids), not bad4, bad4[:6])

    # ---- B5) ch10m47: chưa đội mũ → có nhắc (toast) khi bắt đầu chặng ----
    toast = await js(g, """(()=>{GH.story.debug.reset();GH.player.state.money=5000000;
      window.__CT.foot();GH.story.debug.start('ch10m47');
      for(let i=0;i<30;i++)__step(1/60);
      const ts=[...(document.getElementById('sh-toasts')||{children:[]}).children].map(e=>e.textContent).join(' | ');
      return {hit:ts.indexOf('mũ bảo hiểm')>=0,s:ts.slice(-300)}})()""")
    ck('B5: ch10m47 có nhắc chuyện mũ bảo hiểm', toast['hit'], toast['s'][:200])

    bad = [n for n, ok in R if not ok]
    print('KETQUA: %d/%d PASS%s' % (len(R) - len(bad), len(R), ('  FAIL: ' + ', '.join(bad)) if bad else ''), flush=True)