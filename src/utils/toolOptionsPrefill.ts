import type { CompressionLevel, OcrLanguage, TargetImageFormat, ToolId } from '../engine/types';
import type { OfficeToPdfMode, PdfToWordMode } from './docConversionHelpers';

export interface ParsedToolPrefill {
  resizeW?: string;
  resizeH?: string;
  resizeMode?: 'percent' | 'width' | 'height' | 'longest';
  resizeValue?: string;
  allowEnlarge?: boolean;
  imgQuality?: number;
  imgMaxMB?: number;
  targetImgFormat?: TargetImageFormat;
  imgUtilTab?: 'resize' | 'compress' | 'convert';
  keepAspect?: boolean;
  stripExif?: boolean;
  compressLevel?: CompressionLevel;
  pdfToImgDpi?: 72 | 150 | 300;
  pdfToImgFormat?: 'png' | 'jpg';
  rotateAngle?: 90 | 180 | 270;
  rotatePages?: string;
  splitRanges?: string;
  splitMode?: 'ranges' | 'per-range' | 'every-page';
  ocrLang?: OcrLanguage;
  wordMode?: PdfToWordMode;
  officeMode?: OfficeToPdfMode;
  officePageSize?: 'a4' | 'letter';
  officeDpi?: 150 | 200;
  wmText?: string;
  wmOpacity?: number;
  bgModel?: 'isnet_quint8' | 'isnet_fp16' | 'isnet';
}

/**
 * Pure parser turning optional values sent from the desktop ring ("open-tool-with-files")
 * into typed tool control values for prefilling.
 */
export function parsePrefillOptions(
  toolId: ToolId,
  raw: Record<string, unknown> | null | undefined,
): ParsedToolPrefill {
  if (!raw || typeof raw !== 'object') return {};
  const out: ParsedToolPrefill = {};

  if (toolId === 'imageUtilities') {
    if (raw.tab === 'resize' || raw.tab === 'compress' || raw.tab === 'convert') {
      out.imgUtilTab = raw.tab;
    }
    if (raw.width !== undefined && Number(raw.width) > 0) {
      out.resizeW = String(Math.round(Number(raw.width)));
      if (!out.imgUtilTab) out.imgUtilTab = 'resize';
    }
    if (raw.height !== undefined && Number(raw.height) > 0) {
      out.resizeH = String(Math.round(Number(raw.height)));
      if (!out.imgUtilTab) out.imgUtilTab = 'resize';
    }
    if (
      raw.mode === 'percent' ||
      raw.mode === 'width' ||
      raw.mode === 'height' ||
      raw.mode === 'longest'
    ) {
      out.resizeMode = raw.mode;
      if (!out.imgUtilTab) out.imgUtilTab = 'resize';
    }
    if (raw.value !== undefined && String(raw.value).trim()) {
      out.resizeValue = String(raw.value).trim();
    }
    if (typeof raw.allowEnlarge === 'boolean') out.allowEnlarge = raw.allowEnlarge;
    if (typeof raw.maintainAspectRatio === 'boolean') out.keepAspect = raw.maintainAspectRatio;
    if (typeof raw.stripExif === 'boolean') out.stripExif = raw.stripExif;
    if (typeof raw.quality === 'number' && raw.quality >= 0.1 && raw.quality <= 1) {
      out.imgQuality = raw.quality;
    }
    if (typeof raw.maxSizeMB === 'number' && raw.maxSizeMB > 0) {
      out.imgMaxMB = raw.maxSizeMB;
      if (!out.imgUtilTab) out.imgUtilTab = 'compress';
    }
    if (
      raw.targetFormat === 'png' ||
      raw.targetFormat === 'jpg' ||
      raw.targetFormat === 'webp' ||
      raw.targetFormat === 'heic'
    ) {
      out.targetImgFormat = raw.targetFormat;
      if (!out.imgUtilTab) out.imgUtilTab = 'convert';
    }
  }

  if (toolId === 'compress') {
    if (raw.level === 'low' || raw.level === 'medium' || raw.level === 'high') {
      out.compressLevel = raw.level;
    }
  }

  if (toolId === 'pdfToImages') {
    if (raw.dpi === 72 || raw.dpi === 150 || raw.dpi === 300) out.pdfToImgDpi = raw.dpi;
    if (raw.format === 'png' || raw.format === 'jpg') out.pdfToImgFormat = raw.format;
  }

  if (toolId === 'rotate') {
    if (raw.angle === 90 || raw.angle === 180 || raw.angle === 270) out.rotateAngle = raw.angle;
    if (typeof raw.pages === 'string' && raw.pages.trim()) out.rotatePages = raw.pages.trim();
  }

  if (toolId === 'split') {
    if (typeof raw.ranges === 'string' && raw.ranges.trim()) {
      out.splitRanges = raw.ranges.trim();
    }
    if (raw.mode === 'ranges' || raw.mode === 'per-range' || raw.mode === 'every-page') {
      out.splitMode = raw.mode;
    }
  }

  if (
    toolId === 'ocr' &&
    (raw.language === 'eng' ||
      raw.language === 'hin' ||
      raw.language === 'guj' ||
      raw.language === 'eng+hin' ||
      raw.language === 'eng+guj')
  ) {
    out.ocrLang = raw.language;
  }

  if (
    toolId === 'pdfToWord' &&
    (raw.mode === 'auto' ||
      raw.mode === 'editable' ||
      raw.mode === 'hybrid' ||
      raw.mode === 'exact' ||
      raw.mode === 'plain')
  ) {
    out.wordMode = raw.mode;
  }

  if (toolId === 'officeToPdf' || toolId === 'powerpointToPdf' || toolId === 'excelToPdf') {
    if (raw.mode === 'selectable' || raw.mode === 'exact') out.officeMode = raw.mode;
    if (raw.pageSize === 'a4' || raw.pageSize === 'letter') out.officePageSize = raw.pageSize;
    if (raw.dpi === 150 || raw.dpi === 200) out.officeDpi = raw.dpi;
  }

  if (toolId === 'watermark') {
    if (typeof raw.text === 'string' && raw.text.trim()) out.wmText = raw.text;
    if (typeof raw.opacity === 'number' && raw.opacity >= 0.05 && raw.opacity <= 1) {
      out.wmOpacity = raw.opacity;
    }
  }

  if (
    toolId === 'removeBackground' &&
    (raw.model === 'isnet_quint8' || raw.model === 'isnet_fp16' || raw.model === 'isnet')
  ) {
    out.bgModel = raw.model;
  }

  return out;
}
