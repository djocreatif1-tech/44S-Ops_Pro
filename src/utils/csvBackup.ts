// Owner-only Database CSV Backup Utility
// Exports all centralized Google Spreadsheet datasets into clean, Excel-ready UTF-8 CSV files.

export interface BackupTableDef {
  key: string;
  label: string;
  group: 'Operasional & Armada' | 'Keuangan & Kas' | 'Inventaris & Bengkel' | 'Master Referensi' | 'Keamanan & Audit';
  fileName: string;
}

export const BACKUP_TABLE_DEFS: BackupTableDef[] = [
  // Operasional & Armada
  { key: 'vehicles', label: 'Armada Kendaraan', group: 'Operasional & Armada', fileName: 'armada_kendaraan' },
  { key: 'taxes', label: 'Pajak & Legalitas (STNK/KIR)', group: 'Operasional & Armada', fileName: 'pajak_legalitas' },
  { key: 'fuelLogs', label: 'Konsumsi BBM Solar', group: 'Operasional & Armada', fileName: 'konsumsi_bbm_solar' },
  { key: 'tripSheets', label: 'Trip Sheet & Surat Jalan', group: 'Operasional & Armada', fileName: 'trip_sheet_surat_jalan' },
  { key: 'timesheets', label: 'Laporan Time Sheet', group: 'Operasional & Armada', fileName: 'laporan_time_sheet' },
  { key: 'drivers', label: 'Data Karyawan Driver & SIM', group: 'Operasional & Armada', fileName: 'data_driver_sim' },

  // Keuangan & Kas
  { key: 'finances', label: 'Buku Kas Operasional', group: 'Keuangan & Kas', fileName: 'buku_kas_operasional' },
  { key: 'pocketFlows', label: 'Arus Kas Saku Driver', group: 'Keuangan & Kas', fileName: 'arus_kas_saku_driver' },
  { key: 'equipmentFlows', label: 'Arus Kas Peralatan', group: 'Keuangan & Kas', fileName: 'arus_kas_peralatan' },
  { key: 'accounts', label: 'Rekening & Kas Perusahaan', group: 'Keuangan & Kas', fileName: 'rekening_kas_perusahaan' },
  { key: 'companyDeposits', label: 'Deposit Perusahaan Rekanan', group: 'Keuangan & Kas', fileName: 'deposit_perusahaan' },
  { key: 'depositTopUps', label: 'Riwayat Top-Up Deposit', group: 'Keuangan & Kas', fileName: 'riwayat_topup_deposit' },
  { key: 'depositRequests', label: 'Pengajuan Dana Deposit', group: 'Keuangan & Kas', fileName: 'pengajuan_dana_deposit' },

  // Inventaris & Bengkel
  { key: 'maintenance', label: 'Perawatan Rutin Bengkel', group: 'Inventaris & Bengkel', fileName: 'perawatan_rutin_bengkel' },
  { key: 'sparepartInventory', label: 'Stok Gudang Sparepart', group: 'Inventaris & Bengkel', fileName: 'stok_sparepart' },
  { key: 'sparepartMovements', label: 'Mutasi Stok Sparepart', group: 'Inventaris & Bengkel', fileName: 'mutasi_sparepart' },

  // Master Referensi
  { key: 'adminStaff', label: 'Staf Administrasi & Gudang', group: 'Master Referensi', fileName: 'master_staf_admin' },
  { key: 'suppliers', label: 'Supplier Peralatan & Part', group: 'Master Referensi', fileName: 'master_supplier' },
  { key: 'expenseCategories', label: 'Jenis Pos Pengeluaran', group: 'Master Referensi', fileName: 'master_pos_pengeluaran' },
  { key: 'paymentMethods', label: 'Metode Pembayaran', group: 'Master Referensi', fileName: 'master_metode_pembayaran' },
  { key: 'serviceTypes', label: 'Jenis Servis Bengkel', group: 'Master Referensi', fileName: 'master_jenis_servis' },
  { key: 'simClasses', label: 'Golongan SIM Pengemudi', group: 'Master Referensi', fileName: 'master_golongan_sim' },
  { key: 'nonRentalCategories', label: 'Kategori Pemasukan Non-Sewa', group: 'Master Referensi', fileName: 'master_non_sewa' },

  // Keamanan & Audit
  { key: 'users', label: 'Akun Pengguna & Hak Akses', group: 'Keamanan & Audit', fileName: 'akun_pengguna_rbac' },
  { key: 'auditLogs', label: 'Log Audit Aktivitas', group: 'Keamanan & Audit', fileName: 'log_audit_aktivitas' }
];

const SENSITIVE_FIELDS = new Set(['password', 'pin', 'rawJson', 'allowedModulesJson']);

