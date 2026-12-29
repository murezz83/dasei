# DASEI: Dashboard Saham dan Emas Indonesia
## Pasang
1. Buat repository GitHub baru, unggah SEMUA isi folder ini (struktur folder tetap).
2. Cloudflare dashboard > Workers & Pages > Create > Import a repository > pilih repo.
3. Nama proyek: dasei. Deploy command: npx wrangler deploy. Klik Deploy.
4. Setiap commit ke GitHub akan ter-deploy otomatis.
## Ubah daftar saham
Edit src/saham.js.

## Rapor sinyal (wajib sebelum deploy versi ini)
1. Cloudflare dashboard > Storage & Databases > D1 > Create database, nama: dasei.
2. Salin Database ID, tempel di wrangler.jsonc menggantikan GANTI_DENGAN_DATABASE_ID.
3. Commit ke GitHub. Tabel dibuat otomatis.

## Portofolio
Cukup isi nama. Disarankan: Worker dasei > Settings > Variables and Secrets > tambah Secret KODE_CIRCLE agar orang luar tidak bisa melihat atau mengubah data.
