import JSZip from 'jszip';
import {
  degrees,
  PDFDocument,
  rgb,
  StandardFonts,
} from 'pdf-lib';
import {
  normalizedRectToPdfPlacement,
  previewPxToPdfPoints,
} from '../../utils/annotateGeometry';
import type {
  AnnotateOptions,
  DeletePagesOptions,
  EngineContext,
  EngineFileInput,
  EngineResult,
  FlattenOptions,
  ImagesToPdfOptions,
  MergeOptions,
  OutputFile,
  PageNumbersOptions,
  PdfMetadataOptions,
  ReorderOptions,
  RotateOptions,
  SplitOptions,
  WatermarkOptions,
} from '../types';

export function checkAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Operation was cancelled by user.', 'AbortError');
  }
}

export function stripExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export function parsePageRanges(rangesStr: string, totalPages: number): number[] {
  const pages = new Set<number>();
  const parts = rangesStr
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = Number.parseInt(startStr, 10);
      const end = Number.parseInt(endStr, 10);
      if (!Number.isFinite(start) || !Number.isFinite(end)) {
        throw new Error(`Invalid page range "${part}". Use numbers like "1-3, 5".`);
      }
      const lo = Math.max(1, Math.min(start, end));
      const hi = Math.min(totalPages, Math.max(start, end));
      for (let i = lo; i <= hi; i++) pages.add(i);
    } else {
      const num = Number.parseInt(part, 10);
      if (!Number.isFinite(num) || num < 1 || num > totalPages) {
        throw new Error(`Page "${part}" is outside the document range (1-${totalPages}).`);
      }
      pages.add(num);
    }
  }

  const sorted = Array.from(pages).sort((a, b) => a - b);
  if (sorted.length === 0) {
    throw new Error('Select at least one valid page.');
  }
  return sorted;
}

function hexToRgbTuple(hex = '#0F9D8A'): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return { r: 0.06, g: 0.62, b: 0.54 };
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

function isPngBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
}

function dataUrlToUint8Array(dataUrl: string): { bytes: Uint8Array; isPng: boolean } {
  const [header, base64] = dataUrl.split(',');
  const isPng = header.includes('image/png');
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return { bytes, isPng };
}

export async function mergePdfsOp(
  files: EngineFileInput[],
  _options: MergeOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  if (files.length < 2) {
    throw new Error('Please provide at least 2 PDF files to merge.');
  }
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(5, 'Creating merged PDF document...');
  const merged = await PDFDocument.create();
  let totalOriginal = 0;

  for (let i = 0; i < files.length; i++) {
    checkAborted(ctx?.signal);
    const f = files[i];
    totalOriginal += f.bytes.byteLength;
    ctx?.onProgress?.(
      Math.round(((i + 0.3) / files.length) * 85),
      `Reading ${f.name} (${i + 1}/${files.length})...`,
    );
    const src = await PDFDocument.load(f.bytes, { ignoreEncryption: false });
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const p of copied) merged.addPage(p);
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(92, 'Saving merged PDF...');
  const outBytes = await merged.save();
  const baseName = stripExtension(files[0].name);
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${baseName}_merged.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: `Merged ${files.length} PDFs into ${merged.getPageCount()} pages.`,
    stats: {
      originalBytes: totalOriginal,
      outputBytes: outBytes.byteLength,
      pageCount: merged.getPageCount(),
    },
  };
}

