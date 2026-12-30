"""co_bando.py: no pointer for missions; a flag on the maps only after the player picks the mission; Grap keeps its own."""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();window.P=()=>GH.player.state;window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);__render()};ST(200);
     window.V=id=>{const e=document.getElementById(id);return e?getComputedStyle(e).display:'khong co'};window.TAP=c=>{const k=t=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));k('keydown');ST(3);k('keyup');ST(20)};
     window.I=()=>JSON.stringify([GH.story.flagOn,'mui ten '+V('st-arrow'),'nhan '+V('st-dest'),document.getElementById('st-panel').innerText.split('\\n').pop()]);1""")
    print('KQ dau', await g.js("I()")); await g.shot('a_chua')
    r = await g.js("(()=>{const r=document.getElementById('st-panel').getBoundingClientRect();const x=r.left+40,y=r.top+30;const e=document.elementFromPoint(x,y);for(const t of ['mousedown','mouseup','click'])e.dispatchEvent(new MouseEvent(t,{bubbles:true,clientX:x,clientY:y}));ST(30);return e.closest('#st-panel')?'trung bang':'TRUOT '+e.id})()")
    print('KQ bam bang', r, await g.js("I()")); await g.shot('b_co')
    await g.js("TAP('KeyM');ST(30);1"); await g.shot('c_bando'); await g.js("TAP('KeyM');1")
    print('KQ bam lan 2', await g.js("(()=>{document.getElementById('st-panel').click();ST(20);return I()})()"))
    print('KQ bang L', await g.js("(()=>{TAP('KeyL');ST(10);TAP('Enter');ST(20);return I()})()"))
    print('KQ dang lam', await g.js("(()=>{GH.story.debug.start('ch1m1');ST(200);for(let i=0;i<12;i++)TAP('Enter');ST(120);const i=GH.story.debug.info();return JSON.stringify([i.phase,!!i.dest])+I()})()")); await g.shot('d_lam')
