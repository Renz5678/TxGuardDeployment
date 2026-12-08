// Fails if the offline dist/ build contains Live Ledger code or external CDN URLs (M2 gate).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FORBIDDEN =
  /api\/ledger|demo_accounts|https?:\/\/(?:cdn\.|unpkg\.|cdnjs\.|fonts\.(?:googleapis|gstatic)\.|[a-z0-9.-]*jsdelivr\.|esm\.sh)/i;

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(
    (entry) => entry.isFile() && /\.(?:js|css|html|json)$/.test(entry.name),
  )
  .map((entry) => join(entry.parentPath, entry.name));

if (files.length === 0) {
  console.error('dist/ has no built text files to verify.');
  process.exit(1);
}

const leaks = files.filter((file) =>
  FORBIDDEN.test(readFileSync(file, 'utf8')),
);

if (leaks.length > 0) {
  console.error(`dist/ is not offline-clean:\n${leaks.join('\n')}`);
  process.exit(1);
}
console.log(`dist/ offline check passed (${files.length} text files scanned).`);