export async function splitPdfOp(
  file: EngineFileInput,
  options: SplitOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(10, 'Loading PDF...');
  const src = await PDFDocument.load(file.bytes);
  const totalPages = src.getPageCount();
  const baseName = stripExtension(file.name);
  const outputs: OutputFile[] = [];

  if (options.mode === 'every-page') {
    for (let i = 0; i < totalPages; i++) {
      checkAborted(ctx?.signal);
      ctx?.onProgress?.(
        10 + Math.round(((i + 1) / totalPages) * 75),
        `Extracting page ${i + 1} of ${totalPages}...`,
      );
      const doc = await PDFDocument.create();
      const [page] = await doc.copyPages(src, [i]);
      doc.addPage(page);
      const bytes = await doc.save();
      outputs.push({
        name: `${baseName}_page_${String(i + 1).padStart(3, '0')}.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(bytes),
      });
    }
  } else if (options.mode === 'per-range') {
    const { parsePageRangeSpec } = await import('../../utils/ringHelpers');
    const parsed = parsePageRangeSpec(options.ranges || '1', totalPages);
    if (!parsed.valid) {
      throw new Error(parsed.error || 'Invalid page ranges.');
    }
    for (let r = 0; r < parsed.ranges.length; r++) {
      checkAborted(ctx?.signal);
      const [start, end] = parsed.ranges[r];
      const doc = await PDFDocument.create();
      const indices: number[] = [];
      for (let p = start; p <= end; p++) indices.push(p - 1);
      const copied = await doc.copyPages(src, indices);
      for (const p of copied) doc.addPage(p);
      const bytes = await doc.save();
      const tag = start === end ? `p${start}` : `p${start}-${end}`;
      outputs.push({
        name: `${baseName}_split_${tag}.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(bytes),
      });
    }
  } else {
    const selected =
      options.mode === 'ranges'
        ? parsePageRanges(options.ranges || '1', totalPages)
        : (options.selectedPages || []).filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);

    if (selected.length === 0) {
      throw new Error('Select at least one page to extract.');
    }

    const doc = await PDFDocument.create();
    const indices = selected.map((p) => p - 1);
    const copied = await doc.copyPages(src, indices);
    for (const p of copied) doc.addPage(p);
    const bytes = await doc.save();
    outputs.push({
      name: `${baseName}_extracted_${selected.length}p.pdf`,
      mimeType: 'application/pdf',
      bytes: new Uint8Array(bytes),
    });
  }

  checkAborted(ctx?.signal);
  if (outputs.length > 1 && options.bundleAsZip !== false) {
    ctx?.onProgress?.(90, 'Bundling split pages into ZIP...');
    const zip = new JSZip();
    for (const f of outputs) zip.file(f.name, f.bytes);
    const zipBytes = await zip.generateAsync({ type: 'uint8array' });
    ctx?.onProgress?.(100, 'Done');
    return {
      files: [
        {
          name: `${baseName}_split_pages.zip`,
          mimeType: 'application/zip',
          bytes: zipBytes,
        },
      ],
      summary: `Split ${totalPages} pages into ${outputs.length} separate PDF files (ZIP).`,
      stats: {
        originalBytes: file.bytes.byteLength,
        outputBytes: zipBytes.byteLength,
        pageCount: totalPages,
      },
    };
  }

  ctx?.onProgress?.(100, 'Done');
  const totalOut = outputs.reduce((acc, f) => acc + f.bytes.byteLength, 0);
  return {
    files: outputs,
    summary: `Created ${outputs.length} PDF file${outputs.length > 1 ? 's' : ''} from ${file.name}.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: totalOut,
      pageCount: totalPages,
    },
  };
}

export async function rotatePdfOp(
  file: EngineFileInput,
  options: RotateOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(15, 'Loading PDF for rotation...');
  const doc = await PDFDocument.load(file.bytes);
  const pages = doc.getPages();

  for (let i = 0; i < pages.length; i++) {
    checkAborted(ctx?.signal);
    const pageNum = i + 1;
    const perPage = options.perPageRotations?.[pageNum];
    const shouldRotate =
      perPage !== undefined
        ? perPage !== 0
        : options.scope === 'all' || (options.pages || []).includes(pageNum);

    if (shouldRotate) {
      const delta = perPage !== undefined ? perPage : options.angle;
      const current = pages[i].getRotation().angle;
      pages[i].setRotation(degrees((current + delta) % 360));
    }
    if (i % 15 === 0) {
      ctx?.onProgress?.(15 + Math.round(((i + 1) / pages.length) * 70), `Rotating page ${pageNum}/${pages.length}...`);
    }
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(92, 'Saving rotated PDF...');
  const outBytes = await doc.save();
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_rotated.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: `Rotated ${pages.length}-page PDF.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: pages.length,
    },
  };
}

export async function reorderPagesOp(
  file: EngineFileInput,
  options: ReorderOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(15, 'Reading page order...');
  const src = await PDFDocument.load(file.bytes);
  const total = src.getPageCount();
  if (!options.pageOrder.length) {
    throw new Error('Page order cannot be empty.');
  }
  const indices = options.pageOrder.map((p) => {
    if (p < 1 || p > total) throw new Error(`Invalid page number ${p} in order.`);
    return p - 1;
  });

  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, indices);
  for (const p of copied) out.addPage(p);

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(90, 'Saving reordered PDF...');
  const outBytes = await out.save();
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_reordered.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: `Reordered ${out.getPageCount()} pages in ${file.name}.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: out.getPageCount(),
    },
  };
}

export async function deletePagesOp(
  file: EngineFileInput,
  options: DeletePagesOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(15, 'Loading PDF...');
  const src = await PDFDocument.load(file.bytes);
  const total = src.getPageCount();
  const toDelete = new Set(options.pagesToDelete);
  const keepIndices: number[] = [];

  for (let i = 0; i < total; i++) {
    if (!toDelete.has(i + 1)) keepIndices.push(i);
  }
  if (keepIndices.length === 0) {
    throw new Error('Cannot delete every page. Leave at least one page in the PDF.');
  }

  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, keepIndices);
  for (const p of copied) out.addPage(p);

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(90, 'Saving updated PDF...');
  const outBytes = await out.save();
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_trimmed.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: `Removed ${total - keepIndices.length} page(s); ${keepIndices.length} remaining.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: keepIndices.length,
    },
  };
}

