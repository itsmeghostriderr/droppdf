import type { ToolId } from '../engine/types';

export type FileLimitLevel = 'ok' | 'warn' | 'strong' | 'hard';

export interface ToolFileLimits {
  /** Base warning size in MB (total across inputs for multi-file tools, or max single file). */
  warnMB?: number;
  /** Base strong warning size in MB. */
  strongMB?: number;
  /** Base hard refusal size in MB. */
  hardMB?: number;
  /** Warn page count threshold (for PDF tools). */
  warnPages?: number;
  /** Strong warning page count threshold. */
  strongPages?: number;
  /** Warn image count threshold (for Images to PDF). */
  warnCount?: number;
  /** Strong warning image count threshold. */
  strongCount?: number;
  /** Warn single-image megapixel threshold. */
  warnMegapixels?: number;
  /** Strong warning single-image megapixel threshold. */
  strongMegapixels?: number;
  /** Extra note shown in Docs and warnings. */
  note?: string;
  /** True if size thresholds sum across all staged files (e.g. merge, imagesToPdf). */
  checkTotalSize?: boolean;
  /** True if splitting the PDF first is a helpful suggestion. */
  suggestSplit?: boolean;
}

export interface FileLimitInputFile {
  name: string;
  sizeBytes: number;
  width?: number;
  height?: number;
}

export interface FileLimitOptions {
  dpi?: number;
  ocrLanguageCount?: number;
  isTauri?: boolean;
  /** Optional override for unit tests. */
  multiplierOverride?: number;
}

export interface FileLimitResult {
  level: FileLimitLevel;
  message: string;
  suggestion: string;
  totalMB: number;
  maxFileMB: number;
  pageCount?: number;
  maxMegapixels?: number;
  multiplier: number;
  suggestSplit: boolean;
}

/** Single constant controlling Tauri desktop limit scaling relative to desktop browser. */
export const TAURI_LIMIT_MULTIPLIER = 1;

const MB = 1024 * 1024;

export const TOOL_FILE_LIMITS: Record<ToolId, ToolFileLimits> = {
  merge: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    checkTotalSize: true,
    suggestSplit: true,
    note: 'Total combined size across selected PDFs.',
  },
  split: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    suggestSplit: false,
  },
  rotate: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    suggestSplit: true,
  },
  reorder: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    suggestSplit: true,
  },
  deletePages: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    suggestSplit: true,
  },
  editMetadata: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    suggestSplit: false,
  },
  pageNumbers: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    suggestSplit: true,
  },
  watermark: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    suggestSplit: true,
  },
  flatten: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    suggestSplit: true,
  },
  annotate: {
    warnMB: 50,
    strongMB: 150,
    hardMB: 400,
    suggestSplit: true,
  },
  compress: {
    warnMB: 25,
    strongMB: 75,
    warnPages: 50,
    strongPages: 150,
    suggestSplit: true,
    note: 'Renders each page in memory to re-encode images.',
  },
  pdfToImages: {
    warnMB: 20,
    strongMB: 60,
    warnPages: 30,
    strongPages: 100,
    suggestSplit: true,
    note: 'DPI above 200 uses significantly more memory per page.',
  },
  ocr: {
    warnMB: 10,
    strongMB: 30,
    warnPages: 20,
    strongPages: 50,
    suggestSplit: true,
    note: 'OCR typically takes ~1–3 seconds per page (longer with multiple languages).',
  },
  pdfToWord: {
    warnMB: 20,
    strongMB: 60,
    warnPages: 50,
    strongPages: 150,
    suggestSplit: true,
    note: 'Hybrid/Exact modes render a compressed 150 DPI background layer per page.',
  },
  pdfToExcel: {
    warnMB: 20,
    strongMB: 60,
    warnPages: 50,
    strongPages: 150,
    suggestSplit: true,
  },
  extractText: {
    warnMB: 20,
    strongMB: 60,
    warnPages: 50,
    strongPages: 150,
    suggestSplit: true,
  },
  protect: {
    warnMB: 100,
    strongMB: 200,
    hardMB: 400,
    suggestSplit: true,
    note: 'Runs locally via qpdf WebAssembly.',
  },
  unlock: {
    warnMB: 100,
    strongMB: 200,
    hardMB: 400,
    suggestSplit: false,
    note: 'Runs locally via qpdf WebAssembly.',
  },
  imagesToPdf: {
    warnMB: 100,
    strongMB: 250,
    warnCount: 50,
    strongCount: 150,
    warnMegapixels: 25,
    checkTotalSize: true,
    suggestSplit: false,
    note: 'Total size/count across all images, plus 25 MP per-image check.',
  },
  imageUtilities: {
    warnMegapixels: 30,
    strongMegapixels: 60,
    suggestSplit: false,
    note: 'Checked per image by resolution (megapixels).',
  },
  removeBackground: {
    warnMegapixels: 10,
    strongMegapixels: 25,
    suggestSplit: false,
    note: 'Preserves full original resolution by upscaling the mask; large images use more RAM.',
  },
  powerpointToPdf: {
    warnMB: 20,
    strongMB: 50,
    suggestSplit: false,
    note: 'Desktop uses local Microsoft Office or LibreOffice when installed; browser uses built-in engine.',
  },
  excelToPdf: {
    warnMB: 20,
    strongMB: 50,
    suggestSplit: false,
    note: 'Desktop uses local Microsoft Office or LibreOffice when installed; browser uses SheetJS + built-in engine.',
  },
  officeToPdf: {
    warnMB: 20,
    strongMB: 50,
    suggestSplit: false,
    note: 'Uses local docx-preview, SheetJS styled parsing, and bundled Noto/Liberation fonts.',
  },
};

