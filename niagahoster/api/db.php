<?php
/**
 * 44S Ops_pro — Centralized MySQL (PDO) Database Layer for Niagahoster
 * Seluruh query menggunakan prepared statements & allowlist nama tabel/kolom.
 */

declare(strict_types=1);

const MYSQL_MODULE_MAP = [
    'vehicles' => [
        'table' => 'vehicles',
        'cols' => ['nopol' => 'nopol', 'brand' => 'brand', 'owner_company' => 'ownerCompany', 'status' => 'status'],
    ],
    'taxes' => [
        'table' => 'taxes',
        'cols' => ['vehicle_id' => 'vehicleId', 'nopol' => 'nopol', 'due_date' => 'dueDate', 'status' => 'status', 'amount' => 'amount'],
    ],
    'fuelLogs' => [
        'table' => 'fuel_logs',
        'cols' => ['date' => 'date', 'vehicle_id' => 'vehicleId', 'nopol' => 'nopol', 'driver_name' => 'driverName', 'company_name' => 'companyName', 'amount' => 'totalCost'],
    ],
    'finances' => [
        'table' => 'finances',
        'cols' => ['date' => 'date', 'vehicle_id' => 'vehicleId', 'nopol' => 'nopol', 'company_name' => 'companyName', 'category' => 'category', 'type' => 'type', 'amount' => 'amount', 'account_id' => 'accountId', 'handover_by' => 'handoverBy'],
    ],
    'pocketFlows' => [
        'table' => 'pocket_flows',
        'cols' => ['date' => 'date', 'trip_code' => 'tripCode', 'driver_name' => 'driverName', 'nopol' => 'nopol', 'disbursed_by' => 'disbursedBy', 'status' => 'status', 'amount' => 'totalGiven'],
    ],
    'equipmentFlows' => [
        'table' => 'equipment_flows',
        'cols' => ['date' => 'date', 'equipment_name' => 'equipmentName', 'category' => 'category', 'nopol' => 'nopol', 'owner_company' => 'ownerCompany', 'handover_by' => 'handoverBy', 'amount' => 'totalAmount'],
    ],
    'tripSheets' => [
        'table' => 'trip_sheets',
        'cols' => ['trip_number' => 'tripNumber', 'departure_date' => 'departureDate', 'nopol' => 'nopol', 'driver_name' => 'driverName', 'company_name' => 'companyName', 'dispatcher_name' => 'dispatcherName', 'status' => 'status', 'amount' => 'totalPocketDisbursed'],
    ],
    'timesheets' => [
        'table' => 'timesheets',
        'cols' => ['date' => 'date', 'nopol' => 'nopol', 'driver_name' => 'driverName', 'status' => 'status'],
    ],
    'maintenance' => [
        'table' => 'maintenance',
        'cols' => ['date' => 'date', 'nopol' => 'nopol', 'status' => 'status', 'amount' => 'totalCost'],
    ],
    'sparepartInventory' => [
        'table' => 'sparepart_inventory',
        'cols' => ['part_code' => 'partCode', 'part_name' => 'partName', 'category' => 'category', 'status' => 'status'],
    ],
    'sparepartMovements' => [
        'table' => 'sparepart_movements',
        'cols' => ['date' => 'date', 'part_code' => 'partCode', 'nopol' => 'nopol', 'type' => 'movementType'],
    ],
    'drivers' => [
        'table' => 'drivers',
        'cols' => ['name' => 'name', 'phone' => 'phone', 'status' => 'status'],
    ],
    'accounts' => [
        'table' => 'accounts',
        'cols' => ['account_name' => 'accountName', 'company_name' => 'companyName', 'account_number' => 'accountNumber', 'amount' => 'currentBalance'],
    ],
    'companyDeposits' => [
        'table' => 'company_deposits',
        'cols' => ['company_name' => 'companyName', 'status' => 'status', 'amount' => 'remainingBalance'],
    ],
    'depositTopUps' => [
        'table' => 'deposit_top_ups',
        'cols' => ['date' => 'date', 'company_name' => 'companyName', 'amount' => 'amount'],
    ],
    'depositRequests' => [
        'table' => 'deposit_requests',
        'cols' => ['date' => 'requestDate', 'company_name' => 'companyName', 'status' => 'status', 'amount' => 'amount'],
    ],
    'adminStaff' => [
        'table' => 'admin_staff',
        'cols' => ['name' => 'name', 'department' => 'department', 'status' => 'status'],
    ],
    'suppliers' => [
        'table' => 'suppliers',
        'cols' => ['name' => 'name', 'category' => 'category', 'status' => 'status'],
    ],
    'expenseCategories' => [
        'table' => 'expense_categories',
        'cols' => ['name' => 'name', 'category' => 'category'],
    ],
    'paymentMethods' => [
        'table' => 'payment_methods',
        'cols' => ['name' => 'name', 'category' => 'category'],
    ],
    'serviceTypes' => [
        'table' => 'service_types',
        'cols' => ['name' => 'name', 'category' => 'category'],
    ],
    'simClasses' => [
        'table' => 'sim_classes',
        'cols' => ['name' => 'name'],
    ],
    'nonRentalCategories' => [
        'table' => 'non_rental_categories',
        'cols' => ['name' => 'name'],
    ],
    'users' => [
        'table' => 'users',
        'cols' => ['name' => 'name', 'username' => 'username', 'email' => 'email', 'role' => 'role', 'status' => 'status'],
    ],
    'auditLogs' => [
        'table' => 'audit_logs',
        'cols' => ['date' => 'timestamp', 'user_id' => 'userId', 'module' => 'module', 'action' => 'action'],
    ],
];

