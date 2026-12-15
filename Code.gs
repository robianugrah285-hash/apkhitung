
function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle(APP.NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ==========================================
// BOOTSTRAP / MEMUAT APLIKASI
// ==========================================

function api_bootstrap() {
  try {
    const user = currentUser_();

    if (!user || !user.email) {
      throw new Error('Data pengguna tidak ditemukan.');
    }

    let allUnits = rows_('Unit_Bisnis');

    if (!Array.isArray(allUnits)) {
      allUnits = [];
    }

    const units = allUnits.filter(function(u) {
      const status = String(u.Status || '').toLowerCase().trim();

      const bolehAkses =
        user.role === 'SUPER_ADMIN' ||
        String(u.ID_Unit || '') === String(user.unitId || '');

      return status === 'aktif' && bolehAkses;
    });

    return {
      ok: true,
      message: 'Bootstrap berhasil.',
      app: String(APP.NAME || 'Sadaya Group'),
      user: {
        email: String(user.email || ''),
        name: String(user.name || ''),
        role: String(user.role || ''),
        unitId: String(user.unitId || '')
      },
      units: units
    };

  } catch (error) {
    return {
      ok: false,
      error: String(error && error.message ? error.message : error),
      user: null,
      units: []
    };
  }
}

// ==========================================
// DASHBOARD
// ==========================================

function api_dashboard(unitId, from, to) {
  try {
    const user = currentUser_();

    if (unitId) {
      assertUnitAccess_(user, unitId);
    }

    return {
      ok: true,
      data: dashboardData_(user, unitId || '', from, to)
    };

  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function dashboardData_(user, unitId, from, to) {
  const allowed = function(r) {
    return !unitId
      ? (user.role === 'SUPER_ADMIN' || String(r.ID_Unit) === user.unitId)
      : String(r.ID_Unit) === unitId;
  };

  const inRange = function(d) {
    if (!d) return true;

    const x = new Date(d);

    if (from && x < new Date(from)) return false;

    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      if (x > end) return false;
    }

    return true;
  };

  const sales = rows_('Penjualan').filter(function(r) {
    return allowed(r) && inRange(r.Tanggal);
  });

  const expenses = rows_('Pengeluaran').filter(function(r) {
    return allowed(r) && inRange(r.Tanggal);
  });

  const totalSales = sales.reduce(function(s, r) {
    return s + Number(r.Total || 0);
  }, 0);

  const totalExpense = expenses.reduce(function(s, r) {
    return s + Number(r.Jumlah || 0);
  }, 0);

  const details = rows_('Detail_Penjualan').filter(allowed);

  const cogs = details.reduce(function(s, r) {
    return s + Number(r.Total_HPP || 0);
  }, 0);

  return {
    totalSales: totalSales,
    totalExpense: totalExpense,
    cogs: cogs,
    grossProfit: totalSales - cogs,
    netEstimate: totalSales - cogs - totalExpense,
    transactionCount: sales.length,
    orderCount: rows_('Pesanan').filter(allowed).length
  };
}

// ==========================================
// PRODUK
// ==========================================

function api_getProducts(unitId) {
  const user = currentUser_();
  assertUnitAccess_(user, unitId);

  return rows_('Produk').filter(function(r) {
    return String(r.ID_Unit) === String(unitId);
  });
}

function api_saveProduct(data) {
  const user = currentUser_();

  const unitId = user.role === 'SUPER_ADMIN'
    ? String(data.ID_Unit || '')
    : user.unitId;

  assertUnitAccess_(user, unitId);

  if (!data.Nama_Produk) {
    throw new Error('Nama produk wajib diisi.');
  }

  const obj = {
    ID_Produk: nextId_('PR', 'Produk', 'ID_Produk'),
    ID_Unit: unitId,
    Nama_Produk: String(data.Nama_Produk),
    Harga_Jual: Number(data.Harga_Jual || 0),
    Status: data.Status || 'Aktif'
  };

  if (obj.Harga_Jual < 0) {
    throw new Error('Harga jual tidak boleh negatif.');
  }

  appendObject_('Produk', obj);
  logActivity_(user, unitId, 'Tambah Produk', obj.Nama_Produk);

  return obj;
}

// ==========================================
// HPP
// ==========================================

function api_getHpp(unitId, productId) {
  const user = currentUser_();
  assertUnitAccess_(user, unitId);

  return rows_('Bahan_HPP').filter(function(r) {
    return String(r.ID_Unit) === String(unitId) &&
      (!productId || String(r.ID_Produk) === String(productId));
  });
}

function api_saveHpp(data) {
  const user = currentUser_();

  const unitId = user.role === 'SUPER_ADMIN'
    ? String(data.ID_Unit || '')
    : user.unitId;

  assertUnitAccess_(user, unitId);

  if (!data.ID_Produk || !data.Komponen_Biaya) {
    throw new Error('Produk dan komponen biaya wajib diisi.');
  }

  const cost = Number(data.Biaya_Per_Porsi);

  if (!(cost >= 0)) {
    throw new Error('Biaya harus berupa angka nol atau lebih.');
  }

  const obj = {
    ID_HPP: nextId_('HPP', 'Bahan_HPP', 'ID_HPP'),
    ID_Unit: unitId,
    ID_Produk: data.ID_Produk,
    Komponen_Biaya: data.Komponen_Biaya,
    Biaya_Per_Porsi: cost
  };

  appendObject_('Bahan_HPP', obj);
  logActivity_(user, unitId, 'Tambah Komponen HPP', data.Komponen_Biaya);

  return obj;
}

// ==========================================
// PENJUALAN
// ==========================================

function api_createSale(data) {
  const user = currentUser_();

  const unitId = user.role === 'SUPER_ADMIN'
    ? String(data.ID_Unit || '')
    : user.unitId;

  assertUnitAccess_(user, unitId);

  if (!data.items || !data.items.length) {
    throw new Error('Keranjang penjualan kosong.');
  }

  const products = rows_('Produk').filter(function(p) {
    return String(p.ID_Unit) === unitId;
  });

  let total = 0;
  let totalHpp = 0;

  const details = data.items.map(function(item) {
    const p = products.find(function(x) {
      return String(x.ID_Produk) === String(item.ID_Produk);
    });

    if (!p || String(p.Status).toLowerCase() !== 'aktif') {
      throw new Error('Produk tidak ditemukan atau tidak aktif.');
    }

    const qty = Number(item.Qty);

    if (!(qty > 0)) {
      throw new Error('Qty harus lebih dari nol.');
    }

    const price = Number(p.Harga_Jual || 0);

    if (!(price > 0)) {
      throw new Error('Harga jual produk ' + p.Nama_Produk + ' belum diisi.');
    }

    const hpp = rows_('Bahan_HPP')
      .filter(function(x) {
        return String(x.ID_Unit) === unitId &&
          String(x.ID_Produk) === String(p.ID_Produk);
      })
      .reduce(function(s, x) {
        return s + Number(x.Biaya_Per_Porsi || 0);
      }, 0);

    const subtotal = qty * price;
    const lineHpp = qty * hpp;

    total += subtotal;
    totalHpp += lineHpp;

    return {
      ID_Detail: nextId_('DTL', 'Detail_Penjualan', 'ID_Detail'),
      ID_Unit: unitId,
      ID_Transaksi: '',
      ID_Produk: p.ID_Produk,
      Qty: qty,
      Harga: price,
      HPP: hpp,
      Total_HPP: lineHpp,
      Subtotal: subtotal
    };
  });

  const paid = Number(data.Bayar || 0);

  if (paid < total) {
    throw new Error('Pembayaran kurang dari total transaksi.');
  }

  const id = nextId_('TRX', 'Penjualan', 'ID_Transaksi');

  appendObject_('Penjualan', {
    ID_Transaksi: id,
    ID_Unit: unitId,
    Tanggal: data.Tanggal
  ? new Date(data.Tanggal + 'T00:00:00')
  : new Date(),
    Metode: data.Metode || 'Tunai',
    Total: total,
    Bayar: paid,
    Kembalian: paid - total,
    Status_Pembayaran: 'Lunas',
    Dibuat_Oleh: user.email
  });

  details.forEach(function(d) {
    d.ID_Transaksi = id;
    appendObject_('Detail_Penjualan', d);
  });

  logActivity_(user, unitId, 'Penjualan', id + ' | Total ' + total + ' | HPP ' + totalHpp);

  return {
    id: id,
    total: total,
    totalHpp: totalHpp,
    profit: total - totalHpp,
    change: paid - total
  };
}

// ==========================================
// PESANAN
// ==========================================

function api_createOrder(data) {
  const user = currentUser_();

  const unitId = user.role === 'SUPER_ADMIN'
    ? String(data.ID_Unit || '')
    : user.unitId;

  assertUnitAccess_(user, unitId);

  if (!data.Pelanggan) {
    throw new Error('Nama pelanggan wajib diisi.');
  }

  const obj = {
    ID_Pesanan: nextId_('ORD', 'Pesanan', 'ID_Pesanan'),
    ID_Unit: unitId,
    Tanggal: data.Tanggal ? new Date(data.Tanggal) : new Date(),
    Pelanggan: data.Pelanggan,
    Kontak: data.Kontak || '',
    Metode: data.Metode || '',
    Catatan: data.Catatan || '',
    Total: Number(data.Total || 0),
    Status: data.Status || 'Baru',
    Dibuat_Oleh: user.email
  };

  appendObject_('Pesanan', obj);
  logActivity_(user, unitId, 'Buat Pesanan', obj.ID_Pesanan);

  return obj;
}

// ==========================================
// PENGELUARAN / KEUANGAN
// ==========================================

function api_createExpense(data) {
  const user = currentUser_();

  const unitId = user.role === 'SUPER_ADMIN'
    ? String(data.ID_Unit || '')
    : user.unitId;

  assertUnitAccess_(user, unitId);

  const amount = Number(data.Jumlah);

  if (!(amount > 0)) {
    throw new Error('Jumlah pengeluaran harus lebih dari nol.');
  }

  const obj = {
    ID_Pengeluaran: nextId_('EXP', 'Pengeluaran', 'ID_Pengeluaran'),
    ID_Unit: unitId,
    Tanggal: data.Tanggal ? new Date(data.Tanggal) : new Date(),
    Kategori: data.Kategori || 'Operasional',
    Keterangan: data.Keterangan || '',
    Jumlah: amount,
    Dibuat_Oleh: user.email
  };

  appendObject_('Pengeluaran', obj);
  logActivity_(user, unitId, 'Tambah Pengeluaran', obj.Keterangan);

  return obj;
}

// ==========================================
// LAPORAN
// ==========================================

function api_report(unitId, from, to) {
  const user = currentUser_();

  if (unitId) {
    assertUnitAccess_(user, unitId);
  }

  const filter = function(r) {
    return !unitId
      ? (user.role === 'SUPER_ADMIN' || String(r.ID_Unit) === user.unitId)
      : String(r.ID_Unit) === unitId;
  };

  const sales = rows_('Penjualan').filter(function(r) {
    return filter(r) && dateIn_(r.Tanggal, from, to);
  });

  const expenses = rows_('Pengeluaran').filter(function(r) {
    return filter(r) && dateIn_(r.Tanggal, from, to);
  });

  return {
    sales: sales,
    expenses: expenses,
    summary: dashboardData_(user, unitId, from, to)
  };
}

function dateIn_(d, from, to) {
  if (!d) return false;

  const x = new Date(d);

  if (from && x < new Date(from)) return false;

  if (to) {
    const e = new Date(to);
    e.setHours(23, 59, 59, 999);

    if (x > e) return false;
  }

  return true;
}

// ==========================================
// TES DATABASE
// ==========================================

function testDatabaseConnection() {
  const spreadsheetId = APP.SPREADSHEET_ID;
  const ss = SpreadsheetApp.openById(spreadsheetId);
  const sheets = ss.getSheets().map(function(sheet) {
    return sheet.getName();
  });

  Logger.log('Koneksi database berhasil!');
  Logger.log('Nama database: ' + ss.getName());
  Logger.log('Daftar sheet: ' + sheets.join(', '));

  return 'Koneksi database berhasil!';
}

// ==========================================
// SETUP AWAL SUPER ADMIN
// ==========================================

function api_setupStatus() {
  try {
    const email = String(Session.getActiveUser().getEmail() || '')
      .toLowerCase().trim();

    const users = rows_('Users');

    const hasSuperAdmin = users.some(function(u) {
      return String(u.Role || '').toUpperCase().trim() === 'SUPER_ADMIN';
    });

    return {
      ok: true,
      setupRequired: !hasSuperAdmin,
      email: email,
      emailDetected: !!email
    };

  } catch (e) {
    return {
      ok: false,
      error: String(e.message || e)
    };
  }
}

function api_setupFirstAdmin(data) {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) {
    throw new Error('Proses sedang berlangsung. Silakan coba kembali.');
  }

  try {
    const email = String(Session.getActiveUser().getEmail() || '')
      .toLowerCase().trim();

    if (!email) {
      throw new Error('Email Google tidak terdeteksi. Periksa pengaturan deployment aplikasi.');
    }

    const name = String(data && data.Nama || '').trim();

    if (name.length < 2 || name.length > 80) {
      throw new Error('Nama harus terdiri dari 2 sampai 80 karakter.');
    }

    const users = rows_('Users');

    const hasSuperAdmin = users.some(function(u) {
      return String(u.Role || '').toUpperCase().trim() === 'SUPER_ADMIN';
    });

    if (hasSuperAdmin) {
      throw new Error('Setup awal sudah pernah dilakukan. Pendaftaran Super Admin ditutup.');
    }

    const sh = db_().getSheetByName('Users');

    if (!sh || sh.getLastColumn() < 1) {
      throw new Error('Sheet Users belum tersedia. Jalankan setupDatabase terlebih dahulu.');
    }

    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];

    const required = [
      'Email', 'Nama', 'Role', 'ID_Unit', 'Status', 'Tanggal_Dibuat'
    ];

    required.forEach(function(h) {
      if (headers.indexOf(h) === -1) {
        throw new Error('Kolom ' + h + ' tidak ditemukan di sheet Users.');
      }
    });

    const existingIndex = users.findIndex(function(u) {
      return String(u.Email || '').toLowerCase().trim() === email;
    });

    const adminData = {
      Email: email,
      Nama: name,
      Role: 'SUPER_ADMIN',
      ID_Unit: '',
      Status: 'Aktif',
      Tanggal_Dibuat: new Date()
    };

    if (existingIndex >= 0) {
      const sheetRow = existingIndex + 2;

      sh.getRange(sheetRow, 1, 1, headers.length).setValues([
        headers.map(function(h) {
          return adminData[h] !== undefined
            ? adminData[h]
            : users[existingIndex][h] || '';
        })
      ]);

    } else {
      appendObject_('Users', adminData);
    }

    SpreadsheetApp.flush();

    return {
      ok: true,
      message: 'Super Admin berhasil dibuat.',
      email: email,
      name: name
    };

  } finally {
    lock.releaseLock();
  }
}

