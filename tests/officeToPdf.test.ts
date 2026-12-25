import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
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
import { TOOL_FILE_LIMITS } from '../src/config/fileLimits';
import { DEFAULT_MULTI_FILE_RULES } from '../src/config/ringTools';
import { DEFAULT_RING_TOOLS_BY_GROUP } from '../src/config/ringSettings';
import { TOOL_ROUTES } from '../src/config/routes';
import { isStoreMsixBuild } from '../src/config/storeBuild';
import {
  buildExcelStyledModel,
  buildOfficePdfNodeFallback,
  inspectXlsxSheets,
} from '../src/engine/browser/officeToPdfEngine';
import { parsePptxArchive } from '../src/engine/browser/pptxToPdf';
import { TauriPdfEngine } from '../src/engine/native';
import { detectFileKind, getToolById, TOOLS_CATALOG } from '../src/engine/toolsCatalog';
import { ALLOWED_LANGUAGES } from '../src/i18n/translations';
import { UI_TEXT_EXTRAS } from '../src/i18n/uiTextExtras';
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

test('officeToPdf: builds styled Excel workbook model with merges, wide columns, sheet picker, Gujarati/Hindi text, and landscape orientation', async () => {
  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet([
    ['Quarterly Sales Report', '', '', '', '', '', '', '', '', '', '', ''],
    ['Region', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Bonus', 'Net'],
    ['અમદાવાદ / दिल्ली', 100, 120, 140, 160, 180, 200, 210, 220, 230, 20, 1580],
  ]);
  ws1['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 11 } }];
  ws1['!cols'] = Array.from({ length: 12 }, () => ({ wch: 15 }));
  XLSX.utils.book_append_sheet(wb, ws1, 'Sales');

  const ws2 = XLSX.utils.aoa_to_sheet([
    ['નોંધ', 'Owner'],
    ['हिंदी रिपोर्ट जांचें', 'Team'],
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
  assert.equal(model.sheets[0].totalCols, 12);
  assert.equal(model.sheets[0].rows[0][0].colSpan, 12);
  assert.equal(model.sheets[0].rows[0][1].skip, true);
  assert.ok(model.sheets[0].rows[2][0].text.includes('અમદાવાદ'));
  assert.ok(model.sheets[0].rows[2][0].text.includes('दिल्ली'));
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
  assert.deepEqual(resAll.fidelityReport?.fallbackPages, [1, 2]);
  // Wide sheet (12 cols) switches to landscape while narrow 2-col sheet stays portrait
  const page1Size = outPdf.getPage(0).getSize();
  const page2Size = outPdf.getPage(1).getSize();
  assert.ok(page1Size.width > page1Size.height, 'Wide table sheet should use landscape');
  assert.ok(page2Size.height > page2Size.width, 'Narrow Notes sheet should use portrait');
});

test('officeToPdf: converts multi-slide .pptx with images, tables, grouped shapes, Gujarati/Hindi text, and blocks external refs', async () => {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
</Types>`,
  );
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:sldIdLst>
    <p:sldId id="256" r:id="rId1"/>
    <p:sldId id="257" r:id="rId2"/>
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000" type="screen16x9"/>
</p:presentation>`,
  );
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
</Relationships>`,
  );
  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office Theme">
  <a:themeElements>
    <a:clrScheme name="DropPDF">
      <a:dk1><a:srgbClr val="1B2A2A"/></a:dk1>
      <a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:accent1><a:srgbClr val="0F9D8A"/></a:accent1>
    </a:clrScheme>
  </a:themeElements>
</a:theme>`,
  );
  zip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="F3F7F6"/></a:solidFill></p:bgPr></p:bg>
    <p:spTree>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:nvPr><p:ph type="ctrTitle"/></p:nvPr></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="600000" y="500000"/><a:ext cx="10900000" cy="1200000"/></a:xfrm></p:spPr>
        <p:txBody>
          <a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="3200" b="1"/><a:t>ગુજરાતી અને हिंदी પ્રેઝન્ટેશન</a:t></a:r></a:p>
        </p:txBody>
      </p:sp>
      <p:pic>
        <p:spPr><a:xfrm><a:off x="800000" y="2000000"/><a:ext cx="2400000" cy="1800000"/></a:xfrm></p:spPr>
        <p:blipFill><a:blip r:embed="rImgSafe"/></p:blipFill>
      </p:pic>
      <p:pic>
        <p:spPr><a:xfrm><a:off x="3600000" y="2000000"/><a:ext cx="2400000" cy="1800000"/></a:xfrm></p:spPr>
        <p:blipFill><a:blip r:link="rImgEvilExternal"/></p:blipFill>
      </p:pic>
      <p:pic>
        <p:spPr><a:xfrm><a:off x="6400000" y="2000000"/><a:ext cx="2400000" cy="1800000"/></a:xfrm></p:spPr>
        <p:blipFill><a:blip r:embed="rImgTraversal"/></p:blipFill>
      </p:pic>
    </p:spTree>
  </p:cSld>
</p:sld>`,
  );
  zip.file(
    'ppt/slides/_rels/slide1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rImgSafe" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>
  <Relationship Id="rImgEvilExternal" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="https://evil.example/leak.png" TargetMode="External"/>
  <Relationship Id="rImgTraversal" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../../../etc/passwd"/>
</Relationships>`,
  );
  zip.file(
    'ppt/slides/slide2.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:grpSp>
        <p:nvGrpSpPr><p:cNvPr id="9" name="Group 1"/></p:nvGrpSpPr>
        <p:grpSpPr><a:xfrm><a:off x="500000" y="400000"/><a:ext cx="5000000" cy="1000000"/><a:chOff x="0" y="0"/><a:chExt cx="5000000" cy="1000000"/></a:xfrm></p:grpSpPr>
        <p:sp>
          <p:spPr><a:xfrm><a:off x="100000" y="100000"/><a:ext cx="4800000" cy="800000"/></a:xfrm></p:spPr>
          <p:txBody><a:p><a:r><a:t>Summary Table &amp; Metrics</a:t></a:r></a:p></p:txBody>
        </p:sp>
      </p:grpSp>
      <p:graphicFrame>
        <p:xfrm><a:off x="600000" y="1800000"/><a:ext cx="10500000" cy="3000000"/></p:xfrm>
        <a:tbl>
          <a:tblGrid><a:gridCol w="5250000"/><a:gridCol w="5250000"/></a:tblGrid>
          <a:tr h="400000">
            <a:tc><a:txBody><a:p><a:r><a:t>Metric</a:t></a:r></a:p></a:txBody></a:tc>
            <a:tc><a:txBody><a:p><a:r><a:t>Result</a:t></a:r></a:p></a:txBody></a:tc>
          </a:tr>
          <a:tr h="400000">
            <a:tc><a:txBody><a:p><a:r><a:t>Offline Speed</a:t></a:r></a:p></a:txBody></a:tc>
            <a:tc><a:txBody><a:p><a:r><a:t>100% Local</a:t></a:r></a:p></a:txBody></a:tc>
          </a:tr>
        </a:tbl>
      </p:graphicFrame>
    </p:spTree>
  </p:cSld>
</p:sld>`,
  );
  zip.file('ppt/media/image1.png', TINY_PNG);

  const pptxBytes = await zip.generateAsync({ type: 'uint8array' });
  const parsed = await parsePptxArchive(pptxBytes);
  assert.equal(parsed.slides.length, 2);
  assert.equal(parsed.widthPx, 1280);
  assert.equal(parsed.heightPx, 720);
  assert.equal(parsed.totalImages, 1, 'External and path-traversal images must be excluded');
  assert.equal(parsed.totalTables, 1);
  assert.ok(parsed.slides[0].textContent.includes('ગુજરાતી'));
  assert.ok(parsed.slides[0].textContent.includes('हिंदी'));
  assert.ok(parsed.slides[1].textContent.includes('Summary Table & Metrics'));
  assert.ok(parsed.warnings.some((w) => w.includes('external')));

  const pdfRes = await buildOfficePdfNodeFallback(
    {
      name: 'deck_sample.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      bytes: pptxBytes,
    },
    { pageSize: 'a4', mode: 'selectable' },
  );
  const outPdf = await PDFDocument.load(pdfRes.files[0].bytes);
  assert.equal(outPdf.getPageCount(), 2);
  assert.equal(pdfRes.fidelityReport?.imagesPlaced, 1);
  assert.equal(pdfRes.fidelityReport?.tablesFound, 1);
  assert.deepEqual(pdfRes.fidelityReport?.fallbackPages, [1]);
  const s1Size = outPdf.getPage(0).getSize();
  assert.ok(s1Size.width > s1Size.height, '16:9 PPTX slide should produce landscape PDF page');
});

test('officeToPdf: rejects legacy binary .ppt with clear guidance and wires .pptx/.svg into catalog', async () => {
  await assert.rejects(
    () =>
      buildOfficePdfNodeFallback(
        { name: 'legacy_deck.ppt', mimeType: 'application/vnd.ms-powerpoint', bytes: new Uint8Array([1, 2, 3]) },
        { pageSize: 'a4' },
      ),
    /\.pptx/i,
  );

  assert.equal(detectFileKind('slides.pptx', ''), 'office');
  assert.equal(detectFileKind('icon.svg', ''), 'image');
  assert.ok(getToolById('officeToPdf').accepts.includes('.pptx'));
  assert.ok(getToolById('imagesToPdf').accepts.includes('.svg'));
  assert.ok(getToolById('imageUtilities').accepts.includes('.svg'));
  assert.ok(getToolById('removeBackground').accepts.includes('.svg'));
  assert.ok(getToolById('ocr').accepts.includes('.svg'));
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

test('powerpointToPdf and excelToPdf are wired into catalog, routes, limits, ring defaults, and all 6 UI languages', () => {
  for (const id of ['powerpointToPdf', 'excelToPdf'] as const) {
    assert.ok(TOOLS_CATALOG.some((t) => t.id === id), `Missing ${id} in TOOLS_CATALOG`);
    assert.ok(TOOL_ROUTES.some((r) => r.id === id), `Missing ${id} in TOOL_ROUTES`);
    assert.ok(TOOL_FILE_LIMITS[id], `Missing ${id} in TOOL_FILE_LIMITS`);
    assert.ok(DEFAULT_RING_TOOLS_BY_GROUP.office.includes(id), `Missing ${id} in DEFAULT_RING_TOOLS_BY_GROUP.office`);
    assert.ok(DEFAULT_MULTI_FILE_RULES.office.includes(id), `Missing ${id} in DEFAULT_MULTI_FILE_RULES.office`);
  }

  const ppt = getToolById('powerpointToPdf');
  assert.ok(ppt.accepts.includes('.pptx'));
  assert.ok(ppt.accepts.includes('.ppt'));
  const xls = getToolById('excelToPdf');
  assert.ok(xls.accepts.includes('.xlsx'));
  assert.ok(xls.accepts.includes('.xls'));
  assert.ok(xls.accepts.includes('.csv'));

  const extraKeys = [
    'For better layout results, use the DropPDF desktop app on a computer with Microsoft Office or LibreOffice installed.',
    'Download desktop app',
    'Converted with the basic engine. Install Microsoft Office or LibreOffice for better layout results.',
    'Engine: Microsoft Office',
    'Engine: LibreOffice',
    'Engine: Basic built-in engine',
    'Converted with the built-in engine. Complex layouts may look different from the original.',
  ] as const;

  for (const key of extraKeys) {
    const entry = UI_TEXT_EXTRAS[key];
    assert.ok(entry, `Missing UI_TEXT_EXTRAS key: ${key}`);
    for (const lang of ALLOWED_LANGUAGES.filter((l) => l !== 'en')) {
      assert.ok(entry[lang]?.trim(), `Missing ${lang} translation for "${key}"`);
      assert.notEqual(entry[lang], key, `${lang} translation for "${key}" matched English`);
    }
  }
});

test('buildOfficePdfNodeFallback converts .pptx and .xlsx cleanly in basic mode', async () => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['Item', 'Qty'],
    ['Paper', 10],
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
  const xlsxBytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);

  const xlsxResult = await buildOfficePdfNodeFallback(
    {
      name: 'inventory.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      bytes: xlsxBytes,
    },
    { pageSize: 'a4' },
  );
  const loadedXlsxPdf = await PDFDocument.load(xlsxResult.files[0].bytes);
  assert.ok(loadedXlsxPdf.getPageCount() >= 1);

  const pptxZip = new JSZip();
  pptxZip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>`,
  );
  pptxZip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
  );
  pptxZip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/></Relationships>`,
  );
  pptxZip.file(
    'ppt/slides/slide1.xml',
    `<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Hello Slide</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
  );
  const pptxBytes = await pptxZip.generateAsync({ type: 'uint8array' });
  const pptxResult = await buildOfficePdfNodeFallback(
    {
      name: 'deck.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      bytes: pptxBytes,
    },
    { pageSize: 'a4' },
  );
  const loadedPptxPdf = await PDFDocument.load(pptxResult.files[0].bytes);
  assert.equal(loadedPptxPdf.getPageCount(), 1);
});