const MYSQL_ACTION_MAP = [
    'addVehicle' => ['key' => 'vehicles', 'mode' => 'upsert'],
    'updateVehicle' => ['key' => 'vehicles', 'mode' => 'upsert'],
    'deleteVehicle' => ['key' => 'vehicles', 'mode' => 'delete'],
    'addTax' => ['key' => 'taxes', 'mode' => 'upsert'],
    'updateTax' => ['key' => 'taxes', 'mode' => 'upsert'],
    'deleteTax' => ['key' => 'taxes', 'mode' => 'delete'],
    'addFuelLog' => ['key' => 'fuelLogs', 'mode' => 'upsert'],
    'updateFuelLog' => ['key' => 'fuelLogs', 'mode' => 'upsert'],
    'deleteFuelLog' => ['key' => 'fuelLogs', 'mode' => 'delete'],
    'addFinance' => ['key' => 'finances', 'mode' => 'upsert'],
    'updateFinance' => ['key' => 'finances', 'mode' => 'upsert'],
    'deleteFinance' => ['key' => 'finances', 'mode' => 'delete'],
    'addPocketFlow' => ['key' => 'pocketFlows', 'mode' => 'upsert'],
    'updatePocketFlow' => ['key' => 'pocketFlows', 'mode' => 'upsert'],
    'deletePocketFlow' => ['key' => 'pocketFlows', 'mode' => 'delete'],
    'addEquipmentFlow' => ['key' => 'equipmentFlows', 'mode' => 'upsert'],
    'updateEquipmentFlow' => ['key' => 'equipmentFlows', 'mode' => 'upsert'],
    'deleteEquipmentFlow' => ['key' => 'equipmentFlows', 'mode' => 'delete'],
    'addTripSheet' => ['key' => 'tripSheets', 'mode' => 'upsert'],
    'updateTripSheet' => ['key' => 'tripSheets', 'mode' => 'upsert'],
    'deleteTripSheet' => ['key' => 'tripSheets', 'mode' => 'delete'],
    'addTimesheet' => ['key' => 'timesheets', 'mode' => 'upsert'],
    'updateTimesheet' => ['key' => 'timesheets', 'mode' => 'upsert'],
    'deleteTimesheet' => ['key' => 'timesheets', 'mode' => 'delete'],
    'addMaintenance' => ['key' => 'maintenance', 'mode' => 'upsert'],
    'updateMaintenance' => ['key' => 'maintenance', 'mode' => 'upsert'],
    'deleteMaintenance' => ['key' => 'maintenance', 'mode' => 'delete'],
    'addSparepart' => ['key' => 'sparepartInventory', 'mode' => 'upsert'],
    'updateSparepart' => ['key' => 'sparepartInventory', 'mode' => 'upsert'],
    'deleteSparepart' => ['key' => 'sparepartInventory', 'mode' => 'delete'],
    'addSparepartMovement' => ['key' => 'sparepartMovements', 'mode' => 'upsert'],
    'updateSparepartMovement' => ['key' => 'sparepartMovements', 'mode' => 'upsert'],
    'deleteSparepartMovement' => ['key' => 'sparepartMovements', 'mode' => 'delete'],
    'addDriver' => ['key' => 'drivers', 'mode' => 'upsert'],
    'updateDriver' => ['key' => 'drivers', 'mode' => 'upsert'],
    'deleteDriver' => ['key' => 'drivers', 'mode' => 'delete'],
    'addAdminStaff' => ['key' => 'adminStaff', 'mode' => 'upsert'],
    'updateAdminStaff' => ['key' => 'adminStaff', 'mode' => 'upsert'],
    'deleteAdminStaff' => ['key' => 'adminStaff', 'mode' => 'delete'],
    'addSupplier' => ['key' => 'suppliers', 'mode' => 'upsert'],
    'updateSupplier' => ['key' => 'suppliers', 'mode' => 'upsert'],
    'deleteSupplier' => ['key' => 'suppliers', 'mode' => 'delete'],
    'addExpenseCategory' => ['key' => 'expenseCategories', 'mode' => 'upsert'],
    'updateExpenseCategory' => ['key' => 'expenseCategories', 'mode' => 'upsert'],
    'deleteExpenseCategory' => ['key' => 'expenseCategories', 'mode' => 'delete'],
    'addPaymentMethod' => ['key' => 'paymentMethods', 'mode' => 'upsert'],
    'updatePaymentMethod' => ['key' => 'paymentMethods', 'mode' => 'upsert'],
    'deletePaymentMethod' => ['key' => 'paymentMethods', 'mode' => 'delete'],
    'addAccount' => ['key' => 'accounts', 'mode' => 'upsert'],
    'updateAccount' => ['key' => 'accounts', 'mode' => 'upsert'],
    'deleteAccount' => ['key' => 'accounts', 'mode' => 'delete'],
    'addServiceType' => ['key' => 'serviceTypes', 'mode' => 'upsert'],
    'updateServiceType' => ['key' => 'serviceTypes', 'mode' => 'upsert'],
    'deleteServiceType' => ['key' => 'serviceTypes', 'mode' => 'delete'],
    'addSimClass' => ['key' => 'simClasses', 'mode' => 'upsert'],
    'updateSimClass' => ['key' => 'simClasses', 'mode' => 'upsert'],
    'deleteSimClass' => ['key' => 'simClasses', 'mode' => 'delete'],
    'addNonRentalCategory' => ['key' => 'nonRentalCategories', 'mode' => 'upsert'],
    'updateNonRentalCategory' => ['key' => 'nonRentalCategories', 'mode' => 'upsert'],
    'deleteNonRentalCategory' => ['key' => 'nonRentalCategories', 'mode' => 'delete'],
    'addCompanyDeposit' => ['key' => 'companyDeposits', 'mode' => 'upsert'],
    'updateCompanyDeposit' => ['key' => 'companyDeposits', 'mode' => 'upsert'],
    'deleteCompanyDeposit' => ['key' => 'companyDeposits', 'mode' => 'delete'],
    'addDepositTopUp' => ['key' => 'depositTopUps', 'mode' => 'upsert'],
    'updateDepositTopUp' => ['key' => 'depositTopUps', 'mode' => 'upsert'],
    'deleteDepositTopUp' => ['key' => 'depositTopUps', 'mode' => 'delete'],
    'addDepositRequest' => ['key' => 'depositRequests', 'mode' => 'upsert'],
    'updateDepositRequest' => ['key' => 'depositRequests', 'mode' => 'upsert'],
    'deleteDepositRequest' => ['key' => 'depositRequests', 'mode' => 'delete'],
    'addUser' => ['key' => 'users', 'mode' => 'upsert'],
    'updateUser' => ['key' => 'users', 'mode' => 'upsert'],
    'deleteUser' => ['key' => 'users', 'mode' => 'delete'],
    'addAuditLog' => ['key' => 'auditLogs', 'mode' => 'upsert'],
    'updateAuditLog' => ['key' => 'auditLogs', 'mode' => 'upsert'],
    'deleteAuditLog' => ['key' => 'auditLogs', 'mode' => 'delete'],
];

