import imageCompression from 'browser-image-compression';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { createWorker } from 'tesseract.js';
import * as XLSX from 'xlsx';
import type {
  CompressOptions,
  EngineContext,
  EngineFileInput,
  EngineResult,
  ExtractTextOptions,
  ImageCompressOptions,
  ImageConvertOptions,
  ImageResizeOptions,
  OfficeToPdfOptions,
  OcrOptions,
  OutputFile,
  PdfToExcelOptions,
  PdfToImagesOptions,
  PdfToWordOptions,
  RemoveBackgroundOptions,
} from '../types';
import {
  canvasToBytes,
  decodeImageToCanvas,
  extractPageTextItems,
  loadPdfJsDocument,
  renderPdfPageToCanvas,
  yieldToMainThread,
} from './pdfjsHelper';
import { finalizeCompressedPdf } from './compressGuard';
import { checkAborted, stripExtension } from './pdfLibOps';

export async function compressPdfOp(
  file: EngineFileInput,
  options: CompressOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  const preset =
    options.level === 'high'
      ? { scale: 0.95, quality: 0.48 }
      : options.level === 'medium'
        ? { scale: 1.2, quality: 0.65 }
        : { scale: 1.5, quality: 0.82 };

  ctx?.onProgress?.(5, 'Analyzing PDF pages...');
  const pdfDoc = await loadPdfJsDocument(file.bytes);
  const numPages = pdfDoc.numPages;

  try {
    const outPdf = await PDFDocument.create();

    for (let p = 1; p <= numPages; p++) {
      checkAborted(ctx?.signal);
      ctx?.onProgress?.(
        5 + Math.round((p / numPages) * 85),
        `Compressing page ${p} of ${numPages}...`,
      );
      const origPage = await pdfDoc.getPage(p);
      const baseVp = origPage.getViewport({ scale: 1 });
      origPage.cleanup();

      const canvas = await renderPdfPageToCanvas(pdfDoc, p, preset.scale);
      const jpgBytes = await canvasToBytes(canvas, 'image/jpeg', preset.quality);
      const jpgImg = await outPdf.embedJpg(jpgBytes);
      const newPage = outPdf.addPage([baseVp.width, baseVp.height]);
      newPage.drawImage(jpgImg, {
        x: 0,
        y: 0,
        width: baseVp.width,
        height: baseVp.height,
      });
      await yieldToMainThread();
    }

    checkAborted(ctx?.signal);
    ctx?.onProgress?.(94, 'Comparing compressed size...');
    const compressedBytes = new Uint8Array(await outPdf.save({ useObjectStreams: true }));
    ctx?.onProgress?.(100, 'Done');
    return finalizeCompressedPdf(file, numPages, compressedBytes);
  } finally {
    await pdfDoc.cleanup();
  }
}

