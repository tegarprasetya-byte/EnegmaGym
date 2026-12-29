-- =========================================================================
-- ENEGMAGYM - MIGRASI SKEMA DATABASE SUPABASE POSTGRESQL
-- Zona Waktu Operasional : Asia/Jakarta (WIB)
-- Versi                  : 1.0.0
-- Tanggal                : Desember 2026
-- =========================================================================
-- Jalankan seluruh script ini melalui Supabase SQL Editor.
-- Menggunakan pgcrypto untuk UUID & hashing token perangkat kiosk.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =========================================================================
-- FUNGSI UTILITAS WAKTU WIB & TIMESTAMP
-- =========================================================================
CREATE OR REPLACE FUNCTION public.wib_today()
RETURNS DATE
LANGUAGE sql
STABLE
AS $$
  SELECT (NOW() AT TIME ZONE 'Asia/Jakarta')::date;
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Generator ID Member 6 digit unik (termasuk kemungkinan angka 0 di depan, mis: '014820')
CREATE OR REPLACE FUNCTION public.generate_member_code()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  candidate TEXT;
  attempts INT := 0;
BEGIN
  LOOP
    candidate := LPAD((floor(random() * 1000000))::int::text, 6, '0');
    IF NOT EXISTS (SELECT 1 FROM public.members WHERE member_code = candidate) THEN
      RETURN candidate;
    END IF;
    attempts := attempts + 1;
    IF attempts > 1000 THEN
      RAISE EXCEPTION 'Gagal menghasilkan ID member 6 digit unik setelah 1000 percobaan';
    END IF;
  END LOOP;
END;
$$;

-- =========================================================================
-- 1. TABEL PROFILES (Role: admin | member)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper role check (SECURITY DEFINER agar tidak terjadi rekursi RLS)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_active = TRUE
  );
$$;

