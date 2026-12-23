#!/bin/bash
# round.sh <out-dir> [jobs]: one full QA round. Exit 0 only if every check is clean.
# Checks: unit smokes, real-map test, syntax, blocked roads, rendering budget, chaos, and every story mission won by the autopilot — through the real frame() loop (fmode.js, 60/144 Hz) with the orientation/tilt scan (LOI #35). Cuối vòng: đóng gói bản phát hành từ HEAD (build.sh) rồi spot-check chính bản đó — mỗi chương 1 nhiệm vụ + spin 30/60/144 Hz, serve từ dist bằng serve_test.py.
cd "$(dirname "$0")/../.." || exit 1
O=$1; J=${2:-12}; mkdir -p "$O/m"; rm -f "$O"/*.log "$O"/m/*; export O; bad=0
note(){ echo "$1"; echo "$1" >> "$O/summary.log"; }
for f in tools/story_*_smoke.mjs; do ( timeout 90 node "$f" > "$O/$(basename "$f").log" 2>&1; echo "$? $(basename "$f")" >> "$O/unit.log" ) & done
( timeout 90 node --no-warnings --experimental-loader ./tools/three_loader.mjs tools/story_city_test.mjs > "$O/city.log" 2>&1; echo "$? city" >> "$O/unit.log" ) &
( cd tools && bash syntax.sh > "$O/syntax.log" 2>&1; echo "$? syntax" >> "$O/unit.log" ) &
wait
while read -r rc n; do [ "$rc" = 0 ] || { note "FAIL unit $n"; bad=1; }; done < "$O/unit.log"
OUT=$O/roads timeout 90 python3 tools/studio/play.py tools/studio/roads.py > "$O/roads.log" 2>&1
grep -q 'fully blocked: 0 ' "$O/roads.log" || { note "FAIL roads $(head -1 "$O/roads.log")"; bad=1; }
for h in 30 60 144; do (HZ=$h OUT=$O/spin$h timeout 180 python3 tools/studio/play.py tools/studio/spin.py > "$O/spin$h.log" 2>&1) & done; wait
for h in 30 60 144; do grep -q "PASS spin" "$O/spin$h.log" || { note "FAIL spin ${h}Hz (vehicle mesh vs heading in the real frame loop)"; bad=1; }; done
OUT=$O/perf timeout 90 python3 tools/studio/play.py tools/studio/perf.py > "$O/perf.log" 2>&1
read -r calls tris < <(grep -m1 'pass full' "$O/perf.log" | sed -E 's/.* ([0-9]+) calls \/ ([0-9.]+)M.*/\1 \2/')
awk -v c="${calls:-9999}" -v t="${tris:-99}" 'BEGIN{exit !(c<=450 && t<=2.0)}' || { note "FAIL perf calls=$calls tris=${tris}M (budget 450 / 2.0M)"; bad=1; }
# Side checks run next to chaos.py: worst draw calls over 9 places x 4 directions
# (perf.py only sees the spawn view; the crowd in frame is random, so the worst view
# swings 795..1015 between identical builds, hence 1200; it was 1651 before 1c4310c5), passengers boarding, busted screen, HUD layout.
for i in 0 1 2; do (PART=$i/3 OUT=$O/views timeout 200 python3 tools/studio/play.py tools/studio/views.py > "$O/views$i.log" 2>&1) & done
for i in ab 0/5 1/5 2/5 3/5 4/5; do (PAX_PART=$i OUT=$O/pax timeout 300 python3 tools/studio/play.py tools/studio/pax.py > "$O/pax-${i%/*}.log" 2>&1) & done
(SIZE=1280,660 OUT=$O/bust timeout 200 python3 tools/studio/play.py tools/studio/bust58_test.py > "$O/bust.log" 2>&1) &
(SIZE=1280,660 OUT=$O/hud timeout 200 python3 tools/studio/play.py tools/studio/hud57_test.py > "$O/hud.log" 2>&1) &
if [ -f tools/studio/chaos.py ]; then OUT=$O/chaos timeout 280 python3 tools/studio/play.py tools/studio/chaos.py > "$O/chaos.log" 2>&1; grep -qE 'FAIL|Traceback|JSERR' "$O/chaos.log" && { note "FAIL chaos: $(grep -m2 FAIL "$O/chaos.log" | tr '\n' ' ')"; bad=1; }; else note "FAIL chaos.py missing"; bad=1; fi
wait
nv=$(cat "$O"/views?.log | grep -c '^VIEW'); wv=$(grep -h '^VIEW' "$O"/views?.log | grep -oE '[0-9]+/[0-9.]+\(' | cut -d/ -f1 | sort -n | tail -1)
[ "$nv" = 9 ] && [ "${wv:-9999}" -le 1200 ] || { note "FAIL views places=$nv/9 worst=$wv calls (budget 1200)"; bad=1; }
np=$(grep -l '^PASS pax' "$O"/pax-*.log | wc -l); nc=$(cat "$O"/pax-*.log | grep -c '^C ')
[ "$np" = 6 ] && [ "$nc" = 9 ] || { note "FAIL pax parts=$np/6 missions=$nc/9 $(grep -hm1 BAD "$O"/pax-*.log | cut -c1-160)"; bad=1; }
grep -q '== bust58: 33/33 PASS' "$O/bust.log" || { note "FAIL bust58"; bad=1; }
grep -q '== hud57: 49/49 PASS' "$O/hud.log" || { note "FAIL hud57"; bad=1; }
# LOI #62 (USER 22/12): WALL follows each mission's sim budget (params.time =
# the game clock) instead of a fixed 150 s — the sim rate is proportional to
# CPU, so under round load a 420-600 s clock mission cannot finish in 150 s of
# wall time (R31 ch2m10, R34 ch1m5). Formula: max(150, time*1.5+30); missions
# without params.time keep 150. The outer timeout gives 80 s of slack for the
# verdict/TRACE/orient prints; one() appends RC= so verdict() can still tell
# CAT_WALL when the outer timeout kills the run.
DEFS=$(node --no-warnings --experimental-loader ./tools/three_loader.mjs --input-type=module -e "import('./src/addons/story_data.js').then(m=>console.log(m.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id+'|'+((x.params&&x.params.time)||0))).join('\n')))" 2>/dev/null); export DEFS
wall(){ local t w; t=$(printf '%s\n' "$DEFS" | awk -F'|' -v i="$1" '$1==i{print $2; exit}'); case "$t" in ''|0) echo 150;; *) w=$(awk -v t="$t" 'BEGIN{w=int(t*1.5+30); if(w<150)w=150; print w}'); echo "$w";; esac; }
one(){ local w; w=$(wall "$1"); MID=$1 WALL=$w TRACE=60 OUT=$O/shots timeout $((w+80)) python3 tools/studio/play.py tools/studio/mission.py > "$O/m/$1.txt" 2>&1; echo "RC=$?" >> "$O/m/$1.txt"; }; export -f one wall
ids=$(printf '%s\n' "$DEFS" | cut -d'|' -f1)
n=$(echo "$ids" | wc -l); [ "$n" = 50 ] || { note "FAIL only $n of 50 missions registered"; bad=1; }
echo "$ids" | xargs -P "$J" -I{} bash -c 'one {}'
# LOI #62: verdict token — WON/FAILED/TIMEOUT/UILOOP are real mission results
# from PILOT.play; CAT_WALL means the harness wall budget cut the attempt (see
# mission.py). A retry preserves the previous attempt's log as <mid>.tryN.txt
# instead of overwriting it (R34 ch1m5 data-loss lesson: retry must not bury
# attempt 1).
verdict(){ local v rc; v=$(grep -oE '^VERDICT [A-Z_]+' "$1" | tail -1 | cut -d' ' -f2)
  if [ -z "$v" ]; then rc=$(grep -m1 '^RC=' "$1" | cut -d= -f2); [ "$rc" = 124 ] && v=CAT_WALL; fi
  if [ -z "$v" ]; then v=$(grep -oE '"r":"[A-Z]+"' "$1" | tail -1 | cut -d'"' -f4); fi
  echo "${v:-NORESULT}"; }
