import fontkit from '@pdf-lib/fontkit';
import JSZip from 'jszip';
import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import * as XLSX from 'xlsx';
import type {
  EngineContext,
  EngineFileInput,
  EngineResult,
  OfficeToPdfOptions,
} from '../types';
import {
  BUNDLED_FONT_FILES,
  containsComplexIndicScript,
  countWords,
  inspectDocxArchive,
  mapOfficeFontToBundled,
  normalizeHex6,
  type FidelityReport,
  type OfficeToPdfMode,
  type PageFidelityRow,
} from '../../utils/docConversionHelpers';
import { isStoreMsixBuild } from '../../config/storeBuild';
import { compareCanvasesSimilarity } from '../../utils/visualDiff';
import { checkAborted, stripExtension } from './pdfLibOps';
import { parsePptxArchive, PX_TO_PT, renderPptxModelToHtmlPages } from './pptxToPdf';

export interface ExcelStyledCell {
  text: string;
  bold: boolean;
  italic: boolean;
  colorHex: string;
  bgHex?: string;
  align: 'left' | 'center' | 'right';
  wrapText: boolean;
  hasBorder: boolean;
  fontSizePt: number;
  rowSpan: number;
  colSpan: number;
  skip: boolean;
}

export interface ExcelEmbeddedMedia {
  name: string;
  bytes: Uint8Array;
  mimeType: string;
}

export interface ExcelStyledSheet {
  name: string;
  rows: ExcelStyledCell[][];
  colWidthsPx: number[];
  rowHeightsPx: number[];
  totalRows: number;
  totalCols: number;
  hasMerges: boolean;
  hasStyles: boolean;
  embeddedMedia: ExcelEmbeddedMedia[];
}

export interface ExcelStyledWorkbookModel {
  allSheetNames: string[];
  sheets: ExcelStyledSheet[];
  totalMediaCount: number;
}

function hexToRgb01(hex6: string): { r: number; g: number; b: number } {
  const clean = normalizeHex6(hex6.startsWith('#') ? hex6 : `#${hex6}`, '1B2A2A');
  return {
    r: parseInt(clean.slice(0, 2), 16) / 255,
    g: parseInt(clean.slice(2, 4), 16) / 255,
    b: parseInt(clean.slice(4, 6), 16) / 255,
  };
}

function parseCssColor(css: string | undefined | null): { r: number; g: number; b: number; a: number } | null {
  if (!css) return null;
  const s = css.trim().toLowerCase();
  if (!s || s === 'transparent' || s === 'none') return null;
  const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (m) {
    const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
    if (a <= 0.01) return null;
    return {
      r: Math.min(255, Number(m[1])) / 255,
      g: Math.min(255, Number(m[2])) / 255,
      b: Math.min(255, Number(m[3])) / 255,
      a,
    };
  }
  if (s.startsWith('#')) {
    const c = hexToRgb01(s);
    return { ...c, a: 1 };
  }
  return null;
}

