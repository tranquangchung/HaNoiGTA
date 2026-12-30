"""o_ma.py: the old man who gets the umbrella back is seen before AND after he takes it."""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3','ch1m4','ch1m5'],cardSeen:[1,2]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);for(let i=0;i<4;i++)__render()};ST(150);
     window.B=GH.bian;window.MT=GH.addons.find(a=>a&&a.id==='metro');window.S2=MT.stations.find(s=>/Thái Hà/.test(s.vi));GH.player.detachVehicle();
     window.NPC=()=>{const r=[];GH.scene.traverse(o=>{if(o.name==='biannpc')r.push([o.position.x,o.position.y,o.position.z].map(v=>+v.toFixed(1)).concat(+Math.hypot(o.position.x-GH.player.state.x,o.position.z-GH.player.state.z).toFixed(1)))});return JSON.stringify(r)};
     window.I=()=>JSON.stringify([B.sv.cur&&B.sv.cur.id,B.sv.cur&&B.sv.cur.data,B.step&&B.step.obj])+' nguoi '+NPC();1""")
    print('KQ ga', await g.js("JSON.stringify([S2.exitX,S2.exitZ,S2.exitH])"))
    for id in __import__('os').environ.get('AI','tau_dien,gap').split(','):
        print('KQ', id, await g.js("(()=>{GH.player.teleport(0,-300,0);if('%s'==='gap')for(const k of ['tau_dien','dep','thung','oto','truc_thang'])B.sv.done[k]=1;B.mature();B.force('%s');B.accept();ST(60);if('%s'==='tau_dien'){const q=B.step;GH.player.teleport(q.x,q.z,0);ST(90);B.sv.cur.data.rode=true;}GH.player.teleport(S2.exitX,S2.exitZ,S2.exitH);GH.player.camera.yaw=S2.exitH;GH.player.camera.snap=true;ST(6);return I()})()" % (id, id, id)))
        await g.shot(id + '_ra')
        print('KQ 1 giay sau', await g.js("(()=>{ST(60);return I()})()")); await g.shot(id + '_1s')
        print('KQ di toi', await g.js("(()=>{const n=JSON.parse(NPC())[0];if(!n)return 'KHONG CO AI';const p=GH.player.state;const h=Math.atan2(n[0]-p.x,n[2]-p.z);GH.player.teleport(n[0]-Math.sin(h)*2.2,n[2]-Math.cos(h)*2.2,h);GH.player.camera.yaw=h;GH.player.camera.snap=true;ST(60);return I()})()")); await g.shot(id + '_tra')
        print('KQ 40 giay sau', await g.js("(()=>{ST(2400);return I()})()"))
        if id == 'tau_dien':
            print('KQ ba cu', await g.js("(()=>{GH.player.teleport(0,-300,0);B.mature();B.force('oto');B.accept();ST(60);const q=B.step;const n0=NPC();const s=MT.stations.find(s=>/Cát Linh/.test(s.vi));GH.player.teleport(s.ex-8,s.ez-1,Math.PI/2);GH.player.camera.snap=true;ST(60);return I()})()")); await g.shot('ba')