const MYSQL_DUMMY_IDS = [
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
    'MOV-SP-001', 'MOV-SP-002', 'MOV-SP-003', 'MOV-SP-004', 'MOV-SP-005',
];

const MYSQL_DUMMY_PLATES = ['B 9482 TDE', 'B 9812 UXA', 'D 8841 ABG', 'B 1409 PYX', 'B 2391 POK', 'B 7710 KLM'];

function loadDbConfig(): array
{
    $configFile = __DIR__ . '/config.php';
    if (!is_file($configFile)) {
        throw new RuntimeException('Database belum dikonfigurasi. Jalankan install.php terlebih dahulu.');
    }
    $cfg = require $configFile;
    if (!is_array($cfg) || empty($cfg['DB_NAME']) || empty($cfg['DB_USER'])) {
        throw new RuntimeException('Konfigurasi database MySQL tidak lengkap.');
    }
    return $cfg;
}

function getDbConnection(array $cfg): PDO
{
    $host = (string) ($cfg['DB_HOST'] ?? 'localhost');
    $port = (string) ($cfg['DB_PORT'] ?? '3306');
    $name = (string) $cfg['DB_NAME'];
    $user = (string) $cfg['DB_USER'];
    $pass = (string) ($cfg['DB_PASS'] ?? '');

    $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
    return new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
}

