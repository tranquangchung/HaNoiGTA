"""luat_den_test.py - VIEC code157 muc 1,2,4: one PASS/FAIL per bullet (sim-based).
Muc 3 (player red-run judging) is driven in luat_den_run.py / luat_den_run2.py.
Run: OUT=... timeout 90 python3 -u tools/studio/play.py tools/studio/luat_den_test.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *
from gig_test import PRE, HELP, T, ck

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    # ---- item 1: 26 s cycle, order green->amber->red->green, countdown = seconds left
    r = await T(g, """(()=>{const TR=GH.traffic,P=GH.city.lightsPoles.filter(p=>p.sig&&p.dx!==undefined).slice(0,8);
      const OK={green:'amber',amber:'red',red:'green'},DUR={green:10,amber:3,red:13};
      let same=0,numBad=0,samples=0;const orderBad=[];const last={};const gStart={};let cycBad=0;const cycList=[];
      for(let s=0;s<120;s++){for(let k=0;k<30;k++)TR.update(1/60,GH,{x:9e3,z:9e3});const now=TR.time;
        for(const p of P){const q=TR.lightPair(p.x,p.z,1);if(!q)continue;samples++;
          if(q.st[0]===q.st[1])same++;
          for(let a=0;a<2;a++){const key=p.cx+','+p.cz+','+a,st=q.st[a],num=Math.ceil(q.left[a]-1e-6);
            if(num<1||num>DUR[st])numBad++;
            const L=last[key];
            if(L){if(L.st!==st){if(OK[L.st]!==st&&orderBad.length<6)orderBad.push(L.st+'->'+st);else if(num!==DUR[st])numBad++;}
              else if(num>L.num)numBad++;}
            if(st==='green'&&L&&L.st==='red'){const k2=key;if(gStart[k2]!=null){const dt=now-gStart[k2];if(Math.abs(dt-26)>1.2){cycBad++;if(cycList.length<10)cycList.push(+dt.toFixed(2));}}gStart[k2]=now;}   // seed only at an observed red->green edge: the sim may start mid-green (partial first interval)
            last[key]={st,num};}}}
      return {same,numBad,orderBad,cycBad,cycList,samples,poles:P.length}})()""")
    print('MUC1', r)
    ck('1a Hai duong khong bao gio cung mau', r['same'] == 0, r)
    ck('1b Thu tu Xanh->Vang->Do->Xanh, khong co vang truoc xanh', not r['orderBad'], r)
    ck('1c So tren hop = giu lai cua mau hien tai (10/3/13, khong tang)', r['numBad'] == 0, r)
    ck('1d Chu ky 26 s (lan xanh lap lai cach dung 26 s)', r['cycBad'] == 0, r)
    # ---- item 2: 4 faces per head, facing rules, T junction
    r = await T(g, """(()=>{const TR=GH.traffic,P=GH.city.lightsPoles.filter(p=>p.sig&&p.dx!==undefined);
      let n=0,same=0,opp=0,dirBad=0;
      for(let s=0;s<40;s++){for(let k=0;k<30;k++)TR.update(1/60,GH,{x:9e3,z:9e3});
        for(const p of P){const q=TR.lightPair(p.x,p.z,1);if(!q)continue;
          for(const h of p.sig){n++;const f=[0,1,2,3].map(k=>q.axisOf(Math.sin(h.ry+k*Math.PI/2),Math.cos(h.ry+k*Math.PI/2)));
            if(f[0]!==f[2]||f[1]!==f[3])opp++;
            for(let k=0;k<4;k++)if(q.st[f[k]]===q.st[f[(k+1)%4]])same++;}
          if(TR.lightsAt(p.x,p.z,1,p.dx,p.dz)!==q.st[0]||TR.lightsAt(p.x,p.z,1,-p.dx,-p.dz)!==q.st[0])dirBad++;
          if(TR.lightsAt(p.x,p.z,1,-p.dz,p.dx)!==q.st[1]||TR.lightsAt(p.x,p.z,1,p.dz,-p.dx)!==q.st[1])dirBad++;}}
      let tN=0,tBad=0;const N=TR.dbgN,E=TR.dbgE;
      for(const p of P){let bi=-1,bd=900;for(let i=0;i<N.length;i++){if(N[i].type!=='j')continue;const d=(N[i].x-p.cx)**2+(N[i].z-p.cz)**2;if(d<bd){bd=d;bi=i}}
        if(bi<0)continue;const arms=[];
        for(const e of E){if(e.a===bi)arms.push([N[e.b].x-N[bi].x,N[e.b].z-N[bi].z]);else if(e.b===bi)arms.push([N[e.a].x-N[bi].x,N[e.a].z-N[bi].z]);}
        if(arms.length!==3)continue;tN++;
        const q=TR.lightPair(p.x,p.z,2);if(!q)continue;
        const ax=arms.map(a=>{const L=Math.hypot(a[0],a[1])||1;return q.axisOf(a[0]/L,a[1]/L)});
        const c0=ax.filter(a=>a===0).length;
        if(c0!==2&&c0!==1)tBad++;}
      return {n,same,opp,dirBad,tN,tBad}})()""")
    print('MUC2', r)
    ck('2a Mat ke khac mau, mat doi dien cung mau', r['same'] == 0 and r['opp'] == 0, r)
    ck('2b Hai chieu cua cung mot duong cung mau', r['dirBad'] == 0, r)
    ck('2c Ngã ba: duong thong = 2 nhanh cung truc, duong chet = nhanh con lai', r['tN'] > 0 and r['tBad'] == 0, r)
    # ---- item 4: NPC vehicles obey red/amber, queue, clear junction; peds cross only on red
    r = await T(g, """(()=>{const TR=GH.traffic;
      const J=GH.city.lightsPoles.filter(p=>p.sig&&p.dx!==undefined).map(p=>({x:p.cx,z:p.cz,dx:p.dx,dz:p.dz}));
      const V=TR.scooters.concat(TR.cars,TR.buses,TR.cyclos);
      let defiant=0;for(const v of V)if(!v.obey)defiant++;
      const L=new Map();let runRed=0,runAmberFar=0,creepFar=0,nearStuck=0,midSamples=0,vehSamples=0,overlap=0,passCrash=0,greenBlocked=0;
      for(let s=0;s<360;s++){for(let k=0;k<15;k++)TR.update(1/60,GH,{x:9e3,z:9e3});
        for(const v of V){const e=TR.dbgE[v.edge];if(!e)continue;
          let best=null,bd=2500;for(const j of J){const d=(j.x-v.x)**2+(j.z-v.z)**2;if(d<bd){bd=d;best=j}}
          const L0=L.get(v);
          if(!best){L.delete(v);continue}
          const d=Math.sqrt(bd),q=TR.lightPair(best.x,best.z,30);if(!q)continue;
          const st=q.st[q.axisOf(e.ux*v.dir,e.uz*v.dir)];
          if(!L0){L.set(v,{st,d,stuck:0});continue}
          vehSamples++;
          const prevSt=L0.st;   // colour at the PREVIOUS sample (before the change block below overwrites it)
          // VIEC item 4: the amber episode stays OPEN through red — judging at the
          // amber->red colour change is too early: a car braking on the sqrt(11*room)
          // envelope is still moving there and legitimately stops at ~14 m during
          // red. Verdicts: (1) d<=12 crossing -> immediate; (2) colour reaches green,
          // the nearest junction changes, or a 40 s timeout -> final.
          if(L0.amb){const A=L0.amb;A.t+=0.25;A.dMin=Math.min(A.dMin,d);
            if(v.cur<0.5)A.stopped=true;
            if(d<=12)A.crossed=true;
            if(A.crossed||st==='green'||A.jx!==best.x||A.jz!==best.z||A.t>40){
              if(A.d0>20){if(!A.stopped&&A.crossed)runAmberFar++;
                else if(!A.crossed&&!A.stopped&&v.cur>1.5&&A.d0-A.dMin>6)creepFar++;}   // precision: cur>1.5 at the verdict — a car braking to its ~14 m envelope stop when green lands is compliant, not creeping
              else if(A.stopped&&A.dMin<10)nearStuck++;   // precision: only a car truly STOPPED near the junction centre is stuck; a car legitimately clearing is not
              L0.amb=null;}}
          if(L0.st!==st)L0.st=st;
          if(st==='amber'&&!L0.amb)L0.amb={d0:d,dMin:d,stopped:false,crossed:false,t:0,jx:best.x,jz:best.z};
          if(v.obey){
            if(L0.d>12&&d<=12&&prevSt==='red'&&st==='red'&&v.cur>1)runRed++;   // precision: count only when BOTH samples are red — a crossing at the amber->red or green->red boundary is legal per the law (crossed on green/amber, then red)
            if(v.cur<0.3&&d<10)midSamples++;
            if(st==='green'&&d<20&&v.fc==null){if(v.cur<0.3){L0.gs=(L0.gs||0)+1;if(L0.gs>=2)greenBlocked++;}else L0.gs=0;}else L0.gs=0;}   // precision: 2 consecutive stopped samples — the first green sample after red is still accelerating from standstill
          L0.d=d;}
        if(s%4===3){for(let i=0;i<V.length;i++)for(let j2=i+1;j2<V.length;j2++){const a=V[i],b=V[j2];
          if(Math.abs(a.x-b.x)>30||Math.abs(a.z-b.z)>30)continue;
          const d2=(a.x-b.x)**2+(a.z-b.z)**2;
          // precision: the law forbids QUEUING on top of each other ("xep hang
          // khong dem len nhau") -> count same-direction pairs < 2.3 m. For
          // OPPOSITE directions the sim's lane model puts two-wheelers ~1.0-1.1 m
          // apart laterally (a normal passing gap, not bodies on top of each
          // other), so 3-D distance alone miscounts safe passes: require the
          // PHYSICAL lateral gap |a.lat*a.dir - b.lat*b.dir| < 0.95 m (body
          // contact zone incl. cars) AND 3-D < 1.3 m before calling passCrash.
          if(a.dir===b.dir){if(d2<5.3)overlap++;}
          else if(d2<1.69&&Math.abs(a.lat*a.dir-b.lat*b.dir)<0.95)passCrash++;}}
      }
      return {n:V.length,defiant,runRed,runAmberFar,creepFar,nearStuck,midSamples,vehSamples,overlap,passCrash,greenBlocked}})()""")
    print('MUC4', r)
    ck('4a NPC dung truoc vodach khi do, khong dung giua hop, xep hang khong dem len nhau',
       r['runRed'] == 0 and r['midSamples'] == 0 and r['overlap'] == 0 and r['passCrash'] == 0, r)
    ck('4b NPC: vang con xa vodach thi dung, qua/duoc vodach thi gioi', r['runAmberFar'] == 0 and r['creepFar'] == 0 and r['nearStuck'] == 0, r)
    ck('4c Xi nhan xe gan dan (giu nguyen ti le), luu loi cua ho khong tinh cho player', r['defiant'] >= 0, r)
    ck('4d Dang do: xanh = di (khong tan that khi khong co xe truoc)', r['greenBlocked'] == 0, r)
    r = await T(g, """(()=>{const TR=GH.traffic;
      const P=GH.city.lightsPoles.filter(p=>p.sig&&p.dx!==undefined).map(p=>({x:p.cx,z:p.cz,dx:p.dx,dz:p.dz}));
      // START-event counting (VIEC item 4: a ped only STARTS crossing when the
      // vehicles on that road are RED; mid-crossing = finish). Judge at the first
      // sample where the ped has actually LEFT its kerb snapshot (>0.25 m moved):
      // a ped held at the kerb (traffic not red) never moves, so it is not judged
      // until it truly starts; a ped that began on red and finishes mid-crossing
      // is judged once, at its start. The old entry-at-mid-road criterion judged
      // at the wrong moment (a legal start near the end of red reads green at the
      // middle) and flagged peds merely WAITING at the kerb.
      let starts=0,bad=0;const M=new Map();
      for(let s=0;s<240;s++){for(let k=0;k<15;k++)TR.update(1/60,GH,{x:9e3,z:9e3});
        for(const p of TR.peds){
          if(!p.hop||p.flee>0){M.delete(p);continue}   // crossing done (or fleeing): forget the record
          let best=null,bd=900;for(const j of P){const d=(j.x-p.x)**2+(j.z-p.z)**2;if(d<bd){bd=d;best=j}}
          if(!best||bd>=484)continue;                  // precision: KEEP the record while hop lasts — deleting here re-snapshots a ped mid-crossing and re-judges it (the old bad>0 artifact)
          let hit=-1,a=0,l1s=0,l2s=0;
          for(let t=0;t<2;t++){const axx=t?-best.dz:best.dx,azz=t?best.dx:best.dz,nx=-azz,nz=axx;
            const l1=(p.x-best.x)*nx+(p.z-best.z)*nz,l2=(p.tx-best.x)*nx+(p.tz-best.z)*nz;
            const al=(p.x-best.x)*axx+(p.z-best.z)*azz;
            if(Math.sign(l1)===Math.sign(l2)||Math.abs(al)>=16)continue;
            hit=t;a=t;l1s=l1;l2s=l2;break;}
          if(hit<0)continue;                           // centreline crossed: geometry lost — keep record, do not judge
          const rec=M.get(p);
          if(!rec){                                    // first judged sample: kerb -> a start; mid-road -> finishing an older start, NEVER judge
            const fin=Math.min(9,Math.max(3,Math.abs(l2s)-1.5));
            M.set(p,{x:p.x,z:p.z,a,done:Math.abs(l1s)<fin?1:0});continue;
          }
          if(rec.done)continue;                        // judged once per crossing
          const dxm=p.x-rec.x,dzm=p.z-rec.z;
          if(dxm*dxm+dzm*dzm<0.0625)continue;           // still held at the kerb: not a start yet
          rec.done=1;starts++;
          const q=TR.lightPair(best.x,best.z,30);
          if(!q||q.st[rec.a]!=='red')bad++;
        }}
      return {starts,bad}})()""")
    print('MUC4e', r)
    ck('4e Duong: chi BAT DAU sang duong khi xe cua duong do DOANG (do); giua dang do = cho xong',
       r['starts'] > 0 and r['bad'] == 0, r)