function xlsxColorToHex(colorObj: { rgb?: string } | undefined, fallback: string): string {
  if (!colorObj || !colorObj.rgb) return fallback;
  const raw = colorObj.rgb.replace(/^#/, '').trim();
  if (raw.length === 8) return raw.slice(2).toUpperCase(); // strip ARGB alpha
  if (raw.length === 6) return raw.toUpperCase();
  return fallback;
}

function mimeFromExt(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/png';
}

function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mimeType};base64,${btoa(binary)}`;
}

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mimeType: string } | null {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  const mimeType = m[1];
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, mimeType };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Lightweight helper for the UI Sheet Picker to list sheets in an uploaded .xlsx/.xls/.csv file.
 */
export function inspectXlsxSheets(bytes: Uint8Array): string[] {
  try {
    const wb = XLSX.read(bytes, { type: 'array', bookSheets: true });
    return wb.SheetNames || [];
  } catch {
    return [];
  }
}

/**
 * Parses an Excel/CSV workbook preserving column widths, row heights, fonts, fills, borders,
 * merges, alignment, wrapText, formatted numbers, and embedded xl/media/* images.
 * Pure TypeScript — runs cleanly in both Browser and Node unit tests.
 */
export async function buildExcelStyledModel(
  bytes: Uint8Array,
  selectedSheets?: string[],
): Promise<ExcelStyledWorkbookModel> {
  const wb = XLSX.read(bytes, {
    type: 'array',
    cellStyles: true,
    cellNF: true,
    cellDates: true,
  });

  // Extract embedded media from .xlsx ZIP archive if present
  const embeddedMedia: ExcelEmbeddedMedia[] = [];
  try {
    const zip = await JSZip.loadAsync(bytes);
    const mediaPaths = Object.keys(zip.files).filter(
      (p) => p.startsWith('xl/media/') && !zip.files[p].dir && /\.(png|jpe?g|gif|webp)$/i.test(p),
    );
    for (const mp of mediaPaths.slice(0, 20)) {
      const mBytes = await zip.file(mp)!.async('uint8array');
      embeddedMedia.push({
        name: mp.split('/').pop() || mp,
        bytes: mBytes,
        mimeType: mimeFromExt(mp),
      });
    }
  } catch {
    // CSV or legacy XLS won't be a ZIP — safe to ignore
  }

  const allSheetNames = wb.SheetNames || [];
  const chosen =
    selectedSheets && selectedSheets.length > 0
      ? allSheetNames.filter((s) => selectedSheets.includes(s))
      : allSheetNames;
  const activeNames = chosen.length > 0 ? chosen : allSheetNames;

  const sheets: ExcelStyledSheet[] = [];

  for (let si = 0; si < activeNames.length; si++) {
    const name = activeNames[si];
    const ws = wb.Sheets[name];
    if (!ws || !ws['!ref']) {
      sheets.push({
        name,
        rows: [],
        colWidthsPx: [],
        rowHeightsPx: [],
        totalRows: 0,
        totalCols: 0,
        hasMerges: false,
        hasStyles: false,
        embeddedMedia: si === 0 ? embeddedMedia : [],
      });
      continue;
    }

    const range = XLSX.utils.decode_range(ws['!ref']);
    const totalRows = Math.min(200, range.e.r - range.s.r + 1);
    const totalCols = Math.min(40, range.e.c - range.s.c + 1);

    const colsMeta = (ws['!cols'] || []) as Array<{ wpx?: number; wch?: number }>;
    const colWidthsPx: number[] = [];
    for (let c = 0; c < totalCols; c++) {
      const meta = colsMeta[range.s.c + c];
      const w = meta?.wpx || (meta?.wch ? meta.wch * 7.5 : 96);
      colWidthsPx.push(Math.max(44, Math.min(340, Math.round(w))));
    }

    const rowsMeta = (ws['!rows'] || []) as Array<{ hpt?: number; hpx?: number }>;
    const rowHeightsPx: number[] = [];
    for (let r = 0; r < totalRows; r++) {
      const meta = rowsMeta[range.s.r + r];
      const h = meta?.hpx || (meta?.hpt ? meta.hpt * 1.33 : 22);
      rowHeightsPx.push(Math.max(18, Math.min(180, Math.round(h))));
    }

    // Build merge map
    const merges = (ws['!merges'] || []) as XLSX.Range[];
    const mergeSpan = new Map<string, { rowSpan: number; colSpan: number }>();
    const skipSet = new Set<string>();
    for (const m of merges) {
      const topKey = `${m.s.r}:${m.s.c}`;
      mergeSpan.set(topKey, { rowSpan: m.e.r - m.s.r + 1, colSpan: m.e.c - m.s.c + 1 });
      for (let rr = m.s.r; rr <= m.e.r; rr++) {
        for (let cc = m.s.c; cc <= m.e.c; cc++) {
          if (rr !== m.s.r || cc !== m.s.c) skipSet.add(`${rr}:${cc}`);
        }
      }
    }

    let hasStyles = false;
    const rows: ExcelStyledCell[][] = [];
    for (let r = 0; r < totalRows; r++) {
      const absR = range.s.r + r;
      const rowCells: ExcelStyledCell[] = [];
      for (let c = 0; c < totalCols; c++) {
        const absC = range.s.c + c;
        const key = `${absR}:${absC}`;
        if (skipSet.has(key)) {
          rowCells.push({
            text: '',
            bold: false,
            italic: false,
            colorHex: '1B2A2A',
            align: 'left',
            wrapText: false,
            hasBorder: false,
            fontSizePt: 10,
            rowSpan: 1,
            colSpan: 1,
            skip: true,
          });
          continue;
        }

        const addr = XLSX.utils.encode_cell({ r: absR, c: absC });
        const cell = ws[addr] as (XLSX.CellObject & { s?: Record<string, unknown> }) | undefined;
        const style = (cell?.s || {}) as {
          font?: { bold?: boolean; italic?: boolean; sz?: number; color?: { rgb?: string } };
          fill?: { fgColor?: { rgb?: string }; bgColor?: { rgb?: string } };
          alignment?: { horizontal?: string; wrapText?: boolean };
          border?: Record<string, unknown>;
        };
        if (style.font || style.fill || style.border) hasStyles = true;

        const text =
          cell?.w !== undefined
            ? String(cell.w)
            : cell?.v instanceof Date
              ? cell.v.toISOString().slice(0, 10)
              : cell?.v !== undefined
                ? String(cell.v)
                : '';

        const span = mergeSpan.get(key) || { rowSpan: 1, colSpan: 1 };
        const bgRaw = style.fill?.fgColor || style.fill?.bgColor;
        const bgHex = bgRaw?.rgb ? xlsxColorToHex(bgRaw, '') : undefined;
        const alignRaw = (style.alignment?.horizontal || '').toLowerCase();
        const align: 'left' | 'center' | 'right' =
          alignRaw === 'center' ? 'center' : alignRaw === 'right' ? 'right' : cell?.t === 'n' ? 'right' : 'left';

        rowCells.push({
          text,
          bold: Boolean(style.font?.bold),
          italic: Boolean(style.font?.italic),
          colorHex: xlsxColorToHex(style.font?.color, '1B2A2A'),
          bgHex: bgHex && bgHex !== '000000' ? bgHex : undefined,
          align,
          wrapText: Boolean(style.alignment?.wrapText),
          hasBorder: Boolean(style.border && Object.keys(style.border).length > 0),
          fontSizePt: Math.max(7, Math.min(24, Number(style.font?.sz || 10))),
          rowSpan: span.rowSpan,
          colSpan: span.colSpan,
          skip: false,
        });
      }
      rows.push(rowCells);
    }

    sheets.push({
      name,
      rows,
      colWidthsPx,
      rowHeightsPx,
      totalRows,
      totalCols,
      hasMerges: merges.length > 0,
      hasStyles,
      embeddedMedia: si === 0 ? embeddedMedia : [],
    });
  }

  return {
    allSheetNames,
    sheets,
    totalMediaCount: embeddedMedia.length,
  };
}

/**
 * Generates styled HTML sections for Excel sheets ready for html2canvas or DOM vector walking.
 */
function renderExcelModelToHtmlPages(
  model: ExcelStyledWorkbookModel,
  options: OfficeToPdfOptions,
): HTMLElement[] {
  const fitWide = options.fitToPageWidth ?? true;
  const repeatHeader = options.repeatHeaderRow ?? true;
  const showGrid = options.showGridlines ?? true;
  const isLetter = options.pageSize === 'letter';
  const baseW = isLetter ? 816 : 794; // 96 DPI width
  const baseH = isLetter ? 1056 : 1123;

  const pageEls: HTMLElement[] = [];

  for (const sheet of model.sheets) {
    const orient =
      options.orientation === 'landscape'
        ? 'landscape'
        : options.orientation === 'portrait'
          ? 'portrait'
          : sheet.totalCols > 6
            ? 'landscape'
            : 'portrait';
    const pageW = orient === 'landscape' ? baseH : baseW;
    const pageH = orient === 'landscape' ? baseW : baseH;
    const pad = 28;
    const contentW = pageW - pad * 2;
    const naturalW = sheet.colWidthsPx.reduce((s, w) => s + w, 0) || contentW;
    const scaleX = fitWide && naturalW > contentW ? contentW / naturalW : 1;
    const headerRowH = repeatHeader && sheet.rows.length > 0 ? Math.max(22, sheet.rowHeightsPx[0] || 24) : 0;
    const headingReserveH = 34;
    const bodyBudgetH = Math.max(180, pageH - pad * 2 - headingReserveH - headerRowH - 12);

    const buildTr = (row: ExcelStyledCell[], rIdx: number, isHeaderBand = false): HTMLTableRowElement => {
      const tr = document.createElement('tr');
      tr.style.minHeight = `${sheet.rowHeightsPx[rIdx] || 22}px`;
      for (const cell of row) {
        if (cell.skip) continue;
        const td = document.createElement(isHeaderBand ? 'th' : 'td');
        if (cell.rowSpan > 1) td.rowSpan = cell.rowSpan;
        if (cell.colSpan > 1) td.colSpan = cell.colSpan;
        td.textContent = cell.text;
        td.style.padding = '3px 5px';
        td.style.fontSize = `${Math.max(7, Math.round(cell.fontSizePt * scaleX * 1.15))}px`;
        td.style.fontWeight = cell.bold || isHeaderBand ? '700' : '400';
        td.style.fontStyle = cell.italic ? 'italic' : 'normal';
        td.style.color = `#${cell.colorHex}`;
        if (cell.bgHex) td.style.backgroundColor = `#${cell.bgHex}`;
        else if (isHeaderBand) td.style.backgroundColor = '#E8F5F3';
        td.style.textAlign = cell.align;
        td.style.verticalAlign = 'middle';
        const shouldWrap = cell.wrapText || scaleX < 0.85;
        td.style.whiteSpace = shouldWrap ? 'normal' : 'nowrap';
        td.style.wordBreak = shouldWrap ? 'break-word' : 'normal';
        td.style.overflow = 'hidden';
        td.style.border =
          cell.hasBorder || showGrid ? '1px solid #CBD5D5' : '1px solid transparent';
        tr.appendChild(td);
      }
      return tr;
    };

    const startRowIdx = repeatHeader && sheet.rows.length > 0 ? 1 : 0;
    const rowChunks: number[][] = [];
    let currentChunk: number[] = [];
    let usedH = 0;
    let activeSpanUntilRow = -1;

    for (let r = startRowIdx; r < sheet.rows.length; r++) {
      for (const cell of sheet.rows[r]) {
        if (!cell.skip && cell.rowSpan > 1) {
          activeSpanUntilRow = Math.max(activeSpanUntilRow, r + cell.rowSpan - 1);
        }
      }
      const rh = Math.max(20, sheet.rowHeightsPx[r] || 24);
      if (currentChunk.length > 0 && usedH + rh > bodyBudgetH && r > activeSpanUntilRow) {
        rowChunks.push(currentChunk);
        currentChunk = [];
        usedH = 0;
      }
      currentChunk.push(r);
      usedH += rh;
    }
    if (currentChunk.length > 0 || rowChunks.length === 0) {
      rowChunks.push(currentChunk);
    }

    for (let chunkIdx = 0; chunkIdx < rowChunks.length; chunkIdx++) {
      const section = document.createElement('section');
      section.className = 'droppdf-excel-page';
      section.style.width = `${pageW}px`;
      section.style.minHeight = `${pageH}px`;
      section.style.padding = `${pad}px`;
      section.style.boxSizing = 'border-box';
      section.style.background = '#FFFFFF';
      section.style.fontFamily =
        "'Noto Sans', 'Noto Sans Gujarati', 'Noto Sans Devanagari', 'Liberation Sans', Arial, sans-serif";
      section.style.color = '#1B2A2A';

      const heading = document.createElement('div');
      heading.textContent =
        rowChunks.length > 1 ? `${sheet.name} (${chunkIdx + 1}/${rowChunks.length})` : sheet.name;
      heading.style.fontSize = '15px';
      heading.style.fontWeight = '700';
      heading.style.marginBottom = '10px';
      heading.style.color = '#0B7A6B';
      section.appendChild(heading);

      if (sheet.rows.length > 0) {
        const wrap = document.createElement('div');
        wrap.style.width = '100%';
        wrap.style.overflow = 'hidden';

        const table = document.createElement('table');
        table.style.borderCollapse = 'collapse';
        table.style.tableLayout = 'fixed';
        table.style.width = `${Math.round(naturalW * scaleX)}px`;

        const colgroup = document.createElement('colgroup');
        for (const cw of sheet.colWidthsPx) {
          const col = document.createElement('col');
          col.style.width = `${Math.max(24, Math.round(cw * scaleX))}px`;
          colgroup.appendChild(col);
        }
        table.appendChild(colgroup);

        if (repeatHeader) {
          const thead = document.createElement('thead');
          thead.appendChild(buildTr(sheet.rows[0], 0, true));
          table.appendChild(thead);
        }

        const tbody = document.createElement('tbody');
        for (const rIdx of rowChunks[chunkIdx]) {
          tbody.appendChild(buildTr(sheet.rows[rIdx], rIdx, false));
        }
        table.appendChild(tbody);
        wrap.appendChild(table);
        section.appendChild(wrap);
      }

      // Render embedded images/charts extracted from xl/media/* on the final page of the sheet
      if (chunkIdx === rowChunks.length - 1 && sheet.embeddedMedia.length > 0) {
        const mediaRow = document.createElement('div');
        mediaRow.style.marginTop = '12px';
        mediaRow.style.display = 'flex';
        mediaRow.style.flexWrap = 'wrap';
        mediaRow.style.gap = '10px';
        for (const m of sheet.embeddedMedia) {
          const img = document.createElement('img');
          img.src = bytesToDataUrl(m.bytes, m.mimeType);
          img.alt = escapeHtml(m.name);
          img.style.maxWidth = `${Math.round(contentW * 0.48)}px`;
          img.style.maxHeight = '240px';
          img.style.objectFit = 'contain';
          mediaRow.appendChild(img);
        }
        section.appendChild(mediaRow);
      }

      pageEls.push(section);
    }
  }

  return pageEls;
}

