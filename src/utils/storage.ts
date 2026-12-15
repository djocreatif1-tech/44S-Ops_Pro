import {
  Vehicle,
  TaxRecord,
  FuelLog,
  OperationalFinance,
  DriverTimesheet,
  MaintenanceRecord,
  Driver,
  GoogleSheetsConfig,
  FinancialAccount,
  NotificationConfig,
  NonRentalIncomeCategory,
  PaymentMethod,
  ServiceTypeReference,
  SimClassReference,
  UserRole,
  UserAccount,
  ActivityLog,
  AuthSession,
  CompanyDeposit,
  EquipmentCashFlow,
  DriverPocketCashFlow,
  TripSheet,
  EquipmentSupplier,
  ExpenseCategoryReference,
  AdminStaff,
  DepositTopUpRecord,
  CompanyDepositRequest,
  SparepartInventoryItem,
  SparepartStockMovement
} from '../types';
import { compressImageDataUrl, isBrokenAttachmentRef } from './imageCompressor';

import {
  DUMMY_RECORD_IDS,
  INITIAL_VEHICLES,
  INITIAL_TAX_RECORDS,
  INITIAL_FUEL_LOGS,
  INITIAL_FINANCES,
  INITIAL_TIMESHEETS,
  INITIAL_MAINTENANCE,
  INITIAL_DRIVERS,
  DEFAULT_SHEETS_CONFIG,
  INITIAL_ACCOUNTS,
  DEFAULT_NOTIFICATION_CONFIG,
  INITIAL_NON_RENTAL_CATEGORIES,
  INITIAL_PAYMENT_METHODS,
  INITIAL_SERVICE_TYPES,
  INITIAL_SIM_CLASSES,
  INITIAL_USER_ACCOUNTS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_COMPANY_DEPOSITS,
  INITIAL_EQUIPMENT_CASH_FLOWS,
  INITIAL_DRIVER_POCKET_FLOWS,
  INITIAL_TRIP_SHEETS,
  INITIAL_EQUIPMENT_SUPPLIERS,
  INITIAL_EXPENSE_CATEGORIES,
  INITIAL_ADMIN_STAFF,
  INITIAL_DEPOSIT_TOPUP_RECORDS,
  INITIAL_DEPOSIT_REQUESTS,
  INITIAL_SPAREPART_INVENTORY,
  INITIAL_SPAREPART_MOVEMENTS
} from '../data/initialData';

const STORAGE_KEYS = {
  VEHICLES: 'fleetops_vehicles_v1',
  TAXES: 'fleetops_taxes_v1',
  FUEL_LOGS: 'fleetops_fuel_logs_v1',
  FINANCES: 'fleetops_finances_v1',
  TIMESHEETS: 'fleetops_timesheets_v1',
  MAINTENANCE: 'fleetops_maintenance_v1',
  DRIVERS: 'fleetops_drivers_v1',
  CONFIG: 'fleetops_gas_config_v1',
  ACCOUNTS: 'fleetops_accounts_v1',
  NOTIF_CONFIG: 'fleetops_notif_config_v1',
  NON_RENTAL_CATEGORIES: 'fleetops_non_rental_cats_v1',
  PAYMENT_METHODS: 'fleetops_payment_methods_v1',
  SERVICE_TYPES: 'fleetops_service_types_v1',
  SIM_CLASSES: 'fleetops_sim_classes_v1',
  COMPANY_DEPOSITS: 'fleetops_company_deposits_v1',
  USER_ROLE: 'fleetops_user_role_v1',
  USERS: 'fleetops_users_v1',
  LOGS: 'fleetops_activity_logs_v1',
  AUTH_SESSION: 'fleetops_auth_session_v1',
  IS_LOCKED: 'fleetops_is_locked_v1',
  EQUIPMENT: 'fleetops_equipment_v1',
  POCKET_FLOWS: 'fleetops_pocket_flows_v1',
  TRIP_SHEETS: 'fleetops_trip_sheets_v1',
  EQUIPMENT_SUPPLIERS: 'fleetops_suppliers_v1',
  EXPENSE_CATEGORIES: 'fleetops_expense_categories_v1',
  ADMIN_STAFF: 'fleetops_admin_staff_v1',
  DEPOSIT_TOPUP_HISTORY: 'fleetops_deposit_topups_v1',
  DEPOSIT_REQUESTS: 'fleetops_deposit_requests_v1',
  SPAREPART_INVENTORY: 'fleetops_sparepart_inventory_v1',
  SPAREPART_MOVEMENTS: 'fleetops_sparepart_movements_v1',
  LAST_TAB: 'fleetops_last_tab_v1'
};

const FIELD_ALIAS_MAP: Record<string, string[]> = {
  id: ['id', 'idunit', 'idpajak', 'idlog', 'idtransaksi', 'idtimesheet', 'idservis', 'idsupir', 'idakun', 'iddata', 'idkendaraan', 'idrecord', 'kodeid', 'rowid', '_id', 'no'],
  nopol: ['nopol', 'nopolisi', 'nopoli', 'nomorpolisi', 'platenumber', 'plat', 'noplat', 'unit', 'platnomor', 'kendaraan'],
  brand: ['brand', 'merkmodel', 'merk', 'merek', 'merktipe', 'merkkendaraan', 'pabrikan'],
  model: ['model', 'seri', 'varian', 'tipemodel'],
  type: ['type', 'tipekendaraan', 'tipe', 'jenis', 'jenisarmada', 'jeniskendaraan', 'kategoriarmada'],
  year: ['year', 'tahun', 'tahunrakitan', 'tahunpembuatan', 'thn'],
  fuelType: ['fueltype', 'bahanbakar', 'jenisbbm', 'bbm'],
  chassisNumber: ['chassisnumber', 'norangka', 'nomorrangka', 'rangka'],
  engineNumber: ['enginenumber', 'nomesin', 'nomormesin', 'mesin'],
  ownerCompany: ['ownercompany', 'companyname', 'perusahaan', 'pemilik', 'perusahaanaset', 'pemilikperusahaanaset', 'pt', 'namaperusahaan'],
  companyName: ['companyname', 'ownercompany', 'perusahaan', 'namaperusahaan', 'pt', 'pemilik'],
  assignedDriver: ['assigneddriver', 'supirtetap', 'drivername', 'supir', 'pengemudi', 'pengemudiutama', 'namasupir'],
  driverPhone: ['driverphone', 'nohpsupir', 'nowhatsapphp', 'nohpsupirtetap', 'teleponsupir', 'hpsupir'],
  driverName: ['drivername', 'assigneddriver', 'supir', 'pengemudi', 'namasupir', 'namadriver', 'namalengkap'],
  currentOdometer: ['currentodometer', 'odometerterkinikm', 'odometer', 'lastodometer', 'km', 'odometerterkini', 'odometersaatini'],
  odometer: ['odometer', 'odometersaatini', 'currentodometer', 'lastodometer', 'km', 'odometerterkinikm'],
  capacityTon: ['capacityton', 'kapasitaston', 'kapasitas', 'tonase', 'capacity', 'dayaangkut'],
  targetKmPerLiter: ['targetkmperliter', 'targetkmliter', 'kmliter', 'rasio', 'targetbbm'],
  status: ['status', 'statusoperasi', 'statusvalidasi', 'statustugas', 'statusdata'],
  stnk1YearDate: ['stnk1yeardate', 'jatuhtempopajak1thn', 'stnk1thn', 'pajakstnk1thn', 'stnk', 'pajak1thn'],
  stnk5YearDate: ['stnk5yeardate', 'jatuhtempoplat5thn', 'stnk5thn', 'plat5thn', 'pajak5thn'],
  kirDate: ['kirdate', 'jatuhtempokir', 'kir', 'ujikir', 'ujikirdishub'],
  notes: ['notes', 'catatan', 'keterangan', 'catatanservis', 'deskripsi'],
  documentType: ['documenttype', 'jenisdokumen', 'taxtype', 'jenispajak'],
  dueDate: ['duedate', 'tanggaljatuhtempo', 'jatuhtempo', 'tgljatuhtempo'],
  lastPaymentDate: ['lastpaymentdate', 'tglbayarterakhir', 'paiddate', 'tanggalbayar', 'tglbayar'],
  amount: ['amount', 'estimasibiayarp', 'jumlahrp', 'totalbiayarp', 'estimatedcost', 'totalcost', 'totalamount', 'nominal', 'biaya', 'cost'],
  penaltyAmount: ['penaltyamount', 'dendarp', 'denda'],
  agentOrSamsat: ['agentorsamsat', 'samsatlokasikir', 'samsat', 'lokasikir'],
  volumeLiters: ['volumeliters', 'volumeliter', 'liters', 'liter', 'volume'],
  pricePerLiter: ['priceperliter', 'hargaperliterrp', 'hargaperliter', 'hargabbm'],
  totalCost: ['totalcost', 'totalbiayarp', 'totalbiaya', 'biayatotal'],
  fuelStation: ['fuelstation', 'spbulokasi', 'stationname', 'spbu'],
  date: ['date', 'tanggal', 'tanggalservis', 'tgl'],
  equipmentName: ['equipmentname', 'itemname', 'namaalat', 'namabarang'],
  quantity: ['quantity', 'qty', 'jumlah'],
  suratJalanNumber: ['suratjalannumber', 'donumber', 'nosuratjalan', 'nodo'],
  tripNumber: ['tripnumber', 'tripcode', 'kodetrip', 'kodetripdo'],
  departureDate: ['departuredate', 'date', 'tanggal', 'tglberangkat'],
  originLocation: ['originlocation', 'asalorigin', 'origin', 'asal', 'lokasimuatan'],
  destinationLocation: ['destinationlocation', 'tujuandestination', 'destination', 'tujuan', 'lokasibongkar'],
  totalPocketDisbursed: ['totalpocketdisbursed', 'totalpocketmoney', 'totalgiven', 'uangsaku'],
  actualTripExpense: ['actualtripexpense', 'realizedexpense', 'actualexpense', 'realisasi'],
  totalGiven: ['totalgiven', 'totalpocketmoney', 'amount', 'nominalcair'],
  actualExpense: ['actualexpense', 'realizedexpense', 'realisasi'],
  partCode: ['partcode', 'kodepart', 'kodesparepart'],
  partName: ['partname', 'namapart', 'namasparepart'],
  stockQty: ['stockqty', 'stok', 'qty'],
  name: ['name', 'fullname', 'nama', 'namalengkap', 'namasuppliertoko', 'namajenispengeluaran', 'namametodepembayaran', 'namapekerjaanservis', 'namagolongansim', 'namapemasukannonsewa'],
  phone: ['phone', 'nowhatsapphp', 'nohp', 'telepon', 'whatsapp', 'noteleponwa'],
  simType: ['simtype', 'golongansim', 'simclass', 'jenissim'],
  simExpiryDate: ['simexpirydate', 'masaberlakusim', 'simexpiry', 'expirysim'],
  assignedVehicle: ['assignedvehicle', 'unitpegangan', 'armadapegangan'],
  nikOrNip: ['nikornip', 'niknip', 'nip', 'nik'],
  jobTitle: ['jobtitle', 'jabatan'],
  department: ['department', 'departemen', 'divisi'],
  email: ['email', 'surel'],
  address: ['address', 'alamat'],
  joinDate: ['joindate', 'tanggalbergabung', 'tglgabung'],
  code: ['code', 'kodesupplier', 'kodepengeluaran', 'kodemetode', 'kodeservis', 'kodesim', 'kodekategori'],
  category: ['category', 'kategori', 'kategoriservis'],
  contactPerson: ['contactperson', 'pickontak', 'pic', 'picname'],
  bankName: ['bankname', 'bank', 'bankpenyedia'],
  accountNumber: ['accountnumber', 'norekening', 'nomorrekening'],
  paymentTerms: ['paymentterms', 'terminpembayaran', 'termin'],
  group: ['group', 'kelompokgrup', 'kelompok', 'grup'],
  defaultAmount: ['defaultamount', 'plafonstandarbiayarp', 'tarifacuanrp', 'plafon', 'tarifacuan'],
  defaultAccountId: ['defaultaccountid', 'idrekeningdefault'],
  defaultAccountName: ['defaultaccountname', 'namarekeningdefault'],
  defaultIntervalKm: ['defaultintervalkm', 'intervalkm'],
  defaultIntervalDays: ['defaultintervaldays', 'intervalhari'],
  estimatedCost: ['estimatedcost', 'estimasibiayarp'],
  vehicleClassification: ['vehicleclassification', 'klasifikasikendaraan'],
  minAge: ['minage', 'usiaminimal'],
  validityYears: ['validityyears', 'masaberlakuthn'],
  permittedVehicles: ['permittedvehicles', 'armadadiizinkan'],
  transferProofNumber: ['transferproofnumber', 'nobuktitransfer'],
  bankAccountId: ['bankaccountid', 'idrekeningtujuan'],
  bankAccountName: ['bankaccountname', 'namarekeningtujuan'],
  requestNumber: ['requestnumber', 'nopengajuan'],
  requestDate: ['requestdate', 'tanggalpengajuan'],
  purpose: ['purpose', 'keperluan'],
  applicantName: ['applicantname', 'pemohonpic', 'pemohon'],
  applicantPhone: ['applicantphone', 'nohppemohon'],
  urgencyLevel: ['urgencylevel', 'urgensi'],
  approvedBy: ['approvedby', 'disetujuioleh']
};

