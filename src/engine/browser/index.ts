import { formatFriendlyWorkerError } from '../../config/fileLimits';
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
import { ensurePdfLibCompatibleImage } from './pdfjsHelper';
import {
  annotatePdfOp,
  deletePagesOp,
  editMetadataOp,
  flattenPdfOp,
  imagesToPdfOp,
  mergePdfsOp,
  pageNumbersOp,
  reorderPagesOp,
  rotatePdfOp,
  splitPdfOp,
  watermarkPdfOp,
} from './pdfLibOps';
import type {
  WorkerInboundMessage,
  WorkerOpName,
  WorkerOutboundMessage,
} from './workers/pdfWorker';

let sharedWorker: Worker | null = null;
let jobCounter = 0;

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL('./workers/pdfWorker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return sharedWorker;
}

async function runInPdfWorker(
  op: WorkerOpName,
  files: EngineFileInput[],
  options: unknown,
  ctx?: EngineContext,
): Promise<EngineResult> {
  const worker = getWorker();
  if (!worker) {
    // Fallback for non-Worker test/SSR environments
    switch (op) {
      case 'merge':
        return mergePdfsOp(files, options as MergeOptions, ctx);
      case 'split':
        return splitPdfOp(files[0], options as SplitOptions, ctx);
      case 'rotate':
        return rotatePdfOp(files[0], options as RotateOptions, ctx);
      case 'reorder':
        return reorderPagesOp(files[0], options as ReorderOptions, ctx);
      case 'deletePages':
        return deletePagesOp(files[0], options as DeletePagesOptions, ctx);
      case 'imagesToPdf':
        return imagesToPdfOp(files, options as ImagesToPdfOptions, ctx);
      case 'protect': {
        const { protectPdfQpdfOp } = await import('./qpdfOps');
        return protectPdfQpdfOp(files[0], options as ProtectOptions, ctx);
      }
      case 'unlock': {
        const { unlockPdfQpdfOp } = await import('./qpdfOps');
        return unlockPdfQpdfOp(files[0], options as UnlockOptions, ctx);
      }
      case 'watermark':
        return watermarkPdfOp(files[0], options as WatermarkOptions, ctx);
      case 'pageNumbers':
        return pageNumbersOp(files[0], options as PageNumbersOptions, ctx);
      case 'editMetadata':
        return editMetadataOp(files[0], options as PdfMetadataOptions, ctx);
      case 'flatten':
        return flattenPdfOp(files[0], options as FlattenOptions, ctx);
      case 'annotate':
        return annotatePdfOp(files[0], options as AnnotateOptions, ctx);
    }
  }

  const jobId = `job_${++jobCounter}_${Date.now()}`;
  return new Promise<EngineResult>((resolve, reject) => {
    const cleanup = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      ctx?.signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      const abortMsg: WorkerInboundMessage = { type: 'abort', jobId };
      worker.postMessage(abortMsg);
      cleanup();
      reject(new DOMException('Operation was cancelled by user.', 'AbortError'));
    };

    const onMessage = (event: MessageEvent<WorkerOutboundMessage>) => {
      const msg = event.data;
      if (msg.jobId !== jobId) return;
      if (msg.type === 'progress') {
        ctx?.onProgress?.(msg.percent, msg.message);
      } else if (msg.type === 'result') {
        cleanup();
        resolve(msg.result);
      } else if (msg.type === 'error') {
        cleanup();
        if (msg.aborted) {
          reject(new DOMException(msg.message, 'AbortError'));
        } else {
          reject(new Error(formatFriendlyWorkerError(msg.message)));
        }
      }
    };

    const onError = (err: ErrorEvent) => {
      cleanup();
      // Terminate and drop crashed worker so the next job starts fresh
      try {
        worker.terminate();
      } catch {
        // ignore
      }
      if (sharedWorker === worker) sharedWorker = null;
      reject(new Error(formatFriendlyWorkerError(err.message || 'Background PDF worker error.')));
    };

    if (ctx?.signal?.aborted) {
      reject(new DOMException('Operation was cancelled by user.', 'AbortError'));
      return;
    }

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    ctx?.signal?.addEventListener('abort', onAbort, { once: true });

    const payload: WorkerInboundMessage = { type: 'run', jobId, op, files, options };
    worker.postMessage(payload);
  });
}

export class BrowserPdfEngine implements PdfEngine {
  readonly kind = 'browser' as const;

  merge(files: EngineFileInput[], options: MergeOptions, ctx?: EngineContext) {
    return runInPdfWorker('merge', files, options, ctx);
  }

  split(file: EngineFileInput, options: SplitOptions, ctx?: EngineContext) {
    return runInPdfWorker('split', [file], options, ctx);
  }