-- =========================================================================
-- 2. TABEL GYM_SETTINGS (Pengaturan Sistem Singleton)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.gym_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  gym_name TEXT NOT NULL DEFAULT 'EnegmaGym',
  logo_url TEXT,
  address TEXT NOT NULL DEFAULT 'Jl. Jenderal Sudirman No. 45, Lampung',
  whatsapp_number TEXT NOT NULL DEFAULT '6281234567890',
  operating_hours TEXT NOT NULL DEFAULT '06.00 - 22.00 WIB (Setiap Hari)',
  monthly_price NUMERIC(14,2) NOT NULL DEFAULT 100000 CHECK (monthly_price >= 0),
  daily_ticket_price NUMERIC(14,2) NOT NULL DEFAULT 15000 CHECK (daily_ticket_price >= 0),
  duration_mode TEXT NOT NULL DEFAULT 'fixed_days' CHECK (duration_mode IN ('fixed_days', 'calendar_month')),
  monthly_duration_days INT NOT NULL DEFAULT 30 CHECK (monthly_duration_days BETWEEN 1 AND 366),
  expiry_reminder_days INT[] NOT NULL DEFAULT ARRAY[7, 3, 1],
  wa_template_reminder TEXT NOT NULL DEFAULT 'Halo {{nama}}, kami ingin mengingatkan bahwa membership kamu di {{gym}} akan berakhir pada {{tanggal_berakhir}}. Silakan lakukan perpanjangan melalui resepsionis gym. Terima kasih.',
  wa_template_expired TEXT NOT NULL DEFAULT 'Halo {{nama}}, membership kamu di {{gym}} telah berakhir pada {{tanggal_berakhir}}. Yuk perpanjang kembali paket bulanan ({{harga_bulanan}}) atau gunakan tiket harian ({{harga_harian}}).',
  kiosk_sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  kiosk_result_duration_sec INT NOT NULL DEFAULT 4 CHECK (kiosk_result_duration_sec BETWEEN 2 AND 15),
  default_theme TEXT NOT NULL DEFAULT 'dark' CHECK (default_theme IN ('dark', 'light')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_gym_settings_updated_at
  BEFORE UPDATE ON public.gym_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.gym_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- =========================================================================
-- 3. TABEL MEMBERSHIP_PLANS
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.membership_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  duration_mode TEXT NOT NULL DEFAULT 'fixed_days' CHECK (duration_mode IN ('fixed_days', 'calendar_month')),
  duration_days INT NOT NULL DEFAULT 30 CHECK (duration_days > 0),
  price NUMERIC(14,2) NOT NULL CHECK (price >= 0),
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_membership_plans_updated_at
  BEFORE UPDATE ON public.membership_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.membership_plans (code, name, duration_mode, duration_days, price, description)
VALUES
  ('monthly_30d', 'Membership Bulanan (30 Hari)', 'fixed_days', 30, 100000, 'Akses penuh fasilitas gym selama 30 hari berturut-turut'),
  ('daily_pass', 'Tiket Harian', 'fixed_days', 1, 15000, 'Akses 1 kali kunjungan harian tanpa membership')
ON CONFLICT (code) DO NOTHING;

-- =========================================================================
-- 4. TABEL MEMBERS
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_code CHAR(6) UNIQUE NOT NULL DEFAULT public.generate_member_code() CHECK (member_code ~ '^[0-9]{6}$'),
  legacy_card_id TEXT UNIQUE,
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  gender TEXT CHECK (gender IN ('Laki-laki', 'Perempuan')),
  birth_date DATE,
  address TEXT,
  photo_url TEXT,
  join_date DATE NOT NULL DEFAULT public.wib_today(),
  portal_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  portal_status TEXT NOT NULL DEFAULT 'none' CHECK (portal_status IN ('none', 'pending', 'approved', 'rejected')),
  is_deactivated BOOLEAN NOT NULL DEFAULT FALSE,
  deactivation_reason TEXT,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_members_code ON public.members(member_code);
CREATE INDEX IF NOT EXISTS idx_members_name ON public.members(LOWER(full_name));
CREATE INDEX IF NOT EXISTS idx_members_archived ON public.members(is_archived, is_deactivated);

CREATE TRIGGER trg_members_updated_at
  BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================================================
-- 5. TABEL MEMBERSHIPS (Riwayat Periode Aktif & Perpanjangan)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE RESTRICT,
  plan_id UUID REFERENCES public.membership_plans(id) ON DELETE SET NULL,
  plan_name_snapshot TEXT NOT NULL,
  price_snapshot NUMERIC(14,2) NOT NULL CHECK (price_snapshot >= 0),
  duration_days_snapshot INT NOT NULL CHECK (duration_days_snapshot > 0),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_renewal BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'cancelled')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_membership_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_memberships_member_end ON public.memberships(member_id, end_date DESC);

CREATE TRIGGER trg_memberships_updated_at
  BEFORE UPDATE ON public.memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================================================
-- 6. TABEL DAILY_VISITORS (Pengunjung Harian)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.daily_visitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  whatsapp TEXT,
  member_id UUID REFERENCES public.members(id) ON DELETE SET NULL, -- jika member kedaluwarsa beli tiket harian
  visit_date DATE NOT NULL DEFAULT public.wib_today(),
  visit_time TIME NOT NULL DEFAULT ((NOW() AT TIME ZONE 'Asia/Jakarta')::time),
  ticket_price NUMERIC(14,2) NOT NULL CHECK (ticket_price >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer', 'qris', 'other')),
  payment_status TEXT NOT NULL DEFAULT 'succeeded' CHECK (payment_status IN ('pending', 'succeeded', 'cancelled', 'refunded')),
  converted_to_member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_daily_visitors_date ON public.daily_visitors(visit_date DESC);

CREATE TRIGGER trg_daily_visitors_updated_at
  BEFORE UPDATE ON public.daily_visitors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================================================
-- 7. TABEL KIOSK_DEVICES (Otorisasi Perangkat Absensi)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.kiosk_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_name TEXT NOT NULL,
  device_token_hash TEXT UNIQUE NOT NULL, -- simpan SHA-256 hex, bukan token mentah
  location_label TEXT DEFAULT 'Meja Resepsionis',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ,
  authorized_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_kiosk_devices_updated_at
  BEFORE UPDATE ON public.kiosk_devices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Rate limiting percobaan input ID di Kiosk
CREATE TABLE IF NOT EXISTS public.kiosk_rate_limits (
  id BIGSERIAL PRIMARY KEY,
  device_id UUID REFERENCES public.kiosk_devices(id) ON DELETE CASCADE,
  attempted_code TEXT,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_kiosk_rl_time ON public.kiosk_rate_limits(device_id, attempted_at DESC);

-- =========================================================================
-- 8. TABEL ATTENDANCE (Absensi Member Bulanan & Pengunjung Harian)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.members(id) ON DELETE RESTRICT,
  daily_visitor_id UUID REFERENCES public.daily_visitors(id) ON DELETE SET NULL,
  visitor_name_snapshot TEXT NOT NULL,
  member_code_snapshot TEXT,
  visit_date DATE NOT NULL DEFAULT public.wib_today(),
  check_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  visit_type TEXT NOT NULL DEFAULT 'monthly_member',
  record_method TEXT NOT NULL CHECK (record_method IN ('kiosk', 'manual_admin', 'daily_ticket')),
  status TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'corrected', 'cancelled')),
  kiosk_device_id UUID REFERENCES public.kiosk_devices(id) ON DELETE SET NULL,
  cancel_reason TEXT,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_visit_type CHECK (visit_type IN ('monthly_member', 'daily_visitor'))
);


