const PRIMARY_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbyi_YS56LQrDmnNZhLtrO9WhqmcVsbsBGsX7RdxJzRRvRxhSt-BMFjjH-DTkaP-O16E/exec';
const PRIMARY_SPREADSHEET_ID = '1t1ee020c3-14138044263';

function isValidGasWebAppUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://script.google.com/macros/s/') ||
    trimmed.startsWith('https://script.googleusercontent.com/macros/')
  );
}

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const envUrl = process.env.VITE_APPS_SCRIPT_URL;
  const webAppUrl = isValidGasWebAppUrl(envUrl) ? envUrl.trim() : PRIMARY_GAS_WEBAPP_URL;

  return res.status(200).json({
    status: 'success',
    success: true,
    config: {
      webAppUrl,
      spreadsheetId: PRIMARY_SPREADSHEET_ID,
      isConnected: true,
      autoSync: true
    },
    timestamp: new Date().toISOString()
  });
}