export async function pdfToImagesOp(
  file: EngineFileInput,
  options: PdfToImagesOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(5, 'Opening PDF...');
  const pdfDoc = await loadPdfJsDocument(file.bytes);
  const total = pdfDoc.numPages;
  const targetPages =
    options.pages && options.pages.length > 0
      ? options.pages.filter((p) => p >= 1 && p <= total)
      : Array.from({ length: total }, (_, idx) => idx + 1);

  const scale = options.dpi / 72;
  const mime = options.format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = options.format === 'png' ? 'png' : 'jpg';
  const quality = options.quality ?? 0.9;
  const baseName = stripExtension(file.name);
  const outputs: OutputFile[] = [];

  try {
    for (let i = 0; i < targetPages.length; i++) {
      checkAborted(ctx?.signal);
      const pageNum = targetPages[i];
      ctx?.onProgress?.(
        5 + Math.round(((i + 1) / targetPages.length) * 80),
        `Rendering page ${pageNum} of ${total} (${options.dpi} DPI)...`,
      );
      const canvas = await renderPdfPageToCanvas(pdfDoc, pageNum, scale);
      const bytes = await canvasToBytes(canvas, mime, quality);
      outputs.push({
        name: `${baseName}_page_${String(pageNum).padStart(3, '0')}.${ext}`,
        mimeType: mime,
        bytes,
      });
      await yieldToMainThread();
    }
  } finally {
    await pdfDoc.cleanup();
  }

  checkAborted(ctx?.signal);
  if (outputs.length > 1 && options.bundleAsZip !== false) {
    ctx?.onProgress?.(92, 'Packing images into ZIP...');
    const zip = new JSZip();
    for (const img of outputs) zip.file(img.name, img.bytes);
    const zipBytes = await zip.generateAsync({ type: 'uint8array' });
    ctx?.onProgress?.(100, 'Done');
    return {
      files: [
        {
          name: `${baseName}_images_${options.dpi}dpi.zip`,
          mimeType: 'application/zip',
          bytes: zipBytes,
        },
      ],
      summary: `Exported ${outputs.length} ${ext.toUpperCase()} page image(s) in a ZIP archive.`,
      stats: {
        originalBytes: file.bytes.byteLength,
        outputBytes: zipBytes.byteLength,
        pageCount: outputs.length,
      },
    };
  }

  ctx?.onProgress?.(100, 'Done');
  return {
    files: outputs,
    summary: `Exported ${outputs.length} ${ext.toUpperCase()} image(s).`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outputs.reduce((a, b) => a + b.bytes.byteLength, 0),
      pageCount: outputs.length,
    },
  };
}

