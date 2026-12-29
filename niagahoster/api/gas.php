<?php
/**
 * 44S Ops_pro — Drop-in MySQL Backend API untuk Hosting Niagahoster (PHP 8+ & MySQL/MariaDB)
 * Menerapkan kontrak JSON identik dengan endpoint /api/gas sehingga seluruh fitur
 * frontend (CRUD, multi-user sync, RBAC, cetak PDF, backup CSV) berjalan tanpa perubahan.
 */

declare(strict_types=1);

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, proxy-revalidate');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');

// Strict CORS: default same-origin only, or exact configured origin in config.php
try {
    $cfg = loadDbConfig();
} catch (Throwable $e) {
    http_response_code(503);
    echo json_encode([
        'status' => 'error',
        'success' => false,
        'message' => $e->getMessage(),
        'timestamp' => gmdate('c'),
    ]);
    exit;
}

$allowedOrigin = trim((string) ($cfg['CORS_ALLOWED_ORIGIN'] ?? ''));
$requestOrigin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));
if ($allowedOrigin !== '' && $requestOrigin !== '' && hash_equals($allowedOrigin, $requestOrigin)) {
    header('Access-Control-Allow-Origin: ' . $allowedOrigin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, Authorization, X-Requested-With');

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($method === 'OPTIONS') {
    http_response_code(200);
    exit;
}

try {
    $pdo = getDbConnection($cfg);
    $dbLabel = 'mysql:' . (string) $cfg['DB_NAME'];

    if ($method === 'GET') {
        $action = trim((string) ($_GET['action'] ?? 'getAllData'));
        if ($action === 'ping' || $action === 'health') {
            echo json_encode([
                'status' => 'success',
                'success' => true,
                'backend' => 'mysql',
                'version' => getDbVersion($pdo),
                'spreadsheetId' => $dbLabel,
                'timestamp' => gmdate('c'),
            ]);
            exit;
        }

        if ($action === 'getAllData' || $action === 'getData') {
            $data = fetchAllDatasets($pdo);
            echo json_encode([
                'status' => 'success',
                'success' => true,
                'backend' => 'mysql',
                'version' => getDbVersion($pdo),
                'spreadsheetId' => $dbLabel,
                'data' => $data,
                'timestamp' => gmdate('c'),
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            exit;
        }

        http_response_code(400);
        echo json_encode(['status' => 'error', 'success' => false, 'message' => 'Action GET tidak dikenal.']);
        exit;
    }

    if ($method === 'POST') {
        $rawInput = file_get_contents('php://input');
        $body = is_string($rawInput) && trim($rawInput) !== '' ? json_decode($rawInput, true) : [];
        if (!is_array($body)) {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'success' => false, 'message' => 'Format JSON tidak valid.']);
            exit;
        }

        $action = trim((string) ($body['action'] ?? ''));
        $payload = $body['data'] ?? ($body['payload'] ?? []);
        if ($action === '') {
            http_response_code(400);
            echo json_encode(['status' => 'error', 'success' => false, 'message' => 'Parameter action wajib diisi.']);
            exit;
        }

        if ($action === 'initDatabase') {
            applySchemaSql($pdo, dirname(__DIR__) . '/schema.sql');
            echo json_encode([
                'status' => 'success',
                'success' => true,
                'action' => $action,
                'backend' => 'mysql',
                'version' => getDbVersion($pdo),
                'spreadsheetId' => $dbLabel,
                'message' => 'Seluruh tabel database MySQL berhasil diverifikasi.',
                'timestamp' => gmdate('c'),
            ]);
            exit;
        }

        $pdo->beginTransaction();
        $resultRecord = $payload;

        if (isset(MYSQL_ACTION_MAP[$action])) {
            $route = MYSQL_ACTION_MAP[$action];
            if ($route['mode'] === 'upsert' && is_array($payload)) {
                $resultRecord = upsertModuleRecord($pdo, $route['key'], $payload);
            } elseif ($route['mode'] === 'delete') {
                deleteModuleRecord($pdo, $route['key'], $payload);
            }
        } elseif (in_array($action, ['saveData', 'updateData', 'upsertRecord'], true)) {
            $mod = (string) ($body['module'] ?? $body['sheet'] ?? '');
            $rec = is_array($body['record'] ?? null) ? $body['record'] : (is_array($payload) ? $payload : []);
            if ($mod !== '' && !empty($rec)) {
                $resultRecord = upsertModuleRecord($pdo, $mod, $rec);
            }
        } elseif (in_array($action, ['deleteData', 'deleteRecord'], true)) {
            $mod = (string) ($body['module'] ?? $body['sheet'] ?? '');
            if ($mod !== '') {
                deleteModuleRecord($pdo, $mod, $payload ?: ($body['id'] ?? ''));
            }
        } elseif ($action === 'payTax' && is_array($payload)) {
            if (is_array($payload['updatedTax'] ?? null)) {
                upsertModuleRecord($pdo, 'taxes', $payload['updatedTax']);
            }
            if (is_array($payload['newFinance'] ?? null)) {
                upsertModuleRecord($pdo, 'finances', $payload['newFinance']);
            }
            if (is_array($payload['updatedAccount'] ?? null)) {
                upsertModuleRecord($pdo, 'accounts', $payload['updatedAccount']);
            }
        } elseif ($action === 'topUpCompanyDeposit' && is_array($payload)) {
            if (is_array($payload['updatedDeposit'] ?? null)) {
                upsertModuleRecord($pdo, 'companyDeposits', $payload['updatedDeposit']);
            }
            if (is_array($payload['topUpTx'] ?? null)) {
                upsertModuleRecord($pdo, 'finances', $payload['topUpTx']);
            }
            if (is_array($payload['topUpRecord'] ?? null)) {
                upsertModuleRecord($pdo, 'depositTopUps', $payload['topUpRecord']);
            }
            if (is_array($payload['updatedAccount'] ?? null)) {
                upsertModuleRecord($pdo, 'accounts', $payload['updatedAccount']);
            }
        } elseif ($action === 'transferBalance' && is_array($payload)) {
            if (is_array($payload['fromAccount'] ?? null)) {
                upsertModuleRecord($pdo, 'accounts', $payload['fromAccount']);
            }
            if (is_array($payload['toAccount'] ?? null)) {
                upsertModuleRecord($pdo, 'accounts', $payload['toAccount']);
            }
            if (is_array($payload['transferTx'] ?? null)) {
                upsertModuleRecord($pdo, 'finances', $payload['transferTx']);
            }
        } elseif ($action === 'saveNotifConfig' && is_array($payload)) {
            saveAppSetting($pdo, 'notifConfig', $payload);
        } elseif (in_array($action, ['bulkSync', 'syncAll'], true) && is_array($payload)) {
            foreach ($payload as $modKey => $items) {
                if ($modKey === 'notifConfig' && is_array($items)) {
                    saveAppSetting($pdo, 'notifConfig', $items);
                    continue;
                }
                if (!is_array($items)) {
                    continue;
                }
                if (normalizeModuleKey((string) $modKey) === null) {
                    continue;
                }
                foreach ($items as $item) {
                    if (is_array($item) && !empty($item['id'])) {
                        upsertModuleRecord($pdo, (string) $modKey, $item);
                    }
                }
            }
        } else {
            $pdo->rollBack();
            http_response_code(400);
            echo json_encode([
                'status' => 'error',
                'success' => false,
                'action' => $action,
                'message' => 'Action POST tidak dikenal.',
            ]);
            exit;
        }

        $version = bumpDbVersion($pdo);
        $pdo->commit();

        $allData = fetchAllDatasets($pdo);
        echo json_encode([
            'status' => 'success',
            'success' => true,
            'action' => $action,
            'backend' => 'mysql',
            'version' => $version,
            'spreadsheetId' => $dbLabel,
            'record' => $resultRecord,
            'data' => $allData,
            'message' => 'Data berhasil disimpan ke database MySQL.',
            'timestamp' => gmdate('c'),
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    http_response_code(405);
    echo json_encode(['status' => 'error', 'success' => false, 'message' => 'Method Not Allowed']);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[44S Ops_pro MySQL API] ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'success' => false,
        'message' => 'Terjadi kesalahan saat memproses database MySQL.',
        'timestamp' => gmdate('c'),
    ]);
}
