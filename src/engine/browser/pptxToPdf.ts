import JSZip from 'jszip';
import { containsComplexIndicScript, countWords, normalizeHex6 } from '../../utils/docConversionHelpers';
import { isSvgInput, sanitizeSvg } from '../../utils/svgSanitizer';

const EMU_PER_PX_96 = 9525; // 914400 EMU/inch / 96 px/inch
const PX_TO_PT = 72 / 96;

const MAX_ZIP_ENTRIES = 2500;
const MAX_XML_BYTES = 12 * 1024 * 1024; // 12 MiB per XML part
const MAX_MEDIA_BYTES = 16 * 1024 * 1024; // 16 MiB per media asset
const MAX_TOTAL_MEDIA_BYTES = 64 * 1024 * 1024;

export interface PptxTextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  fontSizePt: number;
  colorHex: string;
  fontFamily?: string;
}

export interface PptxParagraph {
  align: 'left' | 'center' | 'right' | 'justify';
  bullet?: string;
  level: number;
  runs: PptxTextRun[];
}

export interface PptxTextBox {
  xPx: number;
  yPx: number;
  wPx: number;
  hPx: number;
  bgHex?: string;
  borderHex?: string;
  borderWidthPx?: number;
  verticalAlign: 'top' | 'middle' | 'bottom';
  paragraphs: PptxParagraph[];
}

export interface PptxImageItem {
  xPx: number;
  yPx: number;
  wPx: number;
  hPx: number;
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface PptxTableCell {
  text: string;
  bold: boolean;
  colorHex: string;
  bgHex?: string;
  align: 'left' | 'center' | 'right';
  colSpan: number;
  rowSpan: number;
  skip: boolean;
}

export interface PptxTableItem {
  xPx: number;
  yPx: number;
  wPx: number;
  hPx: number;
  colWidthsPx: number[];
  rows: PptxTableCell[][];
}

export interface PptxSlideModel {
  index: number;
  widthPx: number;
  heightPx: number;
  bgHex: string;
  textBoxes: PptxTextBox[];
  images: PptxImageItem[];
  tables: PptxTableItem[];
  textContent: string;
  wordCount: number;
}

export interface PptxPresentationModel {
  widthPx: number;
  heightPx: number;
  slides: PptxSlideModel[];
  totalImages: number;
  totalTables: number;
  warnings: string[];
}

interface TransformBox {
  x: number;
  y: number;
  w: number;
  h: number;
  chX?: number;
  chY?: number;
  chW?: number;
  chH?: number;
}

interface RelEntry {
  id: string;
  type: string;
  target: string;
  external: boolean;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);/g, (_, dec: string) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function sanitizeXmlString(raw: string): string {
  return raw
    .replace(/<!DOCTYPE\b[^[>]*(\[[\s\S]*?\])?[^>]*>/gi, '')
    .replace(/<!(?:ENTITY|ATTLIST|ELEMENT|NOTATION)\b[^>]*>/gi, '')
    .replace(/<\?xml-stylesheet\b[\s\S]*?\?>/gi, '');
}

function parseAttrMap(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:@][A-Za-z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrText)) !== null) {
    attrs[m[1]] = decodeXmlEntities(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

/**
 * Extracts balanced XML elements matching exact tag name (e.g. "p:sp", "a:p", "a:tbl").
 * Handles self-closing tags and same-name nested elements properly.
 */
function extractTagBlocks(xml: string, tagName: string): Array<{ attrs: Record<string, string>; inner: string; raw: string }> {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tokenRe = new RegExp(`<(\\/)?${escaped}\\b((?:[^>"']|"[^"]*"|'[^']*')*?)(\\/)?>`, 'g');
  const out: Array<{ attrs: Record<string, string>; inner: string; raw: string }> = [];

  let depth = 0;
  let openStart = -1;
  let openEnd = -1;
  let openAttrs: Record<string, string> = {};
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(xml)) !== null) {
    const isClose = Boolean(match[1]);
    const isSelfClose = Boolean(match[3]);
    const tagStart = match.index;
    const tagEnd = tokenRe.lastIndex;

    if (!isClose && isSelfClose) {
      if (depth === 0) {
        out.push({
          attrs: parseAttrMap(match[2] || ''),
          inner: '',
          raw: xml.slice(tagStart, tagEnd),
        });
      }
      continue;
    }

    if (!isClose) {
      if (depth === 0) {
        openStart = tagStart;
        openEnd = tagEnd;
        openAttrs = parseAttrMap(match[2] || '');
      }
      depth += 1;
    } else if (depth > 0) {
      depth -= 1;
      if (depth === 0) {
        out.push({
          attrs: openAttrs,
          inner: xml.slice(openEnd, tagStart),
          raw: xml.slice(openStart, tagEnd),
        });
      }
    }
  }

  return out;
}