export async function extractTextOp(
  file: EngineFileInput,
  options: ExtractTextOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(10, 'Opening PDF for text extraction...');
  const pdfDoc = await loadPdfJsDocument(file.bytes);
  const numPages = pdfDoc.numPages;
  const sections: string[] = [];

  try {
    for (let p = 1; p <= numPages; p++) {
      checkAborted(ctx?.signal);
      ctx?.onProgress?.(
        10 + Math.round((p / numPages) * 85),
        `Extracting text from page ${p}/${numPages}...`,
      );
      const { items } = await extractPageTextItems(pdfDoc, p);
      // Group items into lines by y coordinate
      const sorted = items.slice().sort((a, b) => a.y - b.y || a.x - b.x);
      const lines: string[] = [];
      let currentLine: typeof sorted = [];
      let currentY = -Infinity;

      for (const item of sorted) {
        if (currentLine.length === 0 || Math.abs(item.y - currentY) <= Math.max(4, item.fontSize * 0.45)) {
          currentLine.push(item);
          if (currentY === -Infinity) currentY = item.y;
        } else {
          currentLine.sort((a, b) => a.x - b.x);
          lines.push(currentLine.map((t) => t.str).join(' ').replace(/\s+/g, ' ').trim());
          currentLine = [item];
          currentY = item.y;
        }
      }
      if (currentLine.length > 0) {
        currentLine.sort((a, b) => a.x - b.x);
        lines.push(currentLine.map((t) => t.str).join(' ').replace(/\s+/g, ' ').trim());
      }

      const pageText = lines.filter(Boolean).join('\n');
      sections.push(
        options.includePageHeaders ? `--- Page ${p} ---\n${pageText}` : pageText,
      );
      await yieldToMainThread();
    }
  } finally {
    await pdfDoc.cleanup();
  }

  const fullText = sections.join('\n\n').trim() || '(No selectable text found. Try running OCR on scanned PDFs.)';
  const bytes = new TextEncoder().encode(fullText);
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_text.txt`,
        mimeType: 'text/plain;charset=utf-8',
        bytes,
      },
    ],
    summary: `Extracted text from ${numPages} page(s).`,
    textPreview: fullText.slice(0, 6000),
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: bytes.byteLength,
      pageCount: numPages,
    },
  };
}

export async function ocrOp(
  file: EngineFileInput,
  options: OcrOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  const isPdf =
    file.mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  ctx?.onProgress?.(4, `Initializing bundled Tesseract OCR (${options.language})...`);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const worker = await createWorker(options.language, 1, {
    workerPath: `${origin}/tesseract/worker.min.js`,
    corePath: `${origin}/tesseract/core`,
    langPath: `${origin}/tesseract/lang`,
    workerBlobURL: false,
    logger: (info) => {
      if (info.status === 'loading language traineddata' && typeof info.progress === 'number') {
        ctx?.onProgress?.(Math.round(5 + info.progress * 15), 'Loading bundled offline OCR pack...');
      }
    },
  });

  const textPages: string[] = [];
  const mergedPdf = options.outputSearchablePdf ? await PDFDocument.create() : null;

  try {
    if (isPdf) {
      const pdfDoc = await loadPdfJsDocument(file.bytes);
      const total = pdfDoc.numPages;
      try {
        for (let p = 1; p <= total; p++) {
          checkAborted(ctx?.signal);
          ctx?.onProgress?.(
            20 + Math.round(((p - 1) / total) * 72),
            `Running OCR on page ${p} of ${total}...`,
          );
          const canvas = await renderPdfPageToCanvas(pdfDoc, p, 2);
          const res = await worker.recognize(
            canvas,
            { pdfTitle: `${file.name} - Page ${p}` },
            { text: true, pdf: Boolean(mergedPdf) },
          );
          textPages.push(`--- Page ${p} ---\n${res.data.text.trim()}`);

          if (mergedPdf) {
            if (res.data.pdf && res.data.pdf.length > 0) {
              const pageDoc = await PDFDocument.load(new Uint8Array(res.data.pdf));
              const [copied] = await mergedPdf.copyPages(pageDoc, [0]);
              mergedPdf.addPage(copied);
            } else {
              const png = await canvasToBytes(canvas, 'image/jpeg', 0.9);
              const img = await mergedPdf.embedJpg(png);
              const page = mergedPdf.addPage([canvas.width, canvas.height]);
              page.drawImage(img, { x: 0, y: 0, width: canvas.width, height: canvas.height });
              const safeAscii = res.data.text.replace(/[^\x20-\x7E\n]/g, ' ');
              const font = await mergedPdf.embedFont(StandardFonts.Helvetica);
              page.drawText(safeAscii.slice(0, 4000), {
                x: 12,
                y: canvas.height - 24,
                size: 8,
                font,
                color: rgb(0, 0, 0),
                opacity: 0,
              });
            }
          }
          await yieldToMainThread();
        }
      } finally {
        await pdfDoc.cleanup();
      }
    } else {
      checkAborted(ctx?.signal);
      ctx?.onProgress?.(35, 'Running OCR on image...');
      const canvas = await decodeImageToCanvas(file.bytes, file.mimeType, file.name);
      const res = await worker.recognize(
        canvas,
        { pdfTitle: file.name },
        { text: true, pdf: Boolean(mergedPdf) },
      );
      textPages.push(res.data.text.trim());
      if (mergedPdf) {
        if (res.data.pdf && res.data.pdf.length > 0) {
          const pageDoc = await PDFDocument.load(new Uint8Array(res.data.pdf));
          const [copied] = await mergedPdf.copyPages(pageDoc, [0]);
          mergedPdf.addPage(copied);
        } else {
          const jpg = await canvasToBytes(canvas, 'image/jpeg', 0.92);
          const img = await mergedPdf.embedJpg(jpg);
          const page = mergedPdf.addPage([canvas.width, canvas.height]);
          page.drawImage(img, { x: 0, y: 0, width: canvas.width, height: canvas.height });
        }
      }
    }
  } finally {
    await worker.terminate();
  }

  checkAborted(ctx?.signal);
  const outputs: OutputFile[] = [];
  const baseName = stripExtension(file.name);
  const fullText = textPages.join('\n\n').trim();

  if (mergedPdf && mergedPdf.getPageCount() > 0) {
    ctx?.onProgress?.(94, 'Saving searchable PDF...');
    const pdfBytes = new Uint8Array(await mergedPdf.save());
    outputs.push({
      name: `${baseName}_ocr.pdf`,
      mimeType: 'application/pdf',
      bytes: pdfBytes,
    });
  }
  if (options.outputTextFile || outputs.length === 0) {
    outputs.push({
      name: `${baseName}_ocr.txt`,
      mimeType: 'text/plain;charset=utf-8',
      bytes: new TextEncoder().encode(fullText),
    });
  }

  ctx?.onProgress?.(100, 'Done');
  return {
    files: outputs,
    summary: `Completed OCR (${options.language}) across ${textPages.length} page(s).`,
    textPreview: fullText.slice(0, 6000),
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outputs.reduce((acc, f) => acc + f.bytes.byteLength, 0),
      pageCount: textPages.length,
    },
  };
}

export async function pdfToWordOp(
  file: EngineFileInput,
  options: PdfToWordOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(10, 'Analyzing PDF layout for Word export...');
  const pdfDoc = await loadPdfJsDocument(file.bytes);
  const numPages = pdfDoc.numPages;
  const paragraphs: Paragraph[] = [];

  try {
    for (let p = 1; p <= numPages; p++) {
      checkAborted(ctx?.signal);
      ctx?.onProgress?.(
        10 + Math.round((p / numPages) * 75),
        `Converting page ${p} of ${numPages}...`,
      );
      const { items } = await extractPageTextItems(pdfDoc, p);
      if (items.length === 0) continue;

      const fontSizes = items.map((i) => i.fontSize).sort((a, b) => a - b);
      const medianSize = fontSizes[Math.floor(fontSizes.length / 2)] || 11;

      // Group into horizontal lines
      const sorted = items.slice().sort((a, b) => a.y - b.y || a.x - b.x);
      interface LineGroup {
        y: number;
        maxFont: number;
        text: string;
      }
      const lines: LineGroup[] = [];
      let curItems: typeof sorted = [];
      let curY = -Infinity;

      const flushLine = () => {
        if (!curItems.length) return;
        curItems.sort((a, b) => a.x - b.x);
        const text = curItems.map((t) => t.str).join(' ').replace(/\s+/g, ' ').trim();
        const maxFont = Math.max(...curItems.map((t) => t.fontSize));
        if (text) lines.push({ y: curY, maxFont, text });
      };

      for (const item of sorted) {
        if (curItems.length === 0 || Math.abs(item.y - curY) <= Math.max(4, item.fontSize * 0.45)) {
          curItems.push(item);
          if (curY === -Infinity) curY = item.y;
        } else {
          flushLine();
          curItems = [item];
          curY = item.y;
        }
      }
      flushLine();

      // Merge adjacent lines into paragraphs when line spacing is compact
      let buffer: string[] = [];
      let prevY = lines[0]?.y ?? 0;
      for (const line of lines) {
        const isHeading = options.preserveHeadings && line.maxFont > medianSize * 1.28;
        const gap = line.y - prevY;
        if (isHeading || gap > medianSize * 1.9) {
          if (buffer.length) {
            paragraphs.push(new Paragraph({ children: [new TextRun(buffer.join(' '))] }));
            buffer = [];
          }
          if (isHeading) {
            paragraphs.push(
              new Paragraph({
                heading: line.maxFont > medianSize * 1.6 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
                children: [new TextRun({ text: line.text, bold: true })],
              }),
            );
          } else {
            buffer.push(line.text);
          }
        } else {
          buffer.push(line.text);
        }
        prevY = line.y;
      }
      if (buffer.length) {
        paragraphs.push(new Paragraph({ children: [new TextRun(buffer.join(' '))] }));
      }
      await yieldToMainThread();
    }
  } finally {
    await pdfDoc.cleanup();
  }

  if (paragraphs.length === 0) {
    paragraphs.push(
      new Paragraph({
        children: [
          new TextRun('No selectable text was found in this PDF. Run OCR first for scanned documents.'),
        ],
      }),
    );
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(90, 'Building .docx archive...');
  const doc = new Document({
    sections: [{ properties: {}, children: paragraphs }],
  });
  const blob = await Packer.toBlob(doc);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}.docx`,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        bytes,
      },
    ],
    summary: `Converted ${numPages} PDF page(s) into Word document (${paragraphs.length} blocks).`,
    warnings: [
      'Browser PDF-to-Word uses text-position heuristics (best-effort for layout/columns). Complex multi-column designs may need light formatting adjustments.',
    ],
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: bytes.byteLength,
      pageCount: numPages,
    },
  };
}

