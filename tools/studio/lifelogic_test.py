# VIEC code48: kiểm logic ngày/ăn/xăng/gục/ngủ/tiền (mục 1-6).
# Chạy: OUT=../anh SIZE=1280,660 timeout 90 python3 -u tools/studio/play.py tools/studio/lifelogic_test.py
import sys, os, asyncio, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(sec){const n=Math.round(sec*60);for(let i=0;i<n;i++)__step(1/60)},
    stat(){const s=GH.player.state;return {money:s.money,hp:+s.health.toFixed(2),fed:+(s.fed||0).toFixed(2),
      dead:!!s.dead,x:Math.round(s.x),z:Math.round(s.z),dayT:+GH.state.dayT.toFixed(4),dayN:GH.state.dayN||0}},
    tp(x,z){GH.player.teleport(x,z,GH.player.state.heading||0);this.steps(.2)},
    hosp(){const l=GH.addons.find(a=>a.id==='life');return l.debug.hosp},
    inns(){const l=GH.addons.find(a=>a.id==='life');return l.debug.inns},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    phone(){const p=GH.addons.find(a=>a.id==='phone');return p},
    pdebug(){const p=GH.addons.find(a=>a.id==='phone');return p.debug()},
    act(a){const p=GH.addons.find(a=>a.id==='phone');return p.act(a)},
    open(v){const p=GH.addons.find(a=>a.id==='phone');p.setOpen(v!==false)},
    kill(){GH.player.state.health=0;this.steps(.1)},
    stars(){return GH.police.stars},
    heat(n){GH.police.heatCap=3;GH.police.addHeat(n,{witnessed:true})},
    dismount(){const s=GH.player.state;if(s.vehicle){try{GH.player.detachVehicle()}catch(e){}}},
    storyInfo(){return GH.story.debug.info()},
    startM(id){return GH.story.debug.start(id)},
    setDayT(t){GH.state.dayT=t},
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
    # ---------- #1 NGÀY DÀI: dayLen 1200, wrap dayN ----------
    r = await js(g, "(()=>{const s=window.__T.stat();const t0=s.dayT,n0=s.dayN;window.__T.setDayT(t0+0.995);"
                    "window.__T.steps(2);const s2=window.__T.stat();return {t0,n0,t2:s2.dayT,n2:s2.dayN}})()")
    ck('#1 dayT wrap -> dayN+1', r['n2'] == r['n0'] + 1, r)
    src = open('src/core/00_const.js').read()
    ck('#1 dayLen=1200', 'dayLen: 1200' in src)
    life_code = '\n'.join(l.split('//')[0] for l in open('src/addons/life.js').read().split('\n'))
    ck('#1 life.js không còn 480 cứng (ngoài chú thích)', not re.search(r'\b480\b', life_code))
    # ---------- #2 ĂN: HUNGER_RATE 100->20 trong ~14 phút ----------
    r = await js(g, "(()=>{const s=GH.player.state;s.fed=100;window.__T.steps(60);const s2=window.__T.stat();"
                    "const rate=(100-s2.fed)/60;return {fed:s2.fed,rate,minTo20:(s2.fed-20)/(rate*60)}})()")
    ck('#2 tốc độ đói ~1/10.5 mỗi giây', abs(r['rate'] - 1 / 10.5) < r['rate'] * 0.15 + 1e-6, r)
    ck('#2 hết bụng 100->20 ~14 phút', 12.5 < r['minTo20'] < 15.5, r)
    # ---------- #3 XĂNG: BURN xe máy+mô tô giảm một nửa (tĩnh) ----------
    fuel = open('src/addons/fuel.js').read()
    ck('#3 BURN scooter 4/960', re.search(r"scooter: 4 / 960", fuel) is not None)
    ck('#3 BURN motor 6/960', re.search(r"motor: 6 / 960", fuel) is not None)
    # ---------- #4 GỤC NGÃ ----------
    hosp = await js(g, "window.__T.hosp()")
    ck('#4 ctx.hosp tồn tại', hosp and hosp.get('x') is not None, hosp)
    # 4a. gục không nhiệm vụ, có tiền: phí 45.000, tỉnh ở bệnh viện, máu 60
    r = await js(g, "(()=>{window.__T.open(false);window.__T.dismount();const s=GH.player.state;s.money=50000;s.health=70;s.fed=80;"
                    "window.__T.tp(400,300);window.__T.kill();const d=window.__T.stat();"
                    "window.__T.steps(2.3);const w=window.__T.stat();const ts=window.__T.toasts();"
                    "return {dead:d.dead,hp:w.hp,money:w.money,x:w.x,z:w.z,fed:w.fed,hosp:window.__T.hosp(),ts:ts}})()")
    ck('#4a màn tối 2s rồi tỉnh', r['dead'] and not r['hp'] == 0, r['dead'])
    ck('#4a máu về 60, bụng giữ nguyên', r['hp'] == 60 and 78 < r['fed'] < 82, r)
    ck('#4a tỉnh ở cổng bệnh viện', abs(r['x'] - r['hosp']['x']) < 15 and abs(r['z'] - r['hosp']['z']) < 15, r)
    ck('#4a viện phí 45.000', r['money'] == 5000, r['money'])
    ck('#4a dòng "Tỉnh dậy ở bệnh viện...45.000"', any('Tỉnh dậy ở bệnh viện' in t and '45.000' in t for t in r['ts']), r['ts'])
    # 4b. hết tiền -> câu miễn phí
    r = await js(g, "(()=>{const s=GH.player.state;s.money=0;s.health=100;window.__T.kill();window.__T.steps(2.3);"
                    "const w=window.__T.stat();const ts=window.__T.toasts();return {money:w.money,hp:w.hp,ts:ts}})()")
    ck('#4b không đồng nào -> miễn phí, tiền không âm', r['money'] == 0 and r['hp'] == 60, r)
    ck('#4b câu miễn phí', any('miễn phí' in t for t in r['ts']), r['ts'])
    # 4c. đang nhiệm vụ cốt truyện -> hỏng + dòng "làm lại"
    r = await js(g, "(()=>{const ok=window.__T.startM('ch1m1');const info0=window.__T.storyInfo();"
                    "GH.player.state.money=50000;window.__T.kill();window.__T.steps(2.3);"
                    "const info=window.__T.storyInfo();const ts=window.__T.toasts();"
                    "return {ok,active0:info0.cur,active:info.cur,ts:ts}})()")
    ck('#4c nhiệm vụ hỏng khi gục', r['ok'] and r['active'] is None, r)
    ck('#4c dòng "Nhiệm vụ dở dang...làm lại nhé"', any('Nhiệm vụ dở dang' in t and 'làm lại' in t for t in r['ts']), r['ts'])
    # 4d. gục khi bị truy nã -> hết sao
    r = await js(g, "(()=>{window.__T.heat(3);const s0=window.__T.stars();GH.player.state.health=0;window.__T.steps(2.3);"
                    "return {s0,s1:window.__T.stars()}})()")
    ck('#4d gục khi truy nã -> hết sao', r['s0'] >= 2 and r['s1'] == 0, r)
    # 4e. gục ở MỌI 10 chương: tỉnh ở bệnh viện, không kẹt
    ids = ['ch1m1','ch2m6','ch3m11','ch4m16','ch5m21','ch6m26','ch7m31','ch8m36','ch9m41','ch10m46']
    rows = await js(g, "(()=>{const out=[];const ids=%s;const H=window.__T.hosp();"
                      "for(const id of ids){const ok=window.__T.startM(id);GH.player.state.money=50000;GH.player.state.health=100;"
                      "window.__T.kill();window.__T.steps(2.4);const w=window.__T.stat();"
                      "const act=!!window.__T.storyInfo().cur;"
                      "out.push({id,ok,hp:w.hp,atH:Math.abs(w.x-H.x)<20&&Math.abs(w.z-H.z)<20,act});}"
                      "return out})()" % json.dumps(ids))
    ck('#4e gục đủ 10 chương, đều tỉnh ở bệnh viện, máu 60', all(x['ok'] and x['hp'] == 60 and x['atH'] and not x['act'] for x in rows), rows)
    ck('#4e không kẹt sau 10 lần gục', await js(g, "(()=>{window.__T.steps(1);return !!GH.player.state&&!GH.player.state.dead})()"))
    await snap(g, 'hosp_gate')
    # ---------- #5 NGỦ ----------
    inns = await js(g, "window.__T.inns()")
    ck('#5 có >=4 nhà nghỉ', len(inns) >= 4, len(inns))
    # 5a. xa nhà nghỉ: nút tìm + chỉ đường, sleep bị chặn
    r = await js(g, "(()=>{window.__T.tp(-100,400);window.__T.open(true);window.__T.act('app:time');"
                    "const html=(document.querySelector('.ph-body')||{textContent:''}).textContent;"
                    "window.__T.act('findbed');const d1=window.__T.pdebug();window.__T.act('sleep');const d2=window.__T.pdebug();"
                    "return {html:html.slice(0,300),fb:d1.lastResult,sl:d2.lastResult}})()")
    ck('#5a nút "Tìm nhà nghỉ gần nhất"', 'Tìm nhà nghỉ' in r['html'], r['html'][:200])
    ck('#5a findbed chỉ hướng', r['fb'] and r['fb']['ok'] and ' m' in r['fb']['vi'] and 'đi về' in r['fb']['vi'], r['fb'])
    ck('#5a sleep xa -> chặn', r['sl'] and not r['sl']['ok'] and 'không ngủ được' in r['sl']['vi'], r['sl'])
    # 5b. gần nhà nghỉ + ban ngày -> ngủ được, dậy 7:00, trừ 20.000
    inn = inns[0]
    r = await js(g, "(()=>{const n=window.__T.inns()[0];window.__T.dismount();window.__T.tp(n.x+3,n.z+3);"
                    "GH.player.state.money=50000;window.__T.setDayT(0.25);const m0=GH.player.state.money,n0=GH.state.dayN||0;"
                    "window.__T.act('sleep');const s=window.__T.stat();const d=window.__T.pdebug();"
                    "return {m0,dayT:s.dayT,dayN:s.dayN,n0,money:s.money,ok:d.lastResult}})()")
    ck('#5b ngủ ban ngày được, dậy 7:00', r['ok'] and r['ok']['ok'] and abs(r['dayT'] - 1/24) < 0.01 and r['dayN'] == r['n0'] + 1, r)
    ck('#5b phí ngủ 20.000', r['m0'] - r['money'] == 20000, r)
    # 5c. đang nhiệm vụ -> báo lý do
    r = await js(g, "(()=>{window.__T.startM('ch3m11');window.__T.act('sleep');const d=window.__T.pdebug();"
                    "return {ok:d.lastResult}})()")
    ck('#5c đang nhiệm vụ -> báo lý do, không ngủ', r['ok'] and not r['ok']['ok'] and len(r['ok']['vi']) > 5, r)
    await snap(g, 'sleep_far')
    # ---------- #6 TIỀN TRÊN TRỜI (tĩnh: phần thưởng sửa + toast viết câu) ----------
    ev = open('src/addons/events.js').read()
    rl = open('src/addons/redlight.js').read()
    bh = open('src/addons/biahoi.js').read()
    ck('#6a múa rối: thưởng 0, thể lực đầy + câu chào', 'puppet: 0' in ev and 'stMax' in ev and 'Chú Tễu cúi chào' in ev)
    ck('#6b bia hơi HOME_REWARD=0 + giữ câu khen', re.search(r'HOME_REWARD = 0', bh) and 'an toàn' in bh)
    ck('#6c redlight 30.000 + 1 lần/ngày', 'CH_REWARD = 30000' in rl and 'payDay' in rl and 'dayN' in rl)
    # #7 toast tiền ngoài cốt truyện: không còn dấu +/− trước số tiền
    bad = []
    for f in ['src/addons/grab.js','src/addons/collect.js','src/addons/garage.js','src/addons/life.js',
              'src/addons/nails.js','src/addons/phone.js','src/addons/boats.js','src/addons/shipper.js',
              'src/core/30_player.js','src/core/40_missions.js','src/addons/events.js','src/addons/biahoi.js',
              'src/addons/redlight.js']:
        for i, ln in enumerate(open(f).read().split('\n'), 1):
            # dấu +/− HIỆN trong câu chữ TIỀN (bỏ qua toast máu/HP)
            if 'toast' in ln and ('₫' in ln or 'fmtVND' in ln or 'fmtMoney' in ln or 'vnd(' in ln) \
               and re.search(r"−|'\+'|\+\$\{", ln):
                bad.append(f + ':' + str(i))
    ck('#7 không còn toast tiền +/− ngoài cốt truyện', not bad, bad)
    await snap(g, 'inn')
    await g.js("window.__T.open(false)")

async def main(g):
    await run(g)
    p = sum(1 for _, ok in R if ok)
    print('== lifelogic: %d/%d PASS' % (p, len(R)), flush=True)

if __name__ == '__main__':
    asyncio.run(main)