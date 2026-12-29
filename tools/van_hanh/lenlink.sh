#!/bin/bash
# lenlink.sh [thu]: đóng gói HEAD, mở thử bản đóng gói, đưa lên link rồi kiểm lại. "thu" = chỉ thử, không đưa lên.
# Chỉ chạy khi vong50.sh đã thắng 50/50 cho đúng commit này.
. "$(dirname "$0")/env.sh"; H0=$(cd "$(dirname "$0")" && pwd); cd "$R" || exit 1
C=$(git rev-parse --short HEAD); O=$V/vong/$C
[ -z "$(git status --porcelain src assets index.html | head -1)" ] || { echo "DỪNG: còn thay đổi chưa commit."; exit 1; }
if [ "$1" != thu ]; then
  [ -f "$O/HET" ] || { echo "DỪNG: commit $C chưa chạy vong50.sh xong."; exit 1; }
  grep -q "missions won 50/50" "$O/summary.log" || { echo "DỪNG: chưa thắng đủ 50/50"; cat "$O/summary.log"; exit 1; }
  grep "^FAIL" "$O/summary.log" && { echo "DỪNG: còn lỗi ở trên."; exit 1; }
fi
D=$V/ban/$C; [ -e "$D" ] && D=$D-$(date +%H%M%S); mkdir -p "$D"
bash tools/release/build.sh "$D" > "$D.out" 2>&1; tail -1 "$D.out" | grep -q BUILD_OK || { echo "DỪNG: đóng gói hỏng"; tail -5 "$D.out"; exit 1; }
J=$(basename "$(ls "$D"/game.*.js)"); H=${J#game.}; H=${H%.js}; M=$V/mo_thu; mkdir -p "$M"
python3 tools/release/serve_test.py "$D" . 0 > "$M/sv.log" 2>&1 & SV=$!; sleep 1
GAME=$(sed -n 's/^GAME=//p' "$M/sv.log" | head -1) OUT=$M PYTHONPATH=tools/studio timeout 90 python3 -u tools/studio/play.py "$H0/mo_thu.py" > "$M/pk.log" 2>&1; kill $SV 2>/dev/null
grep -q '"bad":\[\],"err":\[\]' "$M/pk.log" || { echo "DỪNG: bản đóng gói mở lên có lỗi"; tail -5 "$M/pk.log"; exit 1; }
[ "$1" = thu ] && { echo "Thử xong, chưa đưa lên. Bản ${H:0:4} ở $D"; exit 0; }
bash "$H0/len_cloudflare.sh" "$D" main 2>&1 | tail -1; L=${LINK:-https://hanoigta.pages.dev}
for i in 1 2 3 4 5 6 7 8; do a=$(curl -s -m 20 $PX "$L/" | grep -oE "game\.[0-9a-f]+\.js" | head -1); b=$(curl -s -m 40 --compressed $PX "$L/$J?r=$i" | sha256sum | cut -c1-12)
 [ "$a" = "$J" ] && [ "$b" = "$H" ] && { echo "ĐÃ LÊN LINK: bản ${H:0:4} (commit $C)"; echo "$(date +%F_%T) $C $J $D" >> "$V/da_len.txt"; exit 0; }; sleep 5; done
echo "CHƯA CHẮC: link trả $a / $b, cần $J."; exit 1
