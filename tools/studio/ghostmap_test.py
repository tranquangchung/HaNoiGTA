# Ghostmap: EVERY collider on the map (h>0.4 m, base<1.6 m, incl. map-edge fence)
# must show geometry inside its box, and must not stick out >0.6 m past the shape
# toward walkable space. Boxes within 3 m of water count as shaped (the water
# surface is visible). Partitioned: PART=i/n runs slice i (each <80 s).
# Prints JSON lines per bad box + "== ghostmap: PASS | FAIL bad=N"
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

# ---- street names (port of src/core/streets.js streetAt) -------------------
OQ_ROWS = ['Hàng Bông', 'Hàng Gai', 'Hàng Bạc', 'Hàng Đào', 'Hàng Quạt',
           'Hàng Đường', 'Hàng Mã', 'Hàng Chiếu', 'Hàng Đậu', 'Phùng Hưng']
OQ_COLS = ['Hàng Bè', 'Đồng Xuân', 'Hàng Thiếc', 'Hàng Bồ', 'Tạ Hiện',
           'Lương Văn Can', 'Hàng Da', 'Hàng Buồm', 'Mã Mây', 'Đào Duy Từ']
def clamp(v, a, b): return max(a, min(b, v))
def street_at(x, z):
    riverX = clamp(1150 + 120 * __import__('math').sin((z + 160) / 480), 1040, 1260)
    if 900 < x < 1420 and abs(z + 160) < 14: return 'cầu Long Biên'
    if x > 1320: return 'Gia Lâm'
    if 1010 < x < 1300: return 'sông Hồng'
    if abs(x - 1000) < 12 and -160 < z < 760: return 'Trần Nhật Duật'
    if abs(x - 878) < 10 and -60 < z < 460: return 'Trần Quang Khải'
    if 300 < x < 892 and -630 < z < -50:
        j = round((-60 - z) / 62); i = round((x - 320) / 62)
        dz = abs(z - (-60 - 62 * j)); dx = abs(x - (320 + 62 * i))
        return OQ_ROWS[max(0, min(9, j))] if dz <= dx else OQ_COLS[max(0, min(9, i))]
    import math
    r = math.hypot(x / 272, z / 232)
    if 0.8 < r < 1.3:
        a = math.atan2(z / 232, x / 272)
        if abs(a + math.pi / 2) < math.pi / 4: return 'Cầu Gỗ'
        if abs(a) <= math.pi / 4: return 'Đinh Tiên Hoàng'
        if abs(a - math.pi / 2) < math.pi / 4: return 'Hàng Khay'
        return 'Lê Thái Tổ'
    if 232 < z < 560 and abs(x) < 420: return 'Hàng Bài'
    if math.hypot((x + 560) / 430, (z + 620) / 360) < 1.3:
        return 'Thanh Niên' if x > -560 else 'Lạc Long Quân'
    if x < -400 and -90 < z < 330: return 'Hùng Vương'
    if 380 < x < 1000 and 410 < z < 990: return 'Trần Duy Hưng'
    if abs(z - 760) < 20: return 'Đại Cồ Việt'
    return 'Nguyễn Thái Học' if x < 0 else 'Lý Thường Kiệt'

