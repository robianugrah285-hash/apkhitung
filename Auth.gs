function currentUser_() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase().trim();
  if (!email) throw new Error('Email Google tidak terdeteksi. Periksa pengaturan deployment dan gunakan akun Google yang diizinkan.');
  const user = rows_('Users').find(u =>
    String(u.Email || '').toLowerCase().trim() === email &&
    String(u.Status || '').toLowerCase() === 'aktif'
  );
  if (!user) throw new Error('Akun belum terdaftar atau tidak aktif. Hubungi Super Admin.');
  if (APP.ROLES.indexOf(String(user.Role)) < 0) throw new Error('Role pengguna tidak valid.');
  return {email, name:user.Nama || email, role:String(user.Role), unitId:String(user.ID_Unit || '')};
}

function canAccessUnit_(user, unitId) {
  if (user.role === 'SUPER_ADMIN') return true;
  return user.unitId && user.unitId === String(unitId);
}

function assertUnitAccess_(user, unitId) {
  if (!canAccessUnit_(user, unitId)) throw new Error('Anda tidak memiliki akses ke unit bisnis ini.');
}

function logActivity_(user, unitId, action, detail) {
  appendObject_('Log_Aktivitas', {
    ID_Log: nextId_('LOG','Log_Aktivitas','ID_Log'),
    ID_Unit: unitId || '',
    Waktu: new Date(),
    Pengguna: user.email,
    Aktivitas: action,
    Keterangan: detail || ''
  });
}