export const ENCODE_FILE_LIMITS: ToolFileLimits = {
  warnMB: 20,
  strongMB: 50,
  suggestSplit: false,
  note: 'Chunked local encoding/decoding in a Web Worker. Base64 text is ~33% larger than the original file.',
};

export function getDeviceMemoryMultiplier(options?: {
  deviceMemory?: number;
  userAgent?: string;
  isTauri?: boolean;
}): number {
  if (options?.isTauri) {
    return TAURI_LIMIT_MULTIPLIER;
  }

  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number })
      : undefined;

  const mem =
    options && 'deviceMemory' in options ? options.deviceMemory : nav?.deviceMemory;

  if (typeof mem === 'number' && Number.isFinite(mem) && mem > 0) {
    if (mem <= 2) return 0.5;
    if (mem <= 4) return 0.75;
    if (mem >= 8) return 1;
    // Between 4 and 8 GB (e.g. 6 GB) -> conservative 0.75
    return 0.75;
  }

  const ua =
    options && 'userAgent' in options
      ? options.userAgent || ''
      : nav?.userAgent || '';

  if (/Mobi|Android|iPhone|iPad|iPod/i.test(ua)) {
    return 0.5;
  }
  return 1;
}

export function formatToolLimitSummary(toolId: ToolId): string {
  const cfg = TOOL_FILE_LIMITS[toolId];
  const parts: string[] = [];

  if (cfg.warnMB !== undefined) {
    const label = cfg.checkTotalSize ? 'total' : 'file';
    let s = `Warn ${cfg.warnMB} MB`;
    if (cfg.strongMB !== undefined) s += `, strong ${cfg.strongMB} MB`;
    if (cfg.hardMB !== undefined) s += `, max ${cfg.hardMB} MB`;
    parts.push(`${s} (${label})`);
  }
  if (cfg.warnPages !== undefined) {
    let s = `Warn ${cfg.warnPages} pages`;
    if (cfg.strongPages !== undefined) s += `, strong ${cfg.strongPages} pages`;
    parts.push(s);
  }
  if (cfg.warnCount !== undefined) {
    let s = `Warn ${cfg.warnCount} images`;
    if (cfg.strongCount !== undefined) s += `, strong ${cfg.strongCount} images`;
    parts.push(s);
  }
  if (cfg.warnMegapixels !== undefined) {
    let s = `Warn >${cfg.warnMegapixels} MP`;
    if (cfg.strongMegapixels !== undefined) s += `, strong >${cfg.strongMegapixels} MP`;
    parts.push(s);
  }
  return parts.join(' · ');
}

function round1(val: number): string {
  return val >= 100 ? `${Math.round(val)}` : val.toFixed(1);
}

const LEVEL_RANK: Record<FileLimitLevel, number> = {
  ok: 0,
  warn: 1,
  strong: 2,
  hard: 3,
};

