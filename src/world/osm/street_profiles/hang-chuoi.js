// Phố Hàng Chuối — trục dân cư phía nam-đông thành phố (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng khu dân cư mới-ngoại thành; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Hàng Chuối',
  aliases: ['Đường Hàng Chuối'],
  refs: [],
  roadWidth: 16,
  sidewalk: 4,
  oneway: false,
  house: {
    width: [5, 10], floors: [3, 7], depthy: 'medium', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d8d5cc', '#c8cdd0', '#c2a88f', '#b8c0b4'],
    weathering: 0.5, balcony: 0.5, shutters: 0.5, ac: 0.5, plants: 0.45,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'tiệm tạp hóa', 'văn phòng'],
    signStyle: 'both',
    names: ['Tạp Hóa', 'Quán ăn', 'Cửa hàng', 'Văn phòng'],
    awning: 0.4, lanterns: 0.15, open: 0.5,
  },
  street: { wires: 0.6, parkedScooters: 0.6, stools: 0.15, vendors: 0.2, lanternsAcross: false },
  landmarks: ['Gần Phố Nguyễn Trung Ngạn ở đoạn giữa', 'Gần Phố Tăng Bạt Hổ về phía tây-nam'],
  notes: 'Dân cư ngoại thành mới: nhà ống 3-7 tầng xen block căn hộ, lộ 16 m lề 4 m, shop nhỏ + tạp hóa, dây điện khá dày. Round 1 (565,1455 hdg -2.76): lộ xám hẹp; hai bên trục là tháp căn hộ cao tầng trắng 8-12 tầng dải cửa sổ ngang (biển engine "ATLANTA RESIDENCES") = landmark khu dân cư mới, cao hơn dải nhà profile; trung cảnh dãy slab 4-6 tầng pastel mái ngói + cửa chớp; parcel nâu giữa lộ và tháp; cột điện dây điện; air: cụm slab mái ngói 5-7 tầng + slab beige 8-10 tầng bên phải + parcel nâu, lưới lộ xám. Giữ roadWidth 16 floors 3-7 cho dải nhà ở (tháp cao tầng là landmark khu vực, không nâng floors toàn trục). Round 2 (564,1454 hdg 0.38, cùng điểm vòng 1 nhìn ngược): bên trái dãy slab 4-6 tầng pastel vàng/hồng/kem cửa chớp xanh bám sát mép lộ, giữa tầm nhìn mặt sau tháp trắng cao tầng 8-12 tầng với slab mái bằng rộng hơn thân (landmark khu vực), mép phải slab hồng 5-6 tầng + parcel nâu rộng bên phải, lộ xám hẹp có xe máy đậu, cột điện + dây điện giữa tầm nhìn; air trùng vòng 1 (cùng điểm). Giữ nguyên số liệu.',
};