export async function imagesToPdfOp(
  files: EngineFileInput[],
  options: ImagesToPdfOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  if (!files.length) throw new Error('Select at least one image.');
  checkAborted(ctx?.signal);
  const doc = await PDFDocument.create();
  let totalOrig = 0;

  for (let i = 0; i < files.length; i++) {
    checkAborted(ctx?.signal);
    const f = files[i];
    totalOrig += f.bytes.byteLength;
    ctx?.onProgress?.(Math.round(((i + 0.5) / files.length) * 85), `Embedding ${f.name}...`);

    const embedded = isPngBytes(f.bytes) ? await doc.embedPng(f.bytes) : await doc.embedJpg(f.bytes);
    const imgW = embedded.width;
    const imgH = embedded.height;

    let pageW = imgW + options.marginPt * 2;
    let pageH = imgH + options.marginPt * 2;

    if (options.pageSize === 'a4') {
      const isLandscape =
        options.orientation === 'landscape' || (options.orientation === 'auto' && imgW > imgH);
      pageW = isLandscape ? 841.89 : 595.28;
      pageH = isLandscape ? 595.28 : 841.89;
    } else if (options.pageSize === 'letter') {
      const isLandscape =
        options.orientation === 'landscape' || (options.orientation === 'auto' && imgW > imgH);
      pageW = isLandscape ? 792 : 612;
      pageH = isLandscape ? 612 : 792;
    }

    const page = doc.addPage([pageW, pageH]);
    const availW = Math.max(10, pageW - options.marginPt * 2);
    const availH = Math.max(10, pageH - options.marginPt * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;

    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(94, 'Saving PDF...');
  const outBytes = await doc.save();
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(files[0].name)}_images.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: `Combined ${files.length} image(s) into a ${doc.getPageCount()}-page PDF.`,
    stats: {
      originalBytes: totalOrig,
      outputBytes: outBytes.byteLength,
      pageCount: doc.getPageCount(),
    },
  };
}

export async function watermarkPdfOp(
  file: EngineFileInput,
  options: WatermarkOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(15, 'Loading PDF...');
  const doc = await PDFDocument.load(file.bytes);
  const pages = doc.getPages();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const color = hexToRgbTuple(options.colorHex || '#0F9D8A');

  let embeddedImg = null;
  if (options.kind === 'image' && options.imageBytes) {
    embeddedImg = isPngBytes(options.imageBytes)
      ? await doc.embedPng(options.imageBytes)
      : await doc.embedJpg(options.imageBytes);
  }

  for (let i = 0; i < pages.length; i++) {
    checkAborted(ctx?.signal);
    const page = pages[i];
    const { width, height } = page.getSize();

    if (options.kind === 'text') {
      const text = options.text?.trim() || 'CONFIDENTIAL';
      const fontSize = options.fontSize || 42;
      const textW = font.widthOfTextAtSize(text, fontSize);
      const textH = fontSize;

      const drawAt = (cx: number, cy: number) => {
        page.drawText(text, {
          x: cx - textW / 2,
          y: cy - textH / 2,
          size: fontSize,
          font,
          color: rgb(color.r, color.g, color.b),
          opacity: options.opacity,
          rotate: degrees(options.angle),
        });
      };

      if (options.position === 'tile') {
        const cols = 3;
        const rows = 4;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            drawAt(((c + 0.5) / cols) * width, ((r + 0.5) / rows) * height);
          }
        }
      } else {
        const pad = 48;
        const posMap: Record<string, [number, number]> = {
          center: [width / 2, height / 2],
          'top-left': [pad + textW / 2, height - pad - textH / 2],
          'top-right': [width - pad - textW / 2, height - pad - textH / 2],
          'bottom-left': [pad + textW / 2, pad + textH / 2],
          'bottom-right': [width - pad - textW / 2, pad + textH / 2],
        };
        const [cx, cy] = posMap[options.position] || posMap.center;
        drawAt(cx, cy);
      }
    } else if (embeddedImg) {
      const scale = options.imageScale || 0.35;
      const drawW = embeddedImg.width * scale;
      const drawH = embeddedImg.height * scale;
      const pad = 36;
      const posMap: Record<string, [number, number]> = {
        center: [(width - drawW) / 2, (height - drawH) / 2],
        'top-left': [pad, height - drawH - pad],
        'top-right': [width - drawW - pad, height - drawH - pad],
        'bottom-left': [pad, pad],
        'bottom-right': [width - drawW - pad, pad],
        tile: [(width - drawW) / 2, (height - drawH) / 2],
      };
      const [x, y] = posMap[options.position] || posMap.center;
      page.drawImage(embeddedImg, {
        x,
        y,
        width: drawW,
        height: drawH,
        opacity: options.opacity,
        rotate: degrees(options.angle),
      });
    }

    if (i % 15 === 0) {
      ctx?.onProgress?.(20 + Math.round(((i + 1) / pages.length) * 65), `Watermarking page ${i + 1}/${pages.length}...`);
    }
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(92, 'Saving watermarked PDF...');
  const outBytes = await doc.save();
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_watermarked.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: `Applied watermark across ${pages.length} page(s).`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: pages.length,
    },
  };
}

