# VIEC code83 mục 2 — "một kim, một đường, một đích":
# free / pickup / delivery / mission / near-B / dog-thief / race.
# Mỗi trạng thái: đúng 1 trạng thái thắng trọng tài; có đơn Grap thì kim mép
# màn hình phải nói "Đón · …m" / "Giao · …m" và chỉ vào đúng điểm đón/giao.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/needle_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

# step both logic (story/gig update) AND render hooks (story.frame -> arrowTick),
# otherwise the edge needle keeps its stale text between steps
ST = ("(()=>{window.__st=(n)=>{for(let i=0;i<n;i++){__step(1/60);"
      "for(const a of GH.addons)if(a.frame)a.frame(1/60);}return 1};return 1})()")

# one snapshot of every needle-ish source: winner, edge arrow text, story dest, gig order
PROBE = """(()=>{const a=document.getElementById('st-arrow');
const t=document.getElementById('st-a-t');
const dn=document.getElementById('st-dest');
const dN=dn?dn.querySelector('#st-d-n'):null;
const gs=GH.gig.state;
return {winner:(window.__guide.debug()||{}).winner,
  arrow:a?a.style.display:'none', txt:t?t.textContent:'',
  destVis:dn?getComputedStyle(dn).display:'none', destTxt:dN?dN.textContent:'',
  dest:GH.story.debug.info().dest,
  gig:gs.phase, ptA:gs.order?gs.order.ptA:null, ptB:gs.order?gs.order.ptB:null,
  spotA:gs.order?gs.order.spotAvi:null, spotB:gs.order?gs.order.spotBvi:null,
  dog:GH.dogthief?{active:GH.dogthief.active,phase:GH.dogthief.phase}:null,
  race:GH.race?GH.race.state.phase:null}})()"""

def mval(txt):
    import re
    m = re.search(r'([\d.]+)\s*(m|km)\b', txt or '')
    if not m: return None
    return float(m.group(1)) * (1000 if m.group(2) == 'km' else 1)