function sanitizeCellValue(raw: unknown, key?: string): string {
  if (key && (key === 'password' || key === 'pin')) return '***';
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'boolean') return raw ? 'YA' : 'TIDAK';
  if (typeof raw === 'number') return Number.isFinite(raw) ? String(raw) : '';
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.startsWith('data:image/') || trimmed.startsWith('data:application/pdf')) {
      return '[Lampiran Tersimpan di Database]';
    }
    // Guard against spreadsheet formula injection when opened in Excel/Sheets
    if (/^[=+\-@\t\r]/.test(trimmed)) {
      return `'${trimmed}`;
    }
    return trimmed;
  }
  if (Array.isArray(raw)) {
    return raw
      .map(item => (typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item ?? '')))
      .filter(Boolean)
      .join(', ');
  }
  try {
    return JSON.stringify(raw);
  } catch {
    return String(raw);
  }
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function collectColumns(rows: Record<string, any>[]): string[] {
  const colSet = new Set<string>();
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    for (const key of Object.keys(row)) {
      if (SENSITIVE_FIELDS.has(key)) continue;
      colSet.add(key);
    }
  }
  const cols = Array.from(colSet);
  const priority = ['id', 'date', 'departureDate', 'tripNumber', 'nopol', 'name', 'username', 'role', 'category', 'type', 'amount', 'totalCost', 'totalAmount', 'status'];
  const trailing = ['notes', 'createdAt', 'CreatedAt', 'updatedAt', 'UpdatedAt'];
  return cols.sort((a, b) => {
    const pa = priority.indexOf(a);
    const pb = priority.indexOf(b);
    if (pa !== -1 && pb !== -1) return pa - pb;
    if (pa !== -1) return -1;
    if (pb !== -1) return 1;
    const ta = trailing.indexOf(a);
    const tb = trailing.indexOf(b);
    if (ta !== -1 && tb !== -1) return ta - tb;
    if (ta !== -1) return 1;
    if (tb !== -1) return -1;
    return a.localeCompare(b);
  });
}

export function getTableRows(allAppData: Record<string, any> | null | undefined, key: string): Record<string, any>[] {
  if (!allAppData || typeof allAppData !== 'object') return [];
  const raw = allAppData[key];
  return Array.isArray(raw) ? raw.filter(item => item && typeof item === 'object') : [];
}

export function buildSingleTableCsv(rows: Record<string, any>[], includeBom = true): string {
  const bom = includeBom ? '\uFEFF' : '';
  if (!rows || rows.length === 0) {
    return `${bom}Keterangan\r\n"Tidak ada data pada tabel ini"\r\n`;
  }
  const columns = collectColumns(rows);
  const headerLine = columns.map(escapeCsvCell).join(',');
  const dataLines = rows.map(row =>
    columns
      .map(col => escapeCsvCell(sanitizeCellValue(row[col], col)))
      .join(',')
  );
  return `${bom}${headerLine}\r\n${dataLines.join('\r\n')}\r\n`;
}

export function buildCombinedDatabaseCsv(
  allAppData: Record<string, any>,
  selectedKeys: string[]
): { csv: string; totalTables: number; totalRows: number } {
  const timestamp = new Date().toLocaleString('id-ID');
  const lines: string[] = [
    escapeCsvCell('BACKUP DATABASE LENGKAP - 44S Ops_pro'),
    `Waktu Backup,${escapeCsvCell(timestamp)}`,
    `Jumlah Modul,${selectedKeys.length}`,
    ''
  ];

  let totalRows = 0;
  let totalTables = 0;

  for (const def of BACKUP_TABLE_DEFS) {
    if (!selectedKeys.includes(def.key)) continue;
    const rows = getTableRows(allAppData, def.key);
    totalTables += 1;
    totalRows += rows.length;
    lines.push(escapeCsvCell(`=== ${def.label.toUpperCase()} (${rows.length} Baris) ===`));
    if (rows.length === 0) {
      lines.push('"Tidak ada data"');
    } else {
      const cols = collectColumns(rows);
      lines.push(cols.map(escapeCsvCell).join(','));
      for (const row of rows) {
        lines.push(cols.map(col => escapeCsvCell(sanitizeCellValue(row[col], col))).join(','));
      }
    }
    lines.push('');
  }

  return {
    csv: `\uFEFF${lines.join('\r\n')}`,
    totalTables,
    totalRows
  };
}

export function getBackupTimestampSlug(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildFullJsonSnapshot(allAppData: Record<string, any>): {
  json: string;
  totalTables: number;
  totalRows: number;
} {
  const data: Record<string, any[]> = {};
  let totalTables = 0;
  let totalRows = 0;

  for (const def of BACKUP_TABLE_DEFS) {
    const rows = getTableRows(allAppData, def.key);
    data[def.key] = rows;
    totalTables += 1;
    totalRows += rows.length;
  }

  const payload = {
    app: '44S Ops_pro',
    format: 'niagahoster-mysql-snapshot-v1',
    exportedAt: new Date().toISOString(),
    totalTables,
    totalRows,
    data
  };

  return {
    json: JSON.stringify(payload, null, 2),
    totalTables,
    totalRows
  };
}

export function triggerJsonDownload(filename: string, jsonContent: string): void {
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
