/**
 * ============================================================================
 * 2. FILE: Setup.gs
 * 44S Ops_pro Enterprise - Database Initializer & Cell Quota Optimizer
 * (AMAN DATA RIIL — KONEKSI TERPUSAT SpreadsheetApp.openById)
 * ============================================================================
 * Fungsi Utama Setup.gs:
 * 1. setupDatabase()                : Menyiapkan struktur 27 Sheet Utama & Master Referensi tanpa menghapus data yang sudah ada.
 * 2. optimizeAllDatabaseSheets()    : Memangkas baris/kolom kosong di bawah data terakhir (Hemat Kuota 10 Juta Sel).
 * 3. getDatabaseHealthReport()      : Mengukur pemakaian sel database & performa anti-lemot.
 * 4. setupDailyTrigger()            : Mengaktifkan cron job harian (jam 07:00 WIB) untuk kompresi sel kosong & alarm pajak.
 * ============================================================================
 */

function onOpen() {
  try {
    var ui = SpreadsheetApp.getUi();
    ui.createMenu('🚛 44S Ops_pro Admin')
      .addItem('1. Inisialisasi Struktur 27 Sheet Database & Master Referensi (Aman Data)', 'setupDatabase')
      .addItem('2. Optimasi & Pangkas Sel Kosong (Anti-Lemot)', 'optimizeAllDatabaseSheets')
      .addSeparator()
      .addItem('3. Cek Kesehatan & Kuota Sel Database', 'showDatabaseHealthDialog')
      .addItem('4. Aktifkan Trigger Optimasi & Alarm Harian', 'setupDailyTrigger')
      .addToUi();
  } catch (ignore) {}
}

/**
 * 1. INISIALISASI STRUKTUR 27 SHEET UTAMA & MASTER REFERENSI (TANPA MENGHAPUS DATA YANG SUDAH ADA)
 */
function setupDatabase(explicitSpreadsheetId) {
  var ss = typeof getPrimarySpreadsheet === 'function'
    ? getPrimarySpreadsheet(explicitSpreadsheetId)
    : SpreadsheetApp.openById(explicitSpreadsheetId || PropertiesService.getScriptProperties().getProperty('PRIMARY_SPREADSHEET_ID'));
  ensureAllSheetsReady(ss);

  for (var key in SHEETS) {
    var sheetName = SHEETS[key];
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) continue;

    var headers = SHEET_SCHEMAS[sheetName];
    if (headers && headers.length > 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#0f172a')
        .setFontColor('#ffffff');
      sheet.setFrozenRows(1);
      compactSheetCells(sheet, 15, headers.length);
    }
  }

  var defaultSheet = ss.getSheetByName('Sheet1') || ss.getSheetByName(' Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
    try { ss.deleteSheet(defaultSheet); } catch (ignore) {}
  }

  invalidateFastCache();
  return {
    status: 'success',
    spreadsheetId: ss.getId(),
    message: '27 Sheet Database 44S Ops_pro (termasuk ReceiptVault Hemat Penyimpanan) siap digunakan (Data yang ada tetap aman).',
    health: getDatabaseHealthReport(explicitSpreadsheetId)
  };
}

/**
 * Alias kompatibilitas untuk setupCompleteFleetOpsDatabase()
 */
function setupCompleteFleetOpsDatabase(explicitSpreadsheetId) {
  return setupDatabase(explicitSpreadsheetId);
}

/**
 * 2. OPTIMASI & PENGHEMATAN SEL KOSONG DATABASE (ANTI-LEMOT)
 */