// ==========================================
// MANAJEMEN UNIT BISNIS
// ==========================================

function api_getUnits() {
  const user = currentUser_();

  if (user.role !== 'SUPER_ADMIN') {
    throw new Error('Hanya Super Admin yang dapat mengelola unit bisnis.');
  }

  return rows_('Unit_Bisnis');
}

function api_saveUnit(data) {
  const user = currentUser_();

  if (user.role !== 'SUPER_ADMIN') {
    throw new Error('Akses ditolak. Khusus Super Admin.');
  }

  const name = String(data.Nama_Unit || '').trim();
  const description = String(data.Deskripsi || '').trim();

  if (!name) {
    throw new Error('Nama unit bisnis wajib diisi.');
  }

  const units = rows_('Unit_Bisnis');

  if (units.some(function(u) {
    return String(u.Nama_Unit || '').toLowerCase() === name.toLowerCase();
  })) {
    throw new Error('Nama unit bisnis sudah digunakan.');
  }

  const obj = {
    ID_Unit: nextId_('UNIT', 'Unit_Bisnis', 'ID_Unit'),
    Nama_Unit: name,
    Deskripsi: description,
    Status: 'Aktif',
    Tanggal_Dibuat: new Date()
  };

  appendObject_('Unit_Bisnis', obj);
  logActivity_(user, obj.ID_Unit, 'Tambah Unit Bisnis', name);

  return obj;
}