const fontBytesCache = new Map<string, Uint8Array>();

async function loadBundledFont(pdfDoc: PDFDocument, fileUrl: string, cache: Map<string, PDFFont>): Promise<PDFFont> {
  const existing = cache.get(fileUrl);
  if (existing) return existing;

  let bytes = fontBytesCache.get(fileUrl);
  if (!bytes) {
    const res = await fetch(fileUrl);
    if (!res.ok) throw new Error(`Missing bundled font: ${fileUrl}`);
    bytes = new Uint8Array(await res.arrayBuffer());
    fontBytesCache.set(fileUrl, bytes);
  }
  const embedded = await pdfDoc.embedFont(bytes, { subset: true });
  cache.set(fileUrl, embedded);
  return embedded;
}

function pageRequiresExactFallback(el: HTMLElement): { needsExact: boolean; reason?: string } {
  const text = el.innerText || el.textContent || '';
  if (containsComplexIndicScript(text)) {
    return { needsExact: true, reason: 'Indic script shaping (Gujarati/Devanagari)' };
  }
  // Check for rotated elements, gradients, filters or CSS masks that pdf-lib DOM walker cannot faithfully vectorize
  const descendants = Array.from(el.querySelectorAll('*')) as HTMLElement[];
  for (const d of descendants.slice(0, 600)) {
    const st = getComputedStyle(d);
    if (st.transform && st.transform !== 'none' && !st.transform.startsWith('matrix(1, 0, 0, 1,')) {
      return { needsExact: true, reason: 'Rotated text/transform' };
    }
    if (st.backgroundImage && st.backgroundImage.includes('gradient(')) {
      return { needsExact: true, reason: 'CSS gradient/background effect' };
    }
    if (st.filter && st.filter !== 'none') {
      return { needsExact: true, reason: 'CSS filter effect' };
    }
  }
  return { needsExact: false };
}

