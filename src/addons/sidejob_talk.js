// sidejob_talk.js — the odd-job dialogues were removed (VIEC code43 B); only
// the id-21 street-vendor (bà Sáu) lines remain.
// first = the first time; again = later rounds, one picked in turn; thanks = on success
// ({P} = the pay); fail = when it goes wrong; to = one line from each receiver, in turn.
export const JOB_TALK = {
  // knocked over a street vendor's baskets
  21: { who: 'Bà Sáu', job: 'bán hàng rong',
    crash: ['Ối giời ơi, gánh hàng của bà!', 'Cam của tôi! Bắt lấy quả cam!', 'Đường rộng thế mà cháu nhè đúng gánh của bà!'],
    first: [['Bà Sáu', 'Cháu đi đứng kiểu gì thế? Cam lăn sang tận phố bên kia rồi!'],
      ['Minh', 'Cháu xin lỗi bà, cháu đền ạ!'],
      ['Bà Sáu', 'Đền tiền thì 30 nghìn. Còn không thì giao hộ bà ba túi cam cho khách quen, bà bỏ qua cho.']],
    again: [[['Bà Sáu', 'Lại là cháu à?! Bà bắt đầu nghĩ là cháu cố ý rồi đấy.'],
        ['Bà Sáu', 'Như lần trước nhé: 30 nghìn, hoặc ba túi cam.']],
      [['Bà Sáu', 'Trời ơi, bà đổi chỗ ngồi rồi mà cháu vẫn tìm ra để tông!'],
        ['Bà Sáu', 'Đền 30 nghìn hay đi giao cam đây?']]],
    pay: [['Bà Sáu', 'Ừ, thế cũng được. Lần sau nhìn đường nhé, bà già rồi, không lăn nhanh bằng cam đâu.']],
    to: ['Cam bà Sáu đây à? Sao quả nào cũng móp một bên thế?', 'Cảm ơn cháu! Bà Sáu hôm nay có người giao tận nơi, sang nhỉ.', 'Cam ngọt đấy, lại còn dính tí nhựa đường.'],
    thanks: [['Bà Sáu', 'Giao đủ cả ba túi rồi à? Thôi bà hết giận. Cầm lấy {P} uống nước, đi đứng cẩn thận nhé!']],
    fail: [['Bà Sáu', 'Khách bảo đợi lâu quá, người ta ăn quýt mất rồi. Thôi, bà cũng chẳng bắt đền nữa.']] },
};
export const CHOICES = { pay: 'Đền 30.000₫', work: 'Giao cam đền bà' };
