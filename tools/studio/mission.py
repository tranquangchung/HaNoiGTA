import asyncio, base64, json, time, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
MID=os.environ['MID'];
# LOI #35: the mission must run through the real frame(now) loop, not bare
# step() — render interpolation, traffic.write, addons.frame, weather and the
# camera only execute inside frame(). FRAME_HZ picks the fake render cadence
# (default "60,144": with several values the cadence alternates by mission
# index, so a full 50-mission round covers both at no extra wall time).
# FRAME=0 falls back to the legacy step-only mode. fmode.js also installs the
# orientation/tilt scan (người/xe/cảnh sát/NPC) over the render stub.
HZS=[int(x) for x in os.environ.get('FRAME_HZ','60,144').split(',') if x.strip()]
FM=os.environ.get('FRAME','1')!='0'
H=os.path.dirname(os.path.abspath(__file__))
def _winshot(nm, ws):
    """LOI #42: write the stashed win-moment dataURL as the terminal shot. The
    blank-view check (same crop/threshold as snap()) guards against a cleared
    drawing buffer; on any doubt return False so the caller falls back to the
    normal snap path."""
    try:
        p=os.environ.get('OUT','.')+'/'+nm+'.jpg'
        open(p,'wb').write(base64.b64decode(ws.split(',',1)[1]))
        from PIL import Image
        import statistics
        im=Image.open(p).convert('L'); w,h=im.size
        ok=statistics.pstdev(im.crop((int(w*.36),int(h*.48),int(w*.66),int(h*.85))).resize((38,24)).getdata())>=2
        print(('WINSHOT ' if ok else 'WINSHOT BLANK -> snap fallback ')+nm)
        return ok
    except Exception as e:
        print('WINSHOT ERR',nm,e)
        return False