const DATE_FIELDS = [
  'stnk1YearDate',
  'stnk5YearDate',
  'kirDate',
  'insuranceDate',
  'dueDate',
  'lastPaymentDate',
  'date',
  'serviceDate',
  'nextServiceDate',
  'departureDate',
  'simExpiryDate',
  'joinDate',
  'requestDate'
];

export function normalizeSingleRecord(raw: any, index: number, prefix = 'REC'): any {
  if (!raw || typeof raw !== 'object') return null;

  const workingRaw: Record<string, any> = { ...raw };

  // 0. Strip corrupted ghost vehicle placeholder fields from earlier un-normalized syncs
  if (workingRaw.nopol === '-' && workingRaw.brand === '-') {
    delete workingRaw.nopol;
    delete workingRaw.brand;
    if (workingRaw.type === 'Truck' || workingRaw.type === 'Dump Truck') delete workingRaw.type;
    if (workingRaw.year === 2026) delete workingRaw.year;
    if (workingRaw.currentOdometer === 0) delete workingRaw.currentOdometer;
    if (workingRaw.assignedDriver === '-') delete workingRaw.assignedDriver;
    if (workingRaw.capacityTon === 10) delete workingRaw.capacityTon;
    if (typeof workingRaw.id === 'string' && /^(VH|VEHI|REC)-ROW-\d+/i.test(workingRaw.id)) {
      delete workingRaw.id;
    }
  }

  // 1. Check if any property value in the row is a full JSON object string (e.g., rawJson under any header name)
  let embeddedJson: Record<string, any> | null = null;
  for (const val of Object.values(workingRaw)) {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.length > 10 && trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            embeddedJson = { ...(embeddedJson || {}), ...parsed };
          }
        } catch {
          // ignore non-json
        }
      }
    }
  }

  let merged: Record<string, any>;
  if (embeddedJson) {
    // Use embeddedJson as the authoritative record so misaligned Indonesian headers do not corrupt fields
    merged = { ...embeddedJson };
    const col1Id =
      workingRaw.id ||
      workingRaw['ID Unit'] ||
      workingRaw['ID Pajak'] ||
      workingRaw['ID Log'] ||
      workingRaw['ID Transaksi'] ||
      workingRaw['ID Timesheet'] ||
      workingRaw['ID Servis'] ||
      workingRaw['ID Supir'] ||
      workingRaw['ID Akun'];
    if (!merged.id && col1Id) merged.id = col1Id;
    if ((!merged.nopol || merged.nopol === '-') && workingRaw['No. Polisi'] && workingRaw['No. Polisi'] !== 'expense' && workingRaw['No. Polisi'] !== 'income') {
      merged.nopol = workingRaw['No. Polisi'];
    }
  } else {
    merged = { ...workingRaw };

    // Handle 3 misaligned legacy sheets where rawJson in col 10/11 was truncated by old 8/9-col Row 1 headers
    if (
      typeof workingRaw['Nama Lengkap'] === 'string' &&
      workingRaw['Nama Lengkap'].startsWith('DRV-') &&
      workingRaw['NIK KTP']
    ) {
      merged = {
        id: workingRaw['ID Supir'] || workingRaw.id,
        nip: workingRaw['Nama Lengkap'],
        name: workingRaw['NIK KTP'],
        phone: workingRaw['No. WhatsApp / HP'] || '-',
        simType: workingRaw['Golongan SIM'] || 'B2 Umum',
        simExpiryDate: workingRaw['No. SIM'] || '',
        assignedVehicle: workingRaw['Masa Berlaku SIM'] || '-',
        companyName: workingRaw['Status Tugas'] || 'PT Transindo Logistik',
        status: workingRaw['Tanggal Bergabung'] || 'active'
      };
    } else if (
      typeof workingRaw['Saldo Awal (Rp)'] === 'string' &&
      typeof workingRaw['Catatan'] === 'number' &&
      workingRaw['ID Akun']
    ) {
      merged = {
        id: workingRaw['ID Akun'],
        accountName: workingRaw['Nama Akun / Rekening'] || '-',
        accountNumber: workingRaw['Nomor Rekening'] || '-',
        bankName: workingRaw['Bank / Penyedia'] || '-',
        accountType: workingRaw['Tipe Akun'] || 'bank',
        companyName: workingRaw['Saldo Awal (Rp)'] || 'PT Transindo Logistik',
        initialBalance: Number(workingRaw['Saldo Terkini (Rp)']) || 0,
        currentBalance: Number(workingRaw['Catatan']) || 0,
        isActive: true
      };
    } else if (
      typeof workingRaw.status === 'number' &&
      typeof workingRaw.depositedAmount === 'string' &&
      workingRaw.companyName
    ) {
      merged = {
        id: workingRaw.id,
        companyName: workingRaw.companyName,
        companyCode: workingRaw.contactPerson || '',
        picName: workingRaw.phone || '-',
        picPhone: workingRaw.depositedAmount || '-',
        totalTopUpAmount: Number(workingRaw.usedPocketMoney) || 0,
        totalUsedAmount: Number(workingRaw.usedFuelCost) || 0,
        initialDepositBalance: Number(workingRaw.remainingBalance) || 0,
        currentBalance: Number(workingRaw.status) || 0,
        status: 'active'
      };
    }
  }

  // 2. Build case-insensitive & punctuation-stripped key lookup (excluding raw JSON blobs)
  const normalizedLookup: Record<string, any> = {};
  for (const [k, v] of Object.entries(merged)) {
    if (v !== undefined && v !== null && v !== '' && v !== '-') {
      if (typeof v === 'string' && v.trim().startsWith('{') && v.trim().endsWith('}')) continue;
      const cleanKey = k.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (normalizedLookup[cleanKey] === undefined) {
        normalizedLookup[cleanKey] = v;
      }
    }
  }

  // 3. Apply canonical field aliases if canonical field is missing, empty, or '-'
  for (const [canonicalField, aliases] of Object.entries(FIELD_ALIAS_MAP)) {
    const currentVal = merged[canonicalField];
    if (currentVal === undefined || currentVal === null || currentVal === '' || currentVal === '-') {
      for (const alias of aliases) {
        if (normalizedLookup[alias] !== undefined && normalizedLookup[alias] !== '' && normalizedLookup[alias] !== '-') {
          merged[canonicalField] = normalizedLookup[alias];
          break;
        }
      }
    }
  }

  // 4. Parse allowedTabs / allowedModulesJson if present on user records
  if (typeof merged.allowedTabs === 'string' && merged.allowedTabs.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(merged.allowedTabs);
      if (Array.isArray(parsed)) {
        merged.allowedTabs = parsed;
      }
    } catch {
      // ignore
    }
  }
  if (!Array.isArray(merged.allowedTabs) && typeof merged.allowedModulesJson === 'string') {
    try {
      const parsedTabs = JSON.parse(merged.allowedModulesJson);
      if (Array.isArray(parsedTabs)) {
        merged.allowedTabs = parsedTabs;
      }
    } catch {
      // ignore
    }
  }
  if (Array.isArray(merged.allowedTabs)) {
    merged.allowedModulesJson = JSON.stringify(merged.allowedTabs);
  }

  // 5. Guard against legacy misaligned vehicle columns (e.g. Bahan Bakar containing driver name or No. Rangka containing status)
  const validFuelTypes = ['Bio Solar', 'Solar Dexlite', 'Pertamina Dex', 'Pertalite', 'Pertamax'];
  if (typeof merged.fuelType === 'string' && merged.fuelType.trim() !== '') {
    const matchedFuel = validFuelTypes.find((ft) => ft.toLowerCase() === merged.fuelType.trim().toLowerCase());
    if (matchedFuel) {
      merged.fuelType = matchedFuel;
    } else if (!/solar|dex|pertalite|pertamax|bbm|bensin/i.test(merged.fuelType)) {
      if (!merged.assignedDriver || merged.assignedDriver === '-') {
        merged.assignedDriver = merged.fuelType.trim();
      }
      merged.fuelType = 'Solar Dexlite';
    }
  }
  if (
    typeof merged.chassisNumber === 'string' &&
    ['active', 'maintenance', 'standby', 'broken', '-'].includes(merged.chassisNumber.trim().toLowerCase())
  ) {
    merged.chassisNumber = '';
  }
  if (
    merged.engineNumber !== undefined &&
    (String(merged.engineNumber).trim() === '-' ||
      (typeof merged.engineNumber === 'number' && merged.engineNumber === Number(merged.currentOdometer)))
  ) {
    merged.engineNumber = '';
  }

  // 6. Normalize date fields to YYYY-MM-DD for HTML date inputs and badge calculations
  for (const df of DATE_FIELDS) {
    if (typeof merged[df] === 'string') {
      const trimmedDate = merged[df].trim();
      if (trimmedDate === '-') {
        merged[df] = '';
      } else if (/^\d{4}-\d{2}-\d{2}T/.test(trimmedDate)) {
        merged[df] = trimmedDate.slice(0, 10);
      }
    }
  }

  // 7. Guarantee a non-empty ID
  const rawId = String(merged.id ?? '').trim();
  if (!rawId || rawId === 'undefined' || rawId === 'null') {
    merged.id = `${prefix}-ROW-${index + 1}`;
  } else {
    merged.id = rawId;
  }

  // Preserve 0-based sheet row index for fallback sheet targeting
  if (typeof merged._sheetRowIndex !== 'number') {
    merged._sheetRowIndex = index;
  }

  return merged;
}

