import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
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
  destroyPdfJsDocument,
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
    await destroyPdfJsDocument(pdfDoc);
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
    await destroyPdfJsDocument(pdfDoc);
  }

  checkAborted(ctx?.signal);
  if (outputs.length > 1 && options.bundleAsZip !== false) {
    ctx?.onProgress?.(92, 'Packing images into ZIP...');
    const { default: JSZip } = await import('jszip');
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
    await destroyPdfJsDocument(pdfDoc);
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

const SCRIPT_TO_OCR_PACK: Record<string, string> = {
  latin: 'eng+fra+spa',
  devanagari: 'hin+eng',
  gujarati: 'guj+eng',
  arabic: 'ara+eng',
  han: 'chi_sim+eng',
};

const CANDIDATE_OCR_PACKS = [
  'eng+fra+spa',
  'hin+eng',
  'guj+eng',
  'ara+eng',
  'chi_sim+eng',
];

function mapOsdScriptToPack(script: string | null | undefined): string | 'unsupported' | null {
  if (!script) return null;
  const normalized = script.trim().toLowerCase();
  if (!normalized) return null;
  return SCRIPT_TO_OCR_PACK[normalized] ?? 'unsupported';
}

function isLowConfidenceOrGarbled(confidence: number | undefined, text: string): boolean {
  const cleaned = text.replace(/\s+/g, '');
  if (cleaned.length === 0) return true;
  if (typeof confidence === 'number' && confidence < 25) return true;
  return false;
}

export async function ocrOp(
  file: EngineFileInput,
  options: OcrOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  const isPdf =
    file.mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const requestedLang = !options.language || options.language === 'auto' ? 'auto' : options.language;
  const initialLang = requestedLang === 'auto' ? 'eng' : requestedLang;

  ctx?.onProgress?.(4, `Initializing bundled Tesseract OCR (${requestedLang})...`);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(initialLang, 1, {
    workerPath: `${origin}/tesseract/worker.min.js`,
    corePath: `${origin}/tesseract/core`,
    langPath: `${origin}/tesseract/lang`,
    workerBlobURL: false,
    logger: (info) => {
      if (info.status === 'loading language traineddata' && typeof info.progress === 'number') {
        ctx?.onProgress?.(Math.round(5 + info.progress * 15), 'Loading OCR language pack...');
      }
    },
  });

  const osdWorker =
    requestedLang === 'auto'
      ? await createWorker('osd', 0, {
          workerPath: `${origin}/tesseract/worker.min.js`,
          corePath: `${origin}/tesseract/core`,
          langPath: `${origin}/tesseract/lang`,
          workerBlobURL: false,
        }).catch(() => null)
      : null;

  const textPages: string[] = [];
  const mergedPdf = options.outputSearchablePdf ? await PDFDocument.create() : null;
  const sourcePdfLib = isPdf && mergedPdf ? await PDFDocument.load(file.bytes) : null;
  const loadedLangs = new Set<string>(initialLang.split('+').filter(Boolean));
  let activeCombo = initialLang;
  let skippedSelectablePages = 0;
  let skippedLowConfidencePages = 0;
  let skippedUnsupportedPages = 0;

  const ensureWorkerPack = async (combo: string) => {
    if (activeCombo === combo) return;
    await worker.reinitialize(combo);
    activeCombo = combo;
    combo.split('+').filter(Boolean).forEach((l) => loadedLangs.add(l));
  };

  const recognizeCanvasAuto = async (
    canvas: HTMLCanvasElement,
    pdfTitle: string,
  ): Promise<{ unsupported: boolean; lowConfidence: boolean; res: Awaited<ReturnType<typeof worker.recognize>> | null }> => {
    if (requestedLang !== 'auto') {
      const res = await worker.recognize(canvas, { pdfTitle }, { text: true, pdf: Boolean(mergedPdf) });
      return { unsupported: false, lowConfidence: isLowConfidenceOrGarbled(res.data.confidence, res.data.text), res };
    }

    let detectedPack: string | null = null;
    if (osdWorker) {
      try {
        const osdRes = await osdWorker.detect(canvas);
        const script = osdRes?.data?.script ?? null;
        const scriptConf = typeof osdRes?.data?.script_confidence === 'number' ? osdRes.data.script_confidence : 0;
        const mapped = mapOsdScriptToPack(script);
        if (mapped === 'unsupported' && scriptConf >= 1.5) {
          return { unsupported: true, lowConfidence: false, res: null };
        }
        if (mapped && mapped !== 'unsupported' && scriptConf >= 1.0) {
          detectedPack = mapped;
        }
      } catch {
        detectedPack = null;
      }
    }

    if (detectedPack) {
      await ensureWorkerPack(detectedPack);
      const res = await worker.recognize(canvas, { pdfTitle }, { text: true, pdf: Boolean(mergedPdf) });
      return { unsupported: false, lowConfidence: isLowConfidenceOrGarbled(res.data.confidence, res.data.text), res };
    }

    // Weak or unavailable OSD: sample candidate packs and pick highest confidence
    let bestRes: Awaited<ReturnType<typeof worker.recognize>> | null = null;
    let bestConf = -1;
    for (const candidate of CANDIDATE_OCR_PACKS) {
      checkAborted(ctx?.signal);
      await ensureWorkerPack(candidate);
      const res = await worker.recognize(canvas, { pdfTitle }, { text: true, pdf: Boolean(mergedPdf) });
      const conf = typeof res.data.confidence === 'number' ? res.data.confidence : 0;
      if (conf > bestConf && res.data.text.replace(/\s+/g, '').length > 0) {
        bestConf = conf;
        bestRes = res;
      }
      if (conf >= 80) break;
    }

    if (!bestRes || isLowConfidenceOrGarbled(bestRes.data.confidence, bestRes.data.text)) {
      return { unsupported: false, lowConfidence: true, res: null };
    }
    return { unsupported: false, lowConfidence: false, res: bestRes };
  };

  try {
    if (isPdf) {
      const pdfDoc = await loadPdfJsDocument(file.bytes);
      const total = pdfDoc.numPages;
      try {
        for (let p = 1; p <= total; p++) {
          checkAborted(ctx?.signal);
          ctx?.onProgress?.(
            20 + Math.round(((p - 1) / total) * 72),
            `Processing page ${p} of ${total}...`,
          );

          // Skip OCR on pages that already have selectable text
          const pdfJsPage = await pdfDoc.getPage(p);
          const existingTextContent = await pdfJsPage.getTextContent();
          const existingText = existingTextContent.items
            .map((item) => ('str' in item ? item.str : ''))
            .join(' ')
            .trim();
          if (existingText.replace(/\s+/g, '').length >= 16) {
            skippedSelectablePages += 1;
            textPages.push(`--- Page ${p} ---\n${existingText}`);
            if (mergedPdf && sourcePdfLib) {
              const [copied] = await mergedPdf.copyPages(sourcePdfLib, [p - 1]);
              mergedPdf.addPage(copied);
            }
            continue;
          }

          const canvas = await renderPdfPageToCanvas(pdfDoc, p, 2);
          const outcome = await recognizeCanvasAuto(canvas, `${file.name} - Page ${p}`);

          if (outcome.unsupported) {
            skippedUnsupportedPages += 1;
            textPages.push(
              `--- Page ${p} ---\n[Language not supported yet — skipped instead of saving garbled text.]`,
            );
            if (mergedPdf && sourcePdfLib) {
              const [copied] = await mergedPdf.copyPages(sourcePdfLib, [p - 1]);
              mergedPdf.addPage(copied);
            }
            await yieldToMainThread();
            continue;
          }

          if (outcome.lowConfidence || !outcome.res) {
            skippedLowConfidencePages += 1;
            textPages.push(
              `--- Page ${p} ---\n[OCR confidence was too low or the script is unsupported — skipped instead of saving garbled text.]`,
            );
            if (mergedPdf && sourcePdfLib) {
              const [copied] = await mergedPdf.copyPages(sourcePdfLib, [p - 1]);
              mergedPdf.addPage(copied);
            }
            await yieldToMainThread();
            continue;
          }

          const res = outcome.res;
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
        await destroyPdfJsDocument(pdfDoc);
      }
    } else {
      checkAborted(ctx?.signal);
      ctx?.onProgress?.(35, 'Running OCR on image...');
      const canvas = await decodeImageToCanvas(file.bytes, file.mimeType, file.name);
      const outcome = await recognizeCanvasAuto(canvas, file.name);
      if (outcome.unsupported) {
        skippedUnsupportedPages += 1;
        textPages.push('[Language not supported yet — skipped instead of saving garbled text.]');
      } else if (outcome.lowConfidence || !outcome.res) {
        skippedLowConfidencePages += 1;
        textPages.push('[OCR confidence was too low or the script is unsupported — skipped instead of saving garbled text.]');
      } else {
        const res = outcome.res;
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
    }
  } finally {
    await worker.terminate();
    await osdWorker?.terminate().catch(() => {});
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
  const { pdfToWordEngineOp } = await import('./pdfToWordEngine');
  return pdfToWordEngineOp(file, options, ctx);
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
  const XLSX = await import('xlsx');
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
    await destroyPdfJsDocument(pdfDoc);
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
  const { officeToPdfEngineOp } = await import('./officeToPdfEngine');
  return officeToPdfEngineOp(file, options, ctx);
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

  if (options.allowEnlarge === false) {
    if (targetW > origW || targetH > origH) {
      const clampRatio = Math.min(origW / targetW, origH / targetH);
      targetW = Math.max(1, Math.round(targetW * clampRatio));
      targetH = Math.max(1, Math.round(targetH * clampRatio));
    }
  }

  const lowerName = file.name.toLowerCase();
  const isJpg =
    file.mimeType.includes('jpeg') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg');
  const isWebp = file.mimeType.includes('webp') || lowerName.endsWith('.webp');
  const outMime: 'image/jpeg' | 'image/webp' | 'image/png' = isJpg
    ? 'image/jpeg'
    : isWebp && options.preserveFormat !== false
      ? 'image/webp'
      : 'image/png';
  const ext = outMime === 'image/jpeg' ? 'jpg' : outMime === 'image/webp' ? 'webp' : 'png';
  const quality =
    typeof options.quality === 'number' && options.quality >= 0.1 && options.quality <= 1
      ? options.quality
      : 0.9;

  ctx?.onProgress?.(60, `Resizing to ${targetW}×${targetH}...`);
  const dest = document.createElement('canvas');
  dest.width = targetW;
  dest.height = targetH;
  const dCtx = dest.getContext('2d');
  if (!dCtx) throw new Error('Failed to create image resize canvas.');
  if (outMime === 'image/jpeg') {
    dCtx.fillStyle = options.jpgBackgroundColor || '#FFFFFF';
    dCtx.fillRect(0, 0, targetW, targetH);
  }
  dCtx.imageSmoothingEnabled = true;
  dCtx.imageSmoothingQuality = 'high';
  dCtx.drawImage(srcCanvas, 0, 0, targetW, targetH);

  const outBytes = await canvasToBytes(dest, outMime, quality);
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
  const { isSvgInput } = await import('../../utils/svgSanitizer');
  const isSvg = isSvgInput(file.bytes, file.mimeType, file.name);
  let sourceBytes = file.bytes;
  let sourceMime = file.mimeType || 'image/jpeg';
  let sourceName = file.name;

  if (isSvg) {
    const svgCanvas = await decodeImageToCanvas(file.bytes, file.mimeType, file.name);
    sourceBytes = await canvasToBytes(svgCanvas, 'image/png', 0.92);
    sourceMime = 'image/png';
    sourceName = `${stripExtension(file.name)}.png`;
  }

  const inputFile = new File([new Uint8Array(sourceBytes)], sourceName, {
    type: sourceMime,
  });

  const { default: imageCompression } = await import('browser-image-compression');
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
  if (!isSvg && outBytes.byteLength >= file.bytes.byteLength && !options.stripExif) {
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

  const ext = isSvg ? 'png' : file.name.split('.').pop() || 'jpg';
  ctx?.onProgress?.(100, 'Done');
  return {
    files: [
      {
        name: `${stripExtension(file.name)}_compressed.${ext}`,
        mimeType: compressedBlob.type || sourceMime,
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

  // If converting transparent image to JPG, composite onto configured background color (default white)
  if (options.targetFormat === 'jpg') {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = canvas.width;
    bgCanvas.height = canvas.height;
    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      bgCtx.fillStyle = options.backgroundColor || '#FFFFFF';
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
  const { inspectLocalBgResources, isBgModelCachedInBrowser, IMGLY_DATA_CDN_BASE } = await import(
    '../../config/bgModels'
  );

  // Decode with EXIF orientation preserved
  const canvas = await decodeImageToCanvas(file.bytes, file.mimeType, file.name);
  const inputPng = await canvasToBytes(canvas, 'image/png', 0.95);
  const blob = new Blob([new Uint8Array(inputPng)], { type: 'image/png' });

  const requestedModel = options.model || 'isnet_quint8';
  const avail = await inspectLocalBgResources();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  let effectiveModel = requestedModel;
  let publicPath = `${origin}/bg-removal/`;

  if (!avail.bundledModels.has(requestedModel)) {
    const cached = await isBgModelCachedInBrowser(requestedModel);
    if (cached) {
      publicPath = IMGLY_DATA_CDN_BASE;
    } else {
      effectiveModel = 'isnet_quint8';
      publicPath = `${origin}/bg-removal/`;
    }
  }

  const format = options.outputFormat || 'png';
  const mime =
    format === 'webp' ? 'image/webp' : format === 'jpg' ? 'image/jpeg' : 'image/png';
  const quality = options.quality ?? 0.95;

  const resultBlob = await removeBackground(blob, {
    publicPath,
    model: effectiveModel,
    rescale: options.preserveOriginalResolution !== false,
    output: { format: mime, quality },
    progress: (key, current, total) => {
      if (ctx?.signal?.aborted) return;
      const pct = total > 0 ? Math.round((current / total) * 80) : 40;
      const label = key.includes('fetch')
        ? `Loading ${effectiveModel} model...`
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
        name: `${stripExtension(file.name)}_nobg.${format}`,
        mimeType: mime,
        bytes: outBytes,
      },
    ],
    summary: `Removed background from ${file.name} (${effectiveModel}) into ${format.toUpperCase()}.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      width: canvas.width,
      height: canvas.height,
    },
  };
}
