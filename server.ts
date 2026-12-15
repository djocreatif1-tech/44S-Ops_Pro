import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SHEETS_CONFIG, DUMMY_RECORD_IDS } from './src/data/initialData';

const SERVER_DUMMY_ID_SET = new Set<string>(DUMMY_RECORD_IDS.map((id) => id.trim()));
const SERVER_DUMMY_PLATES_SET = new Set<string>([
  'B 9482 TDE',
  'B 9812 UXA',
  'D 8841 ABG',
  'B 1409 PYX',
  'B 2391 POK',
  'B 7710 KLM'
]);

function isServerDummyRecord(rec: any): boolean {
  if (!rec || typeof rec !== 'object') return false;
  const rawId = String(
    rec.id ||
      rec['ID Unit'] ||
      rec['ID Pajak'] ||
      rec['ID Log'] ||
      rec['ID Transaksi'] ||
      rec['ID Timesheet'] ||
      rec['ID Servis'] ||
      rec['ID Supir'] ||
      rec['ID Akun'] ||
      rec['ID Mutasi'] ||
      ''
  ).trim();
  if (rawId && (SERVER_DUMMY_ID_SET.has(rawId) || rawId.startsWith('__SYS_MASTER_SYNC_'))) {
    return true;
  }
  const plate = String(rec.nopol || rec.plateNumber || rec['No. Polisi'] || '').trim().toUpperCase();
  if (plate && SERVER_DUMMY_PLATES_SET.has(plate)) {
    return true;
  }
  return false;
}

function sanitizeCloudDataset(rawDataset: Record<string, any[]>): Record<string, any[]> {
  if (!rawDataset || typeof rawDataset !== 'object') return rawDataset;
  const cleaned: Record<string, any[]> = {};
  for (const [k, val] of Object.entries(rawDataset)) {
    if (Array.isArray(val)) {
      cleaned[k] = val.filter((item) => !isServerDummyRecord(item));
    } else {
      cleaned[k] = val;
    }
  }
  return cleaned;
}

const PORT = 3000;
const CENTRAL_CONFIG_PATH = path.join(process.cwd(), '.gas-central-config.json');

interface CentralizedDbConfig {
  webAppUrl: string;
  spreadsheetId: string;
  updatedAt: string;
}

function isValidGasWebAppUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://script.google.com/macros/s/') ||
    trimmed.startsWith('https://script.googleusercontent.com/macros/')
  );
}

function resolvePrimaryGasWebAppUrl(candidateUrl?: string | null): string {
  if (isValidGasWebAppUrl(candidateUrl)) {
    return candidateUrl!.trim();
  }
  if (isValidGasWebAppUrl(process.env.VITE_APPS_SCRIPT_URL)) {
    return process.env.VITE_APPS_SCRIPT_URL!.trim();
  }
  return (DEFAULT_SHEETS_CONFIG.webAppUrl || '').trim();
}

function loadCentralizedDbConfig(): CentralizedDbConfig {
  try {
    if (fs.existsSync(CENTRAL_CONFIG_PATH)) {
      const raw = fs.readFileSync(CENTRAL_CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && isValidGasWebAppUrl(parsed.webAppUrl)) {
        return {
          webAppUrl: parsed.webAppUrl.trim(),
          spreadsheetId: String(parsed.spreadsheetId || DEFAULT_SHEETS_CONFIG.spreadsheetId || '').trim(),
          updatedAt: parsed.updatedAt || new Date().toISOString()
        };
      }
    }
  } catch {
    // fallback to default
  }
  return {
    webAppUrl: resolvePrimaryGasWebAppUrl(),
    spreadsheetId: (DEFAULT_SHEETS_CONFIG.spreadsheetId || '').trim(),
    updatedAt: new Date().toISOString()
  };
}

