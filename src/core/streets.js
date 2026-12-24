// streets.js — street names of the handcrafted city: road signs, map labels, police radio.
// The names follow the story: Cô Hạnh on Hàng Bồ, the market on Đồng Xuân, the beer corner on Tạ Hiện, the guard post on Hàng Da.
import { LAYOUT } from './00_const.js';

export const OQ_X0 = 320, OQ_Z0 = -60, OQ_STEP = 62;   // the Old Quarter lattice (world/20_city.js)
export const OQ_ROWS = ['Hàng Bông', 'Hàng Gai', 'Hàng Bạc', 'Hàng Đào', 'Hàng Quạt',
  'Hàng Đường', 'Hàng Mã', 'Hàng Chiếu', 'Hàng Đậu', 'Phùng Hưng'];       // z = -60 - 62 j
export const OQ_COLS = ['Hàng Bè', 'Đồng Xuân', 'Hàng Thiếc', 'Hàng Bồ', 'Tạ Hiện',
  'Lương Văn Can', 'Hàng Da', 'Hàng Buồm', 'Mã Mây', 'Đào Duy Từ'];           // x = 320 + 62 i
const ascii = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
export function streetAt(x, z) {
  const LB = LAYOUT.longBien;
  let n;
  if (x > LB.x0 && x < LB.x1 && Math.abs(z - LB.z) < 14) n = 'cầu Long Biên';
  else if (x > 1320) n = 'Gia Lâm';
  else if (x > 1010 && x < 1300) n = 'sông Hồng';
  else if (Math.abs(x - 1000) < 12 && z > -160 && z < 760) n = 'Trần Nhật Duật';
  else if (Math.abs(x - 878) < 10 && z > -60 && z < 460) n = 'Trần Quang Khải';
  else if (x > 300 && x < 892 && z > -630 && z < -50) {
    const j = Math.round((OQ_Z0 - z) / OQ_STEP), i = Math.round((x - OQ_X0) / OQ_STEP);
    const dz = Math.abs(z - (OQ_Z0 - OQ_STEP * j)), dx = Math.abs(x - (OQ_X0 + OQ_STEP * i));
    n = dz <= dx ? OQ_ROWS[Math.max(0, Math.min(9, j))] : OQ_COLS[Math.max(0, Math.min(9, i))];
  } else {
    const r = Math.hypot(x / 272, z / 232);
    if (r > 0.8 && r < 1.3) {
      const a = Math.atan2(z / 232, x / 272);                 // 0 = east, -pi/2 = north
      n = Math.abs(a + Math.PI / 2) < Math.PI / 4 ? 'Cầu Gỗ' : Math.abs(a) <= Math.PI / 4 ? 'Đinh Tiên Hoàng'
        : Math.abs(a - Math.PI / 2) < Math.PI / 4 ? 'Hàng Khay' : 'Lê Thái Tổ';
    } else if (z > 232 && z < 560 && Math.abs(x) < 420) n = 'Hàng Bài';
    else if (Math.hypot((x + 560) / 430, (z + 620) / 360) < 1.3) n = x > -560 ? 'Thanh Niên' : 'Lạc Long Quân';
    else if (x < -400 && z > -90 && z < 330) n = 'Hùng Vương';
    else if (x > 380 && x < 1000 && z > 410 && z < 990) n = 'Trần Duy Hưng';
    else if (Math.abs(z - 760) < 20) n = 'Đại Cồ Việt';
    else n = x < 0 ? 'Nguyễn Thái Học' : 'Lý Thường Kiệt';
  }
  return [n, ascii(n)];
}
