// Vercel & External Hosting Serverless Proxy for Google Apps Script Centralized Database
// Follows HTTP 302 redirects server-side (script.google.com -> script.googleusercontent.com)
// to eliminate browser CORS errors and ensure all users connect to ONE centralized Spreadsheet.

const PRIMARY_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbyi_YS56LQrDmnNZhLtrO9WhqmcVsbsBGsX7RdxJzRRvRxhSt-BMFjjH-DTkaP-O16E/exec';
const PRIMARY_SPREADSHEET_ID = '1t1ee020c3-14138044263';

const DUMMY_ID_SET = new Set([
  'DEP-001', 'DEP-002', 'DEP-003', 'DEP-004',
  'ACC-BCA', 'ACC-MANDIRI', 'ACC-CASH', 'ACC-ETOLL', 'ACC-BRI-SINAR', 'ACC-BNI-MAJU',
  'V-001', 'V-002', 'V-003', 'V-004', 'V-005', 'V-006',
  'TAX-001', 'TAX-002', 'TAX-003', 'TAX-004', 'TAX-005', 'TAX-006',
  'FL-001', 'FL-002', 'FL-003', 'FL-004', 'FL-005', 'FL-006',
  'FIN-001', 'FIN-002', 'FIN-003', 'FIN-004', 'FIN-005', 'FIN-006', 'FIN-007', 'FIN-008', 'FIN-009', 'FIN-010',
  'TS-001', 'TS-002', 'TS-003', 'TS-004',
  'MNT-001', 'MNT-002', 'MNT-003',
  'DRV-001', 'DRV-002', 'DRV-003', 'DRV-004', 'DRV-005', 'DRV-006', 'DRV-007', 'DRV-008', 'DRV-009', 'DRV-010',
  'LOG-001', 'LOG-002', 'LOG-003', 'LOG-004', 'LOG-005', 'LOG-006', 'LOG-007', 'LOG-008', 'LOG-009', 'LOG-010',
  'EQ-001', 'EQ-002', 'EQ-003', 'EQ-004', 'EQ-005', 'EQ-006',
  'SAKU-001', 'SAKU-002', 'SAKU-003', 'SAKU-004',
  'SUP-001', 'SUP-002', 'SUP-003', 'SUP-004', 'SUP-005', 'SUP-006',
  'ADM-001', 'ADM-002', 'ADM-003', 'ADM-004', 'ADM-005',
  'TOP-202608-01', 'TOP-202608-02', 'TOP-202608-03', 'TOP-202608-04',
  'REQ-DEP-202608-01', 'REQ-DEP-202608-02', 'REQ-DEP-202608-03', 'REQ-DEP-202608-04', 'REQ-DEP-202608-05', 'REQ-DEP-202608-06',
  'INV-SP-001', 'INV-SP-002', 'INV-SP-003', 'INV-SP-004', 'INV-SP-005', 'INV-SP-006',
  'INV-SP-007', 'INV-SP-008', 'INV-SP-009', 'INV-SP-010', 'INV-SP-011', 'INV-SP-012',
  'MOV-SP-001', 'MOV-SP-002', 'MOV-SP-003', 'MOV-SP-004', 'MOV-SP-005'
]);

const DUMMY_PLATES_SET = new Set([
  'B 9482 TDE',
  'B 9812 UXA',
  'D 8841 ABG',
  'B 1409 PYX',
  'B 2391 POK',
  'B 7710 KLM'
]);

function isDummyRecord(rec) {
  if (!rec || typeof rec !== 'object') return false;
  const rawId = String(rec.id || '').trim();
  if (rawId && (DUMMY_ID_SET.has(rawId) || rawId.startsWith('__SYS_MASTER_SYNC_'))) return true;
  const plate = String(rec.nopol || rec.plateNumber || rec['No. Polisi'] || '').trim().toUpperCase();
  if (plate && DUMMY_PLATES_SET.has(plate)) return true;
  return false;
}

