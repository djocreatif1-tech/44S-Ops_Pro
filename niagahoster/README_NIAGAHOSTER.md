# Panduan Hosting 44S Ops_pro di Niagahoster (MySQL + PHP)

Paket ini memungkinkan aplikasi **44S Ops_pro** berjalan penuh di **Niagahoster Shared Hosting / Cloud / VPS** dengan database **MySQL / MariaDB** tanpa kehilangan fitur maupun data yang sudah ada di Google Spreadsheet.

---

## Langkah 1 — Export Data Lama (Aman, Tanpa Hapus Spreadsheet)
1. Buka aplikasi saat ini sebagai **Owner**.
2. Buka menu akun kanan atas → **Pengaturan & Backup Database (CSV)**.
3. Buka tab **7. Niagahoster MySQL**, lalu klik **Unduh Snapshot Migrasi (.json)**.
4. Simpan juga **Backup CSV Gabungan** dari tab **6. Backup Database (CSV)** sebagai arsip cadangan.

---

## Langkah 2 — Buat Database MySQL di hPanel Niagahoster
1. Masuk ke **hPanel Niagahoster** → menu **Databases** → **Management**.
2. Buat database MySQL baru (contoh: `u123456789_opspro`), username, dan password yang kuat.
3. Catat **Nama Database**, **Username**, **Password**, dan **Host** (umumnya `localhost`).

---

## Langkah 3 — Build & Upload File ke `public_html`
1. Di komputer lokal, jalankan:
   ```bash
   npm install
   npm run build
   ```
2. Upload seluruh **isi** folder `dist/` ke `public_html/` (atau folder subdomain, misal `ops.domainanda.com`).
3. Upload seluruh **isi** folder `niagahoster/` ke `public_html/` yang sama, sehingga strukturnya menjadi:
   ```text
   public_html/
   ├── index.html
   ├── assets/
   ├── .htaccess
   ├── install.php
   ├── schema.sql
   └── api/
       ├── config.example.php
       ├── db.php
       └── gas.php
   ```

---

## Langkah 4 — Jalankan Pembuatan Database Otomatis
1. Buka browser ke: `https://domainanda.com/install.php`
2. Masukkan **Nama Database**, **Username**, dan **Password** MySQL dari Langkah 2.
3. Pada bagian **Migrasi Data**, pilih file **Snapshot Migrasi (.json)** dari Langkah 1 agar seluruh data lama langsung masuk ke MySQL.
4. Klik **Buat Database & Pasang 25 Tabel Otomatis**.
   * Semua 25 tabel + index + `app_meta` + `app_settings` dibuat otomatis.
   * File `api/config.php` dibuat otomatis dan installer langsung terkunci (`api/install.lock`).
5. **Wajib demi keamanan:** Buka File Manager hPanel lalu **hapus file `install.php`** dari `public_html/`.

> **Alternatif Import Manual (phpMyAdmin):** Anda juga dapat mengimpor file `schema.sql` langsung di phpMyAdmin, lalu salin `api/config.example.php` menjadi `api/config.php` dan isi kredensial database Anda.
>
> **Alternatif CLI (VPS):**
> `php install.php --host=localhost --db=NAMA_DB --user=USER_DB --pass=PASS_DB --import=snapshot.json`

---

## Langkah 5 — Uji Operasional (2 Akun)
1. Pastikan **SSL (HTTPS)** aktif di hPanel.
2. Buka `https://domainanda.com/`, login dengan akun **Owner** dan akun **Admin** di 2 browser/perangkat berbeda.
3. Uji tambah, edit, hapus 1 transaksi lalu refresh — pastikan kedua akun menampilkan data terbaru dari MySQL dan hak akses centang modul tetap sesuai.
