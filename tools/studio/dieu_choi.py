"""dieu_choi.py: kite game with four kinds of player (real keys): only down, only up, no keys, reads the wind."""
import os, json, base64
async def run(g):
    H = os.path.dirname(os.path.abspath(__file__)); await g.js(open(H + '/pilot.js').read() + ';1')
    await g.js("window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(30);if(GH.player.state.vehicle&&!GH.player.state.onFoot)GH.player.detachVehicle();GH.state.dayT=.15;GH.player.teleport(975,-176,0);ST(40);__render();ST(20);__render();PILOT.tap('KeyB');ST(10);__render();window.K=GH.danfolk.kite;1")
    print('KQ vao', await g.js("JSON.stringify(K.state())"))
    await g.shot('dau')
    BOT = """(kind=>{const h=(k,o)=>PILOT.hold(k,o);let r=[],t=0,win=0,falls=0,snaps=0,mx=0,wasDown=0,cho=0;
      for(let i=0;i<60*150&&K.state().active;i++){const s=K.state();if(i%12===0){let u=0,d=0;if(kind==='xuong')d=1;if(kind==='len')u=1;
        if(kind==='gioi'){if(s.wind>.95||s.strain>.98)d=1;else if(s.wind<.72)u=1;else d=s.alt/s.line>.62?1:0}
        h('ArrowUp',u);h('ArrowDown',d);h('ArrowLeft',kind==='gioi'&&s.lat>2?1:0);h('ArrowRight',kind==='gioi'&&s.lat<-2?1:0)}
        __step(1/60);if(s.wait){cho++;if(cho===1){ST(300);if(!K.state().wait)r.push('TU THA LAI')}PILOT.tap('KeyJ')}mx=Math.max(mx,s.alt*(s.down?0:1));if(s.down&&!wasDown){s.snap>=1?snaps++:falls++;r.push(Math.round(i/60))}wasDown=s.down;if(s.won&&kind==='gioi'){win=Math.round(i/60);break}GH.state.dayT=.15}
      for(const k of ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])h(k,0);return JSON.stringify({kind,cho,win,falls,snaps,cao:Math.round(mx),luc:r.slice(0,8)})})"""
    for k in os.environ.get('KIEU', 'gioi,gioi,xuong,len,khong').split(','):
        print('KQ', await g.js(BOT + "('%s')" % k), flush=True)
        if k == 'gioi': await g.js("ST(40);__render();1"); await g.shot('cao')
        await g.js("PILOT.tap('KeyB');ST(20);PILOT.tap('KeyB');ST(10);1")
    print('KQ thoat', await g.js("PILOT.tap('KeyB');ST(20);__render();JSON.stringify([K.state().active,!!GH.freeCam])"))