function api_getUnits() {
  try {
    const user = currentUser_();

    if (!user || !user.email) {
      throw new Error('Pengguna belum login.');
    }

    if (user.role !== 'SUPER_ADMIN') {
      throw new Error('Anda tidak memiliki akses melihat unit bisnis.');
    }

    const units = rows_('Unit_Bisnis') || [];

    // Amankan data tanggal agar bisa dikirim ke halaman aplikasi
    const safeUnits = JSON.parse(JSON.stringify(units));

    // Kembalikan array langsung agar sesuai dengan tampilan
    return safeUnits;

  } catch (error) {
    throw new Error(
      'Gagal mengambil data unit bisnis: ' +
      String(error && error.message ? error.message : error)
    );
  }
}




function api_bootstrap() {
  try {
    const user = currentUser_();

    if (!user || !user.email) {
      throw new Error('Data pengguna tidak ditemukan.');
    }

    let allUnits = rows_('Unit_Bisnis');

    if (!Array.isArray(allUnits)) {
      allUnits = [];
    }

    const units = allUnits.filter(function(u) {
      const status = String(u.Status || '').toLowerCase().trim();

      const bolehAkses =
        user.role === 'SUPER_ADMIN' ||
        String(u.ID_Unit || '') === String(user.unitId || '');

      return status === 'aktif' && bolehAkses;
    });

    // Ubah nilai tanggal dan data lainnya menjadi format JSON aman
    const safeUnits = JSON.parse(JSON.stringify(units));

    return {
      ok: true,
      message: 'Bootstrap berhasil.',
      app: String(APP.NAME || 'Sadaya Group'),
      user: {
        email: String(user.email || ''),
        name: String(user.name || ''),
        role: String(user.role || ''),
        unitId: String(user.unitId || '')
      },
      units: safeUnits
    };

  } catch (error) {
    return {
      ok: false,
      error: String(error && error.message ? error.message : error),
      user: null,
      units: []
    };
  }
}



