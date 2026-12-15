function setupDatabase() {
  const ss = db_();
  Object.keys(APP.SHEETS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const headers = APP.SHEETS[name];
    const current = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), headers.length)).getValues()[0];
    headers.forEach((h, i) => {
      if (current.indexOf(h) === -1) {
        const emptyCol = current.findIndex(v => v === '' || v === null);
        const col = emptyCol >= 0 ? emptyCol + 1 : sh.getLastColumn() + 1;
        sh.getRange(1, col).setValue(h);
        current[col - 1] = h;
      }
    });
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold');
  });
  seedRoleAccess_();
  return {ok:true, message:'Database siap. Periksa sheet Unit_Bisnis dan Users.'};
}

function seedRoleAccess_() {
  const sh = db_().getSheetByName('Role_Akses');
  if (sh.getLastRow() > 1) return;
  const rows = [
    ['SUPER_ADMIN','*',true,true,true,true],
    ['ADMIN_UNIT','*',true,true,true,false],
    ['KASIR','Penjualan',true,true,false,false],
    ['KASIR','Pesanan',true,true,true,false],
    ['FINANCE','Keuangan',true,true,true,false],
    ['FINANCE','Laporan',true,false,false,false],
    ['VIEWER','*',true,false,false,false]
  ];
  sh.getRange(2,1,rows.length,rows[0].length).setValues(rows);
}

function rows_(sheetName) {
  const sh = db_().getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 2) return [];
  const values = sh.getDataRange().getValues();
  const headers = values.shift();
  return values.filter(r => r.some(v => v !== '' && v !== null)).map(r => {
    const o = {};
    headers.forEach((h,i) => o[h] = r[i]);
    return o;
  });
}

function appendObject_(sheetName, obj) {
  const sh = db_().getSheetByName(sheetName);
  const headers = sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0];
  sh.appendRow(headers.map(h => obj[h] === undefined ? '' : obj[h]));
}

function nextId_(prefix, sheetName, idField) {
  const vals = rows_(sheetName).map(r => String(r[idField] || ''));
  let max = 0;
  vals.forEach(v => {
    const n = Number(v.replace(prefix,''));
    if (v.indexOf(prefix) === 0 && Number.isFinite(n)) max = Math.max(max,n);
  });
  return prefix + String(max + 1).padStart(5,'0');
}
