# places_test.py — machine check: street names in mission cards vs real streets.
# For every mission: giver name/short/where (vi+en) and the dest beacon label.
# A claimed street name must be the real street at that point (streetAt vocabulary,
# diacritic/case insensitive); at an Old Quarter lattice crossing (dx<10 && dz<10)
# either of the two streets counts. Rules:
#  - vocab names must start Capitalised — lowercase "hàng đường" is prose, not a claim
#  - "phố/đường X Y" (>= 2 capitalised words, stops at symbol tokens like "(Q") is also
#    a claim — catches street names outside the vocabulary (e.g. old 'Nguyễn Hữu Huân')
#  - landmark phrases (chợ Đồng Xuân, Phố Cổ, hồ Gươm, cầu Long Biên...) are masked;
#    'Ba Đình' is an area name (quận Ba Đình), whitelisted
#  - objective/intro/toast lines are NOT scanned — they describe routes/destinations
#    ("chở ... tới Hàng Buồm"), not the giver's location
# giverPos is null for taxi missions (giver = passenger) → fall back to the same
# resolveSpot() start() uses, exposed via GH.story.debug.resolveSpot.
# Prints each mismatch, then exactly one line: "== places: PASS" or "== places: FAIL".
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
JS=r"""(async()=>{try{
const M=await import('/src/core/streets.js');
const D=GH.story.debug,W=window.__HN_STORY__,done=[],bad=new Set();
// fold giữ nguyên độ dài + hoa/thường để đối chiếu chữ hoa tại vị trí khớp
const strip1=(c)=>{const n=c.normalize('NFD').replace(/[̀-ͯ]/g,'');if(n==='đ')return 'd';if(n==='Đ')return 'D';return n;};
const foldC=(s)=>String(s).split('').map(strip1).join('');
const fold=(s)=>foldC(s).toLowerCase();
const ZONES=['cầu Long Biên','Gia Lâm','sông Hồng','Trần Nhật Duật','Trần Quang Khải','Cầu Gỗ','Đinh Tiên Hoàng','Hàng Khay','Lê Thái Tổ','Hàng Bài','Thanh Niên','Lạc Long Quân','Hùng Vương','Trần Duy Hưng','Đại Cồ Việt','Nguyễn Thái Học','Lý Thường Kiệt'];
const VOCAB=[].concat(M.OQ_ROWS,M.OQ_COLS,ZONES).map((n)=>[fold(n),n]);
const WL=new Set(['ba dinh']); // 'đại đường Ba Đình' = tên khu vực (quận Ba Đình), không phải tên phố
const MASK=['cho dong xuan','dong xuan market','pho co','ho guom','hoan kiem','ho tay','cau long bien','long bien bridge'];
const maskC=(s)=>{let t=foldC(s);for(const m of MASK){t=t.replace(new RegExp('(?<![a-z0-9])'+m+'(?![a-z])','gi'),'###');}return t;};
const validSet=(x,z)=>{const s=new Set();if(x==null||!isFinite(x))return s;
 s.add(fold(M.streetAt(x,z)[0]));
 if(x>300&&x<892&&z>-630&&z<-50){const i=Math.round((x-320)/62),j=Math.round((-60-z)/62);
  const dx=Math.abs(x-(320+62*i)),dz=Math.abs(z-(-60-62*j));
  if(dx<10&&dz<10&&i>=0&&i<10&&j>=0&&j<10){s.add(fold(M.OQ_ROWS[j]));s.add(fold(M.OQ_COLS[i]));}}
 return s;};
const vlist=(vs)=>[].concat(...vs).join('/');
const namesIn=(s)=>{const oc=maskC(s),t=oc.toLowerCase(),a=[];
 for(const v of VOCAB){const re=new RegExp('(?<![a-z0-9])'+v[0]+'(?![a-z])','g');let m;
  while((m=re.exec(t))){if(oc[m.index]===oc[m.index].toLowerCase())continue;a.push(v);}}
 return a;};
const TRIG=new Set(['pho','duong']);
const patClaims=(s)=>{const toks=String(s).split(/\s+/),a=[];
 for(let i=0;i<toks.length;i++){const tt=toks[i].replace(/[^\p{L}]/gu,'');
  if(tt&&TRIG.has(fold(tt))){const w=[];
   for(let k=i+1;k<toks.length&&w.length<3;k++){
    const raw=toks[k];if(!raw)break;
    const c0=raw[0];
    if(!/\p{L}/u.test(c0))break;      // token bắt đầu bằng ký hiệu → hết tên ("(Q", "—")
    if(c0===c0.toLowerCase())break;   // chữ thường → hết tên ("đường về Phố Cổ")
    w.push(raw.replace(/[.,;:!?"'()…]+$/gu,''));}
   if(w.length>=2)a.push(w.join(' '));}}
 return a;};
const at=(p)=>p?((p.x|0)+','+(p.z|0)):'-';
for(const c of W.CHAPTERS)for(const m of c.missions){
 D.load({introSeen:true,done:done.slice()});
 for(let i=0;i<400&&D.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}
 D.start(m.id);
 for(let i=0;i<150;i++)__step(1/60);
 const inf=D.info(),g=m.giver||{},gp=inf.giverPos||D.resolveSpot(g.spot),d=inf.dest;
 if(gp){const vs=validSet(gp.x,gp.z);
  const txts=[g.name,g.short,g.where&&g.where.vi,g.where&&g.where.en].filter((t)=>typeof t==='string');
  for(const t of txts){
   for(const v of namesIn(t)){if(!vs.has(v[0]))bad.add('MISMATCH '+m.id+' giver @ '+at(gp)+': "'+v[1]+'" khong phai pho o day — that: '+vlist(vs)+' | text: '+t.slice(0,70));}
   for(const cl of patClaims(t)){const f=fold(cl);if(WL.has(f))continue;
    if(!vs.has(f))bad.add('MISMATCH '+m.id+' giver @ '+at(gp)+': "'+cl+'" (pho/duong + ten) khong phai pho o day — that: '+vlist(vs)+' | text: '+t.slice(0,70));}
  }}
 if(d&&d.label){const vs=validSet(d.x,d.z);
  for(const v of namesIn(d.label)){if(!vs.has(v[0]))bad.add('MISMATCH '+m.id+' dest label @ '+at(d)+': "'+v[1]+'" khong phai pho o day — that: '+vlist(vs)+' | label: '+d.label.slice(0,70));}}
 done.push(m.id);
}
return [...bad].join('\n');}catch(e){return 'LOI '+(e&&e.stack||e)}})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    res = await g.js(JS)
    lines = [l for l in str(res).split('\n') if l.strip()]
    if lines and lines[0].startswith('LOI'):
        print('\n'.join(lines)); print('== places: FAIL')
        return
    for l in lines: print(l)
    print('== places: ' + ('PASS' if not lines else 'FAIL'))