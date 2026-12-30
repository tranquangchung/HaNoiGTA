"""map_co.py: the big map (M) must show the same flag as the small one: next mission, running mission, mystery errand, Grap."""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);for(let i=0;i<4;i++)__render()};window.TAP=c=>{const e=t=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));e('keydown');ST(3);e('keyup');ST(12)};GH.state.dayT=.17;GH.player.state.money=1e6;ST(90);1""")
    await g.js("TAP('KeyM');1"); await g.shot('dau'); await g.js("TAP('KeyM');1")
    print('KQ L', await g.js("TAP('KeyL');TAP('Enter');ST(10);String(GH.state.paused)"));
    await g.js("ST(20);1"); await g.shot('nho'); await g.js("TAP('KeyM');1"); await g.shot('to'); await g.js("TAP('KeyM');1")
    print('KQ dep', await g.js("GH.bian.force('dep');GH.bian.accept();ST(60);JSON.stringify(GH.bian.step)")); await g.shot('dep_nho'); await g.js("TAP('KeyM');1"); await g.shot('dep_to')
