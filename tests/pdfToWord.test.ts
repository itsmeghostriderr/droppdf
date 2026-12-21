import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDocxFromExtractedPages,
  detectSimpleTables,
  groupRunsIntoLines,
  type ExtractedPdfPage,
  type RichTextRun,
} from '../src/engine/browser/pdfToWordEngine';
import {
  classifyPdfPageMode,
  detectGarbledText,
  detectRepeatedPageElements,
  inspectDocxArchive,
  mapPdfFontToWord,
} from '../src/utils/docConversionHelpers';

// Tiny valid 1x1 PNG bytes for synthetic background layer testing
const TINY_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41,
  0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
  0x00, 0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d,
  0xb0, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
]);

function makeRun(
  str: string,
  x: number,
  y: number,
  opts: Partial<RichTextRun> = {},
): RichTextRun {
  const fontSize = opts.fontSize ?? 11;
  return {
    str,
    x,
    y,
    width: opts.width ?? Math.max(12, str.length * fontSize * 0.55),
    height: opts.height ?? fontSize,
    fontSize,
    fontName: opts.fontName ?? 'Helvetica',
    wordFont: mapPdfFontToWord(opts.fontName ?? 'Helvetica', str),
    bold: opts.bold ?? false,
    italic: opts.italic ?? false,
    underline: opts.underline ?? false,
    colorHex: opts.colorHex ?? '1B2A2A',
    rotationDeg: opts.rotationDeg ?? 0,
  };
}

function makePage(pageNumber: number, runs: RichTextRun[], extra: Partial<ExtractedPdfPage> = {}): ExtractedPdfPage {
  const plainText = runs.map((r) => r.str).join(' ');
  return {
    pageNumber,
    widthPt: 595,
    heightPt: 842,
    runs,
    imageCount: extra.imageCount ?? 0,
    imageBoxes: extra.imageBoxes ?? [],
    shapeCount: extra.shapeCount ?? 0,
    hasBackgroundFillOrShapes: extra.hasBackgroundFillOrShapes ?? false,
    links: extra.links ?? [],
    backgroundBytes: extra.backgroundBytes,
    backgroundMime: extra.backgroundMime,
    sourceWords: plainText.trim().split(/\s+/).filter(Boolean).length,
    plainText,
    garbledText: extra.garbledText ?? false,
    columnCount: extra.columnCount ?? 1,
    hasComplexTable: extra.hasComplexTable ?? false,
  };
}

test('pdfToWord: classifies Auto/Editable/Hybrid/OCR modes properly', () => {
  assert.equal(
    classifyPdfPageMode({
      wordCount: 0,
      garbledText: false,
      hasBackgroundFillOrShapes: false,
      imageCount: 0,
      hasWatermark: false,
      columnCount: 1,
      hasComplexTable: false,
      requestedMode: 'auto',
    }),
    'ocr',
  );
  assert.equal(
    classifyPdfPageMode({
      wordCount: 50,
      garbledText: true,
      hasBackgroundFillOrShapes: false,
      imageCount: 0,
      hasWatermark: false,
      columnCount: 1,
      hasComplexTable: false,
      requestedMode: 'auto',
    }),
    'ocr',
  );
  assert.equal(
    classifyPdfPageMode({
      wordCount: 80,
      garbledText: false,
      hasBackgroundFillOrShapes: true,
      imageCount: 1,
      hasWatermark: false,
      columnCount: 1,
      hasComplexTable: false,
      requestedMode: 'auto',
    }),
    'hybrid',
  );
  assert.equal(
    classifyPdfPageMode({
      wordCount: 80,
      garbledText: false,
      hasBackgroundFillOrShapes: false,
      imageCount: 0,
      hasWatermark: false,
      columnCount: 1,
      hasComplexTable: false,
      requestedMode: 'auto',
    }),
    'editable',
  );
});

test('pdfToWord: detects garbled encodings and maps Indic fonts', () => {
  assert.equal(detectGarbledText('\uFFFD\uFFFD\uFFFD\uFFFDhello\uFFFD\uFFFDworld\uFFFD'), true);
  assert.equal(detectGarbledText('This is a clean normal English sentence with numbers 123.'), false);
  assert.equal(mapPdfFontToWord('Helvetica', 'નમસ્તે ગુજરાત'), 'Noto Sans Gujarati');
  assert.equal(mapPdfFontToWord('Times-Roman', 'नमस्ते भारत'), 'Noto Sans Devanagari');
  assert.equal(mapPdfFontToWord('Courier-Bold', 'Code snippet'), 'Courier New');
});

test('pdfToWord: groups 2-column runs in correct left-then-right reading order', () => {
  const runs = [
    makeRun('Annual Report Title', 160, 40, { fontSize: 18, bold: true }),
    makeRun('Left paragraph line one', 48, 120, { width: 180 }),
    makeRun('Left paragraph line two', 48, 140, { width: 180 }),
    makeRun('Left paragraph line three', 48, 160, { width: 180 }),
    makeRun('Left paragraph line four', 48, 180, { width: 180 }),
    makeRun('Right paragraph line one', 320, 120, { width: 180 }),
    makeRun('Right paragraph line two', 320, 140, { width: 180 }),
    makeRun('Right paragraph line three', 320, 160, { width: 180 }),
    makeRun('Right paragraph line four', 320, 180, { width: 180 }),
  ];
  const { lines, columnCount } = groupRunsIntoLines(runs, 595);
  assert.equal(columnCount, 2);
  assert.equal(lines[0].text, 'Annual Report Title');
  assert.ok(lines.findIndex((l) => l.text.includes('Left paragraph line four')) < lines.findIndex((l) => l.text.includes('Right paragraph line one')));
});

