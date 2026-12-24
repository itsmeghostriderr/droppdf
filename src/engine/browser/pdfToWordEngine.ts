import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import JSZip from 'jszip';
import type * as pdfjsLib from 'pdfjs-dist';
import type {
  EngineContext,
  EngineFileInput,
  EngineResult,
  PdfToWordOptions,
} from '../types';
import {
  classifyPdfPageMode,
  countWords,
  detectGarbledText,
  detectRepeatedPageElements,
  inspectDocxArchive,
  mapPdfFontToWord,
  normalizeHex6,
  type FidelityReport,
  type PageFidelityRow,
  type PdfToWordMode,
  type PdfToWordResolvedMode,
} from '../../utils/docConversionHelpers';
import { compareCanvasesSimilarity } from '../../utils/visualDiff';
import { checkAborted, stripExtension } from './pdfLibOps';

async function packDocxToBytes(doc: Document): Promise<Uint8Array> {
  if (typeof window === 'undefined' && typeof Packer.toBuffer === 'function') {
    const buf = await Packer.toBuffer(doc);
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}

const PT_TO_TWIP = 20;
const PT_TO_EMU = 12700;
const MAX_BG_BYTES_PER_PAGE = 2.5 * 1024 * 1024; // 2.5 MB soft cap per page

export interface RichTextRun {
  str: string;
  x: number; // pt from left
  y: number; // pt from top (baseline-adjusted)
  width: number;
  height: number;
  fontSize: number;
  fontName: string;
  wordFont: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  colorHex: string;
  rotationDeg: number;
}

export interface DetectedImageBox {
  x: number;
  y: number;
  width: number;
  height: number;
  croppedBytes?: Uint8Array;
  mimeType?: 'image/png' | 'image/jpeg';
}

export interface DetectedLink {
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExtractedPdfPage {
  pageNumber: number;
  widthPt: number;
  heightPt: number;
  runs: RichTextRun[];
  imageCount: number;
  imageBoxes: DetectedImageBox[];
  shapeCount: number;
  hasBackgroundFillOrShapes: boolean;
  links: DetectedLink[];
  backgroundBytes?: Uint8Array;
  backgroundMime?: 'image/png' | 'image/jpeg';
  sourceWords: number;
  plainText: string;
  garbledText: boolean;
  columnCount: number;
  hasComplexTable: boolean;
}

export interface TextLineGroup {
  y: number;
  xMin: number;
  xMax: number;
  maxFont: number;
  height: number;
  runs: RichTextRun[];
  text: string;
  alignment: 'left' | 'center' | 'right' | 'justify';
  bold: boolean;
  italic: boolean;
  colorHex: string;
  wordFont: string;
}

export interface DetectedTable {
  startLineIdx: number;
  endLineIdx: number;
  rows: string[][];
  colWidthsPt: number[];
  hasHeaderShade: boolean;
}

export interface BuildDocxOptions {
  requestedMode: PdfToWordMode;
  perPageModes?: Record<number, PdfToWordMode>;
  preserveHeadings: boolean;
  keepImagesSeparate: boolean;
  keepScanImage: boolean;
  ocrTextByPage?: Map<number, string>;
  /** Optional hook for tests or pre-rendered pages. */
  backgroundOverride?: Map<number, { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' }>;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeXmlText(value: string): string {
  // Strip invalid XML 1.0 control characters while preserving tabs/newlines
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}

function multiplyMatrix(a: number[], b: number[]): number[] {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function rgbArgsToHex(args: unknown[]): string {
  if (!args || args.length === 0) return '1B2A2A';
  if (args.length === 1 && typeof args[0] === 'number') {
    const g = Math.round(Math.max(0, Math.min(1, args[0])) * 255);
    const h = g.toString(16).padStart(2, '0').toUpperCase();
    return `${h}${h}${h}`;
  }
  if (args.length >= 3 && typeof args[0] === 'number' && typeof args[1] === 'number' && typeof args[2] === 'number') {
    const maxVal = Math.max(args[0], args[1], args[2]);
    const scale = maxVal > 1 ? 1 : 255;
    return [args[0], args[1], args[2]]
      .map((v) => Math.max(0, Math.min(255, Math.round(v * scale))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return '1B2A2A';
}

function isFontBold(name: string): boolean {
  return /bold|black|heavy|semibold|demi|medi|-b\b/i.test(name);
}

function isFontItalic(name: string): boolean {
  return /italic|oblique|-i\b|slant/i.test(name);
}

/**
 * Groups text runs on a page into visually ordered horizontal lines, handling 2-column reading order.
 */
export function groupRunsIntoLines(
  runs: RichTextRun[],
  pageWidthPt: number,
  respectColumns = true,
): { lines: TextLineGroup[]; columnCount: number } {
  if (runs.length === 0) return { lines: [], columnCount: 1 };

  const midX = pageWidthPt * 0.5;
  const leftRuns = runs.filter((r) => r.x + r.width < midX - 6);
  const rightRuns = runs.filter((r) => r.x > midX + 6);
  const spanningRuns = runs.filter((r) => !(r.x + r.width < midX - 6) && !(r.x > midX + 6));

  // Detect true 2-column layout when both halves hold substantial independent text
  const isTwoCol =
    respectColumns &&
    leftRuns.length >= 4 &&
    rightRuns.length >= 4 &&
    spanningRuns.length < Math.min(leftRuns.length, rightRuns.length) * 0.8;

  const clusterLines = (subset: RichTextRun[]): TextLineGroup[] => {
    const sorted = subset.slice().sort((a, b) => a.y - b.y || a.x - b.x);
    const groups: RichTextRun[][] = [];
    for (const r of sorted) {
      const last = groups[groups.length - 1];
      if (!last || Math.abs(r.y - last[0].y) > Math.max(4, Math.min(r.fontSize, last[0].fontSize) * 0.45)) {
        groups.push([r]);
      } else {
        last.push(r);
      }
    }

    return groups
      .map((g) => {
        g.sort((a, b) => a.x - b.x);
        const xMin = Math.min(...g.map((i) => i.x));
        const xMax = Math.max(...g.map((i) => i.x + i.width));
        const maxFont = Math.max(...g.map((i) => i.fontSize));
        const height = Math.max(...g.map((i) => i.height || i.fontSize));
        const y = g.reduce((s, i) => s + i.y, 0) / g.length;

        // Join runs with natural spacing based on horizontal gaps
        let text = '';
        for (let i = 0; i < g.length; i++) {
          const cur = g[i];
          if (i > 0) {
            const prev = g[i - 1];
            const gap = cur.x - (prev.x + prev.width);
            if (gap > Math.max(1.5, cur.fontSize * 0.14) && !text.endsWith(' ') && !cur.str.startsWith(' ')) {
              text += ' ';
            }
          }
          text += cur.str;
        }
        text = text.replace(/\s+/g, ' ').trim();

        const centerX = (xMin + xMax) / 2;
        const lineW = xMax - xMin;
        let alignment: 'left' | 'center' | 'right' | 'justify' = 'left';
        if (lineW > pageWidthPt * 0.72 && g.length >= 4) {
          alignment = 'justify';
        } else if (xMin > pageWidthPt * 0.14 && Math.abs(centerX - pageWidthPt / 2) < pageWidthPt * 0.08) {
          alignment = 'center';
        } else if (xMin > pageWidthPt * 0.52 && pageWidthPt - xMax < pageWidthPt * 0.16) {
          alignment = 'right';
        }

        const primary = g[0];
        return {
          y,
          xMin,
          xMax,
          maxFont,
          height,
          runs: g,
          text,
          alignment,
          bold: g.every((i) => i.bold),
          italic: g.every((i) => i.italic),
          colorHex: primary.colorHex,
          wordFont: mapPdfFontToWord(primary.fontName, text),
        };
      })
      .filter((l) => l.text.length > 0);
  };

  if (isTwoCol) {
    // Keep top spanning title/header above columns, then left column, then right column, then bottom spanning
    const colTopY = Math.min(
      ...leftRuns.map((r) => r.y),
      ...rightRuns.map((r) => r.y),
    );
    const colBotY = Math.max(
      ...leftRuns.map((r) => r.y),
      ...rightRuns.map((r) => r.y),
    );
    const topSpan = spanningRuns.filter((r) => r.y < colTopY - 4);
    const botSpan = spanningRuns.filter((r) => r.y > colBotY + 4);
    const midSpan = spanningRuns.filter((r) => r.y >= colTopY - 4 && r.y <= colBotY + 4);
    return {
      lines: [
        ...clusterLines(topSpan),
        ...clusterLines(leftRuns),
        ...clusterLines([...midSpan, ...rightRuns]),
        ...clusterLines(botSpan),
      ],
      columnCount: 2,
    };
  }

  return { lines: clusterLines(runs), columnCount: 1 };
}

/**
 * Splits a single line group into cells when runs have wide horizontal gaps (table row detection).
 */
function splitLineIntoCells(line: TextLineGroup, minGapPt = 16): Array<{ text: string; x: number }> {
  const cells: Array<{ text: string; x: number }> = [];
  let curText = '';
  let curX = line.runs[0]?.x ?? 0;

  for (let i = 0; i < line.runs.length; i++) {
    const r = line.runs[i];
    if (i === 0) {
      curText = r.str;
      curX = r.x;
      continue;
    }
    const prev = line.runs[i - 1];
    const gap = r.x - (prev.x + prev.width);
    if (gap >= minGapPt) {
      if (curText.trim()) cells.push({ text: curText.trim(), x: curX });
      curText = r.str;
      curX = r.x;
    } else {
      curText += (gap > 1.5 && !curText.endsWith(' ') && !r.str.startsWith(' ') ? ' ' : '') + r.str;
    }
  }
  if (curText.trim()) cells.push({ text: curText.trim(), x: curX });
  return cells;
}

/**
 * Detects simple table blocks across consecutive multi-column lines.
 */
export function detectSimpleTables(lines: TextLineGroup[], pageWidthPt: number): DetectedTable[] {
  const tables: DetectedTable[] = [];
  let i = 0;
  while (i < lines.length) {
    const firstCells = splitLineIntoCells(lines[i]);
    if (firstCells.length >= 2 && firstCells.length <= 8) {
      let j = i + 1;
      const candidateRows: Array<Array<{ text: string; x: number }>> = [firstCells];
      while (j < lines.length) {
        const nextCells = splitLineIntoCells(lines[j]);
        const gapY = lines[j].y - lines[j - 1].y;
        if (nextCells.length >= 2 && nextCells.length <= 8 && gapY <= lines[j].maxFont * 3.2) {
          candidateRows.push(nextCells);
          j++;
        } else {
          break;
        }
      }

      if (candidateRows.length >= 2) {
        // Build shared column anchors by clustering X coordinates
        const allX = candidateRows.flatMap((row) => row.map((c) => c.x)).sort((a, b) => a - b);
        const anchors: number[] = [];
        for (const x of allX) {
          if (anchors.length === 0 || x - anchors[anchors.length - 1] > 26) {
            anchors.push(x);
          }
        }
        const numCols = Math.max(2, Math.min(8, anchors.length));
        const normalizedRows = candidateRows.map((row) => {
          const out = new Array<string>(numCols).fill('');
          for (const c of row) {
            let bestIdx = 0;
            let bestDist = Infinity;
            for (let k = 0; k < Math.min(numCols, anchors.length); k++) {
              const d = Math.abs(c.x - anchors[k]);
              if (d < bestDist) {
                bestDist = d;
                bestIdx = k;
              }
            }
            out[bestIdx] = out[bestIdx] ? `${out[bestIdx]} ${c.text}` : c.text;
          }
          return out;
        });

        const totalTableW = Math.max(240, pageWidthPt - 96);
        const colWidthsPt = new Array<number>(numCols).fill(totalTableW / numCols);
        tables.push({
          startLineIdx: i,
          endLineIdx: j - 1,
          rows: normalizedRows,
          colWidthsPt,
          hasHeaderShade: candidateRows.length >= 2,
        });
        i = j;
        continue;
      }
    }
    i++;
  }
  return tables;
}

/**
 * Extracts text runs, style hints, image boxes, vector shape counts, and links from a pdf.js page.
 */
async function extractRichPageData(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
): Promise<ExtractedPdfPage> {
  const page = await pdfDoc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const textContent = await page.getTextContent();
  const styles = (textContent.styles || {}) as Record<string, { fontFamily?: string; ascent?: number; descent?: number }>;

  // Walk operator list to inspect images, vector shapes, backgrounds, and text fill colors
  let imageCount = 0;
  let shapeCount = 0;
  let hasBackgroundFillOrShapes = false;
  const imageBoxes: DetectedImageBox[] = [];
  const textColors: string[] = [];

  try {
    const pdfjsLibMod = await import('pdfjs-dist');
    const ops = await page.getOperatorList();
    const OPS = pdfjsLibMod.OPS;
    const ctmStack: number[][] = [];
    let ctm = [1, 0, 0, 1, 0, 0];
    let currentFillHex = '1B2A2A';

    for (let i = 0; i < ops.fnArray.length; i++) {
      const fn = ops.fnArray[i];
      const args = ops.argsArray[i] as unknown[];

      if (fn === OPS.save) {
        ctmStack.push(ctm.slice());
      } else if (fn === OPS.restore) {
        ctm = ctmStack.pop() || [1, 0, 0, 1, 0, 0];
      } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
        ctm = multiplyMatrix(ctm, args as number[]);
      } else if (fn === OPS.setFillRGBColor || fn === OPS.setFillGray) {
        currentFillHex = rgbArgsToHex(args);
      } else if (
        fn === OPS.fill ||
        fn === OPS.eoFill ||
        fn === OPS.fillStroke ||
        fn === OPS.eoFillStroke ||
        fn === OPS.stroke ||
        fn === OPS.closeStroke
      ) {
        shapeCount++;
        hasBackgroundFillOrShapes = true;
      } else if (
        fn === OPS.paintImageXObject ||
        fn === OPS.paintInlineImageXObject ||
        fn === OPS.paintImageMaskXObject
      ) {
        imageCount++;
        hasBackgroundFillOrShapes = true;
        // Image unit square [0,0]..[1,1] mapped through CTM
        const x0 = ctm[4];
        const y0 = ctm[5];
        const w = Math.hypot(ctm[0], ctm[1]);
        const h = Math.hypot(ctm[2], ctm[3]);
        if (w >= 8 && h >= 8) {
          imageBoxes.push({
            x: Math.max(0, x0),
            y: Math.max(0, viewport.height - (y0 + h)),
            width: Math.min(viewport.width, w),
            height: Math.min(viewport.height, h),
          });
        }
      } else if (fn === OPS.showText || fn === OPS.showSpacedText || fn === OPS.nextLineShowText) {
        textColors.push(currentFillHex);
      }
    }
  } catch {
    // Non-fatal: continue with text extraction even if operator list fails on quirky PDFs
  }

  // Extract annotations (hyperlinks)
  const links: DetectedLink[] = [];
  try {
    const annots = await page.getAnnotations();
    for (const a of annots) {
      if (a.subtype === 'Link' && a.url && Array.isArray(a.rect) && a.rect.length === 4) {
        const [x1, y1, x2, y2] = a.rect as number[];
        links.push({
          url: String(a.url),
          x: x1,
          y: viewport.height - y2,
          width: Math.max(1, x2 - x1),
          height: Math.max(1, y2 - y1),
        });
      }
    }
  } catch {
    // Ignore annotation errors
  }

  const runs: RichTextRun[] = [];
  let colorCursor = 0;

  for (const raw of textContent.items) {
    if (!('str' in raw)) continue;
    const str = sanitizeXmlText(raw.str || '');
    if (!str.trim()) continue;
    const tx = raw.transform as number[];
    const fontSize = Math.max(4, Math.hypot(tx[0], tx[1]) || Math.abs(tx[3]) || 11);
    const rotationDeg = Math.round((Math.atan2(tx[1], tx[0]) * 180) / Math.PI);
    const styleInfo = styles[raw.fontName || ''] || {};
    const fontName = raw.fontName || styleInfo.fontFamily || 'Helvetica';
    const bold = isFontBold(fontName) || isFontBold(styleInfo.fontFamily || '');
    const italic = isFontItalic(fontName) || isFontItalic(styleInfo.fontFamily || '');
    const colorHex = textColors[colorCursor] || '1B2A2A';
    colorCursor++;

    runs.push({
      str,
      x: Math.max(0, tx[4]),
      y: Math.max(0, viewport.height - tx[5] - fontSize * 0.85),
      width: Math.max(1, raw.width || str.length * fontSize * 0.5),
      height: Math.max(fontSize, raw.height || fontSize),
      fontSize,
      fontName,
      wordFont: mapPdfFontToWord(fontName, str),
      bold,
      italic,
      underline: false,
      colorHex: normalizeHex6(colorHex.startsWith('#') ? colorHex : `#${colorHex}`, '1B2A2A'),
      rotationDeg,
    });
  }

  const plainText = runs.map((r) => r.str).join(' ');
  const { lines, columnCount } = groupRunsIntoLines(runs, viewport.width);
  const tables = detectSimpleTables(lines, viewport.width);
  const hasComplexTable = tables.some((t) => t.rows.length > 0 && t.rows[0].length >= 4);

  page.cleanup();
  return {
    pageNumber,
    widthPt: viewport.width,
    heightPt: viewport.height,
    runs,
    imageCount,
    imageBoxes,
    shapeCount,
    hasBackgroundFillOrShapes: hasBackgroundFillOrShapes || shapeCount > 1,
    links,
    sourceWords: countWords(plainText),
    plainText,
    garbledText: detectGarbledText(plainText),
    columnCount,
    hasComplexTable,
  };
}

/**
 * Browser-only: renders a PDF page at 150 DPI with text drawing operators suppressed
 * so photos, fills, gradients, lines, borders, vector shapes, logos, stamps, and watermarks
 * remain crisp in the background layer with zero baked-in text.
 */
async function renderBackgroundLayerNoText(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  hasPhotos: boolean,
): Promise<{ bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' }> {
  const page = await pdfDoc.getPage(pageNumber);
  const scale = 150 / 72; // 150 DPI
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize background canvas context.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const origFillText = ctx.fillText;
  const origStrokeText = ctx.strokeText;
  ctx.fillText = () => {};
  ctx.strokeText = () => {};

  try {
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  } finally {
    ctx.fillText = origFillText;
    ctx.strokeText = origStrokeText;
    page.cleanup();
  }

  const { canvasToBytes } = await import('./pdfjsHelper');
  let mime: 'image/png' | 'image/jpeg' = hasPhotos ? 'image/jpeg' : 'image/png';
  let bytes = await canvasToBytes(canvas, mime, hasPhotos ? 0.84 : 0.92);

  // Soft-cap background payload per page so massive PDFs don't bloat the .docx
  if (bytes.byteLength > MAX_BG_BYTES_PER_PAGE) {
    mime = 'image/jpeg';
    bytes = await canvasToBytes(canvas, 'image/jpeg', 0.72);
  }
  return { bytes, mime };
}

/**
 * Browser-only: crops detected embedded image boxes from a high-DPI full render.
 */
async function cropImageBoxesFromPage(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  boxes: DetectedImageBox[],
): Promise<DetectedImageBox[]> {
  if (boxes.length === 0) return [];
  const { canvasToBytes, renderPdfPageToCanvas } = await import('./pdfjsHelper');
  const scale = 2; // 144 DPI crisp crop
  const rendered = await renderPdfPageToCanvas(pdfDoc, pageNumber, scale);
  const out: DetectedImageBox[] = [];

  for (const box of boxes.slice(0, 12)) {
    const sx = Math.max(0, Math.floor(box.x * scale));
    const sy = Math.max(0, Math.floor(box.y * scale));
    const sw = Math.max(8, Math.min(rendered.width - sx, Math.ceil(box.width * scale)));
    const sh = Math.max(8, Math.min(rendered.height - sy, Math.ceil(box.height * scale)));
    if (sw < 12 || sh < 12) continue;

    const crop = document.createElement('canvas');
    crop.width = sw;
    crop.height = sh;
    const cctx = crop.getContext('2d');
    if (!cctx) continue;
    cctx.drawImage(rendered, sx, sy, sw, sh, 0, 0, sw, sh);
    const bytes = await canvasToBytes(crop, 'image/png', 0.92);
    out.push({ ...box, croppedBytes: bytes, mimeType: 'image/png' });
  }
  return out;
}

function buildAlignment(a: TextLineGroup['alignment']): (typeof AlignmentType)[keyof typeof AlignmentType] {
  if (a === 'center') return AlignmentType.CENTER;
  if (a === 'right') return AlignmentType.RIGHT;
  if (a === 'justify') return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

function buildPositionedFrameXml(
  text: string,
  opts: {
    xPt: number;
    yPt: number;
    wPt: number;
    hPt: number;
    pageWidthPt: number;
    font: string;
    fontSizePt: number;
    bold: boolean;
    italic: boolean;
    underline: boolean;
    colorHex: string;
    align: 'left' | 'center' | 'right' | 'justify';
  },
): string {
  const xTwip = Math.max(0, Math.round(opts.xPt * PT_TO_TWIP));
  const yTwip = Math.max(0, Math.round(opts.yPt * PT_TO_TWIP));
  // Add small width headroom so Word never wraps single-line text unpredictably
  const maxWidthTwip = Math.max(400, Math.round((opts.pageWidthPt - opts.xPt) * PT_TO_TWIP));
  const wTwip = Math.min(maxWidthTwip, Math.max(400, Math.round((opts.wPt * 1.18 + 14) * PT_TO_TWIP)));
  const hTwip = Math.max(180, Math.round((opts.hPt * 1.12 + 4) * PT_TO_TWIP));
  const lineTwip = Math.max(140, Math.round(opts.fontSizePt * 1.12 * PT_TO_TWIP));
  const szHalfPt = Math.max(10, Math.round(opts.fontSizePt * 2));
  const jc = opts.align === 'justify' ? 'both' : opts.align;
  const safeFont = escapeXml(opts.font);
  const safeColor = normalizeHex6(`#${opts.colorHex}`, '1B2A2A');

  return `<w:p>` +
    `<w:pPr>` +
    `<w:framePr w:w="${wTwip}" w:h="${hTwip}" w:hRule="atLeast" w:wrap="notBeside" w:vAnchor="page" w:hAnchor="page" w:x="${xTwip}" w:y="${yTwip}"/>` +
    `<w:spacing w:before="0" w:after="0" w:line="${lineTwip}" w:lineRule="exact"/>` +
    `<w:jc w:val="${jc}"/>` +
    `</w:pPr>` +
    `<w:r>` +
    `<w:rPr>` +
    `<w:rFonts w:ascii="${safeFont}" w:hAnsi="${safeFont}" w:cs="${safeFont}" w:eastAsia="${safeFont}"/>` +
    (opts.bold ? '<w:b/><w:bCs/>' : '') +
    (opts.italic ? '<w:i/><w:iCs/>' : '') +
    (opts.underline ? '<w:u w:val="single"/>' : '') +
    `<w:color w:val="${safeColor}"/>` +
    `<w:sz w:val="${szHalfPt}"/><w:szCs w:val="${szHalfPt}"/>` +
    `</w:rPr>` +
    `<w:t xml:space="preserve">${escapeXml(sanitizeXmlText(text))}</w:t>` +
    `</w:r>` +
    `</w:p>`;
}

function buildBehindDocImageXml(
  rId: string,
  docPrId: number,
  pageNumber: number,
  widthPt: number,
  heightPt: number,
  ext: string,
): string {
  const cx = Math.max(1, Math.round(widthPt * PT_TO_EMU));
  const cy = Math.max(1, Math.round(heightPt * PT_TO_EMU));
  return `<w:p>` +
    `<w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr>` +
    `<w:r><w:drawing>` +
    `<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="0" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1">` +
    `<wp:simplePos x="0" y="0"/>` +
    `<wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH>` +
    `<wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV>` +
    `<wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:wrapNone/>` +
    `<wp:docPr id="${docPrId}" name="PageBackground${pageNumber}"/>` +
    `<wp:cNvGraphicFramePr/>` +
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
    `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:nvPicPr><pic:cNvPr id="${docPrId}" name="bg_page_${pageNumber}.${ext}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    `</pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r></w:p>`;
}

interface HybridPageInjection {
  pageIndex: number;
  widthPt: number;
  heightPt: number;
  backgroundBytes?: Uint8Array;
  backgroundMime?: 'image/png' | 'image/jpeg';
  frameXmlBlocks: string[];
  markerToken: string;
}

/**
 * Post-processes the generated .docx ZIP to inject standards-compliant behind-the-text
 * background images (behindDoc="1") and exact-coordinate <w:framePr> text blocks.
 */
async function injectHybridOoxml(
  baseDocxBytes: Uint8Array,
  injections: HybridPageInjection[],
): Promise<Uint8Array> {
  if (injections.length === 0) return baseDocxBytes;

  const zip = await JSZip.loadAsync(baseDocxBytes);
  let docXml = (await zip.file('word/document.xml')?.async('string')) || '';
  let relsXml = (await zip.file('word/_rels/document.xml.rels')?.async('string')) || '';
  let contentTypesXml = (await zip.file('[Content_Types].xml')?.async('string')) || '';

  // Ensure drawing/anchor XML namespaces exist on <w:document ...>
  const ensureNs = (prefix: string, uri: string) => {
    if (!docXml.includes(`xmlns:${prefix}=`)) {
      docXml = docXml.replace(/<w:document\b/, `<w:document xmlns:${prefix}="${uri}"`);
    }
  };
  ensureNs('wp', 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing');
  ensureNs('a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
  ensureNs('pic', 'http://schemas.openxmlformats.org/drawingml/2006/picture');
  ensureNs('r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships');

  // Ensure image Default Content-Types exist
  const ensureContentType = (ext: string, mime: string) => {
    if (!contentTypesXml.includes(`Extension="${ext}"`)) {
      contentTypesXml = contentTypesXml.replace(
        '</Types>',
        `<Default Extension="${ext}" ContentType="${mime}"/></Types>`,
      );
    }
  };

  let nextRelNum = 100;
  let nextDocPrId = 500;

  for (const inj of injections) {
    let replacement = '';
    if (inj.backgroundBytes && inj.backgroundBytes.byteLength > 0) {
      const isJpg = inj.backgroundMime === 'image/jpeg';
      const ext = isJpg ? 'jpeg' : 'png';
      ensureContentType(ext, isJpg ? 'image/jpeg' : 'image/png');
      const mediaPath = `word/media/bg_page_${inj.pageIndex + 1}.${ext}`;
      zip.file(mediaPath, inj.backgroundBytes);

      const rId = `rIdDropBg${nextRelNum++}`;
      relsXml = relsXml.replace(
        '</Relationships>',
        `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/bg_page_${inj.pageIndex + 1}.${ext}"/></Relationships>`,
      );
      replacement += buildBehindDocImageXml(
        rId,
        nextDocPrId++,
        inj.pageIndex + 1,
        inj.widthPt,
        inj.heightPt,
        ext,
      );
    }
    replacement += inj.frameXmlBlocks.join('');

    // Replace the placeholder <w:p> containing markerToken
    const markerRegex = new RegExp(`<w:p\\b[^>]*>(?:(?!<\\/w:p>).)*${inj.markerToken}(?:(?!<\\/w:p>).)*<\\/w:p>`, 's');
    docXml = docXml.replace(markerRegex, replacement);
  }

  zip.file('word/document.xml', docXml);
  zip.file('word/_rels/document.xml.rels', relsXml);
  zip.file('[Content_Types].xml', contentTypesXml);
  const out = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  return out;
}

/**
 * Pure core builder: works in BOTH Browser and Node unit tests.
 */
export async function buildDocxFromExtractedPages(
  pages: ExtractedPdfPage[],
  options: BuildDocxOptions,
): Promise<{
  docxBytes: Uint8Array;
  pageRows: PageFidelityRow[];
  warnings: string[];
  headerLinesMoved: number;
  watermarksMoved: number;
  backgroundImagesFound: number;
  imagesFound: number;
  imagesPlaced: number;
  tablesFound: number;
  pagesOcr: number;
  sourceWordsTotal: number;
  outputWordsTotal: number;
}> {
  const warnings: string[] = [];
  const pageLineTextLists = pages.map((p) => {
    const { lines } = groupRunsIntoLines(p.runs, p.widthPt);
    return lines.map((l) => l.text);
  });
  const repeated = detectRepeatedPageElements(pageLineTextLists);
  const watermarksMoved = repeated.watermarks.size;
  const headerLinesMoved = repeated.headers.size + repeated.footers.size;

  let backgroundImagesFound = 0;
  let imagesFound = 0;
  let imagesPlaced = 0;
  let tablesFound = 0;
  let pagesOcr = 0;

  const pageRows: PageFidelityRow[] = [];
  const hybridInjections: HybridPageInjection[] = [];

  const headerParagraphs: Paragraph[] = [];
  if (repeated.watermarks.size > 0 || repeated.headers.size > 0) {
    for (const wm of repeated.watermarks) {
      headerParagraphs.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({
              text: wm,
              color: '94A3A3',
              size: 18,
              italics: true,
            }),
          ],
        }),
      );
    }
    for (const hd of repeated.headers) {
      headerParagraphs.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          children: [new TextRun({ text: hd, color: '5C6F6F', size: 16 })],
        }),
      );
    }
  }

  const footerParagraphs: Paragraph[] = [];
  for (const ft of repeated.footers) {
    footerParagraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: ft, color: '5C6F6F', size: 16 })],
      }),
    );
  }

  const sections = [];

  for (let idx = 0; idx < pages.length; idx++) {
    const p = pages[idx];
    imagesFound += p.imageCount;
    const { lines, columnCount } = groupRunsIntoLines(p.runs, p.widthPt);
    const tables = detectSimpleTables(lines, p.widthPt);
    const reqMode = options.perPageModes?.[p.pageNumber] || options.requestedMode;
    const hasWatermark = lines.some((l) => repeated.watermarks.has(l.text));

    let mode: PdfToWordResolvedMode = classifyPdfPageMode({
      wordCount: p.sourceWords,
      garbledText: p.garbledText,
      hasBackgroundFillOrShapes: p.hasBackgroundFillOrShapes,
      imageCount: p.imageCount,
      hasWatermark,
      columnCount,
      hasComplexTable: p.hasComplexTable,
      requestedMode: reqMode,
    });

    const bgOverride = options.backgroundOverride?.get(p.pageNumber);
    const bgBytes = bgOverride?.bytes || p.backgroundBytes;
    const bgMime = bgOverride?.mime || p.backgroundMime;
    if (bgBytes) backgroundImagesFound++;

    const children: Array<Paragraph | Table> = [];
    const pageW = Math.round(p.widthPt * PT_TO_TWIP);
    const pageH = Math.round(p.heightPt * PT_TO_TWIP);
    const isLandscape = p.widthPt > p.heightPt;
    let pageImagesPlaced = 0;
    let pageTables = 0;
    let ocrUsed = false;

    const filteredLines = lines.filter((l) => {
      // Only strip repeated watermarks/headers when moved to Word Header/Footer AND not in hybrid/exact background
      if (mode === 'editable' && (repeated.headers.has(l.text) || repeated.footers.has(l.text) || repeated.watermarks.has(l.text))) {
        return false;
      }
      return true;
    });

    if (mode === 'ocr') {
      ocrUsed = true;
      pagesOcr++;
      const ocrText = options.ocrTextByPage?.get(p.pageNumber)?.trim() || p.plainText.trim();
      if (options.keepScanImage && bgBytes) {
        const markerToken = `__DROPPDF_HYBRID_MARKER_${idx}__`;
        children.push(new Paragraph({ children: [new TextRun(markerToken)] }));
        hybridInjections.push({
          pageIndex: idx,
          widthPt: p.widthPt,
          heightPt: p.heightPt,
          backgroundBytes: bgBytes,
          backgroundMime: bgMime,
          frameXmlBlocks: ocrText
            ? [
                buildPositionedFrameXml(ocrText, {
                  xPt: 36,
                  yPt: 36,
                  wPt: p.widthPt - 72,
                  hPt: p.heightPt - 72,
                  pageWidthPt: p.widthPt,
                  font: mapPdfFontToWord('Arial', ocrText),
                  fontSizePt: 11,
                  bold: false,
                  italic: false,
                  underline: false,
                  colorHex: '1B2A2A',
                  align: 'left',
                }),
              ]
            : [],
          markerToken,
        });
        pageImagesPlaced++;
      } else {
        for (const para of (ocrText || '[Scanned page — enable OCR or keep scan image]').split(/\n+/)) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: para,
                  font: mapPdfFontToWord('Arial', para),
                  size: 22,
                }),
              ],
            }),
          );
        }
      }
    } else if (mode === 'hybrid' || mode === 'exact') {
      const markerToken = `__DROPPDF_HYBRID_MARKER_${idx}__`;
      children.push(new Paragraph({ children: [new TextRun(markerToken)] }));

      const frameXmlBlocks: string[] = [];
      for (const line of filteredLines) {
        const lineText = line.text;
        if (!lineText) continue;
        const primary = line.runs[0];
        frameXmlBlocks.push(
          buildPositionedFrameXml(lineText, {
            xPt: line.xMin,
            yPt: line.y,
            wPt: Math.max(12, line.xMax - line.xMin),
            hPt: Math.max(line.maxFont * 1.1, line.height),
            pageWidthPt: p.widthPt,
            font: line.wordFont,
            fontSizePt: Math.max(6, Math.min(72, line.maxFont)),
            bold: line.bold,
            italic: line.italic,
            underline: primary?.underline || false,
            colorHex: line.colorHex,
            align: line.alignment,
          }),
        );
      }

      if (bgBytes) pageImagesPlaced++;

      hybridInjections.push({
        pageIndex: idx,
        widthPt: p.widthPt,
        heightPt: p.heightPt,
        backgroundBytes: bgBytes,
        backgroundMime: bgMime,
        frameXmlBlocks,
        markerToken,
      });

      // Optionally also add cropped images as separate editable pictures in Hybrid mode
      if (mode === 'hybrid' && options.keepImagesSeparate) {
        for (const box of p.imageBoxes) {
          if (box.croppedBytes) {
            children.push(
              new Paragraph({
                children: [
                  new ImageRun({
                    data: box.croppedBytes,
                    type: box.mimeType === 'image/jpeg' ? 'jpg' : 'png',
                    transformation: {
                      width: Math.max(24, Math.round(box.width * 1.33)),
                      height: Math.max(24, Math.round(box.height * 1.33)),
                    },
                  }),
                ],
              }),
            );
            pageImagesPlaced++;
          }
        }
      }
    } else if (mode === 'plain') {
      for (const line of filteredLines) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: line.text,
                font: line.wordFont,
                size: Math.round(line.maxFont * 2),
              }),
            ],
          }),
        );
      }
    } else {
      // EDITABLE mode: headings, alignment, lists, multi-column order, real Word tables, optional inline images
      const fontSizes = filteredLines.map((l) => l.maxFont).sort((a, b) => a - b);
      const medianSize = fontSizes[Math.floor(fontSizes.length / 2)] || 11;

      // Map table line indices on original `lines` array
      const tableByStart = new Map<number, DetectedTable>();
      const consumedLineIndices = new Set<number>();
      for (const tbl of tables) {
        tableByStart.set(tbl.startLineIdx, tbl);
        for (let k = tbl.startLineIdx; k <= tbl.endLineIdx; k++) {
          consumedLineIndices.add(k);
        }
      }

      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        if (repeated.headers.has(line.text) || repeated.footers.has(line.text) || repeated.watermarks.has(line.text)) {
          continue;
        }

        const tbl = tableByStart.get(li);
        if (tbl) {
          pageTables++;
          tablesFound++;
          const border = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5D5' };
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: tbl.rows.map(
                (r, rIdx) =>
                  new TableRow({
                    children: r.map(
                      (cellText) =>
                        new TableCell({
                          borders: { top: border, bottom: border, left: border, right: border },
                          shading: rIdx === 0 && tbl.hasHeaderShade ? { fill: 'E8F5F3' } : undefined,
                          children: [
                            new Paragraph({
                              children: [
                                new TextRun({
                                  text: cellText,
                                  bold: rIdx === 0 && tbl.hasHeaderShade,
                                  font: mapPdfFontToWord('Arial', cellText),
                                  size: 20,
                                }),
                              ],
                            }),
                          ],
                        }),
                    ),
                  }),
              ),
            }),
          );
          li = tbl.endLineIdx;
          continue;
        }

        if (consumedLineIndices.has(li)) continue;

        const isHeading = options.preserveHeadings && (line.maxFont > medianSize * 1.25 || (line.bold && line.maxFont >= medianSize * 1.12));
        const isBullet = /^[•\-*▪◦]\s+/.test(line.text);
        const isNumbered = /^\d+[.)]\s+/.test(line.text);
        const spacingAfter = Math.max(40, Math.min(240, Math.round(line.maxFont * 8)));

        if (isHeading) {
          children.push(
            new Paragraph({
              heading: line.maxFont > medianSize * 1.55 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
              alignment: buildAlignment(line.alignment),
              spacing: { before: 120, after: spacingAfter },
              children: [
                new TextRun({
                  text: line.text,
                  bold: true,
                  italics: line.italic,
                  font: line.wordFont,
                  color: line.colorHex,
                  size: Math.round(line.maxFont * 2),
                }),
              ],
            }),
          );
        } else {
          children.push(
            new Paragraph({
              alignment: buildAlignment(line.alignment),
              indent: isBullet || isNumbered ? { left: 360 } : line.xMin > 64 ? { left: Math.min(1800, Math.round((line.xMin - 48) * PT_TO_TWIP)) } : undefined,
              spacing: { after: spacingAfter },
              children: [
                new TextRun({
                  text: line.text,
                  bold: line.bold,
                  italics: line.italic,
                  font: line.wordFont,
                  color: line.colorHex,
                  size: Math.round(line.maxFont * 2),
                }),
              ],
            }),
          );
        }
      }

      if (options.keepImagesSeparate) {
        for (const box of p.imageBoxes) {
          if (box.croppedBytes) {
            children.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    data: box.croppedBytes,
                    type: box.mimeType === 'image/jpeg' ? 'jpg' : 'png',
                    transformation: {
                      width: Math.max(24, Math.min(480, Math.round(box.width))),
                      height: Math.max(24, Math.min(480, Math.round(box.height))),
                    },
                  }),
                ],
              }),
            );
            pageImagesPlaced++;
          }
        }
      }
    }

    imagesPlaced += pageImagesPlaced;
    const isFullBleed = mode === 'hybrid' || mode === 'exact' || (mode === 'ocr' && options.keepScanImage && !!bgBytes);

    sections.push({
      properties: {
        page: {
          size: {
            width: pageW,
            height: pageH,
            orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
          },
          margin: isFullBleed
            ? { top: 0, right: 0, bottom: 0, left: 0, header: 0, footer: 0 }
            : { top: 720, right: 720, bottom: 720, left: 720, header: 360, footer: 360 },
        },
      },
      headers: headerParagraphs.length > 0 && !isFullBleed
        ? { default: new Header({ children: headerParagraphs }) }
        : undefined,
      footers: footerParagraphs.length > 0 && !isFullBleed
        ? { default: new Footer({ children: footerParagraphs }) }
        : undefined,
      children: children.length > 0 ? children : [new Paragraph({ children: [new TextRun('')] })],
    });

    pageRows.push({
      page: p.pageNumber,
      modeUsed: mode,
      sourceWords: p.sourceWords,
      images: pageImagesPlaced,
      tables: pageTables,
      ocrUsed,
    });
  }

  const doc = new Document({ sections });
  const rawBuffer = await packDocxToBytes(doc);
  const docxBytes = await injectHybridOoxml(rawBuffer, hybridInjections);

  // Hard word-count check against the actual generated XML
  const inspected = await inspectDocxArchive(docxBytes);
  const sourceWordsTotal = pages.reduce((sum, p) => sum + p.sourceWords, 0);
  const outputWordsTotal = inspected.wordCount;

  if (sourceWordsTotal > 0 && outputWordsTotal < Math.floor(sourceWordsTotal * 0.92)) {
    warnings.push(
      `Word count mismatch detected (source: ${sourceWordsTotal}, output: ${outputWordsTotal}). Check affected pages carefully.`,
    );
  }

  return {
    docxBytes,
    pageRows,
    warnings,
    headerLinesMoved,
    watermarksMoved,
    backgroundImagesFound,
    imagesFound,
    imagesPlaced,
    tablesFound,
    pagesOcr,
    sourceWordsTotal,
    outputWordsTotal,
  };
}

