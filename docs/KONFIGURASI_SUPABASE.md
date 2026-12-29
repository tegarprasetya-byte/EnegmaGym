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

Aplikasi juga menggunakan tabel `app_state` untuk menyimpan state operasional yang dipakai halaman admin. Jalankan migration tambahan `002_app_state.sql` setelah `001_initial_schema.sql`.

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


## 6. Jalankan Migration State Aplikasi

Jalankan isi `supabase/migrations/002_app_state.sql` melalui SQL Editor setelah migration awal. Tabel ini menyimpan data operasional yang digunakan aplikasi dan hanya dapat dibaca atau ditulis oleh admin aktif melalui policy RLS.

## 7. Catatan Mode Supabase

Saat Supabase sudah dikonfigurasi, login admin memuat data dari `app_state`. Perubahan admin disimpan ke Supabase dan juga dicache di browser. Jika tabel belum memiliki baris, aplikasi membuat state awal dari seed aplikasi. Mode demo `localStorage` tetap dipakai ketika konfigurasi Supabase belum diisi.

Halaman kiosk mencatat check-in melalui RPC `kiosk_check_in` pada tabel `attendance`. State yang dipakai antarmuka admin disimpan dalam `app_state`.
