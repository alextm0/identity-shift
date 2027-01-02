import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const ROOT = process.cwd();
const CHUNKS_DIR = path.join(ROOT, '.next', 'static', 'chunks');

// Measured baseline on origin/main (c7cc9b8, 2027-01-02):
// total 3317.9 KB raw / 1047.2 KB gzip / 1057.0 KB brotli (80 chunks), largest 118.1 KB gzip.
// Limits leave ~24% headroom on total and ~27% headroom on the largest single chunk.
const MAX_TOTAL_GZIP_BYTES = 1300 * 1024;
const MAX_CHUNK_GZIP_BYTES = 150 * 1024;

function walkJsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkJsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  }
  return files;
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function padRight(value, width) {
  return String(value).padEnd(width, ' ');
}

function padLeft(value, width) {
  return String(value).padStart(width, ' ');
}

export function measureChunks(chunksDir = CHUNKS_DIR) {
  const files = walkJsFiles(chunksDir);
  const items = [];
  let totalRaw = 0;
  let totalGzip = 0;
  let totalBrotli = 0;

  for (const fullPath of files) {
    const buf = fs.readFileSync(fullPath);
    const raw = buf.length;
    const gzip = gzipSync(buf, { level: 9 }).length;
    const brotli = brotliCompressSync(buf, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 4 },
    }).length;
    const name = path.relative(chunksDir, fullPath).replace(/\\/g, '/');

    totalRaw += raw;
    totalGzip += gzip;
    totalBrotli += brotli;
    items.push({ name, raw, gzip, brotli });
  }

  items.sort((a, b) => b.gzip - a.gzip);

  return {
    count: items.length,
    totalRaw,
    totalGzip,
    totalBrotli,
    largest: items[0] ?? null,
    top5: items.slice(0, 5),
  };
}

function runCli() {
  if (!fs.existsSync(CHUNKS_DIR)) {
    console.error('FAIL bundle: .next/static/chunks not found. Run "npm run build" first.');
    process.exitCode = 1;
    return;
  }

  const report = measureChunks(CHUNKS_DIR);
  if (report.count === 0) {
    console.error('FAIL bundle: no .js chunks found in .next/static/chunks. Run "npm run build" first.');
    process.exitCode = 1;
    return;
  }

  const nameWidth = Math.max(
    'Metric'.length,
    'Total client JS'.length,
    'Largest chunk'.length,
    ...report.top5.map((item) => item.name.length),
  );

  console.log(`${padRight('Metric', nameWidth)}  ${padLeft('Raw', 10)}  ${padLeft('Gzip', 10)}  ${padLeft('Brotli', 10)}`);
  console.log(`${'-'.repeat(nameWidth)}  ${'-'.repeat(10)}  ${'-'.repeat(10)}  ${'-'.repeat(10)}`);
  console.log(
    `${padRight(`Total (${report.count} chunks)`, nameWidth)}  ${padLeft(formatKb(report.totalRaw), 10)}  ${padLeft(formatKb(report.totalGzip), 10)}  ${padLeft(formatKb(report.totalBrotli), 10)}`,
  );
  if (report.largest) {
    console.log(
      `${padRight('Largest chunk', nameWidth)}  ${padLeft(formatKb(report.largest.raw), 10)}  ${padLeft(formatKb(report.largest.gzip), 10)}  ${padLeft(formatKb(report.largest.brotli), 10)}`,
    );
  }

  console.log('');
  console.log('Top 5 chunks by gzip size:');
  for (const item of report.top5) {
    console.log(
      `${padRight(item.name, nameWidth)}  ${padLeft(formatKb(item.raw), 10)}  ${padLeft(formatKb(item.gzip), 10)}  ${padLeft(formatKb(item.brotli), 10)}`,
    );
  }

  const failures = [];
  if (report.totalGzip > MAX_TOTAL_GZIP_BYTES) {
    failures.push(
      `total gzip ${formatKb(report.totalGzip)} exceeds limit ${formatKb(MAX_TOTAL_GZIP_BYTES)}`,
    );
  }
  if (report.largest && report.largest.gzip > MAX_CHUNK_GZIP_BYTES) {
    failures.push(
      `largest chunk ${report.largest.name} (${formatKb(report.largest.gzip)} gzip) exceeds limit ${formatKb(MAX_CHUNK_GZIP_BYTES)}`,
    );
  }

  console.log('');
  if (failures.length > 0) {
    console.error(`FAIL bundle: ${failures.join('; ')}`);
    process.exitCode = 1;
  } else {
    console.log(
      `PASS bundle: total gzip ${formatKb(report.totalGzip)} <= ${formatKb(MAX_TOTAL_GZIP_BYTES)}, largest ${formatKb(report.largest.gzip)} <= ${formatKb(MAX_CHUNK_GZIP_BYTES)}`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runCli();
}