export const DELETED_IDS_STORAGE_KEY = 'fleetops_deleted_tombstones_v2';
const DELETED_TOMBSTONE_TTL_MS = 3 * 60 * 1000; // 3 minutes TTL to guard in-flight async deletes without permanently hiding Spreadsheet records

function readActiveTombstoneMap(): Record<string, number> {
  try {
    // Clear legacy permanent deleted IDs key so it never blocks existing Spreadsheet records
    localStorage.removeItem('fleetops_deleted_ids_v1');
    const raw = localStorage.getItem(DELETED_IDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const now = Date.now();
    const active: Record<string, number> = {};
    let expiredFound = false;
    for (const [id, ts] of Object.entries(parsed)) {
      const cleanId = String(id || '').trim();
      const numTs = Number(ts);
      if (cleanId && Number.isFinite(numTs) && now - numTs < DELETED_TOMBSTONE_TTL_MS) {
        active[cleanId] = numTs;
      } else {
        expiredFound = true;
      }
    }
    if (expiredFound) {
      localStorage.setItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(active));
    }
    return active;
  } catch {
    return {};
  }
}

export function getDeletedRecordIds(): Set<string> {
  return new Set<string>(Object.keys(readActiveTombstoneMap()));
}

export function markRecordDeleted(id: string) {
  try {
    const cleanId = String(id || '').trim();
    if (!cleanId) return;
    const map = readActiveTombstoneMap();
    map[cleanId] = Date.now();
    localStorage.setItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function unmarkRecordDeleted(id: string) {
  try {
    const cleanId = String(id || '').trim();
    if (!cleanId) return;
    const map = readActiveTombstoneMap();
    if (map[cleanId] !== undefined) {
      delete map[cleanId];
      localStorage.setItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore storage errors
  }
}

const DUMMY_ID_SET = new Set<string>(DUMMY_RECORD_IDS.map((id) => id.trim()));
const DUMMY_PLATES_SET = new Set<string>([
  'B 9482 TDE',
  'B 9812 UXA',
  'D 8841 ABG',
  'B 1409 PYX',
  'B 2391 POK',
  'B 7710 KLM'
]);

export function isDummyRecord(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  const rawId = String(
    item.id ||
      item['ID Unit'] ||
      item['ID Pajak'] ||
      item['ID Log'] ||
      item['ID Transaksi'] ||
      item['ID Timesheet'] ||
      item['ID Servis'] ||
      item['ID Supir'] ||
      item['ID Akun'] ||
      item['ID Mutasi'] ||
      ''
  ).trim();
  if (rawId && (DUMMY_ID_SET.has(rawId) || rawId.startsWith('__SYS_MASTER_SYNC_'))) {
    return true;
  }
  const plate = String(item.nopol || item.plateNumber || item['No. Polisi'] || '').trim().toUpperCase();
  if (plate && DUMMY_PLATES_SET.has(plate)) {
    return true;
  }
  return false;
}

export function stripDummyRecords<T>(items: T[], prefix = 'REC'): T[] {
  if (!Array.isArray(items)) return [];
  const seenIds = new Set<string>();
  const result: T[] = [];
  const isVehiclePrefix = prefix === 'VH' || prefix === 'VEHI';

  items.forEach((rawItem: any, idx: number) => {
    if (isDummyRecord(rawItem)) {
      return;
    }
    const norm = normalizeSingleRecord(rawItem, idx, prefix);
    if (!norm || isDummyRecord(norm)) return;

    // Eliminate corrupted ghost vehicle rows that have neither plate number nor brand
    if (isVehiclePrefix) {
      const nopolVal = String(norm.nopol ?? '').trim();
      const brandVal = String(norm.brand ?? '').trim();
      const hasNopol = nopolVal.length > 0 && nopolVal !== '-';
      const hasBrand = brandVal.length > 0 && brandVal !== '-';
      if (!hasNopol && !hasBrand) {
        return;
      }
    }

    let finalId = String(norm.id).trim();
    if (!finalId || seenIds.has(finalId)) {
      finalId = `${prefix}-ROW-${idx + 1}`;
      if (seenIds.has(finalId)) {
        finalId = `${prefix}-ROW-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`;
      }
      norm.id = finalId;
    }
    if (DUMMY_ID_SET.has(finalId)) {
      return;
    }
    seenIds.add(finalId);
    result.push(norm as T);
  });

  return result;
}

export const PENDING_MUTATIONS_KEY = 'fleetops_pending_mutations_v2';
const PENDING_MUTATION_TTL_MS = 2 * 60 * 1000; // 2 minutes TTL for in-flight mutations

export interface PendingMutationEntry {
  id: string;
  action: 'upsert' | 'delete';
  updatedAt: string;
  timestampMs: number;
}

export function stampRecordTimestamps<T extends Record<string, any>>(record: T, isCreate = false): T {
  if (!record || typeof record !== 'object') return record;
  const nowIso = new Date().toISOString();
  const copy: any = { ...record };
  if (!copy.id || String(copy.id).trim() === '') {
    copy.id = `REC-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  } else {
    copy.id = String(copy.id).trim();
  }
  const existingCreated = copy.createdAt || copy.CreatedAt;
  const createdVal = isCreate || !existingCreated ? nowIso : existingCreated;
  copy.createdAt = createdVal;
  copy.CreatedAt = createdVal;
  copy.updatedAt = nowIso;
  copy.UpdatedAt = nowIso;
  return copy as T;
}

export function getPendingMutationsMap(): Record<string, PendingMutationEntry> {
  try {
    const raw = localStorage.getItem(PENDING_MUTATIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const now = Date.now();
    const active: Record<string, PendingMutationEntry> = {};
    let changed = false;
    for (const [id, entry] of Object.entries(parsed as Record<string, PendingMutationEntry>)) {
      if (
        entry &&
        typeof entry === 'object' &&
        !DUMMY_ID_SET.has(id) &&
        now - Number(entry.timestampMs || 0) < PENDING_MUTATION_TTL_MS
      ) {
        active[id] = entry;
      } else {
        changed = true;
      }
    }
    if (changed) {
      localStorage.setItem(PENDING_MUTATIONS_KEY, JSON.stringify(active));
    }
    return active;
  } catch {
    return {};
  }
}

export function registerPendingMutation(id: string, action: 'upsert' | 'delete', updatedAt?: string) {
  try {
    const cleanId = String(id || '').trim();
    if (!cleanId || DUMMY_ID_SET.has(cleanId)) return;
    const map = getPendingMutationsMap();
    map[cleanId] = {
      id: cleanId,
      action,
      updatedAt: updatedAt || new Date().toISOString(),
      timestampMs: Date.now()
    };
    localStorage.setItem(PENDING_MUTATIONS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function clearPendingMutation(id: string) {
  try {
    const cleanId = String(id || '').trim();
    if (!cleanId) return;
    const map = getPendingMutationsMap();
    if (map[cleanId] !== undefined) {
      delete map[cleanId];
      localStorage.setItem(PENDING_MUTATIONS_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Server-Authoritative Merge between centralized Google Spreadsheet records (cloudItems)
 * and local cache (localItems).
 * - Google Spreadsheet (cloudItems) is the Single Source of Truth across all users (User A, User B, etc.).
 * - LocalStorage is NEVER allowed to resurrect dummy or deleted records when an update is published.
 * - Only non-dummy records with an active in-flight entry in PENDING_MUTATIONS_KEY (within 2 min TTL) are kept as unsyncedLocal.
 */
export function mergeLocalWithCloudArray<T extends { id: string }>(
  localItems: T[],
  cloudItems: T[],
  prefix = 'REC'
): { merged: T[]; unsyncedLocal: T[] } {
  const deletedSet = getDeletedRecordIds();
  const pendingMap = getPendingMutationsMap();

  const cleanLocal = stripDummyRecords<T>(Array.isArray(localItems) ? localItems : [], prefix).filter(
    (item) => !deletedSet.has(String(item.id || '').trim()) && !isDummyRecord(item)
  );
  const cleanCloud = stripDummyRecords<T>(Array.isArray(cloudItems) ? cloudItems : [], prefix).filter(
    (item) => !deletedSet.has(String(item.id || '').trim()) && !isDummyRecord(item)
  );

  // If cloud sheet is empty, only keep local items that are actively pending in-flight (or static dropdown presets PM/SRV/USR)
  if (cleanCloud.length === 0) {
    const activePendingLocal = cleanLocal.filter((lItem) => {
      const lid = String(lItem.id || '').trim();
      return Boolean(pendingMap[lid] && pendingMap[lid].action === 'upsert' && !isDummyRecord(lItem));
    });
    const isSystemPresetPrefix = prefix === 'PM' || prefix === 'SRV' || prefix === 'USR';
    return {
      merged: activePendingLocal.length > 0 ? activePendingLocal : (isSystemPresetPrefix ? cleanLocal : []),
      unsyncedLocal: activePendingLocal
    };
  }

  const cloudMap = new Map<string, T>();
  for (const cItem of cleanCloud) {
    const cid = String(cItem.id || '').trim();
    if (cid) {
      cloudMap.set(cid, cItem);
    }
  }

  const localMap = new Map<string, T>();
  for (const lItem of cleanLocal) {
    const lid = String(lItem.id || '').trim();
    if (lid) {
      localMap.set(lid, lItem);
    }
  }

  const unsyncedLocal: T[] = [];
  const mergedList: T[] = [];
  const addedIds = new Set<string>();

  // 1. Only retain local items not yet in cloud if they have an active in-flight pending mutation and are not dummy
  for (const lItem of cleanLocal) {
    const lid = String(lItem.id || '').trim();
    if (!lid || addedIds.has(lid) || isDummyRecord(lItem)) continue;
    const pendingEntry = pendingMap[lid];
    if (!cloudMap.has(lid) && pendingEntry && pendingEntry.action === 'upsert') {
      mergedList.push(lItem);
      unsyncedLocal.push(lItem);
      addedIds.add(lid);
    }
  }

  // 2. Add all authoritative cloud items from the primary Google Spreadsheet
  const attachmentKeys = ['receiptProofUrl', 'attachmentUrl', 'photoUrl', 'ktpPhotoUrl', 'simPhotoUrl'];
  for (const cItem of cleanCloud) {
    const cid = String(cItem.id || '').trim();
    if (!cid || addedIds.has(cid) || isDummyRecord(cItem)) continue;
    const matchingLocal = localMap.get(cid);
    const pendingEntry = pendingMap[cid];

    if (matchingLocal && pendingEntry && pendingEntry.action === 'upsert') {
      const localTs = String((matchingLocal as any).updatedAt || (matchingLocal as any).UpdatedAt || '');
      const cloudTs = String((cItem as any).updatedAt || (cItem as any).UpdatedAt || '');
      if (!cloudTs || localTs >= cloudTs) {
        mergedList.push({ ...cItem, ...matchingLocal });
        unsyncedLocal.push(matchingLocal);
        addedIds.add(cid);
        continue;
      }
    }

    if (matchingLocal) {
      const combined: Record<string, any> = { ...cItem };
      for (const k of attachmentKeys) {
        const cVal = (cItem as any)[k];
        const lVal = (matchingLocal as any)[k];
        const isCloudBrokenAttachment =
          cVal === undefined || cVal === null || cVal === '' || isBrokenAttachmentRef(String(cVal));
        const isLocalValidAttachment =
          typeof lVal === 'string' && lVal.length > 20 && !isBrokenAttachmentRef(lVal);
        if (isCloudBrokenAttachment && isLocalValidAttachment) {
          combined[k] = lVal;
        }
      }
      mergedList.push(combined as T);
    } else {
      mergedList.push(cItem);
    }
    addedIds.add(cid);
  }

  return {
    merged: mergedList,
    unsyncedLocal
  };
}

function readStoredArray<T>(key: string, fallback: T[]): T[] {
  const prefix = key.replace('fleetops_', '').replace('_v1', '').slice(0, 4).toUpperCase() || 'REC';
  const backupKey = `${key}_backup_vault`;
  const deletedSet = getDeletedRecordIds();

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const normalized = stripDummyRecords<T>(parsed, prefix).filter(
          (item: any) => !deletedSet.has(String(item?.id || '').trim())
        );
        // If dummy records were scrubbed out, immediately persist the clean array to both primary and backup keys
        if (normalized.length !== parsed.length) {
          try {
            localStorage.setItem(key, JSON.stringify(normalized));
            localStorage.setItem(backupKey, JSON.stringify(normalized));
          } catch {
            // ignore quota errors
          }
        }
        return normalized;
      }
    }

    // Only check backup vault if primary key was completely absent (not when primary key was legitimately [])
    const backupRaw = localStorage.getItem(backupKey);
    if (backupRaw) {
      const parsedBackup = JSON.parse(backupRaw);
      if (Array.isArray(parsedBackup)) {
        const recovered = stripDummyRecords<T>(parsedBackup, prefix).filter(
          (item: any) => !deletedSet.has(String(item?.id || '').trim())
        );
        localStorage.setItem(key, JSON.stringify(recovered));
        localStorage.setItem(backupKey, JSON.stringify(recovered));
        return recovered;
      }
    }

    return fallback;
  } catch {
    return fallback;
  }
}

const lastWrittenSerializedMap = new Map<string, string>();

function writeStoredArray<T>(key: string, data: T[]) {
  if (!Array.isArray(data)) return;
  const prefix = key.replace('fleetops_', '').replace('_v1', '').slice(0, 4).toUpperCase() || 'REC';
  const backupKey = `${key}_backup_vault`;
  const normalized = stripDummyRecords<T>(data, prefix);
  const serialized = JSON.stringify(normalized);

  if (lastWrittenSerializedMap.get(key) === serialized && localStorage.getItem(key) !== null) {
    return;
  }
  lastWrittenSerializedMap.set(key, serialized);

  try {
    localStorage.setItem(key, serialized);
    localStorage.setItem(backupKey, serialized);
  } catch {
    // ignore quota errors
  }
}

import { normalizeAllowedModules } from './permissions';

export const isRunningInGAS = (): boolean => {
  return typeof window !== 'undefined' && Boolean((window as any).google?.script?.run);
};

export const getStoredAuthSession = (): AuthSession | null => {
  try {
    if (localStorage.getItem('fleetops_logged_out_v1') === 'true') {
      return null;
    }
    const raw =
      sessionStorage.getItem(STORAGE_KEYS.AUTH_SESSION) ||
      localStorage.getItem(STORAGE_KEYS.AUTH_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.userId && parsed.userRole) {
      return {
        ...parsed,
        allowedTabs: normalizeAllowedModules(parsed.allowedTabs, parsed.userRole, true)
      } as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
};

export const saveStoredAuthSession = (session: AuthSession | null) => {
  try {
    if (session) {
      const normalizedPayload = JSON.stringify({
        ...session,
        allowedTabs: normalizeAllowedModules(session.allowedTabs, session.userRole, true)
      });
      localStorage.removeItem('fleetops_logged_out_v1');
      localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, normalizedPayload);
      sessionStorage.setItem(STORAGE_KEYS.AUTH_SESSION, normalizedPayload);
    } else {
      localStorage.setItem('fleetops_logged_out_v1', 'true');
      localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
      sessionStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    }
  } catch {
    // ignore storage errors
  }
};

export const getStoredLastTab = (): string => {
  try {
    const saved =
      sessionStorage.getItem(STORAGE_KEYS.LAST_TAB) ||
      localStorage.getItem(STORAGE_KEYS.LAST_TAB);
    if (saved && typeof saved === 'string' && saved.trim().length > 0) {
      return saved.trim();
    }
    return 'dashboard';
  } catch {
    return 'dashboard';
  }
};

export const saveStoredLastTab = (tab: string) => {
  try {
    const cleanTab = String(tab || '').trim();
    if (!cleanTab) return;
    localStorage.setItem(STORAGE_KEYS.LAST_TAB, cleanTab);
    sessionStorage.setItem(STORAGE_KEYS.LAST_TAB, cleanTab);
  } catch {
    // ignore storage errors
  }
};

export const getStoredIsLocked = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEYS.IS_LOCKED) === 'true';
  } catch {
    return false;
  }
};

export const saveStoredIsLocked = (locked: boolean) => {
  localStorage.setItem(STORAGE_KEYS.IS_LOCKED, locked ? 'true' : 'false');
};

export const getStoredActivityLogs = (): ActivityLog[] => {
  return readStoredArray(STORAGE_KEYS.LOGS, INITIAL_ACTIVITY_LOGS);
};

export const saveStoredActivityLogs = (data: ActivityLog[]) => {
  writeStoredArray(STORAGE_KEYS.LOGS, data);
};

export const addStoredActivityLog = (log: ActivityLog): ActivityLog[] => {
  const current = getStoredActivityLogs();
  const updated = [log, ...current];
  saveStoredActivityLogs(updated);
  return updated;
};

export const clearStoredActivityLogs = () => {
  localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify([]));
};

export const getStoredUserAccounts = (): UserAccount[] => {
  const accounts = readStoredArray(STORAGE_KEYS.USERS, INITIAL_USER_ACCOUNTS);
  const normalized = accounts.map((u) => ({
    ...u,
    allowedTabs: normalizeAllowedModules(u.allowedTabs, u.role)
  }));
  writeStoredArray(STORAGE_KEYS.USERS, normalized);
  return normalized;
};

export const saveStoredUserAccounts = (data: UserAccount[]) => {
  const normalized = Array.isArray(data)
    ? data.map((u) => ({
        ...u,
        allowedTabs: normalizeAllowedModules(u.allowedTabs, u.role, true)
      }))
    : [];
  writeStoredArray(STORAGE_KEYS.USERS, normalized);
};

const VALID_ROLES: UserRole[] = ['owner', 'admin1', 'admin2'];

export const getStoredUserRole = (): UserRole => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER_ROLE);
    if (raw && VALID_ROLES.includes(raw as UserRole)) {
      return raw as UserRole;
    }
    return 'owner';
  } catch {
    return 'owner';
  }
};

export const saveStoredUserRole = (role: UserRole) => {
  if (typeof role === 'string' && VALID_ROLES.includes(role)) {
    localStorage.setItem(STORAGE_KEYS.USER_ROLE, role);
  }
};

export const getStoredNonRentalCategories = (): NonRentalIncomeCategory[] => {
  return readStoredArray(STORAGE_KEYS.NON_RENTAL_CATEGORIES, INITIAL_NON_RENTAL_CATEGORIES);
};

export const saveStoredNonRentalCategories = (data: NonRentalIncomeCategory[]) => {
  writeStoredArray(STORAGE_KEYS.NON_RENTAL_CATEGORIES, data);
};

export const getStoredPaymentMethods = (): PaymentMethod[] => {
  return readStoredArray(STORAGE_KEYS.PAYMENT_METHODS, INITIAL_PAYMENT_METHODS);
};

export const saveStoredPaymentMethods = (data: PaymentMethod[]) => {
  writeStoredArray(STORAGE_KEYS.PAYMENT_METHODS, data);
};

export const getStoredServiceTypes = (): ServiceTypeReference[] => {
  return readStoredArray(STORAGE_KEYS.SERVICE_TYPES, INITIAL_SERVICE_TYPES);
};

export const saveStoredServiceTypes = (data: ServiceTypeReference[]) => {
  writeStoredArray(STORAGE_KEYS.SERVICE_TYPES, data);
};

export const getStoredSimClasses = (): SimClassReference[] => {
  return readStoredArray(STORAGE_KEYS.SIM_CLASSES, INITIAL_SIM_CLASSES);
};

export const saveStoredSimClasses = (data: SimClassReference[]) => {
  writeStoredArray(STORAGE_KEYS.SIM_CLASSES, data);
};

export const getStoredAccounts = (): FinancialAccount[] => {
  return readStoredArray(STORAGE_KEYS.ACCOUNTS, INITIAL_ACCOUNTS);
};

export const saveStoredAccounts = (data: FinancialAccount[]) => {
  writeStoredArray(STORAGE_KEYS.ACCOUNTS, data);
};

export const getStoredCompanyDeposits = (): CompanyDeposit[] => {
  return readStoredArray(STORAGE_KEYS.COMPANY_DEPOSITS, INITIAL_COMPANY_DEPOSITS);
};

export const saveStoredCompanyDeposits = (data: CompanyDeposit[]) => {
  writeStoredArray(STORAGE_KEYS.COMPANY_DEPOSITS, data);
};

export const getStoredNotificationConfig = (): NotificationConfig => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTIF_CONFIG);
    if (!raw) return DEFAULT_NOTIFICATION_CONFIG;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      typeof parsed.taxAlertDaysBefore === 'number'
    ) {
      return { ...DEFAULT_NOTIFICATION_CONFIG, ...parsed };
    }
    localStorage.setItem(STORAGE_KEYS.NOTIF_CONFIG, JSON.stringify(DEFAULT_NOTIFICATION_CONFIG));
    return DEFAULT_NOTIFICATION_CONFIG;
  } catch {
    return DEFAULT_NOTIFICATION_CONFIG;
  }
};

export const saveStoredNotificationConfig = (data: NotificationConfig) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return;
  localStorage.setItem(STORAGE_KEYS.NOTIF_CONFIG, JSON.stringify(data));
};

export const getStoredVehicles = (): Vehicle[] => {
  return readStoredArray(STORAGE_KEYS.VEHICLES, INITIAL_VEHICLES);
};

export const saveStoredVehicles = (data: Vehicle[]) => {
  writeStoredArray(STORAGE_KEYS.VEHICLES, data);
};

export const getStoredTaxes = (): TaxRecord[] => {
  return readStoredArray(STORAGE_KEYS.TAXES, INITIAL_TAX_RECORDS);
};

export const saveStoredTaxes = (data: TaxRecord[]) => {
  writeStoredArray(STORAGE_KEYS.TAXES, data);
};

export const getStoredFuelLogs = (): FuelLog[] => {
  return readStoredArray(STORAGE_KEYS.FUEL_LOGS, INITIAL_FUEL_LOGS);
};

export const saveStoredFuelLogs = (data: FuelLog[]) => {
  writeStoredArray(STORAGE_KEYS.FUEL_LOGS, data);
};

export const getStoredFinances = (): OperationalFinance[] => {
  return readStoredArray(STORAGE_KEYS.FINANCES, INITIAL_FINANCES);
};

export const saveStoredFinances = (data: OperationalFinance[]) => {
  writeStoredArray(STORAGE_KEYS.FINANCES, data);
};

export const getStoredTimesheets = (): DriverTimesheet[] => {
  return readStoredArray(STORAGE_KEYS.TIMESHEETS, INITIAL_TIMESHEETS);
};

export const saveStoredTimesheets = (data: DriverTimesheet[]) => {
  writeStoredArray(STORAGE_KEYS.TIMESHEETS, data);
};

export const getStoredMaintenance = (): MaintenanceRecord[] => {
  return readStoredArray(STORAGE_KEYS.MAINTENANCE, INITIAL_MAINTENANCE);
};

export const saveStoredMaintenance = (data: MaintenanceRecord[]) => {
  writeStoredArray(STORAGE_KEYS.MAINTENANCE, data);
};

export const getStoredDrivers = (): Driver[] => {
  return readStoredArray(STORAGE_KEYS.DRIVERS, INITIAL_DRIVERS);
};

export const saveStoredDrivers = (data: Driver[]) => {
  writeStoredArray(STORAGE_KEYS.DRIVERS, data);
};

export function isValidGasWebAppUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://script.google.com/macros/s/') ||
    trimmed.startsWith('https://script.googleusercontent.com/macros/')
  );
}

export const getStoredConfig = (): GoogleSheetsConfig => {
  try {
    const envUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_APPS_SCRIPT_URL;
    const defaultCentralUrl = isValidGasWebAppUrl(envUrl)
      ? envUrl!.trim()
      : DEFAULT_SHEETS_CONFIG.webAppUrl;

    if (isRunningInGAS()) {
      return {
        ...DEFAULT_SHEETS_CONFIG,
        webAppUrl: typeof window !== 'undefined' ? window.location.href : 'GAS_NATIVE_RUNTIME',
        isConnected: true,
        autoSync: true
      };
    }

    const raw = localStorage.getItem(STORAGE_KEYS.CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        parsed._centralConfigV2 === true &&
        isValidGasWebAppUrl(parsed.webAppUrl)
      ) {
        return {
          ...DEFAULT_SHEETS_CONFIG,
          ...parsed,
          webAppUrl: parsed.webAppUrl.trim(),
          isConnected: true
        };
      }
    }

    const authoritativeConfig: GoogleSheetsConfig & { _centralConfigV2?: boolean } = {
      ...DEFAULT_SHEETS_CONFIG,
      webAppUrl: defaultCentralUrl,
      isConnected: true,
      autoSync: true,
      _centralConfigV2: true
    };
    localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(authoritativeConfig));
    return authoritativeConfig;
  } catch {
    return DEFAULT_SHEETS_CONFIG;
  }
};

export const saveStoredConfig = (config: GoogleSheetsConfig) => {
  const validUrl = isValidGasWebAppUrl(config.webAppUrl)
    ? config.webAppUrl.trim()
    : DEFAULT_SHEETS_CONFIG.webAppUrl;
  const payload = {
    ...config,
    webAppUrl: validUrl,
    _centralConfigV2: true
  };
  localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(payload));
  if (!isRunningInGAS() && typeof window !== 'undefined') {
    fetch('/api/gas/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webAppUrl: validUrl,
        spreadsheetId: config.spreadsheetId || ''
      })
    }).catch(() => {});
  }
};

export const loadGoogleSheetsConfig = getStoredConfig;
export const saveGoogleSheetsConfig = saveStoredConfig;

export const getStoredEquipment = (): EquipmentCashFlow[] => {
  return readStoredArray(STORAGE_KEYS.EQUIPMENT, INITIAL_EQUIPMENT_CASH_FLOWS);
};

export const saveStoredEquipment = (data: EquipmentCashFlow[]) => {
  writeStoredArray(STORAGE_KEYS.EQUIPMENT, data);
};

export const getStoredPocketFlows = (): DriverPocketCashFlow[] => {
  return readStoredArray(STORAGE_KEYS.POCKET_FLOWS, INITIAL_DRIVER_POCKET_FLOWS);
};

export const saveStoredPocketFlows = (data: DriverPocketCashFlow[]) => {
  writeStoredArray(STORAGE_KEYS.POCKET_FLOWS, data);
};

export const getStoredTripSheets = (): TripSheet[] => {
  return readStoredArray(STORAGE_KEYS.TRIP_SHEETS, INITIAL_TRIP_SHEETS);
};

export const saveStoredTripSheets = (data: TripSheet[]) => {
  writeStoredArray(STORAGE_KEYS.TRIP_SHEETS, data);
};

export const getStoredEquipmentSuppliers = (): EquipmentSupplier[] => {
  return readStoredArray(STORAGE_KEYS.EQUIPMENT_SUPPLIERS, INITIAL_EQUIPMENT_SUPPLIERS);
};

export const saveStoredEquipmentSuppliers = (data: EquipmentSupplier[]) => {
  writeStoredArray(STORAGE_KEYS.EQUIPMENT_SUPPLIERS, data);
};

export const getStoredExpenseCategories = (): ExpenseCategoryReference[] => {
  return readStoredArray(STORAGE_KEYS.EXPENSE_CATEGORIES, INITIAL_EXPENSE_CATEGORIES);
};

export const saveStoredExpenseCategories = (data: ExpenseCategoryReference[]) => {
  writeStoredArray(STORAGE_KEYS.EXPENSE_CATEGORIES, data);
};

export const getStoredAdminStaff = (): AdminStaff[] => {
  return readStoredArray(STORAGE_KEYS.ADMIN_STAFF, INITIAL_ADMIN_STAFF);
};

export const saveStoredAdminStaff = (data: AdminStaff[]) => {
  writeStoredArray(STORAGE_KEYS.ADMIN_STAFF, data);
};

export const getStoredDepositTopUpHistory = (): DepositTopUpRecord[] => {
  return readStoredArray(STORAGE_KEYS.DEPOSIT_TOPUP_HISTORY, INITIAL_DEPOSIT_TOPUP_RECORDS);
};

export const saveStoredDepositTopUpHistory = (data: DepositTopUpRecord[]) => {
  writeStoredArray(STORAGE_KEYS.DEPOSIT_TOPUP_HISTORY, data);
};

export const getStoredDepositRequests = (): CompanyDepositRequest[] => {
  return readStoredArray(STORAGE_KEYS.DEPOSIT_REQUESTS, INITIAL_DEPOSIT_REQUESTS);
};

export const saveStoredDepositRequests = (data: CompanyDepositRequest[]) => {
  writeStoredArray(STORAGE_KEYS.DEPOSIT_REQUESTS, data);
};

export const getStoredSparepartInventory = (): SparepartInventoryItem[] => {
  return readStoredArray(STORAGE_KEYS.SPAREPART_INVENTORY, INITIAL_SPAREPART_INVENTORY);
};

export const saveStoredSparepartInventory = (data: SparepartInventoryItem[]) => {
  writeStoredArray(STORAGE_KEYS.SPAREPART_INVENTORY, data);
};

export const getStoredSparepartMovements = (): SparepartStockMovement[] => {
  return readStoredArray(STORAGE_KEYS.SPAREPART_MOVEMENTS, INITIAL_SPAREPART_MOVEMENTS);
};

export const saveStoredSparepartMovements = (data: SparepartStockMovement[]) => {
  writeStoredArray(STORAGE_KEYS.SPAREPART_MOVEMENTS, data);
};

export interface AppStoredData {
  vehicles: Vehicle[];
  taxes: TaxRecord[];
  fuelLogs: FuelLog[];
  finances: OperationalFinance[];
  timesheets: DriverTimesheet[];
  maintenance: MaintenanceRecord[];
  drivers: Driver[];
  accounts: FinancialAccount[];
  companyDeposits: CompanyDeposit[];
  notifConfig: NotificationConfig;
  nonRentalCategories: NonRentalIncomeCategory[];
  paymentMethods: PaymentMethod[];
  serviceTypes: ServiceTypeReference[];
  simClasses: SimClassReference[];
  userRole: UserRole;
  users: UserAccount[];
  activityLogs: ActivityLog[];
  equipment: EquipmentCashFlow[];
  pocketFlows: DriverPocketCashFlow[];
  tripSheets: TripSheet[];
  suppliers: EquipmentSupplier[];
  expenseCategories: ExpenseCategoryReference[];
  adminStaff: AdminStaff[];
  depositTopUps: DepositTopUpRecord[];
  depositRequests: CompanyDepositRequest[];
  sparepartInventory: SparepartInventoryItem[];
  sparepartMovements: SparepartStockMovement[];
}

export const loadStoredData = (): AppStoredData => {
  return {
    vehicles: getStoredVehicles(),
    taxes: getStoredTaxes(),
    fuelLogs: getStoredFuelLogs(),
    finances: getStoredFinances(),
    timesheets: getStoredTimesheets(),
    maintenance: getStoredMaintenance(),
    drivers: getStoredDrivers(),
    accounts: getStoredAccounts(),
    companyDeposits: getStoredCompanyDeposits(),
    notifConfig: getStoredNotificationConfig(),
    nonRentalCategories: getStoredNonRentalCategories(),
    paymentMethods: getStoredPaymentMethods(),
    serviceTypes: getStoredServiceTypes(),
    simClasses: getStoredSimClasses(),
    userRole: getStoredUserRole(),
    users: getStoredUserAccounts(),
    activityLogs: getStoredActivityLogs(),
    equipment: getStoredEquipment(),
    pocketFlows: getStoredPocketFlows(),
    tripSheets: getStoredTripSheets(),
    suppliers: getStoredEquipmentSuppliers(),
    expenseCategories: getStoredExpenseCategories(),
    adminStaff: getStoredAdminStaff(),
    depositTopUps: getStoredDepositTopUpHistory(),
    depositRequests: getStoredDepositRequests(),
    sparepartInventory: getStoredSparepartInventory(),
    sparepartMovements: getStoredSparepartMovements()
  };
};

export const saveStoredData = (data: Partial<AppStoredData>) => {
  if (Array.isArray(data.vehicles)) saveStoredVehicles(data.vehicles);
  if (Array.isArray(data.taxes)) saveStoredTaxes(data.taxes);
  if (Array.isArray(data.fuelLogs)) saveStoredFuelLogs(data.fuelLogs);
  if (Array.isArray(data.finances)) saveStoredFinances(data.finances);
  if (Array.isArray(data.timesheets)) saveStoredTimesheets(data.timesheets);
  if (Array.isArray(data.maintenance)) saveStoredMaintenance(data.maintenance);
  if (Array.isArray(data.drivers)) saveStoredDrivers(data.drivers);
  if (Array.isArray(data.accounts)) saveStoredAccounts(data.accounts);
  if (Array.isArray(data.companyDeposits)) saveStoredCompanyDeposits(data.companyDeposits);
  if (data.notifConfig && typeof data.notifConfig === 'object' && !Array.isArray(data.notifConfig)) {
    saveStoredNotificationConfig(data.notifConfig);
  }
  if (Array.isArray(data.nonRentalCategories)) saveStoredNonRentalCategories(data.nonRentalCategories);
  if (Array.isArray(data.paymentMethods)) saveStoredPaymentMethods(data.paymentMethods);
  if (Array.isArray(data.serviceTypes)) saveStoredServiceTypes(data.serviceTypes);
  if (Array.isArray(data.simClasses)) saveStoredSimClasses(data.simClasses);
  if (typeof data.userRole === 'string') saveStoredUserRole(data.userRole);
  if (Array.isArray(data.users)) saveStoredUserAccounts(data.users);
  if (Array.isArray(data.activityLogs)) saveStoredActivityLogs(data.activityLogs);
  if (Array.isArray(data.equipment)) saveStoredEquipment(data.equipment);
  if (Array.isArray(data.pocketFlows)) saveStoredPocketFlows(data.pocketFlows);
  if (Array.isArray(data.tripSheets)) saveStoredTripSheets(data.tripSheets);
  if (Array.isArray(data.suppliers)) saveStoredEquipmentSuppliers(data.suppliers);
  if (Array.isArray(data.expenseCategories)) saveStoredExpenseCategories(data.expenseCategories);
  if (Array.isArray(data.adminStaff)) saveStoredAdminStaff(data.adminStaff);
  if (Array.isArray(data.depositTopUps)) saveStoredDepositTopUpHistory(data.depositTopUps);
  if (Array.isArray(data.depositRequests)) saveStoredDepositRequests(data.depositRequests);
  if (Array.isArray(data.sparepartInventory)) saveStoredSparepartInventory(data.sparepartInventory);
  if (Array.isArray(data.sparepartMovements)) saveStoredSparepartMovements(data.sparepartMovements);
};

export const resetAllToDefault = () => {
  localStorage.setItem(STORAGE_KEYS.VEHICLES, JSON.stringify(INITIAL_VEHICLES));
  localStorage.setItem(STORAGE_KEYS.TAXES, JSON.stringify(INITIAL_TAX_RECORDS));
  localStorage.setItem(STORAGE_KEYS.FUEL_LOGS, JSON.stringify(INITIAL_FUEL_LOGS));
  localStorage.setItem(STORAGE_KEYS.FINANCES, JSON.stringify(INITIAL_FINANCES));
  localStorage.setItem(STORAGE_KEYS.TIMESHEETS, JSON.stringify(INITIAL_TIMESHEETS));
  localStorage.setItem(STORAGE_KEYS.MAINTENANCE, JSON.stringify(INITIAL_MAINTENANCE));
  localStorage.setItem(STORAGE_KEYS.DRIVERS, JSON.stringify(INITIAL_DRIVERS));
  localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(INITIAL_ACCOUNTS));
  localStorage.setItem(STORAGE_KEYS.COMPANY_DEPOSITS, JSON.stringify(INITIAL_COMPANY_DEPOSITS));
  localStorage.setItem(STORAGE_KEYS.NON_RENTAL_CATEGORIES, JSON.stringify(INITIAL_NON_RENTAL_CATEGORIES));
  localStorage.setItem(STORAGE_KEYS.PAYMENT_METHODS, JSON.stringify(INITIAL_PAYMENT_METHODS));
  localStorage.setItem(STORAGE_KEYS.SERVICE_TYPES, JSON.stringify(INITIAL_SERVICE_TYPES));
  localStorage.setItem(STORAGE_KEYS.SIM_CLASSES, JSON.stringify(INITIAL_SIM_CLASSES));
  localStorage.setItem(STORAGE_KEYS.USER_ROLE, 'owner');
  localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USER_ACCOUNTS));
  localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(INITIAL_ACTIVITY_LOGS));
  localStorage.setItem(STORAGE_KEYS.EQUIPMENT, JSON.stringify(INITIAL_EQUIPMENT_CASH_FLOWS));
  localStorage.setItem(STORAGE_KEYS.POCKET_FLOWS, JSON.stringify(INITIAL_DRIVER_POCKET_FLOWS));
  localStorage.setItem(STORAGE_KEYS.TRIP_SHEETS, JSON.stringify(INITIAL_TRIP_SHEETS));
  localStorage.setItem(STORAGE_KEYS.EQUIPMENT_SUPPLIERS, JSON.stringify(INITIAL_EQUIPMENT_SUPPLIERS));
  localStorage.setItem(STORAGE_KEYS.EXPENSE_CATEGORIES, JSON.stringify(INITIAL_EXPENSE_CATEGORIES));
  localStorage.setItem(STORAGE_KEYS.ADMIN_STAFF, JSON.stringify(INITIAL_ADMIN_STAFF));
  localStorage.setItem(STORAGE_KEYS.DEPOSIT_TOPUP_HISTORY, JSON.stringify(INITIAL_DEPOSIT_TOPUP_RECORDS));
  localStorage.setItem(STORAGE_KEYS.DEPOSIT_REQUESTS, JSON.stringify(INITIAL_DEPOSIT_REQUESTS));
  localStorage.setItem(STORAGE_KEYS.SPAREPART_INVENTORY, JSON.stringify(INITIAL_SPAREPART_INVENTORY));
  localStorage.setItem(STORAGE_KEYS.SPAREPART_MOVEMENTS, JSON.stringify(INITIAL_SPAREPART_MOVEMENTS));
};

/**
 * JSONP fallback helper for direct browser-to-GAS GET calls when /api/gas is not present
 * Bypasses browser CORS blocks on HTTP 302 redirects without using no-cors.
 */
function fetchGasViaJsonp(url: string, timeoutMs = 30000): Promise<any> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      reject(new Error('JSONP hanya tersedia di browser'));
      return;
    }
    const callbackName = `__gasJsonpCb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      try {
        delete (window as any)[callbackName];
      } catch {
        (window as any)[callbackName] = undefined;
      }
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Timeout saat menghubungi Google Apps Script via JSONP'));
    }, timeoutMs);

    (window as any)[callbackName] = (data: any) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      reject(new Error('Gagal memuat respons JSONP dari Google Apps Script'));
    };

    const sep = url.includes('?') ? '&' : '?';
    script.src = `${url}${sep}callback=${callbackName}`;
    document.head.appendChild(script);
  });
}

