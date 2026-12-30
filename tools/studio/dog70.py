# BUG_130142#8 — ch4m19 "Cả nhà": chụp 2 trường hợp con chó.
#   CASE=lost : dogLost=true (chó đã nhảy xuống đuổi mèo) -> thoại phải kể chuyện THIẾU chó
#   CASE=ok   : dogLost=false (chó ngồi im trên xe)      -> thoại + caption phải kể chuyện chó CÒN
# Cách chạy (2 lần):  CASE=lost OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/dog70.py
# Each case: start mission -> teleport to pickup, mount the parked scooter -> wait pax seated
# -> (lost: detach dog) -> teleport to destination -> arrive -> Phây screen -> Đăng -> thoại kết.
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

LOST = os.environ.get('CASE', 'lost') == 'lost'
PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

# lên xe máy của mình (startVehicle) rồi teleport tới điểm đón cả nhà
BOARD = """(()=>{const v=GH.startVehicle;if(!v)return 'nov';
GH.player.teleport(v.state.x,v.state.z,0);
for(let i=0;i<30;i++)__step(1/60);
PILOT.mount();
for(let i=0;i<120;i++)__step(1/60);
if(!GH.player.state.vehicle){const B=GH.story.debug.beacons()[0];if(B)GH.player.teleport(B.x,B.z,0);
for(let i=0;i<10;i++)__step(1/60);PILOT.hold('KeyE',1);for(let i=0;i<10;i++)__step(1/60);PILOT.hold('KeyE',0);
for(let i=0;i<60;i++)__step(1/60)}
const B=GH.story.debug.beacons()[0];
if(B)GH.player.teleport(B.x+2,B.z,0);
for(let i=0;i<60;i++){__step(1/60);if(i%15===0)PILOT.frames(.2)}
return JSON.stringify({veh:!!GH.player.state.vehicle,x:Math.round(GH.player.state.x),z:Math.round(GH.player.state.z)})})()"""

# chờ cả nhà trèo lên xe xong (famGate -> famIn)
WAITFAM = """(()=>{const g=window.__cur();const st=g&&g.st;
for(let i=0;i<60*90;i++){__step(1/60);if(i%20===0)PILOT.frames(.2);
if(st&&st.famIn)return JSON.stringify({famIn:1,giay:Math.round(i/60)});
if(GH.story.debug.info().phase!=='active'&&GH.story.debug.info().phase!=='talk')return JSON.stringify({famIn:0,ph:GH.story.debug.info().phase})}
return JSON.stringify({famIn:0,het:true})})()"""

# tới đích: teleport xuống st.dest, khách alight rồi done() -> succeed -> màn Phây
ARRIVE = """(()=>{const st=window.__cur().st;
GH.player.teleport(st.dest.x,st.dest.z,0);
for(let i=0;i<60*90;i++){__step(1/60);if(i%20===0)PILOT.frames(.2);
const ph=GH.story.debug.info().phase;
if(ph==='post'||ph==='talk')return JSON.stringify({ph:ph,giay:Math.round(i/60)});
if(!window.__cur())return JSON.stringify({mat:1})}
return JSON.stringify({chua:1,ph:GH.story.debug.info().phase})})()"""

# màn Phây: Enter đăng caption 1, chờ xong rồi Enter đóng -> finish() mở thoại kết
POST = """(()=>{PILOT.tap('Enter');PILOT.frames(1.6);PILOT.tap('Enter');PILOT.frames(1.2);
return JSON.stringify({ph:GH.story.debug.info().phase})})()"""

# bấm Enter đủ để hiện trọn câu cuối (joke) rồi chụp; đọc số câu từ lastTalk:
# mỗi câu 2 lần Enter (hiện hết chữ, sang câu sau) trừ câu cuối chỉ 1 lần
TALK = """(()=>{const N=((GH.story.debug.info().lastTalk||'').split('|').length)||1;
for(let k=0;k<2*N-1;k++){PILOT.tap('Enter');PILOT.frames(.35)}
return GH.story.debug.info().phase})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    print('START', await g.js("GH.story.debug.start('ch4m19')"))
    await g.js("for(let i=0;i<20;i++){PILOT.frames(.3);PILOT.tap('Enter')}")
    print('LENXE', await g.js(BOARD))
    print('CHODOI', await g.js(WAITFAM))
    if LOST:
        print('GUOCHO', await g.js(
            "(()=>{const st=window.__cur().st;st.dogLost=true;"
            "if(st.dog.parent)st.dog.parent.remove(st.dog);return JSON.stringify({dogLost:st.dogLost})})()"))
    print('DENH', await g.js(ARRIVE))
    # màn Phây chọn caption
    await snap(g, 'cho70_phay_%s' % ('lost' if LOST else 'ok'))
    print('DANG', await g.js(POST))
    # thoại kết: hiện trọn câu cuối (joke) rồi mới chụp
    print('THOAI', await g.js(TALK))
    await snap(g, 'cho70_thoai_%s' % ('lost' if LOST else 'ok'))
    print('LAST', await g.js("GH.story.debug.info().lastTalk"))
    await g.js("PILOT.tap('Enter');PILOT.frames(.5)")
    print('PH', await g.js("GH.story.debug.info().phase"))