test('TauriPdfEngine.officeToPdf handles microsoft-office, libreoffice, and fallback to basic engine', async () => {
  const samplePdf = await PDFDocument.create();
  samplePdf.addPage();
  const samplePdfBytes = Array.from(await samplePdf.save());

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Col'], ['Val']]), 'Sheet1');
  const xlsxBytes = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);

  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const prevWindow = g.window;

  try {
    let mockedResponse: Record<string, unknown> = {
      status: 'converted',
      engineUsed: 'microsoft-office',
      pdfBytes: samplePdfBytes,
      isStoreBuild: false,
    };

    g.window = {
      __TAURI__: {
        core: {
          invoke: async (cmd: string) => {
            assert.equal(cmd, 'platform_convert_office_to_pdf');
            return mockedResponse;
          },
        },
      },
    };

    const nativeEngine = new TauriPdfEngine();
    const msRes = await nativeEngine.officeToPdf(
      {
        name: 'report.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        bytes: xlsxBytes,
      },
      { pageSize: 'a4' },
    );
    assert.equal(msRes.conversionEngine, 'microsoft-office');
    assert.equal(msRes.usedBasicFallback, false);
    assert.equal((await PDFDocument.load(msRes.files[0].bytes)).getPageCount(), 1);

    mockedResponse = {
      status: 'converted',
      engineUsed: 'libreoffice',
      pdfBytes: samplePdfBytes,
      isStoreBuild: false,
    };
    const loRes = await nativeEngine.officeToPdf(
      {
        name: 'slides.pptx',
        mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        bytes: new Uint8Array([1, 2, 3]),
      },
      { pageSize: 'a4' },
    );
    assert.equal(loRes.conversionEngine, 'libreoffice');
    assert.equal(loRes.usedBasicFallback, false);

    mockedResponse = {
      status: 'unavailable',
      engineUsed: null,
      detail: 'msix-store-sandbox',
      pdfBytes: null,
      isStoreBuild: true,
    };
    const fallbackRes = await nativeEngine.officeToPdf(
      {
        name: 'report.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        bytes: xlsxBytes,
      },
      { pageSize: 'a4' },
    );
    assert.equal(fallbackRes.conversionEngine, 'basic');
    assert.equal(fallbackRes.usedBasicFallback, true);
    assert.ok((await PDFDocument.load(fallbackRes.files[0].bytes)).getPageCount() >= 1);
  } finally {
    g.window = prevWindow;
  }
});

