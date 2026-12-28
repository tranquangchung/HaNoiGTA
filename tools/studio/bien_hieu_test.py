# VIEC code89 #3: kiem tra toan bo diem mua B — bien ngau nhieu gan qua 6 m
# co ghi nganh khac khong? + do bi xe/cay/cot che mat.
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

# word -> trade category of a random dressing sign
def cat_of(word):
    w = word.upper()
    def has(*ks): return any(k in w for k in ks)
    if has('VÀNG', 'BẠC', 'ĐÁ QUÝ'): return 'vàng'
    if has('NHÀ NGHỈ', 'PHÒNG'): return 'nhà nghỉ'
    if has('SỬA XE', 'VÁ SĂM', 'THAY DẦU', 'KHOÁ', 'ĐÁNH CHÌA'): return 'sửa xe'
    if has('BIA HƠI', 'RƯỢU', 'TRÀ ĐÁ', 'CAFÉ', 'CAFE'): return 'đồ uống'
    if has('PHỞ', 'CƠM', 'BÚN', 'BÁNH', 'CHÈ', 'XÔI', 'LẨU', 'NƯỚNG', 'NHẬU',
           'GÀ', 'VỊT', 'CÁ', 'HẢI SẢN', 'NEM', 'TRỨNG', 'PATE'): return 'đồ ăn'
    if has('THUỐC'): return 'thuốc'
    return 'khác'

# buy-point category -> which sign categories are acceptable within 6 m
OK = {
    'vàng': {'vàng'},
    'buôn bán': {'vàng', 'khác'},            # generic trade shops: gold-ish or neutral ok
    'đồ ăn': {'đồ ăn'},
    'đồ uống': {'đồ uống'},
    'nhà nghỉ': {'nhà nghỉ'},
    'sửa xe': {'sửa xe'},
    'xăng': {'sửa xe', 'khác'},
    'thuốc': {'thuốc'},
    'bia hơi': {'đồ uống'},
}

COLLECT = """(()=>{try{const A=(id)=>GH.addons.find(a=>a.id===id);
  const T=A('trade'),L=A('life').debug,dz=A('dressing'),D=dz.debug||dz,F=A('fuel');
  const bp=[];
  const add=(id,cat,vi,x,z)=>bp.push({id,cat,vi,x,z});
  for(const s of T.shops) add(s.id, s.id==='hangbac'?'vàng':'buôn bán', s.vi, s.px, s.pz);
  for(const p of L.places) add('place:'+p.id,'đồ ăn',p.vi,p.x,p.z);
  for(const n of L.inns) add('inn:'+n.id,'nhà nghỉ',n.vi,n.x,n.z);
  if(L.hosp) add('hosp','thuốc',L.hosp.vi||'Bệnh viện',L.hosp.x,L.hosp.z);
  for(const s of (F.stations||[])) add('fuel','xăng','Cây xăng',s.x,s.z);
  const nl=GH.nails; if(nl&&nl.stalls) nl.stalls.forEach((s,i)=>add('nail'+i,'sửa xe','Quán vá xe',s.x,s.z));
  const gb=GH.garage&&GH.garage.bay; if(gb) add('garage','sửa xe','Độ xe',gb.x,gb.z);
  const bs=GH.biahoi&&GH.biahoi.stall; if(bs) add('biahoi','bia hơi','Quán bia hơi',bs.x,bs.z);
  const signs=D.signs().map(s=>({k:s[0],x:s[1],z:s[2],y:s[3],w:s[4]}));
  const boxes=D.propBoxes();
  const out=bp.map(b=>{
    let best=null,bd=1e9;
    for(const s of signs){const d=Math.hypot(s.x-b.x,s.z-b.z); if(d<bd){bd=d;best=s;}}
    let block=0;
    for(const bx of boxes) if(bx[5]>=2 && bx[1]<b.x+4 && bx[3]>b.x-4 && bx[2]<b.z+4 && bx[4]>b.z-4) block++;
    const sco=D.nearScooter(b.x,b.z,6)?1:0;
    return {id:b.id,cat:b.cat,vi:b.vi,x:+b.x.toFixed(1),z:+b.z.toFixed(1),
      sign:best&&bd<=6?best.w+'('+best.k+' '+bd.toFixed(1)+'m)':'', bd:best?+bd.toFixed(1):-1,
      block,sco};
  });
  return JSON.stringify({n:bp.length,rows:out});}catch(e){return 'ERR '+(e&&e.message||e)}})()"""

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js("(()=>{for(let i=0;i<60;i++)__step(1/60)})()")
    info = await g.js(COLLECT)
    if not info.startswith('{'):
        print('JS FAIL:', repr(info)[:400], flush=True); return
    d = json.loads(info)
    print('buy points:', d['n'], flush=True)
    bad = []
    print('%-22s %-9s %-22s %-28s %s' % ('id', 'cat', 'ban gi', 'bien gan nhat', 'khop'))
    for r in d['rows']:
        ok = '-'
        if r['sign']:
            c = cat_of(r['sign'].split('(')[0])
            ok = 'OK' if c in OK.get(r['cat'], {c}) else 'SAI'
        if ok == 'SAI': bad.append(r)
        print('%-22s %-9s %-22s %-28s %s  block=%d sco=%d' %
              (r['id'][:22], r['cat'], (r['vi'] or '')[:22], r['sign'] or '(trong 6m khong co bien)', ok, r['block'], r['sco']))
    print('\n=== SAI (%d) ===' % len(bad), flush=True)
    for r in bad:
        print('SIGNSKIP %s: {x:%s, z:%s, r:6, keep:[]}  // %s — bien %s' %
              (r['id'], r['x'], r['z'], r['vi'], r['sign']), flush=True)
    print('done')