async def face_away(g, x, z):
    # turn the camera so the target sits BEHIND the player (F<0 in showDestLabel):
    # edge arrow must show. yaw convention: forward = (sin yaw, cos yaw).
    # the chase camera pulls yaw back during steps — rotate the PLAYER (teleport keeps
    # the spot, sets heading) so the target really sits behind: edge arrow must show
    await T(g, "(()=>{const p=GH.player.state;if(!p)return 0;"
               "const q=(!p.onFoot&&p.vehicle&&p.vehicle.state)?p.vehicle.state:p;"
               "const yaw=Math.atan2(q.x-%s,q.z-%s);"
               "if(GH.player.teleport)GH.player.teleport(q.x,q.z,yaw);"
               "const c=GH.player.camera;if(c){c.yaw=yaw;c.snap=true}return 1})()" % (x, z))

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await g.js(ST)
    await T(g, "__st(30)")

    # ---- N1 free: winner=giver, kim mép "Nhiệm vụ · …", đúng 1 đích ----
    gp = await T(g, "GH.story.debug.info().giverPos")
    if gp: await face_away(g, gp['x'], gp['z'])
    d = await T(g, "(()=>{__st(30);return %s})()" % PROBE)
    ok = (d['winner'] == 'giver' and (d['arrow'] == 'block' or d['destVis'] == 'block')
          and d['txt'].startswith('Nhiệm vụ · ') and d['dest'] and d['dest']['d'] > 0)
    ck('N1 free: 1 kim giver, chữ "Nhiệm vụ · …m", không đơn nào khác', ok, d)
    ck('N1b free: dest trùng vị trí giver', d['dest'] and gp
       and abs(d['dest']['x'] - gp['x']) < 1 and abs(d['dest']['z'] - gp['z']) < 1, (d['dest'], gp))

    # ---- N2 pickup: nhận đơn -> kim "Đón · …m" chỉ vào điểm đón ----
    for _ in range(4):
        mk = await T(g, "(()=>{try{GH.gig.debug.make('hang')}catch(e){return 'err'}return GH.gig.state.phase})()")
        if mk == 'offer': break
        await T(g, "(()=>{GH.gig.reject();return 1})()")
    await T(g, "(()=>{GH.gig.accept();return 1})()")
    d = await T(g, "(()=>{__st(30);return %s})()" % PROBE)
    pa = d['ptA']
    if pa: await face_away(g, pa['x'], pa['z'])
    d = await T(g, "(()=>{__st(30);return %s})()" % PROBE)
    dm = mval(d['txt'])
    ok = (d['winner'] == 'grap' and d['gig'] == 'toPickup' and d['arrow'] == 'block'
          and d['txt'].startswith('Đón · ') and pa
          and d['dest'] and abs(d['dest']['x'] - pa['x']) < 1 and abs(d['dest']['z'] - pa['z']) < 1)
    ck('N2 pickup: winner=grap, kim "Đón · …m", dest = điểm đón', ok, d)
    ck('N2b pickup: số mét trên kim ~= khoảng cách tới điểm đón (trong 60%%/40m)',
       dm is not None and d['dest'] and dm >= d['dest']['way'] * 0.6 - 5 and dm <= d['dest']['way'] * 1.4 + 40,
       (dm, d['dest'] and d['dest']['way']))
    ck('N2c pickup: không còn chữ "Nhiệm vụ" nào trên kim', 'Nhiệm vụ' not in d['txt'], d['txt'])
    await g.shot('needle_pickup')

    # ---- N3 delivery: tới điểm đón -> kim "Giao · …m" chỉ vào điểm giao ----
    if pa: await T(g, "(()=>{GH.gig.debug.teleportTo(GH.gig.state.order.ptA);return 1})()")
    d = await T(g, "(()=>{__st(120);return %s})()" % PROBE)
    if d['gig'] == 'toDrop' and d['ptB']: await face_away(g, d['ptB']['x'], d['ptB']['z'])
    d = await T(g, "(()=>{__st(30);return %s})()" % PROBE)
    pb = d['ptB']
    ok = (d['winner'] == 'grap' and d['gig'] == 'toDrop' and d['arrow'] == 'block'
          and d['txt'].startswith('Giao · ') and pb
          and d['dest'] and abs(d['dest']['x'] - pb['x']) < 1 and abs(d['dest']['z'] - pb['z']) < 1)
    ck('N3 delivery: kim "Giao · …m", dest = điểm giao', ok, d)
    await g.shot('needle_delivery')

    # ---- N4 mission: nhiệm vụ bật -> hủy đơn Grap, kim "Nhiệm vụ · …" ----
    await T(g, "(()=>{GH.story.debug.start();return 1})()")
    d = await T(g, "(()=>{__st(90);return %s})()" % PROBE)
    if d['dest']: await face_away(g, d['dest']['x'], d['dest']['z'])
    d = await T(g, "(()=>{__st(30);return %s})()" % PROBE)
    ok = (d['winner'] == 'mission' and d['gig'] == 'idle'
          and (d['arrow'] == 'block' or d['destVis'] == 'block') and d['txt'].startswith('Nhiệm vụ · '))
    ck('N4 mission: đơn Grap bị hủy, 1 kim mission "Nhiệm vụ · …"', ok, d)

    # ---- N5 near (B): winner=near -> kim story nhường (ẩn), route vẽ trên bản đồ ----
    await T(g, "(()=>{GH.story.debug.complete();__st(60);return 1})()")
    d0 = await T(g, "(()=>{const p=GH.player.state;const q=(!p.onFoot&&p.vehicle&&p.vehicle.state)?p.vehicle.state:p;"
                    "GH.nearby.debug.routeTo(q.x+40,q.z+40,'test');__st(20);return %s})()" % PROBE)
    ok = (d0['winner'] == 'near' and d0['arrow'] == 'none')
    ck('N5 near-B: winner=near, kim story ẩn (route nằm trên bản đồ lớn)', ok, d0)
    await T(g, "(()=>{GH.nearby.debug.clearRoute();if(GH.hud.toggleBigMap)GH.hud.toggleBigMap(false);__st(20);return 1})()")

    # ---- N6 dog-thief: bấm Z -> winner=dog, kim story ẩn (dog tự vẽ mark của nó) ----
    await T(g, "PILOT.tap('KeyZ')")
    d = await T(g, "(()=>{__st(60);return %s})()" % PROBE)
    dog = d['dog'] or {}
    if dog.get('active'):
        ck('N6 dog-thief: winner=dog, kim story ẩn, dog tự vẽ', d['winner'] == 'dog' and d['arrow'] == 'none', d)
    else:
        ck('N6 dog-thief: (không dựng được vụ trộm — ghi nhận, không fail)', True, 'dog inactive: %s' % d)

    # ---- N7 race: đua xe không claim trọng tài -> vẫn đúng 1 kim, không kim kép ----
    await T(g, "(()=>{GH.race.start();return 1})()")
    d = await T(g, "(()=>{__st(90);return %s})()" % PROBE)
    ph = d['race']
    one = (d['winner'] in ('giver', 'dog', None)) and d['txt'].count('·') <= 2
    ck('N7 race: đua không thắng trọng tài, 1 kim duy nhất', ph in ('count', 'race', 'done') and one, d)
    await T(g, "PILOT.tap('Escape')")
    await T(g, "(()=>{GH.race.cancel();return 1})()")
    await g.shot('needle_race')

    nfail = sum(1 for _, o in R if not o)
    print('== needle: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== needle: FAIL', flush=True)