export async function pdfToExcelOp(
  file: EngineFileInput,
  options: PdfToExcelOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(10, 'Detecting rows and columns in PDF...');
  const pdfDoc = await loadPdfJsDocument(file.bytes);
  const numPages = pdfDoc.numPages;
  const wb = XLSX.utils.book_new();
  const combinedRows: string[][] = [];

  try {
    for (let p = 1; p <= numPages; p++) {
      checkAborted(ctx?.signal);
      ctx?.onProgress?.(
        10 + Math.round((p / numPages) * 78),
        `Extracting table grid from page ${p}/${numPages}...`,
      );
      const { items } = await extractPageTextItems(pdfDoc, p);
      if (items.length === 0) continue;

      // Cluster rows by y coordinate
      const sorted = items.slice().sort((a, b) => a.y - b.y || a.x - b.x);
      const rows: (typeof items)[] = [];
      for (const item of sorted) {
        const lastRow = rows[rows.length - 1];
        if (!lastRow || Math.abs(item.y - lastRow[0].y) > Math.max(4, item.fontSize * 0.45)) {
          rows.push([item]);
        } else {
          lastRow.push(item);
        }
      }

      // Discover column x-anchors using clustering across page
      const allXs = items.map((i) => Math.round(i.x)).sort((a, b) => a - b);
      const colAnchors: number[] = [];
      for (const x of allXs) {
        if (colAnchors.length === 0 || x - colAnchors[colAnchors.length - 1] > 28) {
          colAnchors.push(x);
        }
      }

      const sheetRows: string[][] = rows.map((row) => {
        row.sort((a, b) => a.x - b.x);
        const cells = new Array<string>(Math.max(1, colAnchors.length)).fill('');
        for (const item of row) {
          let bestCol = 0;
          let bestDist = Infinity;
          for (let c = 0; c < colAnchors.length; c++) {
            const dist = Math.abs(item.x - colAnchors[c]);
            if (dist < bestDist) {
              bestDist = dist;
              bestCol = c;
            }
          }
          cells[bestCol] = cells[bestCol] ? `${cells[bestCol]} ${item.str}` : item.str;
        }
        return cells.map((c) => c.trim());
      });

      if (options.separateSheetsPerPage) {
        const ws = XLSX.utils.aoa_to_sheet(sheetRows);
        XLSX.utils.book_append_sheet(wb, ws, `Page_${p}`.slice(0, 31));
      } else {
        if (combinedRows.length > 0) combinedRows.push([]);
        combinedRows.push(...sheetRows);
      }
      await yieldToMainThread();
    }
  } finally {
    await pdfDoc.cleanup();
  }

  if (!options.separateSheetsPerPage) {
    const ws = XLSX.utils.aoa_to_sheet(
      combinedRows.length ? combinedRows : [['No tabular text found in PDF']],
    );
    XLSX.utils.book_append_sheet(wb, ws, 'Extracted_Tables');
  } else if (wb.SheetNames.length === 0) {
    const ws = XLSX.utils.aoa_to_sheet([['No tabular text found in PDF']]);
    XLSX.utils.book_append_sheet(wb, ws, 'Empty');
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(92, 'Writing .xlsx workbook...');
  const xlsxOut = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const bytes = new Uint8Array(xlsxOut);
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}.xlsx`,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        bytes,
      },
    ],
    summary: `Extracted tables from ${numPages} page(s) into Excel workbook.`,
    warnings: [
      'Table columns are inferred from X/Y text positions. Scanned PDFs require OCR first.',
    ],
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: bytes.byteLength,
      pageCount: numPages,
    },
  };
}

export async function officeToPdfOp(
  file: EngineFileInput,
  options: OfficeToPdfOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  const lower = file.name.toLowerCase();
  const format = options.pageSize === 'letter' ? 'letter' : 'a4';
  const doc = new jsPDF({ unit: 'pt', format });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageW - margin * 2;
  const baseFontSize = options.fontSizePt || 11;
  let cursorY = margin;

  const ensureSpace = (lineHeight: number) => {
    if (cursorY + lineHeight > pageH - margin) {
      doc.addPage();
      cursorY = margin;
    }
  };

  if (lower.endsWith('.docx')) {
    ctx?.onProgress?.(20, 'Parsing Word (.docx) document...');
    const ab = file.bytes.buffer.slice(file.bytes.byteOffset, file.bytes.byteOffset + file.bytes.byteLength) as ArrayBuffer;
    const htmlRes = await mammoth.convertToHtml({ arrayBuffer: ab });
    const parsed = new DOMParser().parseFromString(htmlRes.value, 'text/html');
    const blocks = Array.from(parsed.body.children);

    if (blocks.length === 0) {
      const rawRes = await mammoth.extractRawText({ arrayBuffer: ab });
      blocks.push(...rawRes.value.split('\n').map((t) => {
        const p = parsed.createElement('p');
        p.textContent = t;
        return p;
      }));
    }

    for (let i = 0; i < blocks.length; i++) {
      checkAborted(ctx?.signal);
      const el = blocks[i];
      const tag = el.tagName.toLowerCase();
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;

      if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
        const size = tag === 'h1' ? 18 : tag === 'h2' ? 15 : 13;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(size);
        cursorY += 6;
        const lines = doc.splitTextToSize(text, maxWidth) as string[];
        for (const line of lines) {
          ensureSpace(size * 1.35);
          doc.text(line, margin, cursorY);
          cursorY += size * 1.35;
        }
        cursorY += 4;
      } else if (tag === 'ul' || tag === 'ol') {
        const items = Array.from(el.querySelectorAll('li'));
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(baseFontSize);
        items.forEach((li, idx) => {
          const prefix = tag === 'ol' ? `${idx + 1}. ` : '• ';
          const lines = doc.splitTextToSize(prefix + (li.textContent || '').trim(), maxWidth - 14) as string[];
          for (const line of lines) {
            ensureSpace(baseFontSize * 1.4);
            doc.text(line, margin + 12, cursorY);
            cursorY += baseFontSize * 1.4;
          }
        });
        cursorY += 4;
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(baseFontSize);
        const lines = doc.splitTextToSize(text, maxWidth) as string[];
        for (const line of lines) {
          ensureSpace(baseFontSize * 1.42);
          doc.text(line, margin, cursorY);
          cursorY += baseFontSize * 1.42;
        }
        cursorY += 5;
      }
      if (i % 10 === 0) {
        ctx?.onProgress?.(25 + Math.round((i / blocks.length) * 65), 'Laying out PDF pages...');
      }
    }
  } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    ctx?.onProgress?.(25, 'Reading spreadsheet sheets...');
    const wb = XLSX.read(file.bytes, { type: 'array' });
    wb.SheetNames.forEach((sheetName, sIdx) => {
      checkAborted(ctx?.signal);
      if (sIdx > 0) {
        doc.addPage();
        cursorY = margin;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text(`Sheet: ${sheetName}`, margin, cursorY);
      cursorY += 22;

      const sheet = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false });
      const colCount = Math.max(1, Math.min(8, Math.max(...rows.map((r) => r.length), 1)));
      const colW = maxWidth / colCount;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);

      for (const row of rows) {
        checkAborted(ctx?.signal);
        ensureSpace(18);
        for (let c = 0; c < colCount; c++) {
          const val = String(row[c] ?? '').slice(0, 32);
          doc.text(val, margin + c * colW, cursorY, { maxWidth: colW - 6 });
        }
        doc.setDrawColor(220, 226, 225);
        doc.line(margin, cursorY + 4, pageW - margin, cursorY + 4);
        cursorY += 16;
      }
    });
  } else {
    // Plain text / markdown
    ctx?.onProgress?.(30, 'Formatting text into PDF...');
    const text = new TextDecoder().decode(file.bytes);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(baseFontSize);
    for (const para of text.split(/\r?\n/)) {
      const lines = doc.splitTextToSize(para || ' ', maxWidth) as string[];
      for (const line of lines) {
        ensureSpace(baseFontSize * 1.42);
        doc.text(line, margin, cursorY);
        cursorY += baseFontSize * 1.42;
      }
    }
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(94, 'Writing PDF bytes...');
  const outBytes = new Uint8Array(doc.output('arraybuffer'));
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}.pdf`,
        mimeType: 'application/pdf',
        bytes: outBytes,
      },
    ],
    summary: `Converted ${file.name} to PDF (${doc.getNumberOfPages()} page(s)).`,
    warnings: [
      'Browser Office-to-PDF uses client-side text and table layout (best-effort). Native desktop LibreOffice headless preserves complex Office themes and formulas.',
    ],
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: doc.getNumberOfPages(),
    },
  };
}

