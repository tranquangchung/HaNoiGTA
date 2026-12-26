// story_pay.js — one pay line per mission: who hands the money over, and why.
// {P} becomes the amount. Shown once, on the first win, before the closing joke.
export const PAY_LINES = {
  ch1m1: 'Cô Lụa thưởng thêm ngày đầu đi làm, cộng cả tiền bánh là {P}.',
  ch1m2: 'John trả {P}, còn tặng kèm tấm bản đồ. Minh nhận tiền, trả lại bản đồ.',
  ch1m3: 'Bà con đứng xem vỗ tay, góp cho {P}. Đỗ xe mà cũng ra tiền.',
  ch1m4: 'Chú bảo vệ đưa {P}: "Cầm lấy mà sửa cái đuôi xe."',
  ch1m5: 'Bốn khách đầu gộp lại được {P}. Còn khách thứ năm...',
  ch2m6: 'Cô Hạnh trả {P}, dặn trích ra một ít mà giặt quần.',
  ch2m7: 'Béo gửi {P} tiền công giữ ghế. Lần đầu tiên Béo trả tiền, Minh chụp màn hình lại.',
  ch2m8: 'Cả dãy phố góp cho Minh {P}, đựng trong cái rổ rau.',
  ch2m9: 'Bà Tư đưa {P} tiền công can ngăn. Trừ hai cốc trà đá rồi đấy.',
  ch2m10: 'Lớp trưởng bảo không ai trả tiền, thế mà cả lớp góp được {P}. Đứa góp nhiều nhất là đứa ngày xưa hay chép bài của Minh.',
  ch3m11: 'Anh khách trả {P}, vừa chạy vừa đếm, may mà không thiếu.',
  ch3m12: 'Anh shipper chia cho {P}. Tờ nào cũng ướt, phải phơi lên yên xe.',
  ch3m13: 'Tùng thua kèo, trả {P}. Đưa tiền mà mặt quay đi chỗ khác.',
  ch3m14: 'Béo chuyển cho {P}, ghi nội dung: "Mừng cưới sớm, khỏi mời".',
  ch3m15: 'Cô ấy nhét vào túi áo Minh {P} tiền kem, về đến nhà Minh mới thấy.',
  ch4m16: 'Cô bán hàng trả {P}. Mỗi tội cái lưng thì không ai đền.',
  ch4m17: 'Thương lái đếm lợn trước, đếm tiền sau: {P}.',
  ch4m18: 'Thợ bánh trả {P}, tay còn run hơn cả tay lái của Minh.',
  ch4m19: 'Bà dúi cho {P} với một quả quất: "Con chó bà không tính tiền đâu nhé."',
  ch4m20: 'Bà bán quà trả {P}, một tay đưa tiền, một tay bịt mũi.',
  ch5m21: 'Minh móc ví trả {P} tiền bia. Cả bàn vỗ tay. Riêng Béo vỗ vai: "Mai lại mời tiếp nhé!"',
  ch5m22: 'Hội fan cười đau cả bụng, góp cho Minh {P} tiền biểu diễn.',
  ch5m23: 'Bà Tư đưa {P} nhờ rửa hộ chồng cốc: "Tiền này mới là tiền thật này con."',
  ch5m24: 'Tỉnh ngủ, Minh chạy thêm mấy cuốc đêm, được {P}.',
  ch5m25: 'Sáng dậy thấy trong túi có {P}. Béo nhắn: "Tiền bia tao trả đấy, đừng hỏi vì sao."',
  ch6m26: 'Lan chia cho Minh {P}. Đơn đầu tiên lãi có một cái áo, Lan bảo chỗ còn lại là em trả trước.',
  ch6m27: 'Mười đơn được {P} tiền ship. Tính ra mỗi "5 phút nữa em xuống" cũng được mấy nghìn.',
  ch6m28: 'Lan trả {P} tiền xăng đuổi theo khách, còn ghi vào sổ là "chi phí điều tra".',
  ch6m29: 'Lan gửi {P} công tìm em. Lan bảo: tìm nó còn khó hơn tìm khách.',
  ch6m30: 'Đế vương rút hết tiền nạp game ra trả Minh: {P}. Mai đế vương đi bộ.',
  ch7m31: 'Tiền thưởng về nhất: {P}. Tùng đưa mà tay không chịu buông.',
  ch7m32: 'Hội đua xe chia cho Minh {P} tiền vé. Hóa ra nãy giờ có người bán vé xem.',
  ch7m33: 'Người xem hai bên đường góp cho {P}. Vừa khéo đủ tiền thuốc đỏ.',
  ch7m34: 'Thợ Cường xóa luôn nợ 500k, đưa thêm {P}, nhờ Minh đi loanh quanh cho người ta hỏi "độ ở đâu đấy".',
  ch7m35: 'Tùng chia cho {P}: "Cầm lấy, coi như tiền im lặng."',
  ch8m36: 'Quang Xích trả {P}, tặng thêm hai chai nước thần kỳ. Minh chỉ lấy tiền.',
  ch8m37: 'Quang Xích trả {P}: "Tiền công giữ mặt ngầu cho anh." Mặt anh lúc ấy còn dính nước lẩu.',
  ch8m38: 'Đại ca ứng trước {P}. Minh định hỏi tiền ở đâu ra, rồi nhớ lại nội quy.',
  ch8m39: 'Đại ca trả {P}: một nửa là tiền xe, một nửa là tiền con chó vui.',
  ch8m40: 'Đại ca trả {P}. Trừ tiền vá xe "giá đặc biệt" thì vẫn còn một ít.',
  ch9m41: 'Có quán cà phê thấy Minh nổi quá, gửi {P} nhờ khen một câu. Minh khen hẳn hai câu.',
  ch9m42: 'Quang Xích đưa lại {P}, gọi là "hoa hồng cho nhà đầu tư". Minh đưa anh ấy 5 triệu.',
  ch9m43: 'Béo tự nhiên trả nợ cũ {P}. Trả đúng hôm Minh vừa mua quà xong. Sớm một hôm thì cái túi đã khác.',
  ch9m44: 'Lan đưa {P}, bảo là tiền ship tháng trước em quên. Tháng trước Lan trả đủ rồi mà.',
  ch9m45: 'Béo dúi cho {P}: "Cầm lấy, làm lại từ đầu. Nửa cái nịt của tao đấy."',
  ch10m46: 'Đại ca đưa {P} cho cả đội ăn sáng. Béo cầm hộ, thế là hết phần cả đội.',
  ch10m47: 'Đại ca thưởng {P}: "Anh sống từng này tuổi mới thấy xe của anh dừng đèn đỏ."',
  ch10m48: 'Đại ca cầm vali 500 triệu, rút ra cho Minh {P} đổ xăng.',
  ch10m49: 'Bốn anh em góp tiền nhậu còn thừa {P}, đưa Minh giữ. Vì Minh là đứa duy nhất không chạy.',
  ch10m50: 'Anh Phong đưa trả {P} Minh làm rơi trên cầu, có biên nhận hẳn hoi.',
};