function firstTagBlock(xml: string, tagName: string) {
  return extractTagBlocks(xml, tagName)[0] || null;
}

function emuToPx(raw: string | undefined, fallback = 0): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return n / EMU_PER_PX_96;
}

function normalizeZipPath(baseDir: string, target: string): string | null {
  const cleanTarget = target.replace(/\\/g, '/').trim();
  if (!cleanTarget || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleanTarget) || cleanTarget.startsWith('//')) {
    return null;
  }
  const combined = cleanTarget.startsWith('/') ? cleanTarget.slice(1) : `${baseDir}${cleanTarget}`;
  const segments = combined.split('/');
  const resolved: string[] = [];
  for (const seg of segments) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      if (resolved.length === 0) return null; // path traversal outside ZIP root
      resolved.pop();
    } else {
      resolved.push(seg);
    }
  }
  return resolved.join('/');
}

function parseRelsXml(xml: string): Map<string, RelEntry> {
  const map = new Map<string, RelEntry>();
  const cleaned = sanitizeXmlString(xml);
  for (const rel of extractTagBlocks(cleaned, 'Relationship')) {
    const id = rel.attrs.Id || '';
    const target = rel.attrs.Target || '';
    const external = (rel.attrs.TargetMode || '').toLowerCase() === 'external';
    if (id && target) {
      map.set(id, {
        id,
        type: rel.attrs.Type || '',
        target,
        external,
      });
    }
  }
  return map;
}

const DEFAULT_THEME_COLORS: Record<string, string> = {
  dk1: '1B2A2A',
  tx1: '1B2A2A',
  lt1: 'FFFFFF',
  bg1: 'FFFFFF',
  dk2: '334155',
  tx2: '334155',
  lt2: 'F1F5F9',
  bg2: 'F1F5F9',
  accent1: '0F9D8A',
  accent2: '0B6E62',
  accent3: '2563EB',
  accent4: 'D97706',
  accent5: '7C3AED',
  accent6: '059669',
};

function parseThemeColors(themeXml: string | undefined): Record<string, string> {
  const palette: Record<string, string> = { ...DEFAULT_THEME_COLORS };
  if (!themeXml) return palette;
  const cleaned = sanitizeXmlString(themeXml);
  const keys = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
  for (const key of keys) {
    const block = firstTagBlock(cleaned, `a:${key}`);
    if (!block) continue;
    const srgb = firstTagBlock(block.inner, 'a:srgbClr');
    const sys = firstTagBlock(block.inner, 'a:sysClr');
    const hex = srgb?.attrs.val || sys?.attrs.lastClr;
    if (hex && /^[0-9a-fA-F]{6}$/.test(hex)) {
      palette[key] = hex.toUpperCase();
    }
  }
  palette.tx1 = palette.dk1;
  palette.bg1 = palette.lt1;
  palette.tx2 = palette.dk2;
  palette.bg2 = palette.lt2;
  return palette;
}

function resolveColorFromXml(xmlFragment: string, theme: Record<string, string>): string | undefined {
  const solid = firstTagBlock(xmlFragment, 'a:solidFill');
  if (!solid) return undefined;
  const srgb = firstTagBlock(solid.inner, 'a:srgbClr');
  if (srgb?.attrs.val) {
    return normalizeHex6(`#${srgb.attrs.val}`, '1B2A2A');
  }
  const scheme = firstTagBlock(solid.inner, 'a:schemeClr');
  if (scheme?.attrs.val) {
    return theme[scheme.attrs.val] || '1B2A2A';
  }
  const prst = firstTagBlock(solid.inner, 'a:prstClr');
  if (prst?.attrs.val) {
    const v = prst.attrs.val.toLowerCase();
    if (v === 'white') return 'FFFFFF';
    if (v === 'black') return '000000';
    if (v === 'red') return 'DC2626';
    if (v === 'blue') return '2563EB';
    if (v === 'green') return '16A34A';
  }
  return undefined;
}