function isDummyRecordMysql($rec): bool
{
    if (!is_array($rec)) {
        return false;
    }
    $id = trim((string) ($rec['id'] ?? ''));
    if ($id !== '' && (in_array($id, MYSQL_DUMMY_IDS, true) || str_starts_with($id, '__SYS_MASTER_SYNC_'))) {
        return true;
    }
    $plate = strtoupper(trim((string) ($rec['nopol'] ?? $rec['plateNumber'] ?? '')));
    if ($plate !== '' && in_array($plate, MYSQL_DUMMY_PLATES, true)) {
        return true;
    }
    return false;
}

function normalizeModuleKey(string $key): ?string
{
    if ($key === 'equipmentList') {
        return 'equipmentFlows';
    }
    if (isset(MYSQL_MODULE_MAP[$key])) {
        return $key;
    }
    return null;
}

function getDbVersion(PDO $pdo): int
{
    $stmt = $pdo->prepare('SELECT meta_value FROM app_meta WHERE meta_key = ? LIMIT 1');
    $stmt->execute(['db_version']);
    $val = $stmt->fetchColumn();
    return $val !== false ? (int) $val : 1;
}

function bumpDbVersion(PDO $pdo): int
{
    $next = getDbVersion($pdo) + 1;
    $stmt = $pdo->prepare(
        'INSERT INTO app_meta (meta_key, meta_value) VALUES (?, ?) ' .
        'ON DUPLICATE KEY UPDATE meta_value = VALUES(meta_value)'
    );
    $stmt->execute(['db_version', (string) $next]);
    return $next;
}

function upsertModuleRecord(PDO $pdo, string $moduleKey, array $rawRecord): array
{
    $normKey = normalizeModuleKey($moduleKey);
    if ($normKey === null || isDummyRecordMysql($rawRecord)) {
        return $rawRecord;
    }

    $record = $rawRecord;
    if (empty($record['id']) && isset($record['item']) && is_array($record['item'])) {
        $record = $record['item'];
    } elseif (empty($record['id']) && isset($record['record']) && is_array($record['record'])) {
        $record = $record['record'];
    }

    $id = trim((string) ($record['id'] ?? ''));
    if ($id === '') {
        $id = strtoupper(substr($normKey, 0, 3)) . '-' . (string) round(microtime(true) * 1000);
        $record['id'] = $id;
    }

    $meta = MYSQL_MODULE_MAP[$normKey];
    $table = $meta['table'];
    $nowIso = gmdate('c');

    // Preserve existing createdAt & merge existing JSON fields on partial update
    $selStmt = $pdo->prepare("SELECT data_json, created_at FROM `{$table}` WHERE id = ? LIMIT 1");
    $selStmt->execute([$id]);
    $existing = $selStmt->fetch();

    if ($existing) {
        $existingData = json_decode((string) $existing['data_json'], true);
        if (is_array($existingData)) {
            $record = array_merge($existingData, $record);
        }
        $createdAt = (string) ($existing['created_at'] ?: ($record['createdAt'] ?? $nowIso));
    } else {
        $createdAt = (string) ($record['createdAt'] ?? $record['CreatedAt'] ?? $nowIso);
    }

    $record['createdAt'] = $createdAt;
    $record['CreatedAt'] = $createdAt;
    $record['updatedAt'] = $nowIso;
    $record['UpdatedAt'] = $nowIso;

    $columns = ['id'];
    $placeholders = ['?'];
    $values = [$id];
    $updates = [];

    foreach ($meta['cols'] as $dbCol => $srcField) {
        $columns[] = "`{$dbCol}`";
        $placeholders[] = '?';
        $rawVal = $record[$srcField] ?? null;
        if ($dbCol === 'amount') {
            $values[] = is_numeric($rawVal) ? (float) $rawVal : 0.0;
        } else {
            $values[] = ($rawVal === null || $rawVal === '') ? null : mb_substr((string) $rawVal, 0, 190);
        }
        $updates[] = "`{$dbCol}` = VALUES(`{$dbCol}`)";
    }

    $jsonEncoded = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($jsonEncoded === false) {
        throw new RuntimeException('Gagal mengkodekan data JSON.');
    }

    $columns[] = 'data_json';
    $columns[] = 'created_at';
    $columns[] = 'updated_at';
    $placeholders[] = '?';
    $placeholders[] = '?';
    $placeholders[] = '?';
    $values[] = $jsonEncoded;
    $values[] = $createdAt;
    $values[] = $nowIso;
    $updates[] = 'data_json = VALUES(data_json)';
    $updates[] = 'updated_at = VALUES(updated_at)';

    $sql = sprintf(
        'INSERT INTO `%s` (%s) VALUES (%s) ON DUPLICATE KEY UPDATE %s',
        $table,
        implode(', ', $columns),
        implode(', ', $placeholders),
        implode(', ', $updates)
    );
    $stmt = $pdo->prepare($sql);
    $stmt->execute($values);

    return $record;
}

