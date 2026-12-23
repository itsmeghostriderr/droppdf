import JSZip from 'jszip';

export type PdfToWordMode = 'auto' | 'editable' | 'hybrid' | 'exact' | 'plain';
export type PdfToWordResolvedMode = 'editable' | 'hybrid' | 'exact' | 'plain' | 'ocr';
export type OfficeToPdfMode = 'selectable' | 'exact';

export interface PageFidelityRow {
  page: number;
  modeUsed: string;
  sourceWords?: number;
  outputWords?: number;
  images?: number;
  tables?: number;
  similarityPct?: number;
  usedFallback?: boolean;
  ocrUsed?: boolean;
  note?: string;
}

export interface FidelityReport {
  kind: 'pdfToWord' | 'officeToPdf';
  totalPages: number;
  sourceWords?: number;
  outputWords?: number;
  imagesFound: number;
  imagesPlaced: number;
  tablesFound: number;
  pagesOcr?: number;
  backgroundImagesFound?: number;
  watermarksMovedToHeader?: number;
  fontsSubstituted?: string[];
  fallbackPages?: number[];
  avgSimilarityPct?: number;
  pages: PageFidelityRow[];
  warnings: string[];
}

export interface BundledFontChoice {
  file: string;
  familyLabel: string;
  substitutedFrom?: string;
}

export const BUNDLED_FONT_FILES = {
  sansRegular: '/fonts/NotoSans-Regular.ttf',
  sansBold: '/fonts/NotoSans-Bold.ttf',
  serifRegular: '/fonts/NotoSerif-Regular.ttf',
  serifBold: '/fonts/NotoSerif-Bold.ttf',
  gujRegular: '/fonts/NotoSansGujarati-Regular.ttf',
  gujBold: '/fonts/NotoSansGujarati-Bold.ttf',
  devaRegular: '/fonts/NotoSansDevanagari-Regular.ttf',
  devaBold: '/fonts/NotoSansDevanagari-Bold.ttf',
  libSansRegular: '/fonts/LiberationSans-Regular.ttf',
  libSansBold: '/fonts/LiberationSans-Bold.ttf',
  libSerifRegular: '/fonts/LiberationSerif-Regular.ttf',
  libSerifBold: '/fonts/LiberationSerif-Bold.ttf',
  libMonoRegular: '/fonts/LiberationMono-Regular.ttf',
  libMonoBold: '/fonts/LiberationMono-Bold.ttf',
} as const;

export function containsGujarati(text: string): boolean {
  return /[\u0A80-\u0AFF]/.test(text);
}

export function containsDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

export function containsComplexIndicScript(text: string): boolean {
  return containsGujarati(text) || containsDevanagari(text);
}

/**
 * Counts words across Latin, Gujarati, Hindi, and numeric tokens.
 */
export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Detects garbled PDF text encodings (broken ToUnicode CMap / replacement glyphs / PUA spam).
 */
export function detectGarbledText(text: string): boolean {
  const trimmed = text.replace(/\s+/g, '');
  if (trimmed.length < 12) return false;
  let bad = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (
      code === 0xfffd || // replacement char
      (code >= 0x0000 && code <= 0x001f) || // control chars
      (code >= 0xe000 && code <= 0xf8ff) // private use area
    ) {
      bad++;
    }
  }
  return bad / trimmed.length > 0.12;
}

/**
 * Maps PDF font names to clean Word font families with Gujarati/Hindi Unicode fallbacks.
 */
export function mapPdfFontToWord(pdfFontName: string, sampleText = ''): string {
  if (containsGujarati(sampleText)) {
    return 'Noto Sans Gujarati';
  }
  if (containsDevanagari(sampleText)) {
    return 'Noto Sans Devanagari';
  }
  const f = (pdfFontName || '').toLowerCase();
  if (f.includes('times') || f.includes('serif') || f.includes('georgia') || f.includes('garamond') || f.includes('palatino')) {
    return 'Times New Roman';
  }
  if (f.includes('courier') || f.includes('mono') || f.includes('consolas') || f.includes('fixed')) {
    return 'Courier New';
  }
  if (f.includes('calibri')) return 'Calibri';
  if (f.includes('arial') || f.includes('helvetica') || f.includes('sans')) {
    return 'Arial';
  }
  return 'Arial';
}

/**
 * Maps Office/CSS font family names to our locally bundled TTF fonts (for pdf-lib embedding).
 */
