import type { FidelityReport, OfficeToPdfMode, PdfToWordMode } from '../utils/docConversionHelpers';

export type ToolId =
  | 'merge'
  | 'split'
  | 'rotate'
  | 'reorder'
  | 'deletePages'
  | 'compress'
  | 'imagesToPdf'
  | 'powerpointToPdf'
  | 'excelToPdf'
  | 'officeToPdf'
  | 'pdfToImages'
  | 'extractText'
  | 'ocr'
  | 'pdfToWord'
  | 'pdfToExcel'
  | 'protect'
  | 'unlock'
  | 'watermark'
  | 'pageNumbers'
  | 'editMetadata'
  | 'flatten'
  | 'annotate'
  | 'imageUtilities'
  | 'removeBackground';

export type ToolCategory =
  | 'organize'
  | 'convert-to-pdf'
  | 'convert-from-pdf'
  | 'edit-secure'
  | 'images';

export interface EngineFileInput {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface OutputFile {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface EngineStats {
  originalBytes?: number;
  outputBytes?: number;
  pageCount?: number;
  keptOriginal?: boolean;
  exifStripped?: boolean;
  width?: number;
  height?: number;
}

export type OfficeConversionEngine = 'microsoft-office' | 'libreoffice' | 'basic';

export interface EngineResult {
  files: OutputFile[];
  summary: string;
  stats?: EngineStats;
  warnings?: string[];
  textPreview?: string;
  fidelityReport?: FidelityReport;
  conversionEngine?: OfficeConversionEngine;
  usedBasicFallback?: boolean;
}

export interface EngineContext {
  onProgress?: (percent: number, message?: string) => void;
  signal?: AbortSignal;
}

export interface MergeOptions {
  // Files are merged in the exact order provided in the array
  bookmarkFilenames?: boolean;
}

export interface SplitOptions {
  mode: 'ranges' | 'per-range' | 'every-page' | 'selected';
  ranges?: string; // e.g. "1-3, 5, 7-9"
  selectedPages?: number[]; // 1-based page numbers
  bundleAsZip?: boolean;
}

export interface RotateOptions {
  angle: 90 | 180 | 270;
  scope: 'all' | 'selected';
  pages?: number[]; // 1-based
  perPageRotations?: Record<number, 0 | 90 | 180 | 270>;
}

export interface ReorderOptions {
  pageOrder: number[]; // 1-based page numbers in new order
}

export interface DeletePagesOptions {
  pagesToDelete: number[]; // 1-based page numbers
}

export type CompressionLevel = 'low' | 'medium' | 'high';

export interface CompressOptions {
  level: CompressionLevel;
}

export type PageSizePreset = 'fit' | 'a4' | 'letter';

export interface ImagesToPdfOptions {
  pageSize: PageSizePreset;
  marginPt: number;
  orientation: 'auto' | 'portrait' | 'landscape';
}

export interface PdfToImagesOptions {
  format: 'png' | 'jpg';
  dpi: 72 | 150 | 300;
  quality?: number; // 0.1 - 1.0 for JPG
  bundleAsZip?: boolean;
  pages?: number[];
}

export interface ProtectOptions {
  userPassword: string;
  ownerPassword?: string;
  allowPrint?: boolean;
  allowCopy?: boolean;
  allowModify?: boolean;
}

export interface UnlockOptions {
  password: string;
}

export type WatermarkPosition =
  | 'center'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'tile';

export interface WatermarkOptions {
  kind: 'text' | 'image';
  text?: string;
  fontSize?: number;
  colorHex?: string;
  imageBytes?: Uint8Array;
  imageMimeType?: string;
  imageScale?: number;
  opacity: number; // 0.05 - 1.0
  angle: number; // degrees
  position: WatermarkPosition;
}

export type PageNumberPosition =
  | 'bottom-center'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-center'
  | 'top-left'
  | 'top-right';

export interface PageNumbersOptions {
  position: PageNumberPosition;
  format: 'number' | 'page-of-total' | 'dash-number';
  startNumber: number;
  fontSize: number;
  marginPt: number;
}

export interface PdfMetadataOptions {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  producer?: string;
}

export interface FlattenOptions {
  flattenForms: boolean;
  bakePageAppearance?: boolean;
}

export interface AnnotationPlacement {
  id: string;
  pageNumber: number; // 1-based
  kind: 'signature' | 'text' | 'highlight';
  // Normalized 0..1 coordinates from top-left of the *visually displayed* (post-rotation) page
  xNorm: number;
  yNorm: number;
  wNorm: number;
  hNorm: number;
  imageDataUrl?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  aspectRatioLocked?: boolean;
  text?: string;
  colorHex?: string;
  opacity?: number;
  /** Font size in PDF points (computed as previewFontSizePx / previewScale). */
  fontSize?: number;
  /** Last preview font size in CSS px for accurate live display when reopening/editing. */
  fontSizePx?: number;
  fontFamily?: 'Helvetica' | 'Times' | 'Courier';
  bold?: boolean;
  /** Clockwise rotation angle in degrees around the element center in the UI. */
  rotationDeg?: number;
  /** Rendered px per PDF point at the time the item was sized. */
  previewScale?: number;
}

export interface AnnotateOptions {
  placements: AnnotationPlacement[];
}

export type OcrLanguage =
  | 'auto'
  | 'eng'
  | 'hin'
  | 'guj'
  | 'fra'
  | 'spa'
  | 'ara'
  | 'chi_sim'
  | 'eng+hin'
  | 'eng+guj'
  | 'eng+fra'
  | 'eng+spa'
  | 'eng+ara'
  | 'eng+chi_sim'
  | (string & {});

export interface OcrOptions {
  language?: OcrLanguage;
  outputSearchablePdf: boolean;
  outputTextFile: boolean;
}

export interface ExtractTextOptions {
  includePageHeaders: boolean;
}

export interface PdfToWordOptions {
  preserveHeadings: boolean;
  mode?: PdfToWordMode;
  perPageModes?: Record<number, PdfToWordMode>;
  keepImagesSeparate?: boolean;
  keepScanImage?: boolean;
  runVisualCheck?: boolean;
}

export interface PdfToExcelOptions {
  separateSheetsPerPage: boolean;
}

export interface OfficeToPdfOptions {
  pageSize: 'a4' | 'letter';
  fontSizePt?: number;
  mode?: OfficeToPdfMode;
  dpi?: 150 | 200;
  addSearchableOcr?: boolean;
  fitToPageWidth?: boolean;
  repeatHeaderRow?: boolean;
  showGridlines?: boolean;
  selectedSheets?: string[];
  orientation?: 'auto' | 'portrait' | 'landscape';
  runVisualCheck?: boolean;
}

export interface ImageResizeOptions {
  width?: number;
  height?: number;
  maintainAspectRatio: boolean;
  stripExif: boolean;
  quality?: number; // 0.1 - 1.0 for JPG/WebP
  allowEnlarge?: boolean;
  preserveFormat?: boolean;
  jpgBackgroundColor?: string;
}

export interface ImageCompressOptions {
  maxSizeMB: number;
  quality: number; // 0.1 - 1.0
  maxWidthOrHeight?: number;
  stripExif: boolean;
}

export type TargetImageFormat = 'png' | 'jpg' | 'webp' | 'heic';

export interface ImageConvertOptions {
  targetFormat: TargetImageFormat;
  quality: number; // 0.1 - 1.0
  stripExif: boolean;
  backgroundColor?: string; // default '#FFFFFF' for transparent -> JPG
}

export interface RemoveBackgroundOptions {
  model?: 'isnet_quint8' | 'isnet_fp16' | 'isnet';
  preserveOriginalResolution?: boolean;
  outputFormat?: 'png' | 'webp' | 'jpg';
  quality?: number;
}

export interface PdfEngine {
  readonly kind: 'browser' | 'tauri';
  merge(files: EngineFileInput[], options: MergeOptions, ctx?: EngineContext): Promise<EngineResult>;
  split(file: EngineFileInput, options: SplitOptions, ctx?: EngineContext): Promise<EngineResult>;
  rotate(file: EngineFileInput, options: RotateOptions, ctx?: EngineContext): Promise<EngineResult>;
  reorder(file: EngineFileInput, options: ReorderOptions, ctx?: EngineContext): Promise<EngineResult>;
  deletePages(file: EngineFileInput, options: DeletePagesOptions, ctx?: EngineContext): Promise<EngineResult>;
  compress(file: EngineFileInput, options: CompressOptions, ctx?: EngineContext): Promise<EngineResult>;
  imagesToPdf(files: EngineFileInput[], options: ImagesToPdfOptions, ctx?: EngineContext): Promise<EngineResult>;
  pdfToImages(file: EngineFileInput, options: PdfToImagesOptions, ctx?: EngineContext): Promise<EngineResult>;
  protect(file: EngineFileInput, options: ProtectOptions, ctx?: EngineContext): Promise<EngineResult>;
  unlock(file: EngineFileInput, options: UnlockOptions, ctx?: EngineContext): Promise<EngineResult>;
  watermark(file: EngineFileInput, options: WatermarkOptions, ctx?: EngineContext): Promise<EngineResult>;
  pageNumbers(file: EngineFileInput, options: PageNumbersOptions, ctx?: EngineContext): Promise<EngineResult>;
  editMetadata(file: EngineFileInput, options: PdfMetadataOptions, ctx?: EngineContext): Promise<EngineResult>;
  flatten(file: EngineFileInput, options: FlattenOptions, ctx?: EngineContext): Promise<EngineResult>;
  annotate(file: EngineFileInput, options: AnnotateOptions, ctx?: EngineContext): Promise<EngineResult>;
  ocr(file: EngineFileInput, options: OcrOptions, ctx?: EngineContext): Promise<EngineResult>;
  extractText(file: EngineFileInput, options: ExtractTextOptions, ctx?: EngineContext): Promise<EngineResult>;
  pdfToWord(file: EngineFileInput, options: PdfToWordOptions, ctx?: EngineContext): Promise<EngineResult>;
  pdfToExcel(file: EngineFileInput, options: PdfToExcelOptions, ctx?: EngineContext): Promise<EngineResult>;
  officeToPdf(file: EngineFileInput, options: OfficeToPdfOptions, ctx?: EngineContext): Promise<EngineResult>;
  imageResize(file: EngineFileInput, options: ImageResizeOptions, ctx?: EngineContext): Promise<EngineResult>;
  imageCompress(file: EngineFileInput, options: ImageCompressOptions, ctx?: EngineContext): Promise<EngineResult>;
  imageConvert(file: EngineFileInput, options: ImageConvertOptions, ctx?: EngineContext): Promise<EngineResult>;
  removeBackground(file: EngineFileInput, options: RemoveBackgroundOptions, ctx?: EngineContext): Promise<EngineResult>;
}