function saveCentralizedDbConfig(cfg: Partial<CentralizedDbConfig>): CentralizedDbConfig {
  const current = loadCentralizedDbConfig();
  const next: CentralizedDbConfig = {
    webAppUrl: isValidGasWebAppUrl(cfg.webAppUrl) ? cfg.webAppUrl!.trim() : current.webAppUrl,
    spreadsheetId: cfg.spreadsheetId !== undefined && String(cfg.spreadsheetId).trim() !== ''
      ? String(cfg.spreadsheetId).trim()
      : current.spreadsheetId,
    updatedAt: new Date().toISOString()
  };
  try {
    fs.writeFileSync(CENTRAL_CONFIG_PATH, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // ignore fs write error
  }
  return next;
}

// ============================================================================
// CENTRALIZED SERVER-SIDE DATABASE MIRROR & LOCK SERVICE
// Ensures all users (User A, User B, multi-device) always read & write to ONE
// centralized Google Spreadsheet database without HTTP 302 / CORS issues.
// ============================================================================
interface CentralStateCache {
  data: Record<string, any[]> | null;
  spreadsheetId: string;
  version: number;
  lastFetchedAt: number;
  lastModifiedAt: string;
  fetchInFlight: Promise<Record<string, any[]> | null> | null;
  fetchInFlightForced: boolean;
}

const centralCache: CentralStateCache = {
  data: null,
  spreadsheetId: '',
  version: 1,
  lastFetchedAt: 0,
  lastModifiedAt: new Date().toISOString(),
  fetchInFlight: null,
  fetchInFlightForced: false
};

// Server-side write lock queue (LockService equivalent for concurrent requests)
let writeLockPromise: Promise<void> = Promise.resolve();

async function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  let releaseLock!: () => void;
  const nextLock = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });
  const previousLock = writeLockPromise;
  writeLockPromise = previousLock.then(() => nextLock);
  await previousLock;
  try {
    return await fn();
  } finally {
    releaseLock();
  }
}

