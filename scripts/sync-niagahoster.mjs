import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const nhDir = path.join(rootDir, 'niagahoster');

const files = [
  { key: 'schemaSql', downloadName: 'schema.sql', targetPath: 'schema.sql', label: 'SQL Skema Database (25 Tabel)' },
  { key: 'installPhp', downloadName: 'install.php', targetPath: 'install.php', label: 'Skrip Installer Database Otomatis' },
  { key: 'gasPhp', downloadName: 'gas.php', targetPath: 'api/gas.php', label: 'API Backend MySQL (api/gas.php)' },
  { key: 'dbPhp', downloadName: 'db.php', targetPath: 'api/db.php', label: 'Koneksi PDO MySQL (api/db.php)' },
  { key: 'configExamplePhp', downloadName: 'config.example.php', targetPath: 'api/config.example.php', label: 'Template Konfigurasi (api/config.example.php)' },
  { key: 'htaccess', downloadName: '.htaccess', targetPath: '.htaccess', label: 'Routing & Keamanan (.htaccess)' },
  { key: 'readmeMd', downloadName: 'README_NIAGAHOSTER.md', targetPath: 'README_NIAGAHOSTER.md', label: 'Panduan Upload Niagahoster' }
];

const entries = files.map((f) => {
  const fullPath = path.join(nhDir, f.targetPath);
  const content = fs.readFileSync(fullPath, 'utf8');
  return {
    key: f.key,
    downloadName: f.downloadName,
    targetPath: f.targetPath,
    label: f.label,
    content
  };
});

const out = `// Auto-generated from /niagahoster/* via scripts/sync-niagahoster.mjs
// Provides Owner-only one-click download of Niagahoster MySQL hosting files.

export interface NiagahosterFileEntry {
  key: string;
  downloadName: string;
  targetPath: string;
  label: string;
  content: string;
}

export const NIAGAHOSTER_FILES: NiagahosterFileEntry[] = ${JSON.stringify(entries, null, 2)};
`;

fs.writeFileSync(path.join(rootDir, 'src', 'utils', 'niagahosterBundle.ts'), out, 'utf8');
console.log('Synced src/utils/niagahosterBundle.ts with', entries.length, 'Niagahoster MySQL files.');
