import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { isSvgInput, sanitizeSvg } from '../../utils/svgSanitizer';

let workerConfigured = false;

export function ensurePdfJsWorker(): void {
  if (!workerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
}

export async function loadPdfJsDocument(
  bytes: Uint8Array,
  password?: string,
): Promise<pdfjsLib.PDFDocumentProxy> {
  ensurePdfJsWorker();
  // Pass a copy because pdf.js transfers/detaches the underlying ArrayBuffer
  const copy = new Uint8Array(bytes);
  const standardFontDataUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/pdfjs/standard_fonts/` : undefined;
  const task = pdfjsLib.getDocument({
    data: copy,
    password,
    useSystemFonts: true,
    standardFontDataUrl,
  });
  return task.promise;
}

export async function destroyPdfJsDocument(doc: pdfjsLib.PDFDocumentProxy | null | undefined): Promise<void> {
  if (!doc) return;
  try {
    await doc.cleanup();
  } catch {
    // ignore cleanup failures during teardown
  }
  try {
    const task = (doc as { loadingTask?: { destroy?: () => Promise<void> } }).loadingTask;
    if (task && typeof task.destroy === 'function') {
      await task.destroy();
    }
  } catch {
    // ignore destroy failures during teardown
  }
}

export async function getPdfPageCount(bytes: Uint8Array, password?: string): Promise<number> {
  const doc = await loadPdfJsDocument(bytes, password);
  try {
    return doc.numPages;
  } finally {
    await destroyPdfJsDocument(doc);
  }
}

export async function renderPdfPageToCanvas(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale: number,
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  }).promise;

  page.cleanup();
  return canvas;
}

export async function renderPdfPageDataUrl(
  bytes: Uint8Array,
  pageNumber: number,
  targetWidthPx = 220,
): Promise<{ dataUrl: string; widthPt: number; heightPt: number }> {
  const doc = await loadPdfJsDocument(bytes);
  try {
    const page = await doc.getPage(pageNumber);
    const baseVp = page.getViewport({ scale: 1 });
    const scale = targetWidthPx / Math.max(1, baseVp.width);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create canvas context.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    page.cleanup();
    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.82),
      widthPt: baseVp.width,
      heightPt: baseVp.height,
    };
  } finally {
    await destroyPdfJsDocument(doc);
  }
}

export interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
}

export async function extractPageTextItems(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
): Promise<{ items: PositionedTextItem[]; pageHeight: number; pageWidth: number }> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const items: PositionedTextItem[] = [];

  for (const raw of content.items) {
    if (!('str' in raw)) continue;
    const str = raw.str;
    if (!str || !str.trim()) continue;
    const tx = raw.transform;
    const fontSize = Math.hypot(tx[0], tx[1]) || Math.abs(tx[3]) || 11;
    // Flip y to top-down coordinates
    const x = tx[4];
    const y = viewport.height - tx[5];
    items.push({
      str,
      x,
      y,
      width: raw.width || str.length * fontSize * 0.5,
      height: raw.height || fontSize,
      fontSize,
    });
  }

  page.cleanup();
  return {
    items,
    pageHeight: viewport.height,
    pageWidth: viewport.width,
  };
}

export async function canvasToBytes(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp',
  quality = 0.9,
): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode canvas image.'))),
      mimeType,
      quality,
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function decodeImageToCanvas(
  bytes: Uint8Array,
  mimeType: string,
  fileName?: string,
): Promise<HTMLCanvasElement> {
  if (isSvgInput(bytes, mimeType, fileName)) {
    const sanitized = sanitizeSvg(bytes);
    const svgBlob = new Blob([sanitized.safeSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Unable to decode SVG image "${fileName || 'file'}".`));
        el.src = url;
      });
      const width = Math.max(1, img.naturalWidth || sanitized.width);
      const height = Math.max(1, img.naturalHeight || sanitized.height);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not initialize 2D image canvas.');
      ctx.drawImage(img, 0, 0, width, height);
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const blob = new Blob([new Uint8Array(bytes)], { type: mimeType || 'image/png' });
  try {
    const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      throw new Error('Could not initialize 2D image canvas.');
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return canvas;
  } catch {
    const lower = (fileName || '').toLowerCase();
    if (lower.endsWith('.heic') || lower.endsWith('.heif') || mimeType.includes('heic')) {
      throw new Error(
        'HEIC/HEIF decoding is not supported by this browser engine. Try Safari on macOS/iOS or convert via the desktop app.',
      );
    }
    // Fallback to HTMLImageElement decoding
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Unable to decode image "${fileName || 'file'}".`));
        el.src = url;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not initialize 2D image canvas.');
      ctx.drawImage(img, 0, 0);
      return canvas;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export async function ensurePdfLibCompatibleImage(
  bytes: Uint8Array,
  mimeType: string,
  fileName: string,
): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const isPng = bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isJpg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (isPng) return { bytes, mimeType: 'image/png' };
  if (isJpg) return { bytes, mimeType: 'image/jpeg' };

  // Convert WebP / BMP / other browser-decodable image to PNG cleanly
  const canvas = await decodeImageToCanvas(bytes, mimeType, fileName);
  const pngBytes = await canvasToBytes(canvas, 'image/png', 0.95);
  return { bytes: pngBytes, mimeType: 'image/png' };
}

export async function yieldToMainThread(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}