function deleteModuleRecord(PDO $pdo, string $moduleKey, $idOrPayload): void
{
    $normKey = normalizeModuleKey($moduleKey);
    if ($normKey === null) {
        return;
    }
    $id = is_array($idOrPayload)
        ? trim((string) ($idOrPayload['id'] ?? ''))
        : trim((string) $idOrPayload);
    if ($id === '') {
        return;
    }
    $table = MYSQL_MODULE_MAP[$normKey]['table'];
    $stmt = $pdo->prepare("DELETE FROM `{$table}` WHERE id = ?");
    $stmt->execute([$id]);
}

function saveAppSetting(PDO $pdo, string $key, array $data): void
{
    $encoded = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($encoded === false) {
        return;
    }
    $stmt = $pdo->prepare(
        'INSERT INTO app_settings (setting_key, data_json) VALUES (?, ?) ' .
        'ON DUPLICATE KEY UPDATE data_json = VALUES(data_json)'
    );
    $stmt->execute([$key, $encoded]);
}

function fetchAllDatasets(PDO $pdo): array
{
    $result = [];
    foreach (MYSQL_MODULE_MAP as $moduleKey => $meta) {
        $table = $meta['table'];
        $stmt = $pdo->query("SELECT data_json FROM `{$table}` ORDER BY updated_at DESC");
        $items = [];
        while ($row = $stmt->fetch()) {
            $decoded = json_decode((string) $row['data_json'], true);
            if (is_array($decoded) && !isDummyRecordMysql($decoded)) {
                $items[] = $decoded;
            }
        }
        $result[$moduleKey] = $items;
    }
    // Compatibility alias used by older frontend code
    $result['equipmentList'] = $result['equipmentFlows'] ?? [];

    $notifStmt = $pdo->prepare('SELECT data_json FROM app_settings WHERE setting_key = ? LIMIT 1');
    $notifStmt->execute(['notifConfig']);
    $notifJson = $notifStmt->fetchColumn();
    if ($notifJson !== false) {
        $decodedNotif = json_decode((string) $notifJson, true);
        if (is_array($decodedNotif)) {
            $result['notifConfig'] = $decodedNotif;
        }
    }

    return $result;
}

function applySchemaSql(PDO $pdo, string $schemaPath): void
{
    if (!is_file($schemaPath)) {
        throw new RuntimeException('File schema.sql tidak ditemukan.');
    }
    $sql = file_get_contents($schemaPath);
    if ($sql === false) {
        throw new RuntimeException('Gagal membaca file schema.sql.');
    }
    // Remove full-line SQL comments before splitting statements
    $lines = preg_split('/\r\n|\r|\n/', $sql) ?: [];
    $cleanLines = [];
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '--')) {
            continue;
        }
        $cleanLines[] = $line;
    }
    $statements = explode(';', implode("\n", $cleanLines));
    foreach ($statements as $stmtSql) {
        $trimmed = trim($stmtSql);
        if ($trimmed !== '') {
            $pdo->exec($trimmed);
        }
    }
}