# ---- in-page scan ------------------------------------------------------------
# Partition: x-strips over the collider bbox. Per part: build a 2 m vertex grid
# (root.traverse, hidden LI.* sources included — geometry presence, not draw
# state), then check every collider of the slice.
SCAN = """(()=>{try{
  const PART=%d,NP=%d,S=2,E=.3,OVER=.6;
  const all=GH.city.colliders.items.filter(o=>o.maxy>.4&&o.miny<1.6);
  let X0=1e9,X1=-1e9;for(const o of all){X0=Math.min(X0,o.minx);X1=Math.max(X1,o.maxx)}
  const span=(X1-X0)/NP,px0=X0+span*PART,px1=X0+span*(PART+1);
  const B=all.filter(o=>{const c=(o.minx+o.maxx)/2;return PART===NP-1?(c>=px0&&c<=px1):(c>=px0&&c<px1)});
  // vertex grid over the part bbox + margin (12 m covers E, OVER and walkable probes)
  const M=14,gx0=px0-M,gx1=px1+M,gz0=-1e9,gz1=1e9;   // z unbounded: strips run along x
  const key=(a,b)=>a*100003+b,g=new Map();
  const add=(x,y,z)=>{if(y<.25||y>60)return;if(x<gx0||x>gx1||z<gz0||z>gz1)return;
    const k=key(Math.floor(x/S),Math.floor(z/S));let a=g.get(k);if(!a)g.set(k,a=[]);a.push(x,z)};
  let root=GH.city.group;while(root.parent)root=root.parent;root.updateMatrixWorld(true);
  const t0=performance.now();
  root.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position||o.isSkinnedMesh)return;
    const p=o.geometry.attributes.position,e=o.matrixWorld.elements,n=o.isInstancedMesh?o.count:1,Mi=o.isInstancedMesh?o.instanceMatrix.array:null;
    for(let i=0;i<n;i++){const q=i*16;
      if(Mi){const wx=e[0]*Mi[q+12]+e[8]*Mi[q+14]+e[12],wz=e[2]*Mi[q+12]+e[10]*Mi[q+14]+e[14];
        if(wx<gx0-8||wx>gx1+8||wz<gz0-8||wz>gz1+8)continue}
      for(let j=0;j<p.count;j++){let x=p.getX(j),y=p.getY(j),z=p.getZ(j);
        if(Mi){const X=Mi[q]*x+Mi[q+4]*y+Mi[q+8]*z+Mi[q+12],Y=Mi[q+1]*x+Mi[q+5]*y+Mi[q+9]*z+Mi[q+13];
          z=Mi[q+2]*x+Mi[q+6]*y+Mi[q+10]*z+Mi[q+14];x=X;y=Y}
        add(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14])}}});
  const gridMs=performance.now()-t0;
  // prop world record: dressing groundPoints() lists EVERY placed prop position
  // (dressing groundLog), independent of draw distance — dressing meshes only
  // hold the instances drawn around the player, so the vertex grid alone would
  // flag every far-away tree/lamp/bike as shapeless.
  const PLAYER={tree:['tree'],lamp:['lamp'],bike:['scooter'],stool:['stool','table'],cart:['cart']};
  const gpm=new Map();
  try{const dres=GH.addons.find(a=>a.id==='dressing');
    for(const gp of dres.groundPoints()){const k=key(Math.floor(gp[1]/S),Math.floor(gp[2]/S));
      let a=gpm.get(k);if(!a)gpm.set(k,a=[]);a.push(gp[0],gp[1],gp[2],gp[3])}}catch(e){}
  // water proximity: any sample point within 3 m of the box over water?
  // lattice 2 m (4 m for big boxes) so a thin 1 m water strip can never be
  // phase-missed: river bank boxes sit exactly 1 m inland of the waterline.
  const W=GH.city;
  const nearWater=(o)=>{const st=((o.maxx-o.minx)>20||(o.maxz-o.minz)>20)?4:2;
    for(let a=o.minx-3;a<=o.maxx+3;a+=st)for(let b=o.minz-3;b<=o.maxz+3;b+=st)if(W.waterAt(a,b))return true;
    return W.waterAt((o.minx+o.maxx)/2,(o.minz+o.maxz)/2)};
  // walkable just outside a box side? sample along it, 1.2 m out
  const walkOutside=(o,side)=>{const mx=(o.minx+o.maxx)/2,mz=(o.minz+o.maxz)/2;
    for(let t=0;t<=1;t+=.25){let x,z;
      if(side===0){x=o.minx-1.2;z=o.minz+(o.maxz-o.minz)*t}
      else if(side===1){x=o.maxx+1.2;z=o.minz+(o.maxz-o.minz)*t}
      else if(side===2){z=o.minz-1.2;x=o.minx+(o.maxx-o.minx)*t}
      else{z=o.maxz+1.2;x=o.minx+(o.maxx-o.minx)*t}
      if(W.waterAt(x,z))continue;
      let blocked=false;
      for(const q of W.colliders.query(x,z,.6))if(q!==o&&q.maxy>.4&&q.miny<1.6){blocked=true;break}
      if(!blocked)return true}
    return false};
  const out=[];
  for(const o of B){
    if(o.slit&&Math.min(o.maxx-o.minx,o.maxz-o.minz)<.25)continue;  // hairline slit: no wall by design
    if(o.rail)continue;  // tagged railing-line boxes (sparse ribbon vertices on a sealed visible barrier)
    if(o.__fake){o.__seen=1}
    const kind=o.prop?('prop:'+o.prop):o.slit?'slit':(o.minX!==undefined?'waterCol':(o.soft?'soft':'plain'));
    if(nearWater(o))continue;   // water edge: the water surface counts as the visible shape
    if(kind.startsWith('prop:')&&gpm.size){   // prop with its placement record: shaped by world data
      const names=PLAYER[kind.slice(5)]||[];let ok=false;
      for(let a=Math.floor((o.minx-.6)/S);a<=Math.floor((o.maxx+.6)/S)&&!ok;a++)
        for(let b=Math.floor((o.minz-.6)/S);b<=Math.floor((o.maxz+.6)/S)&&!ok;b++){
          const L=gpm.get(key(a,b));if(!L)continue;
          for(let i=0;i<L.length;i+=4)if(names.indexOf(L[i])>=0&&L[i+1]>=o.minx-.6&&L[i+1]<=o.maxx+.6&&L[i+2]>=o.minz-.6&&L[i+2]<=o.maxz+.6){ok=true;break}}
      if(ok)continue}
    // shape bbox of vertices within E2 of the box
    const E2=1.0;let has=0,inb=0,sx0=1e9,sx1=-1e9,sz0=1e9,sz1=-1e9;
    for(let a=Math.floor((o.minx-E2)/S);a<=Math.floor((o.maxx+E2)/S);a++)
      for(let b=Math.floor((o.minz-E2)/S);b<=Math.floor((o.maxz+E2)/S);b++){
        const L=g.get(key(a,b));if(!L)continue;
        for(let i=0;i<L.length;i+=2){const x=L[i],z=L[i+1];
          if(x<o.minx-E2||x>o.maxx+E2||z<o.minz-E2||z>o.maxz+E2)continue;
          has++;if(x>=o.minx-E&&x<=o.maxx+E&&z>=o.minz-E&&z<=o.maxz+E)inb++;
          if(x<sx0)sx0=x;if(x>sx1)sx1=x;if(z<sz0)sz0=z;if(z>sz1)sz1=z}}
    if(!inb)out.push({k:kind,x0:o.minx,x1:o.maxx,z0:o.minz,z1:o.maxz,y0:o.miny,y1:o.maxy,e:'noShape',f:o.__fake?1:0});
    else{ // box sticks out past the shape >0.6 m toward walkable space?
      const pL=sx0-o.minx,pR=o.maxx-sx1,pB=sz0-o.minz,pF=o.maxz-sz1;
      const sides=[];
      if(pL>OVER&&walkOutside(o,0))sides.push('L'+pL.toFixed(1));
      if(pR>OVER&&walkOutside(o,1))sides.push('R'+pR.toFixed(1));
      if(pB>OVER&&walkOutside(o,2))sides.push('B'+pB.toFixed(1));
      if(pF>OVER&&walkOutside(o,3))sides.push('F'+pF.toFixed(1));
      if(sides.length)out.push({k:kind,x0:o.minx,x1:o.maxx,z0:o.minz,z1:o.maxz,y0:o.miny,y1:o.maxy,e:'over',s:sides.join(' ')});
    }}
  return JSON.stringify({part:PART+'/'+NP,n:B.length,gridMs:+gridMs.toFixed(0),bad:out});
}catch(e){return 'LOI '+e.stack}})()"""