/**
 * Walks a rendered DOM page element and draws background fills, borders, images, and vector text into pdf-lib.
 */
async function drawDomPageSelectable(
  pdfDoc: PDFDocument,
  pageEl: HTMLElement,
  fontCache: Map<string, PDFFont>,
  substitutedFonts: Set<string>,
): Promise<{ page: PDFPage; imagesPlaced: number; tablesFound: number }> {
  const rootRect = pageEl.getBoundingClientRect();
  const pxW = Math.max(100, rootRect.width || pageEl.offsetWidth || 794);
  const pxH = Math.max(100, rootRect.height || pageEl.offsetHeight || 1123);
  const pxToPt = 72 / 96;
  const pageW = pxW * pxToPt;
  const pageH = pxH * pxToPt;

  const page = pdfDoc.addPage([pageW, pageH]);
  const rootBg = parseCssColor(getComputedStyle(pageEl).backgroundColor);
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageW,
    height: pageH,
    color: rootBg ? rgb(rootBg.r, rootBg.g, rootBg.b) : rgb(1, 1, 1),
  });

  const tablesFound = pageEl.querySelectorAll('table').length;
  let imagesPlaced = 0;

  // 1) Draw fills and borders for block/cell elements
  const elements = Array.from(pageEl.querySelectorAll('*')) as HTMLElement[];
  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'colgroup' || tag === 'col') continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;

    const x = (rect.left - rootRect.left) * pxToPt;
    const y = pageH - (rect.top - rootRect.top + rect.height) * pxToPt;
    const w = rect.width * pxToPt;
    const h = rect.height * pxToPt;
    const st = getComputedStyle(el);

    const bg = parseCssColor(st.backgroundColor);
    if (bg) {
      page.drawRectangle({ x, y, width: w, height: h, color: rgb(bg.r, bg.g, bg.b), opacity: bg.a });
    }

    const drawBorderLine = (widthPx: string, colorCss: string, x1: number, y1: number, x2: number, y2: number) => {
      const bw = parseFloat(widthPx) || 0;
      if (bw <= 0.1) return;
      const bc = parseCssColor(colorCss);
      if (!bc) return;
      page.drawLine({
        start: { x: x1, y: y1 },
        end: { x: x2, y: y2 },
        thickness: Math.max(0.5, bw * pxToPt),
        color: rgb(bc.r, bc.g, bc.b),
        opacity: bc.a,
      });
    };
    drawBorderLine(st.borderTopWidth, st.borderTopColor, x, y + h, x + w, y + h);
    drawBorderLine(st.borderBottomWidth, st.borderBottomColor, x, y, x + w, y);
    drawBorderLine(st.borderLeftWidth, st.borderLeftColor, x, y, x, y + h);
    drawBorderLine(st.borderRightWidth, st.borderRightColor, x + w, y, x + w, y + h);
  }

  // 2) Draw embedded images
  const imgs = Array.from(pageEl.querySelectorAll('img')) as HTMLImageElement[];
  for (const img of imgs) {
    const rect = img.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) continue;
    try {
      let pdfImg: PDFImage | null = null;
      if (img.src.startsWith('data:')) {
        const parsed = dataUrlToBytes(img.src);
        if (parsed) {
          if (parsed.mimeType.includes('jpeg') || parsed.mimeType.includes('jpg')) {
            pdfImg = await pdfDoc.embedJpg(parsed.bytes);
          } else {
            pdfImg = await pdfDoc.embedPng(parsed.bytes);
          }
        }
      } else {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, img.naturalWidth || Math.round(rect.width));
        canvas.height = Math.max(1, img.naturalHeight || Math.round(rect.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const { canvasToBytes } = await import('./pdfjsHelper');
          const pngBytes = await canvasToBytes(canvas, 'image/png', 0.92);
          pdfImg = await pdfDoc.embedPng(pngBytes);
        }
      }

      if (pdfImg) {
        page.drawImage(pdfImg, {
          x: (rect.left - rootRect.left) * pxToPt,
          y: pageH - (rect.top - rootRect.top + rect.height) * pxToPt,
          width: rect.width * pxToPt,
          height: rect.height * pxToPt,
        });
        imagesPlaced++;
      }
    } catch {
      // Skip unsupported image safely
    }
  }

  // 3) Walk visible text nodes using Range.getClientRects for exact line-by-line placement
  const walker = document.createTreeWalker(pageEl, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    const rawText = node.textContent || '';
    if (rawText.trim().length > 0 && node.parentElement) {
      const parent = node.parentElement;
      const st = getComputedStyle(parent);
      if (st.visibility !== 'hidden' && st.display !== 'none' && parseFloat(st.opacity) > 0.01) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const rects = Array.from(range.getClientRects());
        const fontSizePt = Math.max(5, parseFloat(st.fontSize) * pxToPt || 10);
        const bold = st.fontWeight === 'bold' || Number(st.fontWeight) >= 600;
        const choice = mapOfficeFontToBundled(st.fontFamily, bold, rawText);
        if (choice.substitutedFrom) substitutedFonts.add(choice.substitutedFrom);
        const pdfFont = await loadBundledFont(pdfDoc, choice.file, fontCache);
        const tc = parseCssColor(st.color) || { r: 0.1, g: 0.16, b: 0.16, a: 1 };

        const cleaned = rawText.replace(/\s+/g, ' ').trim();
        if (rects.length === 1) {
          const r = rects[0];
          try {
            page.drawText(cleaned, {
              x: Math.max(0, (r.left - rootRect.left) * pxToPt),
              y: Math.max(0, pageH - (r.top - rootRect.top) * pxToPt - fontSizePt * 0.85),
              size: fontSizePt,
              font: pdfFont,
              color: rgb(tc.r, tc.g, tc.b),
              opacity: tc.a,
            });
          } catch {
            // Skip any unencodable glyph cleanly
          }
        } else if (rects.length > 1) {
          // Multi-line wrapped text node: split by words and match rects loosely by line top
          const words = cleaned.split(' ');
          let lineIdx = 0;
          let lineStart = rects[0];
          const maxLineW = lineStart.width;
          let buf = '';
          const flushLine = () => {
            if (!buf) return;
            try {
              page.drawText(buf, {
                x: Math.max(0, (lineStart.left - rootRect.left) * pxToPt),
                y: Math.max(0, pageH - (lineStart.top - rootRect.top) * pxToPt - fontSizePt * 0.85),
                size: fontSizePt,
                font: pdfFont,
                color: rgb(tc.r, tc.g, tc.b),
                opacity: tc.a,
              });
            } catch {
              // ignore unencodable glyph
            }
            buf = '';
          };
          for (const w of words) {
            const candidate = buf ? `${buf} ${w}` : w;
            let estW = candidate.length * fontSizePt * 0.52;
            try {
              estW = pdfFont.widthOfTextAtSize(candidate, fontSizePt);
            } catch {
              // fallback estimate
            }
            if (buf && estW > Math.max(24, maxLineW * 1.06) && lineIdx + 1 < rects.length) {
              flushLine();
              lineIdx++;
              lineStart = rects[lineIdx];
              buf = w;
            } else {
              buf = candidate;
            }
          }
          flushLine();
        }
      }
    }
    node = walker.nextNode();
  }

  return { page, imagesPlaced, tablesFound };
}

