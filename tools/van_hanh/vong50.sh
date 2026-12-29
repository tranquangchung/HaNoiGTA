#!/bin/bash
# vong50.sh [số việc song song]: chơi đủ 50 nhiệm vụ trên commit hiện tại, chờ tới lúc xong. Kết quả: $V/vong/<commit>/summary.log
. "$(dirname "$0")/env.sh"; cd "$R" || exit 1
[ -z "$(git status --porcelain src assets index.html | head -1)" ] || { echo "Chưa commit hết src/assets. Commit trước đã."; exit 1; }
T=$(mktemp -d); bash tools/release/build.sh "$T" > "$V/dong_goi.log" 2>&1; tail -1 "$V/dong_goi.log" | grep -q BUILD_OK || { echo "Đóng gói hỏng, sửa trước:"; tail -5 "$V/dong_goi.log"; exit 1; }; rm -rf "$T"
C=$(git rev-parse --short HEAD); O=$V/vong/$C; mkdir -p "$O"; rm -f "$O/HET"
bash tools/studio/round.sh "$O" "${1:-10}" > "$O.out" 2>&1; touch "$O/HET"; grep -E "FAIL|won|retry" "$O/summary.log" | tail -14