/**
 * Fetches authoritative data from the centralized Google Spreadsheet database.
 * - Mode 1 (Apps Script HTML Service): Uses google.script.run.runClientApi
 * - Mode 2 (External Hosting with Backend Gateway): Uses /api/gas (handles HTTP 302 server-side, zero CORS)
 * - Mode 3 (Static External Hosting Fallback): Uses CORS-compliant fetch with redirect:'follow' + JSONP fallback
 */
export const fetchAppDataFromGAS = async (
  webAppUrl: string,
  forceRefresh = false,
  spreadsheetId = ''
): Promise<{ success: boolean; data?: any; version?: number; spreadsheetId?: string; message?: string }> => {
  if (isRunningInGAS()) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        resolve({
          success: false,
          message: 'Timeout menunggu respons dari Google Apps Script HTML Service.'
        });
      }, 30000);

      try {
        (window as any).google.script.run
          .withSuccessHandler((res: any) => {
            clearTimeout(timer);
            if (res && res.status === 'success' && res.data) {
              resolve({
                success: true,
                data: res.data,
                spreadsheetId: res.spreadsheetId,
                message: 'Data berhasil disinkronkan dari Google Spreadsheet utama.'
              });
            } else {
              resolve({
                success: false,
                message: res?.message || 'Spreadsheet belum berisi data.'
              });
            }
          })
          .withFailureHandler((err: any) => {
            clearTimeout(timer);
            resolve({
              success: false,
              message: 'Gagal membaca Google Spreadsheet: ' + String(err)
            });
          })
          .runClientApi({ action: 'getAllData', forceRefresh, spreadsheetId });
      } catch (e) {
        clearTimeout(timer);
        resolve({ success: false, message: String(e) });
      }
    });
  }

  const cfg = getStoredConfig();
  const effectiveUrl = isValidGasWebAppUrl(webAppUrl)
    ? webAppUrl.trim()
    : isValidGasWebAppUrl(cfg.webAppUrl)
      ? cfg.webAppUrl.trim()
      : (DEFAULT_SHEETS_CONFIG.webAppUrl || '').trim();
  const effectiveSpreadsheetId = (spreadsheetId || cfg.spreadsheetId || '').trim();

  // 1. Try Centralized Server API Gateway (/api/gas) on External Hosting (Eliminates HTTP 302 & CORS 100%)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    const params = new URLSearchParams({
      action: 'getAllData',
      forceRefresh: forceRefresh ? '1' : '0',
      webAppUrl: effectiveUrl,
      spreadsheetId: effectiveSpreadsheetId,
      _t: String(Date.now())
    });
    const proxyRes = await fetch(`/api/gas?${params.toString()}`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      cache: 'no-store',
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    const contentType = proxyRes.headers.get('content-type') || '';
    if (proxyRes.ok && contentType.includes('application/json')) {
      const proxyJson = await proxyRes.json();
      if (proxyJson && proxyJson.status === 'success' && proxyJson.data) {
        return {
          success: true,
          data: proxyJson.data,
          version: proxyJson.version,
          spreadsheetId: proxyJson.spreadsheetId,
          message: 'Data berhasil disinkronkan dari Google Spreadsheet utama.'
        };
      }
    }
  } catch {
    // Fallback to direct GAS communication below if running on static host without /api/gas
  }

  if (!effectiveUrl || !effectiveUrl.startsWith('http')) {
    return { success: false, message: 'URL Apps Script belum diisi.' };
  }

  // 2. Direct CORS-compliant GET with redirect: 'follow' (No custom headers that trigger OPTIONS preflight)
  const sep = effectiveUrl.includes('?') ? '&' : '?';
  const ssQuery = effectiveSpreadsheetId ? `&spreadsheetId=${encodeURIComponent(effectiveSpreadsheetId)}` : '';
  const directUrl = `${effectiveUrl}${sep}action=getAllData${forceRefresh ? '&nocache=1' : ''}${ssQuery}&_t=${Date.now()}`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);
    const response = await fetch(directUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const rawText = await response.text();
    if (!rawText || !rawText.trim()) {
      throw new Error('Respons server kosong');
    }

    const result = JSON.parse(rawText);
    if (result && result.status === 'success' && result.data) {
      return {
        success: true,
        data: result.data,
        spreadsheetId: result.spreadsheetId,
        message: 'Data berhasil disinkronkan dari Google Spreadsheet utama.'
      };
    }
    return {
      success: false,
      message: result?.message || 'Format data Google Sheets tidak sesuai.'
    };
  } catch (err: unknown) {
    // 3. Automatic JSONP fallback if browser blocked HTTP 302 redirect due to multi-account Google cookies
    try {
      const jsonpResult = await fetchGasViaJsonp(directUrl, 30000);
      if (jsonpResult && jsonpResult.status === 'success' && jsonpResult.data) {
        return {
          success: true,
          data: jsonpResult.data,
          spreadsheetId: jsonpResult.spreadsheetId,
          message: 'Data berhasil disinkronkan dari Google Spreadsheet utama.'
        };
      }
    } catch {
      // fall through to error return
    }

    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      message: 'Gagal mengambil data dari Google Apps Script: ' + errorMsg
    };
  }
};