export function checkFileLimits(
  toolId: ToolId | 'base64',
  files: FileLimitInputFile[],
  pageCount?: number,
  options?: FileLimitOptions,
): FileLimitResult {
  const cfg = toolId === 'base64' ? ENCODE_FILE_LIMITS : TOOL_FILE_LIMITS[toolId];
  const multiplier =
    options?.multiplierOverride ??
    getDeviceMemoryMultiplier({ isTauri: options?.isTauri });

  const totalBytes = files.reduce((sum, f) => sum + Math.max(0, f.sizeBytes), 0);
  const maxFileBytes = files.reduce((max, f) => Math.max(max, f.sizeBytes), 0);
  const totalMB = totalBytes / MB;
  const maxFileMB = maxFileBytes / MB;
  const checkMB = cfg.checkTotalSize ? totalMB : maxFileMB;

  let maxMegapixels = 0;
  for (const f of files) {
    if (f.width && f.height) {
      const mp = (f.width * f.height) / 1_000_000;
      if (mp > maxMegapixels) maxMegapixels = mp;
    }
  }

  const state: { level: FileLimitLevel } = { level: 'ok' };
  const reasons: string[] = [];

  const promote = (next: FileLimitLevel, reason: string) => {
    if (LEVEL_RANK[next] > LEVEL_RANK[state.level]) {
      state.level = next;
    }
    reasons.push(reason);
  };

  // Scale thresholds by device memory multiplier
  const hardMB = cfg.hardMB !== undefined ? cfg.hardMB * multiplier : undefined;
  const strongMB = cfg.strongMB !== undefined ? cfg.strongMB * multiplier : undefined;
  const warnMB = cfg.warnMB !== undefined ? cfg.warnMB * multiplier : undefined;
  const strongPages =
    cfg.strongPages !== undefined ? Math.max(1, Math.round(cfg.strongPages * multiplier)) : undefined;
  const warnPages =
    cfg.warnPages !== undefined ? Math.max(1, Math.round(cfg.warnPages * multiplier)) : undefined;
  const strongCount =
    cfg.strongCount !== undefined ? Math.max(1, Math.round(cfg.strongCount * multiplier)) : undefined;
  const warnCount =
    cfg.warnCount !== undefined ? Math.max(1, Math.round(cfg.warnCount * multiplier)) : undefined;
  const strongMP =
    cfg.strongMegapixels !== undefined ? cfg.strongMegapixels * multiplier : undefined;
  const warnMP =
    cfg.warnMegapixels !== undefined ? cfg.warnMegapixels * multiplier : undefined;

  if (hardMB !== undefined && checkMB > hardMB) {
    promote(
      'hard',
      `${cfg.checkTotalSize ? 'Total size' : 'File size'} is ${round1(checkMB)} MB, over the ${round1(hardMB)} MB limit for this device.`,
    );
  } else if (strongMB !== undefined && checkMB > strongMB) {
    promote(
      'strong',
      `${cfg.checkTotalSize ? 'Total size' : 'File size'} is ${round1(checkMB)} MB (very large for the browser).`,
    );
  } else if (warnMB !== undefined && checkMB > warnMB) {
    promote(
      'warn',
      `This file is large (${round1(checkMB)} MB).`,
    );
  }

  if (pageCount !== undefined && pageCount > 0) {
    if (strongPages !== undefined && pageCount > strongPages) {
      promote('strong', `${pageCount} pages is very heavy for in-browser processing.`);
    } else if (warnPages !== undefined && pageCount > warnPages) {
      promote('warn', `${pageCount} pages may take extra time and memory.`);
    }
  }

  if (files.length > 0 && (cfg.warnCount !== undefined || cfg.strongCount !== undefined)) {
    if (strongCount !== undefined && files.length > strongCount) {
      promote('strong', `${files.length} images is very large for one batch.`);
    } else if (warnCount !== undefined && files.length > warnCount) {
      promote('warn', `${files.length} images may take extra memory to combine.`);
    }
  }

  if (maxMegapixels > 0) {
    if (strongMP !== undefined && maxMegapixels > strongMP) {
      promote('strong', `Image resolution is ${round1(maxMegapixels)} MP (very large canvas).`);
    } else if (warnMP !== undefined && maxMegapixels > warnMP) {
      const extra = toolId === 'removeBackground' ? ' It will be downscaled automatically if needed.' : '';
      promote('warn', `Image resolution is ${round1(maxMegapixels)} MP.${extra}`);
    }
  }

  // Tool-specific option escalation rules
  if (toolId === 'pdfToImages' && options?.dpi && options.dpi > 200) {
    const pages = pageCount ?? 0;
    if (pages >= Math.max(10, Math.round(20 * multiplier))) {
      promote(
        'warn',
        `Rendering ${pages} pages at ${options.dpi} DPI uses a lot of memory in the browser.`,
      );
    } else if (pages === 0 && maxFileMB > (warnMB ?? 20) * 0.5) {
      promote(
        'warn',
        `${options.dpi} DPI rendering on a large PDF uses a lot of memory in the browser.`,
      );
    }
  }

  if (toolId === 'ocr') {
    const langCount = options?.ocrLanguageCount ?? 1;
    if (langCount > 1 && pageCount && pageCount >= Math.max(10, Math.round(15 * multiplier))) {
      promote(
        'warn',
        `Multi-language OCR on ${pageCount} pages typically takes ~1–3s+ per page.`,
      );
    }
  }

  const finalLevel: FileLimitLevel = state.level;
  const suggestSplit = Boolean(cfg.suggestSplit);
  let message = '';
  let suggestion = '';

  if (finalLevel === 'warn') {
    message = `${reasons.join(' ')} It may be slow or use a lot of memory in the browser. Close other tabs first.`;
    if (toolId === 'ocr' && !message.includes('1–3s')) {
      message += ' Expect ~1–3s per page.';
    }
    suggestion = suggestSplit
      ? 'Tip: Split the PDF into smaller chunks first, or use the Windows desktop app.'
      : 'Tip: Close other heavy tabs before processing.';
  } else if (finalLevel === 'strong') {
    message = `${reasons.join(' ')} Your browser may freeze or the tab may crash and unsaved work is lost.`;
    suggestion = suggestSplit
      ? 'Choose a smaller file, split the PDF first, or get the Windows app for daily large-file work.'
      : 'Choose a smaller file or get the Windows app for large files.';
  } else if (finalLevel === 'hard') {
    message = `${reasons.join(' ')} DropPDF refuses to start this job in the browser to avoid crashing your tab.`;
    suggestion = suggestSplit
      ? 'Split the PDF into smaller parts first, or get the Windows app.'
      : 'Choose a smaller file or get the Windows app.';
  }

  return {
    level: finalLevel,
    message,
    suggestion,
    totalMB,
    maxFileMB,
    pageCount,
    maxMegapixels: maxMegapixels > 0 ? maxMegapixels : undefined,
    multiplier,
    suggestSplit,
  };
}