function sanitizeDataset(data) {
  if (!data || typeof data !== 'object') return data;
  const cleaned = {};
  for (const [k, v] of Object.entries(data)) {
    if (Array.isArray(v)) {
      cleaned[k] = v.filter((item) => !isDummyRecord(item));
    } else {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

function isValidGasWebAppUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://script.google.com/macros/s/') ||
    trimmed.startsWith('https://script.googleusercontent.com/macros/')
  );
}

function resolveGasUrl(candidate) {
  if (isValidGasWebAppUrl(candidate)) return candidate.trim();
  if (isValidGasWebAppUrl(process.env.VITE_APPS_SCRIPT_URL)) {
    return process.env.VITE_APPS_SCRIPT_URL.trim();
  }
  return PRIMARY_GAS_WEBAPP_URL;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    if (req.method === 'GET') {
      const action = String(req.query?.action || 'getAllData').trim();
      const forceRefresh = req.query?.forceRefresh === '1' || req.query?.nocache === '1';
      const webAppUrl = resolveGasUrl(req.query?.webAppUrl);
      const spreadsheetId = String(req.query?.spreadsheetId || PRIMARY_SPREADSHEET_ID).trim();

      const sep = webAppUrl.includes('?') ? '&' : '?';
      const ssParam = spreadsheetId ? `&spreadsheetId=${encodeURIComponent(spreadsheetId)}` : '';
      const cacheParam = forceRefresh ? '&nocache=1' : '';
      const targetUrl = `${webAppUrl}${sep}action=${encodeURIComponent(action)}${cacheParam}${ssParam}&_t=${Date.now()}`;

      const upstreamRes = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          Accept: 'application/json, text/plain, */*'
        }
      });

      const rawText = await upstreamRes.text();
      if (!upstreamRes.ok) {
        return res.status(upstreamRes.status).json({
          status: 'error',
          success: false,
          message: `HTTP ${upstreamRes.status} dari Google Apps Script`
        });
      }

      const parsed = JSON.parse(rawText);
      if (parsed && parsed.data && typeof parsed.data === 'object') {
        parsed.data = sanitizeDataset(parsed.data);
      }
      return res.status(200).json({
        ...parsed,
        success: parsed.status === 'success' || parsed.status === 200,
        spreadsheetId: parsed.spreadsheetId || spreadsheetId
      });
    }

    if (req.method === 'POST') {
      const rawBody = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const action = String(rawBody.action || '').trim();
      const webAppUrl = resolveGasUrl(rawBody.webAppUrl);
      const spreadsheetId = String(rawBody.spreadsheetId || PRIMARY_SPREADSHEET_ID).trim();
      const payloadData = rawBody.data !== undefined ? rawBody.data : rawBody.payload;

      const isDeleteAction = action.startsWith('delete');
      if (!isDeleteAction && isDummyRecord(payloadData)) {
        return res.status(200).json({
          status: 'success',
          success: true,
          action,
          message: 'Data dummy diabaikan agar database utama tetap bersih.'
        });
      }

      const nowIso = new Date().toISOString();
      let stampedData = payloadData;
      if ((action === 'bulkSync' || action === 'syncAll') && payloadData && typeof payloadData === 'object') {
        stampedData = sanitizeDataset(payloadData);
      } else if (payloadData && typeof payloadData === 'object' && !Array.isArray(payloadData)) {
        stampedData = {
          ...payloadData,
          createdAt: payloadData.createdAt || payloadData.CreatedAt || nowIso,
          CreatedAt: payloadData.CreatedAt || payloadData.createdAt || nowIso,
          updatedAt: nowIso,
          UpdatedAt: nowIso
        };
      }

      const upstreamPayload = {
        ...rawBody,
        action,
        spreadsheetId,
        payload: stampedData,
        data: stampedData
      };

      let upstreamRes;
      let rawText = '';
      for (let attempt = 1; attempt <= 2; attempt++) {
        upstreamRes = await fetch(webAppUrl, {
          method: 'POST',
          redirect: 'follow',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
            Accept: 'application/json, text/plain, */*'
          },
          body: JSON.stringify(upstreamPayload)
        });
        rawText = await upstreamRes.text();
        if (upstreamRes.ok || attempt === 2) break;
        await new Promise((r) => setTimeout(r, 700));
      }

      if (!upstreamRes || !upstreamRes.ok) {
        return res.status(upstreamRes ? upstreamRes.status : 502).json({
          status: 'error',
          success: false,
          action,
          message: `HTTP ${upstreamRes ? upstreamRes.status : 502} saat menyimpan ke Google Apps Script`,
          timestamp: nowIso
        });
      }

      let parsed = {};
      if (rawText && rawText.trim().startsWith('{')) {
        parsed = JSON.parse(rawText);
      }

      const isOk = parsed.status === undefined || parsed.status === 'success' || parsed.status === 200;
      return res.status(isOk ? 200 : 502).json({
        status: isOk ? 'success' : 'error',
        success: isOk,
        action,
        spreadsheetId,
        record: stampedData,
        ...parsed,
        timestamp: nowIso
      });
    }

    return res.status(405).json({ status: 'error', success: false, message: 'Method Not Allowed' });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      success: false,
      message: err instanceof Error ? err.message : String(err),
      timestamp: new Date().toISOString()
    });
  }
}
