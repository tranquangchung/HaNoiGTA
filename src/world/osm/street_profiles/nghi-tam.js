// Phố Nghi Tàm — trục ven bắc Hồ Tây: LÀNG HOA + GỐM truyền thống, xen quán ven hồ
// (nhóm Đợt D, MAP_STREETS.md). V1 quán-ăn là ước lượng; PH26 (WAVE 9) chỉnh theo
// đặc danh làng hoa Nghi Tàm + cơ sở gốm (BACKLOG: "ceramic wall, flower market");
// CHƯA đối chiếu ảnh thật.
export default {
  name: 'Phố Nghi Tàm',
  aliases: ['Đường Nghi Tàm', 'Ngách 310/43 Đường Nghi Tàm'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [5, 9], floors: [3, 6], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e8e4da', '#f0ead8', '#d8d5cc', '#e0d6c0', '#c8cdd0'],
    weathering: 0.4, balcony: 0.5, shutters: 0.4, ac: 0.5, plants: 0.55,
  },
  shops: {
    kinds: ['cửa hàng hoa', 'cơ sở gốm', 'quán ăn', 'quán cà phê ven hồ'],
    signStyle: 'both',
    names: ['Cửa Hàng Hoa Tươi', 'Cơ Sở Gốm', 'Quán Ven Hồ', 'Quán Cà Phê'],
    awning: 0.4, lanterns: 0.3, open: 0.6,
  },
  street: { wires: 0.5, parkedScooters: 0.5, stools: 0.15, trees: 0.55, vendors: 0.35, lanternsAcross: false },
  landmarks: ['Mặt Hồ Tây một bên', 'Làng hoa truyền thống Nghi Tàm', 'Cơ sở gốm nung đỏ ven phố'],
  notes: 'Làng hoa + gốm ven bắc Hồ Tây: biệt thự + nhà 3-6 tầng màu sáng xen cơ sở gốm, xe hoa/phú contener hoa trên lề (vendors 0.35), thùng hoa + chõ gốm đặt hè là đặc danh (decor hoa_bucket + gom_stack dày), quán ăn ven hồ còn đó nhưng thưa hơn V1; lề 3.5 m, dây điện trung bình, cây xanh 0.55.',
};