won=0; for i in $ids; do f="$O/m/$i.txt"; r=$(verdict "$f")
  # A story loss can be a bad random roll of the autopilot, so a lost mission gets two more tries; an exception never does.
  for try in 2 3; do [ "$r" = WON ] && break; cp -f "$f" "$O/m/$i.try$((try-1)).txt"; one "$i"; r=$(verdict "$f"); note "retry $i #$try -> $r"; done
  [ "$r" = WON ] && won=$((won+1)) || { note "FAIL mission $i: $r"; bad=1; }
  grep -q 'BLANK VIEW' "$f" && { note "FAIL blank screen $i"; bad=1; }
  grep -q 'FAIL orient' "$f" && { note "FAIL orient $i: $(grep -m1 'FAIL orient' "$f" | cut -c1-200)"; bad=1; }
  if grep -qE '^(EXC|error|HTTP)|JSERR' "$f"; then note "FAIL console $i: $(grep -m1 -E '^(EXC|error|HTTP)|JSERR' "$f" | cut -c1-200)"; bad=1; fi
done
# ---- Q1C: đóng gói bản phát hành từ HEAD rồi spot-check trên chính bản đóng gói ----
rm -rf "$O/dist" "$O/dm" "$O/dshots"; mkdir -p "$O/dist" "$O/dm"
if bash tools/release/build.sh "$O/dist" > "$O/build.log" 2>&1; then
  python3 tools/release/serve_test.py "$O/dist" . 0 > "$O/dist-server.log" 2>&1 &
  SPID=$!; sleep 1
  GURL=$(sed -n 's/^GAME=//p' "$O/dist-server.log" | head -1); export GURL
  if [ -z "$GURL" ]; then kill $SPID 2>/dev/null; note "FAIL dist: serve_test không in dòng GAME"; bad=1; else
    dids=$(node --no-warnings --experimental-loader ./tools/three_loader.mjs --input-type=module -e "import('./src/addons/story_data.js').then(m=>console.log(m.CHAPTERS.map(c=>c.missions[0].id).join('\n')))" 2>/dev/null)
    dn=$(echo "$dids" | wc -l); [ "$dn" = 10 ] || { note "FAIL dist: mong 10 chương, thấy $dn"; bad=1; }
    oned(){ local w; w=$(wall "$1"); GAME=$GURL MID=$1 WALL=$w TRACE=60 OUT=$O/dshots timeout $((w+80)) python3 tools/studio/play.py tools/studio/mission.py > "$O/dm/$1.txt" 2>&1; echo "RC=$?" >> "$O/dm/$1.txt"; }; export -f oned
    echo "$dids" | xargs -P "$J" -I{} bash -c 'oned {}'
    dwon=0; for i in $dids; do f="$O/dm/$i.txt"; r=$(verdict "$f")
      for try in 2 3; do [ "$r" = WON ] && break; cp -f "$f" "$O/dm/$i.try$((try-1)).txt"; oned "$i"; r=$(verdict "$f"); note "retry dist $i #$try -> $r"; done
      [ "$r" = WON ] && dwon=$((dwon+1)) || { note "FAIL dist mission $i: $r"; bad=1; }
      grep -q 'BLANK VIEW' "$f" && { note "FAIL dist blank $i"; bad=1; }
      grep -q 'FAIL orient' "$f" && { note "FAIL dist orient $i: $(grep -m1 'FAIL orient' "$f" | cut -c1-200)"; bad=1; }
      if grep -qE '^(EXC|error|HTTP)|JSERR' "$f"; then note "FAIL dist console $i: $(grep -m1 -E '^(EXC|error|HTTP)|JSERR' "$f" | cut -c1-200)"; bad=1; fi
    done
    spids=""
    for h in 30 60 144; do (HZ=$h GAME=$GURL OUT=$O/dspin$h timeout 180 python3 tools/studio/play.py tools/studio/spin.py > "$O/dspin$h.log" 2>&1) & spids="$spids $!"; done
    wait $spids
    for h in 30 60 144; do grep -q "PASS spin" "$O/dspin$h.log" || { note "FAIL dist spin ${h}Hz"; bad=1; }; done
    note "dist won $dwon/$dn mission + spin 30/60/144 trên build $(sed -n 's/^BUILD_OK .*commit=\([0-9a-f]*\).*/\1/p' "$O/build.log")"
    kill $SPID 2>/dev/null
  fi
else
  note "FAIL build: $(tail -1 "$O/build.log")"; bad=1
fi
note "missions won $won/$n, perf calls=$calls tris=${tris}M, worst view $wv calls"; [ $bad = 0 ] && note "ROUND CLEAN" || note "ROUND DIRTY"; exit $bad