/**
 * Browser-only visual regression check: renders the generated .docx via docx-preview + html2canvas
 * and compares each page against the original PDF page canvas.
 */
async function runBrowserVisualCheck(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  docxBytes: Uint8Array,
  maxPagesToCheck = 6,
): Promise<Map<number, number>> {
  const scores = new Map<number, number>();
  if (typeof document === 'undefined') return scores;

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '0';
  container.style.width = '900px';
  container.style.background = '#FFFFFF';
  document.body.appendChild(container);

  try {
    const [{ renderAsync }, { default: html2canvas }, { renderPdfPageToCanvas }] = await Promise.all([
      import('docx-preview'),
      import('html2canvas'),
      import('./pdfjsHelper'),
    ]);
    await renderAsync(docxBytes.buffer.slice(docxBytes.byteOffset, docxBytes.byteOffset + docxBytes.byteLength) as ArrayBuffer, container, undefined, {
      inWrapper: false,
      ignoreWidth: false,
      ignoreHeight: false,
    });
    const sections = Array.from(container.querySelectorAll('section.docx')) as HTMLElement[];
    const count = Math.min(maxPagesToCheck, pdfDoc.numPages, sections.length);

    for (let i = 0; i < count; i++) {
      const pdfCanvas = await renderPdfPageToCanvas(pdfDoc, i + 1, 0.75);
      const docxCanvas = await html2canvas(sections[i], {
        backgroundColor: '#FFFFFF',
        scale: 1,
        logging: false,
        useCORS: true,
      });
      const diff = compareCanvasesSimilarity(pdfCanvas, docxCanvas, 200);
      scores.set(i + 1, diff.similarityPct);
    }
  } catch {
    // Visual diff is best-effort and must never break conversion
  } finally {
    container.remove();
  }
  return scores;
}

