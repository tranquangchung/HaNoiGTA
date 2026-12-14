// Street profiles of group D (Đợt D — 40 longest streets without a profile yet,
// format: profiles.js). Add one import per street:
//   import hangDao from './hang-dao.js';
//   export default [hangDao];
// Only the Qwen worker owning group D (streets-d) edits this file.
import nguyenChiThanh from './nguyen-chi-thanh.js';
import hoangHoaTham from './hoang-hoa-tham.js';
import auCo from './au-co.js';
import voChiCong from './vo-chi-cong.js';
import laThanh from './la-thanh.js';
import lang from './lang.js';
import langHa from './lang-ha.js';
import xaDan from './xa-dan.js';
import vanhDai1 from './vanh-dai-1.js';
import vanhDai2 from './vanh-dai-2.js';
import cauLongBien from './cau-long-bien.js';
import cauChuongDuong from './cau-chuong-duong.js';
import dePhuongTrach from './de-phuong-trach.js';
import deQuai from './de-quai.js';
import baiGiua from './bai-giua.js';
import longBienXuanQuan from './long-bien-xuan-quan.js';
import ngocThuy from './ngoc-thuy.js';
import hongHa from './hong-ha.js';
import bacCau from './bac-cau.js';
import nguyenKhoai from './nguyen-khoai.js';
import tranKhanhDu from './tran-khanh-du.js';
import nguyenGiaBong from './nguyen-gia-bong.js';
import phuVien from './phu-vien.js';
import nguyenVanCu from './nguyen-van-cu.js';
import nghiTam from './nghi-tam.js';
import quangBa from './quang-ba.js';
import trichSai from './trich-sai.js';
import quangAn from './quang-an.js';
import dangThaiMai from './dang-thai-mai.js';
import nguyenDinhThi from './nguyen-dinh-thi.js';
import nguyenHoangTon from './nguyen-hoang-ton.js';
import bachDang from './bach-dang.js';
import tranQuangKhai from './tran-quang-khai.js';
import lyThuongKiet from './ly-thuong-kiet.js';
import daoTan from './dao-tan.js';
import hoangCau from './hoang-cau.js';
import thaiHa from './thai-ha.js';
import haoNam from './hao-nam.js';
import huynhThucKhang from './huynh-thuc-khang.js';
import nguyenHong from './nguyen-hong.js';
// Q21 (2026-12-11) quality pass Nghi Tàm - Yên Phụ: 3 profile mới khu Tây Hồ.
// (File này do streets-d làm chủ — hunk thêm dòng, không đổi thứ tự cũ.)
// Xuân Diệu KHÔNG vào đây: way dữ liệu bbox z[-4384,-3546] ngoài khu (>400 m
// tây-nam Nghi Tàm); profile wave-E của nó giữ nguyên (khu khác, việc sau).
import anDuong from './an-duong.js';
import yenHoa from './yen-hoa.js';
import vuMien from './vu-mien.js';
import ngach37865ThuyKhue from './ngach-378-65-thuy-khue.js';
import ngo140PhoNghiaDung from './ngo-140-pho-nghia-dung.js'; // LD54
import ngo245DuongLacLongQuan from './ngo-245-duong-lac-long-quan.js'; // LE11
// LD47 (2026-12-12): thêm cuối — Ngõ 12 Phố Nguyễn Phúc Lai (nhánh cls 5 từ Phố
// Nguyễn Phúc Lai; thiếu key → default, scout chấm trống trải).
import ngo12PhoNguyenPhucLai from './12-pho-nguyen-phuc-lai.js';

export default [nguyenChiThanh, hoangHoaTham, auCo, voChiCong, laThanh, lang, langHa, xaDan,
  vanhDai1, vanhDai2, cauLongBien, cauChuongDuong, dePhuongTrach, deQuai, baiGiua, longBienXuanQuan,
  ngocThuy, hongHa, bacCau, nguyenKhoai, tranKhanhDu, nguyenGiaBong, phuVien, nguyenVanCu,
  nghiTam, quangBa, trichSai, quangAn, dangThaiMai, nguyenDinhThi, nguyenHoangTon, bachDang,
  tranQuangKhai, lyThuongKiet, daoTan, hoangCau, thaiHa, haoNam, huynhThucKhang, nguyenHong,
  // Q21 (2026-12-11): thêm cuối mảng — khu Tây Hồ Nghi Tàm - Yên Phụ.
  // KQ17 (2026-12-12): thêm cuối mảng — ngõ 378/65 Đường Thuỵ Khuê (nhánh
  // cls 5 width 4; trước đây không có key → default roadWidth 7, trees 0.2).
  anDuong, yenHoa, vuMien, ngach37865ThuyKhue,
  // LD54 (2026-12-12): thêm cuối mảng — Ngõ 140 Phố Nghĩa Dũng.
  // LE11 (2026-12-12): thêm cuối mảng — Ngõ 245 Đường Lạc Long Quân.
  // LD47 (2026-12-12): thêm cuối mảng — Ngõ 12 Phố Nguyễn Phúc Lai (w4).
  ngo140PhoNghiaDung, ngo245DuongLacLongQuan, ngo12PhoNguyenPhucLai];