# fake-box detector sanity: plant two ghosts in an empty spot, they must be caught
FAKE = """(()=>{const C=GH.city.colliders;let spot=null;
  for(let x=330;x<860&&!spot;x+=13)for(let z=-600;z<-80&&!spot;z+=13){
    let clear=C.query(x,z,4).every(o=>o.maxy<=.4||o.miny>=1.6);
    if(clear&&x>340&&x<850)spot=[x,z]}
  if(!spot)return 'NOSPOT';
  const f1=C.add([spot[0],0,spot[1]],[spot[0]+1.2,1.2,spot[1]+1.2]);f1.__fake=1;
  const f2=C.add([spot[0]+3,0,spot[1]+3],[spot[0]+4,6.5,spot[1]+4]);f2.__fake=1;
  return spot.join(',')})()"""


async def run(g):
    await patched(g, os.environ['GAME']); await g.js(
        "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")
    part = os.environ.get('PART', '1/1')          # PART=i/n, i is 1-based
    i, n = (int(v) for v in part.split('/'))
    if i == 1:
        sp = await g.js(FAKE)
        print('fake spot', sp)
    r = await g.js(SCAN % (i - 1, n))
    if str(r).startswith('LOI'):
        print(r); print('== ghostmap: FAIL'); return
    d = json.loads(r)
    nbad = nfc = 0
    for b in d['bad']:
        if b.get('f'):                      # planted sanity box: caught = good, not a defect
            nfc += 1
            print('FAKE caught [%.1f,%.1f]x[%.1f,%.1f]' % (b['x0'], b['x1'], b['z0'], b['z1']))
            continue
        nbad += 1
        cx, cz = (b['x0'] + b['x1']) / 2, (b['z0'] + b['z1']) / 2
        print('BAD %s %s [%.1f,%.1f]x[%.1f,%.1f] y %.1f..%.1f street=%s %s' % (
            b['e'], b['k'], b['x0'], b['x1'], b['z0'], b['z1'], b['y0'], b['y1'],
            street_at(cx, cz), b.get('s', '')))
    fakeSeen = await g.js("JSON.stringify(GH.city.colliders.items.filter(o=>o.__fake).map(o=>[o.minx,o.minz,o.__seen?1:0]))")
    print('== part %s: colliders=%d gridMs=%d bad=%d fakeCaught=%d fake=%s' % (part, d['n'], d['gridMs'], nbad, nfc, fakeSeen))
    # fakes are detector sanity: part 1 plants 2, both MUST be caught; real defects must be 0
    ok = nbad == 0 and not str(r).startswith('LOI') and (i > 1 or nfc == 2)
    print('== ghostmap:', 'PASS' if ok else 'FAIL', 'bad=%d' % nbad)