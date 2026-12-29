# Panduan Instalasi Lokal EnegmaGym

## Prasyarat
- Node.js versi 20 LTS atau lebih baru
- npm versi 10+
- Git

## Langkah Instalasi
1. Ekstrak arsip proyek `EnegmaGym-FullStack.zip` atau clone repositori GitHub Anda.
2. Masuk ke folder proyek:
   ```bash
   cd enegmagym
   ```
3. Pasang seluruh dependensi:
   ```bash
   npm install
   ```
4. Salin file contoh lingkungan (jangan commit `.env.local` ke GitHub):
   ```bash
   cp .env.example .env.local
   ```
5. Jalankan server pengembangan lokal:
   ```bash
   npm run dev
   ```
6. Buka `http://localhost:5173` pada browser.

## Build Produksi & Pengecekan Tipe
```bash
npm run typecheck
npm run build
npm run preview
```
