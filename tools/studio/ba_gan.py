"""ba_gan.py: close pictures of grandma and her chicken at the metro station."""
async def run(g):
    print('KQ', await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3','ch1m4','ch1m5'],cardSeen:[1,2,3]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);for(let i=0;i<3;i++)__render()};ST(60);GH.player.detachVehicle();GH.state.dayT=.17;GH.bian.force('oto');GH.bian.accept();ST(40);
      (()=>{const s=GH.bian.spots().grandma;GH.player.teleport(s.x+6,s.z+6,0);ST(60);let q=null;GH.scene.traverse(o=>{if(o.name==='biannpc'&&Math.hypot(o.position.x-s.x,o.position.z-s.z)<1)q=o});if(!q)return 'khong thay';window.Q=q;window.CAM=(a,r)=>{const h=q.rotation.y+a;GH.freeCam={p:[q.position.x+Math.sin(h)*r,q.position.y+1.5,q.position.z+Math.cos(h)*r],l:[q.position.x,q.position.y+1,q.position.z]};ST(5)};CAM(.4,2.4);return 'co '+q.children.length})()"""))
    await g.js("document.querySelectorAll('div').forEach(e=>{if(!e.querySelector('canvas'))e.style.opacity=0});1")
    await g.shot('truoc'); await g.js("CAM(1.5,2.4);1"); await g.shot('ben')
