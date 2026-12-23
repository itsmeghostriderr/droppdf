import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_LIMITS_PATH = path.resolve(__dirname, 'dist-limits.json');
export const EXPECTED_DIST_FILES = [
  'index.html',
  '404.html',
  'robots.txt',
  'sitemap.xml',
  'ads.txt',
  '_redirects',
  '_headers',
];

export const FIX_OPTIONS = [
  'Use a smaller variant of that package',
  'Keep the previous package version',
  'Split the file into chunks of 24 MiB or smaller',
  'Serve it from separate storage',
];

const MIB = 1024 * 1024;

export function formatMiB(bytes) {
  return `${(bytes / MIB).toFixed(2)} MiB`;
}

export function loadLimits(limitsPath = DEFAULT_LIMITS_PATH) {
  const raw = JSON.parse(fs.readFileSync(limitsPath, 'utf8'));
  for (const key of ['maxFileBytes', 'warnFileBytes', 'maxFiles', 'warnFiles']) {
    if (typeof raw[key] !== 'number' || !Number.isFinite(raw[key]) || raw[key] < 0) {
      throw new Error(`Invalid threshold "${key}" in ${limitsPath}`);
    }
  }
  return raw;
}

export function getPackageHint(relPath) {
  const lower = relPath.toLowerCase();
  if (lower.includes('ort-wasm')) {
    return 'onnxruntime-web (used by @imgly/background-removal)';
  }
  if (lower.includes('tesseract-core') || lower.includes('traineddata')) {
    return 'tesseract.js / @tesseract.js-data/* (OCR packages)';
  }
  if (lower.includes('ffmpeg')) {
    return 'ffmpeg media/video processing package';
  }
  if (lower.endsWith('.onnx')) {
    return 'ONNX model file (for example @imgly/background-removal)';
  }
  if (lower.includes('pdf.worker')) {
    return 'pdfjs-dist (PDF rendering worker)';
  }
  if (lower.includes('qpdf')) {
    return '@neslinesli93/qpdf-wasm (PDF encryption/decryption)';
  }
  if (lower.endsWith('.wasm')) {
    return 'WebAssembly dependency';
  }
  return 'application bundle or static asset';
}

function collectFiles(rootDir, currentDir = rootDir, out = []) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(rootDir, fullPath, out);
    } else if (entry.isFile()) {
      const stat = fs.statSync(fullPath);
      const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
      out.push({ path: relPath, size: stat.size });
    }
  }
  return out;
}

/**
 * @param {{ dir?: string; limitsPath?: string; limits?: { maxFileBytes: number; warnFileBytes: number; maxFiles: number; warnFiles: number }; checkExpectedFiles?: boolean }} [options]
 */
