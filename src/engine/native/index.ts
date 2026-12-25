import type { NativeOfficeConvertResponse } from '../../platform/types';
import type {
  AnnotateOptions,
  CompressOptions,
  DeletePagesOptions,
  EngineContext,
  EngineFileInput,
  EngineResult,
  ExtractTextOptions,
  FlattenOptions,
  ImageCompressOptions,
  ImageConvertOptions,
  ImageResizeOptions,
  ImagesToPdfOptions,
  MergeOptions,
  OcrOptions,
  OfficeToPdfOptions,
  PageNumbersOptions,
  PdfEngine,
  PdfMetadataOptions,
  PdfToExcelOptions,
  PdfToImagesOptions,
  PdfToWordOptions,
  ProtectOptions,
  RemoveBackgroundOptions,
  ReorderOptions,
  RotateOptions,
  SplitOptions,
  UnlockOptions,
  WatermarkOptions,
} from '../types';

export interface TauriFileDto {
  name: string;
  mimeType: string;
  bytes: number[];
}

export interface TauriResultDto {
  files: TauriFileDto[];
  summary: string;
  warnings?: string[];
  textPreview?: string;
  stats?: EngineResult['stats'];
}

interface TauriInternals {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

declare global {
  interface Window {
    __TAURI__?: {
      core?: {
        invoke?: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
      };
    };
    __TAURI_INTERNALS__?: TauriInternals;
  }
}

export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.__TAURI__ || window.__TAURI_INTERNALS__)
  );
}

async function tauriInvoke<T>(cmd: string, args: Record<string, unknown>): Promise<T> {
  const fn = window.__TAURI__?.core?.invoke || window.__TAURI_INTERNALS__?.invoke;
  if (!fn) {
    throw new Error('Tauri native invoke bridge is not available in this environment.');
  }
  return fn<T>(cmd, args);
}

function toDto(file: EngineFileInput): TauriFileDto {
  return {
    name: file.name,
    mimeType: file.mimeType,
    bytes: Array.from(file.bytes),
  };
}

function fromDto(res: TauriResultDto): EngineResult {
  return {
    summary: res.summary,
    warnings: res.warnings,
    textPreview: res.textPreview,
    stats: res.stats,
    files: res.files.map((f) => ({
      name: f.name,
      mimeType: f.mimeType,
      bytes: new Uint8Array(f.bytes),
    })),
  };
}

async function invokeEngineCommand(
  command: string,
  files: EngineFileInput[],
  options: unknown,
  ctx?: EngineContext,
): Promise<EngineResult> {
  if (ctx?.signal?.aborted) {
    throw new DOMException('Operation was cancelled by user.', 'AbortError');
  }
  ctx?.onProgress?.(10, 'Running native desktop engine...');
  const dto = await tauriInvoke<TauriResultDto>(command, {
    payload: {
      files: files.map(toDto),
      options,
    },
  });
  ctx?.onProgress?.(100, 'Done');
  return fromDto(dto);
}

/**
 * Tauri v2 Native Engine Adapter.
 * Calls typed Rust commands matching src-tauri/src/lib.rs.
 * Sidecars (qpdf, PyMuPDF, Tesseract, LibreOffice headless, rembg) execute natively
 * with identical signatures to BrowserPdfEngine.
 */
export class TauriPdfEngine implements PdfEngine {
  readonly kind = 'tauri' as const;

