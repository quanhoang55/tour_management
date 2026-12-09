-- Link the eight uploaded covers in the public Supabase Storage bucket.
-- The remaining two tours keep a NULL image until covers are uploaded.
UPDATE "TOUR" AS t
SET hinh_anh_url = v.hinh_anh_url
FROM (VALUES
  ('Vịnh Hạ Long – Du thuyền và hang động', 'https://lfkruyyhwpiwizskjdau.supabase.co/storage/v1/object/public/tour_image/tour-01-ha-long.jpg'),
  ('Sa Pa – Bản làng và ruộng bậc thang', 'https://lfkruyyhwpiwizskjdau.supabase.co/storage/v1/object/public/tour_image/tour-02-sa-pa.jpg'),
  ('Hội An – Phố cổ và rừng dừa', 'https://lfkruyyhwpiwizskjdau.supabase.co/storage/v1/object/public/tour_image/tour-03-hoi-an.jpg'),
  ('Đà Nẵng – Bà Nà Hills', 'https://lfkruyyhwpiwizskjdau.supabase.co/storage/v1/object/public/tour_image/tour-04-da-nang.jpg'),
  ('Phú Quốc – Biển đảo phương Nam', 'https://lfkruyyhwpiwizskjdau.supabase.co/storage/v1/object/public/tour_image/tour-05-phu-quoc.jpg'),
  ('Ninh Bình – Tràng An và Tam Cốc', 'https://lfkruyyhwpiwizskjdau.supabase.co/storage/v1/object/public/tour_image/tour-06-ninh-binh.jpg'),
  ('Huế – Di sản cố đô', 'https://lfkruyyhwpiwizskjdau.supabase.co/storage/v1/object/public/tour_image/tour-07-hue.jpg'),
  ('Hà Giang – Cao nguyên đá', 'https://lfkruyyhwpiwizskjdau.supabase.co/storage/v1/object/public/tour_image/tour-08-ha-giang.jpg')
) AS v(ten_tour, hinh_anh_url)
WHERE t.ten_tour = v.ten_tour;