export function checkDist({
  dir = path.resolve('dist'),
  limitsPath = DEFAULT_LIMITS_PATH,
  limits = loadLimits(limitsPath),
  checkExpectedFiles,
} = {}) {
  const resolvedDir = path.resolve(dir);
  if (!fs.existsSync(resolvedDir) || !fs.statSync(resolvedDir).isDirectory()) {
    throw new Error(`Directory not found: ${resolvedDir}`);
  }

  const shouldCheckExpected =
    typeof checkExpectedFiles === 'boolean'
      ? checkExpectedFiles
      : path.basename(resolvedDir) === 'dist';

  const files = collectFiles(resolvedDir);
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  const sorted = [...files].sort((a, b) => b.size - a.size || a.path.localeCompare(b.path));
  const largest = sorted.slice(0, 10);

  const errors = [];
  const warnings = [];

  // Hard file-count limit (>= maxFiles) and warning threshold (>= warnFiles)
  if (files.length >= limits.maxFiles) {
    errors.push({
      type: 'file-count',
      message: `File count ${files.length} reaches or exceeds hard limit ${limits.maxFiles}.`,
    });
  } else if (files.length >= limits.warnFiles) {
    warnings.push({
      type: 'file-count',
      message: `File count ${files.length} is approaching limit ${limits.maxFiles} (warn threshold: ${limits.warnFiles}).`,
    });
  }

  // Per-file size checks: > maxFileBytes fails; warnFileBytes <= size <= maxFileBytes warns
  for (const file of sorted) {
    if (file.size > limits.maxFileBytes) {
      errors.push({
        type: 'file-size',
        path: file.path,
        size: file.size,
        hint: getPackageHint(file.path),
        message: `${file.path} (${formatMiB(file.size)}) exceeds ${formatMiB(limits.maxFileBytes)} limit. Likely source: ${getPackageHint(file.path)}.`,
      });
    } else if (file.size >= limits.warnFileBytes) {
      warnings.push({
        type: 'file-size',
        path: file.path,
        size: file.size,
        hint: getPackageHint(file.path),
        message: `${file.path} (${formatMiB(file.size)}) is between ${formatMiB(limits.warnFileBytes)} and ${formatMiB(limits.maxFileBytes)}. Likely source: ${getPackageHint(file.path)}.`,
      });
    }
  }

  // Non-fatal warnings for expected static-hosting files in dist
  const missingExpected = [];
  if (shouldCheckExpected) {
    const existingSet = new Set(files.map((f) => f.path));
    for (const expected of EXPECTED_DIST_FILES) {
      if (!existingSet.has(expected)) {
        missingExpected.push(expected);
        warnings.push({
          type: 'missing-expected',
          path: expected,
          message: `Missing expected file in ${path.basename(resolvedDir)}: ${expected}`,
        });
      }
    }
  }

  return {
    dir: resolvedDir,
    limits,
    fileCount: files.length,
    totalBytes,
    largest,
    warnings,
    errors,
    missingExpected,
    ok: errors.length === 0,
  };
}

export function formatReport(result) {
  const lines = [];
  lines.push(`[size-guard] Scanning ${result.dir}`);
  lines.push(
    `[size-guard] Files: ${result.fileCount} / ${result.limits.maxFiles} | Total size: ${formatMiB(result.totalBytes)} | Hard limit per file: ${formatMiB(result.limits.maxFileBytes)}`,
  );
  lines.push('[size-guard] 10 largest files:');
  if (result.largest.length === 0) {
    lines.push('  (no files)');
  } else {
    for (const file of result.largest) {
      lines.push(`  - ${formatMiB(file.size).padStart(10)}  ${file.path}`);
    }
  }

  if (result.warnings.length > 0) {
    lines.push(`[size-guard] Warnings (${result.warnings.length}):`);
    for (const w of result.warnings) {
      lines.push(`  WARN: ${w.message}`);
    }
  }

  if (result.errors.length > 0) {
    lines.push(`[size-guard] Errors (${result.errors.length}):`);
    for (const e of result.errors) {
      lines.push(`  FAIL: ${e.message}`);
    }
    lines.push('[size-guard] Fix options:');
    for (const opt of FIX_OPTIONS) {
      lines.push(`  - ${opt}`);
    }
  } else if (result.warnings.length === 0) {
    lines.push('[size-guard] OK — all checks passed.');
  }

  return lines.join('\n');
}

function parseArgs(argv) {
  let dir = 'dist';
  let limitsPath = DEFAULT_LIMITS_PATH;
  let checkExpectedFiles;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dir' && argv[i + 1]) {
      dir = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--dir=')) {
      dir = arg.slice('--dir='.length);
    } else if (arg === '--limits' && argv[i + 1]) {
      limitsPath = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--limits=')) {
      limitsPath = arg.slice('--limits='.length);
    } else if (arg === '--check-expected') {
      checkExpectedFiles = true;
    } else if (arg === '--no-check-expected') {
      checkExpectedFiles = false;
    }
  }

  return { dir, limitsPath, checkExpectedFiles };
}

function runCli() {
  try {
    const opts = parseArgs(process.argv.slice(2));
    const result = checkDist(opts);
    const output = formatReport(result);
    if (result.ok) {
      console.log(output);
      process.exitCode = 0;
    } else {
      console.error(output);
      process.exitCode = 1;
    }
  } catch (err) {
    console.error(`[size-guard] ERROR: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  runCli();
}
