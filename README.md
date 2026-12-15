# Sadaya Group Business Management System (SGBMS)

Starter project Google Apps Script + Google Sheets.

## Modul
- Dashboard konsolidasi dan per unit
- Produk dan HPP
- Penjualan + detail transaksi
- Pesanan
- Pengeluaran/keuangan
- Laporan periode
- Multi-unit dan multiuser berbasis email + role

## Instalasi
1. Buat/siapkan Google Spreadsheet sebagai database.
2. Impor workbook `DATABASE_PISANG_KEMBUNG_SARASA.xlsx` ke Google Sheets (File > Import), atau buat spreadsheet kosong.
3. Buka Extensions > Apps Script.
4. Buat file `.gs` dan `.html` sesuai nama file di folder ini, lalu salin isinya. Alternatif: gunakan clasp untuk mengunggah file proyek.
5. Isi `SPREADSHEET_ID` pada `Config.gs` dengan ID spreadsheet.
6. Simpan, jalankan fungsi `setupDatabase()` dari editor Apps Script, lalu izinkan akses.
7. Isi sheet `Unit_Bisnis` dengan unit awal (contoh: `UB001 | Pisang Kembung Sarasa | Aktif`).
8. Isi sheet `Users`: Email, Nama, Role, ID_Unit, Status. Role: `SUPER_ADMIN`, `ADMIN_UNIT`, `KASIR`, `FINANCE`, `VIEWER`.
9. Deploy > New deployment > Web app. Untuk penggunaan organisasi, disarankan akses dibatasi ke akun Google organisasi. Uji identitas email yang dikembalikan `Session.getActiveUser().getEmail()` sebelum dipakai produksi.

## Penting tentang keamanan
- Jangan gunakan akun/email kosong sebagai identitas.
- Deploy "Execute as: Me" berarti server mengakses spreadsheet dengan hak pemilik deployment. Karena itu wajib membatasi akses deployment dan mengelola daftar Users dengan benar.
- `Session.getActiveUser().getEmail()` dapat kosong pada konfigurasi akun/deployment tertentu. Jika kosong, aplikasi menolak akses.
- Jangan menyimpan password mentah di Google Sheets. Starter ini menggunakan identitas akun Google, bukan password aplikasi.
- Uji akses lintas unit dengan akun berbeda sebelum operasional.
- Google Sheets cocok untuk tahap awal/volume ringan-menengah; untuk skala besar, pertimbangkan database khusus.

## Database
`setupDatabase()` membuat sheet tambahan dan menambahkan kolom `ID_Unit` pada tabel operasional yang sudah ada tanpa menghapus data.
Sheet dari workbook awal tetap dipakai: Produk, Bahan_HPP, Penjualan, Detail_Penjualan, Pesanan, Pengeluaran, Pengaturan, Log_Aktivitas.

## Pengembangan berikutnya
- Validasi stok dan pembelian bahan baku
- Retur/refund dan pembatalan transaksi
- Rekonsiliasi kas/bank
- Pajak, invoice, audit trail lanjutan
- Backup otomatis dan dashboard grafik