export function mapOfficeFontToBundled(
  cssFontFamily: string,
  bold: boolean,
  sampleText = '',
): BundledFontChoice {
  const raw = (cssFontFamily || '').split(',')[0].replace(/['"]/g, '').trim();
  const lower = raw.toLowerCase();

  if (containsGujarati(sampleText)) {
    return {
      file: bold ? BUNDLED_FONT_FILES.gujBold : BUNDLED_FONT_FILES.gujRegular,
      familyLabel: 'Noto Sans Gujarati',
      substitutedFrom: raw && !lower.includes('noto') ? `${raw} → Noto Sans Gujarati` : undefined,
    };
  }
  if (containsDevanagari(sampleText)) {
    return {
      file: bold ? BUNDLED_FONT_FILES.devaBold : BUNDLED_FONT_FILES.devaRegular,
      familyLabel: 'Noto Sans Devanagari',
      substitutedFrom: raw && !lower.includes('noto') ? `${raw} → Noto Sans Devanagari` : undefined,
    };
  }
  if (lower.includes('courier') || lower.includes('consolas') || lower.includes('mono')) {
    return {
      file: bold ? BUNDLED_FONT_FILES.libMonoBold : BUNDLED_FONT_FILES.libMonoRegular,
      familyLabel: 'Liberation Mono',
      substitutedFrom: raw && !lower.includes('liberation') ? `${raw} → Liberation Mono` : undefined,
    };
  }
  if (lower.includes('times') || lower.includes('georgia') || lower.includes('serif')) {
    return {
      file: bold ? BUNDLED_FONT_FILES.libSerifBold : BUNDLED_FONT_FILES.libSerifRegular,
      familyLabel: 'Liberation Serif',
      substitutedFrom: raw && !lower.includes('liberation') ? `${raw} → Liberation Serif` : undefined,
    };
  }
  if (lower.includes('calibri') || lower.includes('arial') || lower.includes('helvetica')) {
    return {
      file: bold ? BUNDLED_FONT_FILES.libSansBold : BUNDLED_FONT_FILES.libSansRegular,
      familyLabel: 'Liberation Sans',
      substitutedFrom: raw && !lower.includes('liberation') ? `${raw} → Liberation Sans` : undefined,
    };
  }
  return {
    file: bold ? BUNDLED_FONT_FILES.sansBold : BUNDLED_FONT_FILES.sansRegular,
    familyLabel: 'Noto Sans',
    substitutedFrom: raw && !lower.includes('noto') ? `${raw} → Noto Sans` : undefined,
  };
}

export interface PageClassificationInput {
  wordCount: number;
  garbledText: boolean;
  hasBackgroundFillOrShapes: boolean;
  imageCount: number;
  hasWatermark: boolean;
  columnCount: number;
  hasComplexTable: boolean;
  requestedMode: PdfToWordMode;
}

/**
 * Decides the best conversion strategy for a single PDF page.
 */
export function classifyPdfPageMode(input: PageClassificationInput): PdfToWordResolvedMode {
  if (input.wordCount < 3 || input.garbledText) {
    return 'ocr';
  }
  if (input.requestedMode !== 'auto') {
    return input.requestedMode;
  }
  if (
    input.hasBackgroundFillOrShapes ||
    input.imageCount > 0 ||
    input.hasWatermark ||
    input.columnCount > 1 ||
    input.hasComplexTable
  ) {
    return 'hybrid';
  }
  return 'editable';
}

/**
 * Detects strings that repeat on most pages (watermarks, headers, footers, page numbers).
 */
export function detectRepeatedPageElements(pageLines: string[][]): {
  headers: Set<string>;
  footers: Set<string>;
  watermarks: Set<string>;
} {
  const pageCount = pageLines.length;
  const headers = new Set<string>();
  const footers = new Set<string>();
  const watermarks = new Set<string>();
  if (pageCount < 2) return { headers, footers, watermarks };

  const threshold = Math.max(2, Math.ceil(pageCount * 0.6));
  const counts = new Map<string, number>();

  for (const lines of pageLines) {
    const unique = new Set(lines.map((l) => l.trim()).filter((l) => l.length >= 2 && l.length <= 100));
    for (const s of unique) {
      counts.set(s, (counts.get(s) || 0) + 1);
    }
  }

  for (const [text, cnt] of counts.entries()) {
    if (cnt < threshold) continue;
    const upper = text.toUpperCase();
    if (
      upper.includes('CONFIDENTIAL') ||
      upper.includes('DRAFT') ||
      upper.includes('SAMPLE') ||
      upper.includes('WATERMARK') ||
      upper.includes('DO NOT COPY')
    ) {
      watermarks.add(text);
    } else if (/^page\s+\d+/i.test(text) || /^\d+\s*\/\s*\d+$/.test(text)) {
      footers.add(text);
    } else {
      headers.add(text);
    }
  }
  return { headers, footers, watermarks };
}

/**
 * Normalizes a string into safe RGB hex ("RRGGBB") for Word OOXML.
 */
export function normalizeHex6(color: string | undefined, fallback = '1B2A2A'): string {
  if (!color) return fallback;
  const c = color.trim();
  if (c.startsWith('#')) {
    const h = c.slice(1);
    if (h.length === 3) {
      return `${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`.toUpperCase();
    }
    if (h.length >= 6) return h.slice(0, 6).toUpperCase();
  }
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (m) {
    return [m[1], m[2], m[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return fallback;
}

/**
 * Inspects a generated .docx archive (useful in unit tests and fidelity word-count checks).
 */
export async function inspectDocxArchive(docxBytes: Uint8Array): Promise<{
  documentXml: string;
  headerXml: string;
  textContent: string;
  wordCount: number;
  mediaCount: number;
  hasBehindDocImage: boolean;
  hasTable: boolean;
  hasFrameOrTextBox: boolean;
}> {
  const zip = await JSZip.loadAsync(docxBytes);
  const documentXml = (await zip.file('word/document.xml')?.async('string')) || '';
  const headerFiles = Object.keys(zip.files).filter(
    (k) => k.startsWith('word/header') && k.endsWith('.xml'),
  );
  const headerParts = await Promise.all(
    headerFiles.map((k) => zip.file(k)?.async('string') || Promise.resolve('')),
  );
  const headerXml = headerParts.join('\n');
  const mediaCount = Object.keys(zip.files).filter((k) => k.startsWith('word/media/')).length;

  const textMatches = Array.from((documentXml + '\n' + headerXml).matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g));
  const textContent = textMatches
    .map((m) =>
      m[1]
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'"),
    )
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    documentXml,
    headerXml,
    textContent,
    wordCount: countWords(textContent),
    mediaCount,
    hasBehindDocImage:
      documentXml.includes('behindDoc="1"') || documentXml.includes('behindDoc="true"'),
    hasTable: documentXml.includes('<w:tbl'),
    hasFrameOrTextBox:
      documentXml.includes('<w:framePr') || documentXml.includes('<w:txbxContent'),
  };
}
