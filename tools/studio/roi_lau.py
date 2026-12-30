"""roi_lau.py: how long the water puppets stay on for somebody standing in front of them."""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(60);GH.player.detachVehicle();
     window.EV=GH.events||GH.addons.find(a=>a&&a.id==='events');window.T=[];const t0=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return t0.apply(this,arguments)};
     window.GO=(h,evt)=>{GH.state.dayT=(h-6)/24;GH.player.teleport(196,-146,0);let on=-1,off=-1;T.length=0;for(let s=0;s<270;s++){ST(60);const a=!!EV.puppet;if(a&&on<0)on=s;if(!a&&on>=0){off=s;break}}return JSON.stringify([h,'hien giay '+on,'tat giay '+off,'gio '+((GH.state.dayT*24+6)%24).toFixed(2),T.filter(x=>/rối|Tễu/i.test(x))])};1""")
    for h in [] if __import__('os').environ.get('GIO') == '0' else [float(__import__('os').environ.get('GIO', '21.7'))]:
        print('KQ', await g.js("GO(%s)" % h))
    print('KQ di xa sau 22h', await g.js("(()=>{GH.state.dayT=15.9/24;GH.player.teleport(196,-146,0);ST(60);const a=!!EV.puppet;ST(420);const b=!!EV.puppet;GH.player.teleport(300,-60,0);ST(60);return JSON.stringify(['21h54 '+a,'22h '+b,'di xa '+!!EV.puppet])})()"))
