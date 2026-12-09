-- Ten repeat-safe sample tours and bookable departures. No users/bookings/payments
-- are seeded; account credentials belong to the shared authentication system.
WITH demo(ten_tour, mo_ta, diem_den, vi_do, kinh_do, so_ngay, gia_nguoi_lon, ngay_khoi_hanh) AS (
  VALUES
  ('Vịnh Hạ Long – Du thuyền và hang động','Khám phá vịnh di sản, hang Sửng Sốt và làng chài.','Quảng Ninh',20.9101,107.1839,3,4590000,'2027-01-15'::date),
  ('Sa Pa – Bản làng và ruộng bậc thang','Trekking thung lũng Mường Hoa và trải nghiệm văn hóa bản địa.','Lào Cai',22.3364,103.8438,3,3290000,'2027-01-20'::date),
  ('Hội An – Phố cổ và rừng dừa','Tham quan phố cổ, thả đèn hoa đăng và đi thuyền thúng.','Quảng Nam',15.8801,108.3380,3,2890000,'2027-02-05'::date),
  ('Đà Nẵng – Bà Nà Hills','Cầu Vàng, Bà Nà Hills và bãi biển Mỹ Khê.','Đà Nẵng',16.0544,108.2022,3,3790000,'2027-02-12'::date),
  ('Phú Quốc – Biển đảo phương Nam','Trải nghiệm đảo, lặn ngắm san hô và hoàng hôn biển.','Kiên Giang',10.2899,103.9840,4,5490000,'2027-02-20'::date),
  ('Ninh Bình – Tràng An và Tam Cốc','Du thuyền qua núi đá vôi, thăm cố đô Hoa Lư.','Ninh Bình',20.2506,105.9745,2,2190000,'2027-03-01'::date),
  ('Huế – Di sản cố đô','Đại Nội, lăng tẩm triều Nguyễn và ẩm thực Huế.','Thừa Thiên Huế',16.4637,107.5909,3,3190000,'2027-03-10'::date),
  ('Hà Giang – Cao nguyên đá','Cung đường đèo, cao nguyên đá Đồng Văn và sông Nho Quế.','Hà Giang',22.8233,104.9836,4,4990000,'2027-03-18'::date),
  ('Đà Lạt – Thành phố ngàn hoa','Hồ, thác, vườn hoa và trải nghiệm nông trại cao nguyên.','Lâm Đồng',11.9404,108.4583,3,2990000,'2027-03-25'::date),
  ('Côn Đảo – Thiên nhiên và lịch sử','Khám phá di tích lịch sử và hệ sinh thái biển đảo.','Bà Rịa – Vũng Tàu',8.6942,106.6297,3,5890000,'2027-04-05'::date)
)
INSERT INTO "TOUR" (ten_tour, mo_ta, diem_den, vi_do, kinh_do, so_ngay, gia_nguoi_lon, trang_thai)
SELECT d.ten_tour, d.mo_ta, d.diem_den, d.vi_do, d.kinh_do, d.so_ngay, d.gia_nguoi_lon, 'Đang mở'
FROM demo d WHERE NOT EXISTS (SELECT 1 FROM "TOUR" t WHERE t.ten_tour = d.ten_tour);

WITH demo(ten_tour, ngay_khoi_hanh) AS (
  VALUES
  ('Vịnh Hạ Long – Du thuyền và hang động','2027-01-15'::date),
  ('Sa Pa – Bản làng và ruộng bậc thang','2027-01-20'::date),
  ('Hội An – Phố cổ và rừng dừa','2027-02-05'::date),
  ('Đà Nẵng – Bà Nà Hills','2027-02-12'::date),
  ('Phú Quốc – Biển đảo phương Nam','2027-02-20'::date),
  ('Ninh Bình – Tràng An và Tam Cốc','2027-03-01'::date),
  ('Huế – Di sản cố đô','2027-03-10'::date),
  ('Hà Giang – Cao nguyên đá','2027-03-18'::date),
  ('Đà Lạt – Thành phố ngàn hoa','2027-03-25'::date),
  ('Côn Đảo – Thiên nhiên và lịch sử','2027-04-05'::date)
)
INSERT INTO "LICH_KHOI_HANH" (ma_tour, ngay_khoi_hanh, so_cho_toi_da, so_cho_da_dat, so_khach_toi_thieu, trang_thai)
SELECT t.ma_tour, d.ngay_khoi_hanh, 20, 0, 6, 'Mở bán'
FROM demo d JOIN "TOUR" t ON t.ten_tour = d.ten_tour
WHERE NOT EXISTS (SELECT 1 FROM "LICH_KHOI_HANH" l WHERE l.ma_tour=t.ma_tour AND l.ngay_khoi_hanh=d.ngay_khoi_hanh);
