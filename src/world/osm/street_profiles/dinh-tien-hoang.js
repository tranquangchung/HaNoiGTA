// Phố Đinh Tiên Hoàng — vòng bờ bắc + bờ đông hồ Gươm (nối góc Tràng Tiền /
// Nhà Thờ Lớn xuống Hàng Khay). Ảnh thật: KHÔNG tải được từ máy này —
// upload/commons/en.wikipedia bị chặn outgoing, cn.bing image chỉ trả teaser
// JS-rendered (đã thử 2026-12-10); hồ sơ dựng theo đặc trưng khu Pháp đã ghi
// (REF_NOTES_phoco.md §1-2 của Qwen 1.1) + các ref hồ hồ Gươm đã xem
// (hoguom_*.jpg). Vòng ảnh game: xem generations/REF_NOTES_streetB.md.
export default {
  name: 'Phố Đinh Tiên Hoàng',
  refs: [],
  district: 'french',
  roadWidth: 11, sidewalk: 3.5,
  oneway: false,
  house: {
    width: [5, 8], floors: [2, 4],
    // villa Pháp cũ phong trần: kem / ochre nhạt / xám xanh, ít nhà mới sơn
    palette: ['#f2e8d0', '#e6d3a8', '#d9c9a3', '#c9cfc0'],
    // round 2: ban công + cây chậu tăng, AC giảm — mặt tiền vòng 1 đọc quá phẳng
    weathering: 0.55, balcony: 0.6, shutters: 0.7, ac: 0.2, plants: 0.45,
  },
  shops: {
    // mặt hồ chủ yếu khách sạn / văn phòng / quán, ít hàng dãy kiểu phố cổ
    kinds: ['khách sạn', 'văn phòng', 'cà phê'],
    signStyle: 'board-over-door',
    names: ['Khách sạn Sông Hồng', 'Tiệm Ảnh Hồ Gươm', 'Quán Chè Thanh'],
    awning: 0.25, lanterns: 0.05, open: 0.4,
  },
  street: {
    wires: 0.35, parkedScooters: 0.35, stools: 0.08,
    trees: 0.85, vendors: 0.08, lanternsAcross: false,
  },
  landmarks: ['cầu Thê Húc + cổng Ngọc Sơn ở đầu phố phía hồ', 'Nhà thờ Lớn gần giao Tràng Tiền'],
  notes: 'Bờ hồ: lề rộng, hàng cây to xen villa 2-4 tầng, biển hiệu ngang kiểu Pháp, '
    + 'ít dây điện chằng chằng như phố cổ; mật độ shop thấp hơn hẳn nhóm A.',
};