<?php
/**
 * 44S Ops_pro — Skrip Instalasi & Pembuatan Database MySQL Otomatis (Niagahoster)
 *
 * Fitur:
 *  - Membuat database otomatis (jika akun MySQL memiliki izin CREATE DATABASE)
 *  - Membuat seluruh 25 tabel operasional + metadata & pengaturan secara otomatis
 *  - Opsional: Migrasi 1x klik dari file JSON Snapshot (Google Spreadsheet)
 *  - Membuat akun Owner pertama jika database masih kosong
 *  - Membuat api/config.php otomatis & mengunci diri permanen via api/install.lock
 *
 * KEAMANAN: Setelah instalasi selesai, HAPUS file install.php ini dari public_html!
 */

declare(strict_types=1);

$lockFile = __DIR__ . '/api/install.lock';
$configFile = __DIR__ . '/api/config.php';
$schemaFile = __DIR__ . '/schema.sql';

require_once __DIR__ . '/api/db.php';

function h(string $val): string
{
    return htmlspecialchars($val, ENT_QUOTES, 'UTF-8');
}

// CLI Mode: php install.php --host=localhost --db=nama_db --user=user_db --pass=pass_db
if (PHP_SAPI === 'cli') {
    if (is_file($lockFile)) {
        fwrite(STDERR, "Installer sudah terkunci (api/install.lock ada). Hapus lock hanya jika instalasi ulang.\n");
        exit(1);
    }
    $opts = getopt('', ['host:', 'port::', 'db:', 'user:', 'pass:', 'import::']);
    $host = (string) ($opts['host'] ?? 'localhost');
    $port = (string) ($opts['port'] ?? '3306');
    $db   = (string) ($opts['db'] ?? '');
    $user = (string) ($opts['user'] ?? '');
    $pass = (string) ($opts['pass'] ?? '');
    if ($db === '' || $user === '') {
        fwrite(STDOUT, "Penggunaan: php install.php --host=localhost --db=NAMA_DB --user=USER_DB --pass=PASS_DB [--import=backup.json]\n");
        exit(1);
    }
    try {
        try {
            $tmpPdo = new PDO("mysql:host={$host};port={$port};charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
            $safeDb = str_replace('`', '', $db);
            $tmpPdo->exec("CREATE DATABASE IF NOT EXISTS `{$safeDb}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        } catch (Throwable $ignore) {
            // Pada Shared Hosting Niagahoster database biasanya dibuat dulu lewat hPanel
        }
        $pdo = new PDO("mysql:host={$host};port={$port};dbname={$db};charset=utf8mb4", $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        applySchemaSql($pdo, $schemaFile);

        $importedCount = 0;
        if (!empty($opts['import']) && is_file((string) $opts['import'])) {
            $json = json_decode((string) file_get_contents((string) $opts['import']), true);
            $dataset = isset($json['data']) && is_array($json['data']) ? $json['data'] : (is_array($json) ? $json : []);
            $pdo->beginTransaction();
            foreach ($dataset as $key => $rows) {
                if ($key === 'notifConfig' && is_array($rows)) {
                    saveAppSetting($pdo, 'notifConfig', $rows);
                    continue;
                }
                if (is_array($rows) && normalizeModuleKey((string) $key) !== null) {
                    foreach ($rows as $row) {
                        if (is_array($row) && !empty($row['id'])) {
                            upsertModuleRecord($pdo, (string) $key, $row);
                            $importedCount++;
                        }
                    }
                }
            }
            bumpDbVersion($pdo);
            $pdo->commit();
        }

        $cfgContent = "<?php\nreturn " . var_export([
            'DB_HOST' => $host,
            'DB_PORT' => $port,
            'DB_NAME' => $db,
            'DB_USER' => $user,
            'DB_PASS' => $pass,
            'CORS_ALLOWED_ORIGIN' => '',
        ], true) . ";\n";
        file_put_contents($configFile, $cfgContent);
        file_put_contents($lockFile, 'locked:' . gmdate('c'));
        fwrite(STDOUT, "SUKSES! Database MySQL '{$db}' siap (25 tabel dibuat, {$importedCount} baris diimpor). Hapus install.php setelah selesai.\n");
        exit(0);
    } catch (Throwable $e) {
        fwrite(STDERR, 'GAGAL: ' . $e->getMessage() . "\n");
        exit(1);
    }
}

// Web Installer Mode
session_start();
if (empty($_SESSION['install_csrf'])) {
    $_SESSION['install_csrf'] = bin2hex(random_bytes(24));
}
$csrfToken = (string) $_SESSION['install_csrf'];

$isLocked = is_file($lockFile);
$errorMsg = '';
$successMsg = '';
$details = [];

if (!$isLocked && ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $postedCsrf = (string) ($_POST['csrf_token'] ?? '');
    if (!hash_equals($csrfToken, $postedCsrf)) {
        $errorMsg = 'Token keamanan tidak valid. Muat ulang halaman lalu coba lagi.';
    } else {
        $host = trim((string) ($_POST['db_host'] ?? 'localhost'));
        $port = trim((string) ($_POST['db_port'] ?? '3306'));
        $db   = trim((string) ($_POST['db_name'] ?? ''));
        $user = trim((string) ($_POST['db_user'] ?? ''));
        $pass = (string) ($_POST['db_pass'] ?? '');
        $ownerName = trim((string) ($_POST['owner_name'] ?? ''));
        $ownerUsername = trim((string) ($_POST['owner_username'] ?? ''));
        $ownerEmail = trim((string) ($_POST['owner_email'] ?? ''));
        $ownerPassword = (string) ($_POST['owner_password'] ?? '');

        if ($db === '' || $user === '') {
            $errorMsg = 'Nama Database dan Username MySQL wajib diisi.';
        } else {
            try {
                // 1. Coba buat database otomatis jika memiliki privilege CREATE DATABASE
                try {
                    $rootPdo = new PDO(
                        "mysql:host={$host};port={$port};charset=utf8mb4",
                        $user,
                        $pass,
                        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
                    );
                    $safeDb = preg_replace('/[^a-zA-Z0-9_\-]/', '', $db);
                    if ($safeDb !== '') {
                        $rootPdo->exec("CREATE DATABASE IF NOT EXISTS `{$safeDb}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
                        $details[] = "Database '{$safeDb}' dipastikan tersedia.";
                    }
                } catch (Throwable $ignore) {
                    $details[] = 'Menggunakan database yang sudah dibuat melalui hPanel Niagahoster.';
                }

                // 2. Koneksi ke database target & buat semua tabel
                $pdo = new PDO(
                    "mysql:host={$host};port={$port};dbname={$db};charset=utf8mb4",
                    $user,
                    $pass,
                    [
                        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                        PDO::ATTR_EMULATE_PREPARES => false,
                    ]
                );
                applySchemaSql($pdo, $schemaFile);
                $details[] = 'Seluruh 25 tabel operasional + app_meta + app_settings berhasil dibuat.';

                // 3. Import opsional snapshot JSON dari Google Spreadsheet
                $importedCount = 0;
                $hasUpload = isset($_FILES['snapshot_json']) && is_array($_FILES['snapshot_json']) && (int) $_FILES['snapshot_json']['error'] === UPLOAD_ERR_OK;
                if ($hasUpload) {
                    $tmpName = (string) $_FILES['snapshot_json']['tmp_name'];
                    $rawJson = file_get_contents($tmpName);
                    $decoded = is_string($rawJson) ? json_decode($rawJson, true) : null;
                    if (!is_array($decoded)) {
                        throw new RuntimeException('File backup JSON tidak valid.');
                    }
                    $dataset = isset($decoded['data']) && is_array($decoded['data']) ? $decoded['data'] : $decoded;
                    $pdo->beginTransaction();
                    foreach ($dataset as $key => $rows) {
                        if ($key === 'notifConfig' && is_array($rows)) {
                            saveAppSetting($pdo, 'notifConfig', $rows);
                            continue;
                        }
                        if (is_array($rows) && normalizeModuleKey((string) $key) !== null) {
                            foreach ($rows as $row) {
                                if (is_array($row) && !empty($row['id'])) {
                                    upsertModuleRecord($pdo, (string) $key, $row);
                                    $importedCount++;
                                }
                            }
                        }
                    }
                    bumpDbVersion($pdo);
                    $pdo->commit();
                    $details[] = "Berhasil mengimpor {$importedCount} baris data dari file snapshot JSON.";
                }

                // 4. Jika tabel users masih kosong & Owner mengisi form akun awal, buat akun Owner pertama
                $userCount = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
                if ($userCount === 0 && $ownerUsername !== '' && $ownerPassword !== '') {
                    $allModules = array_values([
                        'dashboard', 'vehicles', 'tax', 'fuel', 'timesheet', 'tripsheet',
                        'finance', 'finance_pocket', 'finance_equipment', 'maintenance',
                        'sparepart_inventory', 'drivers', 'reports', 'master_hub', 'users', 'activity_log',
                    ]);
                    upsertModuleRecord($pdo, 'users', [
                        'id' => 'USR-001',
                        'name' => $ownerName !== '' ? $ownerName : 'Owner',
                        'username' => $ownerUsername,
                        'email' => $ownerEmail,
                        'password' => $ownerPassword,
                        'pin' => '',
                        'role' => 'owner',
                        'department' => 'Direksi / Owner',
                        'status' => 'active',
                        'allowedTabs' => $allModules,
                        'allowedModulesJson' => json_encode($allModules),
                    ]);
                    $details[] = 'Akun Owner pertama berhasil dibuat.';
                } elseif ($userCount === 0) {
                    $details[] = 'Catatan: Tabel users masih kosong. Impor file JSON backup atau isi bagian Akun Owner.';
                }

                // 5. Simpan api/config.php dan kunci installer
                $cfgExport = "<?php\nreturn " . var_export([
                    'DB_HOST' => $host,
                    'DB_PORT' => $port,
                    'DB_NAME' => $db,
                    'DB_USER' => $user,
                    'DB_PASS' => $pass,
                    'CORS_ALLOWED_ORIGIN' => '',
                ], true) . ";\n";

                if (file_put_contents($configFile, $cfgExport) === false) {
                    throw new RuntimeException('Gagal menulis api/config.php. Pastikan folder api/ memiliki izin tulis (755).');
                }
                file_put_contents($lockFile, 'locked:' . gmdate('c'));
                $isLocked = true;
                $successMsg = 'Instalasi database MySQL selesai! Segera HAPUS file install.php dari public_html demi keamanan.';
            } catch (Throwable $e) {
                $errorMsg = 'Gagal memasang database: ' . $e->getMessage();
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Installer Database MySQL — 44S Ops_pro</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; background: #f1f5f9; color: #0f172a; padding: 24px; }
    .card { max-width: 640px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(15,23,42,.06); }
    .head { background: #0f172a; color: #fff; padding: 20px 24px; }
    .head h1 { margin: 0; font-size: 18px; }
    .head p { margin: 6px 0 0; font-size: 13px; color: #cbd5e1; }
    .body { padding: 24px; }
    label { display: block; font-size: 12px; font-weight: 700; margin-bottom: 4px; color: #334155; }
    input[type=text], input[type=password], input[type=email], input[type=file] { width: 100%; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 13px; margin-bottom: 12px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .section { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; margin-bottom: 14px; }
    .section h2 { margin: 0 0 10px; font-size: 13px; color: #0f172a; }
    button { width: 100%; padding: 12px; background: #059669; color: #fff; font-weight: 700; font-size: 14px; border: 0; border-radius: 10px; cursor: pointer; }
    button:hover { background: #047857; }
    .alert { padding: 12px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 16px; }
    .ok { background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; }
    .err { background: #fef2f2; border: 1px solid #fca5a5; color: #991b1b; }
    .warn { background: #fffbeb; border: 1px solid #fcd34d; color: #92400e; }
    ul { margin: 8px 0 0; padding-left: 18px; font-size: 13px; }
    @media (max-width: 560px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <h1>44S Ops_pro — Installer Database MySQL Otomatis</h1>
      <p>Niagahoster Shared Hosting / VPS (PHP 8+ &amp; MySQL / MariaDB)</p>
    </div>
    <div class="body">
      <?php if ($successMsg !== ''): ?>
        <div class="alert ok">
          <strong><?= h($successMsg) ?></strong>
          <?php if (!empty($details)): ?>
            <ul>
              <?php foreach ($details as $d): ?>
                <li><?= h($d) ?></li>
              <?php endforeach; ?>
            </ul>
          <?php endif; ?>
        </div>
        <div class="alert warn">
          <strong>Langkah Terakhir:</strong> Buka File Manager hPanel lalu <strong>hapus file <code>install.php</code></strong> dan buka aplikasi utama Anda di halaman depan domain.
        </div>
      <?php elseif ($isLocked): ?>
        <div class="alert warn">
          <strong>Installer Sudah Terkunci.</strong> File <code>api/install.lock</code> terdeteksi sehingga database tidak dapat ditimpa. Silakan hapus file <code>install.php</code> dari <code>public_html</code> demi keamanan.
        </div>
      <?php else: ?>
        <?php if ($errorMsg !== ''): ?>
          <div class="alert err"><?= h($errorMsg) ?></div>
        <?php endif; ?>

        <form method="post" enctype="multipart/form-data">
          <input type="hidden" name="csrf_token" value="<?= h($csrfToken) ?>" />

          <div class="section">
            <h2>1. Koneksi Database MySQL (Dari hPanel Niagahoster)</h2>
            <div class="grid">
              <div>
                <label>Host MySQL</label>
                <input type="text" name="db_host" value="localhost" required />
              </div>
              <div>
                <label>Port MySQL</label>
                <input type="text" name="db_port" value="3306" required />
              </div>
            </div>
            <label>Nama Database *</label>
            <input type="text" name="db_name" placeholder="contoh: u123456789_opspro" required />
            <div class="grid">
              <div>
                <label>Username Database *</label>
                <input type="text" name="db_user" placeholder="contoh: u123456789_admin" required />
              </div>
              <div>
                <label>Password Database *</label>
                <input type="password" name="db_pass" required />
              </div>
            </div>
          </div>

          <div class="section">
            <h2>2. Migrasi Data dari Google Spreadsheet (Opsional)</h2>
            <label>Upload File Backup Snapshot (.json) dari menu Owner → Niagahoster MySQL</label>
            <input type="file" name="snapshot_json" accept=".json,application/json" />
          </div>

          <div class="section">
            <h2>3. Akun Owner Pertama (Hanya jika tidak upload backup JSON)</h2>
            <div class="grid">
              <div>
                <label>Nama Lengkap Owner</label>
                <input type="text" name="owner_name" placeholder="Nama Owner" />
              </div>
              <div>
                <label>Username Login</label>
                <input type="text" name="owner_username" placeholder="owner" />
              </div>
            </div>
            <div class="grid">
              <div>
                <label>Email</label>
                <input type="email" name="owner_email" placeholder="owner@perusahaan.com" />
              </div>
              <div>
                <label>Password Login</label>
                <input type="password" name="owner_password" />
              </div>
            </div>
          </div>

          <button type="submit">Buat Database &amp; Pasang 25 Tabel Otomatis</button>
        </form>
      <?php endif; ?>
    </div>
  </div>
</body>
</html>
