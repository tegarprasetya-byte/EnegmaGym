-- =========================================================================
-- ENEGMAGYM - DATA DUMMY KHUSUS PENGEMBANGAN (SEED)
-- Jangan dijalankan di database produksi!
-- =========================================================================

-- Contoh perangkat kiosk terotorisasi (Token mentah contoh: 'ENEGMA-KIOSK-DEMO-01')
-- HASH SHA-256 dibuat via digest() pgcrypto
INSERT INTO public.kiosk_devices (device_name, device_token_hash, location_label, is_active)
VALUES (
  'Tablet Resepsionis Utama',
  encode(digest('ENEGMA-KIOSK-DEMO-01', 'sha256'), 'hex'),
  'Meja Kasir Depan',
  TRUE
) ON CONFLICT (device_token_hash) DO NOTHING;

-- Member contoh (mencakup seluruh 7 skenario absensi)
WITH ins AS (
  INSERT INTO public.members (member_code, legacy_card_id, full_name, whatsapp, gender, address, join_date, is_deactivated, admin_notes)
  VALUES
    ('102845', 'OLD-001', 'Tegar Prasetya', '6281271001122', 'Laki-laki', 'Metro Pusat, Lampung', public.wib_today() - 72, FALSE, 'Member rutin sore'),
    ('483920', 'OLD-002', 'Rizky Pratama', '6281271002233', 'Laki-laki', 'Pekalongan, Lampung Timur', public.wib_today() - 57, FALSE, 'Sering ikut kelas kekuatan'),
    ('729103', 'OLD-003', 'Nadia Kusuma', '6281271003344', 'Perempuan', 'Metro Timur, Lampung', public.wib_today() - 30, FALSE, 'Hari terakhir hari ini'),
    ('019284', NULL, 'Dimas Saputra', '6281271004455', 'Laki-laki', 'Bandar Lampung', public.wib_today() - 95, FALSE, 'Membership kedaluwarsa 5 hari lalu'),
    ('334512', NULL, 'Ayu Lestari', '6281271005566', 'Perempuan', 'Metro Utara, Lampung', public.wib_today() - 40, TRUE, 'Cuti pemulihan cedera bahu'),
    ('556781', NULL, 'Bima Nugroho', '6281271006677', 'Laki-laki', 'Batanghari, Lampung Timur', public.wib_today() - 12, FALSE, 'Member baru bulan ini')
  ON CONFLICT (member_code) DO NOTHING
  RETURNING id, member_code
)
INSERT INTO public.memberships (member_id, plan_name_snapshot, price_snapshot, duration_days_snapshot, start_date, end_date, is_renewal, status)
SELECT
  id,
  'Membership Bulanan (30 Hari)',
  100000,
  30,
  CASE member_code
    WHEN '102845' THEN public.wib_today() - 11
    WHEN '483920' THEN public.wib_today() - 27
    WHEN '729103' THEN public.wib_today() - 29
    WHEN '019284' THEN public.wib_today() - 35
    WHEN '334512' THEN public.wib_today() - 10
    ELSE public.wib_today() - 12
  END,
  CASE member_code
    WHEN '102845' THEN public.wib_today() + 18 -- tersisa 18 hari (Aktif)
    WHEN '483920' THEN public.wib_today() + 2  -- hampir habis (2 hari)
    WHEN '729103' THEN public.wib_today()      -- hari terakhir
    WHEN '019284' THEN public.wib_today() - 6  -- kedaluwarsa
    WHEN '334512' THEN public.wib_today() + 19 -- dinonaktifkan admin
    ELSE public.wib_today() + 17
  END,
  FALSE,
  'active'
FROM ins;

-- Contoh transaksi awal
INSERT INTO public.transactions (invoice_no, category, customer_name, description, amount, payment_method, payment_status, paid_at)
VALUES
  ('EG-SEED-001', 'new_member', 'Tegar Prasetya', 'Pendaftaran Membership Bulanan', 100000, 'qris', 'succeeded', NOW() - INTERVAL '11 days'),
  ('EG-SEED-002', 'renewal', 'Rizky Pratama', 'Perpanjangan Membership Bulanan', 100000, 'cash', 'succeeded', NOW() - INTERVAL '27 days'),
  ('EG-SEED-003', 'daily_ticket', 'Fajar Hidayat', 'Tiket Harian Gym', 15000, 'cash', 'succeeded', NOW() - INTERVAL '2 hours'),
  ('EG-SEED-004', 'beverage', 'Bima Nugroho', 'Pembelian Air Mineral & Whey Sachet', 35000, 'qris', 'succeeded', NOW() - INTERVAL '1 day')
ON CONFLICT (invoice_no) DO NOTHING;

-- Contoh pengeluaran awal
INSERT INTO public.expenses (category_id, title, amount, expense_date, payment_method, description)
SELECT id, 'Tagihan Listrik Bulanan', 450000, public.wib_today() - 5, 'transfer', 'Pembayaran PLN token gym'
FROM public.expense_categories WHERE code = 'listrik';

INSERT INTO public.expenses (category_id, title, amount, expense_date, payment_method, description)
SELECT id, 'Pelumas Treadmill & Servis Kabel', 300000, public.wib_today() - 2, 'cash', 'Perawatan berkala alat beban'
FROM public.expense_categories WHERE code = 'perawatan_alat';