test('Store MSIX guard disables download link and native converter disables external Office COM under store-msix', () => {
  const prevEnv = process.env.VITE_STORE_MSIX;
  try {
    process.env.VITE_STORE_MSIX = '1';
    assert.equal(isStoreMsixBuild(), true);
  } finally {
    if (prevEnv === undefined) delete process.env.VITE_STORE_MSIX;
    else process.env.VITE_STORE_MSIX = prevEnv;
  }

  const workspaceSrc = fs.readFileSync(path.resolve('src/components/ToolWorkspace.tsx'), 'utf8');
  const drawerSrc = fs.readFileSync(path.resolve('src/components/ResultsDrawer.tsx'), 'utf8');
  const ringOverlaySrc = fs.readFileSync(path.resolve('src/components/DesktopRingOverlay.tsx'), 'utf8');
  const officeEngineSrc = fs.readFileSync(path.resolve('src/engine/browser/officeToPdfEngine.ts'), 'utf8');
  const rustConverterSrc = fs.readFileSync(path.resolve('src-tauri/src/os/office_converter.rs'), 'utf8');

  const storeMsg = 'Converted with the built-in engine. Complex layouts may look different from the original.';
  assert.ok(workspaceSrc.includes('{!isStoreMsixBuild() && ('), 'ToolWorkspace must hide download link in Store build');
  assert.ok(workspaceSrc.includes('!isTauriRuntime() &&\n                !isStoreMsixBuild()'), 'ToolWorkspace processing banner must stay hidden in Store build');
  assert.ok(workspaceSrc.includes(storeMsg), 'ToolWorkspace must show Store-safe built-in engine message');
  assert.ok(drawerSrc.includes('{!isStoreMsixBuild() && ('), 'ResultsDrawer must hide download link in Store build');
  assert.ok(drawerSrc.includes(storeMsg), 'ResultsDrawer must show Store-safe built-in engine message');
  assert.ok(ringOverlaySrc.includes('isStoreMsixBuild()') && ringOverlaySrc.includes(storeMsg), 'DesktopRingOverlay must show Store-safe built-in engine message');
  assert.ok(officeEngineSrc.includes('if (!isStoreMsixBuild())'), 'officeToPdfEngine must suppress LibreOffice warning in Store builds');
  assert.ok(
    rustConverterSrc.includes('feature = "store-msix"') && rustConverterSrc.includes('msix-store-sandbox'),
    'Rust converter must safely stay on basic engine in store-msix builds',
  );
  assert.ok(
    rustConverterSrc.includes('AutomationSecurity = 3') && rustConverterSrc.includes('DisableMacrosExecution'),
    'Rust converter must disable macros and external links for Microsoft Office and LibreOffice',
  );
});