/**
 * Node-compatible fallback converter for unit tests (when no browser DOM exists).
 */
export async function buildOfficePdfNodeFallback(
  file: EngineFileInput,
  options: OfficeToPdfOptions,
): Promise<EngineResult> {
  const lower = file.name.toLowerCase();
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const pageSize: [number, number] = options.pageSize === 'letter' ? [612, 792] : [595.28, 841.89];

  const pageRows: PageFidelityRow[] = [];
  const fallbackPages: number[] = [];
  let tablesFound = 0;
  let imagesFound = 0;
  let imagesPlaced = 0;
  let sourceWords = 0;

  if (lower.endsWith('.ppt')) {
    throw new Error('Legacy binary .ppt files are not supported directly offline. Please save or export as .pptx first.');
  }

  const warnings: string[] = [];

  if (lower.endsWith('.docx')) {
    const inspected = await inspectDocxArchive(file.bytes);
    imagesFound = inspected.mediaCount;
    sourceWords = inspected.wordCount;
    if (inspected.hasTable) tablesFound = 1;
    const isIndic = containsComplexIndicScript(inspected.textContent);
    const page = pdfDoc.addPage(pageSize);
    const font = await pdfDoc.embedStandardFont('Helvetica' as Parameters<PDFDocument['embedStandardFont']>[0]);
    const asciiSafe = inspected.textContent.replace(/[^\x20-\x7E]/g, ' ').trim() || '(Unicode content)';
    page.drawText(asciiSafe.slice(0, 1200), { x: 40, y: pageSize[1] - 60, size: 11, font, maxWidth: pageSize[0] - 80, lineHeight: 15 });
    if (isIndic) fallbackPages.push(1);
    pageRows.push({
      page: 1,
      modeUsed: isIndic ? 'exact' : (options.mode || 'selectable'),
      sourceWords,
      images: inspected.mediaCount,
      tables: tablesFound,
      usedFallback: isIndic,
    });
  } else if (lower.endsWith('.pptx')) {
    const model = await parsePptxArchive(file.bytes);
    imagesFound = model.totalImages;
    warnings.push(...model.warnings);
    const font = await pdfDoc.embedStandardFont('Helvetica' as Parameters<PDFDocument['embedStandardFont']>[0]);

    for (const slide of model.slides) {
      const slideW = Math.max(240, slide.widthPx * PX_TO_PT);
      const slideH = Math.max(180, slide.heightPx * PX_TO_PT);
      const page = pdfDoc.addPage([slideW, slideH]);
      const bgRgb = hexToRgb01(slide.bgHex || 'FFFFFF');
      page.drawRectangle({ x: 0, y: 0, width: slideW, height: slideH, color: rgb(bgRgb.r, bgRgb.g, bgRgb.b) });

      let slideImagesPlaced = 0;
      for (const imgItem of slide.images) {
        try {
          let pdfImg: PDFImage | null = null;
          if (imgItem.mimeType === 'image/jpeg') {
            pdfImg = await pdfDoc.embedJpg(imgItem.bytes);
          } else if (imgItem.mimeType === 'image/png') {
            pdfImg = await pdfDoc.embedPng(imgItem.bytes);
          }
          if (pdfImg) {
            page.drawImage(pdfImg, {
              x: Math.max(0, imgItem.xPx * PX_TO_PT),
              y: Math.max(0, slideH - (imgItem.yPx + imgItem.hPx) * PX_TO_PT),
              width: Math.max(8, imgItem.wPx * PX_TO_PT),
              height: Math.max(8, imgItem.hPx * PX_TO_PT),
            });
            slideImagesPlaced += 1;
            imagesPlaced += 1;
          }
        } catch {
          // Skip invalid embedded image cleanly
        }
      }

      for (const tb of slide.textBoxes) {
        const rawText = tb.paragraphs.map((p) => p.runs.map((r) => r.text).join('')).join('\n');
        const asciiSafe = rawText.replace(/[^\x20-\x7E\n]/g, ' ').trim();
        if (asciiSafe) {
          page.drawText(asciiSafe.slice(0, 800), {
            x: Math.max(16, tb.xPx * PX_TO_PT),
            y: Math.max(24, slideH - tb.yPx * PX_TO_PT - 14),
            size: 11,
            font,
            maxWidth: Math.max(60, tb.wPx * PX_TO_PT),
            lineHeight: 14,
          });
        }
      }

      tablesFound += slide.tables.length;
      sourceWords += slide.wordCount;
      const isIndic = containsComplexIndicScript(slide.textContent);
      if (isIndic) fallbackPages.push(slide.index);
      pageRows.push({
        page: slide.index,
        modeUsed: isIndic ? 'exact' : (options.mode || 'selectable'),
        sourceWords: slide.wordCount,
        images: slideImagesPlaced,
        tables: slide.tables.length,
        usedFallback: isIndic,
      });
    }
  } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    const model = await buildExcelStyledModel(file.bytes, options.selectedSheets);
    imagesFound = model.totalMediaCount;
    const font = await pdfDoc.embedStandardFont('Helvetica' as Parameters<PDFDocument['embedStandardFont']>[0]);
    model.sheets.forEach((sh, i) => {
      const orient =
        options.orientation === 'landscape'
          ? 'landscape'
          : options.orientation === 'portrait'
            ? 'portrait'
            : sh.totalCols > 6
              ? 'landscape'
              : 'portrait';
      const shPageSize: [number, number] =
        orient === 'landscape' ? [pageSize[1], pageSize[0]] : pageSize;
      const page = pdfDoc.addPage(shPageSize);
      tablesFound++;
      let y = shPageSize[1] - 48;
      page.drawText(sh.name.replace(/[^\x20-\x7E]/g, ' ').trim() || `Sheet ${i + 1}`, { x: 36, y, size: 14, font });
      y -= 22;
      let sheetIndic = containsComplexIndicScript(sh.name);
      for (const row of sh.rows.slice(0, 40)) {
        const rawLine = row.filter((c) => !c.skip).map((c) => c.text).join(' | ');
        if (containsComplexIndicScript(rawLine)) sheetIndic = true;
        sourceWords += countWords(rawLine);
        const line = rawLine.replace(/[^\x20-\x7E]/g, ' ');
        page.drawText(line.slice(0, 140), { x: 36, y, size: 9, font });
        y -= 14;
      }
      if (sheetIndic) fallbackPages.push(i + 1);
      imagesPlaced += sh.embeddedMedia.length;
      pageRows.push({
        page: i + 1,
        modeUsed: sheetIndic ? 'exact' : (options.mode || 'selectable'),
        tables: 1,
        images: sh.embeddedMedia.length,
        usedFallback: sheetIndic,
      });
    });
  } else {
    const txt = new TextDecoder().decode(file.bytes);
    sourceWords = countWords(txt);
    const page = pdfDoc.addPage(pageSize);
    const font = await pdfDoc.embedStandardFont('Helvetica' as Parameters<PDFDocument['embedStandardFont']>[0]);
    page.drawText(txt.replace(/[^\x20-\x7E\n]/g, ' ').slice(0, 2000), { x: 40, y: pageSize[1] - 60, size: 11, font, maxWidth: pageSize[0] - 80, lineHeight: 15 });
    pageRows.push({ page: 1, modeUsed: 'selectable', sourceWords });
  }

  const outBytes = new Uint8Array(await pdfDoc.save());
  return {
    files: [{ name: `${stripExtension(file.name)}.pdf`, mimeType: 'application/pdf', bytes: outBytes }],
    summary: `Converted ${file.name} to PDF (${pdfDoc.getPageCount()} page(s)).`,
    warnings,
    fidelityReport: {
      kind: 'officeToPdf',
      totalPages: pdfDoc.getPageCount(),
      sourceWords,
      imagesFound,
      imagesPlaced,
      tablesFound,
      fallbackPages,
      pages: pageRows,
      warnings,
    },
    stats: {
      originalBytes: file.bytes.byteLength,
      outputBytes: outBytes.byteLength,
      pageCount: pdfDoc.getPageCount(),
    },
  };
}

