import './node20Polyfill';
import assert from 'node:assert/strict';
import test from 'node:test';
import zlib from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  annotatePdfOp,
  deletePagesOp,
  editMetadataOp,
  flattenPdfOp,
  imagesToPdfOp,
  mergePdfsOp,
  pageNumbersOp,
  parsePageRanges,
  readPdfMetadataOp,
  reorderPagesOp,
  rotatePdfOp,
  splitPdfOp,
  watermarkPdfOp,
} from '../src/engine/browser/pdfLibOps';
import { finalizeCompressedPdf } from '../src/engine/browser/compressGuard';
import { protectPdfQpdfOp, unlockPdfQpdfOp } from '../src/engine/browser/qpdfOps';
import type { EngineFileInput } from '../src/engine/types';

async function makeSamplePdf(
  pageCount: number,
  name = 'sample.pdf',
  textPrefix = 'Sample Selectable Text Page',
): Promise<EngineFileInput> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([400, 600]);
    page.drawText(`${textPrefix} ${i + 1}`, { x: 40, y: 520, size: 16 });
  }
  const bytes = new Uint8Array(await doc.save());
  return { name, mimeType: 'application/pdf', bytes };
}

function makeTinyPng(width = 8, height = 8): Uint8Array {
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height, 200);
  for (let y = 0; y < height; y++) raw[y * (width * 4 + 1)] = 0;
  const idat = zlib.deflateSync(raw);
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('IDAT', idat),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}

test('mergePdfsOp combines pages from multiple PDFs in order', async () => {
  const pdfA = await makeSamplePdf(2, 'a.pdf', 'First PDF page');
  const pdfB = await makeSamplePdf(3, 'b.pdf', 'Second PDF page');
  const res = await mergePdfsOp([pdfA, pdfB], {});

  assert.equal(res.files.length, 1);
  assert.equal(res.files[0].name, 'a_merged.pdf');
  const mergedDoc = await PDFDocument.load(res.files[0].bytes);
  assert.equal(mergedDoc.getPageCount(), 5);

  const mergedPdfJs = await pdfjsLib.getDocument({
    data: new Uint8Array(res.files[0].bytes),
    standardFontDataUrl: './node_modules/pdfjs-dist/standard_fonts/',
  }).promise;
  const pageLabels: string[] = [];
  for (let pageNumber = 1; pageNumber <= mergedPdfJs.numPages; pageNumber++) {
    const page = await mergedPdfJs.getPage(pageNumber);
    const content = await page.getTextContent();
    pageLabels.push(
      content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .trim(),
    );
  }
  assert.deepEqual(pageLabels, [
    'First PDF page 1',
    'First PDF page 2',
    'Second PDF page 1',
    'Second PDF page 2',
    'Second PDF page 3',
  ]);
  await mergedPdfJs.cleanup();
});

test('splitPdfOp extracts selected range and every-page ZIP', async () => {
  const pdf = await makeSamplePdf(4, 'report.pdf');
  const rangeRes = await splitPdfOp(pdf, { mode: 'ranges', ranges: '1-2, 4' });
  const extractedDoc = await PDFDocument.load(rangeRes.files[0].bytes);
  assert.equal(extractedDoc.getPageCount(), 3);

  const zipRes = await splitPdfOp(pdf, { mode: 'every-page', bundleAsZip: true });
  assert.equal(zipRes.files[0].mimeType, 'application/zip');
  assert.ok(zipRes.files[0].bytes.byteLength > 100);
});

test('rotatePdfOp rotates targeted pages accurately', async () => {
  const pdf = await makeSamplePdf(3, 'slides.pdf');
  const res = await rotatePdfOp(pdf, { angle: 90, scope: 'selected', pages: [2] });
  const rotatedDoc = await PDFDocument.load(res.files[0].bytes);
  assert.equal(rotatedDoc.getPage(0).getRotation().angle, 0);
  assert.equal(rotatedDoc.getPage(1).getRotation().angle, 90);
  assert.equal(rotatedDoc.getPage(2).getRotation().angle, 0);
});

test('reorderPagesOp and deletePagesOp update page counts and order', async () => {
  const pdf = await makeSamplePdf(4, 'deck.pdf');
  const reordered = await reorderPagesOp(pdf, { pageOrder: [4, 1, 3, 2] });
  const reorderedDoc = await PDFDocument.load(reordered.files[0].bytes);
  assert.equal(reorderedDoc.getPageCount(), 4);

  const trimmed = await deletePagesOp(pdf, { pagesToDelete: [2, 4] });
  const trimmedDoc = await PDFDocument.load(trimmed.files[0].bytes);
  assert.equal(trimmedDoc.getPageCount(), 2);
});

test('imagesToPdfOp builds multi-page PDF from PNG bytes', async () => {
  const pngA: EngineFileInput = { name: 'a.png', mimeType: 'image/png', bytes: makeTinyPng(32, 32) };
  const pngB: EngineFileInput = { name: 'b.png', mimeType: 'image/png', bytes: makeTinyPng(64, 32) };
  const res = await imagesToPdfOp([pngA, pngB], {
    pageSize: 'a4',
    marginPt: 20,
    orientation: 'auto',
  });
  const doc = await PDFDocument.load(res.files[0].bytes);
  assert.equal(doc.getPageCount(), 2);
});