test('pdfToWord: Editable mode builds real Word <w:tbl> table, headings, and moves repeated watermark to header', async () => {
  const p1 = makePage(1, [
    makeRun('CONFIDENTIAL', 220, 24, { fontSize: 10, colorHex: '94A3A3' }),
    makeRun('Quarterly Sales', 48, 64, { fontSize: 20, bold: true }),
    makeRun('Item', 48, 120, { bold: true }),
    makeRun('Qty', 220, 120, { bold: true }),
    makeRun('Price', 340, 120, { bold: true }),
    makeRun('Widget', 48, 145),
    makeRun('10', 220, 145),
    makeRun('$25', 340, 145),
    makeRun('Gadget', 48, 170),
    makeRun('5', 220, 170),
    makeRun('$40', 340, 170),
  ]);
  const p2 = makePage(2, [
    makeRun('CONFIDENTIAL', 220, 24, { fontSize: 10, colorHex: '94A3A3' }),
    makeRun('Summary notes for second page.', 48, 80),
  ]);

  const { lines } = groupRunsIntoLines(p1.runs, p1.widthPt);
  const detected = detectSimpleTables(lines, p1.widthPt);
  assert.ok(detected.length >= 1, 'Expected at least 1 detected table');

  const repeated = detectRepeatedPageElements([
    ['CONFIDENTIAL', 'Quarterly Sales'],
    ['CONFIDENTIAL', 'Summary notes'],
  ]);
  assert.ok(repeated.watermarks.has('CONFIDENTIAL'));

  const res = await buildDocxFromExtractedPages([p1, p2], {
    requestedMode: 'editable',
    preserveHeadings: true,
    keepImagesSeparate: false,
    keepScanImage: true,
  });

  const inspected = await inspectDocxArchive(res.docxBytes);
  assert.equal(inspected.hasTable, true, 'Expected real <w:tbl> table in Word XML');
  assert.ok(inspected.headerXml.includes('CONFIDENTIAL'), 'Expected watermark moved to Word header XML');
  assert.ok(inspected.textContent.includes('Quarterly Sales'));
  assert.ok(inspected.textContent.includes('Widget'));
  assert.ok(inspected.textContent.includes('Summary notes'));
  assert.equal(res.watermarksMoved, 1);
  assert.equal(res.tablesFound, 1);
});

test('pdfToWord: Hybrid mode embeds behindDoc="1" background image and fixed <w:framePr> text including Gujarati/Hindi', async () => {
  const page = makePage(
    1,
    [
      makeRun('Certificate of Completion', 120, 110, { fontSize: 22, bold: true, colorHex: '0F9D8A' }),
      makeRun('નમસ્તે ગુજરાત', 120, 200, { fontSize: 14, colorHex: '1B2A2A' }),
      makeRun('नमस्ते हिंदी', 120, 240, { fontSize: 14, colorHex: '1B2A2A' }),
    ],
    {
      hasBackgroundFillOrShapes: true,
      imageCount: 1,
      backgroundBytes: TINY_PNG,
      backgroundMime: 'image/png',
    },
  );

  const res = await buildDocxFromExtractedPages([page], {
    requestedMode: 'hybrid',
    preserveHeadings: true,
    keepImagesSeparate: false,
    keepScanImage: true,
  });

  const inspected = await inspectDocxArchive(res.docxBytes);
  assert.equal(inspected.hasBehindDocImage, true, 'Expected behindDoc="1" background picture in document.xml');
  assert.equal(inspected.hasFrameOrTextBox, true, 'Expected <w:framePr> positioned text frames');
  assert.ok(inspected.mediaCount >= 1, 'Expected background image stored in word/media/');
  assert.ok(inspected.textContent.includes('Certificate of Completion'));
  assert.ok(inspected.textContent.includes('નમસ્તે ગુજરાત'));
  assert.ok(inspected.textContent.includes('नमस्ते हिंदी'));
  assert.ok(inspected.documentXml.includes('Noto Sans Gujarati'));
  assert.ok(inspected.documentXml.includes('Noto Sans Devanagari'));
  assert.equal(res.pageRows[0].modeUsed, 'hybrid');
  assert.ok(res.outputWordsTotal >= res.sourceWordsTotal);
});

test('pdfToWord: per-page override mixes hybrid and editable across multi-page PDF', async () => {
  const p1 = makePage(1, [makeRun('Cover Design Page', 80, 120, { fontSize: 20, bold: true })], {
    hasBackgroundFillOrShapes: true,
    backgroundBytes: TINY_PNG,
    backgroundMime: 'image/png',
  });
  const p2 = makePage(2, [makeRun('Body paragraph with flowing editable text.', 48, 80)]);

  const res = await buildDocxFromExtractedPages([p1, p2], {
    requestedMode: 'auto',
    perPageModes: { 1: 'hybrid', 2: 'editable' },
    preserveHeadings: true,
    keepImagesSeparate: false,
    keepScanImage: true,
  });

  assert.equal(res.pageRows[0].modeUsed, 'hybrid');
  assert.equal(res.pageRows[1].modeUsed, 'editable');
  const inspected = await inspectDocxArchive(res.docxBytes);
  assert.equal(inspected.hasBehindDocImage, true);
  assert.ok(inspected.textContent.includes('Cover Design Page'));
  assert.ok(inspected.textContent.includes('Body paragraph'));
});
