# Panduan Konfigurasi Supabase PostgreSQL

## 1. Buat Proyek Baru
1. Masuk ke dashboard [Supabase](https://supabase.com) dan buat proyek baru.
2. Pilih region terdekat (misal Singapore `ap-southeast-1`).

## 2. Jalankan Migrasi SQL
1. Buka menu **SQL Editor** di dashboard Supabase.
2. Salin isi file `supabase/migrations/001_initial_schema.sql`, lalu jalankan (**Run**).
3. Script tersebut membuat:
   - Seluruh 15 tabel inti (`profiles`, `gym_settings`, `membership_plans`, `members`, `memberships`, `daily_visitors`, `kiosk_devices`, `kiosk_rate_limits`, `attendance`, `transactions`, `expense_categories`, `expenses`, `notifications`, `notification_preferences`, `audit_logs`).
   - View server-side `v_members_with_status` berbasis waktu `Asia/Jakarta` (WIB).
   - Fungsi RPC atomik: `calculate_membership_end_date`, `kiosk_check_in`, `renew_member_membership`, dan `record_daily_visitor`.
   - Policy Row Level Security (RLS) ketat di semua tabel.
   - Bucket Storage (`member-photos`, `receipts`, `gym-assets`).

## 3. Data Awal Pengembangan (Opsional)
Untuk lingkungan **development**, jalankan `supabase/seed.sql`. **Jangan jalankan di database produksi.**

## 4. Buat Akun Admin Pertama
1. Buka menu **Authentication -> Users -> Add user**.
2. Masukkan email dan password admin.
3. Setelah user dibuat, salin UUID user lalu jalankan di SQL Editor:
   ```sql
   INSERT INTO public.profiles (id, role, full_name, email, is_active)
   VALUES ('UUID_ADMIN_DISINI', 'admin', 'Admin EnegmaGym', 'admin@gymanda.id', TRUE);
   ```

## 5. Hubungkan ke Frontend
Salin `Project URL` dan `anon public key` (JANGAN `service_role key`) dari menu **Settings -> API** ke file `.env.local`:
```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
```