/**
 * Detects browser/WASM/canvas out-of-memory errors and maps them to a clear,
 * actionable user-facing message.
 */
export function isOutOfMemoryError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof RangeError) return true;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('array buffer allocation failed') ||
    msg.includes('out of memory') ||
    msg.includes('oom') ||
    msg.includes('memory access out of bounds') ||
    msg.includes('cannot enlarge memory') ||
    msg.includes('allocation failed') ||
    msg.includes('maximum call stack') ||
    msg.includes('canvas area exceeds') ||
    msg.includes('invalid canvas') ||
    msg.includes('failed to create canvas') ||
    msg.includes('too large to allocate')
  );
}

export function formatFriendlyWorkerError(err: unknown): string {
  if (isOutOfMemoryError(err)) {
    return 'Not enough memory for this file in the browser. Close other tabs, split the file into smaller parts first, or use the Windows desktop app.';
  }
  return err instanceof Error ? err.message : 'PDF operation failed.';
}

export interface BigFileGuideRow {
  group: string;
  tools: string;
  comfortable: string;
  strongWarn: string;
  hardLimit: string;
  notes: string;
}

export const BIG_FILE_GUIDE_ROWS: BigFileGuideRow[] = [
  {
    group: 'Core PDF edits',
    tools: 'Merge, Split, Rotate, Reorder, Delete, Metadata, Page Numbers, Watermark, Flatten, Sign/Annotate',
    comfortable: `Up to ${TOOL_FILE_LIMITS.merge.warnMB} MB`,
    strongWarn: `${TOOL_FILE_LIMITS.merge.strongMB} MB`,
    hardLimit: `${TOOL_FILE_LIMITS.merge.hardMB} MB`,
    notes: 'Fast vector operations; scaled down on phones/low-RAM devices.',
  },
  {
    group: 'Compress PDF',
    tools: 'Compress PDF',
    comfortable: `Up to ${TOOL_FILE_LIMITS.compress.warnMB} MB / ${TOOL_FILE_LIMITS.compress.warnPages} pages`,
    strongWarn: `${TOOL_FILE_LIMITS.compress.strongMB} MB / ${TOOL_FILE_LIMITS.compress.strongPages} pages`,
    hardLimit: 'Soft warning',
    notes: 'Never returns a file larger than the original.',
  },
  {
    group: 'PDF to Images',
    tools: 'PDF to Images',
    comfortable: `Up to ${TOOL_FILE_LIMITS.pdfToImages.warnMB} MB / ${TOOL_FILE_LIMITS.pdfToImages.warnPages} pages`,
    strongWarn: `${TOOL_FILE_LIMITS.pdfToImages.strongMB} MB / ${TOOL_FILE_LIMITS.pdfToImages.strongPages} pages`,
    hardLimit: 'Soft warning',
    notes: 'DPI > 200 increases RAM usage sharply.',
  },
  {
    group: 'OCR',
    tools: 'OCR (Searchable PDF)',
    comfortable: `Up to ${TOOL_FILE_LIMITS.ocr.warnMB} MB / ${TOOL_FILE_LIMITS.ocr.warnPages} pages`,
    strongWarn: `${TOOL_FILE_LIMITS.ocr.strongMB} MB / ${TOOL_FILE_LIMITS.ocr.strongPages} pages`,
    hardLimit: 'Soft warning',
    notes: '~1–3 seconds per page locally.',
  },
  {
    group: 'Convert from PDF',
    tools: 'PDF to Word, PDF to Excel, Extract Text',
    comfortable: `Up to ${TOOL_FILE_LIMITS.pdfToWord.warnMB} MB / ${TOOL_FILE_LIMITS.pdfToWord.warnPages} pages`,
    strongWarn: `${TOOL_FILE_LIMITS.pdfToWord.strongMB} MB / ${TOOL_FILE_LIMITS.pdfToWord.strongPages} pages`,
    hardLimit: 'Soft warning',
    notes: 'Hybrid/Exact keep backgrounds behind editable text; scanned pages auto-trigger OCR.',
  },
  {
    group: 'Password Security',
    tools: 'Add Password, Remove Password',
    comfortable: `Up to ${TOOL_FILE_LIMITS.protect.warnMB} MB`,
    strongWarn: `${TOOL_FILE_LIMITS.protect.strongMB} MB`,
    hardLimit: `${TOOL_FILE_LIMITS.protect.hardMB} MB`,
    notes: 'Runs locally using qpdf WebAssembly.',
  },
  {
    group: 'Images to PDF',
    tools: 'Images to PDF',
    comfortable: `Up to ${TOOL_FILE_LIMITS.imagesToPdf.warnMB} MB / ${TOOL_FILE_LIMITS.imagesToPdf.warnCount} images`,
    strongWarn: `${TOOL_FILE_LIMITS.imagesToPdf.strongMB} MB / ${TOOL_FILE_LIMITS.imagesToPdf.strongCount} images`,
    hardLimit: 'Soft warning',
    notes: `Single image > ${TOOL_FILE_LIMITS.imagesToPdf.warnMegapixels} MP warns.`,
  },
  {
    group: 'Image Utilities',
    tools: 'Resize, Compress, Convert',
    comfortable: `Up to ${TOOL_FILE_LIMITS.imageUtilities.warnMegapixels} MP`,
    strongWarn: `${TOOL_FILE_LIMITS.imageUtilities.strongMegapixels} MP`,
    hardLimit: 'Soft warning',
    notes: 'Based on image pixel count.',
  },
  {
    group: 'Remove Background',
    tools: 'Remove Background',
    comfortable: `Up to ${TOOL_FILE_LIMITS.removeBackground.warnMegapixels} MP`,
    strongWarn: `${TOOL_FILE_LIMITS.removeBackground.strongMegapixels} MP`,
    hardLimit: 'Soft warning',
    notes: 'Mask upscaled onto original full-res pixels; optional quality packs.',
  },
  {
    group: 'Office to PDF',
    tools: 'PowerPoint / Excel / Word / CSV / TXT to PDF',
    comfortable: `Up to ${TOOL_FILE_LIMITS.officeToPdf.warnMB} MB`,
    strongWarn: `${TOOL_FILE_LIMITS.officeToPdf.strongMB} MB`,
    hardLimit: 'Soft warning',
    notes: 'Desktop uses local Microsoft Office or LibreOffice if available; browser uses built-in engine with bundled fonts.',
  },
];
