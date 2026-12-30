"""xem_gan.py: close look at the odd spots noted while strolling: colliding parked bikes, dark riders, mirrored sign, bare plaza."""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(60);GH.player.detachVehicle();GH.state.dayT=.17;
      let c=(GH.renderer&&GH.renderer.domElement)||[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0],e=c;while(e&&e!==document.body){for(const o of e.parentElement.children)if(o!==e&&!/SCRIPT|STYLE/.test(o.tagName))o.style.opacity='0';e=e.parentElement}
      window.LK=(px,pz,p,l)=>{GH.player.teleport(px,pz,0);ST(90);GH.freeCam={p,l};__render();__render()};1""")
    for n, px, pz, p, l in [('san', 509, 944, [509, 14, 930], [560, 0, 860]), ('chan', 590, 575, [590, 1.8, 577], [605, 2.2, 545]), ('cao', 600, 700, [380, 90, 420], [650, 0, 700])]:
        await g.js("LK(%s,%s,%s,%s);1" % (px, pz, p, l)); await g.shot(n)