function stampRecordIntegrity(record: any, existingRecord?: any): any {
  if (!record || typeof record !== 'object') return record;
  const nowIso = new Date().toISOString();
  const copy = { ...record };
  if (!copy.id || String(copy.id).trim() === '') {
    copy.id = `REC-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  } else {
    copy.id = String(copy.id).trim();
  }
  const preservedCreatedAt =
    (existingRecord && (existingRecord.createdAt || existingRecord.CreatedAt)) ||
    copy.createdAt ||
    copy.CreatedAt ||
    nowIso;
  copy.createdAt = preservedCreatedAt;
  copy.CreatedAt = preservedCreatedAt;
  copy.updatedAt = nowIso;
  copy.UpdatedAt = nowIso;
  return copy;
}

const ACTION_TO_MODULE_MAP: Record<string, { key: string; mode: 'upsert' | 'delete' }> = {
  addVehicle: { key: 'vehicles', mode: 'upsert' },
  updateVehicle: { key: 'vehicles', mode: 'upsert' },
  deleteVehicle: { key: 'vehicles', mode: 'delete' },
  addTax: { key: 'taxes', mode: 'upsert' },
  updateTax: { key: 'taxes', mode: 'upsert' },
  deleteTax: { key: 'taxes', mode: 'delete' },
  addFuelLog: { key: 'fuelLogs', mode: 'upsert' },
  updateFuelLog: { key: 'fuelLogs', mode: 'upsert' },
  deleteFuelLog: { key: 'fuelLogs', mode: 'delete' },
  addFinance: { key: 'finances', mode: 'upsert' },
  updateFinance: { key: 'finances', mode: 'upsert' },
  deleteFinance: { key: 'finances', mode: 'delete' },
  addPocketFlow: { key: 'pocketFlows', mode: 'upsert' },
  updatePocketFlow: { key: 'pocketFlows', mode: 'upsert' },
  deletePocketFlow: { key: 'pocketFlows', mode: 'delete' },
  addEquipmentFlow: { key: 'equipmentFlows', mode: 'upsert' },
  updateEquipmentFlow: { key: 'equipmentFlows', mode: 'upsert' },
  deleteEquipmentFlow: { key: 'equipmentFlows', mode: 'delete' },
  addTripSheet: { key: 'tripSheets', mode: 'upsert' },
  updateTripSheet: { key: 'tripSheets', mode: 'upsert' },
  deleteTripSheet: { key: 'tripSheets', mode: 'delete' },
  addTimesheet: { key: 'timesheets', mode: 'upsert' },
  updateTimesheet: { key: 'timesheets', mode: 'upsert' },
  deleteTimesheet: { key: 'timesheets', mode: 'delete' },
  addMaintenance: { key: 'maintenance', mode: 'upsert' },
  updateMaintenance: { key: 'maintenance', mode: 'upsert' },
  deleteMaintenance: { key: 'maintenance', mode: 'delete' },
  addSparepart: { key: 'sparepartInventory', mode: 'upsert' },
  updateSparepart: { key: 'sparepartInventory', mode: 'upsert' },
  deleteSparepart: { key: 'sparepartInventory', mode: 'delete' },
  addSparepartMovement: { key: 'sparepartMovements', mode: 'upsert' },
  updateSparepartMovement: { key: 'sparepartMovements', mode: 'upsert' },
  deleteSparepartMovement: { key: 'sparepartMovements', mode: 'delete' },
  addDriver: { key: 'drivers', mode: 'upsert' },
  updateDriver: { key: 'drivers', mode: 'upsert' },
  deleteDriver: { key: 'drivers', mode: 'delete' },
  addAdminStaff: { key: 'adminStaff', mode: 'upsert' },
  updateAdminStaff: { key: 'adminStaff', mode: 'upsert' },
  deleteAdminStaff: { key: 'adminStaff', mode: 'delete' },
  addSupplier: { key: 'suppliers', mode: 'upsert' },
  updateSupplier: { key: 'suppliers', mode: 'upsert' },
  deleteSupplier: { key: 'suppliers', mode: 'delete' },
  addExpenseCategory: { key: 'expenseCategories', mode: 'upsert' },
  updateExpenseCategory: { key: 'expenseCategories', mode: 'upsert' },
  deleteExpenseCategory: { key: 'expenseCategories', mode: 'delete' },
  addPaymentMethod: { key: 'paymentMethods', mode: 'upsert' },
  updatePaymentMethod: { key: 'paymentMethods', mode: 'upsert' },
  deletePaymentMethod: { key: 'paymentMethods', mode: 'delete' },
  addAccount: { key: 'accounts', mode: 'upsert' },
  updateAccount: { key: 'accounts', mode: 'upsert' },
  deleteAccount: { key: 'accounts', mode: 'delete' },
  addServiceType: { key: 'serviceTypes', mode: 'upsert' },
  updateServiceType: { key: 'serviceTypes', mode: 'upsert' },
  deleteServiceType: { key: 'serviceTypes', mode: 'delete' },
  addSimClass: { key: 'simClasses', mode: 'upsert' },
  updateSimClass: { key: 'simClasses', mode: 'upsert' },
  deleteSimClass: { key: 'simClasses', mode: 'delete' },
  addNonRentalCategory: { key: 'nonRentalCategories', mode: 'upsert' },
  updateNonRentalCategory: { key: 'nonRentalCategories', mode: 'upsert' },
  deleteNonRentalCategory: { key: 'nonRentalCategories', mode: 'delete' },
  addCompanyDeposit: { key: 'companyDeposits', mode: 'upsert' },
  updateCompanyDeposit: { key: 'companyDeposits', mode: 'upsert' },
  deleteCompanyDeposit: { key: 'companyDeposits', mode: 'delete' },
  addDepositTopUp: { key: 'depositTopUps', mode: 'upsert' },
  updateDepositTopUp: { key: 'depositTopUps', mode: 'upsert' },
  deleteDepositTopUp: { key: 'depositTopUps', mode: 'delete' },
  addDepositRequest: { key: 'depositRequests', mode: 'upsert' },
  updateDepositRequest: { key: 'depositRequests', mode: 'upsert' },
  deleteDepositRequest: { key: 'depositRequests', mode: 'delete' },
  addUser: { key: 'users', mode: 'upsert' },
  updateUser: { key: 'users', mode: 'upsert' },
  deleteUser: { key: 'users', mode: 'delete' },
  addAuditLog: { key: 'auditLogs', mode: 'upsert' },
  updateAuditLog: { key: 'auditLogs', mode: 'upsert' },
  deleteAuditLog: { key: 'auditLogs', mode: 'delete' }
};

function upsertInCentralArray(moduleKey: string, rawRecord: any) {
  if (!centralCache.data || !rawRecord || typeof rawRecord !== 'object') return rawRecord;
  const record =
    !rawRecord.id && rawRecord.item && typeof rawRecord.item === 'object'
      ? rawRecord.item
      : !rawRecord.id && rawRecord.record && typeof rawRecord.record === 'object'
        ? rawRecord.record
        : rawRecord;
  if (isServerDummyRecord(record)) {
    return record;
  }
  const list = Array.isArray(centralCache.data[moduleKey])
    ? centralCache.data[moduleKey].filter((item) => !isServerDummyRecord(item))
    : [];
  const targetId = String(record.id || '').trim();
  const existingIdx = list.findIndex((item) => String(item?.id || '').trim() === targetId);
  const stamped = stampRecordIntegrity(record, existingIdx >= 0 ? list[existingIdx] : undefined);

  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...stamped };
  } else {
    list.unshift(stamped);
  }

  centralCache.data[moduleKey] = list;
  if (moduleKey === 'equipmentFlows' || moduleKey === 'equipmentList') {
    centralCache.data.equipmentFlows = list;
    centralCache.data.equipmentList = list;
  }
  return stamped;
}

function deleteFromCentralArray(moduleKey: string, idOrPayload: any) {
  if (!centralCache.data) return;
  const targetId =
    idOrPayload && typeof idOrPayload === 'object'
      ? String(idOrPayload.id || '').trim()
      : String(idOrPayload || '').trim();
  if (!targetId) return;

  const list = Array.isArray(centralCache.data[moduleKey]) ? centralCache.data[moduleKey] : [];
  const filtered = list.filter((item) => String(item?.id || '').trim() !== targetId);
  centralCache.data[moduleKey] = filtered;
  if (moduleKey === 'equipmentFlows' || moduleKey === 'equipmentList') {
    centralCache.data.equipmentFlows = filtered;
    centralCache.data.equipmentList = filtered;
  }
}

function applyMutationToCentralMirror(action: string, payloadData: any, fullPayload: any): any {
  if (!centralCache.data) return payloadData;

  const mapped = ACTION_TO_MODULE_MAP[action];
  if (mapped) {
    if (mapped.mode === 'upsert') {
      return upsertInCentralArray(mapped.key, payloadData);
    } else {
      deleteFromCentralArray(mapped.key, payloadData);
      return payloadData;
    }
  }

  if (action === 'saveData' || action === 'updateData' || action === 'upsertRecord') {
    const mod = fullPayload?.module || fullPayload?.sheet;
    if (mod) {
      return upsertInCentralArray(mod, fullPayload?.record || payloadData);
    }
  }

  if (action === 'deleteData' || action === 'deleteRecord') {
    const mod = fullPayload?.module || fullPayload?.sheet;
    if (mod) {
      deleteFromCentralArray(mod, payloadData || fullPayload?.id);
    }
  }

  if (action === 'payTax' && payloadData) {
    if (payloadData.updatedTax) upsertInCentralArray('taxes', payloadData.updatedTax);
    if (payloadData.newFinance) upsertInCentralArray('finances', payloadData.newFinance);
    if (payloadData.updatedAccount) upsertInCentralArray('accounts', payloadData.updatedAccount);
  }

  if (action === 'topUpCompanyDeposit' && payloadData) {
    if (payloadData.updatedDeposit) upsertInCentralArray('companyDeposits', payloadData.updatedDeposit);
    if (payloadData.topUpTx) upsertInCentralArray('finances', payloadData.topUpTx);
    if (payloadData.topUpRecord) upsertInCentralArray('depositTopUps', payloadData.topUpRecord);
    if (payloadData.updatedAccount) upsertInCentralArray('accounts', payloadData.updatedAccount);
  }

  if (action === 'transferBalance' && payloadData) {
    if (payloadData.fromAccount) upsertInCentralArray('accounts', payloadData.fromAccount);
    if (payloadData.toAccount) upsertInCentralArray('accounts', payloadData.toAccount);
    if (payloadData.transferTx) upsertInCentralArray('finances', payloadData.transferTx);
  }

  if ((action === 'bulkSync' || action === 'syncAll') && payloadData && typeof payloadData === 'object') {
    for (const [k, arr] of Object.entries(payloadData)) {
      if (Array.isArray(arr)) {
        for (const rec of arr) {
          if (rec && rec.id) {
            upsertInCentralArray(k, rec);
          }
        }
      }
    }
  }

  centralCache.version += 1;
  centralCache.lastModifiedAt = new Date().toISOString();
  return payloadData;
}

/**
 * Fetches all data from Google Apps Script Web App server-to-server,
 * following HTTP 302 redirects cleanly without browser CORS blocks.
 */
async function pullFromUpstreamGas(webAppUrl: string, spreadsheetId: string, forceNocache = false): Promise<Record<string, any[]> | null> {
  if (!webAppUrl || !webAppUrl.startsWith('http')) return centralCache.data;

  if (centralCache.fetchInFlight) {
    // Share in-flight fetch if it already satisfies forceNocache, otherwise wait and run a fresh nocache=1 fetch
    if (!forceNocache || centralCache.fetchInFlightForced) {
      return centralCache.fetchInFlight;
    }
    await centralCache.fetchInFlight.catch(() => null);
  }

  const fetchPromise = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000);
    try {
      const sep = webAppUrl.includes('?') ? '&' : '?';
      const ssParam = spreadsheetId ? `&spreadsheetId=${encodeURIComponent(spreadsheetId)}` : '';
      const cacheParam = forceNocache ? '&nocache=1' : '';
      const targetUrl = `${webAppUrl}${sep}action=getAllData${cacheParam}${ssParam}&_t=${Date.now()}`;

      const response = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'Accept': 'application/json, text/plain, */*'
        },
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} dari Google Apps Script`);
      }

      const rawText = await response.text();
      if (!rawText || !rawText.trim()) {
        throw new Error('Respons kosong dari Google Apps Script');
      }

      if (rawText.trim().startsWith('<!DOCTYPE') || rawText.trim().startsWith('<html')) {
        throw new Error('Endpoint Google Apps Script mengembalikan halaman HTML login/error. Pastikan Who has access diatur ke Anyone.');
      }

      const parsed = JSON.parse(rawText);
      if (parsed && parsed.status === 'success' && parsed.data && typeof parsed.data === 'object') {
        centralCache.data = sanitizeCloudDataset(parsed.data);
        if (parsed.spreadsheetId) {
          centralCache.spreadsheetId = parsed.spreadsheetId;
        }
        centralCache.lastFetchedAt = Date.now();
        centralCache.version += 1;
        return centralCache.data;
      }
      return centralCache.data;
    } catch (err) {
      console.error('[GAS Upstream Read Warning]:', err instanceof Error ? err.message : String(err));
      return centralCache.data;
    } finally {
      clearTimeout(timeoutId);
      centralCache.fetchInFlight = null;
      centralCache.fetchInFlightForced = false;
    }
  })();

  centralCache.fetchInFlight = fetchPromise;
  centralCache.fetchInFlightForced = forceNocache;
  return fetchPromise;
}

