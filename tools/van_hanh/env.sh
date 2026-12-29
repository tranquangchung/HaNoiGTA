# Dùng chung: R = thư mục code, V = thư mục kết quả (đổi bằng biến VIEC). Không ghi gì vào trong repo.
R=$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel); V=${VIEC:-$HOME/hanoigta_viec}; mkdir -p "$V"
PX=${PROXY:+-x $PROXY}; export R V