-- Pencegahan absensi ganda member pada hari WIB yang sama (untuk status aktif valid/corrected)
CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_member_per_day
  ON public.attendance(member_id, visit_date)
  WHERE member_id IS NOT NULL AND visit_type = 'monthly_member' AND status IN ('valid', 'corrected');

CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance(visit_date DESC, check_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_member ON public.attendance(member_id, visit_date DESC);

CREATE TRIGGER trg_attendance_updated_at
  BEFORE UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================================================
-- 9. TABEL TRANSACTIONS (Pemasukan & Pembayaran)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no TEXT UNIQUE NOT NULL,
  idempotency_key TEXT UNIQUE,
  category TEXT NOT NULL CHECK (category IN (
    'new_member', 'renewal', 'daily_ticket', 'beverage', 'supplement', 'other_income'
  )),
  member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  membership_id UUID REFERENCES public.memberships(id) ON DELETE SET NULL,
  daily_visitor_id UUID REFERENCES public.daily_visitors(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer', 'qris', 'other')),
  payment_status TEXT NOT NULL DEFAULT 'succeeded' CHECK (payment_status IN ('pending', 'succeeded', 'cancelled', 'refunded')),
  paid_at TIMESTAMPTZ DEFAULT NOW(),
  refunded_at TIMESTAMPTZ,
  refund_reason TEXT,
  receipt_url TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_paid_at ON public.transactions(paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON public.transactions(payment_status, category);

CREATE TRIGGER trg_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================================================
-- 10. TABEL EXPENSE_CATEGORIES & EXPENSES (Pengeluaran)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_expense_categories_updated_at
  BEFORE UPDATE ON public.expense_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.expense_categories (code, name) VALUES
  ('listrik', 'Listrik'),
  ('air', 'Air'),
  ('internet', 'Internet'),
  ('gaji', 'Gaji Karyawan'),
  ('perawatan_alat', 'Perawatan Alat Gym'),
  ('pembelian_alat', 'Pembelian Alat Gym'),
  ('sewa', 'Sewa Tempat'),
  ('kebersihan', 'Kebersihan'),
  ('lainnya', 'Pengeluaran Lainnya')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.expense_categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  expense_date DATE NOT NULL DEFAULT public.wib_today(),
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'transfer', 'qris', 'other')),
  description TEXT,
  receipt_url TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date DESC);

CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================================================
-- 11. TABEL NOTIFICATIONS & NOTIFICATION_PREFERENCES
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('admin', 'member')),
  member_id UUID REFERENCES public.members(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN (
    'member_new', 'expiring_7d', 'expiring_3d', 'expiring_1d', 'expiring_today',
    'expired', 'payment_success', 'payment_pending', 'renewal_success', 'daily_summary', 'system'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_role_read ON public.notifications(recipient_role, is_read, created_at DESC);

CREATE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  web_push_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  push_subscription JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_notif_prefs_updated_at
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =========================================================================
-- 12. TABEL AUDIT_LOGS (Jejak Koreksi & Aktivitas Admin)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  admin_name TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  reason TEXT,
  before_data JSONB,
  after_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- =========================================================================
-- VIEW SERVER-SIDE STATUS MEMBER (SELALU DIHITUNG DARI TANGGAL WIB SERVER)
-- =========================================================================
CREATE OR REPLACE VIEW public.v_members_with_status AS
WITH latest_ms AS (
  SELECT DISTINCT ON (m.member_id)
    m.member_id,
    m.id AS membership_id,
    m.plan_name_snapshot,
    m.start_date,
    m.end_date,
    m.price_snapshot
  FROM public.memberships m
  WHERE m.status = 'active'
  ORDER BY m.member_id, m.end_date DESC, m.created_at DESC
),
att_stats AS (
  SELECT
    member_id,
    COUNT(*) FILTER (WHERE status IN ('valid', 'corrected')) AS total_visits,
    MAX(check_in_at) FILTER (WHERE status IN ('valid', 'corrected')) AS last_visit_at
  FROM public.attendance
  WHERE member_id IS NOT NULL
  GROUP BY member_id
)
SELECT
  mb.*,
  lm.membership_id AS active_membership_id,
  lm.plan_name_snapshot AS current_plan_name,
  lm.start_date AS membership_start_date,
  lm.end_date AS membership_end_date,
  COALESCE(st.total_visits, 0) AS total_visits,
  st.last_visit_at,
  CASE
    WHEN lm.end_date IS NULL THEN NULL
    ELSE (lm.end_date - public.wib_today())
  END AS days_remaining,
  CASE
    WHEN mb.is_deactivated THEN 'deactivated'
    WHEN lm.end_date IS NULL THEN 'expired'
    WHEN lm.end_date < public.wib_today() THEN 'expired'
    WHEN lm.end_date = public.wib_today() THEN 'expiring_today'
    WHEN (lm.end_date - public.wib_today()) <= 3 THEN 'expiring_soon'
    ELSE 'active'
  END AS membership_status
FROM public.members mb
LEFT JOIN latest_ms lm ON lm.member_id = mb.id
LEFT JOIN att_stats st ON st.member_id = mb.id;

-- =========================================================================
-- FUNGSI RPC 1: HITUNG END DATE BERDASARKAN ATURAN 30 HARI / KALENDER
-- Contoh 30 hari: start 2027-01-01 -> end 2027-01-30 (kedaluwarsa 2027-01-31)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.calculate_membership_end_date(
  p_start_date DATE,
  p_duration_mode TEXT,
  p_duration_days INT
)
RETURNS DATE
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF p_duration_mode = 'calendar_month' THEN
    RETURN (p_start_date + INTERVAL '1 month' - INTERVAL '1 day')::date;
  ELSE
    RETURN p_start_date + (p_duration_days - 1);
  END IF;
END;
$$;

-- =========================================================================
-- FUNGSI RPC 2: ABSENSI KIOSK AMAN (7 KONDISI + OTORISASI PERANGKAT + RATE LIMIT)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.kiosk_check_in(
  p_device_token TEXT,
  p_member_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token_hash TEXT;
  v_device public.kiosk_devices%ROWTYPE;
  v_settings public.gym_settings%ROWTYPE;
  v_member public.v_members_with_status%ROWTYPE;
  v_today DATE := public.wib_today();
  v_now TIMESTAMPTZ := NOW();
  v_existing public.attendance%ROWTYPE;
  v_recent_count INT;
  v_clean_code TEXT;
  v_first_name TEXT;
BEGIN
  -- 1. Validasi token perangkat kiosk
  v_token_hash := encode(digest(COALESCE(p_device_token, ''), 'sha256'), 'hex');
  SELECT * INTO v_device FROM public.kiosk_devices
  WHERE device_token_hash = v_token_hash AND is_active = TRUE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'code', 'UNAUTHORIZED_DEVICE',
      'title', 'Perangkat Belum Diotorisasi',
      'message', 'Halaman absensi hanya dapat digunakan dari perangkat kiosk resmi gym.'
    );
  END IF;

  UPDATE public.kiosk_devices SET last_seen_at = v_now WHERE id = v_device.id;

  -- 2. Rate limiting (maks 20 percobaan per 60 detik per perangkat)
  SELECT COUNT(*) INTO v_recent_count
  FROM public.kiosk_rate_limits
  WHERE device_id = v_device.id AND attempted_at > (v_now - INTERVAL '60 seconds');

  IF v_recent_count >= 20 THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'code', 'RATE_LIMITED',
      'title', 'Terlalu Banyak Percobaan',
      'message', 'Mohon tunggu beberapa detik sebelum memasukkan ID kembali.'
    );
  END IF;

  v_clean_code := REGEXP_REPLACE(COALESCE(p_member_code, ''), '\D', '', 'g');
  INSERT INTO public.kiosk_rate_limits(device_id, attempted_code) VALUES (v_device.id, LEFT(v_clean_code, 12));

  SELECT * INTO v_settings FROM public.gym_settings WHERE id = 1;

  -- 3. Cari member berdasarkan member_code (6 digit) atau legacy_card_id
  SELECT * INTO v_member FROM public.v_members_with_status
  WHERE (member_code = v_clean_code OR legacy_card_id = v_clean_code) AND is_archived = FALSE
  LIMIT 1;

  -- KONDISI 6: ID TIDAK TERDAFTAR
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'code', 'NOT_FOUND',
      'title', 'ID member tidak ditemukan.',
      'message', 'Periksa kembali ID atau hubungi petugas.'
    );
  END IF;

  v_first_name := split_part(TRIM(v_member.full_name), ' ', 1);

  -- KONDISI 7: MEMBER DINONAKTIFKAN ADMIN
  IF v_member.membership_status = 'deactivated' THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'code', 'DEACTIVATED',
      'title', 'Membership dinonaktifkan.',
      'message', 'Silakan hubungi petugas gym.'
    );
  END IF;

  -- KONDISI 4: MEMBERSHIP KEDALUWARSA
  IF v_member.membership_status = 'expired' THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'code', 'EXPIRED',
      'title', 'Membership Telah Berakhir',
      'message', 'Silakan lakukan perpanjangan membership atau gunakan paket harian melalui kasir.',
      'monthly_price', v_settings.monthly_price,
      'daily_ticket_price', v_settings.daily_ticket_price
    );
  END IF;

  -- KONDISI 5: SUDAH ABSEN HARI INI
  SELECT * INTO v_existing FROM public.attendance
  WHERE member_id = v_member.id
    AND visit_date = v_today
    AND visit_type = 'monthly_member'
    AND status IN ('valid', 'corrected')
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'code', 'ALREADY_CHECKED_IN',
      'title', 'Kamu sudah melakukan absensi hari ini.',
      'message', 'Waktu absensi sebelumnya ' || to_char(v_existing.check_in_at AT TIME ZONE 'Asia/Jakarta', 'HH24.MI') || ' WIB.',
      'previous_time', to_char(v_existing.check_in_at AT TIME ZONE 'Asia/Jakarta', 'HH24.MI')
    );
  END IF;

  -- Simpan absensi baru (atomik, dilindungi partial unique index)
  INSERT INTO public.attendance (
    member_id, visitor_name_snapshot, member_code_snapshot, visit_date,
    check_in_at, visit_type, record_method, status, kiosk_device_id
  ) VALUES (
    v_member.id, v_member.full_name, v_member.member_code, v_today,
    v_now, 'monthly_member', 'kiosk', 'valid', v_device.id
  );

  -- KONDISI 3: HARI TERAKHIR MEMBERSHIP
  IF v_member.membership_status = 'expiring_today' THEN
    RETURN jsonb_build_object(
      'ok', TRUE,
      'code', 'EXPIRING_TODAY',
      'title', 'Absensi Berhasil!',
      'subtitle', 'Hari ini adalah hari terakhir membership kamu.',
      'message', 'Yuk, perpanjang membership agar tetap bisa berlatih!',
      'days_remaining', 0,
      'member_first_name', v_first_name
    );
  END IF;

  -- KONDISI 2: HAMPIR HABIS (<= 3 HARI)
  IF v_member.membership_status = 'expiring_soon' THEN
    RETURN jsonb_build_object(
      'ok', TRUE,
      'code', 'EXPIRING_SOON',
      'title', 'Absensi Berhasil!',
      'subtitle', 'Membership kamu akan berakhir dalam ' || v_member.days_remaining || ' hari.',
      'message', 'Silakan lakukan perpanjangan di kasir.',
      'days_remaining', v_member.days_remaining,
      'member_first_name', v_first_name
    );
  END IF;

  -- KONDISI 1: AKTIF
  RETURN jsonb_build_object(
    'ok', TRUE,
    'code', 'ACTIVE',
    'title', 'Absensi Berhasil!',
    'subtitle', 'Selamat berlatih, ' || v_first_name || '!',
    'message', 'Masa aktif tersisa ' || v_member.days_remaining || ' hari.',
    'days_remaining', v_member.days_remaining,
    'member_first_name', v_first_name
  );
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object(
    'ok', FALSE,
    'code', 'ALREADY_CHECKED_IN',
    'title', 'Kamu sudah melakukan absensi hari ini.',
    'message', 'Absensi ganda pada hari yang sama tidak diizinkan.'
  );