function parseTransformBox(xfrmXml: string, parentGroup?: TransformBox): TransformBox | null {
  const off = firstTagBlock(xfrmXml, 'a:off');
  const ext = firstTagBlock(xfrmXml, 'a:ext');
  if (!off && !ext) return null;

  let x = emuToPx(off?.attrs.x, 0);
  let y = emuToPx(off?.attrs.y, 0);
  let w = Math.max(4, emuToPx(ext?.attrs.cx, 120));
  let h = Math.max(4, emuToPx(ext?.attrs.cy, 40));

  if (parentGroup) {
    const chW = parentGroup.chW && parentGroup.chW > 0 ? parentGroup.chW : parentGroup.w;
    const chH = parentGroup.chH && parentGroup.chH > 0 ? parentGroup.chH : parentGroup.h;
    const chX = parentGroup.chX ?? 0;
    const chY = parentGroup.chY ?? 0;
    x = parentGroup.x + ((x - chX) / chW) * parentGroup.w;
    y = parentGroup.y + ((y - chY) / chH) * parentGroup.h;
    w = (w / chW) * parentGroup.w;
    h = (h / chH) * parentGroup.h;
  }

  const chOff = firstTagBlock(xfrmXml, 'a:chOff');
  const chExt = firstTagBlock(xfrmXml, 'a:chExt');

  return {
    x,
    y,
    w,
    h,
    chX: chOff ? emuToPx(chOff.attrs.x, 0) : undefined,
    chY: chOff ? emuToPx(chOff.attrs.y, 0) : undefined,
    chW: chExt ? emuToPx(chExt.attrs.cx, w) : undefined,
    chH: chExt ? emuToPx(chExt.attrs.cy, h) : undefined,
  };
}