/**
 * Sends a write mutation to Google Apps Script doPost server-to-server,
 * following HTTP 302 redirects cleanly and validating JSON response with 1 retry on transient failure.
 */
async function pushToUpstreamGas(webAppUrl: string, payloadObj: Record<string, any>): Promise<{ success: boolean; result?: any; message: string }> {
  if (!webAppUrl || !webAppUrl.startsWith('http')) {
    return { success: false, message: 'URL Google Apps Script belum dikonfigurasi.' };
  }

  const bodyString = JSON.stringify(payloadObj);
  const maxAttempts = 2;
  let lastErrorMsg = 'Gagal menyimpan ke Google Apps Script.';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);
    try {
      const response = await fetch(webAppUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
          'Accept': 'application/json, text/plain, */*'
        },
        body: bodyString,
        signal: controller.signal
      });

      const rawText = await response.text();
      if (!response.ok) {
        lastErrorMsg = `HTTP ${response.status} saat menyimpan ke Google Apps Script`;
        if (response.status >= 500 && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        return { success: false, message: lastErrorMsg };
      }

      if (rawText && rawText.trim().startsWith('{')) {
        const parsed = JSON.parse(rawText);
        const ok = parsed.status === 'success' || parsed.status === 200;
        if (!ok && attempt < maxAttempts) {
          lastErrorMsg = parsed.message || lastErrorMsg;
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        return {
          success: ok,
          result: parsed,
          message: parsed.message || 'Data berhasil disimpan ke Google Spreadsheet utama.'
        };
      }

      return {
        success: true,
        message: 'Transaksi berhasil diproses oleh Google Apps Script.'
      };
    } catch (err) {
      lastErrorMsg = err instanceof Error ? err.message : String(err);
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 700));
        continue;
      }
      return {
        success: false,
        message: lastErrorMsg
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return { success: false, message: lastErrorMsg };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));
  app.use(express.text({ type: 'text/plain', limit: '25mb' }));

  // Consistent CORS headers for all API endpoints
  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    if (req.method === 'OPTIONS') {
      res.status(200).end();
      return;
    }
    next();
  });

  // Pre-warm centralized database cache on server boot
  const bootCfg = loadCentralizedDbConfig();
  if (bootCfg.webAppUrl) {
    pullFromUpstreamGas(bootCfg.webAppUrl, bootCfg.spreadsheetId, false).catch(() => {});
  }

  // 1. Centralized Database Config Endpoint (Ensures all users & devices share the exact same WebApp URL & Spreadsheet ID)
  app.get('/api/gas/config', (_req: Request, res: Response) => {
    const cfg = loadCentralizedDbConfig();
    res.json({
      status: 'success',
      config: {
        webAppUrl: cfg.webAppUrl,
        spreadsheetId: cfg.spreadsheetId || centralCache.spreadsheetId || '',
        isConnected: Boolean(cfg.webAppUrl),
        autoSync: true,
        version: centralCache.version,
        lastModifiedAt: centralCache.lastModifiedAt
      },
      timestamp: new Date().toISOString()
    });
  });

  app.post('/api/gas/config', (req: Request, res: Response) => {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const saved = saveCentralizedDbConfig({
      webAppUrl: body.webAppUrl,
      spreadsheetId: body.spreadsheetId
    });
    res.json({
      status: 'success',
      config: saved,
      timestamp: new Date().toISOString()
    });
  });

  // 2. Centralized GET Endpoint (getAllData, ping, dbHealth) — Zero HTTP 302 / Zero CORS
  app.get('/api/gas', async (req: Request, res: Response) => {
    try {
      const action = String(req.query.action || 'getAllData').trim();
      const forceRefresh = req.query.forceRefresh === '1' || req.query.nocache === '1';
      const centralCfg = loadCentralizedDbConfig();
      const requestedUrl = String(req.query.webAppUrl || '').trim();
      const webAppUrl = isValidGasWebAppUrl(requestedUrl) ? requestedUrl : centralCfg.webAppUrl;
      const spreadsheetId = String(req.query.spreadsheetId || centralCfg.spreadsheetId || '').trim();

      if (action === 'ping') {
        res.json({
          status: 'success',
          success: true,
          spreadsheetId: centralCache.spreadsheetId || spreadsheetId,
          version: centralCache.version,
          message: '44S Ops_pro Centralized Database Engine Ready',
          timestamp: new Date().toISOString()
        });
        return;
      }

      const now = Date.now();
      const cacheAgeMs = now - centralCache.lastFetchedAt;

      // Always wait for active writes before force-refreshing live data from Google Spreadsheet
      if (forceRefresh) {
        await writeLockPromise.catch(() => {});
        await pullFromUpstreamGas(webAppUrl, spreadsheetId, true);
      } else if (!centralCache.data) {
        await pullFromUpstreamGas(webAppUrl, spreadsheetId, false);
      } else if (cacheAgeMs > 15000) {
        pullFromUpstreamGas(webAppUrl, spreadsheetId, false).catch(() => {});
      }

      if (!centralCache.data) {
        res.status(502).json({
          status: 'error',
          success: false,
          message: 'Belum dapat memuat data dari Google Spreadsheet utama. Periksa koneksi URL Web App.',
          timestamp: new Date().toISOString()
        });
        return;
      }

      res.json({
        status: 'success',
        success: true,
        fromCache: false,
        version: centralCache.version,
        spreadsheetId: centralCache.spreadsheetId || spreadsheetId,
        lastModifiedAt: centralCache.lastModifiedAt,
        timestamp: new Date().toISOString(),
        data: centralCache.data
      });
    } catch (err) {
      res.status(500).json({
        status: 'error',
        success: false,
        message: err instanceof Error ? err.message : String(err),
        timestamp: new Date().toISOString()
      });
    }
  });

  // 3. Centralized POST Endpoint (CRUD with LockService / Mutex, CreatedAt/UpdatedAt, and Instant Cache Update)
  app.post('/api/gas', async (req: Request, res: Response) => {
    try {
      const rawBody = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const action = String(rawBody.action || '').trim();
      const centralCfg = loadCentralizedDbConfig();
      const requestedUrl = String(rawBody.webAppUrl || '').trim();
      const webAppUrl = isValidGasWebAppUrl(requestedUrl) ? requestedUrl : centralCfg.webAppUrl;
      const spreadsheetId = String(rawBody.spreadsheetId || centralCfg.spreadsheetId || '').trim();
      const payloadData = rawBody.data !== undefined ? rawBody.data : rawBody.payload;

      if (!action) {
        res.status(400).json({
          status: 'error',
          success: false,
          message: 'Parameter action wajib diisi.',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // If central cache hasn't finished initial load yet, ensure it is loaded before applying mutation
      if (!centralCache.data && webAppUrl) {
        await pullFromUpstreamGas(webAppUrl, spreadsheetId, false);
      }

      const mutationOutcome = await withWriteLock(async () => {
        const isDeleteAction = action.startsWith('delete');
        if (!isDeleteAction && isServerDummyRecord(payloadData)) {
          return {
            stampedData: payloadData,
            upstreamRes: { success: true, message: 'Data dummy diabaikan agar database utama tetap bersih.' }
          };
        }

        let cleanPayloadData = payloadData;
        if ((action === 'bulkSync' || action === 'syncAll') && payloadData && typeof payloadData === 'object') {
          cleanPayloadData = sanitizeCloudDataset(payloadData);
        }

        // 1. Apply mutation to centralized server mirror with CreatedAt / UpdatedAt timestamps
        const stampedData = applyMutationToCentralMirror(action, cleanPayloadData, rawBody);
        centralCache.version += 1;
        centralCache.lastModifiedAt = new Date().toISOString();

        // 2. Forward write to Google Apps Script (Spreadsheet utama)
        const upstreamPayload = {
          ...rawBody,
          action,
          spreadsheetId,
          payload: stampedData,
          data: stampedData
        };

        const upstreamRes = await pushToUpstreamGas(webAppUrl, upstreamPayload);
        if (upstreamRes.success) {
          centralCache.lastFetchedAt = Date.now();
        }
        return {
          stampedData,
          upstreamRes
        };
      });

      res.json({
        status: 'success',
        success: true,
        action,
        version: centralCache.version,
        spreadsheetId: centralCache.spreadsheetId || spreadsheetId,
        message: mutationOutcome.upstreamRes.message || 'Data berhasil disimpan dan disinkronkan ke Spreadsheet utama.',
        upstreamSynced: mutationOutcome.upstreamRes.success,
        record: mutationOutcome.stampedData,
        data: centralCache.data,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      res.status(500).json({
        status: 'error',
        success: false,
        message: err instanceof Error ? err.message : String(err),
        timestamp: new Date().toISOString()
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[44S Ops_pro Server] Running on http://0.0.0.0:${PORT} (Centralized GAS Database Proxy Active)`);
  });
}

startServer();
