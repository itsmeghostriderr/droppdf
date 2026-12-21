import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkFileLimits,
  formatFriendlyWorkerError,
  getDeviceMemoryMultiplier,
  isOutOfMemoryError,
  TAURI_LIMIT_MULTIPLIER,
  TOOL_FILE_LIMITS,
} from '../src/config/fileLimits';
import { TOOL_COUNT, TOOLS_CATALOG } from '../src/engine/toolsCatalog';

const MB = 1024 * 1024;
const fileOfMB = (mb: number, name = 'test.pdf') => ({ name, sizeBytes: mb * MB });

test('every tool in TOOLS_CATALOG has an entry in TOOL_FILE_LIMITS', () => {
  assert.equal(TOOLS_CATALOG.length, TOOL_COUNT);
  assert.equal(TOOL_COUNT, 22);
  for (const tool of TOOLS_CATALOG) {
    assert.ok(TOOL_FILE_LIMITS[tool.id], `Missing fileLimits config for tool "${tool.id}"`);
  }
});

test('getDeviceMemoryMultiplier scales for RAM, mobile UA, and Tauri constant', () => {
  assert.equal(getDeviceMemoryMultiplier({ deviceMemory: 1 }), 0.5);
  assert.equal(getDeviceMemoryMultiplier({ deviceMemory: 2 }), 0.5);
  assert.equal(getDeviceMemoryMultiplier({ deviceMemory: 4 }), 0.75);
  assert.equal(getDeviceMemoryMultiplier({ deviceMemory: 8 }), 1);
  assert.equal(getDeviceMemoryMultiplier({ deviceMemory: 16 }), 1);

  // When deviceMemory is unavailable
  assert.equal(
    getDeviceMemoryMultiplier({ deviceMemory: undefined, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' }),
    0.5,
  );
  assert.equal(
    getDeviceMemoryMultiplier({ deviceMemory: undefined, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }),
    1,
  );

  // Tauri uses TAURI_LIMIT_MULTIPLIER
  assert.equal(getDeviceMemoryMultiplier({ isTauri: true }), TAURI_LIMIT_MULTIPLIER);
});

test('core PDF tools enforce warn 50 MB, strong 150 MB, hard 400 MB', () => {
  const coreTools = [
    'merge',
    'split',
    'rotate',
    'reorder',
    'deletePages',
    'editMetadata',
    'pageNumbers',
    'watermark',
    'flatten',
    'annotate',
  ] as const;

  for (const id of coreTools) {
    assert.equal(checkFileLimits(id, [fileOfMB(10)], undefined, { multiplierOverride: 1 }).level, 'ok', `${id} 10MB`);
    assert.equal(checkFileLimits(id, [fileOfMB(60)], undefined, { multiplierOverride: 1 }).level, 'warn', `${id} 60MB`);
    assert.equal(checkFileLimits(id, [fileOfMB(160)], undefined, { multiplierOverride: 1 }).level, 'strong', `${id} 160MB`);
    assert.equal(checkFileLimits(id, [fileOfMB(410)], undefined, { multiplierOverride: 1 }).level, 'hard', `${id} 410MB`);
  }

  // Merge checks total size across files
  assert.equal(
    checkFileLimits('merge', [fileOfMB(30, 'a.pdf'), fileOfMB(30, 'b.pdf')], undefined, { multiplierOverride: 1 }).level,
    'warn',
  );
});

test('compress, ocr, pdfToImages, and convert tools enforce page-count and DPI rules', () => {
  // Compress
  assert.equal(checkFileLimits('compress', [fileOfMB(5)], 20, { multiplierOverride: 1 }).level, 'ok');
  assert.equal(checkFileLimits('compress', [fileOfMB(5)], 60, { multiplierOverride: 1 }).level, 'warn');
  assert.equal(checkFileLimits('compress', [fileOfMB(80)], 10, { multiplierOverride: 1 }).level, 'strong');
  assert.equal(checkFileLimits('compress', [fileOfMB(5)], 160, { multiplierOverride: 1 }).level, 'strong');

  // OCR (warn 10MB / 20p, strong 30MB / 50p)
  const ocrWarn = checkFileLimits('ocr', [fileOfMB(12)], 5, { multiplierOverride: 1 });
  assert.equal(ocrWarn.level, 'warn');
  assert.match(ocrWarn.message, /1–3s/);
  assert.equal(checkFileLimits('ocr', [fileOfMB(2)], 55, { multiplierOverride: 1 }).level, 'strong');

  // PDF to Images (warn 20MB / 30p, strong 60MB / 100p, DPI > 200 on many pages)
  assert.equal(checkFileLimits('pdfToImages', [fileOfMB(5)], 15, { dpi: 150, multiplierOverride: 1 }).level, 'ok');
  assert.equal(checkFileLimits('pdfToImages', [fileOfMB(5)], 25, { dpi: 300, multiplierOverride: 1 }).level, 'warn');
  assert.equal(checkFileLimits('pdfToImages', [fileOfMB(65)], 5, { multiplierOverride: 1 }).level, 'strong');

  // PDF to Word / Excel / Extract Text
  for (const id of ['pdfToWord', 'pdfToExcel', 'extractText'] as const) {
    assert.equal(checkFileLimits(id, [fileOfMB(25)], 10, { multiplierOverride: 1 }).level, 'warn');
    assert.equal(checkFileLimits(id, [fileOfMB(5)], 160, { multiplierOverride: 1 }).level, 'strong');
  }
});

test('protect/unlock, officeToPdf, imagesToPdf, imageUtilities, and removeBackground limits', () => {
  // qpdf tools
  for (const id of ['protect', 'unlock'] as const) {
    assert.equal(checkFileLimits(id, [fileOfMB(80)], undefined, { multiplierOverride: 1 }).level, 'ok');
    assert.equal(checkFileLimits(id, [fileOfMB(120)], undefined, { multiplierOverride: 1 }).level, 'warn');
    assert.equal(checkFileLimits(id, [fileOfMB(250)], undefined, { multiplierOverride: 1 }).level, 'strong');
    assert.equal(checkFileLimits(id, [fileOfMB(450)], undefined, { multiplierOverride: 1 }).level, 'hard');
  }

  // Office to PDF
  assert.equal(checkFileLimits('officeToPdf', [fileOfMB(25, 'a.docx')], undefined, { multiplierOverride: 1 }).level, 'warn');
  assert.equal(checkFileLimits('officeToPdf', [fileOfMB(55, 'a.docx')], undefined, { multiplierOverride: 1 }).level, 'strong');

  // Images to PDF (total > 100MB or > 50 images, single > 25 MP)
  const manyImages = Array.from({ length: 55 }, (_, i) => fileOfMB(0.5, `img${i}.jpg`));
  assert.equal(checkFileLimits('imagesToPdf', manyImages, undefined, { multiplierOverride: 1 }).level, 'warn');
  assert.equal(
    checkFileLimits('imagesToPdf', [{ name: 'huge.jpg', sizeBytes: 5 * MB, width: 6000, height: 5000 }], undefined, { multiplierOverride: 1 }).level,
    'warn',
  );

  // Image Utilities (30 MP warn, 60 MP strong)
  assert.equal(
    checkFileLimits('imageUtilities', [{ name: 'a.png', sizeBytes: 5 * MB, width: 7000, height: 5000 }], undefined, { multiplierOverride: 1 }).level,
    'warn',
  );
  assert.equal(
    checkFileLimits('imageUtilities', [{ name: 'b.png', sizeBytes: 5 * MB, width: 10000, height: 7000 }], undefined, { multiplierOverride: 1 }).level,
    'strong',
  );

  // Remove Background (10 MP warn, 25 MP strong)
  assert.equal(
    checkFileLimits('removeBackground', [{ name: 'c.png', sizeBytes: 2 * MB, width: 4000, height: 3000 }], undefined, { multiplierOverride: 1 }).level,
    'warn',
  );
  assert.equal(
    checkFileLimits('removeBackground', [{ name: 'd.png', sizeBytes: 2 * MB, width: 6000, height: 5000 }], undefined, { multiplierOverride: 1 }).level,
    'strong',
  );

  // Base64 (20 MB warn, 50 MB strong)
  assert.equal(checkFileLimits('base64', [fileOfMB(10, 'a.bin')], undefined, { multiplierOverride: 1 }).level, 'ok');
  assert.equal(checkFileLimits('base64', [fileOfMB(25, 'a.bin')], undefined, { multiplierOverride: 1 }).level, 'warn');
  assert.equal(checkFileLimits('base64', [fileOfMB(55, 'a.bin')], undefined, { multiplierOverride: 1 }).level, 'strong');
});

test('low-memory multiplier (0.5) halves thresholds accurately', () => {
  // On 0.5x device, merge warn is 25 MB, strong is 75 MB, hard is 200 MB
  assert.equal(checkFileLimits('merge', [fileOfMB(30)], undefined, { multiplierOverride: 0.5 }).level, 'warn');
  assert.equal(checkFileLimits('merge', [fileOfMB(80)], undefined, { multiplierOverride: 0.5 }).level, 'strong');
  assert.equal(checkFileLimits('merge', [fileOfMB(210)], undefined, { multiplierOverride: 0.5 }).level, 'hard');
});

test('isOutOfMemoryError detects RangeError, allocation, wasm, and canvas OOM messages', () => {
  assert.equal(isOutOfMemoryError(new RangeError('Invalid typed array length')), true);
  assert.equal(isOutOfMemoryError(new Error('Array buffer allocation failed')), true);
  assert.equal(isOutOfMemoryError(new Error('RuntimeError: memory access out of bounds')), true);
  assert.equal(isOutOfMemoryError(new Error('Canvas area exceeds maximum limit')), true);
  assert.equal(isOutOfMemoryError(new Error('Wrong password')), false);
  assert.match(formatFriendlyWorkerError(new Error('Array buffer allocation failed')), /Not enough memory/);
});
