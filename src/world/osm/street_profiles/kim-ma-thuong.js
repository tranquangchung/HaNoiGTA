// Phố Kim Mã Thượng — nhánh dân cư phía tây Phố Kim Mã (Q09, khu Kim Mã - Giảng Võ).
// Số liệu ước lượng theo cls OSM + đặc trưng khu outer; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này) — chờ vòng ảnh chỉnh số liệu.
export default {
  name: 'Phố Kim Mã Thượng',
  aliases: ['Đường Kim Mã Thượng'],
  refs: [],
  roadWidth: 9,
  sidewalk: 2.5,
  oneway: false,
  house: {
    width: [4.5, 8], floors: [3, 6], depthy: 'medium', roof: ['flat', 'tile'],
    palette: ['#dfe3e6', '#e8e6df', '#c9d2d8', '#b8c4cc', '#d0ccc2'],
    weathering: 0.45, balcony: 0.35, shutters: 0.25, ac: 0.5, plants: 0.4,
  },
  shops: {
    kinds: ['tạp hoá', 'sửa xe máy', 'quán ăn', 'phở'],
    signStyle: 'board-over-door',
    names: ['Tạp hoá', 'Sửa xe máy', 'Quán ăn', 'Phở'],
    awning: 0.45, lanterns: 0.15, open: 0.55,
  },
  street: { wires: 0.75, parkedScooters: 0.6, stools: 0.2, trees: 0.3, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Đầu phía đông nối Phố Kim Mã'],
  notes: 'OSM: cls 4, 432 m hướng đông-tây, x[-4358,-3952] z[-814,-760], nối vào Kim Mã ở đầu đông. Dân cư mặt đường kinh doanh nhỏ: decor 208 item với 90 sign (dày biển nhất khu này) + 22 scooter. Lộ 9 m lề 2.5 m theo mặc định khu outer; nhà ống 3-6 tầng xen block thấp, dây điện khá dày, cây xanh thưa 0.3.',
};