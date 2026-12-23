import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BorderStyle,
  Document,
  Header,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
} from 'docx';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import * as XLSX from 'xlsx';
import {
  buildExcelStyledModel,
  buildOfficePdfNodeFallback,
  inspectXlsxSheets,
} from '../src/engine/browser/officeToPdfEngine';
import {
  containsComplexIndicScript,
  inspectDocxArchive,
  mapOfficeFontToBundled,
} from '../src/utils/docConversionHelpers';
import { computeImageSimilarity } from '../src/utils/visualDiff';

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

test('officeToPdf: maps Office fonts to locally bundled TTF files including Gujarati and Hindi', () => {
  const guj = mapOfficeFontToBundled('Calibri', false, 'ગુજરાતી લખાણ');
  assert.equal(guj.file, '/fonts/NotoSansGujarati-Regular.ttf');
  assert.equal(containsComplexIndicScript('ગુજરાતી'), true);

  const hi = mapOfficeFontToBundled('Arial', true, 'हिंदी शीर्षक');
  assert.equal(hi.file, '/fonts/NotoSansDevanagari-Bold.ttf');
  assert.equal(containsComplexIndicScript('हिंदी'), true);

  const serif = mapOfficeFontToBundled('Times New Roman', false, 'Hello');
  assert.equal(serif.file, '/fonts/LiberationSerif-Regular.ttf');

  const mono = mapOfficeFontToBundled('Courier New', true, 'code()');
  assert.equal(mono.file, '/fonts/LiberationMono-Bold.ttf');
});

test('officeToPdf: handles rich sample .docx (header logo, shaded table, Gujarati text, watermark text) and flags Indic fallback', async () => {
  const doc = new Document({
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: 'DRAFT WATERMARK', italics: true }),
                  new ImageRun({
                    data: TINY_PNG,
                    type: 'png',
                    transformation: { width: 24, height: 24 },
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({ children: [new TextRun({ text: 'Project Proposal', bold: true, size: 32 })] }),
          new Paragraph({ children: [new TextRun('ગુજરાતી પરીક્ષણ વાક્ય')] }),
          new Table({
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { fill: 'E8F5F3' },
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 4, color: '0F9D8A' },
                      bottom: { style: BorderStyle.SINGLE, size: 4, color: '0F9D8A' },
                      left: { style: BorderStyle.SINGLE, size: 4, color: '0F9D8A' },
                      right: { style: BorderStyle.SINGLE, size: 4, color: '0F9D8A' },
                    },
                    children: [new Paragraph('Task')],
                  }),
                  new TableCell({
                    children: [new Paragraph('Status')],
                  }),
                ],
              }),
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph('Design')] }),
                  new TableCell({ children: [new Paragraph('Done')] }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const buf = await Packer.toBuffer(doc);
  const docxBytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  const inspected = await inspectDocxArchive(docxBytes);
  assert.equal(inspected.hasTable, true);
  assert.ok(inspected.mediaCount >= 1);
  assert.ok(inspected.textContent.includes('Project Proposal'));
  assert.ok(inspected.textContent.includes('ગુજરાતી'));

  const res = await buildOfficePdfNodeFallback(
    {
      name: 'sample_proposal.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes: docxBytes,
    },
    { pageSize: 'a4', mode: 'selectable' },
  );

  const outPdf = await PDFDocument.load(res.files[0].bytes);
  assert.equal(outPdf.getPageCount(), 1);
  assert.equal(res.fidelityReport?.tablesFound, 1);
  assert.ok((res.fidelityReport?.imagesFound ?? 0) >= 1);
  assert.deepEqual(res.fidelityReport?.fallbackPages, [1]);
});

test('officeToPdf: builds styled Excel workbook model with merges, wide columns, sheet picker, and embedded xl/media image', async () => {
  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet([
    ['Quarterly Sales Report', '', '', '', '', '', '', ''],
    ['Region', 'Q1', 'Q2', 'Q3', 'Q4', 'Bonus', 'Tax', 'Net'],
    ['West', 100, 120, 140, 160, 20, 30, 510],
  ]);
  ws1['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 7 } }];
  ws1['!cols'] = [
    { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, ws1, 'Sales');

  const ws2 = XLSX.utils.aoa_to_sheet([
    ['Notes', 'Owner'],
    ['Check totals', 'Team'],
  ]);
  XLSX.utils.book_append_sheet(wb, ws2, 'Notes');

  const rawXlsx = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);

  // Inject an embedded image into xl/media/logo.png to verify media extraction
  const zip = await JSZip.loadAsync(rawXlsx);
  zip.file('xl/media/logo.png', TINY_PNG);
  const xlsxBytes = await zip.generateAsync({ type: 'uint8array' });

  const sheetNames = inspectXlsxSheets(xlsxBytes);
  assert.deepEqual(sheetNames, ['Sales', 'Notes']);

  const model = await buildExcelStyledModel(xlsxBytes, ['Sales']);
  assert.equal(model.sheets.length, 1);
  assert.equal(model.sheets[0].hasMerges, true);
  assert.equal(model.sheets[0].rows[0][0].colSpan, 8);
  assert.equal(model.sheets[0].rows[0][1].skip, true);
  assert.equal(model.totalMediaCount, 1);

  const resAll = await buildOfficePdfNodeFallback(
    {
      name: 'wide_report.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      bytes: xlsxBytes,
    },
    { pageSize: 'a4', mode: 'selectable', fitToPageWidth: true },
  );
  const outPdf = await PDFDocument.load(resAll.files[0].bytes);
  assert.equal(outPdf.getPageCount(), 2, 'Expected one PDF section per Excel sheet');
  assert.equal(resAll.fidelityReport?.imagesPlaced, 1);
});

test('visualDiff: SSIM + RMSE scorer returns 100% for identical buffers and warns < 90% on distinct buffers', () => {
  const w = 16;
  const h = 16;
  const a = new Uint8Array(w * h * 4);
  const b = new Uint8Array(w * h * 4);
  const c = new Uint8Array(w * h * 4);

  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    a[p] = 15; a[p + 1] = 157; a[p + 2] = 138; a[p + 3] = 255;
    b[p] = 15; b[p + 1] = 157; b[p + 2] = 138; b[p + 3] = 255;
    c[p] = 240; c[p + 1] = 40; c[p + 2] = 40; c[p + 3] = 255;
  }

  const same = computeImageSimilarity(a, b, w, h);
  assert.equal(same.similarityPct, 100);
  assert.equal(same.warnBelow90, false);

  const diff = computeImageSimilarity(a, c, w, h);
  assert.ok(diff.similarityPct < 90);
  assert.equal(diff.warnBelow90, true);
});
