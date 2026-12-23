import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkDist,
  EXPECTED_DIST_FILES,
  formatReport,
  getPackageHint,
  loadLimits,
} from '../scripts/check-dist.mjs';

const MIB = 1024 * 1024;
const SCRIPT_PATH = path.resolve('scripts/check-dist.mjs');
const LIMITS_PATH = path.resolve('scripts/dist-limits.json');

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeSizedFile(filePath: string, sizeBytes: number): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const fd = fs.openSync(filePath, 'w');
  try {
    if (sizeBytes > 0) {
      fs.ftruncateSync(fd, sizeBytes);
    }
  } finally {
    fs.closeSync(fd);
  }
}

function writeExpectedFiles(dir: string): void {
  for (const name of EXPECTED_DIST_FILES) {
    fs.writeFileSync(path.join(dir, name), 'ok');
  }
}

test('thresholds come from scripts/dist-limits.json with 24 MiB hard limit', () => {
  const limits = loadLimits(LIMITS_PATH);
  assert.equal(limits.maxFileBytes, 24 * MIB);
  assert.equal(limits.warnFileBytes, 23 * MIB);
  assert.equal(limits.maxFiles, 20000);
  assert.equal(limits.warnFiles, 15000);
});

test('getPackageHint identifies common heavy dependencies accurately', () => {
  assert.ok(getPackageHint('assets/ort-wasm-simd-threaded.jsep.wasm').includes('onnxruntime-web'));
  assert.ok(getPackageHint('tesseract/core/tesseract-core.wasm.js').includes('tesseract'));
  assert.ok(getPackageHint('tesseract/lang/eng.traineddata.gz').includes('tesseract'));
  assert.ok(getPackageHint('assets/ffmpeg-core.wasm').includes('ffmpeg'));
  assert.ok(getPackageHint('models/u2net.onnx').toLowerCase().includes('onnx'));
});

test('files below 23 MiB pass silently with exit code 0', () => {
  const dir = makeTempDir('droppdf-guard-ok-');
  try {
    writeExpectedFiles(dir);
    writeSizedFile(path.join(dir, 'small.bin'), 23 * MIB - 1);
    const result = checkDist({ dir, checkExpectedFiles: true });
    assert.equal(result.ok, true);
    assert.equal(result.warnings.length, 0);
    assert.equal(result.errors.length, 0);

    const cli = spawnSync(process.execPath, [SCRIPT_PATH, '--dir', dir, '--check-expected'], {
      encoding: 'utf8',
    });
    assert.equal(cli.status, 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('file of exactly 23 MiB warns with exit code 0', () => {
  const dir = makeTempDir('droppdf-guard-warn23-');
  try {
    writeExpectedFiles(dir);
    writeSizedFile(path.join(dir, 'assets/ort-wasm-23.wasm'), 23 * MIB);
    const result = checkDist({ dir, checkExpectedFiles: true });
    assert.equal(result.ok, true);
    assert.equal(result.errors.length, 0);
    assert.ok(result.warnings.some((w) => w.type === 'file-size' && w.path === 'assets/ort-wasm-23.wasm'));

    const cli = spawnSync(process.execPath, [SCRIPT_PATH, '--dir', dir, '--check-expected'], {
      encoding: 'utf8',
    });
    assert.equal(cli.status, 0);
    assert.ok(cli.stdout.includes('WARN:'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('file of exactly 24 MiB passes with a warning and exit code 0', () => {
  const dir = makeTempDir('droppdf-guard-exact24-');
  try {
    writeExpectedFiles(dir);
    writeSizedFile(path.join(dir, 'exact-24.bin'), 24 * MIB);
    const result = checkDist({ dir, checkExpectedFiles: true });
    assert.equal(result.ok, true);
    assert.equal(result.errors.length, 0);
    assert.ok(result.warnings.some((w) => w.type === 'file-size' && w.path === 'exact-24.bin'));

    const cli = spawnSync(process.execPath, [SCRIPT_PATH, '--dir', dir, '--check-expected'], {
      encoding: 'utf8',
    });
    assert.equal(cli.status, 0);
    assert.ok(cli.stdout.includes('WARN:'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('file of 24 MiB + 1 byte fails with exit code 1, hint, and fix options', () => {
  const dir = makeTempDir('droppdf-guard-over24-');
  try {
    writeExpectedFiles(dir);
    writeSizedFile(path.join(dir, 'assets/ort-wasm-too-big.wasm'), 24 * MIB + 1);
    const result = checkDist({ dir, checkExpectedFiles: true });
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((e) => e.type === 'file-size' && e.path === 'assets/ort-wasm-too-big.wasm'));

    const report = formatReport(result);
    assert.ok(report.includes('onnxruntime-web'));
    assert.ok(report.includes('smaller variant'));
    assert.ok(report.includes('previous package version'));
    assert.ok(report.includes('24 MiB'));
    assert.ok(report.includes('separate storage'));

    const cli = spawnSync(process.execPath, [SCRIPT_PATH, '--dir', dir, '--check-expected'], {
      encoding: 'utf8',
    });
    assert.equal(cli.status, 1);
    assert.ok(cli.stderr.includes('FAIL:'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('20,000 files fail with exit code 1', () => {
  const dir = makeTempDir('droppdf-guard-20k-');
  try {
    const sub = path.join(dir, 'f');
    fs.mkdirSync(sub);
    for (let i = 0; i < 20000; i += 1) {
      fs.closeSync(fs.openSync(path.join(sub, `${i}`), 'w'));
    }
    const result = checkDist({ dir, checkExpectedFiles: false });
    assert.equal(result.ok, false);
    assert.equal(result.fileCount, 20000);
    assert.ok(result.errors.some((e) => e.type === 'file-count'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('missing expected dist files only warn and never fail', () => {
  const dir = path.join(makeTempDir('droppdf-guard-missing-'), 'dist');
  fs.mkdirSync(dir, { recursive: true });
  try {
    fs.writeFileSync(path.join(dir, 'only-one.txt'), 'hi');
    const result = checkDist({ dir });
    assert.equal(result.ok, true);
    assert.equal(result.errors.length, 0);
    assert.deepEqual(result.missingExpected, EXPECTED_DIST_FILES);
    assert.equal(result.warnings.length, EXPECTED_DIST_FILES.length);
  } finally {
    fs.rmSync(path.dirname(dir), { recursive: true, force: true });
  }
});
