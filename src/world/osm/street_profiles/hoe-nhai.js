// Phố Hoè Nhai — rìa bắc-tây phố cổ (tên OSM có dấu huyền: 'Hoè Nhai'; MAP_STREETS ghi 'Hòe Nhai').
// V1: ước lượng theo đặc trưng rìa phố cổ - dân cư cũ; CHƯA đối chiếu ảnh thật
// (commons/google bị chặn trên box này, bing cn không trả ảnh đường phố) — chờ ảnh thật chỉnh số liệu.
export default {
  name: 'Phố Hoè Nhai',
  aliases: ['Hòe Nhai', 'Đường Hoè Nhai'],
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
    kinds: ['cửa hàng', 'quán ăn', 'phòng khám', 'tiệm vàng'],
    signStyle: 'both',
    names: ['Quán Phở', 'Tạp Hóa', 'Phòng Khám', 'Tiệm Vàng'],
    awning: 0.5, lanterns: 0.25, open: 0.5,
  },
  street: { wires: 0.75, parkedScooters: 0.65, stools: 0.2, vendors: 0.25, lanternsAcross: false },
  landmarks: ['Giao Phố Nguyễn Trường Tộ - Phố Hàng Than ở đoạn giữa', 'Rìa bắc-tây phố cổ'],
  notes: 'Rìa phố cổ: nhà ống cũ 4-6 tầng màu kem/vàng nhạt xen block, lộ 12 m lề 3.5 m, shop dày + biển treo, dây điện chằng chịt. Round 1 (-590,-1414 hdg -0.80): lộ xám hẹp tận chân trời, tam giác trắng artifact hai mép lộ, hai bên dãy slab 5-6 tầng pastel vàng/xanh/hồng/xanh bạc bám sát lộ + slab đơn 6 tầng trái tiền cảnh, dây điện ngang + cột điện to tiền cảnh phải, parcel nâu mép lộ, hộp xám bay trên trời; nhãn minimap "Phố Hoè Nhai" giữa lưới phố cổ + trục vàng; air: lưới lộ xám giao parcel nâu superblock, slab 5-7 tầng pastel dày ở mép trên, mảng trắng góc dưới trái + mảng xanh góc trên phải + tháp trụ nâu trên xa = landmark/artifact. Nâng floors tối thiểu 3→4 (dãy dày 5-6 tầng, không thấy nhà 3 tầng), giữ roadWidth 12. Round 2 (-590,-1414 hdg 2.34, cùng điểm vòng 1 nhìn ngược): giữa-phải xa dãy slab dày 5-6 tầng pastel trải chân trời + biển shop đỏ/xanh chân slab trung tâm, trái slab trắng-kem không texture dải cửa xanh + canopy nâu (landmark/artifact) + slab xanh bạc mép trái, cột điện to + dây điện tiền cảnh trái, xe máy đậu ven lề trái, tam giác trắng artifact hai mép lộ, dải lộ giao ngang trung cảnh; air trùng vòng 1 (cùng điểm). Giữ nguyên số liệu.',
};