export async function pageNumbersOp(
  file: EngineFileInput,
  options: PageNumbersOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(15, 'Loading PDF...');
  const doc = await PDFDocument.load(file.bytes);
  const pages = doc.getPages();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const total = pages.length;

  for (let i = 0; i < total; i++) {
    checkAborted(ctx?.signal);
    const page = pages[i];
    const { width, height } = page.getSize();
    const num = options.startNumber + i;
    const totalDisplay = options.startNumber + total - 1;
    let label = String(num);
    if (options.format === 'page-of-total') label = `Page ${num} of ${totalDisplay}`;
    else if (options.format === 'dash-number') label = `- ${num} -`;

    const textW = font.widthOfTextAtSize(label, options.fontSize);
    const m = options.marginPt;
    let x = (width - textW) / 2;
    let y = m;

    if (options.position.includes('left')) x = m;
    else if (options.position.includes('right')) x = width - textW - m;
    if (options.position.startsWith('top')) y = height - m - options.fontSize;

    page.drawText(label, {
      x,
      y,
      size: options.fontSize,
      font,
      color: rgb(0.15, 0.2, 0.2),
    });
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(92, 'Saving numbered PDF...');
  const outBytes = await doc.save();
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_numbered.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: `Added page numbers to ${total} page(s).`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: total,
    },
  };
}

