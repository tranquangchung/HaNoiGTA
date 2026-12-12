// Đường Hoàng Hoa Thám — trục tây-bắc quá cảnh Ba Đình/Tây Hồ (nhóm Đợt D, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng trục dân cư-xe cộ cũ-nay xen kẽ; CHƯA đối chiếu ảnh thật.
export default {
  name: 'Đường Hoàng Hoa Thám',
  aliases: ['Phố Hoàng Hoa Thám'],
  refs: [],
  roadWidth: 18,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 7], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c8cdd0', '#c2a88f', '#b8c0b4'],
    weathering: 0.5, balcony: 0.5, shutters: 0.45, ac: 0.5, plants: 0.45,
  },
  shops: {
    kinds: ['tiệm bia hơi', 'quán nhậu', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Quán Bia Hơi', 'Quán Nhậu', 'Tạp Hóa', 'Văn phòng'],
    awning: 0.55, lanterns: 0.3, open: 0.55,
  },
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.45, trees: 0.5, vendors: 0.35, lanternsAcross: false },
  landmarks: ['Gần Phố Xuân Diệu về phía tây', 'Gần Cầu Giấy về phía đông', 'Nhiều ngõ hẹp hai bên trục - đặc trưng phố cũ', 'Quán bia hơi ven đường: ghế nhựa thấp, bàn nhỏ, thùng bia'],
  notes: 'Trục dân cư dài cũ-nay xen kẽ: nhà ống 3-7 tầng pastel xen block căn hộ, shop mặt phố dày vừa, lề 4 m cây xanh rải, dây điện trung bình. PH28: file decor mới 306 item - cụm bia hơi (ghế nhựa + bàn thấp + thùng bia + bảng menu + dải đèn) dày ở đoạn đông/trung tâm (x >= -3500, gần giao cận Thụy Khuê ở đầu đông - chords: seg ~100 cách Thụy Khuê ~61 m, hai trục song song không cắt), đoạn tây nam kéo dài (6 ways, 246 seg) yên hơn: cây chậu + xe máy + biển thưa. Ngõ hẹp hai bên mật độ cao trong streets.json (Ngõ 33/51/55/67/97/173/189/515 + ngách). Profile: roadWidth 18/sidewalk 4/house giữ nguyên để không đổi hình học.',
};