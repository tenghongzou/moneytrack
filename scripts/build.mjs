import { copyFile, mkdir, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Explicit allowlist: never publish repository files or personal data exports.
const PUBLIC_FILES = [
  'index.html',
  'src/styles/base.css',
  'src/styles/form.css',
  'src/styles/tiers.css',
  'src/js/banks.js',
  'src/js/core.js',
  'src/js/chart.js',
  'src/js/report.js',
  'src/js/tiers.js',
  'src/js/app.js',
];

const root = new URL('../', import.meta.url);
const output = new URL('../dist/', import.meta.url);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const rel of PUBLIC_FILES) {
  const srcUrl = new URL(rel, root);
  const dstUrl = new URL(rel, output);
  await mkdir(dirname(fileURLToPath(dstUrl)), { recursive: true });
  await copyFile(srcUrl, dstUrl);
}

console.log(`Built ${PUBLIC_FILES.length} files into dist/`);