export async function imageResizeOp(
  file: EngineFileInput,
  options: ImageResizeOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(20, 'Decoding image...');
  const srcCanvas = await decodeImageToCanvas(file.bytes, file.mimeType, file.name);
  const origW = srcCanvas.width;
  const origH = srcCanvas.height;

  let targetW = options.width || origW;
  let targetH = options.height || origH;

  if (options.maintainAspectRatio) {
    if (options.width && !options.height) {
      targetH = Math.max(1, Math.round((origH / origW) * options.width));
    } else if (options.height && !options.width) {
      targetW = Math.max(1, Math.round((origW / origH) * options.height));
    } else if (options.width && options.height) {
      const ratio = Math.min(options.width / origW, options.height / origH);
      targetW = Math.max(1, Math.round(origW * ratio));
      targetH = Math.max(1, Math.round(origH * ratio));
    }
  }

  ctx?.onProgress?.(60, `Resizing to ${targetW}×${targetH}...`);
  const dest = document.createElement('canvas');
  dest.width = targetW;
  dest.height = targetH;
  const dCtx = dest.getContext('2d');
  if (!dCtx) throw new Error('Failed to create image resize canvas.');
  dCtx.imageSmoothingEnabled = true;
  dCtx.imageSmoothingQuality = 'high';
  dCtx.drawImage(srcCanvas, 0, 0, targetW, targetH);

  const isJpg = file.mimeType.includes('jpeg') || file.name.toLowerCase().endsWith('.jpg') || file.name.toLowerCase().endsWith('.jpeg');
  const outMime = isJpg ? 'image/jpeg' : 'image/png';
  const ext = isJpg ? 'jpg' : 'png';
  const outBytes = await canvasToBytes(dest, outMime, 0.92);
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_${targetW}x${targetH}.${ext}`,
        mimeType: outMime,
        bytes: outBytes,
      },
    ],
    summary: `Resized image from ${origW}×${origH} to ${targetW}×${targetH}${options.stripExif ? ' (EXIF stripped)' : ''}.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      width: targetW,
      height: targetH,
      exifStripped: true,
    },
  };
}

