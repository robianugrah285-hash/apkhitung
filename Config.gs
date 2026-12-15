const APP = {
  NAME: 'Sadaya Group Business Management',
  VERSION: '0.1.0',
  SPREADSHEET_ID: 'GANTI_DENGAN_ID_SPREADSHEET_ANDA',
  TIMEZONE: 'Asia/Jakarta',
  CURRENCY: 'IDR',
  ROLES: ['SUPER_ADMIN', 'ADMIN_UNIT', 'KASIR', 'FINANCE', 'VIEWER'],
  SHEETS: {
    Unit_Bisnis: ['ID_Unit','Nama_Unit','Deskripsi','Status','Tanggal_Dibuat'],
    Users: ['Email','Nama','Role','ID_Unit','Status','Tanggal_Dibuat'],
    Role_Akses: ['Role','Modul','Baca','Tambah','Ubah','Hapus'],
    Produk: ['ID_Produk','ID_Unit','Nama_Produk','Harga_Jual','Status'],
    Bahan_HPP: ['ID_HPP','ID_Unit','ID_Produk','Komponen_Biaya','Biaya_Per_Porsi'],
    Penjualan: ['ID_Transaksi','ID_Unit','Tanggal','Metode','Total','Bayar','Kembalian','Status_Pembayaran','Dibuat_Oleh'],
    Detail_Penjualan: ['ID_Detail','ID_Unit','ID_Transaksi','ID_Produk','Qty','Harga','HPP','Total_HPP','Subtotal'],
    Pesanan: ['ID_Pesanan','ID_Unit','Tanggal','Pelanggan','Kontak','Metode','Catatan','Total','Status','Dibuat_Oleh'],
    Pengeluaran: ['ID_Pengeluaran','ID_Unit','Tanggal','Kategori','Keterangan','Jumlah','Dibuat_Oleh'],
    Pembayaran: ['ID_Pembayaran','ID_Unit','ID_Referensi','Jenis_Referensi','Tanggal','Metode','Jumlah','Catatan'],
    Pengaturan: ['Parameter','Nilai'],
    Log_Aktivitas: ['ID_Log','ID_Unit','Waktu','Pengguna','Aktivitas','Keterangan']
  }
};

function db_() {
  if (!APP.SPREADSHEET_ID || APP.SPREADSHEET_ID.indexOf('GANTI_') === 0) {
    throw new Error('Isi SPREADSHEET_ID pada Config.gs terlebih dahulu.');
  }
  return SpreadsheetApp.openById(APP.SPREADSHEET_ID);
}