export async function editMetadataOp(
  file: EngineFileInput,
  options: PdfMetadataOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(25, 'Reading PDF metadata...');
  const doc = await PDFDocument.load(file.bytes);

  if (options.title !== undefined) doc.setTitle(options.title);
  if (options.author !== undefined) doc.setAuthor(options.author);
  if (options.subject !== undefined) doc.setSubject(options.subject);
  if (options.keywords !== undefined) {
    doc.setKeywords(
      options.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    );
  }
  if (options.creator !== undefined) doc.setCreator(options.creator);
  if (options.producer !== undefined) doc.setProducer(options.producer);

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(90, 'Writing updated metadata...');
  const outBytes = await doc.save();
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_metadata.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: `Updated document metadata on ${file.name}.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: doc.getPageCount(),
    },
  };
}

export async function flattenPdfOp(
  file: EngineFileInput,
  options: FlattenOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  ctx?.onProgress?.(20, 'Loading PDF form fields...');
  const doc = await PDFDocument.load(file.bytes);
  let hadForm = false;

  if (options.flattenForms) {
    try {
      const form = doc.getForm();
      const fields = form.getFields();
      if (fields.length > 0) {
        hadForm = true;
        form.flatten();
      }
    } catch {
      // Document has no AcroForm dictionary; continue cleanly
    }
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(90, 'Saving flattened PDF...');
  const outBytes = await doc.save();
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_flattened.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: hadForm
      ? `Flattened interactive form fields into static page content.`
      : `Saved clean flattened PDF copy (no active AcroForm fields detected).`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: doc.getPageCount(),
    },
  };
}

export async function annotatePdfOp(
  file: EngineFileInput,
  options: AnnotateOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  if (!options.placements.length) {
    throw new Error('Place at least one signature, highlight, or text stamp before saving.');
  }
  ctx?.onProgress?.(15, 'Loading PDF for annotation...');
  const doc = await PDFDocument.load(file.bytes);
  const pages = doc.getPages();
  const fontCache = new Map<string, Awaited<ReturnType<typeof doc.embedFont>>>();

  const getFont = async (family: 'Helvetica' | 'Times' | 'Courier' = 'Helvetica', bold = false) => {
    const key = `${family}:${bold ? 'b' : 'r'}`;
    const existing = fontCache.get(key);
    if (existing) return existing;
    let std = StandardFonts.Helvetica;
    if (family === 'Helvetica') std = bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica;
    else if (family === 'Times') std = bold ? StandardFonts.TimesRomanBold : StandardFonts.TimesRoman;
    else if (family === 'Courier') std = bold ? StandardFonts.CourierBold : StandardFonts.Courier;
    const embedded = await doc.embedFont(std);
    fontCache.set(key, embedded);
    return embedded;
  };

  for (let i = 0; i < options.placements.length; i++) {
    checkAborted(ctx?.signal);
    const p = options.placements[i];
    const page = pages[p.pageNumber - 1];
    if (!page) continue;

    const cropBox = page.getCropBox();
    const mediaWidthPt = cropBox.width;
    const mediaHeightPt = cropBox.height;
    const pageRotation = page.getRotation().angle;

    const coords = normalizedRectToPdfPlacement({
      xNorm: p.xNorm,
      yNorm: p.yNorm,
      wNorm: p.wNorm,
      hNorm: p.hNorm,
      mediaWidthPt,
      mediaHeightPt,
      pageRotation,
      userRotationDeg: p.rotationDeg ?? 0,
      cropBoxOriginX: cropBox.x,
      cropBoxOriginY: cropBox.y,
    });

    if (p.kind === 'signature' && p.imageDataUrl) {
      const { bytes, isPng } = dataUrlToUint8Array(p.imageDataUrl);
      const img = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      page.drawImage(img, {
        x: coords.x,
        y: coords.y,
        width: coords.width,
        height: coords.height,
        opacity: p.opacity ?? 1,
        rotate: degrees(coords.rotationDeg),
      });
    } else if (p.kind === 'highlight') {
      const c = hexToRgbTuple(p.colorHex || '#FFB020');
      page.drawRectangle({
        x: coords.x,
        y: coords.y,
        width: coords.width,
        height: coords.height,
        color: rgb(c.r, c.g, c.b),
        opacity: p.opacity ?? 0.35,
        rotate: degrees(coords.rotationDeg),
      });
    } else if (p.kind === 'text' && p.text) {
      const c = hexToRgbTuple(p.colorHex || '#1B2A2A');
      const font = await getFont(p.fontFamily || 'Helvetica', Boolean(p.bold));
      const sizePt =
        p.fontSizePx && p.previewScale && p.previewScale > 0
          ? previewPxToPdfPoints(p.fontSizePx, p.previewScale)
          : p.fontSize || 14;
      const lines = p.text.split(/\r?\n/);
      const lineHeight = sizePt * 1.2;
      const rad = (coords.rotationDeg * Math.PI) / 180;
      // Local +y vector in PDF coords points upward along text box
      const upX = -Math.sin(rad);
      const upY = Math.cos(rad);
      const rightX = Math.cos(rad);
      const rightY = Math.sin(rad);
      const padLeft = Math.min(4, coords.width * 0.05);
      // Place baseline of first line neatly near top inside box (matching CSS vertical center for single line)
      const totalTextH = lines.length * lineHeight;
      const topOffset = Math.max(sizePt * 0.25, (coords.height - totalTextH) / 2);
      const firstBaselineFromBottom = coords.height - topOffset - sizePt * 0.88;

      lines.forEach((line, lineIdx) => {
        const baselineFromBottom = Math.max(0, firstBaselineFromBottom - lineIdx * lineHeight);
        page.drawText(line, {
          x: coords.x + rightX * padLeft + upX * baselineFromBottom,
          y: coords.y + rightY * padLeft + upY * baselineFromBottom,
          size: sizePt,
          font,
          color: rgb(c.r, c.g, c.b),
          opacity: p.opacity ?? 1,
          rotate: degrees(coords.rotationDeg),
        });
      });
    }

    ctx?.onProgress?.(20 + Math.round(((i + 1) / options.placements.length) * 65), 'Baking annotations...');
  }

  checkAborted(ctx?.signal);
  ctx?.onProgress?.(92, 'Saving annotated PDF...');
  const outBytes = await doc.save();
  ctx?.onProgress?.(100, 'Done');

  return {
    files: [
      {
        name: `${stripExtension(file.name)}_signed.pdf`,
        mimeType: 'application/pdf',
        bytes: new Uint8Array(outBytes),
      },
    ],
    summary: `Baked ${options.placements.length} annotation(s) into ${file.name}.`,
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: pages.length,
    },
  };
}

export async function readPdfMetadataOp(bytes: Uint8Array): Promise<PdfMetadataOptions> {
  const doc = await PDFDocument.load(bytes);
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
  };
}
