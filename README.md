# EnegmaGym — Sistem Manajemen Gym Full-Stack (PWA)

EnegmaGym adalah aplikasi web manajemen gym full-stack berbahasa Indonesia untuk mendigitalkan absensi mandiri (mode kiosk), manajemen data member, perhitungan membership otomatis, pencatatan pengunjung harian, keuangan, statistik kunjungan, kartu member digital/cetak standar ISO ID-1 (85,60 × 53,98 mm), hingga ekspor laporan PDF/Excel/CSV.

## Stack Teknologi

- **Frontend**: React 18, Vite 6, TypeScript 5, Tailwind CSS 3, Lucide React, Recharts, Framer Motion, Zod
- **Ekspor & Impor**: jsPDF + jsPDF-AutoTable, SheetJS (`xlsx`), Canvas PNG renderer
- **Backend & Database**: Supabase PostgreSQL (`Asia/Jakarta` / WIB), Supabase Auth, Supabase Storage, Row Level Security (RLS), PL/pgSQL RPC
- **Deployment & Hosting**: Cloudflare Pages + GitHub
- **Dukungan Aplikasi**: Progressive Web App (`manifest.webmanifest` + `sw.js`)

## Fitur Utama

1. **Halaman Absensi (Kiosk Mode)** (`/kiosk`): keypad virtual + keyboard fisik, jam WIB real-time, verifikasi perangkat resmi (`kiosk_devices`), rate limit, pencegahan absensi ganda harian, indikator koneksi online/offline, dan 7 respons validasi tepat.
2. **Dashboard Admin** (`/admin`): 11 kartu KPI, grafik kunjungan & arus kas, perbandingan bulan sebelumnya, daftar hampir berakhir + pintasan WhatsApp, jam/hari paling ramai, serta 5 tombol akses cepat.
3. **Kelola Member & Kartu Digital** (`/admin/members` & `/admin/members/:id`): ID unik 6 digit permanen (mendukung angka 0 di depan), ID kartu lama opsional, impor CSV/Excel, kalender kehadiran 30 hari, kartu member standar ISO ID-1 tanpa tanggal kedaluwarsa permanen (cetak, PDF, PNG).
4. **Membership Otomatis** (`/admin/memberships`): mode 30 hari tetap atau 1 bulan kalender; perpanjangan dini melanjutkan hari berakhir lama, perpanjangan terlambat dimulai dari tanggal pembayaran.
5. **Pengunjung Harian** (`/admin/daily-visitors`): tiket harian Rp15.000 otomatis membuat transaksi, absensi, struk pembayaran, serta tombol konversi menjadi member bulanan.
6. **Manajemen Keuangan** (`/admin/transactions`, `/admin/income`, `/admin/expenses`): kategori pemasukan & pengeluaran lengkap, status pembayaran (`Menunggu`, `Berhasil`, `Dibatalkan`, `Dikembalikan`), `idempotency_key` anti duplikasi, dan rumus `Pemasukan Bersih - Total Pengeluaran = Selisih Kas`.
7. **Statistik & Laporan** (`/admin/statistics`, `/admin/reports`): Line chart, Bar chart, Area chart, Donut chart, Heatmap kunjungan (hari × jam), serta 9 jenis laporan PDF/Excel/CSV lengkap dengan area tanda tangan pemilik.
8. **Notifikasi & Log Aktivitas** (`/admin/notifications`, `/admin/audit-logs`): pengingat kedaluwarsa, pintasan `wa.me`, dan jejak audit koreksi absensi/keuangan.
9. **Portal Pribadi Member** (`/member`): akses opsional baca-saja (status, progress bar, kartu digital, riwayat absensi & pembayaran, kontak admin WA).

## Akun & Token Demo Lokal

Saat variabel lingkungan Supabase belum diisi di `.env.local`, aplikasi berjalan otomatis dalam **Mode Demo Lokal** (`localStorage`) agar dapat langsung diuji:

- **Admin**: `admin@enegmagym.id` / `enegma2026`
- **Portal Member**: ID `102845` / 4 digit terakhir WA `1122` (Tegar Prasetya)
- **Token Perangkat Kiosk**: `ENEGMA-KIOSK-DEMO-01`
- **ID Member Uji 7 Kondisi Kiosk**:
  - `102845` — Aktif (Tegar Prasetya)
  - `483920` — Hampir Berakhir (Rizky Pratama)
  - `729103` — Hari Terakhir (Nadia Kusuma)
  - `019284` — Kedaluwarsa (Dimas Saputra)
  - `334512` — Dinonaktifkan Admin (Ayu Lestari)
  - `556781` — Sudah Absen Hari Ini (Bima Nugroho)
  - `999999` — ID Tidak Ditemukan

## Struktur Folder

```text
enegmagym/
├── public/
│   ├── _redirects
│   ├── manifest.webmanifest
│   ├── sw.js
│   └── icons/
├── src/
│   ├── components/
│   │   ├── AdminLayout.tsx
│   │   ├── MemberCard.tsx
│   │   └── ui/Components.tsx
│   ├── context/AppContext.tsx
│   ├── lib/supabase.ts
│   ├── pages/
│   │   ├── AttendancePage.tsx
│   │   ├── DailyVisitorsPage.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── FinancePages.tsx
│   │   ├── KioskPage.tsx
│   │   ├── LoginPage.tsx
│   │   ├── MemberDetailPage.tsx
│   │   ├── MemberPortalPage.tsx
│   │   ├── MembersPage.tsx
│   │   ├── MembershipsPage.tsx
│   │   ├── ReportsPage.tsx
│   │   ├── StatisticsPage.tsx
│   │   └── SystemPages.tsx
│   ├── services/
│   │   ├── notificationProviders.ts
│   │   └── seedData.ts
│   ├── types/index.ts
│   ├── utils/
│   │   ├── audio.ts
│   │   ├── export.ts
│   │   ├── format.ts
│   │   ├── membership.ts
│   │   └── validation.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── supabase/
│   ├── migrations/001_initial_schema.sql
│   └── seed.sql
├── docs/
├── .env.example
├── wrangler.toml
└── package.json
```

## Dokumentasi Lengkap

- [Instalasi Lokal](docs/INSTALASI.md)
- [Konfigurasi Supabase](docs/KONFIGURASI_SUPABASE.md)
- [Deployment Cloudflare Pages](docs/DEPLOYMENT_CLOUDFLARE.md)
- [Panduan Penggunaan Admin](docs/PANDUAN_ADMIN.md)
- [Panduan Penggunaan Member](docs/PANDUAN_MEMBER.md)
- [Panduan Pengujian Fitur](docs/PENGUJIAN_FITUR.md)
