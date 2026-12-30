"""nghich.py: a drunk toddler with a keyboard. No script, no rules: random keys, random places, random moments.
SEED=n reproduces a run. Prints every odd thing with the place and the last keys."""
import os, asyncio, json
SEED = int(os.environ.get('SEED', '1')); SEC = float(os.environ.get('SEC', '85'))
JS = r"""
window.__run=false;let s=%d>>>0;window.R=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const P=()=>GH.player.state,pick=a=>a[R()*a.length|0],K=(c,t)=>(document.activeElement||document.body).dispatchEvent(new KeyboardEvent(t,{code:c,key:c.replace('Key','').toLowerCase(),bubbles:true,cancelable:true}));
const held=new Set(),log=[];window.BAD=[];window.NSTEP=0;window.TOA=[];
const t0=GH.hud.toast;window.NTOA=0;P().money=8e5;GH.hud.toast=function(v){NTOA++;TOA.push(String(v).slice(0,90));if(TOA.length>4)TOA.shift();if(/NaN|undefined|\[object|null/.test(v))bad('chu loi: '+v);return t0.apply(this,arguments)};
const seen={};function bad(w){const k=w.slice(0,26);seen[k]=(seen[k]||0)+1;if(seen[k]>2)return;const p=P();BAD.push(w+' @ '+[p.x,p.y,p.z].map(v=>Math.round(v*10)/10)+' xe='+(p.vehicle&&!p.onFoot?p.vehicle.type:'bo')+' phim='+log.slice(-9).join(',')+' | '+TOA.slice(-2).join(' / '))}
const MOVE=['ArrowUp','ArrowUp','ArrowUp','ArrowLeft','ArrowRight','ArrowDown','ShiftLeft'],ANY=['KeyE','KeyE','KeyB','KeyB','KeyB','KeyJ','Space','Space','KeyQ','KeyO','KeyI','KeyM','KeyL','KeyU','KeyV','KeyP','KeyR','KeyT','KeyY','KeyN','KeyF','KeyG','KeyH','KeyK','KeyC','KeyX','Enter','Escape','Escape','Tab','Digit1','Digit2','Digit3','Comma','Period'];
const relAll=()=>{for(const k of held)K(k,'keyup');held.clear()};
const spots=[];const add=(q)=>{if(q&&isFinite(q.x)&&isFinite(q.z))spots.push([q.x,q.z])};
(function walk(o,d){if(!o||d>3||typeof o!=='object')return;if(Array.isArray(o)){o.slice(0,60).forEach(q=>walk(q,d+1));return}if(isFinite(o.x)&&isFinite(o.z)){add(o);return}for(const k in o)try{walk(o[k],d+1)}catch(e){}})(GH.city.pois,0);
window.SP=spots;let pau=0,pk=0;const hints=window.HINTS={};let tA=0,tM=0,px=0,pz=0,still=0,lastHp=100,lastDead=false,wasIn='';
window.GO=(n)=>{const cl=performance.now();for(let i=0;i<n&&performance.now()-cl<2500;i++){NSTEP++;
  if(--tM<=0){tM=20+R()*150|0;if(R()<.35)relAll();const k=pick(MOVE);if(held.has(k)){K(k,'keyup');held.delete(k)}else{K(k,'keydown');held.add(k)}log.push(k)}
  if(--tA<=0){tA=15+R()*110|0;const k=pick(ANY);log.push(k);K(k,'keydown');const h=R()<.2?40:3;for(let j=0;j<h;j++)__step(1/60);K(k,'keyup');
    if(R()<.25){const b=[...document.querySelectorAll('button,.ph-btn,[data-act]')].filter(e=>e.offsetHeight>0&&!/Chơi lại từ đầu|Xoá|Xóa|toàn màn/i.test(e.innerText));if(b.length){const e=pick(b);log.push('['+e.innerText.slice(0,18).replace(/\n/g,' ')+']');e.click()}}}
  // the screen offers a key: press it like a person; if nothing at all changes, that is a lie
  if(NSTEP%240==0&&!GH.state.paused&&!P().dead){const e=document.getElementById('nb-hint'),h=e&&e.offsetHeight?e.innerText:'';const m=h.match(/(?:^|\n)([BEQ]): ([^\n]+)/);
    if(m&&!/^(giữ|đang)/i.test(m[2])){relAll();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();for(let q=0;q<2;q++){K('Escape','keydown');K('Escape','keyup');for(let j=0;j<8;j++)__step(1/60);if(GH.state.paused){K('Escape','keydown');K('Escape','keyup')}}for(let j=0;j<30;j++)__step(1/60);const h1=e.offsetHeight?e.innerText:'';if(h1.includes(m[0].trim())){const sig=()=>JSON.stringify([window.NTOA,P().money,P().health,P().onFoot,GH.state.paused,document.body.innerText.replace(/[0-9]+/g,'').length,Math.round(P().x),Math.round(P().z)]);
      const a=sig(),c='Key'+m[1];log.push('*'+c);K(c,'keydown');for(let j=0;j<4;j++)__step(1/60);K(c,'keyup');let ch=false;for(let j=0;j<60;j++){__step(1/60);if(j%12==11&&sig()!==a){ch=true;break}}hints[m[2].slice(0,40)]=(hints[m[2].slice(0,40)]||0)+1;if(!ch)bad('BAM KHONG AN "'+m[0].trim().slice(0,60)+'"')}}}
  if(GH.state.paused){window.NPAU=(window.NPAU||0)+1;if(++pau>150){pau=0;relAll();K('Escape','keydown');K('Escape','keyup');if(R()<.4){const b=[...document.querySelectorAll('button')].filter(e=>e.offsetHeight>0&&/Chơi tiếp|Tiếp|Đóng|Bỏ qua/i.test(e.innerText));if(b.length)pick(b).click()}if(++pk>12){bad('DUNG HINH MAI');pk=0}}}else{pau=0;pk=0}
  if(log.length>40)log.splice(0,20);
  __step(1/60);const p=P();
  if(![p.x,p.y,p.z,p.money,p.health,p.fed,p.stamina].every(v=>v==null||isFinite(v)))bad('SO HONG '+JSON.stringify([p.x,p.y,p.z,p.money,p.health,p.fed,p.stamina]));
  if(p.money<0)bad('tien am '+p.money);
  const heli=p.vehicle&&!p.onFoot&&/heli/.test(p.vehicle.type);
  if(p.dead&&!lastDead)bad('CHET vi '+(p.hurtBy||'?')+' mau truoc '+Math.round(lastHp));
  else if(lastHp-p.health>25&&!p.dead)bad('mat '+Math.round(lastHp-p.health)+' mau vi '+(p.hurtBy||'?'));
  lastDead=p.dead;lastHp=p.health;
  const gy=GH.city.groundY(p.x,p.z);if(p.y<gy-1.2&&!GH.city.waterAt(p.x,p.z))bad('LUN DAT '+(p.y-gy).toFixed(1));
  if(p.onFoot&&!p.dead&&p.y>gy+25)bad('LO LUNG '+(p.y-gy).toFixed(1));
  if(NSTEP%60==0){const mv=held.has('ArrowUp')!==held.has('ArrowDown')&&!GH.state.paused&&!p.dead;const d=Math.hypot(p.x-px,p.z-pz);still=mv&&d<.15?still+1:0;px=p.x;pz=p.z;if(still==22){bad('KET 22 giay');still=0}
    if(R()<.09){if(p.onFoot||!p.vehicle||R()<.5){relAll();if(R()<.5&&p.vehicle&&!p.onFoot&&GH.player.detachVehicle)GH.player.detachVehicle();const q=pick(spots);if(q&&P().onFoot){GH.player.teleport(q[0]+R()*8-4,q[1]+R()*8-4,R()*6);log.push('TOI('+q.map(Math.round)+')')}}}
    if(R()<.012){GH.state.dayT=R();log.push('GIO')}if(R()<.012){P().money+=3e5}}
 }return NSTEP};1
"""
async def run(g):
    await g.js("window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();for(let i=0;i<60;i++)__step(1/60);1")
    await g.js(JS.replace("let s=%d", "let s=%d" % SEED))
    t0 = asyncio.get_event_loop().time(); n = 0; shown = 0; blank = 0
    print('KQ cho', await g.js("SP.length"))
    while asyncio.get_event_loop().time() - t0 < SEC:
        try: await g.js("GO(400)")
        except Exception as e: print('EXC', str(e)[:200])
        n += 1
        if n % 8 == 0: await g.js("__render();1")
        if n % 24 == 0: await g.shot('di%02d' % (n // 40))
        b = json.loads(await g.js("JSON.stringify(BAD)"))
        for x in b[shown:]:
            print('LA %d: %s' % (SEED, x), flush=True); await g.shot('la%02d' % shown); shown += 1
    await g.shot('cuoi')
    print('KQ phim', await g.js("JSON.stringify(HINTS)"))
    print('KQ xong', SEED, 'giay choi', await g.js("Math.round(NSTEP/60)+' (dung hinh '+Math.round((window.NPAU||0)/60)+')'"), 'chuyen la', shown, await g.js("JSON.stringify([GH.state.paused,GH.player.state.dead])"))