END;
$$;

-- =========================================================================
-- FUNGSI RPC 3: PERPANJANGAN MEMBERSHIP ATOMIK + IDEMPOTENCY
-- =========================================================================
CREATE OR REPLACE FUNCTION public.renew_member_membership(
  p_member_id UUID,
  p_payment_method TEXT,
  p_payment_status TEXT DEFAULT 'succeeded',
  p_idempotency_key TEXT DEFAULT NULL,
  p_custom_amount NUMERIC DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_member public.members%ROWTYPE;
  v_settings public.gym_settings%ROWTYPE;
  v_plan public.membership_plans%ROWTYPE;
  v_last_end DATE;
  v_start DATE;
  v_end DATE;
  v_today DATE := public.wib_today();
  v_amount NUMERIC(14,2);
  v_membership_id UUID;
  v_tx_id UUID;
  v_inv TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya admin yang dapat memperpanjang membership';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT id INTO v_tx_id FROM public.transactions WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('ok', TRUE, 'duplicate_prevented', TRUE, 'transaction_id', v_tx_id);
    END IF;
  END IF;

  SELECT * INTO v_member FROM public.members WHERE id = p_member_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Member tidak ditemukan'; END IF;

  SELECT * INTO v_settings FROM public.gym_settings WHERE id = 1;
  SELECT * INTO v_plan FROM public.membership_plans WHERE code = 'monthly_30d' LIMIT 1;

  v_amount := COALESCE(p_custom_amount, v_settings.monthly_price);

  -- Hitung tanggal mulai: jika masih aktif -> lanjut setelah hari berakhir lama; jika kedaluwarsa -> hari ini
  SELECT MAX(end_date) INTO v_last_end FROM public.memberships
  WHERE member_id = p_member_id AND status = 'active';

  IF v_last_end IS NOT NULL AND v_last_end >= v_today THEN
    v_start := v_last_end + 1;
  ELSE
    v_start := v_today;
  END IF;

  v_end := public.calculate_membership_end_date(v_start, v_settings.duration_mode, v_settings.monthly_duration_days);

  IF p_payment_status = 'succeeded' THEN
    INSERT INTO public.memberships (
      member_id, plan_id, plan_name_snapshot, price_snapshot, duration_days_snapshot,
      start_date, end_date, is_renewal, status, created_by
    ) VALUES (
      p_member_id, v_plan.id, COALESCE(v_plan.name, 'Membership Bulanan'), v_amount,
      (v_end - v_start + 1), v_start, v_end, (v_last_end IS NOT NULL), 'active', v_admin_id
    ) RETURNING id INTO v_membership_id;
  END IF;

  v_inv := 'EG-' || to_char(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' || UPPER(substring(gen_random_uuid()::text, 1, 6));

  INSERT INTO public.transactions (
    invoice_no, idempotency_key, category, member_id, membership_id,
    customer_name, description, amount, payment_method, payment_status,
    paid_at, created_by
  ) VALUES (
    v_inv, p_idempotency_key,
    CASE WHEN v_last_end IS NULL THEN 'new_member' ELSE 'renewal' END,
    p_member_id, v_membership_id, v_member.full_name,
    'Perpanjangan Membership (' || to_char(v_start, 'DD/MM/YYYY') || ' - ' || to_char(v_end, 'DD/MM/YYYY') || ')',
    v_amount, p_payment_method, p_payment_status,
    CASE WHEN p_payment_status = 'succeeded' THEN NOW() ELSE NULL END, v_admin_id
  ) RETURNING id INTO v_tx_id;

  IF p_payment_status = 'succeeded' THEN
    INSERT INTO public.notifications(recipient_role, member_id, category, title, message)
    VALUES
      ('member', p_member_id, 'renewal_success', 'Membership Diperpanjang',
       'Membership kamu aktif sampai ' || to_char(v_end, 'DD/MM/YYYY') || '.'),
      ('admin', p_member_id, 'payment_success', 'Pembayaran Perpanjangan',
       v_member.full_name || ' memperpanjang membership (' || v_inv || ').');
  END IF;

  INSERT INTO public.audit_logs(admin_id, action, entity_type, entity_id, reason, after_data)
  VALUES (v_admin_id, 'RENEW_MEMBERSHIP', 'members', p_member_id::text, p_notes,
          jsonb_build_object('start_date', v_start, 'end_date', v_end, 'amount', v_amount, 'invoice', v_inv));

  RETURN jsonb_build_object('ok', TRUE, 'membership_id', v_membership_id, 'transaction_id', v_tx_id, 'invoice_no', v_inv, 'start_date', v_start, 'end_date', v_end);
END;
$$;

-- =========================================================================
-- FUNGSI RPC 4: CATAT PENGUNJUNG HARIAN + TRANSAKSI + ABSENSI (ATOMIK)
-- =========================================================================
CREATE OR REPLACE FUNCTION public.record_daily_visitor(
  p_full_name TEXT,
  p_whatsapp TEXT DEFAULT NULL,
  p_member_id UUID DEFAULT NULL,
  p_ticket_price NUMERIC DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'cash',
  p_payment_status TEXT DEFAULT 'succeeded',
  p_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_settings public.gym_settings%ROWTYPE;
  v_price NUMERIC(14,2);
  v_visitor_id UUID;
  v_tx_id UUID;
  v_inv TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya admin yang dapat mencatat pengunjung harian';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT id INTO v_tx_id FROM public.transactions WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('ok', TRUE, 'duplicate_prevented', TRUE, 'transaction_id', v_tx_id);
    END IF;
  END IF;

  SELECT * INTO v_settings FROM public.gym_settings WHERE id = 1;
  v_price := COALESCE(p_ticket_price, v_settings.daily_ticket_price);

  INSERT INTO public.daily_visitors (
    full_name, whatsapp, member_id, ticket_price, payment_method, payment_status, notes, created_by
  ) VALUES (
    p_full_name, p_whatsapp, p_member_id, v_price, p_payment_method, p_payment_status, p_notes, v_admin_id
  ) RETURNING id INTO v_visitor_id;

  v_inv := 'EG-H-' || to_char(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' || UPPER(substring(gen_random_uuid()::text, 1, 5));

  INSERT INTO public.transactions (
    invoice_no, idempotency_key, category, member_id, daily_visitor_id,
    customer_name, description, amount, payment_method, payment_status, paid_at, created_by
  ) VALUES (
    v_inv, p_idempotency_key, 'daily_ticket', p_member_id, v_visitor_id,
    p_full_name, 'Tiket Harian Gym', v_price, p_payment_method, p_payment_status,
    CASE WHEN p_payment_status = 'succeeded' THEN NOW() ELSE NULL END, v_admin_id
  ) RETURNING id INTO v_tx_id;

  IF p_payment_status = 'succeeded' THEN
    INSERT INTO public.attendance (
      member_id, daily_visitor_id, visitor_name_snapshot, visit_date,
      check_in_at, visit_type, record_method, status, created_by
    ) VALUES (
      p_member_id, v_visitor_id, p_full_name, public.wib_today(),
      NOW(), 'daily_visitor', 'daily_ticket', 'valid', v_admin_id
    );
  END IF;

  RETURN jsonb_build_object('ok', TRUE, 'visitor_id', v_visitor_id, 'transaction_id', v_tx_id, 'invoice_no', v_inv);
END;
$$;

-- =========================================================================
-- ROW LEVEL SECURITY (RLS) UNTUK SELURUH TABEL
-- =========================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gym_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_visitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kiosk_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kiosk_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Policy: profiles
CREATE POLICY "admin_all_profiles" ON public.profiles FOR ALL USING (public.is_admin());
CREATE POLICY "user_read_own_profile" ON public.profiles FOR SELECT USING (id = auth.uid());

-- Policy: gym_settings (admin CRUD; public hanya baca field non-sensitif via RPC/select terbatas bila perlu)
CREATE POLICY "admin_all_settings" ON public.gym_settings FOR ALL USING (public.is_admin());
CREATE POLICY "auth_read_settings" ON public.gym_settings FOR SELECT USING (auth.role() = 'authenticated');

-- Policy: membership_plans
CREATE POLICY "admin_all_plans" ON public.membership_plans FOR ALL USING (public.is_admin());
CREATE POLICY "auth_read_plans" ON public.membership_plans FOR SELECT USING (auth.role() = 'authenticated');

-- Policy: members (member hanya bisa membaca data miliknya sendiri!)
CREATE POLICY "admin_all_members" ON public.members FOR ALL USING (public.is_admin());
CREATE POLICY "member_read_own" ON public.members FOR SELECT USING (user_id = auth.uid());

-- Policy: memberships (read-only bagi member miliknya)
CREATE POLICY "admin_all_memberships" ON public.memberships FOR ALL USING (public.is_admin());
CREATE POLICY "member_read_own_memberships" ON public.memberships FOR SELECT
  USING (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

-- Policy: attendance (read-only bagi member miliknya)
CREATE POLICY "admin_all_attendance" ON public.attendance FOR ALL USING (public.is_admin());
CREATE POLICY "member_read_own_attendance" ON public.attendance FOR SELECT
  USING (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

-- Policy: transactions (read-only bagi member miliknya)
CREATE POLICY "admin_all_transactions" ON public.transactions FOR ALL USING (public.is_admin());
CREATE POLICY "member_read_own_transactions" ON public.transactions FOR SELECT
  USING (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

-- Policy: tabel khusus admin
CREATE POLICY "admin_all_daily_visitors" ON public.daily_visitors FOR ALL USING (public.is_admin());
CREATE POLICY "admin_all_kiosk_devices" ON public.kiosk_devices FOR ALL USING (public.is_admin());
CREATE POLICY "admin_all_kiosk_rl" ON public.kiosk_rate_limits FOR ALL USING (public.is_admin());
CREATE POLICY "admin_all_expense_categories" ON public.expense_categories FOR ALL USING (public.is_admin());
CREATE POLICY "admin_all_expenses" ON public.expenses FOR ALL USING (public.is_admin());
CREATE POLICY "admin_all_audit_logs" ON public.audit_logs FOR ALL USING (public.is_admin());

-- Policy: notifications
CREATE POLICY "admin_all_notifications" ON public.notifications FOR ALL USING (public.is_admin());
CREATE POLICY "member_read_own_notifications" ON public.notifications FOR SELECT
  USING (recipient_role = 'member' AND member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

-- Policy: notification_preferences
CREATE POLICY "admin_all_notif_prefs" ON public.notification_preferences FOR ALL USING (public.is_admin());
CREATE POLICY "user_manage_own_notif_prefs" ON public.notification_preferences FOR ALL USING (profile_id = auth.uid());

-- Izinkan fungsi kiosk_check_in dipanggil dari anon key (validasi token dilakukan ketat di dalam fungsi!)
GRANT EXECUTE ON FUNCTION public.kiosk_check_in(TEXT, TEXT) TO anon, authenticated;

-- =========================================================================
-- STORAGE BUCKETS (Jalankan di Supabase Dashboard atau SQL jika diizinkan)
-- =========================================================================
INSERT INTO storage.buckets (id, name, public) VALUES ('member-photos', 'member-photos', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('gym-assets', 'gym-assets', true) ON CONFLICT (id) DO NOTHING;


-- State aplikasi untuk operasi CRUD yang digunakan antarmuka admin.
-- Data ini tetap disimpan di PostgreSQL dan hanya dapat diakses admin aktif.
CREATE TABLE IF NOT EXISTS public.app_state (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  state JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_all_app_state" ON public.app_state;
CREATE POLICY "admin_all_app_state"
  ON public.app_state FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE TRIGGER trg_app_state_updated_at
  BEFORE UPDATE ON public.app_state
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
