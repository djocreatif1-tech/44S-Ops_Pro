<?php
/**
 * Salin file ini menjadi config.php di folder api/ (atau gunakan install.php untuk membuatnya otomatis).
 * Jangan pernah membagikan atau mengunggah config.php ke repository publik.
 */

return [
    'DB_HOST' => 'localhost',
    'DB_PORT' => '3306',
    'DB_NAME' => '',
    'DB_USER' => '',
    'DB_PASS' => '',
    // Kosongkan agar hanya menerima request dari domain yang sama (lebih aman)
    'CORS_ALLOWED_ORIGIN' => '',
];