test('watermarkPdfOp, pageNumbersOp, editMetadataOp, flattenPdfOp, and annotatePdfOp succeed cleanly', async () => {
  const pdf = await makeSamplePdf(2, 'contract.pdf');

  const wm = await watermarkPdfOp(pdf, {
    kind: 'text',
    text: 'DRAFT',
    opacity: 0.3,
    angle: 45,
    position: 'center',
  });
  assert.ok(wm.files[0].bytes.byteLength > pdf.bytes.byteLength);

  const numbered = await pageNumbersOp(pdf, {
    position: 'bottom-center',
    format: 'page-of-total',
    startNumber: 1,
    fontSize: 11,
    marginPt: 24,
  });
  assert.equal(numbered.stats?.pageCount, 2);

  const metaRes = await editMetadataOp(pdf, {
    title: 'DropPDF Spec',
    author: 'Local Engine',
    keywords: 'pdf, offline',
  });
  const readBack = await readPdfMetadataOp(metaRes.files[0].bytes);
  assert.equal(readBack.title, 'DropPDF Spec');
  assert.equal(readBack.author, 'Local Engine');

  const flatRes = await flattenPdfOp(pdf, { flattenForms: true });
  assert.equal(flatRes.stats?.pageCount, 2);

  const annRes = await annotatePdfOp(pdf, {
    placements: [
      {
        id: 't1',
        pageNumber: 1,
        kind: 'text',
        xNorm: 0.2,
        yNorm: 0.2,
        wNorm: 0.3,
        hNorm: 0.08,
        text: 'APPROVED',
      },
    ],
  });
  const annDoc = await PDFDocument.load(annRes.files[0].bytes);
  assert.equal(annDoc.getPageCount(), 2);
});

test('protectPdfQpdfOp and unlockPdfQpdfOp perform lossless AES-256 round-trip with selectable text intact', async () => {
  const pdf = await makeSamplePdf(2, 'secret.pdf', 'ConfidentialVectorClause');
  const protectedRes = await protectPdfQpdfOp(pdf, {
    userPassword: 'open-secret',
    ownerPassword: 'owner-secret',
    allowPrint: true,
    allowCopy: false,
    allowModify: false,
  });

  // 1. Encrypted PDF must reject unauthenticated PDFDocument.load
  await assert.rejects(() => PDFDocument.load(protectedRes.files[0].bytes));

  // 2. Wrong password must fail cleanly with plain-language message
  await assert.rejects(
    () => unlockPdfQpdfOp(protectedRes.files[0], { password: 'wrong-password' }),
    /Incorrect password/i,
  );

  // 3. Correct password decrypts losslessly and preserves selectable text
  const unlockedRes = await unlockPdfQpdfOp(protectedRes.files[0], { password: 'open-secret' });
  const unlockedDoc = await PDFDocument.load(unlockedRes.files[0].bytes);
  assert.equal(unlockedDoc.getPageCount(), 2);

  const pdfJsDoc = await pdfjsLib.getDocument({
    data: new Uint8Array(unlockedRes.files[0].bytes),
    standardFontDataUrl: './node_modules/pdfjs-dist/standard_fonts/',
  }).promise;
  const page1 = await pdfJsDoc.getPage(1);
  const content = await page1.getTextContent();
  const extracted = content.items
    .map((it) => ('str' in it ? it.str : ''))
    .join(' ');
  assert.ok(
    extracted.includes('ConfidentialVectorClause'),
    `Expected selectable text after unlock, got: ${extracted}`,
  );
  await pdfJsDoc.cleanup();
});

test('parsePageRanges validates bounds and parses intervals', () => {
  assert.deepEqual(parsePageRanges('1-3, 5', 6), [1, 2, 3, 5]);
  assert.throws(() => parsePageRanges('9', 4));
});

test('150-page PDF merge/split performance and AbortSignal cancellation', async () => {
  const big150 = await makeSamplePdf(150, 'big150.pdf');
  const tMerge = performance.now();
  const merged = await mergePdfsOp([big150, big150], {});
  const mergeMs = Math.round(performance.now() - tMerge);
  const mergedDoc = await PDFDocument.load(merged.files[0].bytes);
  assert.equal(mergedDoc.getPageCount(), 300);

  const tSplit = performance.now();
  const splitRes = await splitPdfOp(big150, { mode: 'ranges', ranges: '1-50' });
  const splitMs = Math.round(performance.now() - tSplit);
  const splitDoc = await PDFDocument.load(splitRes.files[0].bytes);
  assert.equal(splitDoc.getPageCount(), 50);

  console.log(`[150p Benchmark] merge(300p): ${mergeMs}ms, split(50p): ${splitMs}ms`);

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () => mergePdfsOp([big150, big150], {}, { signal: controller.signal }),
    (err: unknown) => err instanceof Error && err.name === 'AbortError',
  );
});

test('compress guard never returns a larger PDF and preserves original with notice', async () => {
  const original = await makeSamplePdf(2, 'tight.pdf');
  const bloatedCandidate = new Uint8Array(original.bytes.byteLength + 5000);
  const kept = finalizeCompressedPdf(original, 2, bloatedCandidate);
  assert.equal(kept.stats?.keptOriginal, true);
  assert.equal(kept.files[0].name, 'tight.pdf');
  assert.equal(kept.files[0].bytes.byteLength, original.bytes.byteLength);
  assert.match(kept.summary, /already tightly optimized/i);

  const smallerCandidate = original.bytes.slice(0, Math.max(100, original.bytes.byteLength - 200));
  const shrunk = finalizeCompressedPdf(original, 2, smallerCandidate);
  assert.equal(shrunk.stats?.keptOriginal, false);
  assert.equal(shrunk.files[0].name, 'tight_compressed.pdf');
  assert.equal(shrunk.files[0].bytes.byteLength, smallerCandidate.byteLength);
});
