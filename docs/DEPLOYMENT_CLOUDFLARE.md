# Panduan Deployment Cloudflare Pages

1. Push seluruh source code proyek EnegmaGym ke repositori **GitHub**.
   Pastikan file `.env.local` **tidak** ikut di-commit (sudah terlindungi oleh `.gitignore`).
2. Masuk ke dashboard **Cloudflare** -> **Workers & Pages** -> **Create application** -> **Pages** -> **Connect to Git**.
3. Pilih repositori GitHub EnegmaGym Anda.
4. Atur konfigurasi build:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
5. Tambahkan **Environment Variables** pada pengaturan proyek Cloudflare Pages:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_NAME` (`EnegmaGym`)
   - `VITE_TIMEZONE` (`Asia/Jakarta`)
6. Klik **Save and Deploy**. File `public/_redirects` memastikan seluruh rute React Router (`/kiosk`, `/admin/*`, `/member`) berjalan normal saat di-refresh.
