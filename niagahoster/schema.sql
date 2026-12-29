-- =============================================================================
-- 44S Ops_pro — Skrip Pembuatan Database MySQL Otomatis (Niagahoster / MariaDB)
-- Kompatibel dengan: MySQL 5.7+, MySQL 8.0+, dan MariaDB 10.4+ (hPanel / cPanel)
-- Aman dijalankan berulang kali (menggunakan CREATE TABLE IF NOT EXISTS).
-- Tidak pernah menghapus atau mereset data yang sudah ada.
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- Metadata versi database untuk sinkronisasi real-time antar perangkat
CREATE TABLE IF NOT EXISTS `app_meta` (
  `meta_key` VARCHAR(64) NOT NULL PRIMARY KEY,
  `meta_value` TEXT NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `app_meta` (`meta_key`, `meta_value`)
VALUES ('db_version', '1'), ('schema_version', '1.0.0')
ON DUPLICATE KEY UPDATE `meta_key` = `meta_key`;

-- Pengaturan aplikasi (konfigurasi notifikasi, dll)
CREATE TABLE IF NOT EXISTS `app_settings` (
  `setting_key` VARCHAR(100) NOT NULL PRIMARY KEY,
  `data_json` LONGTEXT NOT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 1. Armada Kendaraan
CREATE TABLE IF NOT EXISTS `vehicles` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `nopol` VARCHAR(40) NULL,
  `brand` VARCHAR(100) NULL,
  `owner_company` VARCHAR(191) NULL,
  `status` VARCHAR(40) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_vehicles_nopol` (`nopol`),
  INDEX `idx_vehicles_company` (`owner_company`),
  INDEX `idx_vehicles_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Pajak & Legalitas (STNK / KIR)
CREATE TABLE IF NOT EXISTS `taxes` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `vehicle_id` VARCHAR(100) NULL,
  `nopol` VARCHAR(40) NULL,
  `due_date` VARCHAR(40) NULL,
  `status` VARCHAR(40) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_taxes_nopol` (`nopol`),
  INDEX `idx_taxes_due` (`due_date`),
  INDEX `idx_taxes_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Konsumsi BBM Solar
CREATE TABLE IF NOT EXISTS `fuel_logs` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `vehicle_id` VARCHAR(100) NULL,
  `nopol` VARCHAR(40) NULL,
  `driver_name` VARCHAR(191) NULL,
  `company_name` VARCHAR(191) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_fuel_date` (`date`),
  INDEX `idx_fuel_nopol` (`nopol`),
  INDEX `idx_fuel_company` (`company_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Buku Kas Operasional
CREATE TABLE IF NOT EXISTS `finances` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `vehicle_id` VARCHAR(100) NULL,
  `nopol` VARCHAR(40) NULL,
  `company_name` VARCHAR(191) NULL,
  `category` VARCHAR(150) NULL,
  `type` VARCHAR(30) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `account_id` VARCHAR(100) NULL,
  `handover_by` VARCHAR(191) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_fin_date` (`date`),
  INDEX `idx_fin_type` (`type`),
  INDEX `idx_fin_company` (`company_name`),
  INDEX `idx_fin_account` (`account_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Arus Kas Saku Driver
CREATE TABLE IF NOT EXISTS `pocket_flows` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `trip_code` VARCHAR(100) NULL,
  `driver_name` VARCHAR(191) NULL,
  `nopol` VARCHAR(40) NULL,
  `disbursed_by` VARCHAR(191) NULL,
  `status` VARCHAR(40) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_pkt_date` (`date`),
  INDEX `idx_pkt_driver` (`driver_name`),
  INDEX `idx_pkt_trip` (`trip_code`),
  INDEX `idx_pkt_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Arus Kas Peralatan Armada
CREATE TABLE IF NOT EXISTS `equipment_flows` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `equipment_name` VARCHAR(191) NULL,
  `category` VARCHAR(150) NULL,
  `nopol` VARCHAR(40) NULL,
  `owner_company` VARCHAR(191) NULL,
  `handover_by` VARCHAR(191) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_eq_date` (`date`),
  INDEX `idx_eq_company` (`owner_company`),
  INDEX `idx_eq_nopol` (`nopol`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Trip Sheet & Surat Jalan
CREATE TABLE IF NOT EXISTS `trip_sheets` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `trip_number` VARCHAR(100) NULL,
  `departure_date` VARCHAR(40) NULL,
  `nopol` VARCHAR(40) NULL,
  `driver_name` VARCHAR(191) NULL,
  `company_name` VARCHAR(191) NULL,
  `dispatcher_name` VARCHAR(191) NULL,
  `status` VARCHAR(40) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_ts_date` (`departure_date`),
  INDEX `idx_ts_number` (`trip_number`),
  INDEX `idx_ts_nopol` (`nopol`),
  INDEX `idx_ts_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Laporan Time Sheet
CREATE TABLE IF NOT EXISTS `timesheets` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `nopol` VARCHAR(40) NULL,
  `driver_name` VARCHAR(191) NULL,
  `status` VARCHAR(40) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_time_date` (`date`),
  INDEX `idx_time_nopol` (`nopol`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Perawatan Rutin Bengkel
CREATE TABLE IF NOT EXISTS `maintenance` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `nopol` VARCHAR(40) NULL,
  `status` VARCHAR(40) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_mnt_date` (`date`),
  INDEX `idx_mnt_nopol` (`nopol`),
  INDEX `idx_mnt_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Stok Gudang Sparepart
CREATE TABLE IF NOT EXISTS `sparepart_inventory` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `part_code` VARCHAR(100) NULL,
  `part_name` VARCHAR(191) NULL,
  `category` VARCHAR(120) NULL,
  `status` VARCHAR(40) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_sp_code` (`part_code`),
  INDEX `idx_sp_name` (`part_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Mutasi Stok Sparepart
CREATE TABLE IF NOT EXISTS `sparepart_movements` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `part_code` VARCHAR(100) NULL,
  `nopol` VARCHAR(40) NULL,
  `type` VARCHAR(40) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_spm_date` (`date`),
  INDEX `idx_spm_code` (`part_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Data Karyawan Driver & SIM
CREATE TABLE IF NOT EXISTS `drivers` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NULL,
  `phone` VARCHAR(50) NULL,
  `status` VARCHAR(40) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_drv_name` (`name`),
  INDEX `idx_drv_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Rekening & Kas Perusahaan
CREATE TABLE IF NOT EXISTS `accounts` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `account_name` VARCHAR(191) NULL,
  `company_name` VARCHAR(191) NULL,
  `account_number` VARCHAR(100) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_acc_company` (`company_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Deposit Perusahaan Rekanan
CREATE TABLE IF NOT EXISTS `company_deposits` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `company_name` VARCHAR(191) NULL,
  `status` VARCHAR(40) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_dep_company` (`company_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Riwayat Top-Up Deposit
CREATE TABLE IF NOT EXISTS `deposit_top_ups` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `company_name` VARCHAR(191) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_topup_date` (`date`),
  INDEX `idx_topup_company` (`company_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Pengajuan Dana Deposit
CREATE TABLE IF NOT EXISTS `deposit_requests` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `company_name` VARCHAR(191) NULL,
  `status` VARCHAR(40) NULL,
  `amount` DECIMAL(18,2) NOT NULL DEFAULT 0,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_depreq_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Staf Administrasi & Gudang
CREATE TABLE IF NOT EXISTS `admin_staff` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NULL,
  `department` VARCHAR(120) NULL,
  `status` VARCHAR(40) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Supplier Peralatan & Sparepart
CREATE TABLE IF NOT EXISTS `suppliers` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NULL,
  `category` VARCHAR(120) NULL,
  `status` VARCHAR(40) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. Master Pos Pengeluaran
CREATE TABLE IF NOT EXISTS `expense_categories` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NULL,
  `category` VARCHAR(120) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. Master Metode Pembayaran
CREATE TABLE IF NOT EXISTS `payment_methods` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NULL,
  `category` VARCHAR(120) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. Master Jenis Servis Bengkel
CREATE TABLE IF NOT EXISTS `service_types` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NULL,
  `category` VARCHAR(120) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. Master Golongan SIM
CREATE TABLE IF NOT EXISTS `sim_classes` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 23. Master Pemasukan Non-Sewa
CREATE TABLE IF NOT EXISTS `non_rental_categories` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 24. Akun Pengguna & Hak Akses (RBAC)
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NULL,
  `username` VARCHAR(100) NULL,
  `email` VARCHAR(191) NULL,
  `role` VARCHAR(40) NULL,
  `status` VARCHAR(40) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_users_username` (`username`),
  INDEX `idx_users_email` (`email`),
  INDEX `idx_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 25. Log Audit Aktivitas
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `date` VARCHAR(40) NULL,
  `user_id` VARCHAR(100) NULL,
  `module` VARCHAR(80) NULL,
  `action` VARCHAR(80) NULL,
  `data_json` LONGTEXT NOT NULL,
  `created_at` VARCHAR(40) NOT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  INDEX `idx_log_date` (`date`),
  INDEX `idx_log_user` (`user_id`),
  INDEX `idx_log_module` (`module`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