function optimizeAllDatabaseSheets(explicitSpreadsheetId) {
  var ss = typeof getPrimarySpreadsheet === 'function'
    ? getPrimarySpreadsheet(explicitSpreadsheetId)
    : SpreadsheetApp.openById(explicitSpreadsheetId || PropertiesService.getScriptProperties().getProperty('PRIMARY_SPREADSHEET_ID'));
  var sheets = ss.getSheets();
  var trimmedRowsTotal = 0;
  var trimmedColsTotal = 0;

  for (var i = 0; i < sheets.length; i++) {
    var sheet = sheets[i];
    var maxR = sheet.getMaxRows();
    var lastR = Math.max(sheet.getLastRow(), 1);
    var keepR = Math.max(lastR + 5, 10);

    if (maxR > keepR) {
      var delR = maxR - keepR;
      sheet.deleteRows(keepR + 1, delR);
      trimmedRowsTotal += delR;
    }

    var maxC = sheet.getMaxColumns();
    var lastC = Math.max(sheet.getLastColumn(), 6);
    if (maxC > lastC) {
      var delC = maxC - lastC;
      sheet.deleteColumns(lastC + 1, delC);
      trimmedColsTotal += delC;
    }
  }

  invalidateFastCache();
  return {
    status: 'success',
    trimmedRows: trimmedRowsTotal,
    trimmedCols: trimmedColsTotal,
    health: getDatabaseHealthReport(explicitSpreadsheetId)
  };
}

function getDatabaseHealthReport(explicitSpreadsheetId) {
  var ss = typeof getPrimarySpreadsheet === 'function'
    ? getPrimarySpreadsheet(explicitSpreadsheetId)
    : SpreadsheetApp.openById(explicitSpreadsheetId || PropertiesService.getScriptProperties().getProperty('PRIMARY_SPREADSHEET_ID'));
  var sheets = ss.getSheets();
  var totalCellsAllocated = 0;
  var totalActiveRows = 0;
  var sheetStats = [];

  for (var i = 0; i < sheets.length; i++) {
    var sh = sheets[i];
    var cells = sh.getMaxRows() * sh.getMaxColumns();
    var rows = Math.max(sh.getLastRow() - 1, 0);
    totalCellsAllocated += cells;
    totalActiveRows += rows;
    sheetStats.push({
      name: sh.getName(),
      records: rows,
      allocatedCells: cells
    });
  }

  var maxQuota = 10000000;
  var usagePercent = ((totalCellsAllocated / maxQuota) * 100).toFixed(4);

  return {
    status: 'success',
    totalSheets: sheets.length,
    totalActiveRecords: totalActiveRows,
    totalCellsAllocated: totalCellsAllocated,
    quotaLimit: maxQuota,
    usagePercent: usagePercent + '%',
    performanceStatus: totalCellsAllocated < 250000 ? 'SANGAT CEPAT (GRANULAR SINGLE-ROW CRUD)' : 'OPTIMAL',
    sheets: sheetStats
  };
}

function showDatabaseHealthDialog() {
  var rep = getDatabaseHealthReport();
  var msg = 'Status Performa: ' + rep.performanceStatus + '\n' +
            'Total Tabel Aktif: ' + rep.totalSheets + ' Sheet\n' +
            'Total Baris Data Riil: ' + rep.totalActiveRecords + ' Record\n' +
            'Pemakaian Sel: ' + rep.totalCellsAllocated + ' / 10.000.000 (' + rep.usagePercent + ')';
  try {
    SpreadsheetApp.getUi().alert('📊 Kesehatan Database 44S Ops_pro', msg, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (ignore) {
    Logger.log(msg);
  }
}

function setupDailyTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    var fn = triggers[i].getHandlerFunction();
    if (fn === 'dailyMaintenanceAndAlarmJob') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }

  ScriptApp.newTrigger('dailyMaintenanceAndAlarmJob')
    .timeBased()
    .atHour(7)
    .everyDays(1)
    .create();

  return { status: 'success', message: 'Trigger Harian (07:00 WIB) untuk Optimasi Sel Kosong & Alarm Pajak aktif.' };
}

function dailyMaintenanceAndAlarmJob() {
  optimizeAllDatabaseSheets();
  checkAndSendOperationalAlarms();
}
