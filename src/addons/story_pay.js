// story_pay.js — one pay line per mission: who hands the money over, and why.
// {P} becomes the amount. Shown once, on the first win, before the closing joke.
// Only jobs that really pay (see PAID in story.js) have a {P} line. Three jobs pay
// nothing but get a no-money keepsake line, written verbatim without {P}.
export const PAY_LINES = {
  ch1m1: 'Cô Lụa thưởng thêm ngày đầu đi làm, cộng cả tiền bánh là {P}.',
  ch1m2: 'John trả {P}. Minh nhận tiền.',
  ch1m5: 'Bốn khách đầu gộp lại được {P}. Còn khách thứ năm...',
  ch2m6: 'Cô Hạnh trả {P}, dặn trích ra một ít mà giặt quần.',
  ch3m11: 'Anh khách trả {P}, vừa chạy vừa đếm, may mà không thiếu.',
  ch3m12: 'Anh shipper chia cho {P}. Tờ nào cũng ướt, phải phơi lên yên xe.',
  ch3m13: 'Tùng thua kèo, trả {P}. Đưa tiền mà mặt quay đi chỗ khác.',
  ch4m16: 'Cô bán hàng trả {P}. Mỗi tội cái lưng thì không ai đền.',
  ch4m17: 'Thương lái đếm lợn trước, đếm tiền sau: {P}.',
  ch4m18: 'Thợ bánh trả {P}, tay còn run hơn cả tay lái của Minh.',
  ch4m20: 'Bà bán quà trả {P}, một tay đưa tiền, một tay bịt mũi.',
  ch6m27: 'Năm đơn được {P} tiền ship. Riêng khách "5 phút nữa em xuống" đáng ra phải tính thêm tiền trông xe.',
  ch7m31: 'Tiền thưởng về nhất: {P}. Tùng đưa mà tay không chịu buông.',
  ch7m34: 'Thợ Cường xóa luôn nợ 500k, nhờ Minh đi loanh quanh cho người ta hỏi "độ ở đâu đấy".',
  ch8m36: 'Quang Xích trả {P}, tặng thêm hai chai nước thần kỳ. Minh chỉ lấy tiền.',
  ch8m39: 'Đại ca trả {P}: một nửa là tiền xe, một nửa là tiền con chó vui.',
  ch9m45: 'Béo dúi cho nửa cái nịt: "Cầm lấy, làm lại từ đầu."',
  ch10m47: 'Đại ca gật gù: "Anh sống từng này tuổi mới thấy xe của anh dừng đèn đỏ."',
  ch10m48: 'Đại ca cầm phong bì 500 triệu, rút ra cho Minh {P} đổ xăng.',
};

// The hour the story says it is: [earliest, latest, hour to wait until]. Outside that window
// the clock moves on to the third number when the job starts, so an evening beer is not
// drunk at noon and a school-day hunt is not at midnight. Jobs not listed suit any hour.
export const HOURS = {
  ch2m6: [6, 11, 8], ch2m10: [10, 18, 14], ch4m17: [6, 17, 9],   // no 2 a.m. pho / class reunion / pig run
  ch1m5: [12, 19, 15], ch2m7: [12, 18, 15], ch2m8: [7, 18, 9], ch2m9: [15, 19, 16], ch3m11: [8, 8.4, 8], // code165: thoại nói "8h sáng — giờ cao điểm", nhận việc phải từ 8:00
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
