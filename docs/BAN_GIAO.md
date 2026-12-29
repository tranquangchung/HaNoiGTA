# Sổ bàn giao HaNoiGTA bản 1

Đọc file này trước khi làm tiếp ở máy mới. Cập nhật 29/12/2026.

## Đang ở đâu
- Link chơi: https://hanoigta.pages.dev (Cloudflare Pages, dự án `hanoigta`).
- Code: nhánh `feat/v1-story`. Chủ game tự gộp vào `main`, không ai khác đẩy `main`.
- 50 nhiệm vụ, 10 chương và đoạn kết. Đang thay kiểu chơi cho đỡ lặp.

### Thay kiểu chơi, đợt 1 (chủ game đã duyệt)
| Nhiệm vụ | Trò mới | File | Tình trạng |
|---|---|---|---|
| 39 | Ném dép với dân làng | `src/addons/tro_nemdep.js` | xong |
| 40 | Một ngày làm anh Phong, thổi còi ở ngã tư | `src/addons/tro_anhphong.js` | xong |
| 34 | Mất phanh, tông đồ mềm cho xe chậm lại | `src/addons/tro_matphanh.js` | xem mục Việc còn lại |
| 9 | Đá luân lưu với bà Tư (đoạn cãi nhau giữ nguyên từng chữ) | `src/addons/tro_luanluu.js` | xem mục Việc còn lại |

Đợt 2 CHƯA được duyệt, phải hỏi sau khi chủ game chơi đợt 1: 10, 12, 16, 18, 25, 36, 48, 27, rồi 47, 20, 15, 7.

## Việc còn lại
- Bản trên link: `d853`, thắng 50/50, 371 lần vẽ, 1,16 triệu tam giác, góc nặng nhất 589 lần vẽ.
- Nhiệm vụ 34 và 9: trò mới đang làm dở. Nếu chưa có file `tro_matphanh.js` / `tro_luanluu.js` trong `src/addons` thì phải làm lại từ đầu.
- Câu thoại mới ở nhiệm vụ 39, 40, 44 chưa có giọng đọc.
- `tools/studio/bi_an_test.py` báo việc bí ẩn đầu tiên không được gửi sau nhiệm vụ 5: chưa rõ bài thử cũ hay lỗi thật.
- Xe máy đỗ gần (510, -181) còn vuông như hộp. Biển "Nhà nghỉ Gia Lâm" trên bản đồ nằm trong Hồ Gươm.
- Chủ game chưa trả lời: có giới hạn tiền phạt 300k trong 5 phút không; bụng 0 thì Grap có ngừng nổ đơn không.

## Máy mới cần gì
1. Node 18 trở lên, Python 3 có `aiohttp`, Chromium (Playwright: `npx playwright install chromium`, hoặc đặt biến `CHROME`).
2. Để lên link: hai biến `CLOUDFLARE_API_TOKEN` và `CLOUDFLARE_ACCOUNT_ID`, chủ game đưa. Không in khoá, không đưa khoá vào git.
3. Mạng phải qua proxy thì đặt `PROXY=http://...`.

## Bốn lệnh
- Chơi thử tại máy: `python3 -m http.server 8000` ở thư mục gốc, mở `http://127.0.0.1:8000`.
- Chơi một nhiệm vụ bằng máy: `MID=ch8m40 WALL=60 PYTHONPATH=tools/studio python3 tools/studio/play.py tools/studio/mission.py`, xem dòng `VERDICT`. Muốn hình như người chơi thấy: `GFX=high SIZE=1280,800`.
- `bash tools/van_hanh/vong50.sh`: chơi đủ 50 nhiệm vụ cho commit hiện tại.
- `bash tools/van_hanh/lenlink.sh`: chỉ đưa lên khi vòng trên thắng 50/50. Thêm `thu` để chỉ đóng gói và mở thử.

Lệnh báo DỪNG thì sửa nguyên nhân, không sửa lệnh để đi qua. Đóng gói không nhận: `import.meta` (kể cả trong ghi chú), ghi chú cùng dòng với `import`, và `import('./x.js').then(...).catch(...)` ở đầu dòng. Viết `const M = import('./x.js').catch(() => null);` rồi `M.then(...)`.

## Cách làm chủ game muốn
- Trả lời tiếng Việt, ngắn, dễ hiểu, không thuật ngữ. Chưa kiểm thì nói chưa kiểm.
- Chơi như người thật rồi mở ảnh ra xem. Bài thử báo đạt chưa đủ. Thử cả đồ hoạ Thấp.
- Làm đẹp mà 1–2 lượt không đạt thì bỏ, giữ bản cũ.
- Ghép cái mới không được làm hỏng cái cũ. Máy không có card đồ hoạ vẫn phải mượt: đo trước và sau.
- Hỏi trước khi đổi tiền, đổi luật chơi, hoặc thay nhiệm vụ ngoài đợt 1.
- Commit không ghi công cho công cụ, không có đường dẫn máy, không có khoá.

## Luật chơi đã chốt
- Chỉ phím mũi tên. Tốc độ thường 70, Shift 80, ô tô bằng xe máy.
- 1–2 sao: phạt 50k, 100k. 3 sao: 200k. 4 sao: xe máy và ô tô đuổi. 5 sao: thêm trực thăng. Thoát được thì không mất tiền. Chỉ lỗi công an nhìn thấy mới tính.
- Camera phạt nguội phải có biển báo, 50.000đ, không lên sao. Giữ kiểu 4 đèn ở 4 góc. Được rẽ phải khi đèn đỏ, đèn vàng không phạt.
- Phải đủ tiền mới nhận nhiệm vụ mất tiền hoặc kèo cược. Gục thì tỉnh ở cổng bệnh viện. Đói không trừ máu, không làm xe chậm.
- Ngủ ở nhà Minh miễn phí, nhà nghỉ 20.000đ. Ngủ hoặc đua khi đang có đơn Grap thì mất đơn. Bấm N hai lần mới huỷ đơn.
- Cờ Grap: xanh là chỗ nhận, vàng là đích. Đường chỉ hiện sau khi bấm "Chỉ đường". Không vòng vàng, không cột sáng, không mũi tên trên mặt đường.
- Bảng L không có dấu + hay −. "Tài chính" ở trên cùng.
- Nhiệm vụ 22, 23 thua là cố ý. Nhiệm vụ 41 "Đại gia một ngày", 9, 17 được khen: giữ. Nhiệm vụ 43 để yên.
- Đã bỏ: Faker, "Gánh team", thử thách vượt đèn đỏ, đăng nhập và lưu trên mạng.
- Không súng. Không người thật (trừ "Ronaldo" trong lời thằng bé). Tên hãng thật thì đổi chệch đi. Không lên Steam.
- Chỉ mượn cách chơi của game khác, không mượn tên, hình, nhạc hay code. Mẫu 3D mượn phải ghi tác giả ở `assets/CREDITS.md`.

## Lời thoại và giọng đọc
- Hài nhưng đọc một lần phải hiểu. Giọng Hà Nội: cốc, nhé, tắc đường, muộn. Không "tụi", "xơi", "nha", "nè", "liền", "trễ". Viết Facebook, không viết Phây.
- Tên file giọng tính từ "người nói|câu chữ". Đổi chữ là câu đó im tới khi thu lại. Bộ thu giọng không nằm trong repo này.
