// Phố Cửa Bắc — rìa bắc phố cổ, cắt Phố Phạm Hồng Thái (nhóm C2, MAP_STREETS.md).
// V1: ước lượng theo đặc trưng rìa phố cổ - dân cư cũ; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Cửa Bắc',
  aliases: ['Đường Cửa Bắc'],
  refs: [],
  roadWidth: 12,
  sidewalk: 3.5,
  oneway: false,
  house: {
    width: [4.5, 9], floors: [4, 6], depthy: 'deep', roof: ['tile', 'flat'],
    palette: ['#e0d6c0', '#d9b25a', '#d8d5cc', '#c2a88f', '#b8c0b4'],
    weathering: 0.6, balcony: 0.5, shutters: 0.65, ac: 0.45, plants: 0.5,
  },
  shops: {
    kinds: ['cửa hàng', 'quán ăn', 'phòng khám', 'văn phòng'],
    signStyle: 'both',
    names: ['Quán Phở', 'Tạp Hóa', 'Phòng Khám', 'Văn phòng'],
    awning: 0.5, lanterns: 0.25, open: 0.5,
  },
  street: { wires: 0.75, parkedScooters: 0.65, stools: 0.2, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Giao Phố Phạm Hồng Thái ở đoạn giữa', 'Gần Phố Châu Long', 'Rìa bắc phố cổ'],
  notes: 'Rìa phố cổ: nhà ống cũ 4-6 tầng màu kem/vàng nhạt xen block, lộ 12 m lề 3.5 m, shop dày + biển treo, dây điện chằng chịt. Round 1 (-977,-1730 hdg 2.93): lộ xám hẹp tận chân trời, biển tên phố xanh "…CỬA BẮC" góc dưới trái, bên phải tổ hợp slab 6-7 tầng pastel + canopy mái bằng nâu nhô chéo artifact + mảng trắng không texture biển tím "QUAN AO", bên trái dãy slab 4-6 tầng pastel, xa dãy slab thấp 4-5 tầng trải chân trời, hai bên parcel nâu + tam giác trắng artifact mép lộ, dải lộ ngang trung cảnh, hộp xám bay trên trời; air: nút giao lộ xám xuyên parcel nâu, slab 4-7 tầng pastel mái ngói rải rác (cụm L trái + slab đơn giữa + cụm xa), hai tam giác trắng lớn artifact, dải trắng mép lộ. Nâng floors tối thiểu lên 4 (dãy render 3-6 tầng: thấy 4-6 tầng, không thấy nhà 3 tầng), giữ trần 6 + roadWidth 12. Round 2 (-977,-1731 hdg -0.21, cùng điểm vòng 1 nhìn ngược): bên phải dãy shop 4-5 tầng pastel biển "BANH MI"/"BIA HƠI" + mui che + biển dọc + cột điện dây điện sát mép lộ, bên trái và xa dãy slab thấp 4-5 tầng pastel trải chân trời, parcel nâu + dải lộ giao ngang tiền cảnh trái, tam giác trắng artifact mép lộ, hộp xám bay trên trời; air trùng vòng 1 (cùng điểm). Giữ nguyên số liệu.',
};