async function compressPayloadImagesDeep(input: any): Promise<any> {
  if (!input) return input;
  if (typeof input === 'string') {
    if (
      input.startsWith('data:image/') &&
      !input.startsWith('data:image/svg+xml') &&
      input.length > 24000
    ) {
      return await compressImageDataUrl(input, 24000);
    }
    return input;
  }
  if (Array.isArray(input)) {
    return await Promise.all(input.map((item) => compressPayloadImagesDeep(item)));
  }
  if (typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(input)) {
      out[k] = await compressPayloadImagesDeep(v);
    }
    return out;
  }
  return input;
}

/**
 * Sends a CRUD transaction to the centralized Google Spreadsheet database.
 * - Never uses mode: 'no-cors'.
 * - Validates JSON response and returns updated server snapshot when available.
 */
export const syncToGoogleAppsScript = async (
  webAppUrl: string,
  action: string,
  data: unknown,
  spreadsheetId = ''
): Promise<{ success: boolean; message: string; data?: any; record?: any; version?: number }> => {
  const optimizedData = await compressPayloadImagesDeep(data);
  const cfg = getStoredConfig();
  const effectiveUrl = isValidGasWebAppUrl(webAppUrl)
    ? webAppUrl.trim()
    : isValidGasWebAppUrl(cfg.webAppUrl)
      ? cfg.webAppUrl.trim()
      : (DEFAULT_SHEETS_CONFIG.webAppUrl || '').trim();
  const effectiveSpreadsheetId = (spreadsheetId || cfg.spreadsheetId || '').trim();

  if (isRunningInGAS()) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        resolve({
          success: false,
          message: 'Timeout menunggu konfirmasi penyimpanan dari Google Apps Script.'
        });
      }, 30000);

      try {
        (window as any).google.script.run
          .withSuccessHandler((res: any) => {
            clearTimeout(timer);
            resolve({
              success: !res || res.status === 'success' || res.status === 200,
              message: res?.message || 'Data berhasil disinkronkan ke Google Spreadsheet!',
              data: res?.data,
              record: res?.record
            });
          })
          .withFailureHandler((err: any) => {
            clearTimeout(timer);
            resolve({
              success: false,
              message: 'Gagal menyimpan ke Google Spreadsheet: ' + String(err)
            });
          })
          .runClientApi({
            action,
            spreadsheetId: effectiveSpreadsheetId,
            payload: optimizedData,
            data: optimizedData
          });
      } catch (e) {
        clearTimeout(timer);
        resolve({ success: false, message: String(e) });
      }
    });
  }

  const requestBody = {
    action,
    webAppUrl: effectiveUrl,
    spreadsheetId: effectiveSpreadsheetId,
    payload: optimizedData,
    data: optimizedData
  };

  // 1. Primary Path on External Hosting: Centralized Backend Gateway (/api/gas)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);
    const proxyRes = await fetch('/api/gas', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    const contentType = proxyRes.headers.get('content-type') || '';
    if (proxyRes.ok && contentType.includes('application/json')) {
      const result = await proxyRes.json();
      return {
        success: result.status === 'success' || result.status === 200,
        message: result.message || 'Data berhasil disinkronkan ke Google Spreadsheet utama!',
        data: result.data,
        record: result.record,
        version: result.version
      };
    }
  } catch {
    // Fallback to direct CORS-safe POST if /api/gas is not mounted
  }

  if (!effectiveUrl || !effectiveUrl.startsWith('http')) {
    return { success: false, message: 'URL Apps Script belum diisi.' };
  }

  const payloadString = JSON.stringify({
    action,
    spreadsheetId: effectiveSpreadsheetId,
    payload: optimizedData,
    data: optimizedData
  });

  // 2. Direct CORS-compliant POST with text/plain;charset=utf-8 and redirect: 'follow' (NO no-cors!)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);
    const response = await fetch(effectiveUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: payloadString,
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const rawText = await response.text();
    if (!rawText || !rawText.trim()) {
      return {
        success: false,
        message: 'Respons kosong dari server Google Apps Script.'
      };
    }

    const result = JSON.parse(rawText);
    return {
      success: result.status === 'success' || result.status === 200,
      message: result.message || 'Data berhasil disinkronkan ke Google Spreadsheet utama!',
      data: result.data,
      record: result.record
    };
  } catch (err: unknown) {
    // 3. If payload is compact (< 1800 chars), try verified GET/JSONP apiMutation endpoint (returns real JSON, never no-cors)
    if (payloadString.length < 1800) {
      try {
        const sep = effectiveUrl.includes('?') ? '&' : '?';
        const mutUrl = `${effectiveUrl}${sep}action=apiMutation&payload=${encodeURIComponent(payloadString)}&_t=${Date.now()}`;
        const jsonpRes = await fetchGasViaJsonp(mutUrl, 25000);
        if (jsonpRes && (jsonpRes.status === 'success' || jsonpRes.status === 200)) {
          return {
            success: true,
            message: jsonpRes.message || 'Data berhasil disinkronkan ke Google Spreadsheet utama!'
          };
        }
      } catch {
        // fall through to structured error
      }
    }

    const errorMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      message: 'Gagal mengirim ke Google Apps Script: ' + errorMsg
    };
  }
};