function parseParagraphs(
  txBodyXml: string,
  theme: Record<string, string>,
  defaultFontSizePt: number,
  defaultBold = false,
): PptxParagraph[] {
  const paragraphs: PptxParagraph[] = [];
  const pBlocks = extractTagBlocks(txBodyXml, 'a:p');
  let autoIndex = 1;

  for (const pBlock of pBlocks) {
    const pPr = firstTagBlock(pBlock.inner, 'a:pPr');
    const algn = pPr?.attrs.algn || 'l';
    const align: PptxParagraph['align'] =
      algn === 'ctr' ? 'center' : algn === 'r' ? 'right' : algn === 'just' ? 'justify' : 'left';
    const level = Math.max(0, Math.min(6, Number(pPr?.attrs.lvl || 0) || 0));

    let bullet: string | undefined;
    if (pPr) {
      const hasBuNone = Boolean(firstTagBlock(pPr.inner, 'a:buNone'));
      const buChar = firstTagBlock(pPr.inner, 'a:buChar');
      const buAuto = firstTagBlock(pPr.inner, 'a:buAutoNum');
      if (!hasBuNone && buChar?.attrs.char) {
        bullet = buChar.attrs.char;
      } else if (!hasBuNone && buAuto) {
        bullet = `${autoIndex}.`;
        autoIndex += 1;
      }
    }

    const runs: PptxTextRun[] = [];
    // Walk direct children a:r, a:fld, and a:br in source order
    const childRe = /<(a:r|a:fld|a:br)\b(?:[^>"']|"[^"]*"|'[^']*')*(?:\/>|>[\s\S]*?<\/\1>)/g;
    let m: RegExpExecArray | null;
    while ((m = childRe.exec(pBlock.inner)) !== null) {
      const tag = m[1];
      const snippet = m[0];
      if (tag === 'a:br') {
        runs.push({
          text: '\n',
          bold: defaultBold,
          italic: false,
          fontSizePt: defaultFontSizePt,
          colorHex: theme.tx1 || '1B2A2A',
        });
        continue;
      }

      const tBlock = firstTagBlock(snippet, 'a:t');
      const text = tBlock ? decodeXmlEntities(tBlock.inner) : '';
      if (!text) continue;

      const rPr = firstTagBlock(snippet, 'a:rPr');
      const szRaw = rPr?.attrs.sz ? Number(rPr.attrs.sz) : NaN;
      const fontSizePt = Number.isFinite(szRaw) && szRaw > 0 ? Math.max(7, Math.min(96, szRaw / 100)) : defaultFontSizePt;
      const bold = rPr?.attrs.b === '1' || rPr?.attrs.b === 'true' || (rPr?.attrs.b === undefined && defaultBold);
      const italic = rPr?.attrs.i === '1' || rPr?.attrs.i === 'true';
      const colorHex = (rPr ? resolveColorFromXml(rPr.inner, theme) : undefined) || theme.tx1 || '1B2A2A';
      const latin = rPr ? firstTagBlock(rPr.inner, 'a:latin') : null;
      const fontFamily = latin?.attrs.typeface && !latin.attrs.typeface.startsWith('+') ? latin.attrs.typeface : undefined;

      runs.push({
        text,
        bold,
        italic,
        fontSizePt,
        colorHex,
        fontFamily,
      });
    }

    if (runs.length > 0) {
      paragraphs.push({ align, bullet, level, runs });
    }
  }

  return paragraphs;
}

function parseSlideTable(
  tblXml: string,
  box: TransformBox,
  theme: Record<string, string>,
): PptxTableItem | null {
  const gridCols = extractTagBlocks(tblXml, 'a:gridCol');
  const rawWidths = gridCols.map((c) => Math.max(24, emuToPx(c.attrs.w, 80)));
  const trBlocks = extractTagBlocks(tblXml, 'a:tr');
  if (trBlocks.length === 0) return null;

  const numCols = Math.max(
    rawWidths.length,
    ...trBlocks.map((tr) => extractTagBlocks(tr.inner, 'a:tc').length),
    1,
  );
  const sumRaw = rawWidths.reduce((s, w) => s + w, 0);
  const colWidthsPx: number[] = [];
  for (let c = 0; c < numCols; c++) {
    if (sumRaw > 0 && rawWidths[c] !== undefined) {
      colWidthsPx.push(Math.max(24, (rawWidths[c] / sumRaw) * box.w));
    } else {
      colWidthsPx.push(Math.max(24, box.w / numCols));
    }
  }

  const rows: PptxTableCell[][] = [];
  for (let rIdx = 0; rIdx < trBlocks.length; rIdx++) {
    const tcs = extractTagBlocks(trBlocks[rIdx].inner, 'a:tc');
    const rowCells: PptxTableCell[] = [];
    for (const tc of tcs) {
      const hMerge = tc.attrs.hMerge === '1' || tc.attrs.hMerge === 'true';
      const vMerge = tc.attrs.vMerge === '1' || tc.attrs.vMerge === 'true';
      const colSpan = Math.max(1, Number(tc.attrs.gridSpan || 1) || 1);
      const rowSpan = Math.max(1, Number(tc.attrs.rowSpan || 1) || 1);
      const tcPr = firstTagBlock(tc.inner, 'a:tcPr');
      const bgHex = tcPr ? resolveColorFromXml(tcPr.inner, theme) : undefined;
      const txBody = firstTagBlock(tc.inner, 'a:txBody');
      const paras = txBody ? parseParagraphs(txBody.inner, theme, 11, rIdx === 0) : [];
      const text = paras.map((p) => p.runs.map((r) => r.text).join('')).join('\n').trim();
      const firstRun = paras[0]?.runs[0];

      rowCells.push({
        text,
        bold: firstRun?.bold ?? rIdx === 0,
        colorHex: firstRun?.colorHex || theme.tx1 || '1B2A2A',
        bgHex,
        align: paras[0]?.align === 'center' ? 'center' : paras[0]?.align === 'right' ? 'right' : 'left',
        colSpan,
        rowSpan,
        skip: hMerge || vMerge,
      });
    }
    rows.push(rowCells);
  }

  return {
    xPx: box.x,
    yPx: box.y,
    wPx: box.w,
    hPx: box.h,
    colWidthsPx,
    rows,
  };
}

function mimeFromMediaExt(path: string): string | null {
  const lower = path.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return null;
}

async function readZipTextSafe(zip: JSZip, path: string): Promise<string | null> {
  const entry = zip.file(path);
  if (!entry || entry.dir) return null;
  const bytes = await entry.async('uint8array');
  if (bytes.byteLength > MAX_XML_BYTES) {
    throw new Error(`Presentation XML part "${path}" exceeds safety limit (12 MB).`);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

/**
 * Safely parses a .pptx OOXML archive into positioned slide text boxes, tables, and embedded media.
 * External relationship targets, scripts, path traversal, and SVG active payloads are stripped/ignored.
 */
export async function parsePptxArchive(bytes: Uint8Array): Promise<PptxPresentationModel> {
  if (bytes.byteLength === 0) {
    throw new Error('PowerPoint file is empty.');
  }

  const zip = await JSZip.loadAsync(bytes);
  const allEntries = Object.keys(zip.files);
  if (allEntries.length > MAX_ZIP_ENTRIES) {
    throw new Error('Presentation archive contains too many entries to process safely.');
  }
  for (const name of allEntries) {
    if (name.includes('..') || name.startsWith('/')) {
      throw new Error('Presentation archive contains an unsafe file path.');
    }
  }

  const warnings: string[] = [];
  const presXmlRaw = await readZipTextSafe(zip, 'ppt/presentation.xml');
  if (!presXmlRaw) {
    throw new Error('Invalid .pptx file: missing ppt/presentation.xml.');
  }
  const presXml = sanitizeXmlString(presXmlRaw);
  const sldSz = firstTagBlock(presXml, 'p:sldSz');
  const widthPx = Math.max(320, Math.min(2400, Math.round(emuToPx(sldSz?.attrs.cx, 1280))));
  const heightPx = Math.max(240, Math.min(1800, Math.round(emuToPx(sldSz?.attrs.cy, 720))));

  const themeXml = await readZipTextSafe(zip, 'ppt/theme/theme1.xml');
  const theme = parseThemeColors(themeXml || undefined);

  const presRelsRaw = await readZipTextSafe(zip, 'ppt/_rels/presentation.xml.rels');
  const presRels = presRelsRaw ? parseRelsXml(presRelsRaw) : new Map<string, RelEntry>();

  // Resolve slide paths in presentation order
  const orderedSlidePaths: string[] = [];
  const seenSlidePaths = new Set<string>();
  const sldIdLst = firstTagBlock(presXml, 'p:sldIdLst');
  if (sldIdLst) {
    for (const sldId of extractTagBlocks(sldIdLst.inner, 'p:sldId')) {
      const rId = sldId.attrs['r:id'] || '';
      const rel = presRels.get(rId);
      if (!rel || rel.external) continue;
      const normalized = normalizeZipPath('ppt/', rel.target);
      if (normalized && normalized.startsWith('ppt/slides/') && !seenSlidePaths.has(normalized)) {
        seenSlidePaths.add(normalized);
        orderedSlidePaths.push(normalized);
      }
    }
  }

  if (orderedSlidePaths.length === 0) {
    const fallbackSlides = allEntries
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
        const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
        return na - nb;
      });
    orderedSlidePaths.push(...fallbackSlides);
  }

  if (orderedSlidePaths.length === 0) {
    throw new Error('PowerPoint presentation contains no readable slides.');
  }

  const slides: PptxSlideModel[] = [];
  let totalImages = 0;
  let totalTables = 0;
  let totalMediaBytes = 0;
  let skippedExternalCount = 0;

  for (let i = 0; i < orderedSlidePaths.length; i++) {
    const slidePath = orderedSlidePaths[i];
    const slideXmlRaw = await readZipTextSafe(zip, slidePath);
    if (!slideXmlRaw) continue;
    const slideXml = sanitizeXmlString(slideXmlRaw);

    const slideFile = slidePath.split('/').pop()!;
    const relsPath = `ppt/slides/_rels/${slideFile}.rels`;
    const slideRelsRaw = await readZipTextSafe(zip, relsPath);
    const slideRels = slideRelsRaw ? parseRelsXml(slideRelsRaw) : new Map<string, RelEntry>();

    // Slide background color (optional solid fill)
    let bgHex = 'FFFFFF';
    const bgBlock = firstTagBlock(slideXml, 'p:bg');
    if (bgBlock) {
      bgHex = resolveColorFromXml(bgBlock.inner, theme) || 'FFFFFF';
    }

    const textBoxes: PptxTextBox[] = [];
    const images: PptxImageItem[] = [];
    const tables: PptxTableItem[] = [];
    const slideTextParts: string[] = [];

    const spTree = firstTagBlock(slideXml, 'p:spTree');
    const treeInner = spTree ? spTree.inner : slideXml;

    const processShapeTree = async (xmlBody: string, parentGroup?: TransformBox) => {
      // Walk direct structural items in this spTree/grpSp (p:sp, p:pic, p:graphicFrame, p:grpSp)
      // Extract child tags sequentially using token scanner so nested grpSp elements don't duplicate
      const childTagRe = /<(p:sp|p:pic|p:graphicFrame|p:grpSp)\b/g;
      let pos = 0;
      while (pos < xmlBody.length) {
        childTagRe.lastIndex = pos;
        const next = childTagRe.exec(xmlBody);
        if (!next) break;
        const tag = next[1];
        const blocks = extractTagBlocks(xmlBody.slice(next.index), tag);
        if (blocks.length === 0) {
          pos = next.index + tag.length + 1;
          continue;
        }
        const blk = blocks[0];
        pos = next.index + blk.raw.length;

        if (tag === 'p:grpSp') {
          const grpPr = firstTagBlock(blk.inner, 'p:grpSpPr');
          const grpXfrm = grpPr ? firstTagBlock(grpPr.inner, 'a:xfrm') : null;
          const grpBox = grpXfrm ? parseTransformBox(grpXfrm.inner, parentGroup) || parentGroup : parentGroup;
          // Recurse past p:nvGrpSpPr and p:grpSpPr
          const afterProps = grpPr ? blk.inner.slice(blk.inner.indexOf(grpPr.raw) + grpPr.raw.length) : blk.inner;
          await processShapeTree(afterProps, grpBox);
          continue;
        }

        if (tag === 'p:sp') {
          const nvPr = firstTagBlock(blk.inner, 'p:nvSpPr');
          const ph = nvPr ? firstTagBlock(nvPr.inner, 'p:ph') : null;
          const phType = ph?.attrs.type || '';
          const isTitle = phType === 'title' || phType === 'ctrTitle';
          const isSubTitle = phType === 'subTitle';

          const spPr = firstTagBlock(blk.inner, 'p:spPr');
          const xfrm = spPr ? firstTagBlock(spPr.inner, 'a:xfrm') : null;
          let box = xfrm ? parseTransformBox(xfrm.inner, parentGroup) : null;
          if (!box) {
            // Reasonable placeholder fallback geometry if layout inherited from master
            if (isTitle) {
              box = { x: Math.round(widthPx * 0.06), y: Math.round(heightPx * 0.06), w: Math.round(widthPx * 0.88), h: Math.round(heightPx * 0.16) };
            } else if (isSubTitle) {
              box = { x: Math.round(widthPx * 0.1), y: Math.round(heightPx * 0.3), w: Math.round(widthPx * 0.8), h: Math.round(heightPx * 0.18) };
            } else {
              const offsetY = Math.round(heightPx * 0.24) + textBoxes.length * Math.round(heightPx * 0.14);
              box = { x: Math.round(widthPx * 0.06), y: Math.min(heightPx - 80, offsetY), w: Math.round(widthPx * 0.88), h: Math.round(heightPx * 0.56) };
            }
          }

          const shapeBg = spPr ? resolveColorFromXml(spPr.inner, theme) : undefined;
          const ln = spPr ? firstTagBlock(spPr.inner, 'a:ln') : null;
          const borderHex = ln ? resolveColorFromXml(ln.inner, theme) : undefined;
          const borderWidthPx = ln?.attrs.w ? Math.max(1, Math.round(emuToPx(ln.attrs.w, 1))) : undefined;

          const txBody = firstTagBlock(blk.inner, 'p:txBody') || firstTagBlock(blk.inner, 'a:txBody');
          const bodyPr = txBody ? firstTagBlock(txBody.inner, 'a:bodyPr') : null;
          const vAnchor = bodyPr?.attrs.anchor;
          const verticalAlign: PptxTextBox['verticalAlign'] =
            vAnchor === 'ctr' ? 'middle' : vAnchor === 'b' ? 'bottom' : 'top';

          const defaultPt = isTitle ? 28 : isSubTitle ? 18 : 14;
          const paragraphs = txBody ? parseParagraphs(txBody.inner, theme, defaultPt, isTitle) : [];
          for (const p of paragraphs) {
            const line = p.runs.map((r) => r.text).join('');
            if (line.trim()) slideTextParts.push(line.trim());
          }

          if (paragraphs.length > 0 || shapeBg || borderHex) {
            textBoxes.push({
              xPx: box.x,
              yPx: box.y,
              wPx: box.w,
              hPx: box.h,
              bgHex: shapeBg,
              borderHex,
              borderWidthPx,
              verticalAlign,
              paragraphs,
            });
          }
          continue;
        }

        if (tag === 'p:pic') {
          const spPr = firstTagBlock(blk.inner, 'p:spPr');
          const xfrm = spPr ? firstTagBlock(spPr.inner, 'a:xfrm') : null;
          const box = xfrm ? parseTransformBox(xfrm.inner, parentGroup) : null;
          const blipFill = firstTagBlock(blk.inner, 'p:blipFill');
          const blip = blipFill ? firstTagBlock(blipFill.inner, 'a:blip') : null;
          const rId = blip?.attrs['r:embed'] || blip?.attrs['r:link'] || '';
          const rel = rId ? slideRels.get(rId) : undefined;
          if (!box || !rel) continue;

          if (rel.external || blip?.attrs['r:link']) {
            skippedExternalCount += 1;
            continue;
          }

          const resolvedMedia = normalizeZipPath('ppt/slides/', rel.target);
          if (!resolvedMedia || !resolvedMedia.startsWith('ppt/')) {
            skippedExternalCount += 1;
            continue;
          }

          const mediaEntry = zip.file(resolvedMedia);
          const mime = mimeFromMediaExt(resolvedMedia);
          if (!mediaEntry || mediaEntry.dir || !mime) continue;

          let mediaBytes = await mediaEntry.async('uint8array');
          if (mediaBytes.byteLength > MAX_MEDIA_BYTES || totalMediaBytes + mediaBytes.byteLength > MAX_TOTAL_MEDIA_BYTES) {
            warnings.push(`Slide ${i + 1}: skipped oversized embedded media (${resolvedMedia}).`);
            continue;
          }

          let finalMime = mime;
          if (mime === 'image/svg+xml' || isSvgInput(mediaBytes, mime, resolvedMedia)) {
            const sanitized = sanitizeSvg(mediaBytes);
            mediaBytes = new TextEncoder().encode(sanitized.safeSvg);
            finalMime = 'image/svg+xml';
          }

          totalMediaBytes += mediaBytes.byteLength;
          totalImages += 1;
          images.push({
            xPx: box.x,
            yPx: box.y,
            wPx: box.w,
            hPx: box.h,
            name: resolvedMedia.split('/').pop() || 'image',
            mimeType: finalMime,
            bytes: mediaBytes,
          });
          continue;
        }

        if (tag === 'p:graphicFrame') {
          const xfrm = firstTagBlock(blk.inner, 'p:xfrm') || firstTagBlock(blk.inner, 'a:xfrm');
          const box = xfrm
            ? parseTransformBox(xfrm.inner, parentGroup)
            : { x: Math.round(widthPx * 0.06), y: Math.round(heightPx * 0.22), w: Math.round(widthPx * 0.88), h: Math.round(heightPx * 0.55) };
          if (!box) continue;

          const tbl = firstTagBlock(blk.inner, 'a:tbl');
          if (tbl) {
            const parsedTbl = parseSlideTable(tbl.inner, box, theme);
            if (parsedTbl) {
              totalTables += 1;
              tables.push(parsedTbl);
              for (const row of parsedTbl.rows) {
                const rowText = row.filter((c) => !c.skip && c.text).map((c) => c.text).join(' ');
                if (rowText) slideTextParts.push(rowText);
              }
            }
          } else {
            // SmartArt / embedded chart text fallback
            const tMatches = Array.from(blk.inner.matchAll(/<a:t\b[^>]*>([^<]*)<\/a:t>/g))
              .map((m) => decodeXmlEntities(m[1]).trim())
              .filter(Boolean);
            if (tMatches.length > 0) {
              const joined = tMatches.join(' · ');
              slideTextParts.push(joined);
              textBoxes.push({
                xPx: box.x,
                yPx: box.y,
                wPx: box.w,
                hPx: box.h,
                bgHex: 'F8FAFC',
                borderHex: 'CBD5E1',
                borderWidthPx: 1,
                verticalAlign: 'middle',
                paragraphs: [
                  {
                    align: 'center',
                    level: 0,
                    runs: [{ text: joined, bold: false, italic: false, fontSizePt: 12, colorHex: '334155' }],
                  },
                ],
              });
            }
          }
        }
      }
    };

    await processShapeTree(treeInner);

    const textContent = slideTextParts.join(' ').replace(/\s+/g, ' ').trim();
    slides.push({
      index: i + 1,
      widthPx,
      heightPx,
      bgHex,
      textBoxes,
      images,
      tables,
      textContent,
      wordCount: countWords(textContent),
    });
  }

  if (skippedExternalCount > 0) {
    warnings.push(`Blocked ${skippedExternalCount} external media/slide reference(s) for offline privacy.`);
  }

  return {
    widthPx,
    heightPx,
    slides,
    totalImages,
    totalTables,
    warnings,
  };
}

function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mimeType};base64,${btoa(binary)}`;
}

/**
 * Renders parsed PPTX slides into DOM <section> elements sized accurately to the slide deck.
 */
export function renderPptxModelToHtmlPages(model: PptxPresentationModel): HTMLElement[] {
  const sections: HTMLElement[] = [];

  for (const slide of model.slides) {
    const sec = document.createElement('section');
    sec.className = 'droppdf-pptx-slide';
    sec.style.position = 'relative';
    sec.style.width = `${slide.widthPx}px`;
    sec.style.height = `${slide.heightPx}px`;
    sec.style.overflow = 'hidden';
    sec.style.boxSizing = 'border-box';
    sec.style.backgroundColor = `#${slide.bgHex || 'FFFFFF'}`;
    sec.style.fontFamily =
      "'Noto Sans', 'Noto Sans Gujarati', 'Noto Sans Devanagari', 'Liberation Sans', Arial, sans-serif";
    sec.style.color = '#1B2A2A';

    for (const tb of slide.textBoxes) {
      const boxEl = document.createElement('div');
      boxEl.style.position = 'absolute';
      boxEl.style.left = `${Math.round(tb.xPx)}px`;
      boxEl.style.top = `${Math.round(tb.yPx)}px`;
      boxEl.style.width = `${Math.max(16, Math.round(tb.wPx))}px`;
      boxEl.style.minHeight = `${Math.max(16, Math.round(tb.hPx))}px`;
      boxEl.style.maxHeight = `${Math.max(16, Math.round(tb.hPx))}px`;
      boxEl.style.overflow = 'hidden';
      boxEl.style.boxSizing = 'border-box';
      boxEl.style.padding = '6px 8px';
      boxEl.style.display = 'flex';
      boxEl.style.flexDirection = 'column';
      boxEl.style.justifyContent =
        tb.verticalAlign === 'middle'
          ? 'center'
          : tb.verticalAlign === 'bottom'
            ? 'flex-end'
            : 'flex-start';

      if (tb.bgHex) {
        boxEl.style.backgroundColor = `#${tb.bgHex}`;
      }
      if (tb.borderHex) {
        boxEl.style.border = `${tb.borderWidthPx || 1}px solid #${tb.borderHex}`;
      }

      for (const p of tb.paragraphs) {
        const pEl = document.createElement('p');
        pEl.style.margin = '0 0 6px 0';
        pEl.style.lineHeight = '1.3';
        pEl.style.textAlign = p.align;
        pEl.style.wordBreak = 'break-word';
        if (p.level > 0) {
          pEl.style.paddingLeft = `${p.level * 18}px`;
        }
        if (p.bullet) {
          const bSpan = document.createElement('span');
          bSpan.textContent = `${p.bullet} `;
          const firstColor = p.runs[0]?.colorHex || '1B2A2A';
          const firstPt = p.runs[0]?.fontSizePt || 14;
          bSpan.style.color = `#${firstColor}`;
          bSpan.style.fontSize = `${Math.round(firstPt * (96 / 72))}px`;
          pEl.appendChild(bSpan);
        }
        for (const r of p.runs) {
          if (r.text === '\n') {
            pEl.appendChild(document.createElement('br'));
            continue;
          }
          const span = document.createElement('span');
          span.textContent = r.text;
          span.style.fontWeight = r.bold ? '700' : '400';
          span.style.fontStyle = r.italic ? 'italic' : 'normal';
          span.style.fontSize = `${Math.round(r.fontSizePt * (96 / 72))}px`;
          span.style.color = `#${r.colorHex}`;
          if (containsComplexIndicScript(r.text)) {
            span.style.fontFamily =
              "'Noto Sans Gujarati', 'Noto Sans Devanagari', 'Noto Sans', sans-serif";
          } else if (r.fontFamily) {
            span.style.fontFamily = `${r.fontFamily}, 'Noto Sans', 'Noto Sans Gujarati', 'Noto Sans Devanagari', sans-serif`;
          }
          pEl.appendChild(span);
        }
        boxEl.appendChild(pEl);
      }

      sec.appendChild(boxEl);
    }

    for (const imgItem of slide.images) {
      const img = document.createElement('img');
      img.src = bytesToDataUrl(imgItem.bytes, imgItem.mimeType);
      img.alt = imgItem.name;
      img.style.position = 'absolute';
      img.style.left = `${Math.round(imgItem.xPx)}px`;
      img.style.top = `${Math.round(imgItem.yPx)}px`;
      img.style.width = `${Math.max(8, Math.round(imgItem.wPx))}px`;
      img.style.height = `${Math.max(8, Math.round(imgItem.hPx))}px`;
      img.style.objectFit = 'contain';
      sec.appendChild(img);
    }

    for (const tbl of slide.tables) {
      const wrap = document.createElement('div');
      wrap.style.position = 'absolute';
      wrap.style.left = `${Math.round(tbl.xPx)}px`;
      wrap.style.top = `${Math.round(tbl.yPx)}px`;
      wrap.style.width = `${Math.max(40, Math.round(tbl.wPx))}px`;
      wrap.style.maxHeight = `${Math.max(30, Math.round(tbl.hPx))}px`;
      wrap.style.overflow = 'hidden';

      const table = document.createElement('table');
      table.style.borderCollapse = 'collapse';
      table.style.tableLayout = 'fixed';
      table.style.width = '100%';

      const colgroup = document.createElement('colgroup');
      for (const cw of tbl.colWidthsPx) {
        const col = document.createElement('col');
        col.style.width = `${Math.max(20, Math.round(cw))}px`;
        colgroup.appendChild(col);
      }
      table.appendChild(colgroup);

      const tbody = document.createElement('tbody');
      tbl.rows.forEach((row, rIdx) => {
        const tr = document.createElement('tr');
        for (const cell of row) {
          if (cell.skip) continue;
          const td = document.createElement(rIdx === 0 ? 'th' : 'td');
          if (cell.colSpan > 1) td.colSpan = cell.colSpan;
          if (cell.rowSpan > 1) td.rowSpan = cell.rowSpan;
          td.textContent = cell.text;
          td.style.padding = '5px 7px';
          td.style.fontSize = '13px';
          td.style.fontWeight = cell.bold ? '700' : '400';
          td.style.color = `#${cell.colorHex}`;
          td.style.backgroundColor = cell.bgHex
            ? `#${cell.bgHex}`
            : rIdx === 0
              ? '#E8F5F3'
              : '#FFFFFF';
          td.style.textAlign = cell.align;
          td.style.border = '1px solid #CBD5E1';
          td.style.wordBreak = 'break-word';
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      wrap.appendChild(table);
      sec.appendChild(wrap);
    }

    sections.push(sec);
  }

  return sections;
}

export { PX_TO_PT };