  merge(files: EngineFileInput[], options: MergeOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_merge', files, options, ctx);
  }
  split(file: EngineFileInput, options: SplitOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_split', [file], options, ctx);
  }
  rotate(file: EngineFileInput, options: RotateOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_rotate', [file], options, ctx);
  }
  reorder(file: EngineFileInput, options: ReorderOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_reorder', [file], options, ctx);
  }
  deletePages(file: EngineFileInput, options: DeletePagesOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_delete_pages', [file], options, ctx);
  }
  compress(file: EngineFileInput, options: CompressOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_compress', [file], options, ctx);
  }
  imagesToPdf(files: EngineFileInput[], options: ImagesToPdfOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_images_to_pdf', files, options, ctx);
  }
  pdfToImages(file: EngineFileInput, options: PdfToImagesOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_pdf_to_images', [file], options, ctx);
  }
  protect(file: EngineFileInput, options: ProtectOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_protect', [file], options, ctx);
  }
  unlock(file: EngineFileInput, options: UnlockOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_unlock', [file], options, ctx);
  }
  watermark(file: EngineFileInput, options: WatermarkOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_watermark', [file], options, ctx);
  }
  pageNumbers(file: EngineFileInput, options: PageNumbersOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_page_numbers', [file], options, ctx);
  }
  editMetadata(file: EngineFileInput, options: PdfMetadataOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_edit_metadata', [file], options, ctx);
  }
  flatten(file: EngineFileInput, options: FlattenOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_flatten', [file], options, ctx);
  }
  annotate(file: EngineFileInput, options: AnnotateOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_annotate', [file], options, ctx);
  }
  ocr(file: EngineFileInput, options: OcrOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_ocr', [file], options, ctx);
  }
  extractText(file: EngineFileInput, options: ExtractTextOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_extract_text', [file], options, ctx);
  }
  pdfToWord(file: EngineFileInput, options: PdfToWordOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_pdf_to_word', [file], options, ctx);
  }
  pdfToExcel(file: EngineFileInput, options: PdfToExcelOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_pdf_to_excel', [file], options, ctx);
  }
  async officeToPdf(file: EngineFileInput, options: OfficeToPdfOptions, ctx?: EngineContext): Promise<EngineResult> {
    if (ctx?.signal?.aborted) {
      throw new DOMException('Operation was cancelled by user.', 'AbortError');
    }

    const nativeEligible = /\.(pptx?|xlsx?|csv|docx?)$/i.test(file.name);
    if (nativeEligible) {
      ctx?.onProgress?.(12, 'Running native desktop engine...');
      try {
        const res = await tauriInvoke<NativeOfficeConvertResponse>('platform_convert_office_to_pdf', {
          fileName: file.name,
          bytes: Array.from(file.bytes),
          options: {
            fitToPageWidth: options.fitToPageWidth,
            orientation: options.orientation,
          },
        });

        if (ctx?.signal?.aborted) {
          throw new DOMException('Operation was cancelled by user.', 'AbortError');
        }

        if (res?.status === 'converted' && Array.isArray(res.pdfBytes) && res.pdfBytes.length > 0) {
          const outBytes = new Uint8Array(res.pdfBytes);
          let pageCount = 1;
          try {
            const { PDFDocument } = await import('pdf-lib');
            const pdf = await PDFDocument.load(outBytes, { ignoreEncryption: true });
            pageCount = pdf.getPageCount();
          } catch {
            // keep default pageCount
          }
          const baseName = file.name.replace(/\.[^.]+$/, '') || 'document';
          const engineLabel =
            res.engineUsed === 'microsoft-office' ? 'Microsoft Office' : 'LibreOffice';
          ctx?.onProgress?.(100, 'Done');
          return {
            files: [
              {
                name: `${baseName}.pdf`,
                mimeType: 'application/pdf',
                bytes: outBytes,
              },
            ],
            summary: `${engineLabel}: ${pageCount} PDF page(s) exported locally`,
            conversionEngine: res.engineUsed === 'microsoft-office' ? 'microsoft-office' : 'libreoffice',
            usedBasicFallback: false,
            stats: {
              originalBytes: file.bytes.byteLength,
              outputBytes: outBytes.byteLength,
              pageCount,
            },
          };
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
        // Native Office / LibreOffice unavailable or failed -> fall through to basic engine
      }
    }

    if (typeof document === 'undefined') {
      const { buildOfficePdfNodeFallback } = await import('../browser/officeToPdfEngine');
      const fallbackRes = await buildOfficePdfNodeFallback(file, options);
      return {
        ...fallbackRes,
        conversionEngine: 'basic',
        usedBasicFallback: true,
      };
    }
    const { BrowserPdfEngine } = await import('../browser');
    const fallbackRes = await new BrowserPdfEngine().officeToPdf(file, options, ctx);
    return {
      ...fallbackRes,
      conversionEngine: 'basic',
      usedBasicFallback: true,
    };
  }
  imageResize(file: EngineFileInput, options: ImageResizeOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_image_resize', [file], options, ctx);
  }
  imageCompress(file: EngineFileInput, options: ImageCompressOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_image_compress', [file], options, ctx);
  }
  imageConvert(file: EngineFileInput, options: ImageConvertOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_image_convert', [file], options, ctx);
  }
  removeBackground(file: EngineFileInput, options: RemoveBackgroundOptions, ctx?: EngineContext) {
    return invokeEngineCommand('engine_remove_background', [file], options, ctx);
  }
}