// The hour the story says it is: [earliest, latest, hour to wait until]. Outside that window
// the clock moves on to the third number when the job starts, so an evening beer is not
// drunk at noon and a school-day hunt is not at midnight. Jobs not listed suit any hour.
export const HOURS = {
  ch1m5: [12, 19, 15], ch2m7: [12, 18, 15], ch2m8: [7, 18, 9], ch2m9: [15, 19, 16], ch3m11: [7, 7.9, 7.5],
  ch3m14: [18, 23, 19], ch3m15: [15, 21, 17], ch4m16: [6, 18, 8], ch4m18: [6, 17, 9], ch4m20: [6, 18, 8],
  ch5m21: [17, 23, 19], ch5m22: [18, 23, 20], ch5m23: [15, 18.25, 17], ch5m24: [20, 3, 22], ch5m25: [22, 3, 23],
  ch6m26: [18, 21.5, 19.5], ch6m27: [8, 18, 9], ch6m28: [18, 21, 20], ch6m29: [7, 17, 9], ch6m30: [8, 18, 10],
  ch7m31: [17.5, 23, 19], ch7m32: [16, 23, 19], ch7m34: [7, 19, 9], ch7m35: [19, 3, 21], ch8m38: [18, 23, 20],
  ch8m39: [6, 15, 8], ch8m40: [6, 18, 8], ch9m41: [7, 17, 9], ch9m42: [12.5, 17, 14], ch9m43: [14, 19, 16.5],
  ch10m46: [5.5, 10, 6.5], ch10m47: [7, 17, 9], ch10m49: [17, 23, 19], ch10m50: [18, 3, 21],
};

// Hard closing gates: at/after `after` the giver turns Minh away — the job does not start.
export const GATES = {
  // ch5m23 dream-book stall: slips are taken 15:00 until before 18:15, draw at 18:30.
  ch5m23: {
    after: 18.25, sp: 'Ông bán sổ giải mơ',
    vi: 'Quá 6 giờ 15, khóa sổ rồi cháu ơi! Mai quay lại, nhớ mơ sẵn nhé!',
  },
};