// ==========================================
// TES API BOOTSTRAP
// Jalankan fungsi ini dari editor Apps Script
// ==========================================

function testApiBootstrap() {
  const result = api_bootstrap();

  Logger.log(JSON.stringify(result));

  return result;
}

function testApiBootstrapWeb() {
  return {
    penanda: 'SADAYA_BOOTSTRAP_V2',
    waktu: new Date().toISOString(),
    hasil: api_bootstrap()
  };
}

function api_updateHpp(data) {
  const user = currentUser_();
  const unitId = user.role === 'SUPER_ADMIN'
    ? String(data.ID_Unit || '')
    : user.unitId;

  assertUnitAccess_(user, unitId);

  if (!data.ID_HPP || !data.ID_Produk || !data.Komponen_Biaya) {
    throw new Error('Data komponen HPP belum lengkap.');
  }

  const cost = Number(data.Biaya_Per_Porsi);
  if (!(cost >= 0)) {
    throw new Error('Biaya harus nol atau lebih.');
  }

  const sheet = db_().getSheetByName('Bahan_HPP');
  const values = sheet.getDataRange().getValues();
  const headers = values[0];

  const idCol = headers.indexOf('ID_HPP');
  const unitCol = headers.indexOf('ID_Unit');

  if (idCol < 0 || unitCol < 0) {
    throw new Error('Kolom ID_HPP atau ID_Unit tidak ditemukan.');
  }

  for (let i = 1; i < values.length; i++) {
    if (
      String(values[i][idCol]) === String(data.ID_HPP) &&
      String(values[i][unitCol]) === unitId
    ) {
      const obj = {
        ID_Produk: data.ID_Produk,
        Komponen_Biaya: data.Komponen_Biaya,
        Biaya_Per_Porsi: cost
      };

      Object.keys(obj).forEach(function(key) {
        const col = headers.indexOf(key);
        if (col >= 0) {
          sheet.getRange(i + 1, col + 1).setValue(obj[key]);
        }
      });

      logActivity_(user, unitId, 'Edit Komponen HPP', data.Komponen_Biaya);
      return {ok: true};
    }
  }

  throw new Error('Komponen HPP tidak ditemukan.');
}


function api_deleteHpp(id) {
  const user = currentUser_();
  const sheet = db_().getSheetByName('Bahan_HPP');
  const values = sheet.getDataRange().getValues();
  const headers = values[0];

  const idCol = headers.indexOf('ID_HPP');
  const unitCol = headers.indexOf('ID_Unit');

  if (idCol < 0 || unitCol < 0) {
    throw new Error('Kolom ID_HPP atau ID_Unit tidak ditemukan.');
  }

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idCol]) === String(id)) {
      const unitId = String(values[i][unitCol]);
      assertUnitAccess_(user, unitId);

      sheet.deleteRow(i + 1);
      logActivity_(user, unitId, 'Hapus Komponen HPP', String(id));

      return {ok: true};
    }
  }

  throw new Error('Komponen HPP tidak ditemukan.');
}
