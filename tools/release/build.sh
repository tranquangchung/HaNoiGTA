#!/usr/bin/env bash
# tools/release/build.sh — Q1C mục 2: đóng gói bản phát hành ít file.
#
# Lấy đúng nội dung đã commit (git archive HEAD — thay đổi chưa commit không
# lọt vào bản phát hành), gộp toàn bộ JS thành 1 file có mã băm trong tên,
# chỉ copy phần tài sản game chạy cần. Repo vẫn chạy thẳng không cần build
# (bản phát hành này chỉ dành cho deploy).
#
# Dùng:  bash tools/release/build.sh <thư-mục-ra>
#   <thư-mục-ra> phải tồn tại và TRỐNG (script từ chối ghi đè chỗ có sẵn đồ).
# Tuỳ chọn: HN_TOTAL=<số> — ghi đè TOTAL trong index.html (mặc định: đếm số
#   file tải khi vào game, không tính bản đồ thật osm và bầu trời tối/đêm; sau khi đo thực tế ở test Q1C mục 5 nên đặt số
#   file tải thật khi vào game).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
OUT_ARG="${1:?cần thư mục ra — ví dụ: bash tools/release/build.sh /tmp/hn-release}"

if [ ! -d "$OUT_ARG" ] || [ -n "$(ls -A "$OUT_ARG" 2>/dev/null)" ]; then
  echo "build.sh: thư mục ra phải tồn tại và trống: $OUT_ARG" >&2
  exit 2
fi
OUT="$(cd "$OUT_ARG" && pwd)"

COMMIT="$(git -C "$ROOT" rev-parse --short HEAD)"
STAGE="$(mktemp -d /tmp/hn-release-stage.XXXXXX)"
trap 'rm -rf "$STAGE"' EXIT

echo "== build.sh: git archive HEAD ($COMMIT) -> $STAGE =="
git -C "$ROOT" archive HEAD | tar -x -C "$STAGE"

# 1) gộp toàn bộ JS thành 1 file, tên chứa mã băm
BUNDLE="$STAGE/game.bundle.js"
REPORT="$(HN_COMMIT="$COMMIT" node "$HERE/bundle.mjs" "$STAGE" "$BUNDLE")"
echo "$REPORT"
SHA="$(printf '%s\n' "$REPORT" | sed -n 's/^BUNDLE_OK .*sha=\([0-9a-f]\+\).*/\1/p')"
if [ -z "$SHA" ]; then echo "build.sh: không đọc được sha từ báo cáo bundle" >&2; exit 1; fi
BNAME="game.$SHA.js"
cp -a "$BUNDLE" "$OUT/$BNAME"

# 2) tài sản game cần chạy (bỏ assets/three — đã gộp vào bundle; cũng không
#    copy tools/, server/, README.md, src/ — chỉ dành cho dev)
mkdir -p "$OUT/assets"
#    assets/lite (tools/release/lite_assets.py) replaces the full-size textures,
#    characters and sky maps: those sources stay in the repo, not in the release.
#    The sky maps keep their old address, so the page needs no change for them.
tar -C "$STAGE" --exclude='assets/three' --exclude='assets/pbr' --exclude='assets/characters' \
  --exclude='assets/hdri' --exclude='assets/lite/hdri' -cf - assets | tar -x -C "$OUT"
mkdir -p "$OUT/assets/hdri"
cp -a "$STAGE"/assets/lite/hdri/*.hdr "$OUT/assets/hdri/"
#    models/ ở thư mục gốc (vd models/ban_tai.glb mà addons/police_car.js nạp)
#    là tài sản runtime nên cũng phải nằm trong bản phát hành, không thì 404.
if [ -d "$STAGE/models" ]; then
  mkdir -p "$OUT/models"
  tar -C "$STAGE" -cf - models | tar -x -C "$OUT"
fi
cp -a "$STAGE/sw.js" "$OUT/sw.js"   # stub tự unregister: dọn SW cũ của trình duyệt đã cài

# 3) sửa index.html: bỏ importmap, khối modulepreload -> 1 preload bundle,
#    entry trỏ vào bundle băm, cập nhật TOTAL cho tiến trình tải
TOTAL="${HN_TOTAL:-$(find "$OUT" -type f ! -name index.html ! -name _headers ! -name sw.js ! -name CREDITS.md ! -path '*/assets/osm/*' ! -path '*/assets/voice/*' ! -name 'venice*' ! -name 'shanghai*' | wc -l)}"
python3 - "$STAGE/index.html" "$OUT/index.html" "$BNAME" "$TOTAL" <<'PYEOF'
import re, sys
src_html, dst_html, bname, total = sys.argv[1:5]
html = open(src_html, encoding='utf-8').read()
html, k1 = re.subn(r'<script type="importmap">.*?</script>\n?', '', html, flags=re.S)
assert k1 == 1, 'importmap block not found'
html, k2 = re.subn(r'(?:<link rel="modulepreload"[^>]*>\n?)+',
                   '<!-- release: toàn bộ JS game đã gộp vào 1 file (xem tools/release/) -->\n'
                   '<link rel="modulepreload" href="./' + bname + '">\n', html)
assert k2 == 1, 'modulepreload block not found'
html, k3 = re.subn(r"'\./src/main\.js'", "'./" + bname + "'", html)
assert k3 == 1, "entry import './src/main.js' not found"
html, k4 = re.subn(r'var TOTAL = 137;', 'var TOTAL = ' + total + ';', html)
assert k4 == 1, 'var TOTAL = 137; not found'
assert 'src/main.js' not in html, 'html still references src/main.js'
open(dst_html, 'w', encoding='utf-8').write(html)
print('index.html: bỏ importmap, preload -> 1, entry+TOTAL -> ' + bname + ' (TOTAL=' + total + ')')
PYEOF

# 4) _headers cho bản phát hành: bundle có mã băm -> immutable 1 năm;
#    phần còn lại giữ như repo (asset không băm -> 1 ngày, sau đó dùng bản cũ trong lúc hỏi lại server)
cat > "$OUT/_headers" <<'EOF'
/assets/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800

/models/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800

/game.*.js
  Cache-Control: public, max-age=31536000, immutable

/index.html
  Cache-Control: no-cache

/sw.js
  Cache-Control: no-cache
EOF

# 5) báo cáo trước/sau (Q1C: ghi số yêu cầu và dung lượng vào báo cáo)
BEFORE_FILES="$(find "$STAGE" -type f | wc -l)"
AFTER_FILES="$(find "$OUT" -type f | wc -l)"
BUNDLE_BYTES="$(stat -c %s "$BUNDLE")"
GZ_BYTES="$(gzip -9 -c "$BUNDLE" | wc -c)"
echo "== before (git HEAD $COMMIT): $BEFORE_FILES file trong repo =="
echo "== after  (release): $AFTER_FILES file; bundle $BNAME $BUNDLE_BYTES B (gzip ~$GZ_BYTES B) =="
echo "BUILD_OK dist=$OUT bundle=$BNAME commit=$COMMIT files=$AFTER_FILES bundle_bytes=$BUNDLE_BYTES gzip_bytes=$GZ_BYTES total=$TOTAL"