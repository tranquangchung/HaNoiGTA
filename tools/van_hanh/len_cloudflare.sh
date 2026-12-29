#!/bin/bash
# len_cloudflare.sh <thư mục bản đóng gói> <nhánh>: đưa lên Cloudflare Pages, dự án hanoigta (không đụng dự án khác).
# Cần: node + npx, hai biến CLOUDFLARE_API_TOKEN và CLOUDFLARE_ACCOUNT_ID. Không in khoá, không để khoá vào git.
[ -n "$CLOUDFLARE_API_TOKEN" ] || { echo "DỪNG: chưa đặt CLOUDFLARE_API_TOKEN"; exit 1; }
[ -n "$CLOUDFLARE_ACCOUNT_ID" ] || { echo "DỪNG: chưa đặt CLOUDFLARE_ACCOUNT_ID"; exit 1; }
export WRANGLER_SEND_METRICS=false CI=1
D=$(cd "$1" && pwd) || exit 1; cd "$(mktemp -d)" && exec timeout 300 npx --yes wrangler pages deploy "$D" --project-name hanoigta --branch "$2" --commit-dirty=true