/**
 * Full PDF -> Word (.docx) converter entrypoint used by the browser engine.
 */
export async function pdfToWordEngineOp(
  file: EngineFileInput,
  options: PdfToWordOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  const requestedMode: PdfToWordMode = options.mode || 'auto';
  const keepImagesSeparate = options.keepImagesSeparate ?? requestedMode === 'editable';
  const keepScanImage = options.keepScanImage ?? true;
  const runVisualCheck = options.runVisualCheck ?? true;

  ctx?.onProgress?.(6, 'Analyzing PDF structure, fonts, images and layout...');
  const { destroyPdfJsDocument, loadPdfJsDocument, renderPdfPageToCanvas, yieldToMainThread } = await import('./pdfjsHelper');
  const pdfDoc = await loadPdfJsDocument(file.bytes);
  const numPages = pdfDoc.numPages;
  const pages: ExtractedPdfPage[] = [];
  const ocrTextByPage = new Map<number, string>();

  try {
    for (let p = 1; p <= numPages; p++) {
      checkAborted(ctx?.signal);
      ctx?.onProgress?.(
        6 + Math.round((p / numPages) * 48),
        `Extracting page ${p} of ${numPages}...`,
      );
      const rich = await extractRichPageData(pdfDoc, p);
      const reqPageMode = options.perPageModes?.[p] || requestedMode;
      const modeGuess = classifyPdfPageMode({
        wordCount: rich.sourceWords,
        garbledText: rich.garbledText,
        hasBackgroundFillOrShapes: rich.hasBackgroundFillOrShapes,
        imageCount: rich.imageCount,
        hasWatermark: false,
        columnCount: rich.columnCount,
        hasComplexTable: rich.hasComplexTable,
        requestedMode: reqPageMode,
      });

      if (modeGuess === 'hybrid' || modeGuess === 'exact' || (modeGuess === 'ocr' && keepScanImage)) {
        try {
          const bg = await renderBackgroundLayerNoText(pdfDoc, p, rich.imageCount > 0);
          rich.backgroundBytes = bg.bytes;
          rich.backgroundMime = bg.mime;
        } catch {
          // Graceful fallback without background image
        }
      }

      if (keepImagesSeparate && rich.imageBoxes.length > 0) {
        try {
          rich.imageBoxes = await cropImageBoxesFromPage(pdfDoc, p, rich.imageBoxes);
        } catch {
          // Ignore image crop failures
        }
      }

      pages.push(rich);
      await yieldToMainThread();
    }

    // Run lightweight OCR fallback on scanned or garbled pages
    const needsOcr = pages.filter((p) => p.sourceWords < 3 || p.garbledText);
    if (needsOcr.length > 0) {
      ctx?.onProgress?.(58, `Running OCR on ${needsOcr.length} scanned/garbled page(s)...`);
      try {
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng');
        try {
          for (const sp of needsOcr) {
            checkAborted(ctx?.signal);
            const canvas = await renderPdfPageToCanvas(pdfDoc, sp.pageNumber, 2);
            const { data } = await worker.recognize(canvas);
            if (data.text?.trim()) {
              ocrTextByPage.set(sp.pageNumber, data.text.trim());
            }
          }
        } finally {
          await worker.terminate();
        }
      } catch {
        // Keep image-backed fallback if offline OCR worker unavailable
      }
    }

    ctx?.onProgress?.(72, 'Building styled .docx with layout and layers...');
    let built = await buildDocxFromExtractedPages(pages, {
      requestedMode,
      perPageModes: options.perPageModes,
      preserveHeadings: options.preserveHeadings,
      keepImagesSeparate,
      keepScanImage,
      ocrTextByPage,
    });

    // Hard check: if output words dropped noticeably below source words, auto-fallback to `exact` mode once
    if (
      built.sourceWordsTotal > 0 &&
      built.outputWordsTotal < Math.floor(built.sourceWordsTotal * 0.92) &&
      requestedMode !== 'exact'
    ) {
      ctx?.onProgress?.(80, 'Word count mismatch — retrying in Exact layout mode...');
      const exactBuilt = await buildDocxFromExtractedPages(pages, {
        requestedMode: 'exact',
        perPageModes: {},
        preserveHeadings: options.preserveHeadings,
        keepImagesSeparate,
        keepScanImage,
        ocrTextByPage,
      });
      exactBuilt.warnings.unshift(
        `Auto-switched to Exact layout mode to preserve all ${exactBuilt.sourceWordsTotal} source words.`,
      );
      built = exactBuilt;
    }

    // Visual regression check in browser
    let avgSimilarityPct: number | undefined;
    if (runVisualCheck && typeof document !== 'undefined') {
      ctx?.onProgress?.(88, 'Running visual similarity check...');
      const scores = await runBrowserVisualCheck(pdfDoc, built.docxBytes);
      if (scores.size > 0) {
        let total = 0;
        for (const row of built.pageRows) {
          const s = scores.get(row.page);
          if (s !== undefined) {
            row.similarityPct = s;
            total += s;
            if (s < 90) {
              built.warnings.push(`Page ${row.page} visual similarity is ${s}% (below 90%). Try Hybrid or Exact mode.`);
            }
          }
        }
        avgSimilarityPct = Math.round((total / scores.size) * 10) / 10;
      }
    }

    const warnings = [
      ...built.warnings,
      'Word documents cannot always be pixel-identical to complex PDFs inside the browser. Use Hybrid for designed PDFs, Editable for text-heavy docs, or Exact for strict visual preservation.',
    ];

    const report: FidelityReport = {
      kind: 'pdfToWord',
      totalPages: numPages,
      sourceWords: built.sourceWordsTotal,
      outputWords: built.outputWordsTotal,
      imagesFound: built.imagesFound,
      imagesPlaced: built.imagesPlaced,
      tablesFound: built.tablesFound,
      pagesOcr: built.pagesOcr,
      backgroundImagesFound: built.backgroundImagesFound,
      watermarksMovedToHeader: built.watermarksMoved,
      avgSimilarityPct,
      pages: built.pageRows,
      warnings,
    };

    ctx?.onProgress?.(100, 'Done');
    return {
      files: [
        {
          name: `${stripExtension(file.name)}.docx`,
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          bytes: built.docxBytes,
        },
      ],
      summary: `Converted ${numPages} PDF page(s) to Word (${requestedMode} mode, ${built.outputWordsTotal} words).`,
      warnings,
      fidelityReport: report,
      stats: {
        originalBytes: file.bytes.byteLength,
        outputBytes: built.docxBytes.byteLength,
        pageCount: numPages,
      },
    };
  } finally {
    await destroyPdfJsDocument(pdfDoc);
  }
}