async def run(g):
    await patched(g, os.environ['GAME'])
    # id|type per mission: type drives the orient-verdict exemption below
    ALLT=json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id+'|'+x.type)))"))
    ALL=[a.split('|')[0] for a in ALLT]; TY=dict(a.split('|') for a in ALLT)
    prev=ALL[:ALL.index(MID)]; mx=os.environ.get('MAX','13')
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:%s}); void 0"%json.dumps(prev))
    # let the chapter card close (Enter) so phase=idle and the giver spawns before we probe
    await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    gp=json.loads(await g.js("for(let i=0;i<30;i++)__step(1/60); JSON.stringify(GH.story.debug.info())"))
    # start ~60 m along the road from the giver, then ride there like a player.
    # prefer nodes clear of building colliders: some nodes sit inside a collider
    # pocket (e.g. ch9m45 giver node ~60 m north), trapping the autopilot.
    print(MID,'giver',gp['giver'],gp['giverPos'],gp['phase'])
    await g.js("(()=>{const q=GH.story.debug.info().giverPos,R=GH.city.roads,C=GH.city.colliders;const cand=R.nodes.filter(n=>{const d=Math.hypot(n.x-q.x,n.z-q.z);return d>45&&d<140});const clean=cand.filter(n=>!(C.query(n.x,n.z,3)||[]).length);const pool=clean.length?clean:cand;const n=pool.sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z))[0];const v=GH.player.state.vehicle;v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;GH.player.state.x=n.x;GH.player.state.z=n.z;})()")
    hz=0
    if FM:
        hz=HZS[ALL.index(MID)%len(HZS)] if len(HZS)>1 else HZS[0]
        await g.js(open(H+'/fmode.js').read()); await g.js("FMODE(%d,%s)"%(hz,os.environ.get('SCAN','12')))
        print('FRAME hz=%d scan=%s mode=frame'%(hz,os.environ.get('SCAN','12')))
        # LOI #42 win-frame capture: succeed() flips the story to phase='post',
        # clears cur and opens the win talk INSIDE the last PILOT.play call, so a
        # post-play snap renders the epilogue card, not the win action (V42b: _2
        # was the court ledger card). The win moment exists only mid-call: ch10m50
        # enters st.phase='raise' (chaseRaise, story_ch10.js — hands up mid-bridge)
        # and the 2.5 s hold ends in succeed() before the call returns. Wrap the
        # fake-clock __step: on the first 'raise' frame, render one real frame and
        # stash the canvas as a dataURL in the same JS task (toDataURL is valid
        # pre-composite even without preserveDrawingBuffer). The terminal shot
        # writes that image; __snapRender's dt clamps to 0 so no sim advances.
        # The .__fm marker must survive (pilot.js:66 skips its own Pl.frames).
        await g.js("""(()=>{window.__winShot=null;const raw=window.__step;const w=(dt)=>{const r=raw(dt);
if(!window.__winShot){const s=GH.story.debug.state();if(s&&s.phase==='raise'){window.__snapRender();window.__winShot=GH.renderer.domElement.toDataURL('image/jpeg',0.86);window.__renderOff();}}
return r;};w.__fm=raw.__fm;window.__step=w;})()""")
    if FM and os.environ.get('GAP'):
        # GAP=1: photograph every marked spot on arrival (is somebody there? is the load on the bike?)
        await g.js("""(()=>{window.__gap=[];const seen=new Set(),raw=window.__step,w=(dt)=>{const r=raw(dt);
if(window.__gap.length>=10||!GH.story.debug.state())return r;const p=PILOT.pos();for(const b of PILOT.beacons()){const d=Math.hypot(b.x-p.x,b.z-p.z),k=Math.round(b.x/10)+'_'+Math.round(b.z/10);
if(d>13||seen.has(k))continue;seen.add(k);const y=GH.player.state.y||0,L=Math.max(d,1),ux=(b.x-p.x)/L,uz=(b.z-p.z)/L;GH.freeCam={p:[p.x-ux*6+uz*2.5,y+3.6,p.z-uz*6-ux*2.5],l:[p.x+ux*L*.6,y+.9,p.z+uz*L*.6]};
window.__snapRender();window.__gap.push(GH.renderer.domElement.toDataURL('image/jpeg',.8));GH.freeCam=null;window.__renderOff()}return r};w.__fm=raw.__fm;window.__step=w})()""")
    await g.js("window.NHANH=%d;1" % int(os.environ.get('NHANH','0')))
    await g.js("GH.player.state.money=%d;1" % int(os.environ.get("MONEY","5000000" if MID in ("ch9m42","ch9m43") else "500000")))   # jobs that cost money refuse an empty wallet
    await g.js("window.O={id:'%s',T:900,wallMs:9000,max:%s,foot:%s,bad:%s,chunk:%s}"%(MID,mx,'true' if MID in('ch4m20',) else 'false','true' if os.environ.get('BAD') else 'false',os.environ.get('CHUNK','0')))
    # code133: the reworked missions teach the autopilot new tricks (ch2m8's 90 s
    # deadline is the longest in-game clock the pilot must survive to reach the
    # mission's own fail reason; ch2m10/ch3m13/ch1m4 finish inside the default).
    # Floor WALL from that clock so a standalone run is not cut by CAT_WALL
    # before the game clock expires. round.sh scales WALL too; WALL env wins.
    _WFLOOR={'ch2m8':90}   # code133: in-game deadline (s) per reworked mission
    _w=float(os.environ.get('WALL') or 0) or max(70.0, _WFLOOR.get(MID,0)*0.9+20)
    ph=''; k=0; t0=time.time(); r='{}'; WALL=_w
    while time.time()-t0 < WALL:
        r=await g.js("JSON.stringify(Object.assign(PILOT.play(O),{pos:PILOT.pos(),b:PILOT.beacons().length,rev:PILOT.st.crashes,hp:GH.player.state.health|0,money:GH.player.state.money,phase:GH.story.debug.info().phase,cur:GH.story.debug.info().cur,st:GH.story.debug.state(),hud:(document.querySelector('#st-panel')||{}).innerText}))")
        d=json.loads(r) if r and r[0]=='{' else {'r':r}
        # LOI #42: a fast mission (e.g. ch10m50, WON at sim ~116s) can finish inside a
        # single PILOT.play call; the post-play state read then reports cur=null (story
        # already cleared it), so the mid-turn condition misses the finish frame and the
        # run ends with exactly 1 shot. Also shoot on a terminal result (r != 'MORE':
        # WON/FAILED/TIMEOUT/UILOOP) — the mandatory shot at the succeed() moment. Shots
        # are not part of round.sh pass/fail, so no criterion is loosened.
        # Refinement (V42 verify 22/12): under machine load the sim covered per 9s
        # wallMs call shrinks and a mission can stretch to 3 calls (ch10m50 WON at
        # call 3); two mid-turn shots then exhaust the k<2 cap and the terminal frame
        # is missed again (_2 = mid 6/10). Reserve the terminal slot: at most ONE
        # mid-turn shot, the terminal result always shoots. d.get('r') hardening
        # (Q6 note, deferred to next harness edit) lands here. Shots stay ≤2.
        # Win-frame capture (V42b lesson): on a terminal result prefer the in-play
        # 'raise'-frame dataURL stashed by the __step wrapper above — that IS the
        # succeed() moment; the post-play snap would only show the epilogue card.
        dr=d.get('r')
        if dr!='MORE' or (d.get('cur') and k<1):
            k+=1
            nm=MID+'_%d'%k
            ws=(await g.js('window.__winShot||""')) if (FM and dr!='MORE') else ''
            if FM and dr!='MORE' and not ws: print('NOWINSHOT',MID,'-> snap fallback')
            if not (ws.startswith('data:image/jpeg') and _winshot(nm,ws)):
                if FM: await g.js('window.__snapRender()')   # render stub is on: one real frame for the shot
                await snap(g,nm)
                if FM: await g.js('window.__renderOff()')
        if dr!='MORE': break
    if FM and os.environ.get('GAP'):
        n=int(await g.js('window.__gap.length')); print('GAP',MID,n)
        for i in range(n):
            d=await g.js('window.__gap[%d]'%i); open(os.environ.get('OUT','.')+'/%s_gap%d.jpg'%(MID,i),'wb').write(base64.b64decode(d.split(',',1)[1]))
    # LOI #62: verdict token. CAT_WALL = the wall budget cut the attempt before
    # the mission ended — sim rate is proportional to CPU, so a loaded machine
    # cannot cover a long mission's sim budget (params.time, the game clock) in
    # a fixed 150 s of wall time. That is DISTINCT from a real mission loss:
    # FAILED/TIMEOUT/UILOOP come from PILOT.play itself (game clock expiry, sim
    # cap, UI loop). round.sh reads this token for summary.log and LOI lines;
    # an outer `timeout` kill leaves no VERDICT line and round.sh falls back to
    # RC=124 -> CAT_WALL. Ships with per-mission WALL scaling in round.sh
    # (WALL = max(150, params.time*1.5+30)), retry-log retention and the
    # CAT_WALL-vs-THUA split USER asked for on 22/12; no game law or clock
    # is touched — params.time (the in-game deadline) is the only budget read.
    try:
        j=json.loads(r) if r[:1]=='{' else {'r':r}
    except Exception:
        j={'r':r[:60]}
    _dr,_sim=j.get('r'),j.get('sim') or 0
    if _dr=='MORE': print('VERDICT CAT_WALL sim=%.1f wall=%.0f'%(_sim,time.time()-t0))
    elif _dr in ('WON','FAILED','TIMEOUT','UILOOP'): print('VERDICT %s sim=%.1f'%(_dr,_sim))
    else: print('VERDICT EXC %s'%str(_dr)[:60])
    if os.environ.get('TRACE'): print(await g.js("PILOT.trace.slice(-%d).join('\\n')" % int(os.environ['TRACE'])))
    print(r[:1100]); print('LOG', (await g.js("PILOT.log.slice(-8).join('\\n')"))[:1500])
    if FM:
        o=json.loads(await g.js('ORENT()'))
        print(o)
        # ch7_wheelie (bốc đầu) pitches past the 53° tilt threshold by design and
        # past 60° flips the bike — a full inversion (minUp≈-1) is mission
        # mechanics, so badT/minUp are report-only there. badH/badD/badI still
        # gate: the LOI #35 mirror signature is badH, which no stunt changes.
        bad=(0 if TY.get(MID,'')=='ch7_wheelie' else o['badT'])+o['badH']+o['badD']+o['badI']
        print('FAIL orient' if bad or not o['scans'] else 'PASS orient','hz=%d'%hz,o)