  rotate(file: EngineFileInput, options: RotateOptions, ctx?: EngineContext) {
    return runInPdfWorker('rotate', [file], options, ctx);
  }

  reorder(file: EngineFileInput, options: ReorderOptions, ctx?: EngineContext) {
    return runInPdfWorker('reorder', [file], options, ctx);
  }

  deletePages(file: EngineFileInput, options: DeletePagesOptions, ctx?: EngineContext) {
    return runInPdfWorker('deletePages', [file], options, ctx);
  }

  async compress(file: EngineFileInput, options: CompressOptions, ctx?: EngineContext) {
    const { compressPdfOp } = await import('./advancedOps');
    return compressPdfOp(file, options, ctx);
  }

  async imagesToPdf(files: EngineFileInput[], options: ImagesToPdfOptions, ctx?: EngineContext) {
    ctx?.onProgress?.(4, 'Preparing images...');
    const normalized: EngineFileInput[] = [];
    for (const f of files) {
      const conv = await ensurePdfLibCompatibleImage(f.bytes, f.mimeType, f.name);
      normalized.push({ name: f.name, mimeType: conv.mimeType, bytes: conv.bytes });
    }
    return runInPdfWorker('imagesToPdf', normalized, options, ctx);
  }

  async pdfToImages(file: EngineFileInput, options: PdfToImagesOptions, ctx?: EngineContext) {
    const { pdfToImagesOp } = await import('./advancedOps');
    return pdfToImagesOp(file, options, ctx);
  }

  protect(file: EngineFileInput, options: ProtectOptions, ctx?: EngineContext) {
    return runInPdfWorker('protect', [file], options, ctx);
  }

  unlock(file: EngineFileInput, options: UnlockOptions, ctx?: EngineContext) {
    return runInPdfWorker('unlock', [file], options, ctx);
  }

  watermark(file: EngineFileInput, options: WatermarkOptions, ctx?: EngineContext) {
    return runInPdfWorker('watermark', [file], options, ctx);
  }

  pageNumbers(file: EngineFileInput, options: PageNumbersOptions, ctx?: EngineContext) {
    return runInPdfWorker('pageNumbers', [file], options, ctx);
  }

  editMetadata(file: EngineFileInput, options: PdfMetadataOptions, ctx?: EngineContext) {
    return runInPdfWorker('editMetadata', [file], options, ctx);
  }

  flatten(file: EngineFileInput, options: FlattenOptions, ctx?: EngineContext) {
    return runInPdfWorker('flatten', [file], options, ctx);
  }

  annotate(file: EngineFileInput, options: AnnotateOptions, ctx?: EngineContext) {
    return runInPdfWorker('annotate', [file], options, ctx);
  }

  async ocr(file: EngineFileInput, options: OcrOptions, ctx?: EngineContext) {
    const { ocrOp } = await import('./advancedOps');
    return ocrOp(file, options, ctx);
  }

  async extractText(file: EngineFileInput, options: ExtractTextOptions, ctx?: EngineContext) {
    const { extractTextOp } = await import('./advancedOps');
    return extractTextOp(file, options, ctx);
  }

  async pdfToWord(file: EngineFileInput, options: PdfToWordOptions, ctx?: EngineContext) {
    const { pdfToWordOp } = await import('./advancedOps');
    return pdfToWordOp(file, options, ctx);
  }

  async pdfToExcel(file: EngineFileInput, options: PdfToExcelOptions, ctx?: EngineContext) {
    const { pdfToExcelOp } = await import('./advancedOps');
    return pdfToExcelOp(file, options, ctx);
  }

  async officeToPdf(file: EngineFileInput, options: OfficeToPdfOptions, ctx?: EngineContext) {
    const { officeToPdfOp } = await import('./advancedOps');
    return officeToPdfOp(file, options, ctx);
  }

  async imageResize(file: EngineFileInput, options: ImageResizeOptions, ctx?: EngineContext) {
    const { imageResizeOp } = await import('./advancedOps');
    return imageResizeOp(file, options, ctx);
  }

  async imageCompress(file: EngineFileInput, options: ImageCompressOptions, ctx?: EngineContext) {
    const { imageCompressOp } = await import('./advancedOps');
    return imageCompressOp(file, options, ctx);
  }

  async imageConvert(file: EngineFileInput, options: ImageConvertOptions, ctx?: EngineContext) {
    const { imageConvertOp } = await import('./advancedOps');
    return imageConvertOp(file, options, ctx);
  }

  async removeBackground(file: EngineFileInput, options: RemoveBackgroundOptions, ctx?: EngineContext) {
    const { removeBackgroundOp } = await import('./advancedOps');
    return removeBackgroundOp(file, options, ctx);
  }
}
