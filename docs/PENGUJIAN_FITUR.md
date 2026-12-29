# Skenario & Checklist Pengujian Fitur EnegmaGym

| No | Skenario Uji | Langkah / Input | Hasil yang Diharapkan |
|----|--------------|-----------------|-----------------------|
| 1 | Absensi Member Aktif | Masuk `/kiosk` dengan token `ENEGMA-KIOSK-DEMO-01`, input `102845` | Layar hijau: `"Absensi Berhasil!"`, `"Selamat berlatih, Tegar!"`, sisa hari tampil & otomatis reset |
| 2 | Absensi Hampir Berakhir | Input `483920` | Layar kuning/oranye dengan pengingat perpanjangan |
| 3 | Absensi Hari Terakhir | Input `729103` | Layar kuning/oranye: `"Hari ini adalah hari terakhir membership kamu."` |
| 4 | Absensi Kedaluwarsa | Input `019284` | Layar merah + menampilkan tarif bulanan & harian terbaru |
| 5 | Pencegahan Absensi Ganda | Input `556781` (atau ulangi `102845`) | Ditolak dengan jam absensi sebelumnya (WIB) |
| 6 | ID Tidak Ditemukan | Input `999999` | `"ID member tidak ditemukan."` |
| 7 | Member Dinonaktifkan | Input `334512` | `"Membership dinonaktifkan."` |
| 8 | Mode Offline Kiosk | Matikan internet browser lalu absen | Ditolak otomatis; tidak pernah menampilkan sukses palsu |
| 9 | Perhitungan Durasi 30 Hari | Daftar/perpanjang mulai `2027-01-01` | Tanggal berakhir `2027-01-30`; kedaluwarsa mulai `2027-01-31` |
| 10 | Pengunjung Harian & Konversi | Catat pengunjung harian di `/admin/daily-visitors` | Transaksi + absensi + struk otomatis terbuat; tombol *Jadikan Member* berfungsi |
| 11 | Koreksi Absensi & Audit Log | Koreksi jam absensi di `/admin/attendance` | Status menjadi `corrected` dan tercatat lengkap di `/admin/audit-logs` |
| 12 | Refund Keuangan | Ubah status transaksi menjadi `Dikembalikan` | Total pemasukan bersih dan selisih kas langsung berkurang |
| 13 | Kartu Member ISO ID-1 | Buka `/admin/members/m-1` | Unduh PDF, PNG, dan preview cetak ukuran 85,60 × 53,98 mm tanpa tanggal kedaluwarsa |
| 14 | Ekspor Laporan PDF/Excel/CSV | Buka `/admin/reports` | File PDF memiliki logo, periode, tabel, ringkasan, dan kolom tanda tangan pemilik |
| 15 | Isolasi Portal Member | Login tab Portal Member (`102845` / `1122`) | Hanya dapat membaca data pribadi sendiri tanpa tombol ubah/hapus |