/**
 * Full browser Word / Excel / Text -> PDF engine with docx-preview, SheetJS styled tables,
 * pdf-lib + fontkit bundled subsetted fonts, automatic Indic fallback, html2canvas exact mode,
 * optional searchable OCR overlay, and visual regression similarity report.
 */
export async function officeToPdfEngineOp(
  file: EngineFileInput,
  options: OfficeToPdfOptions,
  ctx?: EngineContext,
): Promise<EngineResult> {
  checkAborted(ctx?.signal);
  if (typeof document === 'undefined') {
    return buildOfficePdfNodeFallback(file, options);
  }

  const lower = file.name.toLowerCase();
  const requestedMode: OfficeToPdfMode = options.mode || 'selectable';
  const dpi: 150 | 200 = options.dpi || 150;
  const runVisualCheck = options.runVisualCheck ?? true;

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '0';
  container.style.background = '#FFFFFF';
  container.style.zIndex = '-1';
  document.body.appendChild(container);

  const warnings: string[] = [];
  const substitutedFonts = new Set<string>();
  const fallbackPages: number[] = [];
  const pageRows: PageFidelityRow[] = [];
  const sourceCanvases: HTMLCanvasElement[] = [];
  let tablesFound = 0;
  let imagesFound = 0;
  let imagesPlaced = 0;

  try {
    let pageEls: HTMLElement[] = [];

    if (lower.endsWith('.ppt')) {
      throw new Error('Legacy binary .ppt files are not supported directly offline. Please save or export as .pptx first.');
    }

    if (lower.endsWith('.docx')) {
      ctx?.onProgress?.(12, 'Rendering Word (.docx) styles, headers, tables and layers...');
      const { renderAsync } = await import('docx-preview');
      const inspected = await inspectDocxArchive(file.bytes);
      imagesFound = inspected.mediaCount;
      const ab = file.bytes.buffer.slice(file.bytes.byteOffset, file.bytes.byteOffset + file.bytes.byteLength) as ArrayBuffer;
      await renderAsync(ab, container, undefined, {
        className: 'docx',
        inWrapper: false,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderEndnotes: true,
        useBase64URL: true,
      });
      pageEls = Array.from(container.querySelectorAll('section.docx')) as HTMLElement[];
      if (pageEls.length === 0) pageEls = [container];
    } else if (lower.endsWith('.pptx')) {
      ctx?.onProgress?.(15, 'Parsing PowerPoint slides, layouts, tables and images...');
      const model = await parsePptxArchive(file.bytes);
      imagesFound = model.totalImages;
      warnings.push(...model.warnings);
      pageEls = renderPptxModelToHtmlPages(model);
      for (const el of pageEls) container.appendChild(el);
    } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
      ctx?.onProgress?.(15, 'Parsing Excel styles, merges, widths and media...');
      const model = await buildExcelStyledModel(file.bytes, options.selectedSheets);
      imagesFound = model.totalMediaCount;
      pageEls = renderExcelModelToHtmlPages(model, options);
      for (const el of pageEls) container.appendChild(el);
    } else {
      ctx?.onProgress?.(18, 'Preparing formatted text document...');
      const text = new TextDecoder().decode(file.bytes);
      const sec = document.createElement('section');
      sec.style.width = options.pageSize === 'letter' ? '816px' : '794px';
      sec.style.minHeight = options.pageSize === 'letter' ? '1056px' : '1123px';
      sec.style.padding = '48px';
      sec.style.boxSizing = 'border-box';
      sec.style.background = '#FFFFFF';
      sec.style.fontFamily = "'Noto Sans', 'Noto Sans Gujarati', 'Noto Sans Devanagari', Arial, sans-serif";
      sec.style.fontSize = `${options.fontSizePt || 11}pt`;
      sec.style.lineHeight = '1.5';
      sec.style.whiteSpace = 'pre-wrap';
      sec.textContent = text;
      container.appendChild(sec);
      pageEls = [sec];
    }

    // Allow images to finish decoding before measuring/capturing
    const imgs = Array.from(container.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.onload = () => res();
                img.onerror = () => res();
              }),
      ),
    );

    // Rasterize any embedded SVG <img> tags cleanly to PNG data URLs so pdf-lib & html2canvas both embed them reliably
    for (const img of imgs) {
      if (img.src.startsWith('data:image/svg+xml')) {
        try {
          const w = Math.max(1, img.naturalWidth || img.width || 240);
          const h = Math.max(1, img.naturalHeight || img.height || 180);
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const cCtx = c.getContext('2d');
          if (cCtx) {
            cCtx.drawImage(img, 0, 0, w, h);
            img.src = c.toDataURL('image/png');
          }
        } catch {
          // Leave original sanitized SVG src if canvas export is unavailable
        }
      }
    }

    const [{ default: html2canvas }, { canvasToBytes, destroyPdfJsDocument, loadPdfJsDocument, renderPdfPageToCanvas, yieldToMainThread }] = await Promise.all([
      import('html2canvas'),
      import('./pdfjsHelper'),
    ]);
    const pdfDoc = await PDFDocument.create();
    pdfDoc.registerFontkit(fontkit);
    const fontCache = new Map<string, PDFFont>();
    const rasterScale = dpi / 96;

    for (let i = 0; i < pageEls.length; i++) {
      checkAborted(ctx?.signal);
      const el = pageEls[i];
      const pageNum = i + 1;
      ctx?.onProgress?.(
        22 + Math.round((pageNum / pageEls.length) * 56),
        `Generating PDF page ${pageNum} of ${pageEls.length}...`,
      );

      let pageMode: OfficeToPdfMode = requestedMode;
      let usedFallback = false;
      let fallbackReason: string | undefined;

      if (pageMode === 'selectable') {
        const check = pageRequiresExactFallback(el);
        if (check.needsExact) {
          pageMode = 'exact';
          usedFallback = true;
          fallbackReason = check.reason;
          fallbackPages.push(pageNum);
          warnings.push(`Page ${pageNum} auto-switched to Exact mode (${check.reason}).`);
        }
      }

      if (pageMode === 'exact') {
        const canvas = await html2canvas(el, {
          backgroundColor: '#FFFFFF',
          scale: rasterScale,
          logging: false,
          useCORS: true,
        });
        sourceCanvases.push(canvas);
        const pageW = (el.offsetWidth || 794) * (72 / 96);
        const pageH = (canvas.height / rasterScale) * (72 / 96);
        const jpgBytes = await canvasToBytes(canvas, 'image/jpeg', 0.9);
        const pdfImg = await pdfDoc.embedJpg(jpgBytes);
        const page = pdfDoc.addPage([pageW, pageH]);
        page.drawImage(pdfImg, { x: 0, y: 0, width: pageW, height: pageH });

        const pageImgs = el.querySelectorAll('img').length;
        const pageTables = el.querySelectorAll('table').length;
        imagesPlaced += pageImgs;
        tablesFound += pageTables;
        pageRows.push({
          page: pageNum,
          modeUsed: 'exact',
          images: pageImgs,
          tables: pageTables,
          usedFallback,
          note: fallbackReason,
        });
      } else {
        // Capture reference canvas for visual diff when requested
        if (runVisualCheck && i < 6) {
          try {
            sourceCanvases.push(
              await html2canvas(el, { backgroundColor: '#FFFFFF', scale: 0.75, logging: false, useCORS: true }),
            );
          } catch {
            // ignore visual ref capture errors
          }
        }
        const drawn = await drawDomPageSelectable(pdfDoc, el, fontCache, substitutedFonts);
        imagesPlaced += drawn.imagesPlaced;
        tablesFound += drawn.tablesFound;
        pageRows.push({
          page: pageNum,
          modeUsed: 'selectable',
          images: drawn.imagesPlaced,
          tables: drawn.tablesFound,
          sourceWords: countWords(el.innerText || ''),
        });
      }
      await yieldToMainThread();
    }

    let outBytes = new Uint8Array(await pdfDoc.save({ useObjectStreams: true }));

    // Optional one-click searchable OCR text overlay for exact rasterized pages
    if (options.addSearchableOcr && (requestedMode === 'exact' || fallbackPages.length > 0)) {
      ctx?.onProgress?.(82, 'Adding searchable OCR text layer...');
      try {
        const { ocrOp } = await import('./advancedOps');
        const ocrRes = await ocrOp(
          { name: `${stripExtension(file.name)}.pdf`, mimeType: 'application/pdf', bytes: outBytes },
          { language: 'eng+guj', outputSearchablePdf: true, outputTextFile: false },
          ctx,
        );
        const searchableFile = ocrRes.files.find((f) => f.mimeType === 'application/pdf');
        if (searchableFile) outBytes = new Uint8Array(searchableFile.bytes);
        for (const row of pageRows) {
          if (row.modeUsed === 'exact') row.ocrUsed = true;
        }
      } catch {
        warnings.push('Searchable OCR overlay could not complete offline. Visual PDF was still saved.');
      }
    }

    // Visual regression similarity check against rendered output PDF
    let avgSimilarityPct: number | undefined;
    if (runVisualCheck && sourceCanvases.length > 0) {
      ctx?.onProgress?.(92, 'Comparing rendered pages for fidelity score...');
      try {
        const outPdfJs = await loadPdfJsDocument(outBytes);
        try {
          const checkCount = Math.min(6, sourceCanvases.length, outPdfJs.numPages);
          let sum = 0;
          for (let i = 0; i < checkCount; i++) {
            const pdfCanvas = await renderPdfPageToCanvas(outPdfJs, i + 1, 0.75);
            const diff = compareCanvasesSimilarity(sourceCanvases[i], pdfCanvas, 200);
            if (pageRows[i]) pageRows[i].similarityPct = diff.similarityPct;
            sum += diff.similarityPct;
            if (diff.warnBelow90) {
              warnings.push(`Page ${i + 1} visual similarity is ${diff.similarityPct}% (below 90%). Try Exact mode for pixel-faithful look.`);
            }
          }
          if (checkCount > 0) avgSimilarityPct = Math.round((sum / checkCount) * 10) / 10;
        } finally {
          await destroyPdfJsDocument(outPdfJs);
        }
      } catch {
        // Never fail export due to visual diff helper
      }
    }

    if (!isStoreMsixBuild()) {
      warnings.push(
        'Browser Office-to-PDF preserves rich layouts via local rendering and bundled Noto/Liberation fonts. A future native Windows LibreOffice engine gives even closer Office theme parity.',
      );
    }

    const report: FidelityReport = {
      kind: 'officeToPdf',
      totalPages: pageEls.length,
      imagesFound: Math.max(imagesFound, imagesPlaced),
      imagesPlaced,
      tablesFound,
      fontsSubstituted: Array.from(substitutedFonts),
      fallbackPages,
      avgSimilarityPct,
      pages: pageRows,
      warnings,
    };

    ctx?.onProgress?.(100, 'Done');
    return {
      files: [
        {
          name: `${stripExtension(file.name)}.pdf`,
          mimeType: 'application/pdf',
          bytes: outBytes,
        },
      ],
      summary: `Converted ${file.name} to PDF (${pageEls.length} page(s), ${requestedMode} mode).`,
      warnings,
      fidelityReport: report,
      stats: {
        originalBytes: file.bytes.byteLength,
        outputBytes: outBytes.byteLength,
        pageCount: pageEls.length,
      },
    };
  } finally {
    container.remove();
  }
}

// Re-export fallback font constant reference so bundler keeps font paths discoverable
export { BUNDLED_FONT_FILES };