export async function imageCompressOp(
  file: EngineFileInput,
  options: ImageCompressOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(15, 'Compressing image locally...');
  const inputFile = new File([new Uint8Array(file.bytes)], file.name, {
    type: file.mimeType || 'image/jpeg',
  });

  const compressedBlob = await imageCompression(inputFile, {
    maxSizeMB: Math.max(0.05, options.maxSizeMB),
    initialQuality: options.quality,
    maxWidthOrHeight: options.maxWidthOrHeight,
    useWebWorker: true,
    preserveExif: !options.stripExif,
    onProgress: (p) => {
      ctx?.onProgress?.(Math.min(95, Math.max(15, p)), 'Compressing image...');
    },
  });

  checkAborted(ctx?.signal);
  const outBytes = new Uint8Array(await compressedBlob.arrayBuffer());
  if (outBytes.byteLength >= file.bytes.byteLength && !options.stripExif) {
    ctx?.onProgress?.(100, 'Done');
    return {
      files: [{ name: file.name, mimeType: file.mimeType, bytes: new Uint8Array(file.bytes) }],
      summary: 'Image is already smaller than target compression; kept original.',
      stats: {
        originalBytes: file.bytes.byteLength,
        outputBytes: file.bytes.byteLength,
        keptOriginal: true,
      },
    };
  }

  const ext = file.name.split('.').pop() || 'jpg';
  ctx?.onProgress?.(100, 'Done');
  return {
    files: [
      {
        name: `${stripExtension(file.name)}_compressed.${ext}`,
        mimeType: compressedBlob.type || file.mimeType,
        bytes: outBytes,
      },
    ],
    summary: `Compressed ${file.name}${options.stripExif ? ' and stripped EXIF/GPS metadata' : ''}.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      exifStripped: options.stripExif,
    },
  };
}

export async function imageConvertOp(
  file: EngineFileInput,
  options: ImageConvertOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  if (options.targetFormat === 'heic') {
    throw new Error(
      'Encoding HEIC in the browser is not supported by standard web codecs. Choose PNG, JPG, or WebP (or use the desktop app).',
    );
  }

  ctx?.onProgress?.(20, 'Decoding image...');
  const canvas = await decodeImageToCanvas(file.bytes, file.mimeType, file.name);
  const mimeMap = {
    png: 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp',
  } as const;
  const targetMime = mimeMap[options.targetFormat];

  // If converting transparent image to JPG, composite onto clean white background
  if (options.targetFormat === 'jpg') {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = canvas.width;
    bgCanvas.height = canvas.height;
    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      bgCtx.fillStyle = '#FFFFFF';
      bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
      bgCtx.drawImage(canvas, 0, 0);
      const outBytes = await canvasToBytes(bgCanvas, targetMime, options.quality);
      ctx?.onProgress?.(100, 'Done');
      return {
        files: [
          {
            name: `${stripExtension(file.name)}.jpg`,
            mimeType: targetMime,
            bytes: outBytes,
          },
        ],
        summary: `Converted ${file.name} to JPG${options.stripExif ? ' (EXIF/GPS stripped)' : ''}.`,
        stats: {
          originalBytes: file.bytes.byteLength,
          outputBytes: outBytes.byteLength,
          width: canvas.width,
          height: canvas.height,
          exifStripped: true,
        },
      };
    }
  }

  ctx?.onProgress?.(65, `Encoding ${options.targetFormat.toUpperCase()}...`);
  const outBytes = await canvasToBytes(canvas, targetMime, options.quality);
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}.${options.targetFormat}`,
        mimeType: targetMime,
        bytes: outBytes,
      },
    ],
    summary: `Converted ${file.name} to ${options.targetFormat.toUpperCase()}${options.stripExif ? ' (EXIF/GPS stripped)' : ''}.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      width: canvas.width,
      height: canvas.height,
      exifStripped: true,
    },
  };
}

export async function removeBackgroundOp(
  file: EngineFileInput,
  options: RemoveBackgroundOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(8, 'Loading local background-removal model...');
  const { removeBackground } = await import('@imgly/background-removal');

  // Ensure image is browser-decoded PNG/JPEG blob cleanly
  const canvas = await decodeImageToCanvas(file.bytes, file.mimeType, file.name);
  const inputPng = await canvasToBytes(canvas, 'image/png', 0.95);
  const blob = new Blob([new Uint8Array(inputPng)], { type: 'image/png' });

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const resultBlob = await removeBackground(blob, {
    publicPath: `${origin}/bg-removal/`,
    model: 'isnet_quint8',
    output: { format: 'image/png', quality: 0.95 },
    progress: (key, current, total) => {
      if (ctx?.signal?.aborted) return;
      const pct = total > 0 ? Math.round((current / total) * 80) : 40;
      const label = key.includes('fetch')
        ? 'Loading bundled local background-removal model...'
        : 'Removing background locally...';
      ctx?.onProgress?.(Math.min(94, 10 + pct), label);
    },
  });

  checkAborted(ctx?.signal);
  const outBytes = new Uint8Array(await resultBlob.arrayBuffer());
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_nobg.png`,
        mimeType: 'image/png',
        bytes: outBytes,
      },
    ],
    summary: `Removed background from ${file.name} into a transparent PNG.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      width: canvas.width,
      height: canvas.height,
    },
  };
}
